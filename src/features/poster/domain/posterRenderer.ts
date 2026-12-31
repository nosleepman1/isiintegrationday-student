import QRCode from 'qrcode';

export type PosterThemeId = 'isi-navy' | 'isi-light' | 'isi-blue';

export interface PosterThemeMeta {
  id: PosterThemeId;
  label: string;
  tag: string;
  swatchBg: string;
  swatchAccent: string;
}

export const POSTER_THEMES: PosterThemeMeta[] = [
  {
    id: 'isi-navy',
    label: 'ISI Officiel',
    tag: 'Bleu Nuit & Or',
    swatchBg: '#041F4E',
    swatchAccent: '#F2B138',
  },
  {
    id: 'isi-light',
    label: 'Clair ISI',
    tag: 'Blanc Laiteux',
    swatchBg: '#F4F4F1',
    swatchAccent: '#041F4E',
  },
  {
    id: 'isi-blue',
    label: 'Bleu Royal',
    tag: 'Bleu Logo ISI',
    swatchBg: '#1863DC',
    swatchAccent: '#F2B138',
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

interface Palette {
  bg: string;
  arcStroke: string;
  glowColor: string;
  titleLeft: string;
  titleRight: string;
  headerTitle: string;
  headerDate: string;
  headerLoc: string;
  headerLine: string;
  crestBg: string;
  crestText: string;
  ringOuter: string;
  ringAccent: string;
  stickerBg: string;
  stickerText: string;
  nameColor: string;
  subColor: string;
  pillBorder: string;
  pillText: string;
  pillBg: string;
  footerBg: string;
  footerInk: string;
  footerMuted: string;
}

const PALETTES: Record<PosterThemeId, Palette> = {
  'isi-navy': {
    bg: '#041F4E',
    arcStroke: 'rgba(242, 177, 56, 0.14)',
    glowColor: 'rgba(242, 177, 56, 0.16)',
    titleLeft: '#FFFFFF',
    titleRight: '#F2B138',
    headerTitle: '#FFFFFF',
    headerDate: '#F2B138',
    headerLoc: 'rgba(255, 255, 255, 0.78)',
    headerLine: 'rgba(255, 255, 255, 0.5)',
    crestBg: '#1863DC',
    crestText: '#FFFFFF',
    ringOuter: '#FFFFFF',
    ringAccent: '#F2B138',
    stickerBg: '#C83E2B',
    stickerText: '#FFFFFF',
    nameColor: '#FFFFFF',
    subColor: 'rgba(255, 255, 255, 0.78)',
    pillBorder: '#F2B138',
    pillText: '#F2B138',
    pillBg: 'rgba(4, 31, 78, 0.55)',
    footerBg: '#FFFFFF',
    footerInk: '#041F4E',
    footerMuted: '#475569',
  },
  'isi-light': {
    bg: '#F4F4F1',
    arcStroke: 'rgba(4, 31, 78, 0.08)',
    glowColor: 'rgba(24, 99, 220, 0.08)',
    titleLeft: '#041F4E',
    titleRight: '#1863DC',
    headerTitle: '#041F4E',
    headerDate: '#1863DC',
    headerLoc: '#475569',
    headerLine: 'rgba(4, 31, 78, 0.35)',
    crestBg: '#041F4E',
    crestText: '#FFFFFF',
    ringOuter: '#FFFFFF',
    ringAccent: '#1863DC',
    stickerBg: '#041F4E',
    stickerText: '#F2B138',
    nameColor: '#041F4E',
    subColor: '#475569',
    pillBorder: '#041F4E',
    pillText: '#041F4E',
    pillBg: '#FFFFFF',
    footerBg: '#041F4E',
    footerInk: '#FFFFFF',
    footerMuted: 'rgba(255, 255, 255, 0.75)',
  },
  'isi-blue': {
    bg: '#0E3B8C',
    arcStroke: 'rgba(255, 255, 255, 0.14)',
    glowColor: 'rgba(46, 163, 242, 0.22)',
    titleLeft: '#FFFFFF',
    titleRight: '#F2B138',
    headerTitle: '#FFFFFF',
    headerDate: '#F2B138',
    headerLoc: 'rgba(255, 255, 255, 0.85)',
    headerLine: 'rgba(255, 255, 255, 0.55)',
    crestBg: '#041F4E',
    crestText: '#FFFFFF',
    ringOuter: '#FFFFFF',
    ringAccent: '#F2B138',
    stickerBg: '#041F4E',
    stickerText: '#FFFFFF',
    nameColor: '#FFFFFF',
    subColor: 'rgba(255, 255, 255, 0.85)',
    pillBorder: '#F2B138',
    pillText: '#F2B138',
    pillBg: 'rgba(4, 31, 78, 0.35)',
    footerBg: '#FFFFFF',
    footerInk: '#041F4E',
    footerMuted: '#475569',
  },
};

export async function renderPosterToCanvas(params: PosterRenderParams): Promise<void> {
  const { canvas, themeId } = params;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const pal = PALETTES[themeId] ?? PALETTES['isi-navy'];
  const [qrImg, logoImg] = await Promise.all([
    makeMiniQR(params.shareUrl),
    loadLocalImage('/isi-logo.png'),
  ]);

  // 1. Clean solid brand background + subtle warm lateral light (inspired by Dakar Bitcoin Days)
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, W, H);

  const sideGlow = ctx.createRadialGradient(W * 0.92, H * 0.68, 40, W * 0.92, H * 0.68, 560);
  sideGlow.addColorStop(0, pal.glowColor);
  sideGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sideGlow;
  ctx.fillRect(0, 0, W, H);

  // Subtle concentric rings sweeping from the right side
  ctx.strokeStyle = pal.arcStroke;
  ctx.lineWidth = 10;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(W + 140, H * 0.58, 340 + i * 74, Math.PI * 0.62, Math.PI * 1.48);
    ctx.stroke();
  }

  // 2. Top-Left Official Event Lockup (Real Groupe ISI Logo | Vertical Rule | Title + Date + Location)
  const topY = 54;
  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, 64, topY, 104, 104, 20);
  ctx.fill();
  if (logoImg) {
    drawContainedLogo(ctx, logoImg, 72, topY + 8, 88, 88);
  } else {
    ctx.fillStyle = '#041F4E';
    ctx.font = '900 36px "Montserrat", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ISI', 116, topY + 54);
    ctx.textBaseline = 'alphabetic';
  }

  // Vertical hairline separator
  ctx.fillStyle = pal.headerLine;
  ctx.fillRect(190, topY + 8, 2.5, 88);

  ctx.textAlign = 'left';
  ctx.fillStyle = pal.headerTitle;
  ctx.font = '800 30px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, (params.eventName || "JOURNÉE D'INTÉGRATION ISI").toUpperCase(), 800), 214, topY + 34);

  ctx.fillStyle = pal.headerDate;
  ctx.font = '800 24px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, (params.eventDate || '2026').toUpperCase(), 800), 214, topY + 68);

  ctx.fillStyle = pal.headerLoc;
  ctx.font = '600 18px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, 'ISI KEUR MASSAR · DAKAR', 800), 214, topY + 96);

  // 3. Bold Two-Tone Headline: "J'Y" (White/Navy) + "SERAI !" (Gold/Blue)
  const headY = 330;
  const leftWord = "J'Y ";
  const rightWord = 'SERAI !';
  ctx.font = '900 124px "Montserrat", sans-serif';
  const leftW = ctx.measureText(leftWord).width;
  const rightW = ctx.measureText(rightWord).width;
  const startX = (W - (leftW + rightW)) / 2;

  ctx.textAlign = 'left';
  ctx.fillStyle = pal.titleLeft;
  ctx.fillText(leftWord, startX, headY);
  ctx.fillStyle = pal.titleRight;
  ctx.fillText(rightWord, startX + leftW, headY);

  // 4. Central Circular Portrait + Offset Crescent Ring + Angled Date Sticker
  const cx = W / 2;
  const cy = 626;
  const r = 228;

  // Offset gold/accent crescent ring behind bottom-right of portrait
  ctx.fillStyle = pal.ringAccent;
  ctx.beginPath();
  ctx.arc(cx + 14, cy + 12, r + 8, 0, Math.PI * 2);
  ctx.fill();

  // White portrait frame ring
  ctx.fillStyle = pal.ringOuter;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
  ctx.fill();

  // Clipped circular photo
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = themeId === 'isi-light' ? '#E4E6EC' : '#0B2B63';
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  if (params.photo) {
    drawScaledImage(ctx, params.photo, cx - r, cy - r, r * 2, r * 2, params.zoom, params.offsetX, params.offsetY);
  } else {
    ctx.fillStyle = themeId === 'isi-light' ? '#64748B' : 'rgba(255,255,255,0.65)';
    ctx.textAlign = 'center';
    ctx.font = '700 24px "Montserrat", sans-serif';
    ctx.fillText('VOTRE PHOTO', cx, cy - 6);
    ctx.font = '500 18px "Montserrat", sans-serif';
    ctx.fillText('Ajoutez votre portrait', cx, cy + 28);
  }
  ctx.restore();

  // Tilted circular date badge overlapping top-right edge (Dakar Bitcoin Days signature!)
  const badgeX = cx + r * 0.88;
  const badgeY = cy - r * 0.68;
  const badgeR = 76;
  ctx.save();
  ctx.translate(badgeX, badgeY);
  ctx.rotate(-0.18);
  ctx.fillStyle = pal.stickerBg;
  ctx.beginPath();
  ctx.arc(0, 0, badgeR, 0, Math.PI * 2);
  ctx.fill();

  const shortBadge = extractShortDateBadge(params.eventDate);
  ctx.fillStyle = pal.stickerText;
  ctx.textAlign = 'center';
  ctx.font = '900 28px "Montserrat", sans-serif';
  ctx.fillText(shortBadge.top, 0, -4);
  ctx.font = '800 24px "Montserrat", sans-serif';
  ctx.fillText(shortBadge.bottom, 0, 28);
  ctx.restore();

  // 5. Centered Name, Class & Outlined Pill Tags
  const fullName = formatDisplayName(params.firstName, params.lastName);
  ctx.textAlign = 'center';
  ctx.fillStyle = pal.nameColor;
  ctx.font = '800 48px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, fullName, W - 120), W / 2, 938);

  const clsLine = params.classLabel ? `${params.classLabel} · ISI Keur Massar` : 'Étudiant · ISI Keur Massar';
  ctx.fillStyle = pal.subColor;
  ctx.font = '500 25px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, clsLine, W - 140), W / 2, 982);

  // Pill 1: Edition / Event tag
  const pill1Text = `INTÉGRATION ISI 2026 · ${shortBadge.top} ${shortBadge.bottom}`.toUpperCase();
  drawOutlinedPill(ctx, W / 2, 1022, pill1Text, 20, pal.pillBg, pal.pillBorder, pal.pillText);

  // Pill 2: Invite CTA pill
  const hostDisplay = cleanShareHost(params.shareUrl);
  const pill2Text = `Et toi ? Crée ton affiche : ${hostDisplay}`;
  drawOutlinedPill(ctx, W / 2, 1106, pill2Text, 21, pal.pillBg, pal.pillBorder, pal.nameColor);

  // 6. Crisp Bottom Footer Strip with Real Groupe ISI Logo + QR Invite
  const footerH = 148;
  const footerY = H - footerH;
  ctx.fillStyle = pal.footerBg;
  ctx.fillRect(0, footerY, W, footerH);

  let textStartX = 64;
  if (logoImg) {
    const logoBox = 92;
    const lx = 64;
    const ly = footerY + (footerH - logoBox) / 2;
    if (themeId === 'isi-light') {
      ctx.fillStyle = '#FFFFFF';
      roundRectPath(ctx, lx, ly, logoBox, logoBox, 14);
      ctx.fill();
      drawContainedLogo(ctx, logoImg, lx + 8, ly + 8, logoBox - 16, logoBox - 16);
    } else {
      drawContainedLogo(ctx, logoImg, lx, ly, logoBox, logoBox);
    }
    textStartX = lx + logoBox + 24;
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = pal.footerMuted;
  ctx.font = '700 16px "Montserrat", sans-serif';
  ctx.fillText('INSTITUT SUPÉRIEUR D’INFORMATIQUE', textStartX, footerY + 52);

  ctx.fillStyle = pal.footerInk;
  ctx.font = '800 26px "Montserrat", sans-serif';
  ctx.fillText('ISI KEUR MASSAR · PROMO 2026', textStartX, footerY + 90);

  ctx.fillStyle = pal.footerMuted;
  ctx.font = '600 17px "Montserrat", sans-serif';
  ctx.fillText('Comité d’Organisation · Journée d’Intégration', textStartX, footerY + 122);

  if (qrImg) {
    const qs = 104;
    const qx = W - 64 - qs;
    const qy = footerY + (footerH - qs) / 2;
    ctx.fillStyle = '#FFFFFF';
    roundRectPath(ctx, qx - 6, qy - 6, qs + 12, qs + 12, 10);
    ctx.fill();
    ctx.drawImage(qrImg, qx, qy, qs, qs);
  }
}

function drawOutlinedPill(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  topY: number,
  text: string,
  fontSize: number,
  bg: string,
  border: string,
  textColor: string,
) {
  ctx.font = `700 ${fontSize}px "Montserrat", sans-serif`;
  const textW = ctx.measureText(text).width;
  const pillW = Math.min(textW + 64, W - 110);
  const pillH = fontSize + 28;
  const x = centerX - pillW / 2;

  ctx.fillStyle = bg;
  roundRectPath(ctx, x, topY, pillW, pillH, pillH / 2);
  ctx.fill();

  ctx.strokeStyle = border;
  ctx.lineWidth = 2.5;
  roundRectPath(ctx, x, topY, pillW, pillH, pillH / 2);
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(truncate(ctx, text, pillW - 32), centerX, topY + pillH / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function formatDisplayName(first: string, last: string): string {
  const f = first.trim();
  const l = last.trim();
  if (!f && !l) return 'Prénom Nom';
  return `${f} ${l}`.trim();
}

function extractShortDateBadge(eventDate: string): { top: string; bottom: string } {
  const upper = eventDate.toUpperCase();
  const match = upper.match(/(\d{1,2})\s+([A-ZÉÛÀ]{3,})/);
  if (match) {
    const day = match[1];
    const month = match[2].slice(0, 4);
    const weekday = upper.includes('SAM')
      ? 'SAM.'
      : upper.includes('DIM')
        ? 'DIM.'
        : upper.includes('VEN')
          ? 'VEN.'
          : 'ISI';
    return { top: weekday, bottom: `${day} ${month}.` };
  }
  return { top: 'ISI', bottom: '2026' };
}

function cleanShareHost(url: string): string {
  if (!url) return 'isiintegrationday-student.vercel.app';
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '');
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

function roundRectPath(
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

function truncate(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let cut = text;
  while (cut.length > 3 && ctx.measureText(`${cut}…`).width > maxW) {
    cut = cut.slice(0, -1);
  }
  return `${cut}…`;
}

async function makeMiniQR(url: string): Promise<HTMLImageElement | null> {
  if (!url) return null;
  try {
    const dataUrl = await QRCode.toDataURL(url, {
      width: 140,
      margin: 1,
      color: { dark: '#041F4E', light: '#FFFFFF' },
    });
    return await loadLocalImage(dataUrl);
  } catch {
    return null;
  }
}

function loadLocalImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawContainedLogo(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const ratio = img.width / img.height;
  let dw = w;
  let dh = h;
  if (ratio > w / h) {
    dh = w / ratio;
  } else {
    dw = h * ratio;
  }
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}
