import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Download,
  Move,
  RotateCcw,
  Share2,
  Sparkles,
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

const STEPS = [
  { id: 1, label: 'Identité' },
  { id: 2, label: 'Photo' },
  { id: 3, label: 'Modèle & Export' },
] as const;

export function PosterStudio({
  event,
  interestedCount,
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
      toast.success('Votre affiche HD « J\'Y SERAI ! » a été téléchargée.');
    },
    onError: (err: Error) => toast.error(err.message),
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

  function goNextFromStep1() {
    if (firstName.trim().length < 2 || lastName.trim().length < 2) {
      toast.error('Veuillez saisir votre prénom et votre nom (min 2 caractères).');
      return;
    }
    if (phone.replace(/\D/g, '').length < 8) {
      toast.error('Veuillez saisir un numéro WhatsApp valide (ex. 77 123 45 67).');
      return;
    }
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function goNextFromStep2() {
    if (!photoFile) {
      toast.error('Ajoutez votre photo pour continuer vers le choix du modèle.');
      return;
    }
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleFinalSubmit() {
    if (!photoFile) {
      toast.error('Votre photo est requise.');
      setStep(2);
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
    <section aria-label="Studio Affiche J'y serai" className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:py-8">
      {/* Hidden photo input shared across steps */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => handleFileChange(e.target.files?.[0])}
      />

      {/* Stepper Header */}
      <div className="mb-5 border border-[#DCD7CC] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold tracking-[0.12em] text-[#13294B] uppercase">
              Studio « J&apos;y serai ! » · Étape {step} sur 3
            </p>
            <h2 className="mt-0.5 text-lg font-bold text-[#111318] sm:text-xl">
              {step === 1 && 'Vos informations étudiant'}
              {step === 2 && 'Importez et cadrez votre portrait'}
              {step === 3 && 'Choisissez votre modèle & téléchargez'}
            </h2>
          </div>
          <span className="border border-[#DCD7CC] bg-[#F7F5F0] px-2.5 py-1 text-xs font-semibold text-[#13294B] tabular-nums">
            {interestedCount} participant{interestedCount > 1 ? 's' : ''}
          </span>
        </div>

        {/* Zeigarnik Progress Bar */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {STEPS.map((s) => {
            const done = step > s.id;
            const current = step === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  if (s.id < step) setStep(s.id);
                }}
                disabled={s.id > step}
                className="text-left disabled:cursor-default"
              >
                <div
                  className={`h-1.5 w-full transition-[background-color] duration-200 ${
                    done || current ? 'bg-[#13294B]' : 'bg-[#E6E1D6]'
                  }`}
                />
                <span
                  className={`mt-1.5 block text-[11px] font-semibold ${
                    current ? 'text-[#13294B]' : done ? 'text-[#047857]' : 'text-[#8C8980]'
                  }`}
                >
                  0{s.id}. {s.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Responsive Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Step Form Panel */}
        <div className="border border-[#DCD7CC] bg-white p-5 sm:p-7 lg:col-span-6">
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="jy-firstname" className="mb-1.5 block text-xs font-semibold text-[#3A3D45]">
                    Prénom
                  </label>
                  <input
                    id="jy-firstname"
                    type="text"
                    autoComplete="given-name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Ex. Moussa"
                    className="h-12 w-full border border-[#CFCAC0] bg-[#FAF9F6] px-4 text-base text-[#111318] outline-none focus:border-[#1D4ED8] focus:bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="jy-lastname" className="mb-1.5 block text-xs font-semibold text-[#3A3D45]">
                    Nom
                  </label>
                  <input
                    id="jy-lastname"
                    type="text"
                    autoComplete="family-name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Ex. Diop"
                    className="h-12 w-full border border-[#CFCAC0] bg-[#FAF9F6] px-4 text-base text-[#111318] outline-none focus:border-[#1D4ED8] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="jy-class" className="mb-1.5 block text-xs font-semibold text-[#3A3D45]">
                  Classe / Filière (ISI Keur Massar)
                </label>
                <select
                  id="jy-class"
                  value={classCode}
                  onChange={(e) => setClassCode(e.target.value)}
                  className="h-12 w-full border border-[#CFCAC0] bg-[#FAF9F6] px-3.5 text-base text-[#111318] outline-none focus:border-[#1D4ED8] focus:bg-white"
                >
                  {event.classes.map((cls) => (
                    <option key={cls.code} value={cls.code}>
                      {cls.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="jy-phone" className="mb-1.5 block text-xs font-semibold text-[#3A3D45]">
                  Numéro WhatsApp
                </label>
                <input
                  id="jy-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="77 123 45 67"
                  className="h-12 w-full border border-[#CFCAC0] bg-[#FAF9F6] px-4 text-base font-medium tabular-nums outline-none focus:border-[#1D4ED8] focus:bg-white"
                />
                <p className="mt-1 text-[11px] text-[#575A63]">
                  Permet de retrouver votre E-Billet et d&apos;éviter les doublons dans les statistiques.
                </p>
              </div>

              <label className="flex cursor-pointer items-start gap-3 border border-[#E6E1D6] bg-[#FAF9F6] p-3.5">
                <input
                  type="checkbox"
                  checked={wantsTicket}
                  onChange={(e) => setWantsTicket(e.target.checked)}
                  className="mt-0.5 h-5 w-5 accent-[#13294B]"
                />
                <span className="text-xs leading-relaxed text-[#3A3D45]">
                  Je compte prendre mon ticket pour la Journée d&apos;Intégration (aide le comité à prévoir le nombre de places).
                </span>
              </label>

              <button
                type="button"
                onClick={goNextFromStep1}
                className="flex min-h-12 w-full items-center justify-center gap-2 bg-[#13294B] px-5 text-sm font-semibold text-white transition-[transform,background-color] duration-150 hover:bg-[#1C3B6B] active:scale-[0.98]"
              >
                Continuer vers ma photo
                <ArrowRight className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-32 w-full flex-col items-center justify-center gap-2 border-2 border-dashed border-[#13294B]/40 bg-[#FAF9F6] p-6 text-center transition-[border-color,background-color] duration-150 hover:border-[#13294B] active:scale-[0.99]"
              >
                <Camera className="h-7 w-7 text-[#13294B]" strokeWidth={1.6} />
                <span className="text-sm font-bold text-[#111318]">
                  {photoImg ? 'Changer ma photo portrait' : 'Choisir une photo dans ma galerie'}
                </span>
                <span className="text-xs text-[#575A63]">
                  JPG, PNG ou WebP (max 5 Mo) · Utilisée sur votre affiche & E-Billet
                </span>
              </button>

              {photoImg && (
                <div className="space-y-3 border border-[#E6E1D6] bg-[#FAF9F6] p-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#3A3D45]">
                    <span className="inline-flex items-center gap-1.5">
                      <ZoomIn className="h-4 w-4 text-[#13294B]" strokeWidth={1.75} />
                      Zoom : {Math.round(zoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setZoom(1);
                        setOffset({ x: 0, y: 0 });
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#13294B] underline"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Recentrer
                    </button>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={2.2}
                    step={0.05}
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                    className="h-2 w-full accent-[#13294B]"
                  />
                  <p className="flex items-center gap-1.5 text-[11px] text-[#575A63]">
                    <Move className="h-3.5 w-3.5 shrink-0" />
                    Astuce : glissez directement votre doigt sur l&apos;aperçu ci-dessous pour ajuster votre visage.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="flex min-h-12 items-center justify-center gap-1.5 border border-[#CFCAC0] text-sm font-semibold text-[#3A3D45] active:scale-[0.98]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Retour
                </button>
                <button
                  type="button"
                  onClick={goNextFromStep2}
                  className="flex min-h-12 items-center justify-center gap-1.5 bg-[#13294B] text-sm font-semibold text-white active:scale-[0.98]"
                >
                  Choisir modèle
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <p className="mb-2.5 text-xs font-bold tracking-wider text-[#575A63] uppercase">
                  Sélectionnez votre modèle d&apos;affiche HD
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {POSTER_THEMES.map((t) => {
                    const active = themeId === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setThemeId(t.id)}
                        className={`flex items-center gap-3 border p-3 text-left transition-[border-color,background-color,transform] duration-150 active:scale-[0.98] ${
                          active
                            ? 'border-[#13294B] bg-[#13294B] text-white'
                            : 'border-[#DCD7CC] bg-[#FAF9F6] text-[#111318] hover:border-[#13294B]'
                        }`}
                      >
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center border border-black/15"
                          style={{ backgroundColor: t.swatchBg }}
                        >
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: t.swatchAccent }}
                          />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-bold">{t.label}</span>
                          <span
                            className={`block truncate text-[10px] ${
                              active ? 'text-[#CBD5E1]' : 'text-[#575A63]'
                            }`}
                          >
                            {t.tag}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                disabled={mutation.isPending}
                onClick={handleFinalSubmit}
                className="flex min-h-13 w-full items-center justify-center gap-2 bg-[#1D4ED8] px-5 py-3.5 text-sm font-bold text-white transition-[transform,background-color,opacity] duration-150 hover:bg-[#1E40AF] active:scale-[0.98] disabled:opacity-60"
              >
                <Download className="h-4 w-4" strokeWidth={2} />
                {mutation.isPending
                  ? 'Enregistrement & export HD...'
                  : 'Enregistrer & Télécharger mon affiche HD'}
              </button>

              <button
                type="button"
                onClick={() => setStep(2)}
                className="flex min-h-10 w-full items-center justify-center gap-1.5 text-xs font-semibold text-[#575A63] hover:text-[#111318]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Modifier ma photo ou mon recadrage
              </button>

              {completed && (
                <div className="border border-[#13294B] bg-[#13294B] p-5 text-white">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#D6A84F] uppercase">
                    <Check className="h-4 w-4" strokeWidth={2.5} />
                    Affiche enregistrée · {completed.registrationCode}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#DCE4F0]">
                    Mettez-la en statut WhatsApp pour motiver votre classe, puis finalisez votre ticket Wave en 3 étapes rapides !
                  </p>
                  <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                    <a
                      href={buildWhatsAppShareUrl(
                        event.eventName,
                        `${completed.firstName} ${completed.lastName}`,
                        completed.classLabel,
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="flex min-h-11 flex-1 items-center justify-center gap-2 border border-white/30 bg-white/10 px-4 text-xs font-semibold text-white"
                    >
                      <Share2 className="h-4 w-4" />
                      Partager sur WhatsApp
                    </a>
                    {event.ticketingEnabled && (
                      <button
                        type="button"
                        onClick={() => onGoToTicket(completed.phone)}
                        className="flex min-h-11 flex-1 items-center justify-center gap-2 bg-[#D6A84F] px-4 text-xs font-bold text-[#0B1B34]"
                      >
                        <Sparkles className="h-4 w-4" />
                        Prendre mon ticket Wave
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right (and below on mobile for steps 2 & 3): Live Interactive HD Preview */}
        <div
          className={`flex flex-col items-center border border-[#DCD7CC] bg-[#EFECE5] p-4 sm:p-6 lg:col-span-6 ${
            step === 1 ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="mb-3 flex w-full max-w-[390px] items-center justify-between text-[11px] font-semibold text-[#575A63] uppercase">
            <span>Aperçu HD · 1080×1350</span>
            <span>Statut WhatsApp / IG</span>
          </div>
          <div
            className={`w-full max-w-[390px] touch-none overflow-hidden border border-[#CFCAC0] bg-[#0B1B34] shadow-md select-none ${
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
      </div>
    </section>
  );
}
