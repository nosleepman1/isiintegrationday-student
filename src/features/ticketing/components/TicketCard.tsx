import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Download, ShieldCheck } from 'lucide-react';
import type { EventSettings, Ticket } from '@/features/event/schemas/event.schema';
import { resolveMediaUrl } from '@/shared/api/client';
import { formatDateTime, formatFCFA } from '@/shared/lib/format';

interface TicketCardProps {
  ticket: Ticket;
  event: EventSettings;
}

export function TicketCard({ ticket, event }: TicketCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(ticket.qrPayload, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: { dark: '#111318', light: '#FFFFFF' },
    }).then((url) => {
      if (active) setQrDataUrl(url);
    });
    return () => {
      active = false;
    };
  }, [ticket.qrPayload]);

  async function handleDownloadTicketPNG() {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 1240;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background paper
    ctx.fillStyle = '#F7F5F0';
    ctx.fillRect(0, 0, 900, 1240);

    // Top ISI Navy header band
    ctx.fillStyle = '#13294B';
    ctx.fillRect(0, 0, 900, 220);

    ctx.fillStyle = '#D6A84F';
    ctx.font = '600 20px "IBM Plex Mono", monospace';
    ctx.fillText('E-BILLET OFFICIEL · ISI KEUR MASSAR', 56, 72);

    ctx.fillStyle = '#F7F5F0';
    ctx.font = '400 54px "Instrument Serif", Georgia, serif';
    ctx.fillText(event.eventName, 56, 138);

    ctx.fillStyle = '#B6C5DC';
    ctx.font = '500 20px "IBM Plex Mono", monospace';
    ctx.fillText(`${event.eventDate} · ${event.eventLocation}`, 56, 182);

    // Participant details
    ctx.fillStyle = '#575A63';
    ctx.font = '600 18px "IBM Plex Mono", monospace';
    ctx.fillText('PARTICIPANT', 56, 290);

    ctx.fillStyle = '#111318';
    ctx.font = '700 42px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(ticket.participantName, 56, 342);

    ctx.fillStyle = '#13294B';
    ctx.font = '600 24px "IBM Plex Mono", monospace';
    ctx.fillText(ticket.participantClass, 56, 384);

    // Divider
    ctx.strokeStyle = '#DCD7CC';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(56, 424);
    ctx.lineTo(844, 424);
    ctx.stroke();

    // Ticket meta grid
    const drawMeta = (label: string, val: string, x: number, y: number) => {
      ctx.fillStyle = '#575A63';
      ctx.font = '500 16px "IBM Plex Mono", monospace';
      ctx.fillText(label, x, y);
      ctx.fillStyle = '#111318';
      ctx.font = '600 24px "IBM Plex Mono", monospace';
      ctx.fillText(val, x, y + 34);
    };
    drawMeta('CODE BILLET', ticket.ticketCode, 56, 474);
    drawMeta('PAIEMENT', `${ticket.paymentMethod} · ${formatFCFA(ticket.amount)}`, 360, 474);
    drawMeta('TÉLÉPHONE', ticket.participantPhone, 56, 564);
    drawMeta('STATUT', ticket.status === 'USED' ? 'DÉJÀ SCANNÉ' : 'VALIDE (1 ENTRÉE)', 360, 564);

    // QR Code block
    if (qrDataUrl) {
      const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = reject;
        i.src = qrDataUrl;
      });
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(250, 650, 400, 400);
      ctx.strokeStyle = '#13294B';
      ctx.lineWidth = 3;
      ctx.strokeRect(250, 650, 400, 400);
      ctx.drawImage(qrImg, 274, 674, 352, 352);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#575A63';
    ctx.font = '500 18px "IBM Plex Mono", monospace';
    ctx.fillText('PRÉSENTEZ CE QR CODE À L’ENTRÉE — USAGE UNIQUE ANTI-DOUBLON', 450, 1110);
    ctx.fillText(ticket.qrPayload, 450, 1152);

    const a = document.createElement('a');
    a.download = `ebillet-${ticket.ticketCode}.png`;
    a.href = canvas.toDataURL('image/png', 1.0);
    a.click();
  }

  return (
    <div className="mx-auto max-w-xl border border-[#13294B] bg-white">
      <div className="bg-[#13294B] px-6 py-5 text-[#F7F5F0]">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tracking-[0.14em] text-[#D6A84F] uppercase">
            <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
            E-Billet Officiel Signé
          </span>
          <span className="font-mono text-xs tabular-nums">{ticket.ticketCode}</span>
        </div>
        <h3 className="mt-2 font-serif text-3xl leading-tight">{event.eventName}</h3>
        <p className="mt-1 font-mono text-xs text-[#B6C5DC]">
          {event.eventDate} · {event.eventLocation}
        </p>
      </div>

      <div className="p-6">
        <div className="flex items-center gap-4 border-b border-[#DCD7CC] pb-5">
          {ticket.participantPhotoUrl ? (
            <img
              src={resolveMediaUrl(ticket.participantPhotoUrl)}
              alt={ticket.participantName}
              className="h-16 w-16 shrink-0 border border-[#13294B] object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center border border-[#DCD7CC] bg-[#F7F5F0] font-mono text-sm font-semibold text-[#13294B]">
              ISI
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold text-[#111318]">{ticket.participantName}</p>
            <p className="font-mono text-xs text-[#13294B]">{ticket.participantClass}</p>
            <p className="mt-0.5 font-mono text-xs text-[#575A63]">{ticket.participantPhone}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 border-b border-[#DCD7CC] py-4 font-mono text-xs">
          <div>
            <span className="block text-[10px] text-[#575A63] uppercase">Canal / Montant</span>
            <span className="mt-0.5 block font-semibold text-[#111318] tabular-nums">
              {ticket.paymentMethod === 'CASH' ? 'Présentiel (Cash)' : 'Wave'} · {formatFCFA(ticket.amount)}
            </span>
          </div>
          <div>
            <span className="block text-[10px] text-[#575A63] uppercase">Statut d&apos;accès</span>
            {ticket.status === 'USED' ? (
              <span className="mt-0.5 inline-block font-semibold text-[#B45309]">
                Déjà scanné ({formatDateTime(ticket.checkedInAt)})
              </span>
            ) : (
              <span className="mt-0.5 inline-flex items-center gap-1 font-semibold text-[#047857]">
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                Valide · 1 entrée
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col items-center py-6">
          {qrDataUrl && (
            <img
              src={qrDataUrl}
              alt={`QR Code ${ticket.ticketCode}`}
              className="h-52 w-52 border border-[#DCD7CC] p-2"
            />
          )}
          <p className="mt-3 font-mono text-[11px] tracking-wider text-[#575A63]">
            {ticket.qrPayload}
          </p>
          <p className="mt-1 text-center text-xs text-[#575A63]">
            Ce billet est nominatif et à usage unique. Il sera invalidé dès le premier scan à l&apos;entrée.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleDownloadTicketPNG()}
          className="flex min-h-11 w-full items-center justify-center gap-2 bg-[#13294B] px-5 py-3 text-sm font-medium text-[#F7F5F0] transition-[transform,background-color] duration-150 hover:bg-[#1C3B6B] active:scale-[0.98]"
        >
          <Download className="h-4 w-4" strokeWidth={1.75} />
          Télécharger mon E-Billet (PNG)
        </button>
      </div>
    </div>
  );
}
