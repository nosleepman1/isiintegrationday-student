import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Phone,
  Search,
  Ticket,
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
  { id: 3, label: 'Capture' },
] as const;

export function WavePaymentSection({
  event,
  initialPhone,
  onSubmitted,
  onGoToLookup,
}: WavePaymentSectionProps) {
  const shouldReduceMotion = useReducedMotion();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [direction, setDirection] = useState(1);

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

  function switchStep(next: 1 | 2 | 3) {
    setDirection(next > step ? 1 : -1);
    setStep(next);
  }

  const mutation = useMutation({
    mutationFn: submitWaveProof,
    onSuccess: (res) => {
      setSubmittedPhone(res.participant.phone);
      toast.success('Capture Wave envoyée !');
      onSubmitted(res.participant.phone);
    },
    onError: (err: Error) => {
      if (err.message.toLowerCase().includes('prénom')) {
        setNeedsProfile(true);
        switchStep(2);
      }
      toast.error(err.message);
    },
  });

  function handleProofPick(file?: File) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image trop lourde (max 5 Mo)');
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
        switchStep(3);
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

    switchStep(3);
  }

  function handleFinalSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!proofFile) {
      toast.error('Capture du reçu Wave requise');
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

  const slideVariants = {
    enter: (dir: number) => (shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: dir * 22 }),
    center: { opacity: 1, x: 0 },
    exit: (dir: number) => (shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: dir * -22 }),
  };

  if (!event.ticketingEnabled) {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-[#E2E8F0] bg-white p-8 text-center shadow-sm">
        <h2 className="text-lg font-extrabold text-[#0F172A]">Billetterie bientôt ouverte</h2>
      </div>
    );
  }

  if (submittedPhone) {
    return (
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="mx-auto max-w-md rounded-3xl border border-[#047857]/30 bg-white p-7 text-center shadow-[0_14px_40px_-14px_rgba(4,120,87,0.2)]"
      >
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#047857]">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h2 className="mt-4 text-xl font-extrabold text-[#0F172A]">Preuve Wave transmise !</h2>
        <p className="mt-2 text-xs text-[#64748B]">
          Un trésorier valide votre capture et débloque votre Pass QR Code.
        </p>
        <motion.button
          whileTap={{ scale: 0.97 }}
          type="button"
          onClick={() => onGoToLookup(submittedPhone)}
          className="mt-5 flex min-h-12 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#0F2342] to-[#1D4ED8] text-sm font-bold text-white"
        >
          Suivre mon E-Billet
        </motion.button>
      </motion.div>
    );
  }

  return (
    <section className="mx-auto max-w-lg rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-[0_14px_40px_-14px_rgba(19,41,75,0.14)] sm:p-7">
      {/* Animated Stepper */}
      <div className="mb-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E0F7FF] text-[#0284C7]">
              <Ticket className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#0F172A]">Billetterie Wave</h2>
              <p className="text-[11px] font-medium text-[#64748B]">
                Étape {step} sur 3 · {WAVE_STEPS[step - 1].label}
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-extrabold text-[#1D4ED8] tabular-nums">
            {formatFCFA(event.ticketPrice)}
          </span>
        </div>

        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-[#0284C7] via-[#1D4ED8] to-[#13294B]"
            initial={false}
            animate={{ width: `${(step / 3) * 100}%` }}
            transition={{ type: 'spring', stiffness: 280, damping: 28 }}
          />
        </div>
      </div>

      <AnimatePresence mode="wait" custom={direction}>
        {step === 1 && (
          <motion.div
            key="w-1"
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.2 }}
            className="space-y-4"
          >
            {/* Wave Payment Highlight Card */}
            <div className="rounded-2xl bg-gradient-to-br from-[#0F2342] to-[#1B3A6B] p-5 text-white">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white/75">Bénéficiaire</span>
                <span className="font-bold">{event.waveMerchantName}</span>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-white/15 pt-3 text-xs">
                <span className="font-semibold text-white/75">Numéro Wave</span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(event.wavePhone);
                    toast.success('Numéro Wave copié');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1 font-bold text-[#D6A84F] tabular-nums"
                >
                  {event.wavePhone}
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-4 flex items-baseline justify-between border-t border-white/15 pt-3">
                <span className="text-xs font-semibold text-white/75">Tarif officiel</span>
                <span className="text-2xl font-extrabold text-white tabular-nums">
                  {formatFCFA(event.ticketPrice)}
                </span>
              </div>
            </div>

            <motion.a
              whileTap={{ scale: 0.97 }}
              href={event.wavePaymentLink}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1DC4FF] text-sm font-extrabold text-[#0B1B34] shadow-sm transition-[opacity] duration-150 hover:opacity-95"
            >
              Ouvrir Wave pour payer
              <ExternalLink className="h-4 w-4" />
            </motion.a>

            <motion.button
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={() => switchStep(2)}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0F2342] to-[#1D4ED8] text-sm font-bold text-white"
            >
              J&apos;ai payé · Continuer
              <ArrowRight className="h-4 w-4" />
            </motion.button>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="w-2"
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.2 }}
            className="space-y-4"
          >
            <div>
              <label htmlFor="w-student-phone" className="mb-1.5 block text-xs font-bold text-[#334155]">
                Numéro WhatsApp étudiant
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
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
                  className="h-12 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] pr-3.5 pl-10 text-base font-medium tabular-nums outline-none focus:border-[#1D4ED8] focus:bg-white focus:ring-4 focus:ring-[#1D4ED8]/10"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3.5">
              <input
                type="checkbox"
                checked={samePayerPhone}
                onChange={(e) => setSamePayerPhone(e.target.checked)}
                className="h-5 w-5 accent-[#1D4ED8]"
              />
              <span className="text-xs font-bold text-[#0F172A]">
                Payé Wave avec ce même numéro
              </span>
            </label>

            {!samePayerPhone && (
              <div>
                <label htmlFor="w-payer-phone" className="mb-1.5 block text-xs font-bold text-[#334155]">
                  Numéro Wave qui a effectué le paiement
                </label>
                <input
                  id="w-payer-phone"
                  type="tel"
                  inputMode="tel"
                  value={wavePayerPhone}
                  onChange={(e) => setWavePayerPhone(e.target.value)}
                  placeholder="78 999 00 11"
                  className="h-12 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 text-base font-medium tabular-nums outline-none focus:border-[#1D4ED8] focus:bg-white focus:ring-4 focus:ring-[#1D4ED8]/10"
                />
              </div>
            )}

            {needsProfile && (
              <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Prénom"
                    className="h-12 rounded-xl border border-[#CBD5E1] bg-white px-3 text-base outline-none focus:border-[#1D4ED8]"
                  />
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Nom"
                    className="h-12 rounded-xl border border-[#CBD5E1] bg-white px-3 text-base outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <select
                  value={classCode}
                  onChange={(e) => setClassCode(e.target.value)}
                  className="h-12 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-base outline-none focus:border-[#1D4ED8]"
                >
                  {event.classes.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => switchStep(1)}
                className="flex min-h-12 items-center justify-center gap-1 rounded-xl border border-[#CBD5E1] text-sm font-bold text-[#334155]"
              >
                <ArrowLeft className="h-4 w-4" />
                Retour
              </button>
              <motion.button
                whileTap={{ scale: 0.97 }}
                type="button"
                disabled={checkingPhone}
                onClick={() => void handleStep2Next()}
                className="flex min-h-12 items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-[#0F2342] to-[#1D4ED8] text-sm font-bold text-white disabled:opacity-60"
              >
                {checkingPhone ? '...' : 'Suivant'}
                <ArrowRight className="h-4 w-4" />
              </motion.button>
            </div>
          </motion.div>
        )}

        {step === 3 && (
          <motion.form
            key="w-3"
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.2 }}
            onSubmit={handleFinalSubmit}
            className="space-y-4"
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => handleProofPick(e.target.files?.[0])}
            />
            <motion.button
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex min-h-44 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#1D4ED8]/40 bg-gradient-to-b from-[#EFF6FF] to-[#F8FAFC] p-5 text-center"
            >
              {proofPreview ? (
                <img
                  src={proofPreview}
                  alt="Capture Wave"
                  className="max-h-56 rounded-xl border border-[#CBD5E1] object-contain"
                />
              ) : (
                <>
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1D4ED8] text-white shadow-sm">
                    <Upload className="h-6 w-6" />
                  </span>
                  <span className="text-sm font-extrabold text-[#0F172A]">
                    Importer ma capture Wave
                  </span>
                </>
              )}
            </motion.button>

            <input
              type="text"
              value={waveTxId}
              onChange={(e) => setWaveTxId(e.target.value.toUpperCase())}
              placeholder="ID transaction Wave (optionnel)"
              className="h-12 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 text-base uppercase outline-none focus:border-[#1D4ED8] focus:bg-white focus:ring-4 focus:ring-[#1D4ED8]/10"
            />

            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => switchStep(2)}
                className="flex min-h-12 items-center justify-center gap-1 rounded-xl border border-[#CBD5E1] text-sm font-bold text-[#334155]"
              >
                <ArrowLeft className="h-4 w-4" />
                Retour
              </button>
              <motion.button
                whileTap={{ scale: 0.97 }}
                type="submit"
                disabled={mutation.isPending}
                className="col-span-2 flex min-h-12 items-center justify-center rounded-xl bg-gradient-to-r from-[#0F2342] to-[#1D4ED8] text-sm font-bold text-white shadow-[0_10px_24px_-8px_rgba(29,78,216,0.55)] disabled:opacity-60"
              >
                {mutation.isPending ? 'Envoi...' : 'Finaliser'}
              </motion.button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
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
  const shouldReduceMotion = useReducedMotion();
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
    <section className="mx-auto max-w-lg space-y-5">
      <form
        onSubmit={handleSearch}
        className="space-y-3.5 rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-[0_14px_40px_-14px_rgba(19,41,75,0.14)] sm:p-6"
      >
        <h2 className="text-base font-extrabold text-[#0F172A]">
          Mon Reçu & Pass Officiel
        </h2>
        <div className="relative">
          <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="tel"
            inputMode="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Numéro WhatsApp (77 123 45 67)"
            className="h-12 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] pr-4 pl-10 text-base font-medium tabular-nums outline-none focus:border-[#1D4ED8] focus:bg-white focus:ring-4 focus:ring-[#1D4ED8]/10"
          />
        </div>
        <motion.button
          whileTap={{ scale: 0.97 }}
          type="submit"
          disabled={mutation.isPending}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0F2342] to-[#1D4ED8] text-sm font-bold text-white shadow-sm"
        >
          <Search className="h-4 w-4" />
          {mutation.isPending ? 'Recherche...' : 'Afficher mon Pass QR'}
        </motion.button>
      </form>

      {notFound && (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 text-center text-xs font-semibold text-[#64748B]">
          Aucun dossier trouvé pour ce numéro.
        </div>
      )}

      {result && (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
        >
          {result.ticket ? (
            <TicketCard ticket={result.ticket} event={event} />
          ) : result.latestPayment?.status === 'PENDING' ? (
            <div className="rounded-2xl border border-[#F59E0B]/40 bg-[#FFFBEB] p-5 text-xs">
              <div className="flex items-center gap-2 font-extrabold text-[#B45309] uppercase">
                <Clock className="h-4 w-4" />
                Validation Wave en cours
              </div>
              <p className="mt-2 font-medium text-[#0F172A]">
                {result.participant.firstName} {result.participant.lastName} · Envoyé le{' '}
                {formatDateTime(result.latestPayment.createdAt)}
              </p>
            </div>
          ) : result.latestPayment?.status === 'REJECTED' ? (
            <div className="rounded-2xl border border-[#EF4444]/40 bg-[#FEF2F2] p-5 text-xs">
              <div className="flex items-center gap-2 font-extrabold text-[#B91C1C] uppercase">
                <AlertCircle className="h-4 w-4" />
                Preuve Wave refusée
              </div>
              <p className="mt-2 font-medium text-[#0F172A]">
                {result.latestPayment.rejectionReason}
              </p>
              <button
                type="button"
                onClick={() => onGoToWave(result.participant.phone)}
                className="mt-3 min-h-11 w-full rounded-xl bg-[#13294B] text-xs font-bold text-white"
              >
                Renvoyer ma capture
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 text-xs shadow-sm">
              <p className="font-bold text-[#0F172A]">
                {result.participant.firstName} {result.participant.lastName} · En attente de ticket
              </p>
              {event.ticketingEnabled && (
                <button
                  type="button"
                  onClick={() => onGoToWave(result.participant.phone)}
                  className="mt-3 min-h-11 w-full rounded-xl bg-gradient-to-r from-[#0F2342] to-[#1D4ED8] text-xs font-bold text-white"
                >
                  Payer mon ticket ({formatFCFA(event.ticketPrice)})
                </button>
              )}
            </div>
          )}
        </motion.div>
      )}
    </section>
  );
}
