import { clamp01, mulberry32 } from './prng';
import type { ShowTimeline } from './timeline';

export const MANILA_BAY_WATER_RATIO = 0.855;

export interface StreetRenderOptions {
  width: number;
  height: number;
  t: number;
  timeline: ShowTimeline;
  skyFlash: number;
  tintRgb?: [number, number, number];
  /** Offscreen fireworks persistence canvas reflected live into Manila Bay water! */
  fireworksMirrorCanvas?: HTMLCanvasElement | null;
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
  const groundY = height * MANILA_BAY_WATER_RATIO;
  const beatRate = (bpm / 60) * 0.5;
  const beatPulse = 0.7 + 0.3 * Math.abs(Math.sin(t * beatRate * Math.PI));
  const [r, g, b] = tintRgb;

  const beams = [
    { x: 0.1, baseAng: 0.28, amp: 0.28, phase: 0.0, col: [250, 204, 21] as [number, number, number] },
    { x: 0.32, baseAng: -0.12, amp: 0.26, phase: 1.3, col: [56, 189, 248] as [number, number, number] },
    { x: 0.5, baseAng: 0.02, amp: 0.3, phase: 2.2, col: [r, g, b] as [number, number, number] },
    { x: 0.68, baseAng: 0.12, amp: 0.26, phase: 3.1, col: [244, 114, 182] as [number, number, number] },
    { x: 0.9, baseAng: -0.28, amp: 0.28, phase: 4.3, col: [168, 85, 247] as [number, number, number] },
  ];

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const beamLen = Math.hypot(width * 0.5, height) * 0.94;
  const spread = Math.max(26, width * 0.064);

  for (const beam of beams) {
    const ox = width * beam.x;
    const ang = -Math.PI / 2 + beam.baseAng + Math.sin(t * beatRate * 1.15 + beam.phase) * beam.amp;
    const ex = ox + Math.cos(ang) * beamLen;
    const ey = groundY + Math.sin(ang) * beamLen;
    const px = -Math.sin(ang) * spread;
    const py = Math.cos(ang) * spread;

    const alpha = (0.075 + boost * 0.095) * beatPulse;
    const grad = ctx.createLinearGradient(ox, groundY, ex, ey);
    grad.addColorStop(
      0,
      `rgba(${beam.col[0]}, ${beam.col[1]}, ${beam.col[2]}, ${(alpha * 1.55).toFixed(3)})`
    );
    grad.addColorStop(
      0.55,
      `rgba(${beam.col[0]}, ${beam.col[1]}, ${beam.col[2]}, ${(alpha * 0.58).toFixed(3)})`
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

/**
 * Crisp Volumetric Concert Laser Fan Arrays firing from twin Manila Bay towers on musical peaks!
 */
export function renderConcertLaserShow(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  bpm: number,
  intensity: number,
  tintRgb: [number, number, number]
) {
  if (intensity <= 0.04) return;
  const originY = height * MANILA_BAY_WATER_RATIO - 4;
  const beatHz = (bpm / 60) * Math.PI;
  const strobe = 0.65 + 0.35 * Math.abs(Math.sin(t * beatHz * 2));
  const [r, g, b] = tintRgb;

  const towers: Array<{ x: number; col: [number, number, number]; dir: number }> = [
    { x: width * 0.14, col: [34, 211, 238], dir: 1 },
    { x: width * 0.86, col: [244, 114, 182], dir: -1 },
  ];

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rayLen = Math.hypot(width, height) * 0.86;

  for (const tw of towers) {
    const sweep = Math.sin(t * beatHz * 0.5 + tw.dir) * 0.24;
    const rays = 5;
    for (let i = 0; i < rays; i++) {
      const fanU = (i / (rays - 1)) * 2 - 1;
      const ang = -Math.PI / 2 + tw.dir * 0.35 + fanU * 0.36 + sweep;
      const ex = tw.x + Math.cos(ang) * rayLen;
      const ey = originY + Math.sin(ang) * rayLen;
      const alpha = intensity * strobe * (i === 2 ? 0.34 : 0.22);
      const col = i % 2 === 0 ? tw.col : [r, g, b];

      const grad = ctx.createLinearGradient(tw.x, originY, ex, ey);
      grad.addColorStop(0, `rgba(255, 255, 255, ${(alpha * 1.4).toFixed(3)})`);
      grad.addColorStop(0.25, `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${alpha.toFixed(3)})`);
      grad.addColorStop(1, `rgba(${col[0]}, ${col[1]}, ${col[2]}, 0)`);

      ctx.strokeStyle = grad;
      ctx.lineWidth = i === 2 ? 2.4 : 1.5;
      ctx.beginPath();
      ctx.moveTo(tw.x, originY);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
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
  return Array.from({ length: 12 }, () => ({
    x: 0.06 + rng() * 0.88,
    speed: 0.011 + rng() * 0.014,
    phase: rng(),
    scale: 0.65 + rng() * 0.62,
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
    const y = height * (0.76 - progress * 0.74);
    const x = width * l.x + Math.sin(t * 0.7 + l.phase * 12) * 14;
    const alpha = Math.sin(progress * Math.PI) * 0.65;
    if (alpha <= 0.02) continue;

    const r = 6.2 * l.scale;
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

/**
 * Iconic Manila Bay "MOA Eye" Ferris Wheel rotating silently on the skyline with BPM rim LEDs!
 */
function drawMoaFerrisWheel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  radius: number,
  t: number,
  bpm: number,
  skyFlash: number
) {
  const cy = groundY - radius * 1.18;
  const spokes = 16;
  const rot = t * 0.16;
  const beatStep = Math.floor(t * (bpm / 60) * 2);
  const ledColors = ['#fde047', '#38bdf8', '#f472b6', '#4ade80', '#fb923c'];

  ctx.save();

  // Support A-frame legs
  ctx.strokeStyle = 'rgba(15, 22, 50, 0.92)';
  ctx.lineWidth = Math.max(2.2, radius * 0.055);
  ctx.beginPath();
  ctx.moveTo(cx - radius * 0.52, groundY);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx + radius * 0.52, groundY);
  ctx.stroke();

  // Soft outer wheel aura
  const wheelGlow = ctx.createRadialGradient(cx, cy, radius * 0.4, cx, cy, radius * 1.38);
  wheelGlow.addColorStop(0, `rgba(56, 189, 248, ${(0.08 + skyFlash * 0.1).toFixed(3)})`);
  wheelGlow.addColorStop(0.7, `rgba(244, 114, 182, ${(0.06 + skyFlash * 0.08).toFixed(3)})`);
  wheelGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = wheelGlow;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.38, 0, Math.PI * 2);
  ctx.fill();

  // Spokes & rotating capsules
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
  ctx.lineWidth = Math.max(1, radius * 0.022);
  for (let i = 0; i < spokes; i++) {
    const a = rot + (i / spokes) * Math.PI * 2;
    const gx = cx + Math.cos(a) * radius;
    const gy = cy + Math.sin(a) * radius;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(gx, gy);
    ctx.stroke();

    // Gondola capsule & BPM-pulsing rim LED!
    const ledCol = ledColors[(i + beatStep) % ledColors.length];
    ctx.fillStyle = ledCol;
    ctx.beginPath();
    ctx.arc(gx, gy, Math.max(1.5, radius * 0.048), 0, Math.PI * 2);
    ctx.fill();
  }

  // Dual steel rings
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
  ctx.lineWidth = Math.max(1.4, radius * 0.036);
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
  ctx.lineWidth = Math.max(1, radius * 0.024);
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.68, 0, Math.PI * 2);
  ctx.stroke();

  // Glowing hub
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(2.5, radius * 0.085), 0, Math.PI * 2);
  ctx.fill();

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

  const baseGlow = ctx.createRadialGradient(x, groundY - 4, 0, x, groundY - 4, unit * 1.45);
  baseGlow.addColorStop(0, `rgba(255, 255, 240, ${0.88 * intensity})`);
  baseGlow.addColorStop(0.5, `rgba(251, 191, 36, ${0.44 * intensity})`);
  baseGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = baseGlow;
  ctx.beginPath();
  ctx.arc(x, groundY - 4, unit * 1.45, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 24; i++) {
    const cycle = (t * 2.5 + i * 0.0416) % 1;
    const spread = ((i % 7) - 3) * 0.24;
    const vx = spread * unit * 2.5;
    const vy = -unit * (4.8 + (i % 4) * 0.9) * intensity;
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
  const w = unit * 1.58;
  const h = unit * 2.52;
  const left = x - w / 2;
  const top = groundY - h;

  ctx.save();

  const floorGlow = ctx.createRadialGradient(x, groundY, 2, x, groundY, w * 1.7);
  floorGlow.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
  floorGlow.addColorStop(0.5, 'rgba(236, 72, 153, 0.2)');
  floorGlow.addColorStop(1, 'rgba(236, 72, 153, 0)');
  ctx.fillStyle = floorGlow;
  ctx.beginPath();
  ctx.ellipse(x, groundY, w * 1.6, unit * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0e1433';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = Math.max(1.3, unit * 0.065);
  ctx.beginPath();
  ctx.roundRect(left, top, w, h, unit * 0.16);
  ctx.fill();
  ctx.stroke();

  const marqueeH = h * 0.17;
  const blink = Math.floor(t * 4.5) % 2 === 0;
  ctx.fillStyle = blink ? '#f43f5e' : '#facc15';
  ctx.beginPath();
  ctx.roundRect(left + w * 0.08, top + h * 0.05, w * 0.84, marqueeH, unit * 0.08);
  ctx.fill();

  ctx.fillStyle = '#090c1f';
  ctx.font = `800 ${Math.max(7, Math.round(unit * 0.22))}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VIDEOKE', x, top + h * 0.05 + marqueeH / 2 + 0.5);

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

  ctx.fillStyle = '#070a1a';
  const spkY = top + h * 0.79;
  const pulseSpk = 1 + 0.1 * Math.sin(t * 15);
  ctx.beginPath();
  ctx.arc(x, spkY, unit * 0.34 * pulseSpk, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 114, 182, 0.85)';
  ctx.lineWidth = Math.max(1.2, unit * 0.055);
  ctx.stroke();

  const notes = ['♪', '♫', '♪'];
  ctx.font = `700 ${Math.max(12, Math.round(unit * 0.58))}px sans-serif`;
  notes.forEach((glyph, idx) => {
    const cycle = (t * 0.6 + idx * 0.33) % 1;
    const ny = top - cycle * unit * 2.2;
    const nx = x + Math.sin(cycle * Math.PI * 2 + idx * 2) * unit * 0.65;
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

  ctx.beginPath();
  ctx.arc(0, -(legH + bodyH + headR * 0.9), headR, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = scale * 0.32;
  ctx.beginPath();
  ctx.moveTo(0, -(legH + bodyH * 0.85));
  ctx.lineTo(0, -legH * 0.95);
  ctx.stroke();

  ctx.lineWidth = scale * 0.15;
  const shoulderY = -(legH + bodyH * 0.78);
  const armReachY = shoulderY - armsUp * scale * 0.58 + (1 - armsUp) * scale * 0.26;
  const armSpan = scale * (0.44 + armsUp * 0.16);
  ctx.beginPath();
  ctx.moveTo(-armSpan, armReachY);
  ctx.lineTo(0, shoulderY);
  ctx.lineTo(armSpan, armReachY);
  ctx.stroke();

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

/**
 * Renders the iconic Manila Bay Waterfront Mirror: reflects live fireworks & sky glow
 * upside-down in shimmering rippled water waves below the Pinoy seaside promenade!
 */
function renderManilaBayWaterMirror(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  waterY: number,
  t: number,
  skyFlash: number,
  tintRgb: [number, number, number],
  mirrorCanvas?: HTMLCanvasElement | null
) {
  const waterH = Math.max(12, height - waterY);
  const [tr, tg, tb] = tintRgb;

  // Deep midnight Manila Bay water gradient
  const bayGrad = ctx.createLinearGradient(0, waterY, 0, height);
  bayGrad.addColorStop(0, '#07112b');
  bayGrad.addColorStop(0.45, '#04091b');
  bayGrad.addColorStop(1, '#02040d');
  ctx.fillStyle = bayGrad;
  ctx.fillRect(0, waterY, width, waterH);

  // REAL-TIME RIPPLED MIRROR REFLECTION of every active firework & sky-name burst!
  if (
    mirrorCanvas &&
    mirrorCanvas.width > 0 &&
    mirrorCanvas.height > 0 &&
    typeof ctx.drawImage === 'function'
  ) {
    const slices = 14;
    const srcSkyH = mirrorCanvas.height * MANILA_BAY_WATER_RATIO;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, waterY, width, waterH);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';

    for (let s = 0; s < slices; s++) {
      const u0 = s / slices;
      const u1 = (s + 1) / slices;
      const dstY = waterY + u0 * waterH;
      const dstH = Math.max(1, (u1 - u0) * waterH + 1);

      // Vertical flip: top of water reflects near-horizon sky, deeper water reflects upper sky!
      const srcY = Math.max(0, srcSkyH * (1 - u1 * 0.92));
      const srcH = Math.max(1, srcSkyH * ((u1 - u0) * 0.92));
      const rippleShift = Math.sin(t * 3.6 + s * 0.95) * (2.5 + s * 0.65);

      ctx.globalAlpha = (0.42 - u0 * 0.28) * (0.85 + skyFlash * 0.35);
      ctx.drawImage(
        mirrorCanvas,
        0,
        srcY,
        mirrorCanvas.width,
        srcH,
        rippleShift,
        dstY,
        width,
        dstH
      );
    }

    ctx.restore();
  }

  // Colored horizontal firework reflection shimmer bands across Manila Bay ripples
  const reflAlpha = 0.16 + skyFlash * 0.38;
  const reflGrad = ctx.createLinearGradient(width * 0.06, waterY, width * 0.94, waterY);
  reflGrad.addColorStop(0, `rgba(${tr}, ${tg}, ${tb}, 0)`);
  reflGrad.addColorStop(0.5, `rgba(${tr}, ${tg}, ${tb}, ${reflAlpha.toFixed(3)})`);
  reflGrad.addColorStop(1, `rgba(${tr}, ${tg}, ${tb}, 0)`);
  ctx.fillStyle = reflGrad;
  for (let row = 0; row < 7; row++) {
    const ry = waterY + 4 + row * (waterH * 0.135);
    const waveShift = Math.sin(t * 4.1 + row * 1.5) * (12 + row * 3);
    const wSpan = width * (0.86 - row * 0.05);
    ctx.fillRect(
      (width - wSpan) * 0.5 + waveShift,
      ry,
      wSpan,
      Math.max(1.2, 2.8 - row * 0.25)
    );
  }
}

export function renderPinoyStreet(
  ctx: CanvasRenderingContext2D,
  opts: StreetRenderOptions
) {
  const { width, height, t, timeline, skyFlash, fireworksMirrorCanvas } = opts;
  const groundY = height * MANILA_BAY_WATER_RATIO;
  const unit = Math.min(width, height) * 0.052;
  const tintRgb: [number, number, number] = opts.tintRgb ?? [254, 224, 128];
  const [tr, tg, tb] = tintRgb;

  ctx.save();

  // Warm atmospheric fiesta mist along Manila Bay horizon
  const horizonGlow = ctx.createLinearGradient(0, height * 0.64, 0, groundY + 6);
  horizonGlow.addColorStop(0, 'rgba(251, 146, 60, 0)');
  horizonGlow.addColorStop(0.66, `rgba(${tr}, ${tg}, ${tb}, ${(0.09 + skyFlash * 0.18).toFixed(3)})`);
  horizonGlow.addColorStop(1, 'rgba(6, 9, 24, 0.92)');
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, height * 0.64, width, groundY - height * 0.64 + 6);

  // Iconic MOA Eye Ferris Wheel softly spinning on the left Manila Bay skyline!
  drawMoaFerrisWheel(
    ctx,
    width * 0.16,
    groundY,
    Math.min(width * 0.125, unit * 2.1),
    t,
    timeline.bpm,
    skyFlash
  );

  // Utility poles & overhead Pinoy electric wires
  const poleLeftX = width * 0.06;
  const poleRightX = width * 0.94;
  const poleTopY = groundY - unit * 3.95;

  ctx.strokeStyle = 'rgba(18, 24, 52, 0.94)';
  ctx.lineWidth = Math.max(2.4, unit * 0.13);
  for (const px of [poleLeftX, poleRightX]) {
    ctx.beginPath();
    ctx.moveTo(px, groundY);
    ctx.lineTo(px, poleTopY);
    ctx.stroke();
    ctx.lineWidth = Math.max(1.8, unit * 0.095);
    ctx.beginPath();
    ctx.moveTo(px - unit * 0.5, poleTopY + unit * 0.34);
    ctx.lineTo(px + unit * 0.5, poleTopY + unit * 0.34);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(15, 21, 46, 0.78)';
  ctx.lineWidth = Math.max(1.1, unit * 0.048);
  const wireStartY = poleTopY + unit * 0.34;
  const wireSag = unit * 0.92;
  for (let wIdx = 0; wIdx < 2; wIdx++) {
    const sy = wireStartY + unit * (wIdx * 0.3);
    const sag = wireSag + unit * (wIdx * 0.4);
    ctx.beginPath();
    ctx.moveTo(0, sy - unit * 0.1);
    ctx.quadraticCurveTo(width * 0.5, sy + sag, width, sy - unit * 0.1);
    ctx.stroke();
  }

  // Silhouetted Pinoy houses + sari-sari store along the seaside promenade
  const houseColor = '#090d22';
  const roofAccent = `rgba(253, 224, 71, ${0.18 + skyFlash * 0.34})`;

  const houses = [
    { x: -0.02, w: 0.22, h: 2.1, gable: true, sariSari: false },
    { x: 0.2, w: 0.21, h: 1.78, gable: false, sariSari: true },
    { x: 0.4, w: 0.2, h: 2.32, gable: true, sariSari: false },
    { x: 0.59, w: 0.2, h: 1.85, gable: false, sariSari: false },
    { x: 0.78, w: 0.24, h: 2.25, gable: true, sariSari: false },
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
      ctx.moveTo(bx - unit * 0.16, by + 2);
      ctx.lineTo(bx + bw * 0.5, by - unit * 0.8);
      ctx.lineTo(bx + bw + unit * 0.16, by + 2);
    } else {
      ctx.moveTo(bx - unit * 0.1, by + 2);
      ctx.lineTo(bx + bw * 0.1, by - unit * 0.3);
      ctx.lineTo(bx + bw + unit * 0.1, by + 2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = roofAccent;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    const bulbs = 5;
    for (let bi = 0; bi < bulbs; bi++) {
      const fx = bx + bw * ((bi + 0.5) / bulbs);
      const fy = by + 3;
      const blink = 0.45 + 0.55 * Math.sin(t * 5 + idx * 2 + bi * 1.4);
      ctx.fillStyle = bulbColors[(bi + idx) % bulbColors.length];
      ctx.globalAlpha = blink;
      ctx.beginPath();
      ctx.arc(fx, fy, Math.max(1.3, unit * 0.08), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const winW = Math.min(unit * 0.4, bw * 0.18);
    const winH = unit * 0.45;
    for (let c = 0; c < 2; c++) {
      const wx = bx + bw * (0.24 + c * 0.42);
      const wy = by + unit * 0.4;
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
      const awY = by + unit * 0.9;
      const awH = unit * 0.34;
      const stripes = 6;
      const sw = (bw * 0.86) / stripes;
      for (let s = 0; s < stripes; s++) {
        ctx.fillStyle = s % 2 === 0 ? '#dc2626' : '#fef3c7';
        ctx.fillRect(bx + bw * 0.07 + s * sw, awY, sw, awH);
      }
      const bulbX = bx + bw * 0.5;
      const bulbY = awY + awH + unit * 0.16;
      const bGlow = ctx.createRadialGradient(bulbX, bulbY, 1, bulbX, bulbY, unit * 0.9);
      bGlow.addColorStop(0, 'rgba(254, 240, 138, 0.8)');
      bGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = bGlow;
      ctx.beginPath();
      ctx.arc(bulbX, bulbY, unit * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Glowing swaying Capiz Parols
  const parolSlots = width < 520 ? [0.18, 0.5, 0.82] : [0.15, 0.38, 0.62, 0.85];
  parolSlots.forEach((u, idx) => {
    const px = width * u;
    const py =
      (1 - u) * (1 - u) * (wireStartY - unit * 0.1) +
      2 * (1 - u) * u * (wireStartY + wireSag) +
      u * u * (wireStartY - unit * 0.1) +
      unit * 0.42;
    drawParol(ctx, px, py, unit * (width < 520 ? 0.52 : 0.46), t, idx * 1.7);
  });

  // 4 Seaside Golden Fountain Batteries during Midnight, PyroDrop & Grand Finale!
  const midnightFountain =
    t >= timeline.midnightTime - 0.1 && t <= timeline.acts.countdown.end + 1.8
      ? clamp01((t - timeline.midnightTime + 0.1) * 3) *
        clamp01((timeline.acts.countdown.end + 1.8 - t) * 1.2)
      : 0;
  const pyroDropFountain =
    t >= timeline.acts.pyroDrop.start && t <= timeline.acts.pyroDrop.end
      ? clamp01((t - timeline.acts.pyroDrop.start) * 2.5) *
        clamp01((timeline.acts.pyroDrop.end - t) * 2.0) *
        0.95
      : 0;
  const finaleFountain =
    t >= timeline.acts.finale.start - 0.1
      ? clamp01((t - timeline.acts.finale.start + 0.1) * 2.5)
      : 0;
  const fountainPower = Math.max(midnightFountain, pyroDropFountain, finaleFountain);
  if (fountainPower > 0.02) {
    drawGroundFountain(ctx, width * 0.08, groundY, unit, t, fountainPower);
    drawGroundFountain(ctx, width * 0.34, groundY, unit * 0.88, t + 0.22, fountainPower * 0.9);
    drawGroundFountain(ctx, width * 0.62, groundY, unit * 0.88, t + 0.51, fountainPower * 0.9);
    drawGroundFountain(ctx, width * 0.76, groundY, unit, t + 0.37, fountainPower);
  }

  // Street Videoke machine
  drawVideokeMachine(ctx, width * 0.87, groundY, unit, t);

  // Shimmering Manila Bay Mirrored Water Reflection below the seaside promenade!
  renderManilaBayWaterMirror(
    ctx,
    width,
    height,
    groundY,
    t,
    skyFlash,
    tintRgb,
    fireworksMirrorCanvas
  );

  // BPM-reactive concert horizon beat bars along the Manila Bay seawall
  const beatHz = (timeline.bpm / 60) * Math.PI;
  const barCount = width < 480 ? 22 : 34;
  const barStep = width / barCount;
  ctx.fillStyle = `rgba(${tr}, ${tg}, ${tb}, ${(0.24 + skyFlash * 0.32).toFixed(3)})`;
  for (let i = 0; i < barCount; i++) {
    const lvl = 0.25 + 0.75 * Math.abs(Math.sin(t * beatHz + i * 0.55));
    const bh = 2 + lvl * (4.5 + skyFlash * 6.5);
    ctx.fillRect(i * barStep + 2, groundY - bh, Math.max(2, barStep - 4), bh);
  }

  // Crisp glowing seawall rim line
  ctx.strokeStyle = `rgba(${tr}, ${tg}, ${tb}, ${(0.34 + skyFlash * 0.38).toFixed(3)})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(width, groundY);
  ctx.stroke();

  // Jumping Pinoy silhouettes synced to song BPM ("talon para tumangkad!") with crackling sparklers!
  const isCountdown = t < timeline.acts.countdown.end;
  const isMidnightBurst =
    t >= timeline.midnightTime - 0.15 && t <= timeline.acts.countdown.end + 1.5;
  const isPyroDrop =
    t >= timeline.acts.pyroDrop.start && t <= timeline.acts.pyroDrop.end;
  const isFinale = t >= timeline.acts.finale.start - 0.3;

  const people = [
    { x: 0.15, scale: 1.0, phase: 0.0, sparkler: true },
    { x: 0.27, scale: 0.82, phase: 0.65, sparkler: false },
    { x: 0.4, scale: 1.06, phase: 1.3, sparkler: true },
    { x: 0.54, scale: 0.9, phase: 2.1, sparkler: false },
    { x: 0.67, scale: 0.98, phase: 2.8, sparkler: true },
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
    const personUnit = unit * 0.88 * p.scale;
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
