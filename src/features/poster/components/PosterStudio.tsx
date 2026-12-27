import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Download,
  RotateCcw,
  Share2,
  Sparkles,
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
  const queryClient = useQueryClient();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<1 | 2 | 3>(1);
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
      toast.success('Affiche téléchargée !');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function handleFileChange(file?: File) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Max 5 Mo');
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
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function goNextFromStep2() {
    if (!photoFile) {
      toast.error('Ajoutez votre photo');
      return;
    }
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleFinalSubmit() {
    if (!photoFile) {
      setStep(2);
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
    <section aria-label="Affiche J'y serai" className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => handleFileChange(e.target.files?.[0])}
      />

      {/* Form Card */}
      <div className="border border-[#DCD7CC] bg-white p-4 sm:p-6 lg:col-span-6">
        {/* Compact Stepper */}
        <div className="mb-4">
          <div className="flex items-center justify-between">
            <h1 className="text-base font-extrabold text-[#111318]">J&apos;y serai · ISI 2026</h1>
            <span className="text-xs font-bold text-[#13294B] tabular-nums">{step}/3</span>
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-1.5">
            {STEPS.map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={s.id > step}
                onClick={() => {
                  if (s.id < step) setStep(s.id);
                }}
                className="text-left disabled:cursor-default"
              >
                <div className={`h-1.5 w-full ${step >= s.id ? 'bg-[#13294B]' : 'bg-[#E6E1D6]'}`} />
                <span
                  className={`mt-1 block text-[10px] font-bold uppercase ${
                    step === s.id ? 'text-[#13294B]' : 'text-[#8C8980]'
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
            <div>
              <label htmlFor="jy-firstname" className="mb-1 block text-xs font-semibold text-[#3A3D45]">
                Prénom
              </label>
              <input
                id="jy-firstname"
                type="text"
                autoComplete="given-name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Moussa"
                className="h-12 w-full border border-[#CFCAC0] bg-[#FAF9F6] px-3.5 text-base text-[#111318] outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="jy-lastname" className="mb-1 block text-xs font-semibold text-[#3A3D45]">
                Nom
              </label>
              <input
                id="jy-lastname"
                type="text"
                autoComplete="family-name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Diop"
                className="h-12 w-full border border-[#CFCAC0] bg-[#FAF9F6] px-3.5 text-base text-[#111318] outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="jy-class" className="mb-1 block text-xs font-semibold text-[#3A3D45]">
                Classe
              </label>
              <select
                id="jy-class"
                value={classCode}
                onChange={(e) => setClassCode(e.target.value)}
                className="h-12 w-full border border-[#CFCAC0] bg-[#FAF9F6] px-3 text-base text-[#111318] outline-none focus:border-[#1D4ED8] focus:bg-white"
              >
                {event.classes.map((cls) => (
                  <option key={cls.code} value={cls.code}>
                    {cls.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="jy-phone" className="mb-1 block text-xs font-semibold text-[#3A3D45]">
                WhatsApp
              </label>
              <input
                id="jy-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="77 123 45 67"
                className="h-12 w-full border border-[#CFCAC0] bg-[#FAF9F6] px-3.5 text-base font-medium tabular-nums outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>

            <button
              type="button"
              onClick={goNextFromStep1}
              className="mt-1 flex min-h-12 w-full items-center justify-center gap-2 bg-[#13294B] text-sm font-bold text-white active:scale-[0.98]"
            >
              Suivant
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-24 w-full flex-col items-center justify-center gap-1.5 border-2 border-dashed border-[#13294B]/40 bg-[#FAF9F6] p-4 text-center active:scale-[0.99]"
            >
              <Camera className="h-6 w-6 text-[#13294B]" />
              <span className="text-sm font-bold text-[#111318]">
                {photoImg ? 'Changer la photo' : 'Importer ma photo'}
              </span>
            </button>

            {photoImg && (
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  aria-label="Zoom"
                  min={1}
                  max={2.2}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="h-2 flex-1 accent-[#13294B]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setOffset({ x: 0, y: 0 });
                  }}
                  aria-label="Recentrer"
                  className="inline-flex h-10 w-10 items-center justify-center border border-[#CFCAC0] text-[#13294B]"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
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
                onClick={goNextFromStep2}
                className="flex min-h-12 items-center justify-center gap-1 bg-[#13294B] text-sm font-bold text-white"
              >
                Suivant
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {POSTER_THEMES.map((t) => {
                const active = themeId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThemeId(t.id)}
                    className={`flex items-center gap-2.5 border p-2.5 text-left transition-[border-color,background-color] duration-150 active:scale-[0.98] ${
                      active
                        ? 'border-[#13294B] bg-[#13294B] text-white'
                        : 'border-[#DCD7CC] bg-[#FAF9F6] text-[#111318]'
                    }`}
                  >
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center border border-black/15"
                      style={{ backgroundColor: t.swatchBg }}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: t.swatchAccent }}
                      />
                    </span>
                    <span className="truncate text-xs font-bold">{t.label}</span>
                  </button>
                );
              })}
            </div>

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
                type="button"
                disabled={mutation.isPending}
                onClick={handleFinalSubmit}
                className="col-span-2 flex min-h-12 items-center justify-center gap-2 bg-[#1D4ED8] px-4 text-sm font-bold text-white active:scale-[0.98] disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                {mutation.isPending ? 'Export...' : 'Télécharger HD'}
              </button>
            </div>

            {completed && (
              <div className="flex flex-col gap-2 border border-[#13294B] bg-[#13294B] p-3.5 text-white">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#D6A84F]">
                  <Check className="h-4 w-4" />
                  Enregistré · {completed.registrationCode}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={buildWhatsAppShareUrl(
                      event.eventName,
                      `${completed.firstName} ${completed.lastName}`,
                      completed.classLabel,
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-h-10 items-center justify-center gap-1.5 border border-white/30 bg-white/10 text-xs font-semibold text-white"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>
                  {event.ticketingEnabled && (
                    <button
                      type="button"
                      onClick={() => onGoToTicket(completed.phone)}
                      className="flex min-h-10 items-center justify-center gap-1.5 bg-[#D6A84F] text-xs font-bold text-[#0B1B34]"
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

      {/* Live Preview (visible immediately on step 2 & 3 on mobile, always on desktop) */}
      <div
        className={`flex justify-center lg:col-span-6 ${
          step === 1 ? 'hidden lg:flex' : 'flex'
        }`}
      >
        <div
          className={`w-full max-w-[380px] touch-none overflow-hidden border border-[#CFCAC0] bg-[#0B1B34] shadow-sm select-none ${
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
      </div>
    </section>
  );
}
