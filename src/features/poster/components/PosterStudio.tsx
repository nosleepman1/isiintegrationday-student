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
  SlidersHorizontal,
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
  { id: 4, label: 'Affiche' },
] as const;

type StepNum = 1 | 2 | 3 | 4;

export function PosterStudio({
  event,
  onRegistered,
  onGoToTicket,
}: PosterStudioProps) {
  const shouldReduceMotion = useReducedMotion();
  const queryClient = useQueryClient();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<StepNum>(1);
  const [direction, setDirection] = useState(1);
  const [themeId, setThemeId] = useState<PosterThemeId>('isi-navy');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [classCode, setClassCode] = useState(event.classes[0]?.code ?? '');

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState('');
  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [showCropTools, setShowCropTools] = useState(false);
  const dragOrigin = useRef({ x: 0, y: 0, baseX: 0, baseY: 0 });

  const [completed, setCompleted] = useState<Participant | null>(null);

  const selectedClass = event.classes.find((c) => c.code === classCode) ?? event.classes[0];
  const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';

  useEffect(() => {
    if (!classCode && event.classes[0]) {
      setClassCode(event.classes[0].code);
    }
  }, [classCode, event.classes]);

  // Render canvas only when Step 4 (generated poster) is visible
  useEffect(() => {
    if (step !== 4) return;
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
      toast.success('Affiche HD téléchargée !');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function switchStep(next: StepNum) {
    setDirection(next > step ? 1 : -1);
    setStep(next);
    if (next !== 4) setShowCropTools(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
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
      const dataUrl = String(reader.result);
      setPhotoPreviewUrl(dataUrl);
      const img = new Image();
      img.onload = () => {
        setPhotoImg(img);
        setZoom(1);
        setOffset({ x: 0, y: 0 });
      };
      img.src = dataUrl;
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
    if (phone.replace(/\D/g, '').length < 9) {
      toast.error('Numéro WhatsApp sénégalais requis (ex. 77 123 45 67)');
      return;
    }
    switchStep(2);
  }

  function goNextFromStep2() {
    if (!photoFile) {
      toast.error('Ajoutez votre photo portrait pour continuer');
      return;
    }
    switchStep(3);
  }

  function handleDownloadAndRegister() {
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
    enter: (dir: number) => (shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: dir * 18 }),
    center: { opacity: 1, x: 0 },
    exit: (dir: number) => (shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: dir * -18 }),
  };

  return (
    <section aria-label="Studio Affiche J'y serai" className="mx-auto max-w-md">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => handleFileChange(e.target.files?.[0])}
      />

      <div className="overflow-hidden rounded-2xl border border-[#E4E4DF] bg-white p-4 shadow-[0_8px_28px_-12px_rgba(4,31,78,0.1)] sm:p-6">
        {/* Compact Stepper Header with Direct Rollback to Previous Steps */}
        <div className="mb-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-[#041F4E] sm:text-base">
                Mon affiche « J&apos;y serai ! »
              </h2>
              <p className="text-[11px] font-medium text-[#64748B]">
                Étape {step}/4 · {STEPS[step - 1].label}
              </p>
            </div>
            <span className="rounded-full bg-[#F4F4F1] px-2.5 py-0.5 text-[11px] font-extrabold text-[#041F4E] tabular-nums">
              {step}/4
            </span>
          </div>

          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#ECECE7]">
            <motion.div
              className="h-full rounded-full bg-[#1863DC]"
              initial={false}
              animate={{ width: `${(step / 4) * 100}%` }}
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            />
          </div>

          <div className="mt-2 grid grid-cols-4 gap-1">
            {STEPS.map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={s.id > step}
                onClick={() => {
                  if (s.id < step) switchStep(s.id);
                }}
                className={`text-left text-[10px] font-bold transition-[color] duration-150 disabled:cursor-default ${
                  step === s.id
                    ? 'text-[#1863DC]'
                    : step > s.id
                      ? 'text-[#047857] underline-offset-2 hover:underline'
                      : 'text-[#94A3B8]'
                }`}
              >
                {s.id}. {s.label}
              </button>
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait" custom={direction}>
          {/* STEP 1: Identity Only (Zero Scroll) */}
          {step === 1 && (
            <motion.div
              key="step-1"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.18 }}
              className="space-y-3"
            >
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="jy-firstname" className="mb-1 block text-xs font-bold text-[#334155]">
                    Prénom
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                    <input
                      id="jy-firstname"
                      type="text"
                      autoComplete="given-name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Moussa"
                      className="h-11 w-full rounded-xl border border-[#D4D6DC] bg-[#FAF9F6] pr-3 pl-9 text-base text-[#0F172A] outline-none focus:border-[#1863DC] focus:bg-white"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="jy-lastname" className="mb-1 block text-xs font-bold text-[#334155]">
                    Nom
                  </label>
                  <input
                    id="jy-lastname"
                    type="text"
                    autoComplete="family-name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Diop"
                    className="h-11 w-full rounded-xl border border-[#D4D6DC] bg-[#FAF9F6] px-3 text-base text-[#0F172A] outline-none focus:border-[#1863DC] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="jy-class" className="mb-1 block text-xs font-bold text-[#334155]">
                  Classe / Filière
                </label>
                <div className="relative">
                  <GraduationCap className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                  <select
                    id="jy-class"
                    value={classCode}
                    onChange={(e) => setClassCode(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#D4D6DC] bg-[#FAF9F6] pr-3 pl-9 text-base text-[#0F172A] outline-none focus:border-[#1863DC] focus:bg-white"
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
                <label htmlFor="jy-phone" className="mb-1 block text-xs font-bold text-[#334155]">
                  WhatsApp (Sénégal)
                </label>
                <div className="flex overflow-hidden rounded-xl border border-[#D4D6DC] bg-[#FAF9F6] focus-within:border-[#1863DC] focus-within:bg-white">
                  <span className="flex shrink-0 items-center border-r border-[#D4D6DC] bg-[#F1F1EC] px-2.5 text-xs font-extrabold text-[#041F4E] tabular-nums">
                    +221
                  </span>
                  <div className="relative flex-1">
                    <Phone className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                    <input
                      id="jy-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="77 123 45 67"
                      className="h-11 w-full bg-transparent pr-3 pl-9 text-base font-medium tabular-nums outline-none"
                    />
                  </div>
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

          {/* STEP 2: Photo Selection Only (Zero Scroll) */}
          {step === 2 && (
            <motion.div
              key="step-2"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.18 }}
              className="space-y-4"
            >
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-40 w-full flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-[#041F4E]/30 bg-[#FAF9F6] p-5 text-center transition-[border-color] duration-150 hover:border-[#1863DC]"
              >
                {photoPreviewUrl ? (
                  <>
                    <img
                      src={photoPreviewUrl}
                      alt="Aperçu portrait"
                      className="h-24 w-24 rounded-full border-3 border-[#F2B138] object-cover shadow-xs"
                    />
                    <span className="text-xs font-extrabold text-[#1863DC]">
                      Appuyer pour changer ma photo
                    </span>
                  </>
                ) : (
                  <>
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#041F4E] text-white">
                      <Camera className="h-5 w-5" />
                    </span>
                    <span className="text-sm font-extrabold text-[#041F4E]">
                      Importer ma photo portrait
                    </span>
                    <span className="text-[11px] text-[#64748B]">JPG, PNG ou WebP · max 5 Mo</span>
                  </>
                )}
              </motion.button>

              <div className="grid grid-cols-2 gap-2.5">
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

          {/* STEP 3: Theme Choice -> Generate Poster */}
          {step === 3 && (
            <motion.div
              key="step-3"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.18 }}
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
                      className={`flex flex-col items-start gap-2 rounded-xl border-2 p-3 text-left transition-[border-color,background-color] duration-150 ${
                        active
                          ? 'border-[#1863DC] bg-[#F0F6FF]'
                          : 'border-[#E4E4DF] bg-[#FAF9F6]'
                      }`}
                    >
                      <span
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-black/10"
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
                  onClick={() => switchStep(4)}
                  className="col-span-2 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#1863DC] px-4 text-sm font-bold text-white transition-[background-color] duration-150 hover:bg-[#041F4E]"
                >
                  <Sparkles className="h-4 w-4" />
                  Générer mon affiche
                </motion.button>
              </div>
            </motion.div>
          )}

          {/* STEP 4: Generated Poster Result + Quick Rollback */}
          {step === 4 && (
            <motion.div
              key="step-4"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.18 }}
              className="space-y-3"
            >
              {/* Compact Generated Poster Canvas */}
              <div className="flex justify-center">
                <div
                  className={`w-full max-w-[290px] overflow-hidden rounded-xl border bg-[#041F4E] shadow-md select-none sm:max-w-[330px] ${
                    showCropTools
                      ? 'touch-none cursor-grab border-[#1863DC] ring-2 ring-[#1863DC]/30 active:cursor-grabbing'
                      : 'border-[#E4E4DF]'
                  }`}
                  onMouseDown={(e) => showCropTools && startDrag(e.clientX, e.clientY)}
                  onMouseMove={(e) => showCropTools && moveDrag(e.clientX, e.clientY)}
                  onMouseUp={() => setDragging(false)}
                  onMouseLeave={() => setDragging(false)}
                  onTouchStart={(e) => {
                    if (!showCropTools) return;
                    const t = e.touches[0];
                    if (t) startDrag(t.clientX, t.clientY);
                  }}
                  onTouchMove={(e) => {
                    if (!showCropTools) return;
                    const t = e.touches[0];
                    if (t) moveDrag(t.clientX, t.clientY);
                  }}
                  onTouchEnd={() => setDragging(false)}
                >
                  <canvas ref={canvasRef} className="block h-auto w-full" />
                </div>
              </div>

              {/* Optional Crop/Zoom Drawer */}
              {showCropTools && (
                <div className="rounded-xl border border-[#E4E4DF] bg-[#FAF9F6] px-3 py-2.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#334155]">
                    <span className="inline-flex items-center gap-1">
                      <ZoomIn className="h-3.5 w-3.5 text-[#1863DC]" />
                      Zoom {Math.round(zoom * 100)}% · Glissez sur l&apos;image
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setZoom(1);
                        setOffset({ x: 0, y: 0 });
                      }}
                      className="inline-flex items-center gap-1 text-[#1863DC]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset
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
                    className="mt-1.5 h-1.5 w-full accent-[#041F4E]"
                  />
                </div>
              )}

              {/* Primary Download CTA */}
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                disabled={mutation.isPending}
                onClick={handleDownloadAndRegister}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1863DC] px-4 text-sm font-bold text-white transition-[background-color] duration-150 hover:bg-[#041F4E] disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                {mutation.isPending ? 'Enregistrement HD...' : 'Télécharger mon affiche HD'}
              </motion.button>

              {/* Rollback & Quick Adjust Controls */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => switchStep(2)}
                  className="flex min-h-10 items-center justify-center gap-1 rounded-xl border border-[#D4D6DC] text-[11px] font-bold text-[#334155] hover:border-[#041F4E]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Photo
                </button>
                <button
                  type="button"
                  onClick={() => switchStep(3)}
                  className="flex min-h-10 items-center justify-center gap-1 rounded-xl border border-[#D4D6DC] text-[11px] font-bold text-[#334155] hover:border-[#041F4E]"
                >
                  Modèle
                </button>
                <button
                  type="button"
                  onClick={() => setShowCropTools((v) => !v)}
                  className={`flex min-h-10 items-center justify-center gap-1 rounded-xl border text-[11px] font-bold ${
                    showCropTools
                      ? 'border-[#1863DC] bg-[#F0F6FF] text-[#1863DC]'
                      : 'border-[#D4D6DC] text-[#334155]'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Cadrer
                </button>
              </div>

              {completed && (
                <div className="rounded-xl bg-[#041F4E] p-3 text-white">
                  <div className="flex items-center justify-between text-[11px] font-extrabold text-[#F2B138]">
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                      Enregistré · {completed.registrationCode}
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    <a
                      href={buildWhatsAppShareUrl(
                        event.eventName,
                        `${completed.firstName} ${completed.lastName}`,
                        completed.classLabel,
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-white/25 bg-white/10 text-xs font-bold text-white"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      WhatsApp
                    </a>
                    {event.ticketingEnabled && (
                      <button
                        type="button"
                        onClick={() => onGoToTicket(completed.phone)}
                        className="flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-[#F2B138] text-xs font-extrabold text-[#041F4E]"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Ticket Wave
                      </button>
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
