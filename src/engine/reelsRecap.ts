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
    const punch = 1.2 - easeOutQuart(clamp01(dt / 0.22)) * 0.14;
    const beatBump = Math.abs(Math.sin(t * Math.PI * 2)) ** 6 * 0.028;
    const zoom = punch + clipP * 0.06 + beatBump;
    const panX = Math.sin(clipP * Math.PI) * 4;
    const panY = -clipP * 6;
    drawCoverImage(ctx, img, w, h, zoom, panX, panY);
  } else {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(0.55, '#1e1b4b');
    bg.addColorStop(1, '#090d22');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
  }

  const topVig = ctx.createLinearGradient(0, 0, 0, h * 0.24);
  topVig.addColorStop(0, 'rgba(4, 6, 16, 0.65)');
  topVig.addColorStop(1, 'rgba(4, 6, 16, 0)');
  ctx.fillStyle = topVig;
  ctx.fillRect(0, 0, w, h * 0.24);

  const botVig = ctx.createLinearGradient(0, h * 0.48, 0, h);
  botVig.addColorStop(0, 'rgba(4, 6, 16, 0)');
  botVig.addColorStop(0.58, 'rgba(4, 6, 16, 0.72)');
  botVig.addColorStop(1, 'rgba(4, 6, 16, 0.96)');
  ctx.fillStyle = botVig;
  ctx.fillRect(0, h * 0.48, w, h * 0.52);
}

export function getReelFrameRect(width: number, height: number) {
  const isCompactPreview = height < 440;
  const frameH = isCompactPreview
    ? height * 0.82
    : Math.min(height * 0.7, width * 1.48, 600);
  // True 9:16 TikTok vertical frame ratio (0.5625)
  const frameW = isCompactPreview
    ? Math.min(width * 0.86, frameH * 0.62)
    : Math.min(width * 0.9, frameH * 0.57, 345);
  const cx = width * 0.5;
  const cy = isCompactPreview ? height * 0.46 : height * 0.44;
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
  ctx.font = `800 ${Math.max(22, Math.round(minDim * 0.078))}px "Bricolage Grotesque", "Fredoka", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('2026 MEMES FYP ⚡', 0, 0);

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

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(left, top, frameW, frameH, 22);
  ctx.clip();
  ctx.translate(left, top);

  // 1. Visual backdrop (serves as instant underlay + offline MP4 frame!)
  drawMemeBackdrop(ctx, active.card, frameW, frameH, clipP, dt, t);

  // 2. Slim segmented top progress bars + TikTok "Following | For You" header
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

  ctx.font = `700 ${Math.max(11, Math.round(frameW * 0.036))}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.fillText('Following   |', frameW * 0.37, 29);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('For You', frameW * 0.6, 29);
  ctx.fillRect(frameW * 0.54, 38, frameW * 0.12, 2.5);

  // 3. Official TikTok Right-Side Action Rail (Avatar, Heart + Floating Likes, Comments, Share, Spinning Vinyl)
  const railX = frameW - 24;
  // Floating animated hearts rising off the red TikTok heart!
  for (let h = 0; h < 3; h++) {
    const hp = (dt * 1.15 + h * 0.34) % 1;
    const hx = railX + Math.sin(hp * 6 + h * 2) * 8;
    const hy = frameH * 0.5 - hp * 46;
    ctx.fillStyle = `rgba(254, 44, 85, ${((1 - hp) * 0.85).toFixed(3)})`;
    ctx.font = `700 ${Math.round(12 + (1 - hp) * 5)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('♥', hx, hy);
  }

  const railItems = [
    { icon: '♥', label: active.card.likes, color: '#ff2c55', y: frameH * 0.5 },
    { icon: '💬', label: active.card.comments, color: '#ffffff', y: frameH * 0.6 },
    { icon: '↪', label: active.card.shares, color: '#ffffff', y: frameH * 0.7 },
  ];
  ctx.textAlign = 'center';
  railItems.forEach((item) => {
    ctx.font = `700 ${Math.max(17, Math.round(frameW * 0.06))}px sans-serif`;
    ctx.fillStyle = item.color;
    ctx.fillText(item.icon, railX, item.y);
    ctx.font = `700 ${Math.max(9, Math.round(frameW * 0.028))}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(item.label, railX, item.y + 16);
  });

  // Spinning vinyl disc
  const discY = frameH - 34;
  ctx.save();
  ctx.translate(railX, discY);
  ctx.rotate(t * 2.4);
  ctx.fillStyle = '#14141c';
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = active.card.accent;
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 4. Bottom-left TikTok @handle + caption + punchline + ♫ original sound
  const contentW = frameW - 62;
  const punchSize = Math.max(11, Math.min(15, Math.round(frameW * 0.042)));
  ctx.font = `700 ${punchSize}px "Fredoka", "Plus Jakarta Sans", sans-serif`;
  const punchLines = wrapLines(ctx, active.card.punchline, contentW - 14);
  const punchLineH = punchSize * 1.24;
  const punchBlockH = punchLines.length * punchLineH + 10;
  const soundY = frameH - 16;
  const punchTop = soundY - punchBlockH - 14;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.font = `800 ${Math.max(13, Math.round(frameW * 0.044))}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${active.card.handle} ✓`, 12, punchTop - 22, contentW);

  ctx.font = `600 ${Math.max(11, Math.round(frameW * 0.036))}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(active.card.title, 12, punchTop - 6, contentW);

  ctx.fillStyle = 'rgba(10, 10, 20, 0.78)';
  ctx.beginPath();
  ctx.roundRect(12, punchTop, contentW, punchBlockH, 10);
  ctx.fill();
  ctx.fillStyle = active.card.accent;
  ctx.fillRect(12, punchTop + 3, 3.5, punchBlockH - 6);

  ctx.font = `700 ${punchSize}px "Fredoka", "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = '#fef08a';
  ctx.textBaseline = 'middle';
  punchLines.forEach((line, idx) => {
    ctx.fillText(line, 21, punchTop + 5 + punchLineH * (idx + 0.5), contentW - 14);
  });

  ctx.font = `600 ${Math.max(10, Math.round(frameW * 0.031))}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `♫ original sound - ${active.card.handle.replace(/^@/, '')}`,
    12,
    soundY,
    contentW
  );

  // Crisp flash-cut right on transition
  if (dt < 0.14) {
    ctx.fillStyle = `rgba(255, 255, 255, ${(1 - dt / 0.14) * 0.62})`;
    ctx.fillRect(0, 0, frameW, frameH);
  }

  ctx.restore();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(left, top, frameW, frameH, 22);
  ctx.stroke();

  ctx.restore();
}
