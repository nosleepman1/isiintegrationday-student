import QRCode from 'qrcode';

export type PosterThemeId = 'navy' | 'paper' | 'prestige';

export interface PosterTheme {
  id: PosterThemeId;
  label: string;
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  hairline: string;
  badgeBg: string;
  badgeText: string;
}

export const POSTER_THEMES: Record<PosterThemeId, PosterTheme> = {
  navy: {
    id: 'navy',
    label: 'ISI Bleu Nuit',
    bg: '#13294B',
    surface: '#1A355E',
    ink: '#F7F5F0',
    muted: '#B6C5DC',
    accent: '#D6A84F',
    hairline: 'rgba(247, 245, 240, 0.22)',
    badgeBg: '#F7F5F0',
    badgeText: '#13294B',
  },
  paper: {
    id: 'paper',
    label: 'Papier Éditorial',
    bg: '#F5F2EB',
    surface: '#EBE6DC',
    ink: '#111318',
    muted: '#575A63',
    accent: '#13294B',
    hairline: 'rgba(17, 19, 24, 0.18)',
    badgeBg: '#13294B',
    badgeText: '#F7F5F0',
  },
  prestige: {
    id: 'prestige',
    label: 'Encre & Or',
    bg: '#111318',
    surface: '#1A1D24',
    ink: '#F7F5F0',
    muted: '#A3A8B3',
    accent: '#D4A84E',
    hairline: 'rgba(212, 168, 78, 0.35)',
    badgeBg: '#D4A84E',
    badgeText: '#111318',
  },
};

export interface PosterRenderParams {
  canvas: HTMLCanvasElement;
  themeId: PosterThemeId;
  photo: HTMLImageElement | null;
  zoom: number;
  offsetX: number;
  offsetY: number;
  firstName: string;
  lastName: string;
  classLabel: string;
  eventName: string;
  eventDate: string;
  eventLocation: string;
  shareUrl: string;
}

const WIDTH = 1080;
const HEIGHT = 1350;

export async function renderPosterToCanvas(params: PosterRenderParams): Promise<void> {
  const { canvas, themeId, photo, zoom, offsetX, offsetY } = params;
  const theme = POSTER_THEMES[themeId];
  canvas.width = WIDTH;
  canvas.height = HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. Background fill
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Outer architectural double hairline frame
  const pad = 48;
  ctx.strokeStyle = theme.hairline;
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, pad, WIDTH - pad * 2, HEIGHT - pad * 2);

  // Top editorial strip
  const topY = pad + 54;
  ctx.fillStyle = theme.muted;
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('ISI KEUR MASSAR', pad + 38, topY);

  ctx.textAlign = 'right';
  ctx.fillStyle = theme.accent;
  ctx.fillText('ÉDITION 2026 · INTÉGRATION', WIDTH - pad - 38, topY);

  // Hairline divider under top strip
  ctx.beginPath();
  ctx.moveTo(pad + 38, topY + 26);
  ctx.lineTo(WIDTH - pad - 38, topY + 26);
  ctx.strokeStyle = theme.hairline;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 2. Portrait frame (square 600x600 centered)
  const frameSize = 590;
  const frameX = (WIDTH - frameSize) / 2;
  const frameY = 166;

  // Subtle architectural offset accent corner
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(frameX + 12, frameY + 12, frameSize, frameSize);

  ctx.save();
  ctx.beginPath();
  ctx.rect(frameX, frameY, frameSize, frameSize);
  ctx.clip();

  ctx.fillStyle = theme.surface;
  ctx.fillRect(frameX, frameY, frameSize, frameSize);

  if (photo) {
    const imgRatio = photo.width / photo.height;
    let drawW = frameSize;
    let drawH = frameSize;
    if (imgRatio > 1) {
      drawH = frameSize * zoom;
      drawW = drawH * imgRatio;
    } else {
      drawW = frameSize * zoom;
      drawH = drawW / imgRatio;
    }
    const cx = frameX + frameSize / 2 + offsetX * 2.2;
    const cy = frameY + frameSize / 2 + offsetY * 2.2;
    ctx.drawImage(photo, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
  } else {
    // Minimalist typographic placeholder before photo upload
    ctx.fillStyle = theme.muted;
    ctx.textAlign = 'center';
    ctx.font = '500 26px "IBM Plex Mono", monospace';
    ctx.fillText('VOTRE PHOTO ICI', WIDTH / 2, frameY + frameSize / 2 - 10);
    ctx.font = '400 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Importez votre portrait pour personnaliser', WIDTH / 2, frameY + frameSize / 2 + 28);
  }
  ctx.restore();

  // Crisp inner photo border
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(frameX, frameY, frameSize, frameSize);

  // 3. Flagship Display Statement: "J'Y SERAI !"
  const displayY = frameY + frameSize + 126;
  ctx.textAlign = 'center';
  ctx.fillStyle = theme.ink;
  ctx.font = 'italic 400 116px "Instrument Serif", Georgia, serif';
  ctx.fillText("J'y serai !", WIDTH / 2, displayY);

  // Accent rule below "J'y serai !"
  ctx.fillStyle = theme.accent;
  ctx.fillRect(WIDTH / 2 - 44, displayY + 26, 88, 4);

  // 4. Student Name & Class
  const fullName = `${params.firstName.trim() || 'Prénom'} ${params.lastName.trim() || 'Nom'}`.toUpperCase();
  ctx.fillStyle = theme.ink;
  ctx.font = '700 42px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(truncateText(ctx, fullName, WIDTH - 180), WIDTH / 2, displayY + 94);

  const clsText = (params.classLabel || 'LICENCE · ISI KEUR MASSAR').toUpperCase();
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  const badgeW = Math.min(ctx.measureText(clsText).width + 52, WIDTH - 200);
  const badgeH = 48;
  const badgeX = (WIDTH - badgeW) / 2;
  const badgeY = displayY + 116;

  ctx.fillStyle = theme.badgeBg;
  ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
  ctx.fillStyle = theme.badgeText;
  ctx.textBaseline = 'middle';
  ctx.fillText(truncateText(ctx, clsText, badgeW - 24), WIDTH / 2, badgeY + badgeH / 2 + 1);
  ctx.textBaseline = 'alphabetic';

  // 5. Footer Band with Event details + Mini QR
  const footerTop = HEIGHT - pad - 168;
  ctx.beginPath();
  ctx.moveTo(pad + 38, footerTop);
  ctx.lineTo(WIDTH - pad - 38, footerTop);
  ctx.strokeStyle = theme.hairline;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = theme.ink;
  ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(truncateText(ctx, params.eventName || "Journée d'Intégration ISI 2026", 690), pad + 38, footerTop + 50);

  ctx.fillStyle = theme.muted;
  ctx.font = '500 21px "IBM Plex Mono", monospace';
  ctx.fillText(truncateText(ctx, params.eventDate || '2026', 690), pad + 38, footerTop + 88);

  ctx.font = '400 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(truncateText(ctx, params.eventLocation || 'ISI Keur Massar', 690), pad + 38, footerTop + 122);

  // Mini QR invite on right of footer
  if (params.shareUrl) {
    try {
      const qrDataUrl = await QRCode.toDataURL(params.shareUrl, {
        width: 112,
        margin: 1,
        color: {
          dark: '#111318',
          light: '#F7F5F0',
        },
      });
      const qrImg = await loadImage(qrDataUrl);
      const qrSize = 104;
      const qrX = WIDTH - pad - 38 - qrSize;
      const qrY = footerTop + 26;
      ctx.fillStyle = '#F7F5F0';
      ctx.fillRect(qrX - 6, qrY - 6, qrSize + 12, qrSize + 12);
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
    } catch {
      // Ignore QR error silently in preview
    }
  }
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 3 && ctx.measureText(`${cut}…`).width > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut}…`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
