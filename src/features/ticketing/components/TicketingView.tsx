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
  { id: 1, label: 'Wave' },
  { id: 2, label: 'Numéro' },
  { id: 3, label: 'Capture' },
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
      toast.success('Capture envoyée !');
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
      toast.error('Max 5 Mo');
      return;
    }
    setProofFile(file);
    const reader = new FileReader();
    reader.onload = () => setProofPreview(String(reader.result));
    reader.readAsDataURL(file);
  }

  async function handleStep2Next() {
    if (phone.replace(/\D/g, '').length < 8) {
      toast.error('Numéro WhatsApp invalide');
      return;
    }
    if (!samePayerPhone && wavePayerPhone.replace(/\D/g, '').length < 8) {
      toast.error('Numéro payeur Wave invalide');
      return;
    }

    if (!profileKnown && !needsProfile) {
      setCheckingPhone(true);
      try {
        const res = await lookupByPhone(phone.trim());
        setProfileKnown(`${res.participant.firstName} ${res.participant.lastName}`);
        setNeedsProfile(false);
        setStep(3);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      } catch {
        setNeedsProfile(true);
        return;
      } finally {
        setCheckingPhone(false);
      }
    }

    if (needsProfile && (firstName.trim().length < 2 || lastName.trim().length < 2)) {
      toast.error('Prénom et nom requis');
      return;
    }

    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleFinalSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!proofFile) {
      toast.error('Capture Wave requise');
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
      <div className="mx-auto max-w-md border border-[#DCD7CC] bg-white p-6 text-center">
        <h2 className="text-base font-bold text-[#111318]">Billetterie bientôt ouverte</h2>
      </div>
    );
  }

  if (submittedPhone) {
    return (
      <div className="mx-auto max-w-md border border-[#047857] bg-white p-5 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-[#047857]" />
        <h2 className="mt-3 text-lg font-extrabold text-[#111318]">Preuve envoyée</h2>
        <button
          type="button"
          onClick={() => onGoToLookup(submittedPhone)}
          className="mt-4 flex min-h-12 w-full items-center justify-center bg-[#13294B] text-sm font-bold text-white"
        >
          Voir mon billet
        </button>
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-md border border-[#DCD7CC] bg-white p-4 sm:p-6">
      {/* Compact Stepper */}
      <div className="mb-4">
        <div className="flex items-center justify-between">
          <h1 className="text-base font-extrabold text-[#111318]">Ticket Wave</h1>
          <span className="text-xs font-extrabold text-[#1D4ED8] tabular-nums">
            {formatFCFA(event.ticketPrice)}
          </span>
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-1.5">
          {WAVE_STEPS.map((s) => (
            <button
              key={s.id}
              type="button"
              disabled={s.id > step}
              onClick={() => {
                if (s.id < step) setStep(s.id);
              }}
              className="text-left disabled:cursor-default"
            >
              <div className={`h-1.5 w-full ${step >= s.id ? 'bg-[#1D4ED8]' : 'bg-[#E6E1D6]'}`} />
              <span
                className={`mt-1 block text-[10px] font-bold uppercase ${
                  step === s.id ? 'text-[#1D4ED8]' : 'text-[#8C8980]'
                }`}
              >
                {s.label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {step === 1 && (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between border border-[#E6E1D6] bg-[#FAF9F6] px-3.5 py-3 text-xs">
            <span className="font-semibold text-[#575A63]">Wave</span>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(event.wavePhone);
                toast.success('Copié');
              }}
              className="inline-flex items-center gap-1.5 font-bold text-[#13294B] tabular-nums"
            >
              {event.wavePhone}
              <Copy className="h-3.5 w-3.5" />
            </button>
          </div>

          <a
            href={event.wavePaymentLink}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-12 w-full items-center justify-center gap-2 bg-[#1D4ED8] text-sm font-bold text-white active:scale-[0.98]"
          >
            Payer sur Wave
            <ExternalLink className="h-4 w-4" />
          </a>

          <button
            type="button"
            onClick={() => setStep(2)}
            className="flex min-h-12 w-full items-center justify-center gap-2 bg-[#13294B] text-sm font-bold text-white active:scale-[0.98]"
          >
            J&apos;ai payé · Suivant
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3.5">
          <div>
            <label htmlFor="w-student-phone" className="mb-1 block text-xs font-semibold text-[#3A3D45]">
              WhatsApp étudiant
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
              className="h-12 w-full border border-[#CFCAC0] bg-[#FAF9F6] px-3.5 text-base font-medium tabular-nums outline-none focus:border-[#1D4ED8] focus:bg-white"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 border border-[#E6E1D6] bg-[#FAF9F6] px-3.5 py-3">
            <input
              type="checkbox"
              checked={samePayerPhone}
              onChange={(e) => setSamePayerPhone(e.target.checked)}
              className="h-4 w-4 accent-[#13294B]"
            />
            <span className="text-xs font-semibold text-[#111318]">
              Payé avec ce même numéro
            </span>
          </label>

          {!samePayerPhone && (
            <div>
              <label htmlFor="w-payer-phone" className="mb-1 block text-xs font-semibold text-[#3A3D45]">
                Numéro Wave payeur
              </label>
              <input
                id="w-payer-phone"
                type="tel"
                inputMode="tel"
                value={wavePayerPhone}
                onChange={(e) => setWavePayerPhone(e.target.value)}
                placeholder="78 999 00 11"
                className="h-12 w-full border border-[#CFCAC0] bg-[#FAF9F6] px-3.5 text-base font-medium tabular-nums outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>
          )}

          {needsProfile && (
            <div className="space-y-2.5 border-t border-[#E6E1D6] pt-3">
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Prénom"
                  className="h-12 border border-[#CFCAC0] bg-[#FAF9F6] px-3 text-base outline-none focus:border-[#1D4ED8] focus:bg-white"
                />
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Nom"
                  className="h-12 border border-[#CFCAC0] bg-[#FAF9F6] px-3 text-base outline-none focus:border-[#1D4ED8] focus:bg-white"
                />
              </div>
              <select
                value={classCode}
                onChange={(e) => setClassCode(e.target.value)}
                className="h-12 w-full border border-[#CFCAC0] bg-[#FAF9F6] px-3 text-base outline-none focus:border-[#1D4ED8] focus:bg-white"
              >
                {event.classes.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="flex min-h-12 items-center justify-center gap-1 border border-[#CFCAC0] text-sm font-semibold text-[#3A3D45]"
            >
              <ArrowLeft className="h-4 w-4" />
              Retour
            </button>
            <button
              type="button"
              disabled={checkingPhone}
              onClick={() => void handleStep2Next()}
              className="flex min-h-12 items-center justify-center gap-1 bg-[#13294B] text-sm font-bold text-white disabled:opacity-60"
            >
              {checkingPhone ? '...' : 'Suivant'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <form onSubmit={handleFinalSubmit} className="space-y-3.5">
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
            className="flex min-h-40 w-full flex-col items-center justify-center gap-2 border-2 border-dashed border-[#13294B]/40 bg-[#FAF9F6] p-4 text-center"
          >
            {proofPreview ? (
              <img
                src={proofPreview}
                alt="Capture Wave"
                className="max-h-56 border border-[#DCD7CC] object-contain"
              />
            ) : (
              <>
                <Upload className="h-6 w-6 text-[#13294B]" />
                <span className="text-sm font-bold text-[#111318]">
                  Importer capture Wave
                </span>
              </>
            )}
          </button>

          <input
            type="text"
            value={waveTxId}
            onChange={(e) => setWaveTxId(e.target.value.toUpperCase())}
            placeholder="ID transaction Wave (optionnel)"
            className="h-12 w-full border border-[#CFCAC0] bg-[#FAF9F6] px-3.5 text-base uppercase outline-none focus:border-[#1D4ED8] focus:bg-white"
          />

          <div className="grid grid-cols-3 gap-2.5">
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
              className="col-span-2 flex min-h-12 items-center justify-center bg-[#1D4ED8] text-sm font-bold text-white active:scale-[0.98] disabled:opacity-60"
            >
              {mutation.isPending ? 'Envoi...' : 'Valider'}
            </button>
          </div>
        </form>
      )}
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
    <section className="mx-auto max-w-md space-y-4">
      <form onSubmit={handleSearch} className="space-y-3 border border-[#DCD7CC] bg-white p-4">
        <h1 className="text-base font-extrabold text-[#111318]">Mon E-Billet</h1>
        <input
          type="tel"
          inputMode="tel"
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Numéro WhatsApp (77 123 45 67)"
          className="h-12 w-full border border-[#CFCAC0] bg-[#FAF9F6] px-3.5 text-base font-medium tabular-nums outline-none focus:border-[#1D4ED8] focus:bg-white"
        />
        <button
          type="submit"
          disabled={mutation.isPending}
          className="flex min-h-12 w-full items-center justify-center gap-2 bg-[#13294B] text-sm font-bold text-white active:scale-[0.98]"
        >
          <Search className="h-4 w-4" />
          {mutation.isPending ? 'Recherche...' : 'Afficher mon reçu'}
        </button>
      </form>

      {notFound && (
        <div className="border border-[#DCD7CC] bg-white p-4 text-center text-xs font-medium text-[#575A63]">
          Aucun dossier trouvé pour ce numéro.
        </div>
      )}

      {result && (
        <div>
          {result.ticket ? (
            <TicketCard ticket={result.ticket} event={event} />
          ) : result.latestPayment?.status === 'PENDING' ? (
            <div className="border border-[#B45309] bg-[#FFFBEB] p-4 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-[#B45309] uppercase">
                <Clock className="h-4 w-4" />
                Validation en cours
              </div>
              <p className="mt-1.5 text-[#111318]">
                {result.participant.firstName} {result.participant.lastName} · Envoyé le{' '}
                {formatDateTime(result.latestPayment.createdAt)}
              </p>
            </div>
          ) : result.latestPayment?.status === 'REJECTED' ? (
            <div className="border border-[#B91C1C] bg-[#FEF2F2] p-4 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-[#B91C1C] uppercase">
                <AlertCircle className="h-4 w-4" />
                Preuve refusée
              </div>
              <p className="mt-1.5 text-[#111318]">{result.latestPayment.rejectionReason}</p>
              <button
                type="button"
                onClick={() => onGoToWave(result.participant.phone)}
                className="mt-3 min-h-11 w-full bg-[#13294B] text-xs font-bold text-white"
              >
                Renvoyer ma capture
              </button>
            </div>
          ) : (
            <div className="border border-[#DCD7CC] bg-white p-4 text-xs">
              <p className="font-bold text-[#111318]">
                {result.participant.firstName} {result.participant.lastName} · Pas encore payé
              </p>
              {event.ticketingEnabled && (
                <button
                  type="button"
                  onClick={() => onGoToWave(result.participant.phone)}
                  className="mt-3 min-h-11 w-full bg-[#1D4ED8] text-xs font-bold text-white"
                >
                  Payer ({formatFCFA(event.ticketPrice)})
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
