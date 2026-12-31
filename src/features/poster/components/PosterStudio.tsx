import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Download,
  GraduationCap,
  Phone,
  RotateCcw,
  Share2,
  Sparkles,
  User,
  ZoomIn,
} from 'lucide-react';
import { toast } from 'sonner';
import type { EventSettings, Participant } from '@/features/event/schemas/event.schema';
import { eventKeys } from '@/features/event/hooks/useEvent';
import { buildWhatsAppShareUrl } from '@/shared/lib/format';
import { submitJySerai } from '../api/poster.api';
import {
  POSTER_THEMES,
  renderPosterToCanvas,
  type PosterThemeId,
} from '../domain/posterRenderer';

interface PosterStudioProps {
  event: EventSettings;
  onRegistered: (participant: Participant) => void;
  onGoToTicket: (phone: string) => void;
}

const STEPS = [
  { id: 1, label: 'Identité' },
  { id: 2, label: 'Photo' },
  { id: 3, label: 'Modèle' },
] as const;

export function PosterStudio({
  event,
  onRegistered,
  onGoToTicket,
}: PosterStudioProps) {
  const shouldReduceMotion = useReducedMotion();
  const queryClient = useQueryClient();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [direction, setDirection] = useState(1);
  const [themeId, setThemeId] = useState<PosterThemeId>('isi-navy');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [classCode, setClassCode] = useState(event.classes[0]?.code ?? '');

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [repositionMode, setRepositionMode] = useState(false);
  const dragOrigin = useRef({ x: 0, y: 0, baseX: 0, baseY: 0 });

  const [completed, setCompleted] = useState<Participant | null>(null);

  const selectedClass = event.classes.find((c) => c.code === classCode) ?? event.classes[0];
  const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';

  useEffect(() => {
    if (!classCode && event.classes[0]) {
      setClassCode(event.classes[0].code);
    }
  }, [classCode, event.classes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    void renderPosterToCanvas({
      canvas,
      themeId,
      photo: photoImg,
      zoom,
      offsetX: offset.x,
      offsetY: offset.y,
      firstName,
      lastName,
      classLabel: selectedClass?.label ?? '',
      eventName: event.eventName,
      eventDate: event.eventDate,
      eventLocation: event.eventLocation,
      shareUrl,
    });
  }, [
    step,
    themeId,
    photoImg,
    zoom,
    offset,
    firstName,
    lastName,
    selectedClass,
    event.eventName,
    event.eventDate,
    event.eventLocation,
    shareUrl,
  ]);

  const mutation = useMutation({
    mutationFn: submitJySerai,
    onSuccess: (res) => {
      setCompleted(res.participant);
      onRegistered(res.participant);
      void queryClient.invalidateQueries({ queryKey: eventKeys.all });
      downloadCanvas(res.participant.firstName, res.participant.lastName);
      toast.success('Votre affiche HD « J\'Y SERAI ! » est prête !');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function switchStep(next: 1 | 2 | 3) {
    setDirection(next > step ? 1 : -1);
    setStep(next);
    if (next !== 2) setRepositionMode(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleFileChange(file?: File) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image trop lourde (max 5 Mo)');
      return;
    }
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        setPhotoImg(img);
        setZoom(1);
        setOffset({ x: 0, y: 0 });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  function downloadCanvas(fName: string, lName: string) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    const slug = `${fName}-${lName}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.download = `isi-2026-jy-serai-${slug || 'affiche'}.png`;
    link.href = canvas.toDataURL('image/png', 1.0);
    link.click();
  }

  function goNextFromStep1() {
    if (firstName.trim().length < 2 || lastName.trim().length < 2) {
      toast.error('Prénom et nom requis');
      return;
    }
    if (phone.replace(/\D/g, '').length < 8) {
      toast.error('Numéro WhatsApp invalide');
      return;
    }
    switchStep(2);
  }

  function goNextFromStep2() {
    if (!photoFile) {
      toast.error('Ajoutez votre photo pour continuer');
      return;
    }
    switchStep(3);
  }

  function handleFinalSubmit() {
    if (!photoFile) {
      switchStep(2);
      return;
    }
    const fd = new FormData();
    fd.append('firstName', firstName.trim());
    fd.append('lastName', lastName.trim());
    fd.append('phone', phone.trim());
    fd.append('classCode', selectedClass?.code ?? classCode);
    fd.append('wantsTicket', 'true');
    fd.append('photo', photoFile);
    mutation.mutate(fd);
  }

  function startDrag(clientX: number, clientY: number) {
    if (!photoImg) return;
    setDragging(true);
    dragOrigin.current = { x: clientX, y: clientY, baseX: offset.x, baseY: offset.y };
  }

  function moveDrag(clientX: number, clientY: number) {
    if (!dragging) return;
    const dx = Math.max(-140, Math.min(140, dragOrigin.current.baseX + (clientX - dragOrigin.current.x)));
    const dy = Math.max(-140, Math.min(140, dragOrigin.current.baseY + (clientY - dragOrigin.current.y)));
    setOffset({ x: dx, y: dy });
  }

  const slideVariants = {
    enter: (dir: number) => (shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: dir * 20 }),
    center: { opacity: 1, x: 0 },
    exit: (dir: number) => (shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: dir * -20 }),
  };

  return (
    <section aria-label="Studio Affiche J'y serai" className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => handleFileChange(e.target.files?.[0])}
      />

      {/* Multi-Step Form Card — Solid ISI Blue accents on White/Milk */}
      <div className="overflow-hidden rounded-2xl border border-[#E4E4DF] bg-white p-5 shadow-[0_8px_28px_-12px_rgba(4,31,78,0.1)] sm:p-6 lg:col-span-6">
        <div className="mb-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-[#041F4E]">
                Créer mon affiche « J&apos;y serai ! »
              </h2>
              <p className="text-[11px] font-medium text-[#64748B]">
                Étape {step} sur 3 · {STEPS[step - 1].label}
              </p>
            </div>
            <span className="rounded-full bg-[#F4F4F1] px-2.5 py-1 text-[11px] font-extrabold text-[#041F4E] tabular-nums">
              {step}/3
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

          <div className="mt-2 grid grid-cols-3 gap-2">
            {STEPS.map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={s.id > step}
                onClick={() => {
                  if (s.id < step) switchStep(s.id);
                }}
                className={`text-left text-[11px] font-bold transition-[color] duration-150 disabled:cursor-default ${
                  step === s.id
                    ? 'text-[#1863DC]'
                    : step > s.id
                      ? 'text-[#047857]'
                      : 'text-[#94A3B8]'
                }`}
              >
                0{s.id}. {s.label}
              </button>
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait" custom={direction}>
          {step === 1 && (
            <motion.div
              key="step-1"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="jy-firstname" className="mb-1.5 block text-xs font-bold text-[#334155]">
                    Prénom
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                    <input
                      id="jy-firstname"
                      type="text"
                      autoComplete="given-name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Ex. Moussa"
                      className="h-12 w-full rounded-xl border border-[#D4D6DC] bg-[#FAF9F6] pr-3.5 pl-10 text-base text-[#0F172A] outline-none transition-[border-color,background-color] duration-150 focus:border-[#1863DC] focus:bg-white"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="jy-lastname" className="mb-1.5 block text-xs font-bold text-[#334155]">
                    Nom
                  </label>
                  <input
                    id="jy-lastname"
                    type="text"
                    autoComplete="family-name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Ex. Diop"
                    className="h-12 w-full rounded-xl border border-[#D4D6DC] bg-[#FAF9F6] px-3.5 text-base text-[#0F172A] outline-none transition-[border-color,background-color] duration-150 focus:border-[#1863DC] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="jy-class" className="mb-1.5 block text-xs font-bold text-[#334155]">
                  Classe / Filière
                </label>
                <div className="relative">
                  <GraduationCap className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                  <select
                    id="jy-class"
                    value={classCode}
                    onChange={(e) => setClassCode(e.target.value)}
                    className="h-12 w-full rounded-xl border border-[#D4D6DC] bg-[#FAF9F6] pr-3.5 pl-10 text-base text-[#0F172A] outline-none transition-[border-color,background-color] duration-150 focus:border-[#1863DC] focus:bg-white"
                  >
                    {event.classes.map((cls) => (
                      <option key={cls.code} value={cls.code}>
                        {cls.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="jy-phone" className="mb-1.5 block text-xs font-bold text-[#334155]">
                  Numéro WhatsApp
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    id="jy-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="77 123 45 67"
                    className="h-12 w-full rounded-xl border border-[#D4D6DC] bg-[#FAF9F6] pr-3.5 pl-10 text-base font-medium tabular-nums outline-none transition-[border-color,background-color] duration-150 focus:border-[#1863DC] focus:bg-white"
                  />
                </div>
              </div>

              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={goNextFromStep1}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#041F4E] px-5 text-sm font-bold text-white transition-[background-color] duration-150 hover:bg-[#1863DC]"
              >
                Continuer vers ma photo
                <ArrowRight className="h-4 w-4" />
              </motion.button>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step-2"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-4"
            >
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-28 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#041F4E]/30 bg-[#FAF9F6] p-5 text-center transition-[border-color] duration-150 hover:border-[#1863DC]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#041F4E] text-white">
                  <Camera className="h-5 w-5" />
                </span>
                <span className="text-sm font-extrabold text-[#041F4E]">
                  {photoImg ? 'Changer ma photo portrait' : 'Importer ma photo portrait'}
                </span>
              </motion.button>

              {photoImg && (
                <div className="rounded-xl border border-[#E4E4DF] bg-[#FAF9F6] p-3.5">
                  <div className="flex items-center justify-between text-xs font-bold text-[#334155]">
                    <span className="inline-flex items-center gap-1.5">
                      <ZoomIn className="h-4 w-4 text-[#1863DC]" />
                      Zoom {Math.round(zoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setZoom(1);
                        setOffset({ x: 0, y: 0 });
                      }}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#1863DC]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Recentrer
                    </button>
                  </div>
                  <input
                    type="range"
                    aria-label="Zoom"
                    min={1}
                    max={2.2}
                    step={0.05}
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                    className="mt-2.5 h-2 w-full accent-[#041F4E]"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => switchStep(1)}
                  className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-[#D4D6DC] text-sm font-bold text-[#334155]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Retour
                </button>
                <motion.button
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  onClick={goNextFromStep2}
                  className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-[#041F4E] text-sm font-bold text-white hover:bg-[#1863DC]"
                >
                  Choisir modèle
                  <ArrowRight className="h-4 w-4" />
                </motion.button>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step-3"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-4"
            >
              <div className="grid grid-cols-3 gap-2">
                {POSTER_THEMES.map((t) => {
                  const active = themeId === t.id;
                  return (
                    <motion.button
                      key={t.id}
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      onClick={() => setThemeId(t.id)}
                      className={`flex flex-col items-start gap-2 rounded-xl border-2 p-2.5 text-left transition-[border-color,background-color] duration-150 ${
                        active
                          ? 'border-[#1863DC] bg-[#F0F6FF]'
                          : 'border-[#E4E4DF] bg-[#FAF9F6]'
                      }`}
                    >
                      <span
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/10"
                        style={{ backgroundColor: t.swatchBg }}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: t.swatchAccent }}
                        />
                      </span>
                      <span className="w-full truncate text-xs font-extrabold text-[#041F4E]">
                        {t.label}
                      </span>
                    </motion.button>
                  );
                })}
              </div>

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
                  type="button"
                  disabled={mutation.isPending}
                  onClick={handleFinalSubmit}
                  className="col-span-2 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#1863DC] px-4 text-sm font-bold text-white transition-[background-color] duration-150 hover:bg-[#041F4E] disabled:opacity-60"
                >
                  <Download className="h-4 w-4" />
                  {mutation.isPending ? 'Création HD...' : 'Télécharger HD'}
                </motion.button>
              </div>

              {completed && (
                <motion.div
                  initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="rounded-xl bg-[#041F4E] p-4 text-white"
                >
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#F2B138]">
                    <Check className="h-4 w-4" strokeWidth={2.5} />
                    Enregistré · {completed.registrationCode}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <a
                      href={buildWhatsAppShareUrl(
                        event.eventName,
                        `${completed.firstName} ${completed.lastName}`,
                        completed.classLabel,
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-white/25 bg-white/10 text-xs font-bold text-white"
                    >
                      <Share2 className="h-4 w-4" />
                      WhatsApp
                    </a>
                    {event.ticketingEnabled && (
                      <button
                        type="button"
                        onClick={() => onGoToTicket(completed.phone)}
                        className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-[#F2B138] text-xs font-extrabold text-[#041F4E]"
                      >
                        <Sparkles className="h-4 w-4" />
                        Ticket Wave
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Live Preview Showcase — touch-none ONLY in explicit reposition mode so vertical page scroll is never trapped */}
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col items-center gap-3 rounded-2xl border border-[#E4E4DF] bg-white p-4 shadow-[0_8px_28px_-12px_rgba(4,31,78,0.1)] sm:p-5 lg:sticky lg:top-24 lg:col-span-6"
      >
        {photoImg && (
          <div className="flex w-full max-w-[390px] items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#64748B]">
              {repositionMode ? 'Glissez sur l\'affiche pour cadrer' : 'Aperçu HD en direct'}
            </span>
            <button
              type="button"
              onClick={() => setRepositionMode((v) => !v)}
              className={`min-h-8 rounded-lg px-3 text-[11px] font-bold transition-[background-color,color] duration-150 ${
                repositionMode
                  ? 'bg-[#1863DC] text-white'
                  : 'bg-[#F4F4F1] text-[#041F4E] hover:bg-[#E7E7E1]'
              }`}
            >
              {repositionMode ? 'Terminer le cadrage' : 'Recadrer la photo'}
            </button>
          </div>
        )}
        <div
          className={`w-full max-w-[390px] overflow-hidden rounded-xl border bg-[#041F4E] shadow-md select-none ${
            repositionMode
              ? 'touch-none cursor-grab border-[#1863DC] ring-2 ring-[#1863DC]/30 active:cursor-grabbing'
              : photoImg
                ? 'border-[#E4E4DF] md:cursor-grab md:active:cursor-grabbing'
                : 'border-[#E4E4DF]'
          }`}
          onMouseDown={(e) => startDrag(e.clientX, e.clientY)}
          onMouseMove={(e) => moveDrag(e.clientX, e.clientY)}
          onMouseUp={() => setDragging(false)}
          onMouseLeave={() => setDragging(false)}
          onTouchStart={(e) => {
            if (!repositionMode) return;
            const t = e.touches[0];
            if (t) startDrag(t.clientX, t.clientY);
          }}
          onTouchMove={(e) => {
            if (!repositionMode) return;
            const t = e.touches[0];
            if (t) moveDrag(t.clientX, t.clientY);
          }}
          onTouchEnd={() => setDragging(false)}
        >
          <canvas ref={canvasRef} className="block h-auto w-full" />
        </div>
      </motion.div>
    </section>
  );
}
