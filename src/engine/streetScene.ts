import { clamp01, mulberry32 } from './prng';
import type { ShowTimeline } from './timeline';

export interface StreetRenderOptions {
  width: number;
  height: number;
  t: number;
  timeline: ShowTimeline;
  skyFlash: number; // 0..1 brightness from nearby fireworks
  tintRgb?: [number, number, number];
}

/**
 * Sweeping Manila Bay / MOA PyroMusical Concert Searchlights synced to song BPM!
 */
export function renderConcertSpotlights(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  bpm: number,
  tintRgb: [number, number, number],
  boost: number
) {
  const groundY = height * 0.92;
  const beatRate = (bpm / 60) * 0.5;
  const beatPulse = 0.72 + 0.28 * Math.abs(Math.sin(t * beatRate * Math.PI));
  const [r, g, b] = tintRgb;

  const beams = [
    { x: 0.14, baseAng: 0.24, amp: 0.26, phase: 0.0, col: [250, 204, 21] as [number, number, number] },
    { x: 0.38, baseAng: -0.1, amp: 0.24, phase: 1.4, col: [56, 189, 248] as [number, number, number] },
    { x: 0.62, baseAng: 0.1, amp: 0.24, phase: 2.7, col: [244, 114, 182] as [number, number, number] },
    { x: 0.86, baseAng: -0.24, amp: 0.26, phase: 4.1, col: [r, g, b] as [number, number, number] },
  ];

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const beamLen = Math.hypot(width * 0.5, height) * 0.92;
  const spread = Math.max(26, width * 0.068);

  for (const beam of beams) {
    const ox = width * beam.x;
    const ang = -Math.PI / 2 + beam.baseAng + Math.sin(t * beatRate * 1.1 + beam.phase) * beam.amp;
    const ex = ox + Math.cos(ang) * beamLen;
    const ey = groundY + Math.sin(ang) * beamLen;
    const px = -Math.sin(ang) * spread;
    const py = Math.cos(ang) * spread;

    const alpha = (0.08 + boost * 0.09) * beatPulse;
    const grad = ctx.createLinearGradient(ox, groundY, ex, ey);
    grad.addColorStop(
      0,
      `rgba(${beam.col[0]}, ${beam.col[1]}, ${beam.col[2]}, ${(alpha * 1.45).toFixed(3)})`
    );
    grad.addColorStop(
      0.55,
      `rgba(${beam.col[0]}, ${beam.col[1]}, ${beam.col[2]}, ${(alpha * 0.55).toFixed(3)})`
    );
    grad.addColorStop(1, `rgba(${beam.col[0]}, ${beam.col[1]}, ${beam.col[2]}, 0)`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(ox - 5, groundY);
    ctx.lineTo(ex - px, ey - py);
    ctx.lineTo(ex + px, ey + py);
    ctx.lineTo(ox + 5, groundY);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

interface FloatingLantern {
  x: number;
  speed: number;
  phase: number;
  scale: number;
}

const SKY_LANTERNS: FloatingLantern[] = (() => {
  const rng = mulberry32(202788);
  return Array.from({ length: 10 }, () => ({
    x: 0.06 + rng() * 0.88,
    speed: 0.012 + rng() * 0.014,
    phase: rng(),
    scale: 0.65 + rng() * 0.6,
  }));
})();

export function renderFloatingLanterns(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number
) {
  ctx.save();
  for (const l of SKY_LANTERNS) {
    const progress = (l.phase + t * l.speed) % 1;
    const y = height * (0.78 - progress * 0.76);
    const x = width * l.x + Math.sin(t * 0.7 + l.phase * 12) * 14;
    const alpha = Math.sin(progress * Math.PI) * 0.68;
    if (alpha <= 0.02) continue;

    const r = 6.5 * l.scale;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3.4);
    glow.addColorStop(0, `rgba(255, 232, 160, ${alpha})`);
    glow.addColorStop(0.45, `rgba(251, 146, 60, ${alpha * 0.45})`);
    glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 3.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(254, 215, 130, ${alpha * 0.95})`;
    ctx.beginPath();
    ctx.roundRect(x - r * 0.52, y - r * 0.72, r * 1.04, r * 1.32, r * 0.32);
    ctx.fill();
  }
  ctx.restore();
}

function drawParol(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  t: number,
  phase: number
) {
  ctx.save();
  ctx.translate(x, y);
  const sway = Math.sin(t * 1.7 + phase) * 0.09;
  ctx.rotate(sway);

  const pulse = 0.76 + 0.24 * Math.sin(t * 5.8 + phase * 2);
  const glow = ctx.createRadialGradient(0, 0, radius * 0.12, 0, 0, radius * 2.8);
  glow.addColorStop(0, `rgba(254, 240, 138, ${0.62 * pulse})`);
  glow.addColorStop(0.48, `rgba(251, 146, 60, ${0.26 * pulse})`);
  glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Flowing Capiz tails
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.9)';
  ctx.lineWidth = Math.max(1.5, radius * 0.12);
  const tailWave = Math.sin(t * 3.4 + phase) * radius * 0.22;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * radius * 0.35, radius * 0.65);
    ctx.quadraticCurveTo(
      dir * radius * 0.56 + tailWave,
      radius * 1.38,
      dir * radius * 0.25 + tailWave * 1.45,
      radius * 2.02
    );
    ctx.stroke();
  }

  // Outer bamboo hoop + sparkling rim bulbs
  ctx.strokeStyle = `rgba(254, 215, 170, ${0.9 * pulse})`;
  ctx.lineWidth = Math.max(1.5, radius * 0.11);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.1, 0, Math.PI * 2);
  ctx.stroke();

  const rimColors = ['#fef08a', '#fb7185', '#38bdf8', '#4ade80'];
  for (let b = 0; b < 8; b++) {
    const ang = (b / 8) * Math.PI * 2 + t * 0.8;
    const bx = Math.cos(ang) * radius * 1.1;
    const by = Math.sin(ang) * radius * 1.1;
    ctx.fillStyle = rimColors[(b + Math.floor(t * 4)) % rimColors.length];
    ctx.beginPath();
    ctx.arc(bx, by, Math.max(1.2, radius * 0.11), 0, Math.PI * 2);
    ctx.fill();
  }

  // 5-pointed star body
  const starGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, radius);
  starGrad.addColorStop(0, '#ffffff');
  starGrad.addColorStop(0.5, '#facc15');
  starGrad.addColorStop(1, phase % 2 < 1 ? '#ef4444' : '#38bdf8');

  ctx.fillStyle = starGrad;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? radius : radius * 0.44;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#fffbeb';
  ctx.lineWidth = Math.max(1, radius * 0.08);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.22, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawGroundFountain(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  unit: number,
  t: number,
  intensity: number
) {
  if (intensity <= 0.02) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Glowing golden base flare
  const baseGlow = ctx.createRadialGradient(x, groundY - 4, 0, x, groundY - 4, unit * 1.4);
  baseGlow.addColorStop(0, `rgba(255, 255, 240, ${0.85 * intensity})`);
  baseGlow.addColorStop(0.5, `rgba(251, 191, 36, ${0.42 * intensity})`);
  baseGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = baseGlow;
  ctx.beginPath();
  ctx.arc(x, groundY - 4, unit * 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Spraying golden fountain sparks (kwitis / luces fountain!)
  for (let i = 0; i < 22; i++) {
    const cycle = (t * 2.4 + i * 0.0454) % 1;
    const spread = ((i % 7) - 3) * 0.24;
    const vx = spread * unit * 2.4;
    const vy = -unit * (4.6 + (i % 4) * 0.85) * intensity;
    const sx = x + vx * cycle;
    const sy = groundY - 4 + vy * cycle + 0.5 * unit * 5.2 * cycle * cycle;
    const alpha = (1 - cycle) * intensity;
    ctx.strokeStyle = `rgba(254, 240, 138, ${alpha.toFixed(3)})`;
    ctx.lineWidth = Math.max(1.2, unit * 0.08 * (1 - cycle * 0.5));
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - vx * 0.06, sy - (vy + unit * 5.2 * cycle) * 0.045);
    ctx.stroke();
  }

  ctx.restore();
}

function drawHandheldSparkler(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  unit: number,
  t: number,
  seed: number
) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(x, y, 0, x, y, unit * 0.9);
  glow.addColorStop(0, 'rgba(255, 255, 250, 0.95)');
  glow.addColorStop(0.45, 'rgba(250, 204, 21, 0.55)');
  glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, unit * 0.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(254, 249, 195, 0.92)';
  ctx.lineWidth = 1.3;
  for (let i = 0; i < 7; i++) {
    const ang = t * 14 + seed + (i / 7) * Math.PI * 2;
    const len = unit * (0.32 + 0.36 * Math.abs(Math.sin(t * 26 + i * 3 + seed)));
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.restore();
}

function drawVideokeMachine(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  unit: number,
  t: number
) {
  const w = unit * 1.65;
  const h = unit * 2.65;
  const left = x - w / 2;
  const top = groundY - h;

  ctx.save();

  // Floor neon dance glow
  const floorGlow = ctx.createRadialGradient(x, groundY, 2, x, groundY, w * 1.7);
  floorGlow.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
  floorGlow.addColorStop(0.5, 'rgba(236, 72, 153, 0.2)');
  floorGlow.addColorStop(1, 'rgba(236, 72, 153, 0)');
  ctx.fillStyle = floorGlow;
  ctx.beginPath();
  ctx.ellipse(x, groundY, w * 1.6, unit * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cabinet silhouette
  ctx.fillStyle = '#0e1433';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = Math.max(1.3, unit * 0.065);
  ctx.beginPath();
  ctx.roundRect(left, top, w, h, unit * 0.16);
  ctx.fill();
  ctx.stroke();

  // Blinking neon marquee
  const marqueeH = h * 0.17;
  const blink = Math.floor(t * 4.5) % 2 === 0;
  ctx.fillStyle = blink ? '#f43f5e' : '#facc15';
  ctx.beginPath();
  ctx.roundRect(left + w * 0.08, top + h * 0.05, w * 0.84, marqueeH, unit * 0.08);
  ctx.fill();

  ctx.fillStyle = '#090c1f';
  ctx.font = `800 ${Math.max(7, Math.round(unit * 0.23))}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VIDEOKE', x, top + h * 0.05 + marqueeH / 2 + 0.5);

  // CRT screen with animated equalizer bars
  const scrX = left + w * 0.1;
  const scrY = top + h * 0.26;
  const scrW = w * 0.8;
  const scrH = h * 0.35;
  const scrGrad = ctx.createLinearGradient(scrX, scrY, scrX, scrY + scrH);
  scrGrad.addColorStop(0, '#0c4a6e');
  scrGrad.addColorStop(1, '#312e81');
  ctx.fillStyle = scrGrad;
  ctx.beginPath();
  ctx.roundRect(scrX, scrY, scrW, scrH, unit * 0.08);
  ctx.fill();

  const barCount = 6;
  const barGap = scrW * 0.06;
  const barW = (scrW - barGap * (barCount + 1)) / barCount;
  const barColors = ['#22d3ee', '#38bdf8', '#a855f7', '#f472b6', '#facc15', '#4ade80'];
  for (let i = 0; i < barCount; i++) {
    const level = 0.22 + 0.74 * Math.abs(Math.sin(t * (5.6 + i * 0.9) + i * 1.4));
    const bh = scrH * 0.78 * level;
    ctx.fillStyle = barColors[i % barColors.length];
    ctx.fillRect(
      scrX + barGap + i * (barW + barGap),
      scrY + scrH - bh - scrH * 0.09,
      barW,
      bh
    );
  }

  // Pulsing neon subwoofer
  ctx.fillStyle = '#070a1a';
  const spkY = top + h * 0.79;
  const pulseSpk = 1 + 0.1 * Math.sin(t * 15);
  ctx.beginPath();
  ctx.arc(x, spkY, unit * 0.36 * pulseSpk, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 114, 182, 0.85)';
  ctx.lineWidth = Math.max(1.2, unit * 0.055);
  ctx.stroke();

  // Floating musical notes
  const notes = ['♪', '♫', '♪'];
  ctx.font = `700 ${Math.max(12, Math.round(unit * 0.6))}px sans-serif`;
  notes.forEach((glyph, idx) => {
    const cycle = (t * 0.6 + idx * 0.33) % 1;
    const ny = top - cycle * unit * 2.3;
    const nx = x + Math.sin(cycle * Math.PI * 2 + idx * 2) * unit * 0.68;
    const alpha = Math.sin(cycle * Math.PI) * 0.95;
    ctx.fillStyle =
      idx === 0
        ? `rgba(56, 189, 248, ${alpha})`
        : idx === 1
          ? `rgba(250, 204, 21, ${alpha})`
          : `rgba(244, 114, 182, ${alpha})`;
    ctx.fillText(glyph, nx, ny);
  });

  ctx.restore();
}

function drawJumpingPerson(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  scale: number,
  jumpHeight: number,
  armsUp: number,
  highlight: number,
  hasSparkler: boolean,
  t: number,
  seed: number
) {
  const y = groundY - jumpHeight;
  const headR = scale * 0.24;
  const bodyH = scale * 0.64;
  const legH = scale * 0.55;

  ctx.save();
  ctx.translate(x, y);

  const bodyColor =
    highlight > 0.08
      ? `rgb(${Math.round(14 + highlight * 42)}, ${Math.round(16 + highlight * 36)}, ${Math.round(42 + highlight * 55)})`
      : '#0b0f26';

  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = bodyColor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Head
  ctx.beginPath();
  ctx.arc(0, -(legH + bodyH + headR * 0.9), headR, 0, Math.PI * 2);
  ctx.fill();

  // Torso
  ctx.lineWidth = scale * 0.32;
  ctx.beginPath();
  ctx.moveTo(0, -(legH + bodyH * 0.85));
  ctx.lineTo(0, -legH * 0.95);
  ctx.stroke();

  // Arms raised
  ctx.lineWidth = scale * 0.15;
  const shoulderY = -(legH + bodyH * 0.78);
  const armReachY = shoulderY - armsUp * scale * 0.58 + (1 - armsUp) * scale * 0.26;
  const armSpan = scale * (0.44 + armsUp * 0.16);
  ctx.beginPath();
  ctx.moveTo(-armSpan, armReachY);
  ctx.lineTo(0, shoulderY);
  ctx.lineTo(armSpan, armReachY);
  ctx.stroke();

  // Legs
  const legSpread = scale * (0.18 + clamp01(jumpHeight / (scale * 0.6)) * 0.24);
  const footLift = clamp01(jumpHeight / (scale * 0.7)) * scale * 0.15;
  ctx.lineWidth = scale * 0.18;
  ctx.beginPath();
  ctx.moveTo(-legSpread, -footLift);
  ctx.lineTo(-scale * 0.08, -legH * 0.95);
  ctx.lineTo(scale * 0.08, -legH * 0.95);
  ctx.lineTo(legSpread, -footLift);
  ctx.stroke();

  ctx.restore();

  // Handheld crackling lusis sparkler!
  if (hasSparkler) {
    drawHandheldSparkler(
      ctx,
      x + armSpan * 1.15,
      y + armReachY - scale * 0.12,
      scale * 0.78,
      t,
      seed
    );
  }
}

export function renderPinoyStreet(
  ctx: CanvasRenderingContext2D,
  opts: StreetRenderOptions
) {
  const { width, height, t, timeline, skyFlash } = opts;
  const groundY = height * 0.935;
  const unit = Math.min(width, height) * 0.055;

  ctx.save();

  // Warm fiesta horizon mist
  const horizonGlow = ctx.createLinearGradient(0, height * 0.7, 0, height);
  horizonGlow.addColorStop(0, 'rgba(251, 146, 60, 0)');
  horizonGlow.addColorStop(0.62, `rgba(251, 146, 60, ${0.11 + skyFlash * 0.16})`);
  horizonGlow.addColorStop(1, 'rgba(6, 9, 24, 0.96)');
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, height * 0.7, width, height * 0.3);

  // Utility poles & overhead Pinoy electric wires
  const poleLeftX = width * 0.07;
  const poleRightX = width * 0.93;
  const poleTopY = groundY - unit * 4.25;

  ctx.strokeStyle = 'rgba(18, 24, 52, 0.94)';
  ctx.lineWidth = Math.max(2.5, unit * 0.14);
  for (const px of [poleLeftX, poleRightX]) {
    ctx.beginPath();
    ctx.moveTo(px, groundY);
    ctx.lineTo(px, poleTopY);
    ctx.stroke();
    ctx.lineWidth = Math.max(2, unit * 0.1);
    ctx.beginPath();
    ctx.moveTo(px - unit * 0.55, poleTopY + unit * 0.35);
    ctx.lineTo(px + unit * 0.55, poleTopY + unit * 0.35);
    ctx.stroke();
  }

  // Draped cables + twinkling fiesta fairy bulbs!
  ctx.strokeStyle = 'rgba(15, 21, 46, 0.8)';
  ctx.lineWidth = Math.max(1.2, unit * 0.05);
  const wireStartY = poleTopY + unit * 0.35;
  const wireSag = unit * 0.98;
  for (let wIdx = 0; wIdx < 2; wIdx++) {
    const sy = wireStartY + unit * (wIdx * 0.32);
    const sag = wireSag + unit * (wIdx * 0.44);
    ctx.beginPath();
    ctx.moveTo(0, sy - unit * 0.12);
    ctx.quadraticCurveTo(width * 0.5, sy + sag, width, sy - unit * 0.12);
    ctx.stroke();
  }

  // Silhouetted Pinoy houses + sari-sari store
  const houseColor = '#090d22';
  const roofAccent = `rgba(253, 224, 71, ${0.18 + skyFlash * 0.34})`;

  const houses = [
    { x: -0.02, w: 0.24, h: 2.35, gable: true, sariSari: false },
    { x: 0.19, w: 0.22, h: 1.9, gable: false, sariSari: true },
    { x: 0.39, w: 0.21, h: 2.55, gable: true, sariSari: false },
    { x: 0.58, w: 0.21, h: 2.0, gable: false, sariSari: false },
    { x: 0.77, w: 0.26, h: 2.45, gable: true, sariSari: false },
  ];

  const bulbColors = ['#fde047', '#fb7185', '#38bdf8', '#4ade80', '#f97316'];

  houses.forEach((b, idx) => {
    const bx = b.x * width;
    const bw = b.w * width;
    const bh = b.h * unit;
    const by = groundY - bh;

    ctx.fillStyle = houseColor;
    ctx.fillRect(bx, by, bw, bh);

    ctx.beginPath();
    if (b.gable) {
      ctx.moveTo(bx - unit * 0.18, by + 2);
      ctx.lineTo(bx + bw * 0.5, by - unit * 0.86);
      ctx.lineTo(bx + bw + unit * 0.18, by + 2);
    } else {
      ctx.moveTo(bx - unit * 0.12, by + 2);
      ctx.lineTo(bx + bw * 0.1, by - unit * 0.32);
      ctx.lineTo(bx + bw + unit * 0.12, by + 2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = roofAccent;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Twinkling Pinoy Christmas/New Year fairy lights along house eaves!
    const bulbs = 5;
    for (let bi = 0; bi < bulbs; bi++) {
      const fx = bx + bw * ((bi + 0.5) / bulbs);
      const fy = by + 3;
      const blink = 0.45 + 0.55 * Math.sin(t * 5 + idx * 2 + bi * 1.4);
      ctx.fillStyle = bulbColors[(bi + idx) % bulbColors.length];
      ctx.globalAlpha = blink;
      ctx.beginPath();
      ctx.arc(fx, fy, Math.max(1.4, unit * 0.085), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Warm glowing house windows
    const winW = Math.min(unit * 0.42, bw * 0.18);
    const winH = unit * 0.48;
    for (let c = 0; c < 2; c++) {
      const wx = bx + bw * (0.24 + c * 0.42);
      const wy = by + unit * 0.42;
      const flicker = 0.8 + 0.12 * Math.sin(t * 2 + idx * 3 + c);
      ctx.fillStyle = `rgba(253, 224, 71, ${flicker * 0.78})`;
      ctx.fillRect(wx, wy, winW, winH);
      ctx.strokeStyle = houseColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(wx + winW / 2, wy);
      ctx.lineTo(wx + winW / 2, wy + winH);
      ctx.moveTo(wx, wy + winH / 2);
      ctx.lineTo(wx + winW, wy + winH / 2);
      ctx.stroke();
    }

    if (b.sariSari) {
      const awY = by + unit * 0.95;
      const awH = unit * 0.36;
      const stripes = 6;
      const sw = (bw * 0.86) / stripes;
      for (let s = 0; s < stripes; s++) {
        ctx.fillStyle = s % 2 === 0 ? '#dc2626' : '#fef3c7';
        ctx.fillRect(bx + bw * 0.07 + s * sw, awY, sw, awH);
      }
      const bulbX = bx + bw * 0.5;
      const bulbY = awY + awH + unit * 0.18;
      const bGlow = ctx.createRadialGradient(bulbX, bulbY, 1, bulbX, bulbY, unit * 0.95);
      bGlow.addColorStop(0, 'rgba(254, 240, 138, 0.8)');
      bGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = bGlow;
      ctx.beginPath();
      ctx.arc(bulbX, bulbY, unit * 0.95, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Glowing swaying Capiz Parols
  const parolSlots = width < 520 ? [0.16, 0.5, 0.84] : [0.14, 0.38, 0.62, 0.86];
  parolSlots.forEach((u, idx) => {
    const px = width * u;
    const py =
      (1 - u) * (1 - u) * (wireStartY - unit * 0.12) +
      2 * (1 - u) * u * (wireStartY + wireSag) +
      u * u * (wireStartY - unit * 0.12) +
      unit * 0.45;
    drawParol(ctx, px, py, unit * (width < 520 ? 0.56 : 0.5), t, idx * 1.7);
  });

  // Sidewalk fountain fireworks during Midnight burst, PyroMusical Drop & Grand Finale!
  const midnightFountain =
    t >= timeline.midnightTime - 0.1 && t <= timeline.acts.countdown.end + 1.8
      ? clamp01((t - timeline.midnightTime + 0.1) * 3) *
        clamp01((timeline.acts.countdown.end + 1.8 - t) * 1.2)
      : 0;
  const pyroDropFountain =
    timeline.acts.pyroDrop.end > timeline.acts.pyroDrop.start &&
    t >= timeline.acts.pyroDrop.start &&
    t <= timeline.acts.pyroDrop.end
      ? clamp01((t - timeline.acts.pyroDrop.start) * 2.5) *
        clamp01((timeline.acts.pyroDrop.end - t) * 2.0) *
        0.92
      : 0;
  const finaleFountain =
    t >= timeline.acts.finale.start - 0.1
      ? clamp01((t - timeline.acts.finale.start + 0.1) * 2.5)
      : 0;
  const fountainPower = Math.max(midnightFountain, pyroDropFountain, finaleFountain);
  if (fountainPower > 0.02) {
    drawGroundFountain(ctx, width * 0.09, groundY, unit, t, fountainPower);
    drawGroundFountain(ctx, width * 0.72, groundY, unit, t + 0.37, fountainPower);
  }

  // Street Videoke machine
  drawVideokeMachine(ctx, width * 0.85, groundY, unit, t);

  // Foreground road / Manila Bay water shimmer reflecting active firework bursts!
  const [tr, tg, tb] = opts.tintRgb ?? [254, 224, 128];
  const roadGrad = ctx.createLinearGradient(0, groundY, 0, height);
  roadGrad.addColorStop(0, '#070b1e');
  roadGrad.addColorStop(1, '#030510');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, groundY, width, height - groundY);

  // Colored horizontal firework reflection ripples on wet street / bay edge
  const reflAlpha = 0.14 + skyFlash * 0.34;
  const reflGrad = ctx.createLinearGradient(width * 0.1, groundY, width * 0.9, groundY);
  reflGrad.addColorStop(0, `rgba(${tr}, ${tg}, ${tb}, 0)`);
  reflGrad.addColorStop(0.5, `rgba(${tr}, ${tg}, ${tb}, ${reflAlpha.toFixed(3)})`);
  reflGrad.addColorStop(1, `rgba(${tr}, ${tg}, ${tb}, 0)`);
  ctx.fillStyle = reflGrad;
  const roadH = Math.max(8, height - groundY);
  for (let row = 0; row < 4; row++) {
    const ry = groundY + 3 + row * (roadH * 0.22);
    const waveShift = Math.sin(t * 4.2 + row * 1.7) * 16;
    ctx.fillRect(width * 0.08 + waveShift, ry, width * 0.84, Math.max(1.5, 2.6 - row * 0.4));
  }

  // Subtle BPM-reactive concert horizon beat bars along the ground edge
  const beatHz = (timeline.bpm / 60) * Math.PI;
  const barCount = width < 480 ? 18 : 30;
  const barStep = width / barCount;
  ctx.fillStyle = `rgba(${tr}, ${tg}, ${tb}, ${(0.22 + skyFlash * 0.28).toFixed(3)})`;
  for (let i = 0; i < barCount; i++) {
    const lvl = 0.25 + 0.75 * Math.abs(Math.sin(t * beatHz + i * 0.55));
    const bh = 2 + lvl * (4 + skyFlash * 6);
    ctx.fillRect(i * barStep + 2, groundY - bh, Math.max(2, barStep - 4), bh);
  }

  ctx.strokeStyle = `rgba(${tr}, ${tg}, ${tb}, ${(0.28 + skyFlash * 0.35).toFixed(3)})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(width, groundY);
  ctx.stroke();

  // Jumping Pinoy silhouettes synced to song BPM ("talon para tumangkad!") with sparklers!
  const isCountdown = t < timeline.acts.countdown.end;
  const isMidnightBurst =
    t >= timeline.midnightTime - 0.15 && t <= timeline.acts.countdown.end + 1.5;
  const isPyroDrop =
    timeline.acts.pyroDrop.end > timeline.acts.pyroDrop.start &&
    t >= timeline.acts.pyroDrop.start &&
    t <= timeline.acts.pyroDrop.end;
  const isFinale = t >= timeline.acts.finale.start - 0.3;

  const people = [
    { x: 0.16, scale: 1.02, phase: 0.0, sparkler: true },
    { x: 0.28, scale: 0.82, phase: 0.65, sparkler: false },
    { x: 0.41, scale: 1.08, phase: 1.3, sparkler: false },
    { x: 0.54, scale: 0.9, phase: 2.1, sparkler: true },
    { x: 0.66, scale: 1.0, phase: 2.8, sparkler: false },
  ];

  people.forEach((p, idx) => {
    let energy = 0.28;
    let freq = (timeline.bpm / 60) * Math.PI * 0.6;
    if (isMidnightBurst || isFinale || isPyroDrop) {
      energy = 1.0;
      freq = (timeline.bpm / 60) * Math.PI;
    } else if (isCountdown) {
      const prog = clamp01(t / timeline.midnightTime);
      energy = 0.35 + prog * 0.65;
      freq = 3.8 + prog * 2.4;
    }

    const wave = Math.abs(Math.sin(t * freq + p.phase));
    const bounce = wave ** 1.35;
    const personUnit = unit * 0.92 * p.scale;
    const jumpH = bounce * personUnit * 0.88 * energy;
    const arms = clamp01(energy * 0.68 + bounce * 0.55);

    drawJumpingPerson(
      ctx,
      width * p.x,
      groundY + 2,
      personUnit,
      jumpH,
      arms,
      skyFlash,
      p.sparkler && (isCountdown || isMidnightBurst || isPyroDrop || isFinale),
      t,
      idx * 3.1
    );
  });

  ctx.restore();
}
