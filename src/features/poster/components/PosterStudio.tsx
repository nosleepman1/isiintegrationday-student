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
  { id: 3, label: 'Modèle HD' },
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
  const [themeId, setThemeId] = useState<PosterThemeId>('prestige');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [classCode, setClassCode] = useState(event.classes[0]?.code ?? '');

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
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
    enter: (dir: number) => (shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: dir * 22 }),
    center: { opacity: 1, x: 0 },
    exit: (dir: number) => (shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: dir * -22 }),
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

      {/* Elevated Animated Multi-Step Card */}
      <div className="overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-[0_14px_40px_-14px_rgba(19,41,75,0.14)] sm:p-7 lg:col-span-6">
        {/* Modern Animated Stepper */}
        <div className="mb-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#1D4ED8]">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-extrabold text-[#0F172A]">
                  Mon Affiche « J&apos;y serai ! »
                </h2>
                <p className="text-[11px] font-medium text-[#64748B]">
                  Étape {step} sur 3 · {STEPS[step - 1].label}
                </p>
              </div>
            </div>
            <span className="rounded-full bg-[#F1F5F9] px-3 py-1 text-[11px] font-extrabold text-[#13294B] tabular-nums">
              {Math.round((step / 3) * 100)}%
            </span>
          </div>

          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-[#13294B] via-[#1D4ED8] to-[#D6A84F]"
              initial={false}
              animate={{ width: `${(step / 3) * 100}%` }}
              transition={{ type: 'spring', stiffness: 280, damping: 28 }}
            />
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-2">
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
                    ? 'text-[#1D4ED8]'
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
                      className="h-12 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] pr-3.5 pl-10 text-base text-[#0F172A] outline-none transition-[border-color,background-color,box-shadow] duration-150 focus:border-[#1D4ED8] focus:bg-white focus:ring-4 focus:ring-[#1D4ED8]/10"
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
                    className="h-12 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-base text-[#0F172A] outline-none transition-[border-color,background-color,box-shadow] duration-150 focus:border-[#1D4ED8] focus:bg-white focus:ring-4 focus:ring-[#1D4ED8]/10"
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
                    className="h-12 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] pr-3.5 pl-10 text-base text-[#0F172A] outline-none transition-[border-color,background-color,box-shadow] duration-150 focus:border-[#1D4ED8] focus:bg-white focus:ring-4 focus:ring-[#1D4ED8]/10"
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
                    className="h-12 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] pr-3.5 pl-10 text-base font-medium tabular-nums outline-none transition-[border-color,background-color,box-shadow] duration-150 focus:border-[#1D4ED8] focus:bg-white focus:ring-4 focus:ring-[#1D4ED8]/10"
                  />
                </div>
              </div>

              <motion.button
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={goNextFromStep1}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0F2342] to-[#1D4ED8] px-5 text-sm font-bold text-white shadow-[0_10px_24px_-8px_rgba(29,78,216,0.55)] transition-[opacity] duration-150 hover:opacity-95"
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
                className="flex min-h-28 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#1D4ED8]/40 bg-gradient-to-b from-[#EFF6FF] to-[#F8FAFC] p-5 text-center transition-[border-color] duration-150 hover:border-[#1D4ED8]"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1D4ED8] text-white shadow-sm">
                  <Camera className="h-6 w-6" />
                </span>
                <span className="text-sm font-extrabold text-[#0F172A]">
                  {photoImg ? 'Changer ma photo portrait' : 'Importer ma photo portrait'}
                </span>
                <span className="text-[11px] font-medium text-[#64748B]">
                  Galerie ou caméra · Recadrage tactile instantané
                </span>
              </motion.button>

              {photoImg && (
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <div className="flex items-center justify-between text-xs font-bold text-[#334155]">
                    <span className="inline-flex items-center gap-1.5">
                      <ZoomIn className="h-4 w-4 text-[#1D4ED8]" />
                      Zoom {Math.round(zoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setZoom(1);
                        setOffset({ x: 0, y: 0 });
                      }}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8]"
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
                    className="mt-2.5 h-2 w-full accent-[#1D4ED8]"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => switchStep(1)}
                  className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] text-sm font-bold text-[#334155] active:scale-[0.97]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Retour
                </button>
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={goNextFromStep2}
                  className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0F2342] to-[#1D4ED8] text-sm font-bold text-white shadow-sm"
                >
                  Modèles HD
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
              <div className="grid grid-cols-2 gap-2.5">
                {POSTER_THEMES.map((t) => {
                  const active = themeId === t.id;
                  return (
                    <motion.button
                      key={t.id}
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      onClick={() => setThemeId(t.id)}
                      className={`flex items-center gap-2.5 rounded-2xl border-2 p-3 text-left transition-[border-color,background-color] duration-150 ${
                        active
                          ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1]'
                      }`}
                    >
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-black/10 shadow-xs"
                        style={{ backgroundColor: t.swatchBg }}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full"
                          style={{ backgroundColor: t.swatchAccent }}
                        />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-extrabold text-[#0F172A]">
                          {t.label}
                        </span>
                        <span className="block truncate text-[10px] font-medium text-[#64748B]">
                          {t.tag}
                        </span>
                      </span>
                    </motion.button>
                  );
                })}
              </div>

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
                  type="button"
                  disabled={mutation.isPending}
                  onClick={handleFinalSubmit}
                  className="col-span-2 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0F2342] to-[#1D4ED8] px-4 text-sm font-bold text-white shadow-[0_10px_24px_-8px_rgba(29,78,216,0.55)] disabled:opacity-60"
                >
                  <Download className="h-4 w-4" />
                  {mutation.isPending ? 'Création HD...' : 'Télécharger HD'}
                </motion.button>
              </div>

              {completed && (
                <motion.div
                  initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="rounded-2xl bg-gradient-to-br from-[#0B1B34] to-[#173463] p-4 text-white"
                >
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#D6A84F]">
                    <Check className="h-4 w-4" strokeWidth={2.5} />
                    Affiche enregistrée · {completed.registrationCode}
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
                      className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/10 text-xs font-bold text-white"
                    >
                      <Share2 className="h-4 w-4" />
                      WhatsApp
                    </a>
                    {event.ticketingEnabled && (
                      <button
                        type="button"
                        onClick={() => onGoToTicket(completed.phone)}
                        className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#D6A84F] text-xs font-extrabold text-[#0B1B34]"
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

      {/* Live Preview Showcase Card */}
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.1 }}
        className="flex flex-col items-center rounded-3xl border border-[#E2E8F0] bg-white p-4 shadow-[0_14px_40px_-14px_rgba(19,41,75,0.12)] sm:p-5 lg:col-span-6"
      >
        <div className="mb-3 flex w-full max-w-[380px] items-center justify-between text-[11px] font-bold text-[#64748B]">
          <span>Aperçu direct · HD 1080×1350</span>
          <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[10px] font-extrabold text-[#1D4ED8]">
            {POSTER_THEMES.find((t) => t.id === themeId)?.label}
          </span>
        </div>
        <div
          className={`w-full max-w-[380px] touch-none overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#0B1B34] shadow-lg select-none ${
            photoImg ? 'cursor-grab active:cursor-grabbing' : ''
          }`}
          onMouseDown={(e) => startDrag(e.clientX, e.clientY)}
          onMouseMove={(e) => moveDrag(e.clientX, e.clientY)}
          onMouseUp={() => setDragging(false)}
          onMouseLeave={() => setDragging(false)}
          onTouchStart={(e) => {
            const t = e.touches[0];
            if (t) startDrag(t.clientX, t.clientY);
          }}
          onTouchMove={(e) => {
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
