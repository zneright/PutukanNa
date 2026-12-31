import type { GreetingConfig } from '../core/state';
import { VERSIONS } from '../data/versions';
import { clamp01, easeOutBack, easeOutCubic } from './prng';
import type { ShowTimeline } from './timeline';

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

function drawTorototIllustration(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  t: number,
  blowing: boolean
) {
  ctx.save();
  ctx.translate(x, y);
  const wobble = blowing ? Math.sin(t * 36) * 0.11 : Math.sin(t * 4) * 0.04;
  ctx.rotate(-0.22 + wobble);

  const grad = ctx.createLinearGradient(-scale, 0, scale, 0);
  grad.addColorStop(0, '#f43f5e');
  grad.addColorStop(0.35, '#facc15');
  grad.addColorStop(0.7, '#38bdf8');
  grad.addColorStop(1, '#a855f7');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-scale * 0.9, -scale * 0.1);
  ctx.lineTo(scale * 0.85, -scale * 0.44);
  ctx.lineTo(scale * 0.85, scale * 0.44);
  ctx.lineTo(-scale * 0.9, scale * 0.1);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#fffbeb';
  ctx.lineWidth = Math.max(1.5, scale * 0.06);
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.roundRect(-scale * 1.15, -scale * 0.14, scale * 0.3, scale * 0.28, 4);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = Math.max(1.5, scale * 0.08);
  for (const sx of [-0.35, 0.1, 0.5]) {
    ctx.beginPath();
    ctx.moveTo(scale * sx, -scale * (0.18 + (sx + 0.4) * 0.24));
    ctx.lineTo(scale * (sx - 0.14), scale * (0.18 + (sx + 0.4) * 0.24));
    ctx.stroke();
  }

  if (blowing) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 28);
    ctx.strokeStyle = `rgba(254, 240, 138, ${0.65 + pulse * 0.35})`;
    ctx.lineWidth = Math.max(2, scale * 0.08);
    ctx.lineCap = 'round';
    for (const ang of [-0.45, 0, 0.45]) {
      const r1 = scale * 1.02;
      const r2 = scale * (1.38 + pulse * 0.28);
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
      ctx.lineTo(Math.cos(ang) * r2, Math.sin(ang) * r2);
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function renderShowCards(
  ctx: CanvasRenderingContext2D,
  config: GreetingConfig,
  timeline: ShowTimeline,
  t: number,
  width: number,
  height: number
) {
  const versionDef = VERSIONS[config.version];
  const minDim = Math.min(width, height);
  const safeCenterY = height * 0.39;
  const maxCardW = Math.min(width * 0.88, 540);

  // ==========================================
  // ACT 1: FAST CLEAN COUNTDOWN (5..1 -> 2027!) — NO BANNERS!
  // ==========================================
  if (t >= timeline.acts.countdown.start && t < timeline.acts.countdown.end) {
    for (const beat of timeline.countdownBeats) {
      const dt = t - beat.time;
      if (dt >= 0 && dt < 0.62) {
        const pop = easeOutBack(Math.min(1, dt / 0.18));
        const fade = dt > 0.46 ? 1 - (dt - 0.46) / 0.16 : 1;

        ctx.save();
        ctx.translate(width * 0.5, safeCenterY);
        ctx.scale(0.62 + pop * 0.5, 0.62 + pop * 0.5);
        ctx.globalAlpha = clamp01(fade);

        const ringR = minDim * (0.15 + dt * 0.32);
        ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - dt / 0.62) * 0.88})`;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Twin inner neon shockwave ring
        ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - dt / 0.62) * 0.62})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, ringR * 0.72, 0, Math.PI * 2);
        ctx.stroke();

        const numSize = Math.round(minDim * 0.37);
        ctx.font = `800 ${numSize}px "Bricolage Grotesque", "Fredoka", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 44;
        const numGrad = ctx.createLinearGradient(0, -numSize * 0.45, 0, numSize * 0.45);
        numGrad.addColorStop(0, '#fffbeb');
        numGrad.addColorStop(0.55, '#fde047');
        numGrad.addColorStop(1, '#fb923c');
        ctx.fillStyle = numGrad;
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = Math.max(4, numSize * 0.06);
        ctx.strokeText(String(beat.number), 0, 0);
        ctx.fillText(String(beat.number), 0, 0);
        ctx.restore();

        if (beat.number === 3 || beat.number === 1) {
          drawTorototIllustration(
            ctx,
            width * 0.5 + minDim * 0.25,
            safeCenterY - minDim * 0.14,
            minDim * 0.09,
            t,
            beat.number === 1
          );
        }
      }
    }

    // Midnight burst ("PUTUKAN NA! 2027!")
    if (t >= timeline.midnightTime) {
      const dt = t - timeline.midnightTime;
      const enter = easeOutBack(Math.min(1, dt / 0.28));
      const exit =
        t > timeline.acts.countdown.end - 0.32
          ? clamp01((timeline.acts.countdown.end - t) / 0.32)
          : 1;

      ctx.save();
      ctx.translate(width * 0.5, safeCenterY);
      ctx.scale(0.76 + enter * 0.24, 0.76 + enter * 0.24);
      ctx.globalAlpha = exit;

      drawTorototIllustration(ctx, -minDim * 0.28, -minDim * 0.14, minDim * 0.095, t, true);
      ctx.save();
      ctx.scale(-1, 1);
      drawTorototIllustration(ctx, -minDim * 0.28, -minDim * 0.14, minDim * 0.095, t, true);
      ctx.restore();

      const h1 = Math.round(minDim * 0.13);
      ctx.font = `800 ${h1}px "Bricolage Grotesque", "Fredoka", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 34;
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = Math.max(4, h1 * 0.09);
      ctx.strokeText('PUTUKAN NA!', 0, -minDim * 0.035);
      ctx.fillText('PUTUKAN NA!', 0, -minDim * 0.035);

      const h2 = Math.round(minDim * 0.068);
      ctx.font = `800 ${h2}px "Plus Jakarta Sans", sans-serif`;
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#ffffff';
      ctx.fillText('HAPPY NEW YEAR 2027! 🎆', 0, minDim * 0.095);

      ctx.restore();
    }
  }

  // ACT 2: Sky-name fireworks run completely unobstructed — ZERO version banners!

  // ==========================================
  // ACT 3: JOLLY WRAPPED HIRIT STORY CARD (ZERO EDITION PILLS!)
  // ==========================================
  if (t >= timeline.acts.hirit.start && t < timeline.acts.hirit.end) {
    const dt = t - timeline.acts.hirit.start;
    const enter = easeOutBack(Math.min(1, dt / 0.34));
    const exit = clamp01((timeline.acts.hirit.end - t) / 0.28);
    const alpha = clamp01(Math.min(dt / 0.18, exit));

    ctx.save();
    ctx.translate(width * 0.5, safeCenterY);
    const sc = 0.86 + enter * 0.14;
    ctx.scale(sc, sc);
    ctx.rotate(-0.018);
    ctx.globalAlpha = alpha;

    const cardW = maxCardW;
    const padX = Math.max(24, cardW * 0.085);
    const quoteFontSize = Math.max(
      20,
      Math.min(34, Math.round(minDim * (config.hirit.length > 95 ? 0.049 : 0.058)))
    );
    ctx.font = `700 ${quoteFontSize}px "Fredoka", "Plus Jakarta Sans", sans-serif`;
    const wrapped = wrapLines(ctx, `“${config.hirit}”`, cardW - padX * 2);
    const lineH = quoteFontSize * 1.32;
    const cardH = Math.max(154, wrapped.length * lineH + 72);

    // Chunky Spotify-Wrapped hard graphic drop shadow in Acid Lime!
    ctx.fillStyle = '#c8f947';
    ctx.beginPath();
    ctx.roundRect(-cardW / 2 + 8, -cardH / 2 + 8, cardW, cardH, 28);
    ctx.fill();

    // Warm sunlit Fiesta Cream card body!
    ctx.fillStyle = '#fff7ea';
    ctx.beginPath();
    ctx.roundRect(-cardW / 2, -cardH / 2, cardW, cardH, 28);
    ctx.fill();

    // Playful geometric corner circle accents (clipped cleanly inside card)
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-cardW / 2, -cardH / 2, cardW, cardH, 28);
    ctx.clip();
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.arc(-cardW / 2 + 12, -cardH / 2 + 12, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = versionDef.accentColor;
    ctx.beginPath();
    ctx.arc(cardW / 2 - 8, cardH / 2 - 8, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#161326';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(-cardW / 2, -cardH / 2, cardW, cardH, 28);
    ctx.stroke();

    ctx.font = `700 ${quoteFontSize}px "Fredoka", "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = '#161326';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const startY = -((wrapped.length - 1) * lineH) / 2;
    wrapped.forEach((line, idx) => {
      ctx.fillText(line, 0, startY + idx * lineH);
    });

    ctx.restore();
  }

  // ACT 4: Unobstructed Manila Bay PyroMusical Concert Showcase — zero cards blocking the sky!

  // ==========================================
  // ACT 5: PERSONAL MESSAGE LANTERN CARD
  // ==========================================
  if (t >= timeline.acts.message.start && t < timeline.acts.message.end) {
    const dt = t - timeline.acts.message.start;
    const enter = easeOutCubic(dt / 0.36);
    const exit = clamp01((timeline.acts.message.end - t) / 0.32);
    const alpha = Math.min(enter, exit);
    const riseY = (1 - enter) * 24;

    ctx.save();
    ctx.translate(width * 0.5, safeCenterY + riseY);
    ctx.globalAlpha = alpha;

    const cardW = maxCardW;
    const padX = Math.max(22, cardW * 0.08);
    const maxBodyH = height * 0.34;

    let bodySize = Math.max(15, Math.min(24, Math.round(minDim * 0.044)));
    let msgLines: string[] = [];
    while (bodySize >= 13) {
      ctx.font = `600 ${bodySize}px "Plus Jakarta Sans", sans-serif`;
      msgLines = wrapLines(ctx, config.message, cardW - padX * 2);
      if (msgLines.length * (bodySize * 1.42) <= maxBodyH) break;
      bodySize -= 1;
    }

    const lineH = bodySize * 1.42;
    const bodyBlockH = msgLines.length * lineH;
    const headerH = 52;
    const footerH = config.from ? 44 : 22;
    const cardH = Math.max(200, headerH + bodyBlockH + footerH + 30);

    // Chunky YouTube-Recap × Spotify-Wrapped Sunburst Note Card!
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.roundRect(-cardW / 2 + 8, -cardH / 2 + 8, cardW, cardH, 28);
    ctx.fill();

    ctx.fillStyle = '#fff7ea';
    ctx.beginPath();
    ctx.roundRect(-cardW / 2, -cardH / 2, cardW, cardH, 28);
    ctx.fill();

    ctx.strokeStyle = '#161326';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    const headerSize = Math.max(15, Math.min(22, Math.round(minDim * 0.038)));
    ctx.font = `800 ${headerSize}px "Bricolage Grotesque", "Fredoka", sans-serif`;
    ctx.fillStyle = '#ff543e';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`✨ ${config.to}`, 0, -cardH / 2 + 32, cardW - padX * 2);

    ctx.strokeStyle = 'rgba(22, 19, 38, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-cardW * 0.34, -cardH / 2 + 52);
    ctx.lineTo(cardW * 0.34, -cardH / 2 + 52);
    ctx.stroke();

    ctx.font = `600 ${bodySize}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = '#161326';
    const bodyStartY = -cardH / 2 + headerH + 24;
    msgLines.forEach((line, idx) => {
      ctx.fillText(line, 0, bodyStartY + idx * lineH);
    });

    if (config.from) {
      const sigSize = Math.max(14, Math.min(20, Math.round(minDim * 0.034)));
      ctx.font = `800 ${sigSize}px "Fredoka", "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = '#2d4bff';
      ctx.fillText(`— ${config.from}`, 0, cardH / 2 - 26, cardW - padX * 2);
    }

    ctx.restore();
  }

  // ==========================================
  // ACT 6: GRAND FINALE BANNER
  // ==========================================
  if (t >= timeline.acts.finale.start) {
    const dt = t - timeline.acts.finale.start;
    const enter = easeOutBack(Math.min(1, dt / 0.4));
    const postShowShift =
      t > timeline.totalDuration
        ? easeOutCubic((t - timeline.totalDuration) / 0.55) * (height * 0.11)
        : 0;

    ctx.save();
    ctx.translate(width * 0.5, safeCenterY - height * 0.04 - postShowShift);
    const beatPulse = 1 + 0.018 * Math.sin(t * (timeline.bpm / 60) * Math.PI * 2);
    const sc = (0.78 + enter * 0.22) * beatPulse;
    ctx.scale(sc, sc);

    // Subtle rotating golden concert rays behind 2027!
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rayCount = 12;
    const rayR = minDim * 0.42;
    for (let i = 0; i < rayCount; i++) {
      const a = t * 0.22 + (i / rayCount) * Math.PI * 2;
      const g = ctx.createLinearGradient(0, 0, Math.cos(a) * rayR, Math.sin(a) * rayR);
      g.addColorStop(0, 'rgba(254, 240, 138, 0.22)');
      g.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = Math.max(2, minDim * 0.012);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * rayR, Math.sin(a) * rayR);
      ctx.stroke();
    }
    ctx.restore();

    const subSize = Math.max(14, Math.min(24, Math.round(minDim * 0.042)));
    ctx.font = `800 ${subSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef08a';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 20;
    ctx.fillText('MANIGONG BAGONG TAON', 0, -minDim * 0.115);

    const yearSize = Math.max(56, Math.min(130, Math.round(minDim * 0.23)));
    ctx.font = `800 ${yearSize}px "Bricolage Grotesque", "Fredoka", sans-serif`;
    const yearGrad = ctx.createLinearGradient(0, -yearSize * 0.5, 0, yearSize * 0.5);
    yearGrad.addColorStop(0, '#fffbeb');
    yearGrad.addColorStop(0.5, '#facc15');
    yearGrad.addColorStop(1, '#fb7185');
    ctx.fillStyle = yearGrad;
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = Math.max(4, yearSize * 0.06);
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 36;
    ctx.strokeText('2027!', 0, minDim * 0.03);
    ctx.fillText('2027!', 0, minDim * 0.03);

    const shoutSize = Math.max(15, Math.min(24, Math.round(minDim * 0.04)));
    ctx.font = `700 ${shoutSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ffffff';
    const shoutText = config.from
      ? `Cheers, ${config.to}! — ${config.from} 🎆`
      : `Cheers, ${config.to}! 🎆`;
    ctx.fillText(shoutText, 0, minDim * 0.165, width * 0.88);

    ctx.restore();
  }
}
