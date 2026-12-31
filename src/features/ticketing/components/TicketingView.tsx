import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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
  KeyRound,
  Phone,
  Search,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import type { EventSettings, Participant } from '@/features/event/schemas/event.schema';
import { formatDateTime, formatFCFA } from '@/shared/lib/format';
import {
  checkPhoneRegistered,
  lookupByPhone,
  submitWaveProof,
  type LookupResponse,
} from '../api/ticketing.api';
import { TicketCard } from './TicketCard';

interface WavePaymentSectionProps {
  event: EventSettings;
  initialPhone: string;
  onSubmitted: (participant: Participant) => void;
  onGoToLookup: (phone: string, lastName?: string) => void;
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
  const [submittedInfo, setSubmittedInfo] = useState<{ phone: string; lastName: string } | null>(null);
  const [checkingPhone, setCheckingPhone] = useState(false);

  useEffect(() => {
    if (initialPhone) setPhone(initialPhone);
  }, [initialPhone]);

  function switchStep(next: 1 | 2 | 3) {
    setDirection(next > step ? 1 : -1);
    setStep(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const mutation = useMutation({
    mutationFn: submitWaveProof,
    onSuccess: (res) => {
      setSubmittedInfo({ phone: res.participant.phone, lastName: res.participant.lastName });
      toast.success('Capture Wave envoyée !');
      onSubmitted(res.participant);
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
        const res = await checkPhoneRegistered(phone.trim());
        if (res.registered) {
          setProfileKnown('Profil reconnu');
          setNeedsProfile(false);
          switchStep(3);
        } else {
          setNeedsProfile(true);
        }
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
    enter: (dir: number) => (shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: dir * 20 }),
    center: { opacity: 1, x: 0 },
    exit: (dir: number) => (shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: dir * -20 }),
  };

  if (!event.ticketingEnabled) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-[#E4E4DF] bg-white p-8 text-center">
        <h2 className="text-base font-extrabold text-[#041F4E]">Billetterie bientôt ouverte</h2>
      </div>
    );
  }

  if (submittedInfo) {
    return (
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        className="mx-auto max-w-md rounded-2xl border border-[#047857]/30 bg-white p-7 text-center shadow-sm"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#047857]">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-lg font-extrabold text-[#041F4E]">Preuve Wave transmise</h2>
        <p className="mt-1.5 text-xs text-[#64748B]">
          Dès validation par le trésorier, votre Pass QR Code sera disponible.
        </p>
        <motion.button
          whileTap={{ scale: 0.98 }}
          type="button"
          onClick={() => onGoToLookup(submittedInfo.phone, submittedInfo.lastName)}
          className="mt-5 flex min-h-12 w-full items-center justify-center rounded-xl bg-[#041F4E] text-sm font-bold text-white"
        >
          Suivre mon E-Billet
        </motion.button>
      </motion.div>
    );
  }

  return (
    <section className="mx-auto max-w-lg rounded-2xl border border-[#E4E4DF] bg-white p-5 shadow-[0_8px_28px_-12px_rgba(4,31,78,0.1)] sm:p-6">
      <div className="mb-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-[#041F4E]">Billetterie Wave</h2>
            <p className="text-[11px] font-medium text-[#64748B]">
              Étape {step} sur 3 · {WAVE_STEPS[step - 1].label}
            </p>
          </div>
          <span className="rounded-full bg-[#F4F4F1] px-3 py-1 text-xs font-extrabold text-[#041F4E] tabular-nums">
            {formatFCFA(event.ticketPrice)}
          </span>
        </div>

        <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-[#ECECE7]">
          <motion.div
            className="h-full rounded-full bg-[#1863DC]"
            initial={false}
            animate={{ width: `${(step / 3) * 100}%` }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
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
            <div className="rounded-xl bg-[#041F4E] p-5 text-white">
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
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1 font-bold text-[#F2B138] tabular-nums"
                >
                  {event.wavePhone}
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-4 flex items-baseline justify-between border-t border-white/15 pt-3">
                <span className="text-xs font-semibold text-white/75">Montant</span>
                <span className="text-2xl font-extrabold text-white tabular-nums">
                  {formatFCFA(event.ticketPrice)}
                </span>
              </div>
            </div>

            <motion.a
              whileTap={{ scale: 0.98 }}
              href={event.wavePaymentLink}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1863DC] text-sm font-bold text-white transition-[background-color] duration-150 hover:bg-[#1454BE]"
            >
              Ouvrir Wave pour payer
              <ExternalLink className="h-4 w-4" />
            </motion.a>

            <motion.button
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={() => switchStep(2)}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#041F4E] text-sm font-bold text-white"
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
                  className="h-12 w-full rounded-xl border border-[#D4D6DC] bg-[#FAF9F6] pr-3.5 pl-10 text-base font-medium tabular-nums outline-none focus:border-[#1863DC] focus:bg-white"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#E4E4DF] bg-[#FAF9F6] px-4 py-3.5">
              <input
                type="checkbox"
                checked={samePayerPhone}
                onChange={(e) => setSamePayerPhone(e.target.checked)}
                className="h-5 w-5 accent-[#041F4E]"
              />
              <span className="text-xs font-bold text-[#0F172A]">
                Payé Wave avec ce même numéro
              </span>
            </label>

            {!samePayerPhone && (
              <div>
                <label htmlFor="w-payer-phone" className="mb-1.5 block text-xs font-bold text-[#334155]">
                  Numéro Wave payeur
                </label>
                <input
                  id="w-payer-phone"
                  type="tel"
                  inputMode="tel"
                  value={wavePayerPhone}
                  onChange={(e) => setWavePayerPhone(e.target.value)}
                  placeholder="78 999 00 11"
                  className="h-12 w-full rounded-xl border border-[#D4D6DC] bg-[#FAF9F6] px-4 text-base font-medium tabular-nums outline-none focus:border-[#1863DC] focus:bg-white"
                />
              </div>
            )}

            {needsProfile && (
              <div className="space-y-3 rounded-xl border border-[#E4E4DF] bg-[#FAF9F6] p-4">
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Prénom"
                    className="h-12 rounded-xl border border-[#D4D6DC] bg-white px-3 text-base outline-none focus:border-[#1863DC]"
                  />
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Nom"
                    className="h-12 rounded-xl border border-[#D4D6DC] bg-white px-3 text-base outline-none focus:border-[#1863DC]"
                  />
                </div>
                <select
                  value={classCode}
                  onChange={(e) => setClassCode(e.target.value)}
                  className="h-12 w-full rounded-xl border border-[#D4D6DC] bg-white px-3 text-base outline-none focus:border-[#1863DC]"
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
                className="flex min-h-12 items-center justify-center gap-1 rounded-xl border border-[#D4D6DC] text-sm font-bold text-[#334155]"
              >
                <ArrowLeft className="h-4 w-4" />
                Retour
              </button>
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                disabled={checkingPhone}
                onClick={() => void handleStep2Next()}
                className="flex min-h-12 items-center justify-center gap-1 rounded-xl bg-[#041F4E] text-sm font-bold text-white disabled:opacity-60"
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
              className="flex min-h-40 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#041F4E]/30 bg-[#FAF9F6] p-5 text-center hover:border-[#1863DC]"
            >
              {proofPreview ? (
                <img
                  src={proofPreview}
                  alt="Capture Wave"
                  className="max-h-56 rounded-xl border border-[#D4D6DC] object-contain"
                />
              ) : (
                <>
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#041F4E] text-white">
                    <Upload className="h-5 w-5" />
                  </span>
                  <span className="text-sm font-extrabold text-[#041F4E]">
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
              className="h-12 w-full rounded-xl border border-[#D4D6DC] bg-[#FAF9F6] px-4 text-base uppercase outline-none focus:border-[#1863DC] focus:bg-white"
            />

            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => switchStep(2)}
                className="flex min-h-12 items-center justify-center gap-1 rounded-xl border border-[#D4D6DC] text-sm font-bold text-[#334155]"
              >
                <ArrowLeft className="h-4 w-4" />
                Retour
              </button>
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={mutation.isPending}
                className="col-span-2 flex min-h-12 items-center justify-center rounded-xl bg-[#1863DC] text-sm font-bold text-white hover:bg-[#041F4E] disabled:opacity-60"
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
  initialLastName: string;
  onGoToWave: (phone: string) => void;
}

export function TicketLookupSection({
  event,
  initialPhone,
  initialLastName,
  onGoToWave,
}: TicketLookupSectionProps) {
  const shouldReduceMotion = useReducedMotion();
  const [searchParams] = useSearchParams();
  const urlPhone = searchParams.get('phone') ?? '';
  const urlCode = searchParams.get('code') ?? '';

  const [phone, setPhone] = useState(urlPhone || initialPhone);
  const [verifier, setVerifier] = useState(urlCode || initialLastName);
  const [result, setResult] = useState<LookupResponse | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [showSample, setShowSample] = useState(false);
  const autoQueriedRef = useRef(false);

  const sampleTicket = {
    id: 'sample',
    ticketCode: 'TKT-ISI26X',
    qrPayload: 'ISI26:TKT-ISI26X:SPECIMEN9F42A1B8',
    participantId: 'sample',
    paymentId: 'sample',
    paymentMethod: 'WAVE' as const,
    amount: event.ticketPrice,
    status: 'VALID' as const,
    participantName: 'Moussa Diop',
    participantPhone: '+221 77 123 45 67',
    participantClass: 'L3 Génie Logiciel',
    participantLevel: 'L3',
    issuedAt: new Date().toISOString(),
  };

  useEffect(() => {
    if (!urlPhone && initialPhone) setPhone(initialPhone);
  }, [initialPhone, urlPhone]);

  useEffect(() => {
    if (!urlCode && initialLastName) setVerifier(initialLastName);
  }, [initialLastName, urlCode]);

  const mutation = useMutation({
    mutationFn: lookupByPhone,
    onSuccess: (data) => {
      setResult(data);
      setNotFound(false);
      setShowSample(false);
    },
    onError: (err: Error) => {
      setResult(null);
      setNotFound(true);
      toast.error(err.message);
    },
  });

  useEffect(() => {
    if (autoQueriedRef.current) return;
    if (urlPhone && urlCode) {
      autoQueriedRef.current = true;
      mutation.mutate({ phone: urlPhone, code: urlCode });
    }
  }, [urlPhone, urlCode, mutation]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const cleanPhone = phone.trim();
    const cleanVerifier = verifier.trim();
    if (!cleanPhone || !cleanVerifier) {
      toast.error('Renseignez votre téléphone et votre nom de famille (ou code billet)');
      return;
    }
    const looksLikeCode = /^(TKT|ISI)-/i.test(cleanVerifier);
    mutation.mutate(
      looksLikeCode
        ? { phone: cleanPhone, code: cleanVerifier.toUpperCase() }
        : { phone: cleanPhone, lastName: cleanVerifier },
    );
  }

  return (
    <section className="mx-auto max-w-lg space-y-5">
      <form
        onSubmit={handleSearch}
        className="space-y-3.5 rounded-2xl border border-[#E4E4DF] bg-white p-5 shadow-[0_8px_28px_-12px_rgba(4,31,78,0.1)] sm:p-6"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-[#041F4E]">
              Mon Reçu & Pass Officiel
            </h2>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#047857]" />
              Accès sécurisé par double vérification
            </p>
          </div>
        </div>
        <div className="relative">
          <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="tel"
            inputMode="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Numéro WhatsApp (77 123 45 67)"
            className="h-12 w-full rounded-xl border border-[#D4D6DC] bg-[#FAF9F6] pr-4 pl-10 text-base font-medium tabular-nums outline-none focus:border-[#1863DC] focus:bg-white"
          />
        </div>
        <div className="relative">
          <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            required
            value={verifier}
            onChange={(e) => setVerifier(e.target.value)}
            placeholder="Nom de famille (ex. Diop) ou code TKT-..."
            className="h-12 w-full rounded-xl border border-[#D4D6DC] bg-[#FAF9F6] pr-4 pl-10 text-base font-medium outline-none focus:border-[#1863DC] focus:bg-white"
          />
        </div>
        <motion.button
          whileTap={{ scale: 0.98 }}
          type="submit"
          disabled={mutation.isPending}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#041F4E] text-sm font-bold text-white hover:bg-[#1863DC]"
        >
          <Search className="h-4 w-4" />
          {mutation.isPending ? 'Vérification...' : 'Afficher mon Pass QR'}
        </motion.button>
        <button
          type="button"
          onClick={() => {
            setShowSample((v) => !v);
            setResult(null);
            setNotFound(false);
          }}
          className="w-full pt-1 text-center text-xs font-bold text-[#1863DC] hover:underline"
        >
          {showSample ? 'Masquer le spécimen de billet' : 'Voir un exemple du format E-Billet / Reçu'}
        </button>
      </form>

      {showSample && !result && (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
        >
          <TicketCard ticket={sampleTicket} event={event} isPreview />
        </motion.div>
      )}

      {notFound && (
        <div className="rounded-xl border border-[#E4E4DF] bg-white p-5 text-center text-xs font-semibold text-[#64748B]">
          Aucun dossier trouvé pour ce numéro.
        </div>
      )}

      {result && (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
        >
          {result.ticket ? (
            <TicketCard ticket={result.ticket} event={event} />
          ) : result.latestPayment?.status === 'PENDING' ? (
            <div className="rounded-xl border border-[#F59E0B]/40 bg-[#FFFBEB] p-5 text-xs">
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
            <div className="rounded-xl border border-[#EF4444]/40 bg-[#FEF2F2] p-5 text-xs">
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
                className="mt-3 min-h-11 w-full rounded-xl bg-[#041F4E] text-xs font-bold text-white"
              >
                Renvoyer ma capture
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-[#E4E4DF] bg-white p-5 text-xs">
              <p className="font-bold text-[#0F172A]">
                {result.participant.firstName} {result.participant.lastName} · En attente de ticket
              </p>
              {event.ticketingEnabled && (
                <button
                  type="button"
                  onClick={() => onGoToWave(result.participant.phone)}
                  className="mt-3 min-h-11 w-full rounded-xl bg-[#1863DC] text-xs font-bold text-white"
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
