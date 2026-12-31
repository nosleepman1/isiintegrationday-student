import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Download } from 'lucide-react';
import type { EventSettings, Ticket } from '@/features/event/schemas/event.schema';
import { formatFCFA } from '@/shared/lib/format';

interface TicketCardProps {
  ticket: Ticket;
  event: EventSettings;
  isPreview?: boolean;
}

export function TicketCard({ ticket, event, isPreview = false }: TicketCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [downloading, setDownloading] = useState(false);

  const isUsed = ticket.status === 'USED';

  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(ticket.qrPayload, {
      width: 340,
      margin: 1,
      errorCorrectionLevel: 'H',
      color: { dark: '#041F4E', light: '#FFFFFF' },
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
      const W = 820;
      const H = 1040;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Clean milky backdrop
      ctx.fillStyle = '#F4F4F1';
      ctx.fillRect(0, 0, W, H);

      const cardX = 40;
      const cardY = 40;
      const cardW = W - 80;
      const cardH = H - 80;
      const notchY = 480;

      // Card body
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
      ctx.fill();

      // Solid ISI Navy header band (no logo box)
      ctx.save();
      drawRoundedRect(ctx, cardX, cardY, cardW, 175, 28);
      ctx.clip();
      ctx.fillStyle = '#041F4E';
      ctx.fillRect(cardX, cardY, cardW, 175);
      ctx.fillStyle = '#F2B138';
      ctx.fillRect(cardX, cardY + 168, cardW, 7);
      ctx.restore();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#F2B138';
      ctx.font = '800 17px "Montserrat", sans-serif';
      ctx.fillText(
        isPreview ? 'SPÉCIMEN · PASS OFFICIEL' : 'PASS OFFICIEL · ISI 2026',
        cardX + 40,
        cardY + 52,
      );

      ctx.textAlign = 'right';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 22px "Montserrat", sans-serif';
      ctx.fillText(ticket.ticketCode, cardX + cardW - 40, cardY + 52);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 32px "Montserrat", sans-serif';
      ctx.fillText(event.eventName, cardX + 40, cardY + 104);

      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.font = '600 18px "Montserrat", sans-serif';
      ctx.fillText(event.eventDate, cardX + 40, cardY + 142);

      // Compact status badge right
      ctx.fillStyle = isUsed ? '#B45309' : '#047857';
      drawRoundedRect(ctx, cardX + cardW - 230, cardY + 114, 190, 36, 18);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 15px "Montserrat", sans-serif';
      ctx.fillText(isUsed ? 'DÉJÀ SCANNÉ' : 'VALIDE · 1 ENTRÉE', cardX + cardW - 135, cardY + 137);

      // Clean attendee identity (no photo)
      ctx.textAlign = 'left';
      ctx.fillStyle = '#64748B';
      ctx.font = '700 15px "Montserrat", sans-serif';
      ctx.fillText('TITULAIRE', cardX + 40, cardY + 232);

      ctx.fillStyle = '#041F4E';
      ctx.font = '800 36px "Montserrat", sans-serif';
      ctx.fillText(ticket.participantName, cardX + 40, cardY + 278);

      ctx.fillStyle = '#1863DC';
      ctx.font = '700 22px "Montserrat", sans-serif';
      ctx.fillText(ticket.participantClass, cardX + 40, cardY + 314);

      ctx.fillStyle = '#475569';
      ctx.font = '600 19px "Montserrat", sans-serif';
      ctx.fillText(ticket.participantPhone, cardX + 40, cardY + 348);

      // Compact bottom meta row before perforation
      ctx.fillStyle = '#64748B';
      ctx.font = '700 14px "Montserrat", sans-serif';
      ctx.fillText('MONTANT', cardX + 40, cardY + 408);
      ctx.fillText('PAIEMENT', cardX + 360, cardY + 408);

      ctx.fillStyle = '#041F4E';
      ctx.font = '800 24px "Montserrat", sans-serif';
      ctx.fillText(formatFCFA(ticket.amount), cardX + 40, cardY + 440);
      ctx.fillText(
        ticket.paymentMethod === 'CASH' ? 'Espèces (Guichet)' : 'Wave Sénégal',
        cardX + 360,
        cardY + 440,
      );

      // Stub background below perforation
      ctx.save();
      drawRoundedRect(ctx, cardX, notchY, cardW, cardY + cardH - notchY, 28);
      ctx.clip();
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(cardX, notchY, cardW, cardY + cardH - notchY);
      ctx.restore();

      // Perforation line + notches
      ctx.setLineDash([12, 10]);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cardX + 30, notchY);
      ctx.lineTo(cardX + cardW - 30, notchY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#F4F4F1';
      ctx.beginPath();
      ctx.arc(cardX, notchY, 22, 0, Math.PI * 2);
      ctx.arc(cardX + cardW, notchY, 22, 0, Math.PI * 2);
      ctx.fill();

      // QR Code
      if (qrDataUrl) {
        const qrImg = await loadOptionalImage(qrDataUrl);
        if (qrImg) {
          const qs = 340;
          const qx = (W - qs) / 2;
          const qy = notchY + 46;
          ctx.fillStyle = '#FFFFFF';
          drawRoundedRect(ctx, qx - 16, qy - 16, qs + 32, qs + 32, 18);
          ctx.fill();
          ctx.drawImage(qrImg, qx, qy, qs, qs);
        }
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = '#64748B';
      ctx.font = '700 16px "Montserrat", sans-serif';
      ctx.fillText('PRÉSENTEZ CE QR CODE À L’ENTRÉE · USAGE UNIQUE', W / 2, notchY + 455);

      const a = document.createElement('a');
      a.download = `pass-isi-${ticket.ticketCode}.png`;
      a.href = canvas.toDataURL('image/png', 1.0);
      a.click();
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="mx-auto max-w-sm space-y-3">
      {/* Ultra-Compact Zero-Scroll Ticket Card (No photo, no logo box) */}
      <div className="overflow-hidden rounded-2xl border border-[#041F4E]/20 bg-white shadow-md">
        {/* Compact Navy Header */}
        <div className="bg-[#041F4E] px-4 py-3 text-white">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-extrabold tracking-[0.12em] text-[#F2B138] uppercase">
              {isPreview ? 'Spécimen Pass' : 'Pass Officiel ISI'}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                isUsed ? 'bg-[#B45309] text-white' : 'bg-[#047857] text-white'
              }`}
            >
              <CheckCircle2 className="h-3 w-3" />
              {isUsed ? 'Scanné' : 'Valide'}
            </span>
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <h3 className="truncate text-sm font-extrabold">{event.eventName}</h3>
            <span className="shrink-0 text-xs font-extrabold text-[#F2B138] tabular-nums">
              {ticket.ticketCode}
            </span>
          </div>
        </div>
        <div className="h-1 w-full bg-[#F2B138]" />

        {/* Compact Identity & Payment Strip */}
        <div className="px-4 py-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-base font-extrabold text-[#041F4E]">
                {ticket.participantName}
              </p>
              <p className="truncate text-xs font-bold text-[#1863DC]">
                {ticket.participantClass}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-sm font-extrabold text-[#041F4E] tabular-nums">
                {formatFCFA(ticket.amount)}
              </p>
              <p className="text-[10px] font-semibold text-[#64748B]">
                {ticket.paymentMethod === 'CASH' ? 'Cash' : 'Wave'}
              </p>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-[#ECECE7] pt-2 text-[11px] font-semibold text-[#64748B]">
            <span className="tabular-nums">{ticket.participantPhone}</span>
            <span className="truncate">{event.eventDate}</span>
          </div>
        </div>

        {/* Perforation */}
        <div className="relative flex items-center bg-[#F8FAFC]">
          <div className="-ml-2.5 h-5 w-5 rounded-full bg-[#F4F4F1]" />
          <div className="mx-2 flex-1 border-t-2 border-dashed border-[#CBD5E1]" />
          <div className="-mr-2.5 h-5 w-5 rounded-full bg-[#F4F4F1]" />
        </div>

        {/* Compact QR Scan Zone */}
        <div className="flex flex-col items-center bg-[#F8FAFC] px-4 pt-2.5 pb-4">
          {qrDataUrl && (
            <div className="rounded-xl bg-white p-2 shadow-xs">
              <img src={qrDataUrl} alt={`QR ${ticket.ticketCode}`} className="h-36 w-36" />
            </div>
          )}
          <p className="mt-2 text-center text-[10px] font-semibold text-[#64748B]">
            Pass nominatif à usage unique · Présentez à l&apos;entrée
          </p>
        </div>
      </div>

      <button
        type="button"
        disabled={downloading}
        onClick={() => void handleDownloadBoardingPassPNG()}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#041F4E] px-4 text-xs font-bold text-white transition-[transform,background-color] duration-150 hover:bg-[#1863DC] active:scale-[0.98] disabled:opacity-60"
      >
        <Download className="h-4 w-4" strokeWidth={2} />
        {downloading ? 'Export PNG...' : 'Télécharger mon E-Billet (PNG)'}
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
