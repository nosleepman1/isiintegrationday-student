import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  AlertCircle,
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
}

export function WavePaymentSection({
  event,
  initialPhone,
  onSubmitted,
}: WavePaymentSectionProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [phone, setPhone] = useState(initialPhone);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [classCode, setClassCode] = useState(event.classes[0]?.code ?? '');
  const [needsProfile, setNeedsProfile] = useState(false);
  const [waveTxId, setWaveTxId] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string>('');
  const [submittedOk, setSubmittedOk] = useState(false);

  useEffect(() => {
    if (initialPhone) setPhone(initialPhone);
  }, [initialPhone]);

  const mutation = useMutation({
    mutationFn: submitWaveProof,
    onSuccess: (res) => {
      setSubmittedOk(true);
      toast.success('Preuve Wave envoyée ! Le comité valide votre ticket sous peu.');
      onSubmitted(res.participant.phone);
    },
    onError: (err: Error) => {
      if (err.message.includes('prénom')) {
        setNeedsProfile(true);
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

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!proofFile) {
      toast.error('Veuillez importer la capture d\'écran de votre reçu Wave.');
      return;
    }
    const fd = new FormData();
    fd.append('phone', phone.trim());
    fd.append('waveTransactionId', waveTxId.trim());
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
      <section className="mx-auto max-w-3xl px-6 py-16 text-center">
        <p className="font-mono text-xs tracking-[0.14em] text-[#575A63] uppercase">
          02 / Billetterie Wave
        </p>
        <h2 className="mt-2 font-serif text-4xl text-[#111318]">
          Ouverture imminente de la billetterie
        </h2>
        <p className="mt-3 text-sm text-[#575A63]">
          Le comité finalise le tarif définitif. Créez dès maintenant votre affiche « J&apos;y serai ! » pour réserver votre priorité.
        </p>
      </section>
    );
  }

  return (
    <section className="border-t border-[#DCD7CC]">
      <div className="mx-auto grid max-w-6xl grid-cols-1 lg:grid-cols-12">
        {/* Step 1: Wave Payment Link Instructions */}
        <div className="border-b border-[#DCD7CC] p-6 sm:p-10 lg:col-span-5 lg:border-r lg:border-b-0">
          <p className="font-mono text-[11px] font-medium tracking-[0.14em] text-[#575A63] uppercase">
            02 / Billetterie Wave
          </p>
          <h2 className="mt-1 font-serif text-4xl leading-none text-[#111318]">
            Réglez par Wave en 2 étapes
          </h2>

          <div className="mt-8 border-t border-b border-[#DCD7CC] py-5">
            <span className="font-mono text-[11px] text-[#575A63] uppercase">
              Tarif officiel du ticket
            </span>
            <p className="mt-1 font-mono text-3xl font-semibold text-[#13294B] tabular-nums">
              {formatFCFA(event.ticketPrice)}
            </p>
          </div>

          <ol className="mt-6 space-y-5 text-sm text-[#3A3D45]">
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#13294B]">01</span>
              <div>
                <p className="font-medium text-[#111318]">Effectuez le paiement sur Wave</p>
                <p className="mt-0.5 text-xs text-[#575A63]">
                  Ouvrez le lien officiel du comité ou payez sur le numéro marchand ci-dessous.
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#13294B]">02</span>
              <div>
                <p className="font-medium text-[#111318]">Faites une capture & relevez l&apos;ID de transaction</p>
                <p className="mt-0.5 text-xs text-[#575A63]">
                  L&apos;ID figure sur le reçu Wave (ex. <span className="font-mono">T2026...</span>). Il garantit l&apos;unicité de votre paiement.
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-[#13294B]">03</span>
              <div>
                <p className="font-medium text-[#111318]">Validation & E-Billet QR Code</p>
                <p className="mt-0.5 text-xs text-[#575A63]">
                  Dès vérification par le trésorier, votre E-Billet nominatif signé apparaît dans l&apos;onglet « Mon E-Billet ».
                </p>
              </div>
            </li>
          </ol>

          <div className="mt-8 space-y-3 border border-[#DCD7CC] bg-white p-4">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono text-[#575A63] uppercase">Marchand</span>
              <span className="font-semibold text-[#111318]">{event.waveMerchantName}</span>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono text-[#575A63] uppercase">Numéro Wave</span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(event.wavePhone);
                  toast.success('Numéro Wave copié');
                }}
                className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#13294B] hover:underline"
              >
                {event.wavePhone}
                <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>
            <a
              href={event.wavePaymentLink}
              target="_blank"
              rel="noreferrer"
              className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 bg-[#13294B] px-4 py-2.5 text-sm font-medium text-[#F7F5F0] transition-[transform,background-color] duration-150 hover:bg-[#1C3B6B] active:scale-[0.98]"
            >
              Ouvrir le lien de paiement Wave
              <ExternalLink className="h-4 w-4" strokeWidth={1.5} />
            </a>
          </div>
        </div>

        {/* Step 2: Upload Wave Screenshot + Transaction ID */}
        <div className="p-6 sm:p-10 lg:col-span-7">
          <h3 className="font-serif text-3xl text-[#111318]">
            Soumettre ma preuve de paiement
          </h3>
          <p className="mt-1 text-sm text-[#575A63]">
            Utilisez le même numéro WhatsApp que pour votre affiche « J&apos;y serai ! » afin de relier automatiquement votre photo.
          </p>

          {submittedOk ? (
            <div className="mt-8 border border-[#047857] bg-[#ECFDF5] p-6">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[#047857] uppercase">
                <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
                Preuve transmise au comité
              </div>
              <p className="mt-2 text-sm text-[#111318]">
                Votre capture et votre ID de transaction <span className="font-mono font-semibold">{waveTxId.toUpperCase()}</span> ont bien été enregistrés. Un administrateur va vérifier la transaction et activer votre E-Billet QR.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmittedOk(false);
                  setWaveTxId('');
                  setProofFile(null);
                  setProofPreview('');
                }}
                className="mt-4 border border-[#047857] px-4 py-2 text-xs font-semibold text-[#047857]"
              >
                Soumettre pour un autre étudiant
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="wave-phone" className="mb-1.5 block font-mono text-[11px] tracking-[0.1em] text-[#575A63] uppercase">
                    Téléphone WhatsApp
                  </label>
                  <input
                    id="wave-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="77 123 45 67"
                    className="h-11 w-full border border-[#CFCAC0] bg-white px-3.5 font-mono text-sm outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <div>
                  <label htmlFor="wave-tx" className="mb-1.5 block font-mono text-[11px] tracking-[0.1em] text-[#575A63] uppercase">
                    ID de transaction Wave
                  </label>
                  <input
                    id="wave-tx"
                    type="text"
                    required
                    value={waveTxId}
                    onChange={(e) => setWaveTxId(e.target.value.toUpperCase())}
                    placeholder="Ex. T4G8K9P2L1"
                    className="h-11 w-full border border-[#CFCAC0] bg-white px-3.5 font-mono text-sm uppercase outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              {needsProfile && (
                <div className="grid grid-cols-1 gap-4 border border-[#DCD7CC] bg-white p-4 sm:grid-cols-3">
                  <div className="sm:col-span-3">
                    <p className="text-xs font-medium text-[#13294B]">
                      Numéro non encore enregistré dans « J&apos;y serai ! » — complétez votre identité :
                    </p>
                  </div>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Prénom"
                    className="h-10 border border-[#CFCAC0] px-3 text-sm outline-none focus:border-[#1D4ED8]"
                  />
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Nom"
                    className="h-10 border border-[#CFCAC0] px-3 text-sm outline-none focus:border-[#1D4ED8]"
                  />
                  <select
                    value={classCode}
                    onChange={(e) => setClassCode(e.target.value)}
                    className="h-10 border border-[#CFCAC0] bg-white px-2.5 text-sm outline-none focus:border-[#1D4ED8]"
                  >
                    {event.classes.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1.5 block font-mono text-[11px] tracking-[0.1em] text-[#575A63] uppercase">
                  Capture d&apos;écran du reçu Wave (JPG/PNG)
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
                  className="flex min-h-36 w-full flex-col items-center justify-center gap-2 border border-dashed border-[#A8A295] bg-white p-5 text-center transition-[border-color,background-color] duration-150 hover:border-[#13294B] hover:bg-[#FAF8F4]"
                >
                  {proofPreview ? (
                    <img
                      src={proofPreview}
                      alt="Aperçu reçu Wave"
                      className="max-h-48 border border-[#DCD7CC] object-contain"
                    />
                  ) : (
                    <>
                      <Upload className="h-6 w-6 text-[#13294B]" strokeWidth={1.5} />
                      <span className="text-sm font-medium text-[#111318]">
                        Cliquez pour importer votre capture Wave
                      </span>
                      <span className="font-mono text-[11px] text-[#575A63]">
                        PNG, JPG ou WebP · 5 Mo max · Visible uniquement par le trésorier
                      </span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="submit"
                disabled={mutation.isPending}
                className="flex min-h-12 w-full items-center justify-center gap-2 bg-[#1D4ED8] px-6 py-3 text-sm font-semibold text-white transition-[transform,background-color,opacity] duration-150 hover:bg-[#1E40AF] active:scale-[0.98] disabled:opacity-60"
              >
                {mutation.isPending
                  ? 'Envoi de la preuve...'
                  : `Envoyer ma preuve (${formatFCFA(event.ticketPrice)})`}
              </button>
            </form>
          )}
        </div>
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
    <section className="border-t border-[#DCD7CC] py-12">
      <div className="mx-auto max-w-3xl px-6">
        <div className="text-center">
          <p className="font-mono text-[11px] tracking-[0.14em] text-[#575A63] uppercase">
            03 / Suivi & E-Billet QR Code
          </p>
          <h2 className="mt-1 font-serif text-4xl text-[#111318]">
            Retrouvez votre statut et votre E-Billet
          </h2>
          <p className="mt-2 text-sm text-[#575A63]">
            Saisissez votre numéro WhatsApp pour consulter l&apos;avancement de votre validation ou télécharger votre billet (Wave ou Cash).
          </p>
        </div>

        <form onSubmit={handleSearch} className="mx-auto mt-6 flex max-w-lg gap-2">
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="77 123 45 67"
            className="h-12 flex-1 border border-[#CFCAC0] bg-white px-4 font-mono text-sm outline-none focus:border-[#1D4ED8]"
          />
          <button
            type="submit"
            disabled={mutation.isPending}
            className="inline-flex h-12 items-center gap-2 bg-[#13294B] px-5 text-sm font-medium text-[#F7F5F0] transition-[transform,background-color] duration-150 hover:bg-[#1C3B6B] active:scale-[0.98]"
          >
            <Search className="h-4 w-4" strokeWidth={1.75} />
            {mutation.isPending ? 'Recherche...' : 'Vérifier'}
          </button>
        </form>

        {notFound && (
          <div className="mt-8 border border-[#DCD7CC] bg-white p-6 text-center text-sm text-[#575A63]">
            Aucun dossier trouvé pour ce numéro. Commencez par créer votre affiche « J&apos;y serai ! ».
          </div>
        )}

        {result && (
          <div className="mt-8">
            {result.ticket ? (
              <TicketCard ticket={result.ticket} event={event} />
            ) : result.latestPayment?.status === 'PENDING' ? (
              <div className="border border-[#B45309] bg-[#FFFBEB] p-6">
                <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[#B45309] uppercase">
                  <Clock className="h-4 w-4" strokeWidth={2} />
                  Preuve Wave en cours de vérification
                </div>
                <p className="mt-2 text-sm text-[#111318]">
                  Bonjour <strong>{result.participant.firstName} {result.participant.lastName}</strong> ({result.participant.classLabel}). Votre transaction <span className="font-mono font-semibold">{result.latestPayment.waveTransactionId}</span> soumise le {formatDateTime(result.latestPayment.createdAt)} est en cours de contrôle par le trésorier.
                </p>
              </div>
            ) : result.latestPayment?.status === 'REJECTED' ? (
              <div className="border border-[#B91C1C] bg-[#FEF2F2] p-6">
                <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[#B91C1C] uppercase">
                  <AlertCircle className="h-4 w-4" strokeWidth={2} />
                  Preuve Wave rejetée
                </div>
                <p className="mt-2 text-sm text-[#111318]">
                  Motif : <strong>{result.latestPayment.rejectionReason || 'Transaction non vérifiée'}</strong>. Vous pouvez soumettre une nouvelle capture valide.
                </p>
                <button
                  type="button"
                  onClick={() => onGoToWave(result.participant.phone)}
                  className="mt-4 bg-[#13294B] px-4 py-2 text-xs font-medium text-white"
                >
                  Soumettre une nouvelle preuve Wave
                </button>
              </div>
            ) : (
              <div className="border border-[#DCD7CC] bg-white p-6">
                <p className="font-mono text-xs text-[#13294B] uppercase">
                  Inscrit « J&apos;y serai ! » · Code {result.participant.registrationCode}
                </p>
                <p className="mt-2 text-sm text-[#111318]">
                  <strong>{result.participant.firstName} {result.participant.lastName}</strong> ({result.participant.classLabel}), votre affiche est bien comptabilisée, mais aucun paiement n&apos;est encore enregistré.
                </p>
                {event.ticketingEnabled && (
                  <button
                    type="button"
                    onClick={() => onGoToWave(result.participant.phone)}
                    className="mt-4 bg-[#1D4ED8] px-4 py-2.5 text-xs font-semibold text-white"
                  >
                    Régler mon ticket ({formatFCFA(event.ticketPrice)})
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
