import type { FireworkPalette } from '../data/versions';
import { clamp01, easeOutQuart, lerp, mulberry32 } from './prng';
import { sampleTextFirework } from './textPoints';
import type { FireworkCue, FireworkStyle, TextFireworkCue } from './timeline';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [255, 224, 120];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgba(rgb: [number, number, number], alpha: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${clamp01(alpha).toFixed(3)})`;
}

function lerpRgb(
  a: [number, number, number],
  b: [number, number, number],
  u: number
): [number, number, number] {
  const k = clamp01(u);
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

export interface CameraImpact {
  flash: number;
  shakeX: number;
  shakeY: number;
  tintRgb: [number, number, number];
}

export function computeCameraImpact(
  t: number,
  fireworks: FireworkCue[],
  textFireworks: TextFireworkCue[]
): CameraImpact {
  let flash = 0;
  let shakeAmp = 0;
  let tintRgb: [number, number, number] = [254, 240, 138];

  for (const fw of fireworks) {
    const dt = t - fw.burstTime;
    if (dt >= 0 && dt < 0.54) {
      const f = (1 - dt / 0.54) ** 2 * 0.68 * fw.scale;
      if (f > flash) {
        flash = f;
        tintRgb = hexToRgb(fw.color);
      }
      if (fw.scale >= 1.12 && dt < 0.3) {
        const s = (1 - dt / 0.3) ** 2 * (fw.scale - 0.85) * 8.2;
        if (s > shakeAmp) shakeAmp = s;
      }
    }
    // Triple Crown secondary/tertiary multi-break shocks!
    if (fw.style === 'tripleCrown') {
      for (const off of [0.26, 0.52]) {
        const sdt = t - (fw.burstTime + off);
        if (sdt >= 0 && sdt < 0.3) {
          const sf = (1 - sdt / 0.3) ** 2 * 0.58 * fw.scale;
          if (sf > flash) {
            flash = sf;
            tintRgb = hexToRgb(fw.secondaryColor);
          }
          const ss = (1 - sdt / 0.3) ** 2 * 4.5;
          if (ss > shakeAmp) shakeAmp = ss;
        }
      }
    }
  }

  for (const tfw of textFireworks) {
    const dt = t - tfw.burstTime;
    if (dt >= 0 && dt < 0.78) {
      const f = (1 - dt / 0.78) ** 1.8 * 0.8;
      if (f > flash) {
        flash = f;
        tintRgb = hexToRgb(tfw.color);
      }
      if (dt < 0.38) {
        const s = (1 - dt / 0.38) ** 2 * 7.0;
        if (s > shakeAmp) shakeAmp = s;
      }
    }
  }

  const shakeX = shakeAmp > 0.05 ? Math.sin(t * 78) * shakeAmp : 0;
  const shakeY = shakeAmp > 0.05 ? Math.cos(t * 92) * shakeAmp * 0.8 : 0;

  return {
    flash: clamp01(flash),
    shakeX,
    shakeY,
    tintRgb,
  };
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.lineTo(x + size * 0.26, y - size * 0.26);
  ctx.lineTo(x + size, y);
  ctx.lineTo(x + size * 0.26, y + size * 0.26);
  ctx.lineTo(x, y + size);
  ctx.lineTo(x - size * 0.26, y + size * 0.26);
  ctx.lineTo(x - size, y);
  ctx.lineTo(x - size * 0.26, y - size * 0.26);
  ctx.closePath();
  ctx.fill();
}

function drawAnamorphicFlare(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  span: number,
  alpha: number,
  rgb: [number, number, number]
) {
  if (alpha <= 0.03 || span <= 4) return;
  const grad = ctx.createLinearGradient(x - span, y, x + span, y);
  grad.addColorStop(0, rgba(rgb, 0));
  grad.addColorStop(0.28, rgba(rgb, alpha * 0.45));
  grad.addColorStop(0.5, `rgba(255, 255, 252, ${(alpha * 0.92).toFixed(3)})`);
  grad.addColorStop(0.72, rgba(rgb, alpha * 0.45));
  grad.addColorStop(1, rgba(rgb, 0));
  ctx.fillStyle = grad;
  const h = Math.max(2, span * 0.018);
  ctx.fillRect(x - span, y - h * 0.5, span * 2, h);
}

function drawFlashAndRing(
  ctx: CanvasRenderingContext2D,
  targetX: number,
  targetY: number,
  baseRadius: number,
  dt: number,
  scale: number,
  rgb1: [number, number, number],
  rgb2: [number, number, number]
) {
  // Subtle illuminated pyrotechnic smoke bloom behind big shells!
  if (scale >= 1.04 && dt >= 0.06 && dt < 2.4) {
    const sp = clamp01((dt - 0.06) / 2.34);
    const smokeA = Math.sin(sp * Math.PI) * 0.145 * Math.min(1.35, scale);
    const smokeR = baseRadius * (0.68 + sp * 1.02);
    const plume = ctx.createRadialGradient(
      targetX,
      targetY - sp * 16,
      0,
      targetX,
      targetY - sp * 16,
      smokeR
    );
    plume.addColorStop(0, rgba(rgb1, smokeA));
    plume.addColorStop(0.55, rgba(rgb2, smokeA * 0.45));
    plume.addColorStop(1, rgba(rgb1, 0));
    ctx.fillStyle = plume;
    ctx.beginPath();
    ctx.arc(targetX, targetY - sp * 16, smokeR, 0, Math.PI * 2);
    ctx.fill();
  }

  if (dt < 0.76) {
    const f = (1 - dt / 0.76) ** 1.8;
    const flashR = baseRadius * (0.38 + (1 - f) * 1.28);
    const glow = ctx.createRadialGradient(
      targetX,
      targetY,
      0,
      targetX,
      targetY,
      flashR
    );
    glow.addColorStop(0, `rgba(255, 255, 252, ${(f * 0.96).toFixed(3)})`);
    glow.addColorStop(0.28, rgba(rgb1, f * 0.62));
    glow.addColorStop(0.65, rgba(rgb2, f * 0.25));
    glow.addColorStop(1, rgba(rgb1, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(targetX, targetY, flashR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cinema anamorphic lens flare streak on huge championship shells!
  if (scale >= 1.18 && dt < 0.34) {
    const f = (1 - dt / 0.34) ** 1.6;
    drawAnamorphicFlare(ctx, targetX, targetY, baseRadius * 2.15 * (0.6 + (1 - f) * 0.5), f * 0.72, rgb1);
  }

  if (dt < 0.38 && scale >= 1.0) {
    const ringP = easeOutQuart(dt / 0.38);
    const ringAlpha = (1 - dt / 0.38) * 0.58;
    ctx.strokeStyle = rgba(rgb1, ringAlpha);
    ctx.lineWidth = Math.max(1.5, 4.2 * (1 - ringP));
    ctx.beginPath();
    ctx.arc(targetX, targetY, baseRadius * 1.0 * ringP, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawSparkSegment(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  px: number,
  py: number,
  col: [number, number, number],
  alpha: number,
  lineWidth: number,
  headR: number,
  whiteHot: boolean
) {
  // Two-tone tapered tail (no per-spark gradient allocation = far smoother on phones;
  // the long-exposure trail buffer supplies the soft fade).
  const mx = (tx + px) * 0.5;
  const my = (ty + py) * 0.5;
  ctx.lineCap = 'round';
  ctx.lineWidth = lineWidth * 0.8;
  ctx.strokeStyle = rgba(col, alpha * 0.28);
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(mx, my);
  ctx.stroke();
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = rgba(col, alpha * 0.88);
  ctx.beginPath();
  ctx.moveTo(mx, my);
  ctx.lineTo(px, py);
  ctx.stroke();

  ctx.fillStyle = whiteHot
    ? `rgba(255, 255, 252, ${alpha.toFixed(3)})`
    : rgba(col, alpha);
  ctx.beginPath();
  ctx.arc(px, py, headR, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * 1. Crisscrossed Manila Bay X-Salvo Mines: paired angled mortar banks forming luminous X arches!
 */
function renderXCross(
  ctx: CanvasRenderingContext2D,
  fw: FireworkCue,
  t: number,
  width: number,
  height: number,
  baseRadius: number,
  rgb1: [number, number, number],
  rgb2: [number, number, number]
) {
  const pairs = 4;
  const stagger = 0.085;
  const goldRgb: [number, number, number] = [254, 228, 134];
  const groundY = height * 0.855;

  for (let p = 0; p < pairs; p++) {
    for (const side of [-1, 1] as const) {
      const idx = p * 2 + (side === 1 ? 1 : 0);
      const launch = fw.launchTime + p * stagger;
      const burst = fw.burstTime + p * stagger + 0.24;
      const end = burst + 1.1;
      if (t < launch || t > end) continue;

      const uSlot = p / Math.max(1, pairs - 1);
      const originX = width * (side === -1 ? 0.14 + uSlot * 0.08 : 0.86 - uSlot * 0.08);
      const targetX = width * (side === -1 ? 0.56 + uSlot * 0.3 : 0.44 - uSlot * 0.3);
      const targetY = height * (fw.y - 0.08 - uSlot * 0.12);
      const col = side === -1 ? rgb1 : rgb2;

      if (t < burst) {
        const dur = Math.max(0.08, burst - launch);
        const u = clamp01((t - launch) / dur);
        const easeU = 1 - (1 - u) ** 1.6;
        const prevU = clamp01(u - 0.28);
        const prevEase = 1 - (1 - prevU) ** 1.6;

        const rx = lerp(originX, targetX, easeU);
        const ry = lerp(groundY, targetY, easeU) - Math.sin(u * Math.PI) * height * 0.04;
        const px = lerp(originX, targetX, prevEase);
        const py = lerp(groundY, targetY, prevEase) - Math.sin(prevU * Math.PI) * height * 0.04;

        drawSparkSegment(
          ctx,
          px,
          py,
          rx,
          ry,
          p % 2 === 0 ? goldRgb : col,
          0.96,
          Math.max(2.4, baseRadius * 0.025),
          Math.max(2.6, baseRadius * 0.026),
          true
        );
        drawFourPointStar(ctx, rx, ry, 7.5, '#fffbeb');
      } else {
        const dt = t - burst;
        const progress = clamp01(dt / 1.1);
        const rng = mulberry32(fw.seed + idx * 719);
        const dragK = 2.4;
        const disp = (1 - Math.exp(-dragK * dt)) / dragK;
        const prevDt = Math.max(0, dt - 0.12);
        const prevDisp = (1 - Math.exp(-dragK * prevDt)) / dragK;
        const gravity = baseRadius * 0.34;

        if (dt < 0.28) {
          const f = 1 - dt / 0.28;
          drawFourPointStar(
            ctx,
            targetX,
            targetY,
            baseRadius * 0.22 * f,
            `rgba(255, 255, 248, ${(f * 0.92).toFixed(3)})`
          );
        }

        for (let i = 0; i < 16; i++) {
          const ang = (i / 16) * Math.PI * 2 + (rng() - 0.5) * 0.25;
          const spd = baseRadius * (0.62 + rng() * 0.52);
          const vx = Math.cos(ang) * spd;
          const vy = Math.sin(ang) * spd;
          const px = targetX + vx * disp;
          const py = targetY + vy * disp + 0.5 * gravity * dt * dt;
          const tx = targetX + vx * prevDisp;
          const ty = targetY + vy * prevDisp + 0.5 * gravity * prevDt * prevDt;
          const alpha = clamp01((1 - progress) ** 1.25);
          if (alpha <= 0.03) continue;
          drawSparkSegment(
            ctx,
            tx,
            ty,
            px,
            py,
            i % 3 === 0 ? goldRgb : col,
            alpha,
            Math.max(1.4, baseRadius * 0.017),
            Math.max(1.5, baseRadius * 0.018),
            progress < 0.25
          );
        }
      }
    }
  }
}

/**
 * 2. Japanese Hanabi Color-Changing Ghost Shell: bursts in rgb1, then a glowing chameleon wave
 * sweeps across the sphere flipping sparks into electric rgb2 + white diamond strobes!
 */
function renderGhostShell(
  ctx: CanvasRenderingContext2D,
  fw: FireworkCue,
  dt: number,
  maxLife: number,
  targetX: number,
  targetY: number,
  baseRadius: number,
  rgb1: [number, number, number],
  rgb2: [number, number, number]
) {
  const progress = clamp01(dt / maxLife);
  const rng = mulberry32(fw.seed);
  const dragK = 2.05;
  const disp = (1 - Math.exp(-dragK * dt)) / dragK;
  const prevDt = Math.max(0, dt - 0.14);
  const prevDisp = (1 - Math.exp(-dragK * prevDt)) / dragK;
  const gravity = baseRadius * 0.25;
  const count = 116;

  // Sweep position moves from -1 (top) -> +1 (bottom) between dt 0.28s and 1.15s
  const waveFront = lerp(-1.35, 1.45, clamp01((dt - 0.26) / 0.92));

  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.2;
    const radial = 0.68 + rng() * 0.44;
    const spd = baseRadius * 2.25 * radial;
    const vx = Math.cos(ang) * spd;
    const vy = Math.sin(ang) * spd;
    const normY = Math.sin(ang);

    const px = targetX + vx * disp;
    const py = targetY + vy * disp + 0.5 * gravity * dt * dt;
    const tx = targetX + vx * prevDisp;
    const ty = targetY + vy * prevDisp + 0.5 * gravity * prevDt * prevDt;

    // Chameleon color transition wave + white-hot frontier flash!
    const distFromWave = waveFront - normY;
    const morphU = clamp01((distFromWave + 0.22) / 0.44);
    const onWaveEdge = Math.abs(distFromWave) < 0.18 && dt > 0.26 && dt < 1.25;

    const col = lerpRgb(rgb1, rgb2, morphU);
    const strobe = progress > 0.62 ? (Math.sin(dt * 38 + i * 5.2) > 0.1 ? 1.15 : 0.25) : 1;
    const alpha = clamp01((1 - progress) ** 1.18 * (onWaveEdge ? 1.2 : strobe));
    if (alpha <= 0.03) continue;

    drawSparkSegment(
      ctx,
      tx,
      ty,
      px,
      py,
      col,
      alpha,
      Math.max(1.6, baseRadius * 0.021 * (1 - progress * 0.35)),
      Math.max(1.8, baseRadius * 0.024 * (onWaveEdge ? 1.35 : 1 - progress * 0.25)),
      progress < 0.22 || onWaveEdge
    );

    if (onWaveEdge && i % 4 === 0) {
      drawFourPointStar(
        ctx,
        px,
        py,
        baseRadius * 0.068,
        `rgba(255, 255, 252, ${(alpha * 0.95).toFixed(3)})`
      );
    }
  }
}

/**
 * 3. Spinning Tourbillon / Spiral Comet Vortex: 6 swirling fiery pinwheel arms twisting midair!
 */
function renderSpiralComet(
  ctx: CanvasRenderingContext2D,
  fw: FireworkCue,
  dt: number,
  maxLife: number,
  targetX: number,
  targetY: number,
  baseRadius: number,
  rgb1: [number, number, number],
  rgb2: [number, number, number]
) {
  const progress = clamp01(dt / maxLife);
  const goldRgb: [number, number, number] = [254, 230, 140];
  const arms = 6;
  const perArm = 14;
  const dragK = 1.95;
  const disp = (1 - Math.exp(-dragK * dt)) / dragK;
  const prevDt = Math.max(0, dt - 0.15);
  const prevDisp = (1 - Math.exp(-dragK * prevDt)) / dragK;
  const gravity = baseRadius * 0.24;
  const spinDir = fw.seed % 2 === 0 ? 1 : -1;

  for (let a = 0; a < arms; a++) {
    const baseAng = (a / arms) * Math.PI * 2;
    for (let k = 0; k < perArm; k++) {
      const frac = (k + 1) / perArm;
      const spd = baseRadius * (0.65 + frac * 1.85);
      const twist = spinDir * (dt * 2.4 + frac * 1.15);
      const prevTwist = spinDir * (prevDt * 2.4 + frac * 1.15);

      const px = targetX + Math.cos(baseAng + twist) * spd * disp;
      const py = targetY + Math.sin(baseAng + twist) * spd * disp + 0.5 * gravity * dt * dt;
      const tx = targetX + Math.cos(baseAng + prevTwist) * spd * prevDisp;
      const ty =
        targetY + Math.sin(baseAng + prevTwist) * spd * prevDisp + 0.5 * gravity * prevDt * prevDt;

      const alpha = clamp01((1 - progress) ** 1.15 * (0.72 + 0.28 * Math.sin(dt * 26 + k * 2 + a)));
      if (alpha <= 0.03) continue;

      const col = k === perArm - 1 ? goldRgb : a % 2 === 0 ? rgb1 : rgb2;
      drawSparkSegment(
        ctx,
        tx,
        ty,
        px,
        py,
        col,
        alpha,
        Math.max(1.5, baseRadius * 0.022 * (0.55 + frac * 0.55) * (1 - progress * 0.35)),
        Math.max(1.6, baseRadius * 0.024 * (0.6 + frac * 0.5) * (1 - progress * 0.3)),
        k >= perArm - 2 || progress < 0.25
      );

      if (k === perArm - 1 && progress < 0.8) {
        drawFourPointStar(
          ctx,
          px,
          py,
          baseRadius * 0.072 * (1 - progress * 0.4),
          `rgba(255, 252, 230, ${(alpha * 0.94).toFixed(3)})`
        );
      }
    }
  }
}

/**
 * 4. Luxury Golden Horsetail: thick slow weeping champagne-gold filaments cascading down!
 */
function renderHorsetail(
  ctx: CanvasRenderingContext2D,
  fw: FireworkCue,
  dt: number,
  maxLife: number,
  targetX: number,
  targetY: number,
  baseRadius: number,
  rgb1: [number, number, number]
) {
  const progress = clamp01(dt / maxLife);
  const rng = mulberry32(fw.seed);
  const champagneGold: [number, number, number] = [254, 224, 130];
  const warmAmber: [number, number, number] = [251, 176, 64];
  const dragK = 1.45;
  const disp = (1 - Math.exp(-dragK * dt)) / dragK;
  const prevDt = Math.max(0, dt - 0.38);
  const prevDisp = (1 - Math.exp(-dragK * prevDt)) / dragK;
  const gravity = baseRadius * 0.86;
  const count = 98;

  for (let i = 0; i < count; i++) {
    // Arches upward and outward slightly before weeping heavily downward!
    const spread = (rng() - 0.5) * Math.PI * 1.15;
    const ang = -Math.PI / 2 + spread;
    const spd = baseRadius * (0.55 + rng() * 1.15);
    const vx = Math.cos(ang) * spd;
    const vy = Math.sin(ang) * spd * 0.72;

    const px = targetX + vx * disp;
    const py = targetY + vy * disp + 0.5 * gravity * dt * dt;
    const tx = targetX + vx * prevDisp;
    const ty = targetY + vy * prevDisp + 0.5 * gravity * prevDt * prevDt;

    const shimmer = 0.65 + 0.35 * Math.sin(dt * 24 + i * 3.7);
    const alpha = clamp01((1 - progress) ** 1.05 * shimmer);
    if (alpha <= 0.03) continue;

    const col = i % 6 === 0 ? rgb1 : i % 2 === 0 ? champagneGold : warmAmber;
    drawSparkSegment(
      ctx,
      tx,
      ty,
      px,
      py,
      col,
      alpha,
      Math.max(1.4, baseRadius * 0.02 * (1 - progress * 0.42)),
      Math.max(1.4, baseRadius * 0.019 * (1 - progress * 0.4)),
      progress < 0.18
    );
  }
}

/**
 * 5. Sky-High Metallic Confetti Shower: fluttering multicolored metallic celebration ribbons!
 */
function renderConfettiShower(
  ctx: CanvasRenderingContext2D,
  fw: FireworkCue,
  dt: number,
  maxLife: number,
  targetX: number,
  targetY: number,
  baseRadius: number,
  rgb1: [number, number, number],
  rgb2: [number, number, number]
) {
  const progress = clamp01(dt / maxLife);
  const rng = mulberry32(fw.seed);
  const paletteRgb: Array<[number, number, number]> = [
    [255, 225, 77],
    [255, 62, 157],
    [56, 189, 248],
    [200, 249, 71],
    [255, 255, 255],
    rgb1,
    rgb2,
  ];
  const dragK = 2.6;
  const disp = (1 - Math.exp(-dragK * dt)) / dragK;
  const count = 94;

  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.35;
    const spd = baseRadius * (0.9 + rng() * 1.9);
    const vx = Math.cos(ang) * spd;
    const vy = Math.sin(ang) * spd - baseRadius * 0.45;
    const sway = Math.sin(dt * (4 + rng() * 4) + i * 2.1) * (10 + dt * 16);
    const fall = baseRadius * (0.28 + rng() * 0.25) * dt * dt;

    const px = targetX + vx * disp + sway;
    const py = targetY + vy * disp + fall;

    const alpha = clamp01((1 - progress) ** 1.1);
    if (alpha <= 0.04) continue;

    const flip = Math.cos(dt * (12 + (i % 5) * 3) + i * 1.9);
    const rot = dt * (3 + (i % 4)) + i;
    const w = Math.max(3.5, baseRadius * 0.048);
    const h = Math.max(1.4, w * (0.22 + 0.58 * Math.abs(flip)));
    const col = paletteRgb[i % paletteRgb.length];

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.fillStyle =
      Math.abs(flip) > 0.88
        ? `rgba(255, 255, 255, ${alpha.toFixed(3)})`
        : rgba(col, alpha * 0.94);
    ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
    ctx.restore();
  }
}

/**
 * 6. Triple-Stage Championship Multi-Break Crown:
 *   Stage 1 (+0.00s): Massive Neon Outer Ring
 *   Stage 2 (+0.26s): Lush Golden Brocade Crown
 *   Stage 3 (+0.52s): Diamond-Strobe Inner Core + Anamorphic Flash!
 */
function renderTripleCrown(
  ctx: CanvasRenderingContext2D,
  fw: FireworkCue,
  dt: number,
  maxLife: number,
  targetX: number,
  targetY: number,
  baseRadius: number,
  rgb1: [number, number, number],
  rgb2: [number, number, number]
) {
  const goldRgb: [number, number, number] = [254, 224, 125];
  const silverRgb: [number, number, number] = [248, 250, 252];
  const rng = mulberry32(fw.seed);

  // STAGE 1: Huge Vibrant Outer Ring (dt >= 0)
  const p1 = clamp01(dt / maxLife);
  const disp1 = (1 - Math.exp(-2.15 * dt)) / 2.15;
  const pDt1 = Math.max(0, dt - 0.14);
  const prev1 = (1 - Math.exp(-2.15 * pDt1)) / 2.15;
  const grav1 = baseRadius * 0.24;

  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const v = baseRadius * 2.65;
    const vx = Math.cos(a) * v;
    const vy = Math.sin(a) * v;
    const px = targetX + vx * disp1;
    const py = targetY + vy * disp1 + 0.5 * grav1 * dt * dt;
    const tx = targetX + vx * prev1;
    const ty = targetY + vy * prev1 + 0.5 * grav1 * pDt1 * pDt1;
    const alpha = clamp01((1 - p1) ** 1.25 * (0.78 + 0.22 * Math.sin(dt * 24 + i)));
    if (alpha <= 0.03) continue;
    drawSparkSegment(
      ctx,
      tx,
      ty,
      px,
      py,
      i % 2 === 0 ? rgb1 : rgb2,
      alpha,
      Math.max(1.8, baseRadius * 0.025 * (1 - p1 * 0.35)),
      Math.max(2.0, baseRadius * 0.026 * (1 - p1 * 0.3)),
      p1 < 0.25
    );
  }

  // STAGE 2: Golden Brocade Crown (+0.26s)
  const dt2 = dt - 0.26;
  if (dt2 > 0) {
    const life2 = Math.max(0.5, maxLife - 0.26);
    const p2 = clamp01(dt2 / life2);
    if (dt2 < 0.32) {
      drawAnamorphicFlare(ctx, targetX, targetY, baseRadius * 1.9, (1 - dt2 / 0.32) * 0.65, goldRgb);
    }
    const disp2 = (1 - Math.exp(-1.7 * dt2)) / 1.7;
    const pDt2 = Math.max(0, dt2 - 0.28);
    const prev2 = (1 - Math.exp(-1.7 * pDt2)) / 1.7;
    const grav2 = baseRadius * 0.52;

    for (let i = 0; i < 68; i++) {
      const a = (i / 68) * Math.PI * 2 + (rng() - 0.5) * 0.16;
      const v = baseRadius * (1.25 + rng() * 0.72);
      const vx = Math.cos(a) * v;
      const vy = Math.sin(a) * v;
      const px = targetX + vx * disp2;
      const py = targetY + vy * disp2 + 0.5 * grav2 * dt2 * dt2;
      const tx = targetX + vx * prev2;
      const ty = targetY + vy * prev2 + 0.5 * grav2 * pDt2 * pDt2;
      const alpha = clamp01((1 - p2) ** 1.12);
      if (alpha <= 0.03) continue;
      drawSparkSegment(
        ctx,
        tx,
        ty,
        px,
        py,
        goldRgb,
        alpha,
        Math.max(1.7, baseRadius * 0.024 * (1 - p2 * 0.4)),
        Math.max(1.8, baseRadius * 0.024 * (1 - p2 * 0.35)),
        p2 < 0.22
      );
    }
  }

  // STAGE 3: Diamond Strobe Core (+0.52s)
  const dt3 = dt - 0.52;
  if (dt3 > 0) {
    const life3 = Math.max(0.5, maxLife - 0.52);
    const p3 = clamp01(dt3 / life3);
    if (dt3 < 0.36) {
      const f = (1 - dt3 / 0.36) ** 1.8;
      const rad = baseRadius * 0.85 * (0.4 + (1 - f) * 0.8);
      const glow = ctx.createRadialGradient(targetX, targetY, 0, targetX, targetY, rad);
      glow.addColorStop(0, `rgba(255, 255, 255, ${(f * 0.95).toFixed(3)})`);
      glow.addColorStop(0.5, rgba(rgb2, f * 0.42));
      glow.addColorStop(1, rgba(rgb2, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(targetX, targetY, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    const disp3 = (1 - Math.exp(-2.3 * dt3)) / 2.3;
    const pDt3 = Math.max(0, dt3 - 0.12);
    const prev3 = (1 - Math.exp(-2.3 * pDt3)) / 2.3;
    const grav3 = baseRadius * 0.28;

    for (let i = 0; i < 42; i++) {
      const a = (i / 42) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const v = baseRadius * (0.52 + rng() * 0.85);
      const vx = Math.cos(a) * v;
      const vy = Math.sin(a) * v;
      const px = targetX + vx * disp3;
      const py = targetY + vy * disp3 + 0.5 * grav3 * dt3 * dt3;
      const tx = targetX + vx * prev3;
      const ty = targetY + vy * prev3 + 0.5 * grav3 * pDt3 * pDt3;
      const strobe = Math.sin(dt3 * 42 + i * 3.9) > 0.15 ? 1 : 0.18;
      const alpha = clamp01((1 - p3) ** 1.18 * strobe);
      if (alpha <= 0.03) continue;
      drawSparkSegment(
        ctx,
        tx,
        ty,
        px,
        py,
        i % 3 === 0 ? silverRgb : rgb2,
        alpha,
        Math.max(1.4, baseRadius * 0.018),
        Math.max(1.6, baseRadius * 0.02),
        strobe > 0.8
      );
      if (i % 3 === 0 && strobe > 0.8 && p3 < 0.82) {
        drawFourPointStar(
          ctx,
          px,
          py,
          baseRadius * 0.065 * (1 - p3 * 0.35),
          `rgba(255, 255, 255, ${(alpha * 0.95).toFixed(3)})`
        );
      }
    }
  }
}

/**
 * 7-rocket fanned low-to-mid golden sweep firing in rapid 0.065s stagger!
 */
function renderFanMine(
  ctx: CanvasRenderingContext2D,
  fw: FireworkCue,
  t: number,
  width: number,
  height: number,
  baseRadius: number,
  rgb1: [number, number, number],
  rgb2: [number, number, number]
) {
  const rocketCount = 7;
  const stagger = 0.065;
  const goldRgb: [number, number, number] = [254, 224, 125];
  const groundY = height * 0.855;
  const originX = fw.x * width;

  for (let r = 0; r < rocketCount; r++) {
    const slot = (r / (rocketCount - 1)) * 2 - 1;
    const rLaunch = fw.launchTime + r * stagger;
    const rBurst = fw.burstTime + r * stagger + 0.14;
    const rEnd = rBurst + 1.15;
    if (t < rLaunch || t > rEnd) continue;

    const tipX = clamp01(fw.x + slot * 0.36) * width;
    const tipY = height * (fw.y + Math.abs(slot) * 0.09);

    if (t < rBurst) {
      const dur = Math.max(0.08, rBurst - rLaunch);
      const u = clamp01((t - rLaunch) / dur);
      const easeU = 1 - (1 - u) ** 1.65;
      const prevU = clamp01(u - 0.24);
      const prevEase = 1 - (1 - prevU) ** 1.65;

      const rx = lerp(originX + slot * width * 0.14, tipX, easeU);
      const ry = lerp(groundY, tipY, easeU);
      const px = lerp(originX + slot * width * 0.14, tipX, prevEase);
      const py = lerp(groundY, tipY, prevEase);

      drawSparkSegment(
        ctx,
        px,
        py,
        rx,
        ry,
        r % 2 === 0 ? goldRgb : rgb1,
        0.95,
        Math.max(2.4, baseRadius * 0.026),
        Math.max(2.4, baseRadius * 0.026),
        true
      );
      drawFourPointStar(ctx, rx, ry, 7.5, '#fffbeb');
    } else {
      const dt = t - rBurst;
      const progress = clamp01(dt / 1.15);
      const col = r % 2 === 0 ? rgb1 : rgb2;

      if (dt < 0.32) {
        const f = 1 - dt / 0.32;
        const rad = baseRadius * 0.42 * (0.4 + (1 - f) * 0.9);
        const glow = ctx.createRadialGradient(tipX, tipY, 0, tipX, tipY, rad);
        glow.addColorStop(0, `rgba(255, 255, 245, ${(f * 0.86).toFixed(3)})`);
        glow.addColorStop(0.5, rgba(col, f * 0.4));
        glow.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(tipX, tipY, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      const rng = mulberry32(fw.seed + r * 997);
      const dragK = 2.4;
      const disp = (1 - Math.exp(-dragK * dt)) / dragK;
      const prevDt = Math.max(0, dt - 0.11);
      const prevDisp = (1 - Math.exp(-dragK * prevDt)) / dragK;
      const gravity = baseRadius * 0.36;

      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2 + (rng() - 0.5) * 0.3;
        const spd = baseRadius * (0.65 + rng() * 0.55);
        const vx = Math.cos(ang) * spd;
        const vy = Math.sin(ang) * spd;

        const px = tipX + vx * disp;
        const py = tipY + vy * disp + 0.5 * gravity * dt * dt;
        const tx = tipX + vx * prevDisp;
        const ty = tipY + vy * prevDisp + 0.5 * gravity * prevDt * prevDt;
        const alpha = clamp01((1 - progress) ** 1.25 * (0.75 + 0.25 * Math.sin(dt * 32 + i)));
        if (alpha <= 0.03) continue;

        drawSparkSegment(
          ctx,
          tx,
          ty,
          px,
          py,
          i % 3 === 0 ? goldRgb : col,
          alpha,
          Math.max(1.3, baseRadius * 0.017 * (1 - progress * 0.4)),
          Math.max(1.4, baseRadius * 0.018 * (1 - progress * 0.35)),
          progress < 0.26
        );
      }
    }
  }
}

/**
 * MOA Musical Piano Run: 9 choreographed shells arching left -> right across the entire sky!
 */
function renderSweepingWave(
  ctx: CanvasRenderingContext2D,
  fw: FireworkCue,
  t: number,
  width: number,
  height: number,
  baseRadius: number,
  rgb1: [number, number, number],
  rgb2: [number, number, number]
) {
  const shells = 9;
  const stepSec = 0.1;
  const goldRgb: [number, number, number] = [254, 232, 138];
  const groundY = height * 0.855;

  for (let s = 0; s < shells; s++) {
    const u = s / (shells - 1);
    const sLaunch = fw.launchTime + s * stepSec;
    const sBurst = fw.burstTime + s * stepSec + 0.18;
    const sEnd = sBurst + 1.35;
    if (t < sLaunch || t > sEnd) continue;

    const tipX = width * lerp(0.11, 0.89, u);
    const tipY = height * (fw.y + 0.08 - Math.sin(u * Math.PI) * 0.15);
    const col = s % 2 === 0 ? rgb1 : rgb2;

    if (t < sBurst) {
      const dur = Math.max(0.08, sBurst - sLaunch);
      const p = clamp01((t - sLaunch) / dur);
      const easeP = 1 - (1 - p) ** 1.65;
      const prevP = clamp01(p - 0.22);
      const prevEase = 1 - (1 - prevP) ** 1.65;
      const lx = width * lerp(0.18, 0.82, u);
      const rx = lerp(lx, tipX, easeP);
      const ry = lerp(groundY, tipY, easeP);
      const px = lerp(lx, tipX, prevEase);
      const py = lerp(groundY, tipY, prevEase);

      drawSparkSegment(
        ctx,
        px,
        py,
        rx,
        ry,
        goldRgb,
        0.95,
        Math.max(2.2, baseRadius * 0.024),
        Math.max(2.4, baseRadius * 0.024),
        true
      );
      drawFourPointStar(ctx, rx, ry, 7, '#fffbeb');
    } else {
      const dt = t - sBurst;
      const progress = clamp01(dt / 1.35);

      if (dt < 0.36) {
        const f = 1 - dt / 0.36;
        const rad = baseRadius * 0.56 * (0.35 + (1 - f) * 0.9);
        const glow = ctx.createRadialGradient(tipX, tipY, 0, tipX, tipY, rad);
        glow.addColorStop(0, `rgba(255, 255, 248, ${(f * 0.88).toFixed(3)})`);
        glow.addColorStop(0.45, rgba(col, f * 0.45));
        glow.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(tipX, tipY, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      const rng = mulberry32(fw.seed + s * 1301);
      const dragK = 2.2;
      const disp = (1 - Math.exp(-dragK * dt)) / dragK;
      const prevDt = Math.max(0, dt - 0.14);
      const prevDisp = (1 - Math.exp(-dragK * prevDt)) / dragK;
      const gravity = baseRadius * 0.34;

      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2 + (rng() - 0.5) * 0.22;
        const spd = baseRadius * (0.72 + rng() * 0.62);
        const vx = Math.cos(ang) * spd;
        const vy = Math.sin(ang) * spd;

        const px = tipX + vx * disp;
        const py = tipY + vy * disp + 0.5 * gravity * dt * dt;
        const tx = tipX + vx * prevDisp;
        const ty = tipY + vy * prevDisp + 0.5 * gravity * prevDt * prevDt;
        const alpha = clamp01((1 - progress) ** 1.2 * (0.72 + 0.28 * Math.sin(dt * 30 + i * 2)));
        if (alpha <= 0.03) continue;

        drawSparkSegment(
          ctx,
          tx,
          ty,
          px,
          py,
          i % 4 === 0 ? goldRgb : col,
          alpha,
          Math.max(1.5, baseRadius * 0.019 * (1 - progress * 0.4)),
          Math.max(1.6, baseRadius * 0.02 * (1 - progress * 0.35)),
          progress < 0.26
        );
      }
    }
  }
}

/**
 * Niagara Falls Golden Curtain: wide shimmering cascade pouring softly down across the sky!
 */
function renderGoldCurtain(
  ctx: CanvasRenderingContext2D,
  fw: FireworkCue,
  dt: number,
  maxLife: number,
  width: number,
  height: number,
  baseRadius: number,
  rgb1: [number, number, number]
) {
  const rng = mulberry32(fw.seed);
  const goldRgb: [number, number, number] = [254, 224, 126];
  const warmWhite: [number, number, number] = [255, 251, 232];
  const spanLeft = width * 0.1;
  const spanRight = width * 0.9;
  const topY = height * fw.y;
  const embers = 160;

  if (dt < 1.9) {
    const f = (1 - dt / 1.9) ** 1.5;
    const barG = ctx.createLinearGradient(spanLeft, topY, spanRight, topY);
    barG.addColorStop(0, 'rgba(254, 224, 126, 0)');
    barG.addColorStop(0.5, `rgba(255, 245, 200, ${(f * 0.6).toFixed(3)})`);
    barG.addColorStop(1, 'rgba(254, 224, 126, 0)');
    ctx.strokeStyle = barG;
    ctx.lineWidth = Math.max(4, baseRadius * 0.085 * f);
    ctx.beginPath();
    ctx.moveTo(spanLeft, topY);
    ctx.lineTo(spanRight, topY);
    ctx.stroke();
  }

  for (let i = 0; i < embers; i++) {
    const u = i / (embers - 1);
    const delay = rng() * 0.45;
    const edt = dt - delay;
    if (edt <= 0) continue;
    const ep = clamp01(edt / (maxLife - delay));
    const sx = lerp(spanLeft, spanRight, u) + (rng() - 0.5) * 18;
    const sway = Math.sin(edt * (2.6 + rng() * 2.5) + i) * 7;
    const fallSpeed = height * (0.14 + rng() * 0.15);
    const py = topY + fallSpeed * edt + 0.5 * height * 0.08 * edt * edt;
    const tailLen = Math.max(16, height * 0.058 * (1 - ep * 0.35));
    const px = sx + sway;
    const ty = Math.max(topY, py - tailLen);

    const strobe = 0.55 + 0.45 * Math.sin(edt * (22 + (i % 7) * 4) + i * 3.7);
    const alpha = clamp01((1 - ep) ** 1.15 * strobe);
    if (alpha <= 0.03) continue;

    const col = i % 5 === 0 ? warmWhite : i % 7 === 0 ? rgb1 : goldRgb;
    drawSparkSegment(
      ctx,
      px,
      ty,
      px,
      py,
      col,
      alpha,
      Math.max(1.2, baseRadius * 0.015 * (1 - ep * 0.35)),
      Math.max(1.3, baseRadius * 0.016 * (1 - ep * 0.35)),
      ep < 0.22
    );

    if (i % 9 === 0 && strobe > 0.9 && ep < 0.85) {
      drawFourPointStar(
        ctx,
        px,
        py,
        baseRadius * 0.048,
        `rgba(255, 252, 230, ${(alpha * 0.92).toFixed(3)})`
      );
    }
  }
}

/**
 * Dual Concentric Neon Ring + Golden Pistil Core!
 */
function renderDoubleRing(
  ctx: CanvasRenderingContext2D,
  fw: FireworkCue,
  dt: number,
  maxLife: number,
  targetX: number,
  targetY: number,
  baseRadius: number,
  rgb1: [number, number, number],
  rgb2: [number, number, number]
) {
  const progress = clamp01(dt / maxLife);
  const goldRgb: [number, number, number] = [254, 226, 130];
  const dragK = 2.2;
  const disp = (1 - Math.exp(-dragK * dt)) / dragK;
  const prevDt = Math.max(0, dt - 0.14);
  const prevDisp = (1 - Math.exp(-dragK * prevDt)) / dragK;
  const gravity = baseRadius * 0.22;

  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * Math.PI * 2;
    const v = baseRadius * 2.55;
    const vx = Math.cos(a) * v;
    const vy = Math.sin(a) * v;
    const px = targetX + vx * disp;
    const py = targetY + vy * disp + 0.5 * gravity * dt * dt;
    const tx = targetX + vx * prevDisp;
    const ty = targetY + vy * prevDisp + 0.5 * gravity * prevDt * prevDt;
    const alpha = clamp01((1 - progress) ** 1.25 * (0.78 + 0.22 * Math.sin(dt * 26 + i)));
    if (alpha <= 0.02) continue;

    drawSparkSegment(
      ctx,
      tx,
      ty,
      px,
      py,
      rgb1,
      alpha,
      Math.max(1.8, baseRadius * 0.024 * (1 - progress * 0.35)),
      Math.max(1.9, baseRadius * 0.025 * (1 - progress * 0.32)),
      progress < 0.28
    );
  }

  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2 + 0.09;
    const v = baseRadius * 1.48;
    const vx = Math.cos(a) * v;
    const vy = Math.sin(a) * v;
    const px = targetX + vx * disp;
    const py = targetY + vy * disp + 0.5 * gravity * dt * dt;
    const tx = targetX + vx * prevDisp;
    const ty = targetY + vy * prevDisp + 0.5 * gravity * prevDt * prevDt;
    const alpha = clamp01((1 - progress) ** 1.2 * (0.8 + 0.2 * Math.cos(dt * 24 + i)));
    if (alpha <= 0.02) continue;

    drawSparkSegment(
      ctx,
      tx,
      ty,
      px,
      py,
      rgb2,
      alpha,
      Math.max(1.6, baseRadius * 0.021 * (1 - progress * 0.35)),
      Math.max(1.7, baseRadius * 0.022 * (1 - progress * 0.32)),
      progress < 0.28
    );
  }

  const rng = mulberry32(fw.seed);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + (rng() - 0.5) * 0.25;
    const v = baseRadius * (0.45 + rng() * 0.45);
    const vx = Math.cos(a) * v;
    const vy = Math.sin(a) * v;
    const px = targetX + vx * disp;
    const py = targetY + vy * disp + 0.5 * gravity * dt * dt;
    const tx = targetX + vx * prevDisp;
    const ty = targetY + vy * prevDisp + 0.5 * gravity * prevDt * prevDt;
    const alpha = clamp01((1 - progress) ** 1.3 * (0.7 + 0.3 * Math.sin(dt * 34 + i * 3)));
    if (alpha <= 0.02) continue;

    drawSparkSegment(
      ctx,
      tx,
      ty,
      px,
      py,
      goldRgb,
      alpha,
      Math.max(1.4, baseRadius * 0.018),
      Math.max(1.5, baseRadius * 0.019),
      progress < 0.34
    );
  }
}

/**
 * High-Energy Strobe-Glitter Peony: sparks strobe like concert camera bulbs!
 */
function renderStrobePeony(
  ctx: CanvasRenderingContext2D,
  fw: FireworkCue,
  dt: number,
  maxLife: number,
  targetX: number,
  targetY: number,
  baseRadius: number,
  rgb1: [number, number, number],
  rgb2: [number, number, number]
) {
  const progress = clamp01(dt / maxLife);
  const rng = mulberry32(fw.seed);
  const dragK = 2.05;
  const disp = (1 - Math.exp(-dragK * dt)) / dragK;
  const prevDt = Math.max(0, dt - 0.14);
  const prevDisp = (1 - Math.exp(-dragK * prevDt)) / dragK;
  const gravity = baseRadius * 0.3;
  const count = 114;

  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.28;
    const spd = baseRadius * (0.85 + rng() * 1.55);
    const vx = Math.cos(ang) * spd;
    const vy = Math.sin(ang) * spd;

    const px = targetX + vx * disp;
    const py = targetY + vy * disp + 0.5 * gravity * dt * dt;
    const tx = targetX + vx * prevDisp;
    const ty = targetY + vy * prevDisp + 0.5 * gravity * prevDt * prevDt;

    const phase = Math.sin(dt * (32 + (i % 5) * 7) + i * 4.3);
    const strobeOn = progress < 0.3 || phase > 0.22;
    const alpha = clamp01((1 - progress) ** 1.15 * (strobeOn ? 1 : 0.12));
    if (alpha <= 0.03) continue;

    const col = i % 3 === 0 ? rgb2 : rgb1;
    drawSparkSegment(
      ctx,
      tx,
      ty,
      px,
      py,
      col,
      alpha,
      Math.max(1.4, baseRadius * 0.02 * (1 - progress * 0.38)),
      Math.max(1.6, baseRadius * 0.022 * (1 - progress * 0.3)),
      strobeOn && phase > 0.65
    );

    if (progress > 0.28 && phase > 0.72 && i % 3 === 0) {
      drawFourPointStar(
        ctx,
        px,
        py,
        baseRadius * 0.068 * (1 - progress * 0.35),
        `rgba(255, 255, 248, ${(alpha * 0.96).toFixed(3)})`
      );
    }
  }
}

/**
 * Crossette shell: 10 thick primary comets that split mid-flight into 4 glowing mini-bursts each!
 */
function renderCrossette(
  ctx: CanvasRenderingContext2D,
  fw: FireworkCue,
  dt: number,
  maxLife: number,
  targetX: number,
  targetY: number,
  baseRadius: number,
  rgb1: [number, number, number],
  rgb2: [number, number, number]
) {
  const splitTime = 0.42;
  const rng = mulberry32(fw.seed);
  const comets = 10;
  const dragK = 1.95;
  const gravity = baseRadius * 0.32;

  for (let i = 0; i < comets; i++) {
    const ang = (i / comets) * Math.PI * 2 + (rng() - 0.5) * 0.14;
    const speed = baseRadius * (1.75 + rng() * 0.42);
    const vx = Math.cos(ang) * speed;
    const vy = Math.sin(ang) * speed;
    const col = i % 2 === 0 ? rgb1 : rgb2;

    if (dt < splitTime) {
      const disp = (1 - Math.exp(-dragK * dt)) / dragK;
      const prevDt = Math.max(0, dt - 0.12);
      const prevDisp = (1 - Math.exp(-dragK * prevDt)) / dragK;
      const px = targetX + vx * disp;
      const py = targetY + vy * disp + 0.5 * gravity * dt * dt;
      const tx = targetX + vx * prevDisp;
      const ty = targetY + vy * prevDisp + 0.5 * gravity * prevDt * prevDt;

      drawSparkSegment(
        ctx,
        tx,
        ty,
        px,
        py,
        col,
        0.96,
        Math.max(2.4, baseRadius * 0.032),
        Math.max(2.8, baseRadius * 0.032),
        dt < 0.2
      );
    } else {
      const sDisp = (1 - Math.exp(-dragK * splitTime)) / dragK;
      const sx = targetX + vx * sDisp;
      const sy = targetY + vy * sDisp + 0.5 * gravity * splitTime * splitTime;
      const sdt = dt - splitTime;
      const subLife = Math.max(0.4, maxLife - splitTime);
      const subP = clamp01(sdt / subLife);

      if (sdt < 0.22) {
        const gf = 1 - sdt / 0.22;
        drawFourPointStar(
          ctx,
          sx,
          sy,
          baseRadius * 0.14 * gf,
          `rgba(255, 255, 245, ${(gf * 0.95).toFixed(3)})`
        );
      }

      const subDrag = 2.4;
      const d1 = (1 - Math.exp(-subDrag * sdt)) / subDrag;
      const pDt = Math.max(0, sdt - 0.12);
      const d0 = (1 - Math.exp(-subDrag * pDt)) / subDrag;
      const subCol = i % 2 === 0 ? rgb2 : rgb1;

      for (let k = 0; k < 4; k++) {
        const subAng = ang + (k * Math.PI) / 2 + Math.PI / 4;
        const subSpd = baseRadius * 0.96;
        const svx = Math.cos(subAng) * subSpd;
        const svy = Math.sin(subAng) * subSpd;

        const px = sx + svx * d1;
        const py = sy + svy * d1 + 0.5 * gravity * 1.15 * sdt * sdt;
        const tx = sx + svx * d0;
        const ty = sy + svy * d0 + 0.5 * gravity * 1.15 * pDt * pDt;
        const alpha = clamp01((1 - subP) ** 1.35 * (0.75 + 0.25 * Math.sin(sdt * 30 + k * 2 + i)));
        if (alpha <= 0.03) continue;

        drawSparkSegment(
          ctx,
          tx,
          ty,
          px,
          py,
          subCol,
          alpha,
          Math.max(1.5, baseRadius * 0.02 * (1 - subP * 0.4)),
          Math.max(1.6, baseRadius * 0.022 * (1 - subP * 0.35)),
          subP < 0.22
        );
      }
    }
  }
}

/**
 * Saturn Shell: glowing peony sphere + tilted 3D neon elliptical ring!
 */
function renderSaturn(
  ctx: CanvasRenderingContext2D,
  fw: FireworkCue,
  dt: number,
  maxLife: number,
  targetX: number,
  targetY: number,
  baseRadius: number,
  rgb1: [number, number, number],
  rgb2: [number, number, number]
) {
  const progress = clamp01(dt / maxLife);
  const rng = mulberry32(fw.seed);
  const dragK = 2.25;
  const disp = (1 - Math.exp(-dragK * dt)) / dragK;
  const prevDt = Math.max(0, dt - 0.12);
  const prevDisp = (1 - Math.exp(-dragK * prevDt)) / dragK;
  const gravity = baseRadius * 0.24;

  for (let i = 0; i < 44; i++) {
    const ang = (i / 44) * Math.PI * 2 + (rng() - 0.5) * 0.25;
    const spd = baseRadius * (0.45 + rng() * 0.72);
    const vx = Math.cos(ang) * spd;
    const vy = Math.sin(ang) * spd;
    const px = targetX + vx * disp;
    const py = targetY + vy * disp + 0.5 * gravity * dt * dt;
    const tx = targetX + vx * prevDisp;
    const ty = targetY + vy * prevDisp + 0.5 * gravity * prevDt * prevDt;
    const alpha = clamp01((1 - progress) ** 1.35 * (0.76 + 0.24 * Math.sin(dt * 24 + i)));
    if (alpha <= 0.02) continue;

    drawSparkSegment(
      ctx,
      tx,
      ty,
      px,
      py,
      rgb1,
      alpha,
      Math.max(1.5, baseRadius * 0.021 * (1 - progress * 0.35)),
      Math.max(1.6, baseRadius * 0.023 * (1 - progress * 0.35)),
      progress < 0.3
    );
  }

  const tilt = (fw.seed % 2 === 0 ? 1 : -1) * 0.34;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const ringExpand = baseRadius * 2.55;
  const ellipseFlat = 0.33;

  for (let i = 0; i < 54; i++) {
    const a = (i / 54) * Math.PI * 2;
    const ex = Math.cos(a) * ringExpand;
    const ey = Math.sin(a) * ringExpand * ellipseFlat;
    const rvx = ex * cosT - ey * sinT;
    const rvy = ex * sinT + ey * cosT;

    const px = targetX + rvx * disp;
    const py = targetY + rvy * disp + 0.5 * gravity * 0.72 * dt * dt;
    const tx = targetX + rvx * prevDisp;
    const ty = targetY + rvy * prevDisp + 0.5 * gravity * 0.72 * prevDt * prevDt;
    const alpha = clamp01((1 - progress) ** 1.25 * (0.8 + 0.2 * Math.sin(dt * 28 + i * 2)));
    if (alpha <= 0.02) continue;

    drawSparkSegment(
      ctx,
      tx,
      ty,
      px,
      py,
      rgb2,
      alpha,
      Math.max(1.8, baseRadius * 0.024 * (1 - progress * 0.35)),
      Math.max(1.9, baseRadius * 0.026 * (1 - progress * 0.3)),
      progress < 0.26
    );
  }
}

/**
 * Shaped Pattern Shells: Parametric Heart or 5-Pointed Star!
 */
function renderShapedShell(
  ctx: CanvasRenderingContext2D,
  fw: FireworkCue,
  dt: number,
  maxLife: number,
  targetX: number,
  targetY: number,
  baseRadius: number,
  rgb1: [number, number, number],
  rgb2: [number, number, number]
) {
  const progress = clamp01(dt / maxLife);
  const dragK = 2.25;
  const disp = (1 - Math.exp(-dragK * dt)) / dragK;
  const prevDt = Math.max(0, dt - 0.13);
  const prevDisp = (1 - Math.exp(-dragK * prevDt)) / dragK;
  const gravity = baseRadius * 0.22;
  const isHeart = fw.style === 'heart';
  const count = isHeart ? 68 : 65;

  const starVerts: Array<[number, number]> = [];
  if (!isHeart) {
    for (let v = 0; v < 10; v++) {
      const ang = (v * Math.PI) / 5 - Math.PI / 2;
      const r = v % 2 === 0 ? 1.0 : 0.42;
      starVerts.push([Math.cos(ang) * r, Math.sin(ang) * r]);
    }
  }

  for (let i = 0; i < count; i++) {
    let nx = 0;
    let ny = 0;

    if (isHeart) {
      const u = (i / count) * Math.PI * 2;
      nx = (16 * Math.sin(u) ** 3) / 16.5;
      ny = -(13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)) / 16.5;
    } else {
      const segFloat = (i / count) * 10;
      const segIdx = Math.floor(segFloat) % 10;
      const segT = segFloat - Math.floor(segFloat);
      const [x0, y0] = starVerts[segIdx];
      const [x1, y1] = starVerts[(segIdx + 1) % 10];
      nx = lerp(x0, x1, segT);
      ny = lerp(y0, y1, segT);
    }

    const innerLayer = i % 3 === 0;
    const scaleLayer = innerLayer ? 0.62 : 1.0;
    const vScale = baseRadius * 2.35 * scaleLayer;
    const vx = nx * vScale;
    const vy = ny * vScale;

    const px = targetX + vx * disp;
    const py = targetY + vy * disp + 0.5 * gravity * dt * dt;
    const tx = targetX + vx * prevDisp;
    const ty = targetY + vy * prevDisp + 0.5 * gravity * prevDt * prevDt;
    const twinkle = 0.72 + 0.28 * Math.sin(dt * 24 + i * 2.4);
    const alpha = clamp01((1 - progress) ** 1.25 * twinkle);
    if (alpha <= 0.02) continue;

    const col = isHeart
      ? innerLayer
        ? ([254, 224, 130] as [number, number, number])
        : ([251, 113, 133] as [number, number, number])
      : innerLayer
        ? rgb2
        : rgb1;

    drawSparkSegment(
      ctx,
      tx,
      ty,
      px,
      py,
      col,
      alpha,
      Math.max(1.7, baseRadius * 0.023 * (1 - progress * 0.35)),
      Math.max(1.8, baseRadius * 0.025 * (1 - progress * 0.32)),
      progress < 0.28
    );

    if (!innerLayer && i % 6 === 0 && progress > 0.22 && progress < 0.8) {
      drawFourPointStar(
        ctx,
        px,
        py,
        baseRadius * 0.065 * (1 - progress * 0.4),
        `rgba(255, 255, 240, ${(alpha * 0.9).toFixed(3)})`
      );
    }
  }
}

export function createInteractiveShellCue(
  nx: number,
  ny: number,
  nowSec: number,
  palette: FireworkPalette,
  counter: number
): FireworkCue {
  const styles: FireworkStyle[] = [
    'ghostShell',
    'tripleCrown',
    'spiralComet',
    'doubleRing',
    'strobePeony',
    'crossette',
    'saturn',
    'confettiShower',
    'horsetail',
    'heart',
    'star',
    'kamuro',
  ];
  const c1 = palette.burstColors[counter % palette.burstColors.length];
  const c2 = palette.burstColors[(counter + 2) % palette.burstColors.length];
  return {
    id: 80000 + counter,
    launchTime: nowSec - 0.32,
    burstTime: nowSec,
    launchX: nx,
    x: nx,
    y: ny,
    style: styles[counter % styles.length],
    color: c1,
    secondaryColor: c2,
    scale: 1.15,
    seed: counter * 9719 + 42,
    hasWhistle: false,
    volume: 0,
  };
}

export function renderSingleFirework(
  ctx: CanvasRenderingContext2D,
  fw: FireworkCue,
  t: number,
  width: number,
  height: number
) {
  const maxLife =
    fw.style === 'goldCurtain'
      ? 3.6
      : fw.style === 'kamuro' || fw.style === 'horsetail'
        ? 3.25
        : fw.style === 'tripleCrown'
          ? 3.05
          : fw.style === 'brocade' || fw.style === 'willow' || fw.style === 'confettiShower'
            ? 2.85
            : fw.style === 'ghostShell' || fw.style === 'spiralComet'
              ? 2.65
              : fw.style === 'sweepingWave'
                ? 2.45
                : fw.style === 'fanMine' || fw.style === 'xCross'
                  ? 1.95
                  : fw.style === 'crossette' ||
                      fw.style === 'saturn' ||
                      fw.style === 'doubleRing' ||
                      fw.style === 'strobePeony'
                    ? 2.4
                    : fw.style === 'chrysanthemum' || fw.style === 'palm'
                      ? 2.25
                      : 2.0;

  if (t < fw.launchTime || t > fw.burstTime + maxLife) return;

  const baseRadius = Math.min(width, height) * 0.24 * fw.scale;
  const rgb1 = hexToRgb(fw.color);
  const rgb2 = hexToRgb(fw.secondaryColor);

  if (fw.style === 'xCross') {
    renderXCross(ctx, fw, t, width, height, baseRadius, rgb1, rgb2);
    return;
  }
  if (fw.style === 'fanMine') {
    renderFanMine(ctx, fw, t, width, height, baseRadius, rgb1, rgb2);
    return;
  }
  if (fw.style === 'sweepingWave') {
    renderSweepingWave(ctx, fw, t, width, height, baseRadius, rgb1, rgb2);
    return;
  }

  const launchX = fw.launchX * width;
  const launchY = height * 0.855;
  const targetX = fw.x * width;
  const targetY = fw.y * height;

  if (t < fw.burstTime) {
    const dur = Math.max(0.05, fw.burstTime - fw.launchTime);
    const u = clamp01((t - fw.launchTime) / dur);
    const easeU = 1 - (1 - u) ** 1.7;
    const isSpiral = fw.style === 'spiralComet';
    const wiggle = isSpiral
      ? Math.sin(u * 28 + fw.seed) * 14 * (1 - u * 0.35)
      : Math.sin(u * 14 + fw.seed) * 3.5;
    const rx = lerp(launchX, targetX, easeU) + wiggle;
    const ry = lerp(launchY, targetY, easeU);

    const prevU = clamp01(u - (isSpiral ? 0.14 : 0.2));
    const prevEase = 1 - (1 - prevU) ** 1.7;
    const prevWiggle = isSpiral
      ? Math.sin(prevU * 28 + fw.seed) * 14 * (1 - prevU * 0.35)
      : Math.sin(prevU * 14 + fw.seed) * 3.5;
    const px = lerp(launchX, targetX, prevEase) + prevWiggle;
    const py = lerp(launchY, targetY, prevEase);

    const grad = ctx.createLinearGradient(px, py, rx, ry);
    grad.addColorStop(0, 'rgba(255, 200, 100, 0)');
    grad.addColorStop(0.65, isSpiral ? rgba(rgb1, 0.88) : 'rgba(255, 226, 130, 0.82)');
    grad.addColorStop(1, '#ffffff');

    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(2.3, baseRadius * 0.026);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(rx, ry);
    ctx.stroke();

    // Shedding golden ember crumbs along the ascending rocket tail!
    for (let c = 1; c <= 4; c++) {
      const cu = clamp01(u - c * 0.045);
      const ce = 1 - (1 - cu) ** 1.7;
      const cx = lerp(launchX, targetX, ce) + Math.sin(cu * 32 + fw.seed + c * 2) * (c * 2.5);
      const cy = lerp(launchY, targetY, ce) + c * 2;
      ctx.fillStyle = `rgba(254, 224, 130, ${(0.65 - c * 0.13).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1.1, 2.3 - c * 0.3), 0, Math.PI * 2);
      ctx.fill();
    }

    const headGlow = ctx.createRadialGradient(rx, ry, 0, rx, ry, 15);
    headGlow.addColorStop(0, '#ffffff');
    headGlow.addColorStop(0.4, 'rgba(254, 240, 138, 0.84)');
    headGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = headGlow;
    ctx.beginPath();
    ctx.arc(rx, ry, 15, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  const dt = t - fw.burstTime;

  if (fw.style === 'goldCurtain') {
    renderGoldCurtain(ctx, fw, dt, maxLife, width, height, baseRadius, rgb1);
    return;
  }

  drawFlashAndRing(ctx, targetX, targetY, baseRadius, dt, fw.scale, rgb1, rgb2);

  if (fw.style === 'ghostShell') {
    renderGhostShell(ctx, fw, dt, maxLife, targetX, targetY, baseRadius, rgb1, rgb2);
    return;
  }
  if (fw.style === 'spiralComet') {
    renderSpiralComet(ctx, fw, dt, maxLife, targetX, targetY, baseRadius, rgb1, rgb2);
    return;
  }
  if (fw.style === 'horsetail') {
    renderHorsetail(ctx, fw, dt, maxLife, targetX, targetY, baseRadius, rgb1);
    return;
  }
  if (fw.style === 'confettiShower') {
    renderConfettiShower(ctx, fw, dt, maxLife, targetX, targetY, baseRadius, rgb1, rgb2);
    return;
  }
  if (fw.style === 'tripleCrown') {
    renderTripleCrown(ctx, fw, dt, maxLife, targetX, targetY, baseRadius, rgb1, rgb2);
    return;
  }
  if (fw.style === 'doubleRing') {
    renderDoubleRing(ctx, fw, dt, maxLife, targetX, targetY, baseRadius, rgb1, rgb2);
    return;
  }
  if (fw.style === 'strobePeony') {
    renderStrobePeony(ctx, fw, dt, maxLife, targetX, targetY, baseRadius, rgb1, rgb2);
    return;
  }
  if (fw.style === 'crossette') {
    renderCrossette(ctx, fw, dt, maxLife, targetX, targetY, baseRadius, rgb1, rgb2);
    return;
  }
  if (fw.style === 'saturn') {
    renderSaturn(ctx, fw, dt, maxLife, targetX, targetY, baseRadius, rgb1, rgb2);
    return;
  }
  if (fw.style === 'heart' || fw.style === 'star') {
    renderShapedShell(ctx, fw, dt, maxLife, targetX, targetY, baseRadius, rgb1, rgb2);
    return;
  }

  const progress = clamp01(dt / maxLife);
  const rng = mulberry32(fw.seed);
  const isKamuro = fw.style === 'kamuro';
  const isBrocade = fw.style === 'brocade';

  const count = isKamuro
    ? 136
    : isBrocade
      ? 100
      : fw.style === 'palm'
        ? 26
        : fw.style === 'ring'
          ? 72
          : fw.style === 'willow'
            ? 84
            : fw.style === 'chrysanthemum'
              ? 104
              : 88;

  const gravity = isKamuro
    ? baseRadius * 0.44
    : isBrocade
      ? baseRadius * 0.66
      : fw.style === 'willow'
        ? baseRadius * 0.58
        : fw.style === 'palm'
          ? baseRadius * 0.48
          : fw.style === 'ring'
            ? baseRadius * 0.2
            : baseRadius * 0.34;

  const dragK = isKamuro
    ? 1.55
    : isBrocade
      ? 1.65
      : fw.style === 'willow'
        ? 1.75
        : fw.style === 'palm'
          ? 1.9
          : 2.2;
  const dispFactor = (1 - Math.exp(-dragK * dt)) / dragK;
  const trailBack = isKamuro
    ? 0.34
    : isBrocade
      ? 0.3
      : fw.style === 'willow'
        ? 0.28
        : fw.style === 'palm'
          ? 0.24
          : fw.style === 'chrysanthemum'
            ? 0.17
            : 0.11;
  const prevDt = Math.max(0, dt - trailBack);
  const prevDisp = (1 - Math.exp(-dragK * prevDt)) / dragK;

  const goldRgb: [number, number, number] = [254, 220, 120];
  const silverRgb: [number, number, number] = [248, 250, 252];

  for (let i = 0; i < count; i++) {
    const baseAngle = (i / count) * Math.PI * 2;
    const angleJitter = fw.style === 'ring' ? 0.025 : fw.style === 'palm' ? 0.14 : 0.26;
    const angle = baseAngle + (rng() - 0.5) * angleJitter;

    let speedScale = 0.42 + rng() * 0.68;
    let useSecondary = i % 3 === 0;
    if (fw.style === 'ring') {
      const inner = i % 2 === 1;
      speedScale = inner ? 0.56 : 1.05;
      useSecondary = inner;
    } else if (isKamuro) {
      speedScale = 0.36 + rng() * 0.78;
      useSecondary = i % 5 === 0;
    } else if (isBrocade) {
      speedScale = 0.62 + rng() * 0.52;
      useSecondary = i % 4 === 0;
    } else if (fw.style === 'willow') {
      speedScale = 0.58 + rng() * 0.52;
      useSecondary = i % 4 === 0;
    } else if (fw.style === 'palm') {
      speedScale = 0.85 + rng() * 0.28;
      useSecondary = i % 2 === 0;
    }

    const v0 = baseRadius * (isKamuro ? 2.15 : 2.3) * speedScale;
    const vx = Math.cos(angle) * v0;
    const vy = Math.sin(angle) * v0;

    const px = targetX + vx * dispFactor;
    const py = targetY + vy * dispFactor + 0.5 * gravity * dt * dt;
    const tx = targetX + vx * prevDisp;
    const ty = targetY + vy * prevDisp + 0.5 * gravity * prevDt * prevDt;

    const lifeFade = (1 - progress) ** (isKamuro || isBrocade || fw.style === 'willow' ? 1.06 : 1.38);
    const sparkle =
      fw.style === 'crackle' && progress > 0.44
        ? Math.sin(dt * 48 + i * 7.3) > 0.15
          ? 1.45
          : 0.14
        : isKamuro && progress > 0.5
          ? 0.6 + 0.4 * Math.sin(dt * 30 + i * 4.7)
          : 0.72 + 0.28 * Math.sin(dt * 20 + i * 3.1);

    const alpha = clamp01(lifeFade * sparkle);
    if (alpha <= 0.02) continue;

    const col = isKamuro
      ? i % 4 === 0
        ? silverRgb
        : goldRgb
      : isBrocade
        ? progress > 0.2
          ? goldRgb
          : rgb1
        : (fw.style === 'willow' || fw.style === 'palm') && progress > 0.3
          ? goldRgb
          : useSecondary
            ? rgb2
            : rgb1;

    const widthScale = isBrocade
      ? 0.03
      : isKamuro
        ? 0.02
        : fw.style === 'palm'
          ? 0.032
          : fw.style === 'willow'
            ? 0.019
            : 0.023;
    const lineW = Math.max(1.3, baseRadius * widthScale * (1 - progress * 0.4));
    const headR = Math.max(
      1.5,
      baseRadius * (isBrocade || fw.style === 'palm' ? 0.03 : 0.022) * (1 - progress * 0.32)
    );

    drawSparkSegment(ctx, tx, ty, px, py, col, alpha, lineW, headR, progress < 0.3);

    if (
      (fw.style === 'crackle' || fw.style === 'chrysanthemum' || isKamuro || isBrocade) &&
      progress > 0.42 &&
      progress < 0.9 &&
      i % 5 === 0 &&
      Math.sin(dt * 34 + i * 5.7) > 0.46
    ) {
      drawFourPointStar(
        ctx,
        px,
        py,
        headR * 3.5,
        `rgba(255, 252, 225, ${(alpha * 0.92).toFixed(3)})`
      );
    }
  }
}

export function renderTextFirework(
  ctx: CanvasRenderingContext2D,
  cue: TextFireworkCue,
  t: number,
  width: number,
  height: number
) {
  const waveSpan = 0.44;
  const totalLife = cue.holdDuration;
  if (t < cue.launchTime || t > cue.burstTime + waveSpan + totalLife) return;

  const centerX = width * 0.5;
  const centerY = height * cue.y;
  const rgb1 = hexToRgb(cue.color);
  const rgb2 = hexToRgb(cue.secondaryColor);
  const goldRgb: [number, number, number] = [254, 226, 128];

  const cloud = sampleTextFirework(cue.text);

  const maxBoxW = width * cue.maxWidthRatio;
  const maxBoxH = height * (cloud.lines.length > 1 ? 0.25 : 0.17);
  let boxW = maxBoxW;
  let boxH = boxW / cloud.aspect;
  if (boxH > maxBoxH) {
    boxH = maxBoxH;
    boxW = boxH * cloud.aspect;
  }

  // Luminous atmospheric ember aura framing the burning name in the night sky!
  const overallDt = t - cue.burstTime;
  if (overallDt >= 0 && overallDt < totalLife) {
    const auraP = clamp01(overallDt / totalLife);
    const auraAlpha = Math.sin(clamp01(overallDt / 0.45) * (Math.PI / 2)) *
      (auraP > 0.72 ? 1 - (auraP - 0.72) / 0.28 : 1) *
      0.26;
    const auraR = Math.max(boxW * 0.65, boxH * 1.35);
    const aura = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, auraR);
    aura.addColorStop(0, rgba(rgb1, auraAlpha));
    aura.addColorStop(0.5, rgba(rgb2, auraAlpha * 0.42));
    aura.addColorStop(1, rgba(rgb1, 0));
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.ellipse(centerX, centerY, auraR, Math.max(36, boxH * 1.15), 0, 0, Math.PI * 2);
    ctx.fill();

    if (overallDt < 0.45) {
      drawAnamorphicFlare(
        ctx,
        centerX,
        centerY,
        Math.min(width * 0.48, boxW * 0.72),
        (1 - overallDt / 0.45) * 0.72,
        rgb1
      );
    }
  }

  // 7 choreographed sky-writing launch rockets fanning out across the name!
  const rocketCount = 7;
  for (let r = 0; r < rocketCount; r++) {
    const uSlot = r / (rocketCount - 1);
    const rocketBurst = cue.burstTime + uSlot * waveSpan;
    const rocketLaunch = cue.launchTime + uSlot * 0.16;

    if (t >= rocketLaunch && t < rocketBurst) {
      const dur = Math.max(0.05, rocketBurst - rocketLaunch);
      const u = clamp01((t - rocketLaunch) / dur);
      const easeU = 1 - (1 - u) ** 1.75;
      const prevU = clamp01(u - 0.2);
      const prevEase = 1 - (1 - prevU) ** 1.75;

      const lx = width * lerp(0.24, 0.76, uSlot);
      const ly = height * 0.855;
      const tx = centerX + (uSlot - 0.5) * boxW * 0.94;
      const ty = centerY;

      const arcX = Math.sin(u * Math.PI) * (uSlot - 0.5) * 34;
      const rx = lerp(lx, tx, easeU) + arcX;
      const ry = lerp(ly, ty, easeU);
      const px = lerp(lx, tx, prevEase);
      const py = lerp(ly, ty, prevEase);

      const g = ctx.createLinearGradient(px, py, rx, ry);
      g.addColorStop(0, 'rgba(254, 215, 110, 0)');
      g.addColorStop(0.55, 'rgba(254, 226, 138, 0.85)');
      g.addColorStop(1, '#ffffff');
      ctx.strokeStyle = g;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(rx, ry);
      ctx.stroke();

      drawFourPointStar(ctx, rx, ry, 8.8, '#fffbeb');
    }

    const rdt = t - rocketBurst;
    if (rdt >= 0 && rdt < 0.75) {
      const bx = centerX + (uSlot - 0.5) * boxW * 0.94;
      const by = centerY;
      const f = (1 - rdt / 0.75) ** 1.9;
      const rad = Math.max(boxH * 0.95, 78) * (0.45 + (1 - f) * 0.95);

      const bloom = ctx.createRadialGradient(bx, by, 0, bx, by, rad);
      bloom.addColorStop(0, `rgba(255, 255, 248, ${(f * 0.88).toFixed(3)})`);
      bloom.addColorStop(0.32, rgba(r % 2 === 0 ? rgb1 : rgb2, f * 0.46));
      bloom.addColorStop(0.7, rgba(goldRgb, f * 0.16));
      bloom.addColorStop(1, rgba(rgb1, 0));
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(bx, by, rad, 0, Math.PI * 2);
      ctx.fill();

      if (rdt < 0.34) {
        const rp = easeOutQuart(rdt / 0.34);
        ctx.strokeStyle = rgba(rgb1, (1 - rdt / 0.34) * 0.65);
        ctx.lineWidth = Math.max(1.4, 3.4 * (1 - rp));
        ctx.beginPath();
        ctx.arc(bx, by, rad * 0.82 * rp, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  const baseSpark = Math.max(1.8, Math.min(width, height) * 0.0048);

  for (let i = 0; i < cloud.points.length; i++) {
    const pt = cloud.points[i];
    const localBurst = cue.burstTime + pt.letterU * waveSpan;
    const dt = t - localBurst;
    if (dt < 0 || dt > totalLife) continue;

    const progress = clamp01(dt / totalLife);
    const clusterX = centerX + (Math.round(pt.letterU * 6) - 3) * (boxW * 0.15);
    const targetX = centerX + pt.nx * boxW;
    const targetY = centerY + pt.ny * boxH;

    const expand = easeOutQuart(clamp01(dt / 0.34));
    const fadeOut = progress > 0.72 ? 1 - (progress - 0.72) / 0.28 : 1;
    const gentleDroop = Math.max(0, dt - 0.28) ** 1.38 * (height * 0.009);

    const lateScatter = progress > 0.68 ? (progress - 0.68) * 44 : 0;
    const ang = pt.seed * Math.PI * 2;

    const x =
      lerp(clusterX, targetX, expand) + Math.cos(ang) * lateScatter * (0.35 + pt.seed);
    const y =
      lerp(centerY, targetY, expand) +
      gentleDroop * (0.85 + pt.seed * 0.45) +
      Math.sin(ang) * lateScatter * 0.55;

    const twinkle = 0.58 + 0.42 * Math.sin(dt * (16 + pt.seed * 18) + i * 2.1);
    const alpha = clamp01(fadeOut * twinkle);
    if (alpha <= 0.03) continue;

    const col = pt.lineIndex % 2 === 1 || i % 5 === 0 ? rgb2 : rgb1;

    // Shimmering champagne gold embers weeping gently down from edge letters
    if (pt.isEdge && dt > 0.2 && i % 3 === 0) {
      const tearPhase = (dt * 1.15 + pt.seed * 2.4) % 1;
      const tearLen = (15 + pt.seed * 28) * (1 - progress * 0.35);
      const tx = x + Math.sin(tearPhase * 5 + i) * 3.5;
      const ty = y + tearPhase * tearLen;
      const tg = ctx.createLinearGradient(x, y, tx, ty);
      tg.addColorStop(0, rgba(goldRgb, alpha * (1 - tearPhase) * 0.78));
      tg.addColorStop(1, rgba(goldRgb, 0));
      ctx.strokeStyle = tg;
      ctx.lineWidth = Math.max(1, baseSpark * 0.68);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }

    const auraR = baseSpark * (pt.isEdge ? 2.6 : 2.05);
    ctx.fillStyle = rgba(col, alpha * (pt.isEdge ? 0.54 : 0.36));
    ctx.beginPath();
    ctx.arc(x, y, auraR, 0, Math.PI * 2);
    ctx.fill();

    const coreR = baseSpark * (pt.isEdge ? 1.15 : 0.88) * (0.78 + twinkle * 0.42);
    if (pt.isEdge && twinkle > 0.88 && i % 4 === 0) {
      drawFourPointStar(
        ctx,
        x,
        y,
        coreR * 3.3,
        `rgba(255, 255, 252, ${alpha.toFixed(3)})`
      );
    } else {
      ctx.fillStyle =
        dt < 0.28 || (pt.isEdge && twinkle > 0.72)
          ? `rgba(255, 255, 250, ${alpha.toFixed(3)})`
          : rgba(col, alpha);
      ctx.beginPath();
      ctx.arc(x, y, coreR, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function renderAllFireworks(
  ctx: CanvasRenderingContext2D,
  t: number,
  width: number,
  height: number,
  fireworks: FireworkCue[],
  textFireworks: TextFireworkCue[],
  palette: FireworkPalette,
  totalDuration: number
) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (const fw of fireworks) {
    renderSingleFirework(ctx, fw, t, width, height);
  }

  for (const tfw of textFireworks) {
    renderTextFirework(ctx, tfw, t, width, height);
  }

  // Endless championship celebration loop after the finale!
  if (t > totalDuration - 0.5) {
    const loopStart = Math.floor(Math.max(0, t - totalDuration) / 1.1);
    const styles: FireworkStyle[] = [
      'tripleCrown',
      'ghostShell',
      'spiralComet',
      'xCross',
      'doubleRing',
      'kamuro',
      'crossette',
      'strobePeony',
      'saturn',
      'horsetail',
      'heart',
      'star',
      'sweepingWave',
      'goldCurtain',
      'confettiShower',
      'fanMine',
    ];
    for (let slot = Math.max(0, loopStart - 2); slot <= loopStart + 2; slot++) {
      const burstTime = totalDuration + 0.35 + slot * 1.1;
      const rng = mulberry32(99173 + slot * 7919);
      const col1 = palette.burstColors[slot % palette.burstColors.length];
      const col2 = palette.burstColors[(slot + 2) % palette.burstColors.length];
      const style = styles[slot % styles.length];
      const ambientCue: FireworkCue = {
        id: 10000 + slot,
        launchTime:
          burstTime -
          (style === 'fanMine' || style === 'sweepingWave' || style === 'xCross'
            ? 0.25
            : 0.65),
        burstTime,
        launchX: 0.14 + rng() * 0.72,
        x:
          style === 'fanMine' ||
          style === 'sweepingWave' ||
          style === 'goldCurtain' ||
          style === 'xCross'
            ? 0.5
            : 0.14 + rng() * 0.72,
        y:
          style === 'fanMine' || style === 'xCross'
            ? 0.39
            : style === 'goldCurtain'
              ? 0.15
              : 0.14 + rng() * 0.24,
        style,
        color: col1,
        secondaryColor: col2,
        scale: 0.96 + rng() * 0.38,
        seed: 55000 + slot * 131,
        hasWhistle: false,
        volume: 0.3,
      };
      renderSingleFirework(ctx, ambientCue, t, width, height);
    }
  }

  ctx.restore();
}
