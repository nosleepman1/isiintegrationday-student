import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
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
  { id: 3, label: 'Modèle & Aperçu' },
] as const;

type StepNum = 1 | 2 | 3;

export function PosterStudio({
  event,
  onRegistered,
  onGoToTicket,
}: PosterStudioProps) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Callback-ref state guarantees renderPosterToCanvas ALWAYS runs the moment <canvas> mounts!
  const [canvasEl, setCanvasEl] = useState<HTMLCanvasElement | null>(null);

  const [step, setStep] = useState<StepNum>(1);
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

  // Guaranteed live render whenever canvasEl mounts OR theme/photo/crop/identity changes
  useEffect(() => {
    if (!canvasEl) return;
    let cancelled = false;
    void renderPosterToCanvas({
      canvas: canvasEl,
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
    }).then(() => {
      if (cancelled) return;
    });
    return () => {
      cancelled = true;
    };
  }, [
    canvasEl,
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
      toast.success('Votre affiche HD est téléchargée !');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function switchStep(next: StepNum) {
    setStep(next);
    if (next !== 3) setShowCropTools(false);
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
    if (!canvasEl) return;
    const link = document.createElement('a');
    const slug = `${fName}-${lName}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.download = `isi-2026-jy-serai-${slug || 'affiche'}.png`;
    link.href = canvasEl.toDataURL('image/png', 1.0);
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

  return (
    <section aria-label="Studio Affiche J'y serai" className="mx-auto max-w-md">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => handleFileChange(e.target.files?.[0])}
      />

      <div className="overflow-hidden rounded-2xl border border-[#E4E4DF] bg-white p-4 shadow-[0_8px_28px_-12px_rgba(4,31,78,0.1)] sm:p-5">
        {/* Compact Stepper Header with Direct Rollback */}
        <div className="mb-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-[#041F4E] sm:text-base">
                Mon affiche « J&apos;y serai ! »
              </h2>
              <p className="text-[11px] font-medium text-[#64748B]">
                Étape {step}/3 · {STEPS[step - 1].label}
              </p>
            </div>
            <span className="rounded-full bg-[#F4F4F1] px-2.5 py-0.5 text-[11px] font-extrabold text-[#041F4E] tabular-nums">
              {step}/3
            </span>
          </div>

          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#ECECE7]">
            <div
              className="h-full rounded-full bg-[#1863DC] transition-[width] duration-200"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>

          <div className="mt-1.5 grid grid-cols-3 gap-1">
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
                0{s.id}. {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* STEP 1: Identity Only (Zero Scroll) */}
        {step === 1 && (
          <div className="space-y-3">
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

            <button
              type="button"
              onClick={goNextFromStep1}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#041F4E] px-5 text-sm font-bold text-white transition-[transform,background-color] duration-150 hover:bg-[#1863DC] active:scale-[0.98]"
            >
              Continuer vers ma photo
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* STEP 2: Photo Selection Only (Zero Scroll) */}
        {step === 2 && (
          <div className="space-y-4">
            <button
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
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => switchStep(1)}
                className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-[#D4D6DC] text-sm font-bold text-[#334155]"
              >
                <ArrowLeft className="h-4 w-4" />
                Retour
              </button>
              <button
                type="button"
                onClick={goNextFromStep2}
                className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-[#041F4E] text-sm font-bold text-white transition-[transform,background-color] duration-150 hover:bg-[#1863DC] active:scale-[0.98]"
              >
                Voir mon affiche
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Live Template Switcher + Instant Real Preview + Download & Rollback */}
        {step === 3 && (
          <div className="space-y-3">
            {/* 3 Distinct Serious Templates — Tapping any template updates the real poster immediately */}
            <div className="grid grid-cols-3 gap-1.5">
              {POSTER_THEMES.map((t) => {
                const active = themeId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThemeId(t.id)}
                    className={`flex items-center gap-2 rounded-xl border-2 px-2.5 py-2 text-left transition-[transform,border-color,background-color] duration-150 active:scale-[0.97] ${
                      active
                        ? 'border-[#1863DC] bg-[#F0F6FF]'
                        : 'border-[#E4E4DF] bg-[#FAF9F6]'
                    }`}
                  >
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-black/15"
                      style={{ backgroundColor: t.swatchBg }}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: t.swatchAccent }}
                      />
                    </span>
                    <span className="min-w-0 truncate text-[11px] font-extrabold text-[#041F4E]">
                      {t.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Real Live Generated Poster Canvas (Mounted Directly — Guaranteed Never Blank!) */}
            <div className="flex justify-center">
              <div
                className={`w-full max-w-[270px] overflow-hidden rounded-xl border bg-[#041F4E] shadow-md select-none sm:max-w-[310px] ${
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
                <canvas ref={setCanvasEl} className="block h-auto w-full" />
              </div>
            </div>

            {/* Optional Crop/Zoom Drawer */}
            {showCropTools && (
              <div className="rounded-xl border border-[#E4E4DF] bg-[#FAF9F6] px-3 py-2">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#334155]">
                  <span className="inline-flex items-center gap-1">
                    <ZoomIn className="h-3.5 w-3.5 text-[#1863DC]" />
                    Zoom {Math.round(zoom * 100)}% · Glissez l&apos;image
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

            {/* Primary Download & Save CTA */}
            <button
              type="button"
              disabled={mutation.isPending}
              onClick={handleDownloadAndRegister}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1863DC] px-4 text-sm font-bold text-white transition-[transform,background-color] duration-150 hover:bg-[#041F4E] active:scale-[0.98] disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              {mutation.isPending ? 'Création HD...' : 'Valider et télécharger HD'}
            </button>

            {/* Quick Rollback & Crop Bar */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => switchStep(1)}
                className="flex min-h-10 items-center justify-center gap-1 rounded-xl border border-[#D4D6DC] text-[11px] font-bold text-[#334155] hover:border-[#041F4E]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Infos
              </button>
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
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#F2B138]">
                  <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                  Enregistré · {completed.registrationCode}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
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
          </div>
        )}
      </div>
    </section>
  );
}
