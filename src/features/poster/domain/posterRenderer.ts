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
    tag: 'Édition Suisse',
    swatchBg: '#F4F4F1',
    swatchAccent: '#041F4E',
  },
  {
    id: 'isi-blue',
    label: 'Bleu Royal',
    tag: 'Campus Bicolore',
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

let cachedLogoPromise: Promise<HTMLImageElement | null> | null = null;
function getCachedLogo(): Promise<HTMLImageElement | null> {
  if (!cachedLogoPromise) {
    cachedLogoPromise = loadLocalImage('/isi-logo.png');
  }
  return cachedLogoPromise;
}

export async function renderPosterToCanvas(params: PosterRenderParams): Promise<void> {
  const { canvas, themeId } = params;
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback font if browser blocks FontFaceSet
    }
  }

  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const [qrImg, logoImg] = await Promise.all([
    makeMiniQR(params.shareUrl),
    getCachedLogo(),
  ]);

  ctx.clearRect(0, 0, W, H);

  if (themeId === 'isi-light') {
    renderSwissEditorialPoster(ctx, params, logoImg, qrImg);
    return;
  }
  if (themeId === 'isi-blue') {
    renderRoyalSplitPoster(ctx, params, logoImg, qrImg);
    return;
  }
  renderOfficialNavyPoster(ctx, params, logoImg, qrImg);
}

/**
 * TEMPLATE 1 — "ISI Officiel" (Solid #041F4E Navy, Zero Gradients, Architectural Rings, Bold Gold & Vermilion)
 */
function renderOfficialNavyPoster(
  ctx: CanvasRenderingContext2D,
  params: PosterRenderParams,
  logoImg: HTMLImageElement | null,
  qrImg: HTMLImageElement | null,
) {
  // 1. Flat solid ISI Navy background (zero gradients / zero glow)
  ctx.fillStyle = '#041F4E';
  ctx.fillRect(0, 0, W, H);

  // Subtle solid geometric arcs on the right (clean architectural lines)
  ctx.strokeStyle = 'rgba(242, 177, 56, 0.14)';
  ctx.lineWidth = 8;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(W + 130, H * 0.56, 330 + i * 76, Math.PI * 0.65, Math.PI * 1.45);
    ctx.stroke();
  }

  // Top gold accent rule
  ctx.fillStyle = '#F2B138';
  ctx.fillRect(0, 0, W, 12);

  // 2. Top-Left Official Event Lockup (Logo + Vertical Rule + Title/Date)
  const topY = 58;
  drawLogoBadge(ctx, logoImg, 64, topY, 96, '#FFFFFF');

  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fillRect(182, topY + 6, 3, 84);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 28px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, (params.eventName || "JOURNÉE D'INTÉGRATION ISI").toUpperCase(), 810), 206, topY + 32);

  ctx.fillStyle = '#F2B138';
  ctx.font = '800 23px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, (params.eventDate || '2026').toUpperCase(), 810), 206, topY + 64);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.font = '600 18px "Montserrat", sans-serif';
  ctx.fillText('ISI KEUR MASSAR · DAKAR', 206, topY + 92);

  // 3. Bold Two-Tone Headline: "J'Y SERAI !"
  drawTwoToneHeadline(ctx, 326, '#FFFFFF', '#F2B138');

  // 4. Central Circular Portrait + Offset Gold Ring + Vermilion Date Seal
  const cx = W / 2;
  const cy = 620;
  const r = 224;

  // Solid offset gold crescent behind portrait
  ctx.fillStyle = '#F2B138';
  ctx.beginPath();
  ctx.arc(cx + 15, cy + 12, r + 8, 0, Math.PI * 2);
  ctx.fill();

  // Crisp white outer ring
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
  ctx.fill();

  drawCircularPhoto(ctx, params, cx, cy, r, '#0B2B63');

  // Tilted vermilion date stamp
  const shortBadge = extractShortDateBadge(params.eventDate);
  drawDateStamp(ctx, cx + r * 0.87, cy - r * 0.67, shortBadge, '#C83E2B', '#FFFFFF');

  // 5. Identity & Solid Bordered Tags
  const fullName = formatDisplayName(params.firstName, params.lastName);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 48px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, fullName, W - 120), W / 2, 932);

  const clsLine = params.classLabel ? `${params.classLabel} · ISI Keur Massar` : 'Étudiant · ISI Keur Massar';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.font = '600 24px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, clsLine, W - 140), W / 2, 976);

  const pill1 = `INTÉGRATION ISI · ${shortBadge.top} ${shortBadge.bottom}`.toUpperCase();
  drawOutlinedPill(ctx, W / 2, 1014, pill1, 20, '#072963', '#F2B138', '#F2B138');

  const hostDisplay = cleanShareHost(params.shareUrl);
  drawOutlinedPill(ctx, W / 2, 1094, `Et toi ? Crée ton affiche : ${hostDisplay}`, 20, '#041F4E', 'rgba(255,255,255,0.45)', '#FFFFFF');

  // 6. Clean White Institutional Footer
  drawFooterStrip(ctx, logoImg, qrImg, '#FFFFFF', '#041F4E', '#475569', false);
}

/**
 * TEMPLATE 2 — "Clair ISI" (Swiss Editorial Poster on Warm Paper #F4F4F1, Crisp Grid & Framed Portrait)
 */
function renderSwissEditorialPoster(
  ctx: CanvasRenderingContext2D,
  params: PosterRenderParams,
  logoImg: HTMLImageElement | null,
  qrImg: HTMLImageElement | null,
) {
  // 1. Flat milky paper canvas
  ctx.fillStyle = '#F4F4F1';
  ctx.fillRect(0, 0, W, H);

  // Top solid ISI Navy institutional masthead
  ctx.fillStyle = '#041F4E';
  ctx.fillRect(0, 0, W, 162);
  ctx.fillStyle = '#F2B138';
  ctx.fillRect(0, 162, W, 8);

  drawLogoBadge(ctx, logoImg, 64, 34, 94, '#FFFFFF');

  ctx.textAlign = 'left';
  ctx.fillStyle = '#F2B138';
  ctx.font = '800 18px "Montserrat", sans-serif';
  ctx.fillText('INSTITUT SUPÉRIEUR D’INFORMATIQUE · KEUR MASSAR', 184, 66);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 32px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, (params.eventName || "JOURNÉE D'INTÉGRATION ISI").toUpperCase(), 830), 184, 110);

  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '600 18px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, (params.eventDate || '2026').toUpperCase(), 830), 184, 140);

  // 2. Monumental Swiss Headline aligned cleanly with thin structural rules
  const headY = 306;
  drawTwoToneHeadline(ctx, headY, '#041F4E', '#1863DC');

  // Structural hairline rule
  ctx.fillStyle = '#041F4E';
  ctx.fillRect(64, 342, W - 128, 3);

  // 3. Framed Editorial Portrait Card (Rounded Rectangle, crisp border + solid offset block)
  const frameW = 470;
  const frameH = 470;
  const frameX = (W - frameW) / 2;
  const frameY = 382;

  // Solid offset graphic shadow block (pure Swiss print style, no blur/glow)
  ctx.fillStyle = '#041F4E';
  roundRectPath(ctx, frameX + 18, frameY + 18, frameW, frameH, 24);
  ctx.fill();

  // Crisp white mat frame
  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, frameX, frameY, frameW, frameH, 24);
  ctx.fill();
  ctx.strokeStyle = '#041F4E';
  ctx.lineWidth = 4;
  roundRectPath(ctx, frameX, frameY, frameW, frameH, 24);
  ctx.stroke();

  // Clipped portrait inside mat
  const pad = 16;
  ctx.save();
  roundRectPath(ctx, frameX + pad, frameY + pad, frameW - pad * 2, frameH - pad * 2, 16);
  ctx.clip();
  ctx.fillStyle = '#E2E5EC';
  ctx.fillRect(frameX + pad, frameY + pad, frameW - pad * 2, frameH - pad * 2);
  if (params.photo) {
    drawScaledImage(
      ctx,
      params.photo,
      frameX + pad,
      frameY + pad,
      frameW - pad * 2,
      frameH - pad * 2,
      params.zoom,
      params.offsetX,
      params.offsetY,
    );
  } else {
    drawPhotoPlaceholder(ctx, W / 2, frameY + frameH / 2, '#475569');
  }
  ctx.restore();

  // Crisp rectangular date tag anchored top-right of portrait
  const shortBadge = extractShortDateBadge(params.eventDate);
  ctx.fillStyle = '#1863DC';
  roundRectPath(ctx, frameX + frameW - 156, frameY - 22, 178, 60, 12);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = '800 22px "Montserrat", sans-serif';
  ctx.fillText(`${shortBadge.top} ${shortBadge.bottom}`, frameX + frameW - 67, frameY + 16);

  // 4. Structured Editorial Identity Block
  const fullName = formatDisplayName(params.firstName, params.lastName);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#041F4E';
  ctx.font = '900 50px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, fullName, W - 120), W / 2, 938);

  const clsLine = params.classLabel ? `${params.classLabel} · ISI Keur Massar` : 'Étudiant · ISI Keur Massar';
  ctx.fillStyle = '#1863DC';
  ctx.font = '800 26px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, clsLine, W - 140), W / 2, 984);

  // Bottom horizontal rule + share CTA
  ctx.fillStyle = '#D5D5CE';
  ctx.fillRect(140, 1020, W - 280, 2);

  const hostDisplay = cleanShareHost(params.shareUrl);
  drawOutlinedPill(ctx, W / 2, 1054, `Rejoins le mouvement : ${hostDisplay}`, 21, '#FFFFFF', '#041F4E', '#041F4E');

  // 5. Inverted Solid ISI Navy Footer
  drawFooterStrip(ctx, logoImg, qrImg, '#041F4E', '#FFFFFF', 'rgba(255,255,255,0.78)', true);
}

/**
 * TEMPLATE 3 — "Bleu Royal" (Split Campus Conference Poster: Solid #1863DC Top + Solid #041F4E Bottom)
 */
function renderRoyalSplitPoster(
  ctx: CanvasRenderingContext2D,
  params: PosterRenderParams,
  logoImg: HTMLImageElement | null,
  qrImg: HTMLImageElement | null,
) {
  // 1. Crisp two-tone horizontal split (zero gradients!)
  const splitY = 640;
  ctx.fillStyle = '#1863DC';
  ctx.fillRect(0, 0, W, splitY);

  ctx.fillStyle = '#041F4E';
  ctx.fillRect(0, splitY, W, H - splitY);

  // Crisp gold divider bar across the middle
  ctx.fillStyle = '#F2B138';
  ctx.fillRect(0, splitY - 6, W, 12);

  // Subtle vertical structural grid lines in top half
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  for (let x = 108; x < W; x += 108) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, splitY - 6);
    ctx.stroke();
  }

  // 2. Centered Institutional Header Pill + Logo
  const topY = 52;
  drawLogoBadge(ctx, logoImg, 64, topY, 92, '#FFFFFF');

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 28px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, (params.eventName || "JOURNÉE D'INTÉGRATION ISI").toUpperCase(), 800), 178, topY + 38);

  ctx.fillStyle = '#F2B138';
  ctx.font = '800 22px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, `${(params.eventDate || '2026').toUpperCase()} · ISI KEUR MASSAR`, 800), 178, topY + 74);

  // 3. Bold Headline above portrait
  drawTwoToneHeadline(ctx, 290, '#FFFFFF', '#F2B138');

  // 4. Portrait Card Straddling the Split Line (Conference Badge Aesthetic)
  const cardW = 460;
  const cardH = 510;
  const cardX = (W - cardW) / 2;
  const cardY = 350;

  // Crisp white frame
  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.fill();

  const innerPad = 14;
  ctx.save();
  roundRectPath(ctx, cardX + innerPad, cardY + innerPad, cardW - innerPad * 2, cardH - innerPad * 2, 22);
  ctx.clip();
  ctx.fillStyle = '#0B2B63';
  ctx.fillRect(cardX + innerPad, cardY + innerPad, cardW - innerPad * 2, cardH - innerPad * 2);
  if (params.photo) {
    drawScaledImage(
      ctx,
      params.photo,
      cardX + innerPad,
      cardY + innerPad,
      cardW - innerPad * 2,
      cardH - innerPad * 2,
      params.zoom,
      params.offsetX,
      params.offsetY,
    );
  } else {
    drawPhotoPlaceholder(ctx, W / 2, cardY + cardH / 2, 'rgba(255,255,255,0.75)');
  }
  ctx.restore();

  // Solid gold ribbon badge bottom-center of portrait card
  const shortBadge = extractShortDateBadge(params.eventDate);
  const tagText = `${shortBadge.top} ${shortBadge.bottom} · ISI 2026`.toUpperCase();
  drawOutlinedPill(ctx, W / 2, cardY + cardH - 28, tagText, 20, '#F2B138', '#041F4E', '#041F4E');

  // 5. Name & Class on Deep Navy Lower Half
  const fullName = formatDisplayName(params.firstName, params.lastName);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 50px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, fullName, W - 120), W / 2, 954);

  const clsLine = params.classLabel ? `${params.classLabel} · ISI Keur Massar` : 'Étudiant · ISI Keur Massar';
  ctx.fillStyle = '#F2B138';
  ctx.font = '700 25px "Montserrat", sans-serif';
  ctx.fillText(truncate(ctx, clsLine, W - 140), W / 2, 1000);

  const hostDisplay = cleanShareHost(params.shareUrl);
  drawOutlinedPill(ctx, W / 2, 1044, `Crée ton affiche : ${hostDisplay}`, 20, '#072963', 'rgba(242,177,56,0.75)', '#FFFFFF');

  // 6. Clean White Institutional Footer
  drawFooterStrip(ctx, logoImg, qrImg, '#FFFFFF', '#041F4E', '#475569', false);
}

/* ---------- Shared Clean Drawing Primitives ---------- */

function drawLogoBadge(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement | null,
  x: number,
  y: number,
  size: number,
  bg: string,
) {
  ctx.fillStyle = bg;
  roundRectPath(ctx, x, y, size, size, 18);
  ctx.fill();
  if (logoImg) {
    drawContainedLogo(ctx, logoImg, x + 8, y + 8, size - 16, size - 16);
  } else {
    ctx.fillStyle = '#041F4E';
    ctx.font = '900 32px "Montserrat", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ISI', x + size / 2, y + size / 2 + 2);
    ctx.textBaseline = 'alphabetic';
  }
}

function drawTwoToneHeadline(
  ctx: CanvasRenderingContext2D,
  y: number,
  leftColor: string,
  rightColor: string,
) {
  const leftWord = "J'Y ";
  const rightWord = 'SERAI !';
  ctx.font = '900 120px "Montserrat", sans-serif';
  const leftW = ctx.measureText(leftWord).width;
  const rightW = ctx.measureText(rightWord).width;
  const startX = (W - (leftW + rightW)) / 2;

  ctx.textAlign = 'left';
  ctx.fillStyle = leftColor;
  ctx.fillText(leftWord, startX, y);
  ctx.fillStyle = rightColor;
  ctx.fillText(rightWord, startX + leftW, y);
}

function drawCircularPhoto(
  ctx: CanvasRenderingContext2D,
  params: PosterRenderParams,
  cx: number,
  cy: number,
  r: number,
  placeholderBg: string,
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = placeholderBg;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  if (params.photo) {
    drawScaledImage(ctx, params.photo, cx - r, cy - r, r * 2, r * 2, params.zoom, params.offsetX, params.offsetY);
  } else {
    drawPhotoPlaceholder(ctx, cx, cy, 'rgba(255,255,255,0.75)');
  }
  ctx.restore();
}

function drawPhotoPlaceholder(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string) {
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.font = '800 26px "Montserrat", sans-serif';
  ctx.fillText('VOTRE PHOTO', cx, cy - 6);
  ctx.font = '600 18px "Montserrat", sans-serif';
  ctx.fillText('Portrait étudiant', cx, cy + 28);
}

function drawDateStamp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  badge: { top: string; bottom: string },
  bg: string,
  fg: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.16);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.font = '900 26px "Montserrat", sans-serif';
  ctx.fillText(badge.top, 0, -4);
  ctx.font = '800 23px "Montserrat", sans-serif';
  ctx.fillText(badge.bottom, 0, 26);
  ctx.restore();
}

function drawFooterStrip(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement | null,
  qrImg: HTMLImageElement | null,
  bg: string,
  ink: string,
  muted: string,
  logoNeedsWhiteBox: boolean,
) {
  const footerH = 148;
  const footerY = H - footerH;
  ctx.fillStyle = bg;
  ctx.fillRect(0, footerY, W, footerH);

  let textStartX = 64;
  if (logoImg) {
    const logoBox = 90;
    const lx = 64;
    const ly = footerY + (footerH - logoBox) / 2;
    if (logoNeedsWhiteBox) {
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
  ctx.fillStyle = muted;
  ctx.font = '700 16px "Montserrat", sans-serif';
  ctx.fillText('INSTITUT SUPÉRIEUR D’INFORMATIQUE', textStartX, footerY + 52);

  ctx.fillStyle = ink;
  ctx.font = '800 26px "Montserrat", sans-serif';
  ctx.fillText('ISI KEUR MASSAR · PROMO 2026', textStartX, footerY + 90);

  ctx.fillStyle = muted;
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
  const pillW = Math.min(textW + 60, W - 110);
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
