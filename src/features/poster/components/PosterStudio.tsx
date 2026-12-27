import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Camera,
  Check,
  Download,
  Move,
  RotateCcw,
  Share2,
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
  interestedCount: number;
  onRegistered: (participant: Participant) => void;
  onGoToTicket: (phone: string) => void;
}

export function PosterStudio({
  event,
  interestedCount,
  onRegistered,
  onGoToTicket,
}: PosterStudioProps) {
  const queryClient = useQueryClient();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [themeId, setThemeId] = useState<PosterThemeId>('navy');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [classCode, setClassCode] = useState(event.classes[0]?.code ?? '');
  const [wantsTicket, setWantsTicket] = useState(true);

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
      toast.success('Votre affiche HD « J\'y serai ! » a été téléchargée.');
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  function handleFileChange(file?: File) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image trop lourde (maximum 5 Mo)');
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

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!photoFile) {
      toast.error('Ajoutez votre photo pour personnaliser votre affiche « J\'y serai ! ».');
      return;
    }
    if (firstName.trim().length < 2 || lastName.trim().length < 2) {
      toast.error('Veuillez saisir votre prénom et votre nom.');
      return;
    }
    if (phone.replace(/\D/g, '').length < 8) {
      toast.error('Veuillez saisir un numéro WhatsApp valide.');
      return;
    }

    const fd = new FormData();
    fd.append('firstName', firstName.trim());
    fd.append('lastName', lastName.trim());
    fd.append('phone', phone.trim());
    fd.append('classCode', selectedClass?.code ?? classCode);
    fd.append('wantsTicket', String(wantsTicket));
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
    <section aria-label="Studio Affiche J'y serai" className="border-t border-[#DCD7CC]">
      <div className="mx-auto grid max-w-6xl grid-cols-1 lg:grid-cols-12">
        {/* Left column: Form & Studio Controls */}
        <div className="border-b border-[#DCD7CC] p-6 sm:p-10 lg:col-span-6 lg:border-r lg:border-b-0">
          <div className="mb-8 flex items-baseline justify-between gap-4 border-b border-[#DCD7CC] pb-4">
            <div>
              <p className="font-mono text-[11px] font-medium tracking-[0.14em] text-[#575A63] uppercase">
                01 / Studio Affiche Officielle
              </p>
              <h2 className="mt-1 font-serif text-4xl leading-none tracking-tight text-[#111318]">
                Créez votre visuel « J&apos;y serai ! »
              </h2>
            </div>
            <span className="shrink-0 font-mono text-xs text-[#13294B] tabular-nums">
              {interestedCount} inscrit{interestedCount > 1 ? 's' : ''}
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Step 1: Photo upload + crop */}
            <div>
              <label className="mb-2 block font-mono text-[11px] font-medium tracking-[0.12em] text-[#575A63] uppercase">
                1. Votre portrait
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0])}
              />
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-11 items-center gap-2 border border-[#13294B] bg-[#13294B] px-4 py-2.5 text-sm font-medium text-[#F7F5F0] transition-[transform,background-color] duration-150 hover:bg-[#1C3B6B] active:scale-[0.97]"
                >
                  <Camera className="h-4 w-4" strokeWidth={1.5} />
                  {photoImg ? 'Changer la photo' : 'Importer ma photo'}
                </button>
                {photoImg && (
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      setOffset({ x: 0, y: 0 });
                    }}
                    className="inline-flex min-h-11 items-center gap-1.5 border border-[#DCD7CC] px-3 py-2 text-xs font-medium text-[#575A63] transition-[transform,border-color] duration-150 hover:border-[#111318] hover:text-[#111318] active:scale-[0.97]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Recentrer
                  </button>
                )}
              </div>

              {photoImg && (
                <div className="mt-4 border border-[#DCD7CC] bg-[#EFECE5]/60 p-3.5">
                  <div className="flex items-center justify-between text-xs text-[#575A63]">
                    <span className="inline-flex items-center gap-1.5 font-mono">
                      <ZoomIn className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Zoom ({Math.round(zoom * 100)}%)
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                      <Move className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Glissez l&apos;aperçu pour recadrer
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={2.2}
                    step={0.05}
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                    className="mt-2 w-full accent-[#13294B]"
                  />
                </div>
              )}
            </div>

            {/* Step 2: Style picker */}
            <div>
              <label className="mb-2 block font-mono text-[11px] font-medium tracking-[0.12em] text-[#575A63] uppercase">
                2. Style de l&apos;affiche
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(POSTER_THEMES) as PosterThemeId[]).map((id) => {
                  const t = POSTER_THEMES[id];
                  const active = themeId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setThemeId(id)}
                      className={`flex items-center gap-2 border px-3 py-2.5 text-left text-xs font-medium transition-[transform,border-color,background-color] duration-150 active:scale-[0.98] ${
                        active
                          ? 'border-[#13294B] bg-[#13294B] text-[#F7F5F0]'
                          : 'border-[#DCD7CC] bg-transparent text-[#111318] hover:border-[#13294B]'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 shrink-0 border border-white/30"
                        style={{ backgroundColor: t.bg }}
                      />
                      <span className="truncate">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Student details */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="jy-firstname" className="mb-1.5 block font-mono text-[11px] tracking-[0.1em] text-[#575A63] uppercase">
                  Prénom
                </label>
                <input
                  id="jy-firstname"
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Ex. Moussa"
                  className="h-11 w-full border border-[#CFCAC0] bg-white px-3.5 text-sm text-[#111318] outline-none transition-[border-color] duration-150 focus:border-[#1D4ED8]"
                />
              </div>
              <div>
                <label htmlFor="jy-lastname" className="mb-1.5 block font-mono text-[11px] tracking-[0.1em] text-[#575A63] uppercase">
                  Nom
                </label>
                <input
                  id="jy-lastname"
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Ex. Diop"
                  className="h-11 w-full border border-[#CFCAC0] bg-white px-3.5 text-sm text-[#111318] outline-none transition-[border-color] duration-150 focus:border-[#1D4ED8]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="jy-class" className="mb-1.5 block font-mono text-[11px] tracking-[0.1em] text-[#575A63] uppercase">
                  Classe / Filière
                </label>
                <select
                  id="jy-class"
                  value={classCode}
                  onChange={(e) => setClassCode(e.target.value)}
                  className="h-11 w-full border border-[#CFCAC0] bg-white px-3 text-sm text-[#111318] outline-none transition-[border-color] duration-150 focus:border-[#1D4ED8]"
                >
                  {event.classes.map((cls) => (
                    <option key={cls.code} value={cls.code}>
                      {cls.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="jy-phone" className="mb-1.5 block font-mono text-[11px] tracking-[0.1em] text-[#575A63] uppercase">
                  Téléphone WhatsApp
                </label>
                <input
                  id="jy-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="77 123 45 67"
                  className="h-11 w-full border border-[#CFCAC0] bg-white px-3.5 font-mono text-sm text-[#111318] outline-none transition-[border-color] duration-150 focus:border-[#1D4ED8]"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-3 border border-[#DCD7CC] bg-white/70 p-3.5">
              <input
                type="checkbox"
                checked={wantsTicket}
                onChange={(e) => setWantsTicket(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#13294B]"
              />
              <span className="text-xs leading-relaxed text-[#3A3D45]">
                Je confirme mon intention de participer à la Journée d&apos;Intégration et je souhaite réserver mon billet (aide le comité à calibrer la logistique).
              </span>
            </label>

            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex min-h-12 w-full items-center justify-center gap-2 bg-[#1D4ED8] px-6 py-3.5 text-sm font-semibold text-white transition-[transform,background-color,opacity] duration-150 hover:bg-[#1E40AF] active:scale-[0.98] disabled:opacity-60"
            >
              <Download className="h-4 w-4" strokeWidth={1.75} />
              {mutation.isPending
                ? 'Enregistrement et export HD...'
                : 'Enregistrer & Télécharger mon affiche HD'}
            </button>
          </form>

          {completed && (
            <div className="mt-6 border border-[#13294B] bg-[#13294B] p-5 text-[#F7F5F0]">
              <div className="flex items-center gap-2 font-mono text-xs text-[#D6A84F] uppercase">
                <Check className="h-4 w-4" strokeWidth={2} />
                Affiche enregistrée · Code {completed.registrationCode}
              </div>
              <p className="mt-2 text-sm text-[#DCE4F0]">
                Partagez votre affiche en statut WhatsApp pour mobiliser votre classe, puis finalisez votre ticket dès que vous êtes prêt.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <a
                  href={buildWhatsAppShareUrl(
                    event.eventName,
                    `${completed.firstName} ${completed.lastName}`,
                    completed.classLabel,
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-10 items-center gap-2 border border-[#F7F5F0]/30 bg-white/10 px-4 py-2 text-xs font-medium text-[#F7F5F0] transition-[background-color,transform] duration-150 hover:bg-white/20 active:scale-[0.97]"
                >
                  <Share2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Partager sur WhatsApp
                </a>
                {event.ticketingEnabled && (
                  <button
                    type="button"
                    onClick={() => onGoToTicket(completed.phone)}
                    className="inline-flex min-h-10 items-center gap-2 bg-[#F7F5F0] px-4 py-2 text-xs font-semibold text-[#13294B] transition-[transform,opacity] duration-150 hover:opacity-90 active:scale-[0.97]"
                  >
                    Prendre mon ticket Wave
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right column: Live Interactive 4:5 Poster Preview */}
        <div className="flex flex-col items-center justify-center bg-[#EFECE5] p-6 sm:p-10 lg:col-span-6">
          <div className="mb-3 flex w-full max-w-[420px] items-center justify-between font-mono text-[11px] text-[#575A63] uppercase">
            <span>Aperçu temps réel · 1080×1350</span>
            <span>Format Statut WhatsApp / IG</span>
          </div>
          <div
            className={`w-full max-w-[420px] overflow-hidden border border-[#CFCAC0] bg-[#13294B] shadow-sm select-none ${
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
          <p className="mt-3 max-w-[420px] text-center text-xs text-[#575A63]">
            Votre photo sera également reprise automatiquement sur votre E-Billet nominatif pour éviter toute usurpation le jour J.
          </p>
        </div>
      </div>
    </section>
  );
}
