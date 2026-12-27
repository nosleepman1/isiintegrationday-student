import QRCode from 'qrcode';

export type PosterThemeId = 'prestige' | 'swiss' | 'cobalt' | 'gala';

export interface PosterThemeMeta {
  id: PosterThemeId;
  label: string;
  tag: string;
  swatchBg: string;
  swatchAccent: string;
}

export const POSTER_THEMES: PosterThemeMeta[] = [
  {
    id: 'prestige',
    label: 'ISI Prestige',
    tag: 'Bleu Nuit & Or',
    swatchBg: '#0F2342',
    swatchAccent: '#D6A84F',
  },
  {
    id: 'swiss',
    label: 'Swiss Tech',
    tag: 'Papier Éditorial',
    swatchBg: '#F5F2EB',
    swatchAccent: '#13294B',
  },
  {
    id: 'cobalt',
    label: 'Campus Cobalt',
    tag: 'Bleu Royal',
    swatchBg: '#1D4ED8',
    swatchAccent: '#FFFFFF',
  },
  {
    id: 'gala',
    label: 'Gala Nocturne',
    tag: 'Obsidienne & Or',
    swatchBg: '#0B0D12',
    swatchAccent: '#DFB459',
  },
];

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

const W = 1080;
const H = 1350;

export async function renderPosterToCanvas(params: PosterRenderParams): Promise<void> {
  const { canvas, themeId } = params;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const qrImg = await makeMiniQR(params.shareUrl);

  switch (themeId) {
    case 'swiss':
      drawSwissTemplate(ctx, params, qrImg);
      break;
    case 'cobalt':
      drawCobaltTemplate(ctx, params, qrImg);
      break;
    case 'gala':
      drawGalaTemplate(ctx, params, qrImg);
      break;
    case 'prestige':
    default:
      drawPrestigeTemplate(ctx, params, qrImg);
      break;
  }
}

function drawPrestigeTemplate(
  ctx: CanvasRenderingContext2D,
  p: PosterRenderParams,
  qrImg: HTMLImageElement | null,
) {
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#0B1B34');
  grad.addColorStop(0.55, '#13294B');
  grad.addColorStop(1, '#091529');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural corner brackets & diagonal lines
  ctx.strokeStyle = 'rgba(214, 168, 79, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 260);
  ctx.lineTo(W, 120);
  ctx.moveTo(0, 1180);
  ctx.lineTo(W, 1040);
  ctx.stroke();

  const pad = 44;
  ctx.strokeStyle = 'rgba(214, 168, 79, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

  // Top bar
  ctx.fillStyle = '#D6A84F';
  ctx.font = '700 22px "Montserrat", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ISI KEUR MASSAR', pad + 36, pad + 56);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(247, 245, 240, 0.78)';
  ctx.font = '600 20px "Montserrat", sans-serif';
  ctx.fillText('JOURNÉE D’INTÉGRATION · 2026', W - pad - 36, pad + 56);

  // Portrait frame with offset gold outline
  const size = 560;
  const fx = (W - size) / 2;
  const fy = 152;

  ctx.strokeStyle = '#D6A84F';
  ctx.lineWidth = 3;
  ctx.strokeRect(fx + 16, fy + 16, size, size);

  drawClippedPhoto(ctx, p, fx, fy, size, size, 12, '#1B3660', '#B6C5DC');

  ctx.strokeStyle = 'rgba(247, 245, 240, 0.85)';
  ctx.lineWidth = 3;
  roundRectPath(ctx, fx, fy, size, size, 12);
  ctx.stroke();

  // Floating gold badge overlapping bottom of photo
  const pillText = (p.classLabel || 'LICENCE · ISI KEUR MASSAR').toUpperCase();
  ctx.font = '700 21px "Montserrat", sans-serif';
  const pw = Math.min(ctx.measureText(pillText).width + 64, W - 180);
  const ph = 52;
  const px = (W - pw) / 2;
  const py = fy + size - ph / 2;
  ctx.fillStyle = '#D6A84F';
  roundRectPath(ctx, px, py, pw, ph, 26);
  ctx.fill();
  ctx.fillStyle = '#0B1B34';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(truncate(ctx, pillText, pw - 28), W / 2, py + ph / 2 + 1);
  ctx.textBaseline = 'alphabetic';

  // Display headline
  ctx.fillStyle = '#F7F5F0';
  ctx.font = '800 94px "Montserrat", sans-serif';
  ctx.fillText("J'Y SERAI !", W / 2, fy + size + 128);

  // Student name
  const name = `${p.firstName.trim() || 'Prénom'} ${p.lastName.trim() || 'Nom'}`.toUpperCase();
  ctx.fillStyle = '#D6A84F';
  ctx.font = '700 40px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, name, W - 160), W / 2, fy + size + 190);

  drawFooterBar(ctx, p, qrImg, {
    y: H - pad - 160,
    pad: pad + 36,
    line: 'rgba(247, 245, 240, 0.22)',
    title: '#F7F5F0',
    muted: '#B6C5DC',
  });
}

function drawSwissTemplate(
  ctx: CanvasRenderingContext2D,
  p: PosterRenderParams,
  qrImg: HTMLImageElement | null,
) {
  ctx.fillStyle = '#F5F2EB';
  ctx.fillRect(0, 0, W, H);

  const pad = 54;

  // Top hairline strip
  ctx.fillStyle = '#13294B';
  ctx.font = '700 22px "Montserrat", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('// ISI KEUR MASSAR 2026', pad, pad + 26);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#575A63';
  ctx.font = '600 19px "Montserrat", sans-serif';
  ctx.fillText('STATUT : PARTICIPANT CONFIRMÉ', W - pad, pad + 26);

  ctx.fillStyle = '#111318';
  ctx.fillRect(pad, pad + 48, W - pad * 2, 3);

  // Massive asymmetric Swiss typography
  ctx.textAlign = 'left';
  ctx.fillStyle = '#111318';
  ctx.font = '800 112px "Montserrat", sans-serif';
  ctx.fillText("J'Y", pad, 232);
  ctx.fillStyle = '#13294B';
  ctx.fillText('SERAI.', pad + 180, 336);

  // Monolith portrait frame
  const fw = 540;
  const fh = 540;
  const fx = pad;
  const fy = 384;
  drawClippedPhoto(ctx, p, fx, fy, fw, fh, 0, '#E6E1D6', '#575A63');
  ctx.strokeStyle = '#111318';
  ctx.lineWidth = 3;
  ctx.strokeRect(fx, fy, fw, fh);

  // Right editorial column beside portrait
  const colX = fx + fw + 38;
  const colW = W - pad - colX;

  ctx.fillStyle = '#13294B';
  ctx.fillRect(colX, fy, colW, 56);
  ctx.fillStyle = '#F5F2EB';
  ctx.font = '700 18px "Montserrat", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ÉDITION 2026', colX + colW / 2, fy + 35);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#575A63';
  ctx.font = '600 17px "Montserrat", sans-serif';
  ctx.fillText('PARTICIPANT', colX, fy + 124);

  ctx.fillStyle = '#111318';
  ctx.font = '800 38px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, (p.firstName.trim() || 'Prénom').toUpperCase(), colW), colX, fy + 174);
  ctx.fillText(truncate(ctx, (p.lastName.trim() || 'Nom').toUpperCase(), colW), colX, fy + 220);

  ctx.fillStyle = '#13294B';
  ctx.fillRect(colX, fy + 248, 64, 4);

  ctx.fillStyle = '#575A63';
  ctx.font = '600 17px "Montserrat", sans-serif';
  ctx.fillText('CLASSE / FILIÈRE', colX, fy + 306);

  ctx.fillStyle = '#111318';
  ctx.font = '700 24px "Montserrat", sans-serif';
  drawWrappedText(ctx, (p.classLabel || 'ISI Keur Massar').toUpperCase(), colX, fy + 344, colW, 32, 3);

  // Bottom full-width editorial band
  ctx.fillStyle = '#13294B';
  ctx.fillRect(0, H - 220, W, 220);
  drawFooterBar(ctx, p, qrImg, {
    y: H - 200,
    pad,
    line: 'rgba(245, 242, 235, 0.25)',
    title: '#F5F2EB',
    muted: '#B6C5DC',
  });
}

function drawCobaltTemplate(
  ctx: CanvasRenderingContext2D,
  p: PosterRenderParams,
  qrImg: HTMLImageElement | null,
) {
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#0F254A');
  grad.addColorStop(0.45, '#1D4ED8');
  grad.addColorStop(1, '#0F1F3D');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Clean subtle geometric rings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(W - 80, 180, 260, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(100, 780, 200, 0, Math.PI * 2);
  ctx.stroke();

  // Top badge pill
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  roundRectPath(ctx, 270, 56, 540, 48, 24);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 20px "Montserrat", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ISI KEUR MASSAR · INTÉGRATION 2026', W / 2, 87);

  // Big title above photo
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 88px "Montserrat", sans-serif';
  ctx.fillText("J'Y SERAI !", W / 2, 212);

  // Portrait card
  const size = 560;
  const fx = (W - size) / 2;
  const fy = 250;
  drawClippedPhoto(ctx, p, fx, fy, size, size, 32, 'rgba(255,255,255,0.12)', '#DCE8FF');
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = 5;
  roundRectPath(ctx, fx, fy, size, size, 32);
  ctx.stroke();

  // Floating white boarding card at bottom
  const cardX = 56;
  const cardY = 856;
  const cardW = W - 112;
  const cardH = 434;
  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.fill();

  const name = `${p.firstName.trim() || 'Prénom'} ${p.lastName.trim() || 'Nom'}`.toUpperCase();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#1D4ED8';
  ctx.font = '700 20px "Montserrat", sans-serif';
  ctx.fillText('PARTICIPANT OFFICIEL', cardX + 44, cardY + 62);

  ctx.fillStyle = '#111318';
  ctx.font = '800 44px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, name, cardW - 88), cardX + 44, cardY + 120);

  ctx.fillStyle = '#13294B';
  ctx.font = '700 24px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, (p.classLabel || 'ISI Keur Massar').toUpperCase(), cardW - 88), cardX + 44, cardY + 162);

  // Perforated dashed line inside boarding card
  ctx.setLineDash([10, 8]);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX + 44, cardY + 206);
  ctx.lineTo(cardX + cardW - 44, cardY + 206);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#111318';
  ctx.font = '700 25px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, p.eventName, 620), cardX + 44, cardY + 266);

  ctx.fillStyle = '#475569';
  ctx.font = '600 21px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, p.eventDate, 620), cardX + 44, cardY + 308);
  ctx.font = '500 20px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, p.eventLocation, 620), cardX + 44, cardY + 346);

  if (qrImg) {
    const qSize = 132;
    const qx = cardX + cardW - 44 - qSize;
    const qy = cardY + 236;
    ctx.drawImage(qrImg, qx, qy, qSize, qSize);
  }
}

function drawGalaTemplate(
  ctx: CanvasRenderingContext2D,
  p: PosterRenderParams,
  qrImg: HTMLImageElement | null,
) {
  ctx.fillStyle = '#0B0D12';
  ctx.fillRect(0, 0, W, H);

  // Subtle gold ambient glow behind portrait
  const rad = ctx.createRadialGradient(W / 2, 460, 60, W / 2, 460, 420);
  rad.addColorStop(0, 'rgba(223, 180, 89, 0.24)');
  rad.addColorStop(1, 'rgba(11, 13, 18, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, W, H);

  const pad = 42;
  ctx.strokeStyle = 'rgba(223, 180, 89, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
  ctx.strokeStyle = 'rgba(223, 180, 89, 0.2)';
  ctx.strokeRect(pad + 12, pad + 12, W - (pad + 12) * 2, H - (pad + 12) * 2);

  // Top centered monogram
  ctx.textAlign = 'center';
  ctx.fillStyle = '#DFB459';
  ctx.font = '700 22px "Montserrat", sans-serif';
  ctx.fillText('ISI KEUR MASSAR · ÉDITION PRESTIGE 2026', W / 2, pad + 66);

  // Circular portrait with gold double ring
  const cx = W / 2;
  const cy = 446;
  const r = 276;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#181C24';
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  if (p.photo) {
    drawScaledImage(ctx, p.photo, cx - r, cy - r, r * 2, r * 2, p.zoom, p.offsetX, p.offsetY);
  } else {
    ctx.fillStyle = '#A3A8B3';
    ctx.font = '600 24px "Montserrat", sans-serif';
    ctx.fillText('VOTRE PORTRAIT', cx, cy);
  }
  ctx.restore();

  ctx.strokeStyle = '#DFB459';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(223, 180, 89, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 18, 0, Math.PI * 2);
  ctx.stroke();

  // Headline
  ctx.fillStyle = '#F7F5F0';
  ctx.font = '800 92px "Montserrat", sans-serif';
  ctx.fillText("J'Y SERAI !", W / 2, 854);

  // Gold divider
  ctx.fillStyle = '#DFB459';
  ctx.fillRect(W / 2 - 56, 882, 112, 4);

  const name = `${p.firstName.trim() || 'Prénom'} ${p.lastName.trim() || 'Nom'}`.toUpperCase();
  ctx.fillStyle = '#DFB459';
  ctx.font = '700 42px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, name, W - 160), W / 2, 950);

  ctx.fillStyle = '#D1D5DB';
  ctx.font = '600 24px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, (p.classLabel || 'ISI Keur Massar').toUpperCase(), W - 180), W / 2, 998);

  drawFooterBar(ctx, p, qrImg, {
    y: H - pad - 168,
    pad: pad + 42,
    line: 'rgba(223, 180, 89, 0.3)',
    title: '#F7F5F0',
    muted: '#A3A8B3',
  });
}

function drawClippedPhoto(
  ctx: CanvasRenderingContext2D,
  p: PosterRenderParams,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  bg: string,
  muted: string,
) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.clip();
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  if (p.photo) {
    drawScaledImage(ctx, p.photo, x, y, w, h, p.zoom, p.offsetX, p.offsetY);
  } else {
    ctx.fillStyle = muted;
    ctx.textAlign = 'center';
    ctx.font = '700 26px "Montserrat", sans-serif';
    ctx.fillText('VOTRE PHOTO ICI', x + w / 2, y + h / 2 - 8);
    ctx.font = '500 19px "Montserrat", sans-serif';
    ctx.fillText('Importez votre portrait à l’étape 2', x + w / 2, y + h / 2 + 28);
  }
  ctx.restore();
}

function drawScaledImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  zoom: number,
  offsetX: number,
  offsetY: number,
) {
  const ratio = img.width / img.height;
  let drawW = w;
  let drawH = h;
  if (ratio > w / h) {
    drawH = h * zoom;
    drawW = drawH * ratio;
  } else {
    drawW = w * zoom;
    drawH = drawW / ratio;
  }
  const cx = x + w / 2 + offsetX * 2.2;
  const cy = y + h / 2 + offsetY * 2.2;
  ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
}

function drawFooterBar(
  ctx: CanvasRenderingContext2D,
  p: PosterRenderParams,
  qrImg: HTMLImageElement | null,
  style: { y: number; pad: number; line: string; title: string; muted: string },
) {
  ctx.strokeStyle = style.line;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(style.pad, style.y);
  ctx.lineTo(W - style.pad, style.y);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = style.title;
  ctx.font = '700 26px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, p.eventName || "Journée d'Intégration ISI 2026", 690), style.pad, style.y + 52);

  ctx.fillStyle = style.muted;
  ctx.font = '600 20px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, p.eventDate, 690), style.pad, style.y + 88);
  ctx.font = '500 19px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, p.eventLocation, 690), style.pad, style.y + 122);

  if (qrImg) {
    const qSize = 104;
    const qx = W - style.pad - qSize;
    const qy = style.y + 24;
    ctx.fillStyle = '#FFFFFF';
    roundRectPath(ctx, qx - 6, qy - 6, qSize + 12, qSize + 12, 8);
    ctx.fill();
    ctx.drawImage(qrImg, qx, qy, qSize, qSize);
  }
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  if (r <= 0) {
    ctx.rect(x, y, w, h);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function truncate(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let cut = text;
  while (cut.length > 3 && ctx.measureText(`${cut}…`).width > maxW) {
    cut = cut.slice(0, -1);
  }
  return `${cut}…`;
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxW: number,
  lineH: number,
  maxLines: number,
) {
  const words = text.split(/\s+/);
  let line = '';
  let lineCount = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + lineCount * lineH);
      line = word;
      lineCount++;
      if (lineCount >= maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line && lineCount < maxLines) {
    ctx.fillText(truncate(ctx, line, maxW), x, y + lineCount * lineH);
  }
}

async function makeMiniQR(url: string): Promise<HTMLImageElement | null> {
  if (!url) return null;
  try {
    const dataUrl = await QRCode.toDataURL(url, {
      width: 140,
      margin: 1,
      color: { dark: '#111318', light: '#FFFFFF' },
    });
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = dataUrl;
    });
  } catch {
    return null;
  }
}
