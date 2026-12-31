import type { RecapCard } from '../data/recap';
import { getMemeImage } from './memeLoader';
import { clamp01, easeOutBack, easeOutQuart } from './prng';
import type { RecapSlideCue, ShowTimeline } from './timeline';

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let cur = words[0];
  for (let i = 1; i < words.length; i++) {
    const next = `${cur} ${words[i]}`;
    if (ctx.measureText(next).width <= maxWidth) {
      cur = next;
    } else {
      lines.push(cur);
      cur = words[i];
    }
  }
  lines.push(cur);
  return lines;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
  zoom: number,
  panX: number,
  panY: number
) {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = w / Math.max(1, h);
  let drawW = w;
  let drawH = h;
  if (imgRatio > boxRatio) {
    drawH = h;
    drawW = h * imgRatio;
  } else {
    drawW = w;
    drawH = w / imgRatio;
  }
  drawW *= zoom;
  drawH *= zoom;
  const dx = (w - drawW) * 0.5 + panX;
  const dy = (h - drawH) * 0.5 + panY;
  ctx.drawImage(img, dx, dy, drawW, drawH);
}

function drawMemeBackdrop(
  ctx: CanvasRenderingContext2D,
  card: RecapCard,
  w: number,
  h: number,
  clipP: number,
  dt: number,
  t: number
) {
  const img = getMemeImage(card.imagePath);

  if (img) {
    const punch = 1.24 - easeOutQuart(clamp01(dt / 0.22)) * 0.18;
    const beatBump = Math.abs(Math.sin(t * Math.PI * 2)) ** 6 * 0.032;
    const zoom = punch + clipP * 0.06 + beatBump;
    const panX = Math.sin(clipP * Math.PI) * 5;
    const panY = -clipP * 7;
    drawCoverImage(ctx, img, w, h, zoom, panX, panY);
  } else {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(0.55, '#1e1b4b');
    bg.addColorStop(1, '#090d22');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
  }

  const botVig = ctx.createLinearGradient(0, h * 0.52, 0, h);
  botVig.addColorStop(0, 'rgba(4, 6, 16, 0)');
  botVig.addColorStop(0.58, 'rgba(4, 6, 16, 0.72)');
  botVig.addColorStop(1, 'rgba(4, 6, 16, 0.96)');
  ctx.fillStyle = botVig;
  ctx.fillRect(0, h * 0.52, w, h * 0.48);
}

export function getReelFrameRect(width: number, height: number) {
  const isCompactPreview = height < 440;
  const frameH = isCompactPreview
    ? height * 0.8
    : Math.min(height * 0.66, width * 1.28, 580);
  const frameW = isCompactPreview
    ? Math.min(width * 0.86, frameH * 0.9)
    : Math.min(width * 0.9, frameH * 0.64, 370);
  const cx = width * 0.5;
  const cy = isCompactPreview ? height * 0.46 : height * 0.42;
  return {
    x: cx - frameW / 2,
    y: cy - frameH / 2,
    width: frameW,
    height: frameH,
    cx,
    cy,
    isCompactPreview,
  };
}

export function renderReelsIntro(
  ctx: CanvasRenderingContext2D,
  timeline: ShowTimeline,
  t: number,
  width: number,
  height: number
) {
  const { start, end } = timeline.acts.recapIntro;
  if (end <= start || t < start || t >= end) return;

  const dt = t - start;
  const dur = end - start;
  const enter = easeOutBack(clamp01(dt / 0.22));
  const exit = clamp01((dur - dt) / 0.14);
  const minDim = Math.min(width, height);
  const cx = width * 0.5;
  const cy = height * 0.41;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(0.8 + enter * 0.2, 0.8 + enter * 0.2);
  ctx.globalAlpha = exit;

  const boxW = Math.min(width * 0.84, 340);
  const boxH = Math.max(120, minDim * 0.28);

  ctx.fillStyle = '#00f2ea';
  ctx.beginPath();
  ctx.roundRect(-boxW / 2 - 4, -boxH / 2 - 4, boxW, boxH, 22);
  ctx.fill();

  ctx.fillStyle = '#ff0050';
  ctx.beginPath();
  ctx.roundRect(-boxW / 2 + 4, -boxH / 2 + 4, boxW, boxH, 22);
  ctx.fill();

  ctx.fillStyle = '#0a0a14';
  ctx.beginPath();
  ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 22);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.max(24, Math.round(minDim * 0.085))}px "Bricolage Grotesque", "Fredoka", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('2026 REWIND ⚡', 0, 0);

  ctx.restore();
}

export function renderReelsMontage(
  ctx: CanvasRenderingContext2D,
  slides: RecapSlideCue[],
  t: number,
  width: number,
  height: number
) {
  const active = slides.find((s) => t >= s.start && t < s.end);
  if (!active) return;

  const dt = t - active.start;
  const dur = active.end - active.start;
  const clipP = clamp01(dt / dur);

  const enter = easeOutQuart(clamp01(dt / 0.14));
  const exit = clamp01((dur - dt) / 0.1);
  const swipeY = (1 - enter) * 32 - (1 - exit) * 22;
  const scalePunch = 0.96 + enter * 0.04;

  const rect = getReelFrameRect(width, height);
  const frameW = rect.width;
  const frameH = rect.height;
  const left = -frameW / 2;
  const top = -frameH / 2;

  ctx.save();
  ctx.translate(rect.cx, rect.cy + swipeY);
  ctx.scale(scalePunch, scalePunch);
  ctx.globalAlpha = Math.min(1, enter * 1.8, exit * 2.0);

  // Subtle TikTok Cyan + Hot Pink Chromatic Rim
  const glitchOffset = dt < 0.12 ? (1 - dt / 0.12) * 6 : 2;
  ctx.fillStyle = '#00f2ea';
  ctx.beginPath();
  ctx.roundRect(left - glitchOffset, top - glitchOffset * 0.5, frameW, frameH, 24);
  ctx.fill();

  ctx.fillStyle = '#ff0050';
  ctx.beginPath();
  ctx.roundRect(left + glitchOffset, top + glitchOffset * 0.5, frameW, frameH, 24);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(left, top, frameW, frameH, 22);
  ctx.clip();
  ctx.translate(left, top);

  // 1. Visual backdrop (serves as instant underlay + offline MP4 frame!)
  drawMemeBackdrop(ctx, active.card, frameW, frameH, clipP, dt, t);

  // 2. Slim segmented top progress bars
  const barPad = 12;
  const gap = 3;
  const segW = (frameW - barPad * 2 - gap * (active.total - 1)) / active.total;
  const segY = 10;
  for (let i = 0; i < active.total; i++) {
    const sx = barPad + i * (segW + gap);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.roundRect(sx, segY, segW, 3, 2);
    ctx.fill();

    const fill = i < active.index ? 1 : i === active.index ? clipP : 0;
    if (fill > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(sx, segY, segW * fill, 3, 2);
      ctx.fill();
    }
  }

  // 3. Clean title + crisp yellow CapCut subtitle at bottom
  const titleSize = Math.max(16, Math.min(23, Math.round(frameW * 0.068)));
  const punchSize = Math.max(13, Math.min(17, Math.round(frameW * 0.048)));

  ctx.font = `700 ${punchSize}px "Fredoka", "Plus Jakarta Sans", sans-serif`;
  const punchLines = wrapLines(ctx, active.card.punchline, frameW - 34);
  const punchLineH = punchSize * 1.24;
  const punchBlockH = punchLines.length * punchLineH + 14;
  const punchTop = frameH - punchBlockH - 14;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.font = `800 ${titleSize}px "Bricolage Grotesque", "Fredoka", sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
  ctx.shadowBlur = 10;
  ctx.fillText(active.card.title, 14, punchTop - 6, frameW - 28);
  ctx.shadowBlur = 0;

  ctx.fillStyle = 'rgba(9, 10, 22, 0.86)';
  ctx.strokeStyle = active.card.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(12, punchTop, frameW - 24, punchBlockH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.font = `700 ${punchSize}px "Fredoka", "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fef08a';
  punchLines.forEach((line, idx) => {
    ctx.fillText(
      line,
      frameW / 2,
      punchTop + 7 + punchLineH * (idx + 0.5),
      frameW - 34
    );
  });

  // Crisp flash-cut right on transition
  if (dt < 0.14) {
    ctx.fillStyle = `rgba(255, 255, 255, ${(1 - dt / 0.14) * 0.68})`;
    ctx.fillRect(0, 0, frameW, frameH);
  }

  ctx.restore();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(left, top, frameW, frameH, 22);
  ctx.stroke();

  ctx.restore();
}
