import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Download, ShieldCheck } from 'lucide-react';
import type { EventSettings, Ticket } from '@/features/event/schemas/event.schema';
import { resolveMediaUrl } from '@/shared/api/client';
import { formatDateTime, formatFCFA } from '@/shared/lib/format';

type ReceiptStyleId = 'prestige' | 'editorial' | 'nocturne';

const RECEIPT_STYLES: Record<
  ReceiptStyleId,
  {
    label: string;
    headerBg: string;
    headerAccent: string;
    bodyBg: string;
    ink: string;
    muted: string;
    border: string;
    stubBg: string;
  }
> = {
  prestige: {
    label: 'ISI Officiel',
    headerBg: '#041F4E',
    headerAccent: '#F2B138',
    bodyBg: '#FFFFFF',
    ink: '#041F4E',
    muted: '#575A63',
    border: '#041F4E',
    stubBg: '#F8FAFC',
  },
  editorial: {
    label: 'Papier Chic',
    headerBg: '#111318',
    headerAccent: '#F5F2EB',
    bodyBg: '#FAF8F4',
    ink: '#111318',
    muted: '#575A63',
    border: '#111318',
    stubBg: '#F0ECE3',
  },
  nocturne: {
    label: 'Gala Or',
    headerBg: '#0B0D12',
    headerAccent: '#DFB459',
    bodyBg: '#141720',
    ink: '#F7F5F0',
    muted: '#A3A8B3',
    border: '#DFB459',
    stubBg: '#0E1118',
  },
};

interface TicketCardProps {
  ticket: Ticket;
  event: EventSettings;
  isPreview?: boolean;
}

export function TicketCard({ ticket, event, isPreview = false }: TicketCardProps) {
  const [styleId, setStyleId] = useState<ReceiptStyleId>('prestige');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [downloading, setDownloading] = useState(false);

  const st = RECEIPT_STYLES[styleId];

  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(ticket.qrPayload, {
      width: 360,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: { dark: '#0B1B34', light: '#FFFFFF' },
    }).then((url) => {
      if (active) setQrDataUrl(url);
    });
    return () => {
      active = false;
    };
  }, [ticket.qrPayload]);

  async function handleDownloadBoardingPassPNG() {
    setDownloading(true);
    try {
      const canvas = document.createElement('canvas');
      const W = 900;
      const H = 1440;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Outer backdrop
      ctx.fillStyle = '#EAE6DC';
      ctx.fillRect(0, 0, W, H);

      const cardX = 48;
      const cardY = 48;
      const cardW = W - 96;
      const cardH = H - 96;
      const notchY = 890;

      // Card body
      ctx.fillStyle = st.bodyBg;
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
      ctx.fill();

      // Header band
      ctx.save();
      drawRoundedRect(ctx, cardX, cardY, cardW, 280, 28);
      ctx.clip();
      ctx.fillStyle = st.headerBg;
      ctx.fillRect(cardX, cardY, cardW, 280);
      ctx.fillStyle = st.headerAccent;
      ctx.fillRect(cardX, cardY + 272, cardW, 8);
      ctx.restore();

      // Header typography + Real Groupe ISI Logo
      const logoImg = await loadOptionalImage('/isi-logo.png');
      let titleOffsetX = cardX + 44;
      if (logoImg) {
        ctx.fillStyle = '#FFFFFF';
        drawRoundedRect(ctx, cardX + 44, cardY + 38, 76, 76, 14);
        ctx.fill();
        ctx.drawImage(logoImg, cardX + 50, cardY + 44, 64, 64);
        titleOffsetX = cardX + 138;
      }

      ctx.fillStyle = st.headerAccent;
      ctx.font = '700 18px "Montserrat", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        isPreview ? 'SPÉCIMEN · REÇU & PASS OFFICIEL' : 'REÇU & PASS OFFICIEL · ISI KEUR MASSAR',
        titleOffsetX,
        cardY + 66,
      );

      ctx.textAlign = 'right';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 22px "Montserrat", sans-serif';
      ctx.fillText(ticket.ticketCode, cardX + cardW - 44, cardY + 66);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 38px "Montserrat", sans-serif';
      ctx.fillText(event.eventName, titleOffsetX, cardY + 114);

      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.font = '600 19px "Montserrat", sans-serif';
      ctx.fillText(event.subtitle, cardX + 44, cardY + 178);

      // Status pill in header
      const isUsed = ticket.status === 'USED';
      ctx.fillStyle = isUsed ? '#B45309' : '#047857';
      drawRoundedRect(ctx, cardX + 44, cardY + 212, 290, 40, 20);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 17px "Montserrat", sans-serif';
      ctx.fillText(isUsed ? 'DÉJÀ SCANNÉ' : 'PASS VALIDE · 1 ENTRÉE', cardX + 68, cardY + 238);

      // Attendee photo + identity
      const avatarX = cardX + 44;
      const avatarY = cardY + 324;
      const avatarSize = 144;
      let avatarImg: HTMLImageElement | null = null;
      if (ticket.participantPhotoUrl) {
        avatarImg = await loadOptionalImage(resolveMediaUrl(ticket.participantPhotoUrl));
      }

      ctx.save();
      drawRoundedRect(ctx, avatarX, avatarY, avatarSize, avatarSize, 20);
      ctx.clip();
      ctx.fillStyle = '#13294B';
      ctx.fillRect(avatarX, avatarY, avatarSize, avatarSize);
      if (avatarImg) {
        const r = avatarImg.width / avatarImg.height;
        const dw = r > 1 ? avatarSize * r : avatarSize;
        const dh = r > 1 ? avatarSize : avatarSize / r;
        ctx.drawImage(
          avatarImg,
          avatarX + (avatarSize - dw) / 2,
          avatarY + (avatarSize - dh) / 2,
          dw,
          dh,
        );
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 40px "Montserrat", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('ISI', avatarX + avatarSize / 2, avatarY + 88);
      }
      ctx.restore();

      const infoX = avatarX + avatarSize + 32;
      ctx.textAlign = 'left';
      ctx.fillStyle = st.muted;
      ctx.font = '700 16px "Montserrat", sans-serif';
      ctx.fillText('TITULAIRE DU BILLET', infoX, avatarY + 26);

      ctx.fillStyle = st.ink;
      ctx.font = '800 34px "Montserrat", sans-serif';
      ctx.fillText(ticket.participantName, infoX, avatarY + 72);

      ctx.fillStyle = st.headerAccent === '#F5F2EB' ? '#13294B' : st.headerAccent;
      ctx.font = '700 22px "Montserrat", sans-serif';
      ctx.fillText(ticket.participantClass, infoX, avatarY + 110);

      ctx.fillStyle = st.muted;
      ctx.font = '600 19px "Montserrat", sans-serif';
      ctx.fillText(ticket.participantPhone, infoX, avatarY + 142);

      // Receipt Data Grid (2x2)
      const gridY = cardY + 516;
      const drawCell = (label: string, val: string, x: number, y: number) => {
        ctx.fillStyle = st.muted;
        ctx.font = '700 15px "Montserrat", sans-serif';
        ctx.fillText(label, x, y);
        ctx.fillStyle = st.ink;
        ctx.font = '700 23px "Montserrat", sans-serif';
        ctx.fillText(val, x, y + 34);
      };
      drawCell('DATE & HEURE', event.eventDate, cardX + 44, gridY);
      drawCell('MONTANT PAYÉ', formatFCFA(ticket.amount), cardX + 450, gridY);
      drawCell('LIEU', event.eventLocation.slice(0, 32), cardX + 44, gridY + 110);
      drawCell(
        'CANAL DE PAIEMENT',
        ticket.paymentMethod === 'CASH' ? 'ESPÈCES (GUICHET)' : 'WAVE SÉNÉGAL',
        cardX + 450,
        gridY + 110,
      );
      drawCell('ÉMIS LE', formatDateTime(ticket.issuedAt), cardX + 44, gridY + 220);
      drawCell('RÉFÉRENCE REÇU', ticket.ticketCode, cardX + 450, gridY + 220);

      // Stub background below perforation
      ctx.save();
      drawRoundedRect(ctx, cardX, notchY, cardW, cardY + cardH - notchY, 28);
      ctx.clip();
      ctx.fillStyle = st.stubBg;
      ctx.fillRect(cardX, notchY, cardW, cardY + cardH - notchY);
      ctx.restore();

      // Perforated dashed line + realistic cut-out notches
      ctx.setLineDash([12, 10]);
      ctx.strokeStyle = st.muted;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cardX + 32, notchY);
      ctx.lineTo(cardX + cardW - 32, notchY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#EAE6DC';
      ctx.beginPath();
      ctx.arc(cardX, notchY, 24, 0, Math.PI * 2);
      ctx.arc(cardX + cardW, notchY, 24, 0, Math.PI * 2);
      ctx.fill();

      // QR Code inside white card in stub
      if (qrDataUrl) {
        const qrImg = await loadOptionalImage(qrDataUrl);
        if (qrImg) {
          const qs = 320;
          const qx = (W - qs) / 2;
          const qy = notchY + 52;
          ctx.fillStyle = '#FFFFFF';
          drawRoundedRect(ctx, qx - 16, qy - 16, qs + 32, qs + 32, 18);
          ctx.fill();
          ctx.drawImage(qrImg, qx, qy, qs, qs);
        }
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = st.ink;
      ctx.font = '700 18px "Montserrat", sans-serif';
      ctx.fillText(ticket.qrPayload, W / 2, notchY + 430);

      ctx.fillStyle = st.muted;
      ctx.font = '600 15px "Montserrat", sans-serif';
      ctx.fillText('PRÉSENTEZ CE PASS À L’ENTRÉE · USAGE UNIQUE ANTI-DOUBLON', W / 2, notchY + 464);

      const a = document.createElement('a');
      a.download = `recu-pass-${ticket.ticketCode}.png`;
      a.href = canvas.toDataURL('image/png', 1.0);
      a.click();
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-4">
      {/* Receipt Style Switcher */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold tracking-wider text-[#575A63] uppercase">
          Style du reçu / pass
        </span>
        <div className="flex gap-1.5">
          {(Object.keys(RECEIPT_STYLES) as ReceiptStyleId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setStyleId(id)}
              className={`px-2.5 py-1 text-[11px] font-semibold transition-[background-color,color] duration-150 ${
                styleId === id
                  ? 'bg-[#13294B] text-white'
                  : 'border border-[#DCD7CC] bg-white text-[#3A3D45]'
              }`}
            >
              {RECEIPT_STYLES[id].label}
            </button>
          ))}
        </div>
      </div>

      {/* Boarding Pass Visual Card */}
      <div
        className="overflow-hidden rounded-2xl shadow-lg"
        style={{ backgroundColor: st.bodyBg, border: `1px solid ${st.border}` }}
      >
        {/* Branded Header with Real Groupe ISI Logo */}
        <div className="px-5 py-5 text-white" style={{ backgroundColor: st.headerBg }}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <img
                src="/isi-logo.png"
                alt="Groupe ISI"
                className="h-9 w-9 shrink-0 rounded-lg bg-white p-1 object-contain"
              />
              <span
                className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[0.12em] uppercase"
                style={{ color: st.headerAccent }}
              >
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2} />
                {isPreview ? 'Spécimen · Pass Officiel' : 'Pass & Reçu Officiel'}
              </span>
            </div>
            <span className="text-xs font-bold tabular-nums">{ticket.ticketCode}</span>
          </div>
          <h3 className="mt-2 text-xl font-extrabold leading-tight">{event.eventName}</h3>
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-[11px] text-white/75">{event.eventDate}</span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                ticket.status === 'USED' ? 'bg-[#B45309] text-white' : 'bg-[#047857] text-white'
              }`}
            >
              <CheckCircle2 className="h-3 w-3" />
              {ticket.status === 'USED' ? 'Déjà scanné' : 'Valide · 1 entrée'}
            </span>
          </div>
        </div>

        {/* Gold Accent Bar */}
        <div className="h-1 w-full" style={{ backgroundColor: st.headerAccent }} />

        {/* Attendee Identity */}
        <div className="p-5">
          <div className="flex items-center gap-3.5">
            {ticket.participantPhotoUrl ? (
              <img
                src={resolveMediaUrl(ticket.participantPhotoUrl)}
                alt={ticket.participantName}
                className="h-16 w-16 shrink-0 rounded-xl border-2 object-cover"
                style={{ borderColor: st.headerAccent }}
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[#13294B] text-base font-extrabold text-white">
                ISI
              </div>
            )}
            <div className="min-w-0">
              <p className="text-[10px] font-bold tracking-wider uppercase" style={{ color: st.muted }}>
                Titulaire
              </p>
              <p className="truncate text-base font-extrabold" style={{ color: st.ink }}>
                {ticket.participantName}
              </p>
              <p className="truncate text-xs font-bold text-[#1D4ED8]">{ticket.participantClass}</p>
              <p className="text-[11px] font-medium tabular-nums" style={{ color: st.muted }}>
                {ticket.participantPhone}
              </p>
            </div>
          </div>

          {/* 2x2 Receipt Metadata Grid */}
          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-black/10 pt-4 text-xs">
            <div>
              <span className="block text-[10px] font-bold uppercase" style={{ color: st.muted }}>
                Montant payé
              </span>
              <span className="mt-0.5 block font-extrabold tabular-nums" style={{ color: st.ink }}>
                {formatFCFA(ticket.amount)}
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase" style={{ color: st.muted }}>
                Paiement
              </span>
              <span className="mt-0.5 block font-bold" style={{ color: st.ink }}>
                {ticket.paymentMethod === 'CASH' ? 'Guichet Espèces' : 'Wave Sénégal'}
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase" style={{ color: st.muted }}>
                Lieu
              </span>
              <span className="mt-0.5 block truncate font-semibold" style={{ color: st.ink }}>
                {event.eventLocation}
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase" style={{ color: st.muted }}>
                Émis le
              </span>
              <span className="mt-0.5 block font-semibold tabular-nums" style={{ color: st.ink }}>
                {formatDateTime(ticket.issuedAt)}
              </span>
            </div>
          </div>
        </div>

        {/* Realistic Ticket Perforation Line with Side Notches */}
        <div className="relative flex items-center" style={{ backgroundColor: st.stubBg }}>
          <div className="-ml-3 h-6 w-6 rounded-full bg-[#F4F4F1]" />
          <div className="mx-2 flex-1 border-t-2 border-dashed border-[#CBD5E1]" />
          <div className="-mr-3 h-6 w-6 rounded-full bg-[#F4F4F1]" />
        </div>

        {/* Scan Stub */}
        <div className="flex flex-col items-center px-5 pt-4 pb-6" style={{ backgroundColor: st.stubBg }}>
          {qrDataUrl && (
            <div className="rounded-xl bg-white p-2.5 shadow-sm">
              <img src={qrDataUrl} alt={`QR ${ticket.ticketCode}`} className="h-48 w-48" />
            </div>
          )}
          <p className="mt-3 text-[11px] font-bold tracking-wider tabular-nums" style={{ color: st.ink }}>
            {ticket.qrPayload}
          </p>
          <p className="mt-1 text-center text-[11px]" style={{ color: st.muted }}>
            Pass nominatif à usage unique · Présentez ce QR code à l&apos;entrée
          </p>
        </div>
      </div>

      <button
        type="button"
        disabled={downloading}
        onClick={() => void handleDownloadBoardingPassPNG()}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#13294B] px-5 py-3 text-sm font-bold text-white transition-[transform,background-color] duration-150 hover:bg-[#1C3B6B] active:scale-[0.98] disabled:opacity-60"
      >
        <Download className="h-4 w-4" strokeWidth={2} />
        {downloading ? 'Export du reçu HD...' : 'Télécharger mon Reçu / E-Billet (PNG)'}
      </button>
    </div>
  );
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadOptionalImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
