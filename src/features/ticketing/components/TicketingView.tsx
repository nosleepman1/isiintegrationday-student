import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Search,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import type { EventSettings } from '@/features/event/schemas/event.schema';
import { formatDateTime, formatFCFA } from '@/shared/lib/format';
import {
  lookupByPhone,
  submitWaveProof,
  type LookupResponse,
} from '../api/ticketing.api';
import { TicketCard } from './TicketCard';

interface WavePaymentSectionProps {
  event: EventSettings;
  initialPhone: string;
  onSubmitted: (phone: string) => void;
  onGoToLookup: (phone: string) => void;
}

const WAVE_STEPS = [
  { id: 1, label: 'Payer Wave' },
  { id: 2, label: 'Numéro payeur' },
  { id: 3, label: 'Capture & Fin' },
] as const;

export function WavePaymentSection({
  event,
  initialPhone,
  onSubmitted,
  onGoToLookup,
}: WavePaymentSectionProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const [phone, setPhone] = useState(initialPhone);
  const [samePayerPhone, setSamePayerPhone] = useState(true);
  const [wavePayerPhone, setWavePayerPhone] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [classCode, setClassCode] = useState(event.classes[0]?.code ?? '');
  const [profileKnown, setProfileKnown] = useState<string | null>(null);
  const [needsProfile, setNeedsProfile] = useState(false);

  const [waveTxId, setWaveTxId] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string>('');
  const [submittedPhone, setSubmittedPhone] = useState<string | null>(null);
  const [checkingPhone, setCheckingPhone] = useState(false);

  useEffect(() => {
    if (initialPhone) setPhone(initialPhone);
  }, [initialPhone]);

  const mutation = useMutation({
    mutationFn: submitWaveProof,
    onSuccess: (res) => {
      setSubmittedPhone(res.participant.phone);
      toast.success('Capture Wave envoyée ! Le comité valide votre reçu très vite.');
      onSubmitted(res.participant.phone);
    },
    onError: (err: Error) => {
      if (err.message.toLowerCase().includes('prénom')) {
        setNeedsProfile(true);
        setStep(2);
      }
      toast.error(err.message);
    },
  });

  function handleProofPick(file?: File) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Capture trop volumineuse (max 5 Mo)');
      return;
    }
    setProofFile(file);
    const reader = new FileReader();
    reader.onload = () => setProofPreview(String(reader.result));
    reader.readAsDataURL(file);
  }

  async function handleStep2Next() {
    if (phone.replace(/\D/g, '').length < 8) {
      toast.error('Veuillez saisir votre numéro WhatsApp étudiant.');
      return;
    }
    if (!samePayerPhone && wavePayerPhone.replace(/\D/g, '').length < 8) {
      toast.error('Veuillez saisir le numéro Wave qui a effectué le paiement.');
      return;
    }

    // Auto-check if the student already created their "J'y serai !" profile
    if (!profileKnown && !needsProfile) {
      setCheckingPhone(true);
      try {
        const res = await lookupByPhone(phone.trim());
        setProfileKnown(`${res.participant.firstName} ${res.participant.lastName} (${res.participant.classLabel})`);
        setNeedsProfile(false);
        setStep(3);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      } catch {
        setNeedsProfile(true);
        toast.info('Complétez rapidement votre prénom, nom et classe pour créer votre dossier.');
        return;
      } finally {
        setCheckingPhone(false);
      }
    }

    if (needsProfile && (firstName.trim().length < 2 || lastName.trim().length < 2)) {
      toast.error('Veuillez renseigner votre prénom et votre nom.');
      return;
    }

    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleFinalSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!proofFile) {
      toast.error('Veuillez importer la capture d\'écran de votre reçu Wave.');
      return;
    }
    const fd = new FormData();
    fd.append('phone', phone.trim());
    fd.append('wavePayerPhone', samePayerPhone ? phone.trim() : wavePayerPhone.trim());
    if (waveTxId.trim()) {
      fd.append('waveTransactionId', waveTxId.trim());
    }
    fd.append('proof', proofFile);
    if (needsProfile) {
      fd.append('firstName', firstName.trim());
      fd.append('lastName', lastName.trim());
      fd.append('classCode', classCode);
    }
    mutation.mutate(fd);
  }

  if (!event.ticketingEnabled) {
    return (
      <section className="mx-auto max-w-xl px-4 py-14 text-center">
        <p className="text-xs font-bold tracking-[0.14em] text-[#13294B] uppercase">
          Billetterie Wave
        </p>
        <h2 className="mt-2 text-2xl font-extrabold text-[#111318]">
          Ouverture imminente de la billetterie
        </h2>
        <p className="mt-2 text-sm text-[#575A63]">
          Le tarif définitif est en cours de validation. Créez d&apos;abord votre affiche « J&apos;y serai ! ».
        </p>
      </section>
    );
  }

  if (submittedPhone) {
    return (
      <section className="mx-auto max-w-lg px-4 py-8">
        <div className="border border-[#047857] bg-white p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#ECFDF5] text-[#047857]">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-xl font-extrabold text-[#111318]">
            Preuve Wave transmise !
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#575A63]">
            Votre capture de paiement a bien été envoyée au comité. Dès vérification par un trésorier, votre <strong>Reçu & E-Billet QR Code</strong> sera débloqué automatiquement.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => onGoToLookup(submittedPhone)}
              className="flex min-h-12 w-full items-center justify-center bg-[#13294B] text-sm font-bold text-white"
            >
              Suivre la validation de mon E-Billet
            </button>
            <button
              type="button"
              onClick={() => {
                setSubmittedPhone(null);
                setStep(1);
                setProofFile(null);
                setProofPreview('');
                setWaveTxId('');
              }}
              className="min-h-11 text-xs font-semibold text-[#575A63]"
            >
              Enregistrer un autre paiement
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-2xl px-4 py-5 sm:px-6 lg:py-8">
      {/* Multi-step Progress Header */}
      <div className="mb-5 border border-[#DCD7CC] bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold tracking-[0.12em] text-[#13294B] uppercase">
              Billetterie Wave · Étape {step} sur 3
            </p>
            <h2 className="mt-0.5 text-lg font-bold text-[#111318] sm:text-xl">
              {step === 1 && 'Effectuez votre paiement sur Wave'}
              {step === 2 && 'Numéro payeur & identité'}
              {step === 3 && 'Importez la capture & finalisez'}
            </h2>
          </div>
          <span className="bg-[#13294B] px-3 py-1.5 text-xs font-bold text-white tabular-nums">
            {formatFCFA(event.ticketPrice)}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {WAVE_STEPS.map((s) => {
            const active = step >= s.id;
            return (
              <button
                key={s.id}
                type="button"
                disabled={s.id > step}
                onClick={() => {
                  if (s.id < step) setStep(s.id);
                }}
                className="text-left disabled:cursor-default"
              >
                <div className={`h-1.5 w-full ${active ? 'bg-[#1D4ED8]' : 'bg-[#E6E1D6]'}`} />
                <span
                  className={`mt-1.5 block text-[11px] font-semibold ${
                    step === s.id ? 'text-[#1D4ED8]' : active ? 'text-[#047857]' : 'text-[#8C8980]'
                  }`}
                >
                  0{s.id}. {s.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step Body */}
      <div className="border border-[#DCD7CC] bg-white p-5 sm:p-7">
        {step === 1 && (
          <div className="space-y-5">
            <div className="border border-[#E6E1D6] bg-[#FAF9F6] p-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#575A63] uppercase">Bénéficiaire</span>
                <span className="font-bold text-[#111318]">{event.waveMerchantName}</span>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E6E1D6] pt-3 text-xs">
                <span className="font-semibold text-[#575A63] uppercase">Numéro Wave</span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(event.wavePhone);
                    toast.success('Numéro Wave copié');
                  }}
                  className="inline-flex items-center gap-1.5 font-bold text-[#13294B] tabular-nums"
                >
                  {event.wavePhone}
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E6E1D6] pt-3 text-xs">
                <span className="font-semibold text-[#575A63] uppercase">Montant exact</span>
                <span className="text-base font-extrabold text-[#1D4ED8] tabular-nums">
                  {formatFCFA(event.ticketPrice)}
                </span>
              </div>
            </div>

            <a
              href={event.wavePaymentLink}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-12 w-full items-center justify-center gap-2 bg-[#1D4ED8] px-5 text-sm font-bold text-white transition-[transform,background-color] duration-150 hover:bg-[#1E40AF] active:scale-[0.98]"
            >
              Ouvrir Wave pour payer
              <ExternalLink className="h-4 w-4" />
            </a>

            <p className="text-center text-xs text-[#575A63]">
              Une fois le paiement effectué sur Wave, faites une <strong>capture d&apos;écran du reçu</strong> puis cliquez ci-dessous.
            </p>

            <button
              type="button"
              onClick={() => setStep(2)}
              className="flex min-h-12 w-full items-center justify-center gap-2 bg-[#13294B] px-5 text-sm font-semibold text-white active:scale-[0.98]"
            >
              J&apos;ai payé, continuer
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div>
              <label htmlFor="w-student-phone" className="mb-1.5 block text-xs font-semibold text-[#3A3D45]">
                Votre numéro WhatsApp (étudiant)
              </label>
              <input
                id="w-student-phone"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setProfileKnown(null);
                }}
                placeholder="77 123 45 67"
                className="h-12 w-full border border-[#CFCAC0] bg-[#FAF9F6] px-4 text-base font-medium tabular-nums outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-3 border border-[#E6E1D6] bg-[#FAF9F6] p-3.5">
              <input
                type="checkbox"
                checked={samePayerPhone}
                onChange={(e) => setSamePayerPhone(e.target.checked)}
                className="h-5 w-5 accent-[#13294B]"
              />
              <span className="text-xs font-medium text-[#111318]">
                J&apos;ai payé Wave avec ce même numéro
              </span>
            </label>

            {!samePayerPhone && (
              <div>
                <label htmlFor="w-payer-phone" className="mb-1.5 block text-xs font-semibold text-[#3A3D45]">
                  Numéro Wave ayant effectué le paiement (parent / ami / autre)
                </label>
                <input
                  id="w-payer-phone"
                  type="tel"
                  inputMode="tel"
                  value={wavePayerPhone}
                  onChange={(e) => setWavePayerPhone(e.target.value)}
                  placeholder="78 999 00 11"
                  className="h-12 w-full border border-[#CFCAC0] bg-[#FAF9F6] px-4 text-base font-medium tabular-nums outline-none focus:border-[#1D4ED8] focus:bg-white"
                />
              </div>
            )}

            {profileKnown && (
              <div className="border border-[#047857]/40 bg-[#ECFDF5] p-3 text-xs font-medium text-[#065F46]">
                Dossier retrouvé : <strong>{profileKnown}</strong>
              </div>
            )}

            {needsProfile && (
              <div className="space-y-3 border border-[#DCD7CC] bg-[#FAF9F6] p-4">
                <p className="text-xs font-bold text-[#13294B]">
                  Complétez votre identité (première inscription) :
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Prénom"
                    className="h-12 border border-[#CFCAC0] bg-white px-3.5 text-base outline-none focus:border-[#1D4ED8]"
                  />
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Nom"
                    className="h-12 border border-[#CFCAC0] bg-white px-3.5 text-base outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <select
                  value={classCode}
                  onChange={(e) => setClassCode(e.target.value)}
                  className="h-12 w-full border border-[#CFCAC0] bg-white px-3 text-base outline-none focus:border-[#1D4ED8]"
                >
                  {event.classes.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="flex min-h-12 items-center justify-center gap-1.5 border border-[#CFCAC0] text-sm font-semibold text-[#3A3D45]"
              >
                <ArrowLeft className="h-4 w-4" />
                Retour
              </button>
              <button
                type="button"
                disabled={checkingPhone}
                onClick={() => void handleStep2Next()}
                className="flex min-h-12 items-center justify-center gap-1.5 bg-[#13294B] text-sm font-semibold text-white disabled:opacity-60"
              >
                {checkingPhone ? 'Vérification...' : 'Importer capture'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <form onSubmit={handleFinalSubmit} className="space-y-5">
            <div>
              <label className="mb-2 block text-xs font-semibold text-[#3A3D45]">
                Capture d&apos;écran du reçu Wave (obligatoire)
              </label>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => handleProofPick(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex min-h-44 w-full flex-col items-center justify-center gap-2 border-2 border-dashed border-[#13294B]/40 bg-[#FAF9F6] p-5 text-center transition-[border-color] duration-150 hover:border-[#13294B]"
              >
                {proofPreview ? (
                  <img
                    src={proofPreview}
                    alt="Aperçu reçu Wave"
                    className="max-h-64 border border-[#DCD7CC] object-contain"
                  />
                ) : (
                  <>
                    <Upload className="h-7 w-7 text-[#13294B]" strokeWidth={1.6} />
                    <span className="text-sm font-bold text-[#111318]">
                      Importer ma capture d&apos;écran Wave
                    </span>
                    <span className="text-xs text-[#575A63]">
                      Capture visible uniquement par le trésorier du comité
                    </span>
                  </>
                )}
              </button>
            </div>

            <div>
              <label htmlFor="w-tx-opt" className="mb-1.5 block text-xs font-semibold text-[#575A63]">
                ID de transaction Wave <span className="font-normal">(facultatif)</span>
              </label>
              <input
                id="w-tx-opt"
                type="text"
                value={waveTxId}
                onChange={(e) => setWaveTxId(e.target.value.toUpperCase())}
                placeholder="Laissez vide — la capture suffit"
                className="h-12 w-full border border-[#CFCAC0] bg-[#FAF9F6] px-4 text-base uppercase outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-3 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="flex min-h-12 items-center justify-center gap-1 border border-[#CFCAC0] text-sm font-semibold text-[#3A3D45]"
              >
                <ArrowLeft className="h-4 w-4" />
                Retour
              </button>
              <button
                type="submit"
                disabled={mutation.isPending}
                className="col-span-2 flex min-h-12 items-center justify-center bg-[#1D4ED8] px-4 text-sm font-bold text-white transition-[transform,background-color] duration-150 hover:bg-[#1E40AF] active:scale-[0.98] disabled:opacity-60"
              >
                {mutation.isPending ? 'Envoi en cours...' : 'Finaliser mon paiement'}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

interface TicketLookupSectionProps {
  event: EventSettings;
  initialPhone: string;
  onGoToWave: (phone: string) => void;
}

export function TicketLookupSection({
  event,
  initialPhone,
  onGoToWave,
}: TicketLookupSectionProps) {
  const [phone, setPhone] = useState(initialPhone);
  const [result, setResult] = useState<LookupResponse | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (initialPhone) setPhone(initialPhone);
  }, [initialPhone]);

  const mutation = useMutation({
    mutationFn: lookupByPhone,
    onSuccess: (data) => {
      setResult(data);
      setNotFound(false);
    },
    onError: (err: Error) => {
      setResult(null);
      setNotFound(true);
      toast.error(err.message);
    },
  });

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!phone.trim()) return;
    mutation.mutate(phone.trim());
  }

  return (
    <section className="mx-auto max-w-2xl px-4 py-6 sm:px-6 lg:py-10">
      <div className="border border-[#DCD7CC] bg-white p-5 text-center sm:p-6">
        <p className="text-[11px] font-bold tracking-[0.14em] text-[#13294B] uppercase">
          Reçu & E-Billet QR Code
        </p>
        <h2 className="mt-1 text-xl font-extrabold text-[#111318] sm:text-2xl">
          Téléchargez votre Pass Officiel
        </h2>
        <p className="mt-1.5 text-xs text-[#575A63] sm:text-sm">
          Entrez votre numéro WhatsApp pour consulter votre statut ou télécharger votre reçu-billet.
        </p>

        <form onSubmit={handleSearch} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <input
            type="tel"
            inputMode="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="77 123 45 67"
            className="h-12 flex-1 border border-[#CFCAC0] bg-[#FAF9F6] px-4 text-base font-medium tabular-nums outline-none focus:border-[#1D4ED8] focus:bg-white"
          />
          <button
            type="submit"
            disabled={mutation.isPending}
            className="inline-flex h-12 items-center justify-center gap-2 bg-[#13294B] px-6 text-sm font-bold text-white active:scale-[0.98]"
          >
            <Search className="h-4 w-4" />
            {mutation.isPending ? 'Recherche...' : 'Vérifier'}
          </button>
        </form>
      </div>

      {notFound && (
        <div className="mt-5 border border-[#DCD7CC] bg-white p-5 text-center text-sm text-[#575A63]">
          Aucun dossier trouvé pour ce numéro. Créez d&apos;abord votre affiche « J&apos;y serai ! ».
        </div>
      )}

      {result && (
        <div className="mt-6">
          {result.ticket ? (
            <TicketCard ticket={result.ticket} event={event} />
          ) : result.latestPayment?.status === 'PENDING' ? (
            <div className="border border-[#B45309] bg-[#FFFBEB] p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#B45309] uppercase">
                <Clock className="h-4 w-4" />
                Capture Wave en cours de vérification
              </div>
              <p className="mt-2 text-sm text-[#111318]">
                Bonjour <strong>{result.participant.firstName} {result.participant.lastName}</strong>. Votre preuve (payeur{' '}
                <strong className="tabular-nums">{result.latestPayment.wavePayerPhone || result.participant.phone}</strong>, envoyée le{' '}
                {formatDateTime(result.latestPayment.createdAt)}) est en cours de validation par le trésorier.
              </p>
            </div>
          ) : result.latestPayment?.status === 'REJECTED' ? (
            <div className="border border-[#B91C1C] bg-[#FEF2F2] p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#B91C1C] uppercase">
                <AlertCircle className="h-4 w-4" />
                Preuve Wave rejetée
              </div>
              <p className="mt-2 text-sm text-[#111318]">
                Motif : <strong>{result.latestPayment.rejectionReason || 'Capture non lisible ou paiement introuvable'}</strong>.
              </p>
              <button
                type="button"
                onClick={() => onGoToWave(result.participant.phone)}
                className="mt-4 min-h-11 w-full bg-[#13294B] px-4 text-xs font-bold text-white sm:w-auto"
              >
                Envoyer une nouvelle capture Wave
              </button>
            </div>
          ) : (
            <div className="border border-[#DCD7CC] bg-white p-5">
              <p className="text-xs font-bold text-[#13294B] uppercase">
                Affiche enregistrée · {result.participant.registrationCode}
              </p>
              <p className="mt-2 text-sm text-[#111318]">
                <strong>{result.participant.firstName} {result.participant.lastName}</strong> ({result.participant.classLabel}), aucun paiement n&apos;est encore validé pour votre dossier.
              </p>
              {event.ticketingEnabled && (
                <button
                  type="button"
                  onClick={() => onGoToWave(result.participant.phone)}
                  className="mt-4 min-h-11 w-full bg-[#1D4ED8] px-5 text-xs font-bold text-white sm:w-auto"
                >
                  Régler mon ticket ({formatFCFA(event.ticketPrice)})
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
