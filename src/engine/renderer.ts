import type { GreetingConfig } from '../core/state';
import { PALETTES } from '../data/versions';
import { renderShowCards } from './cards';
import { computeCameraImpact, renderAllFireworks } from './fireworks';
import { mulberry32 } from './prng';
import {
  renderConcertLaserShow,
  renderConcertSpotlights,
  renderFloatingLanterns,
  renderPinoyStreet,
} from './streetScene';
import type { FireworkCue, ShowTimeline } from './timeline';

interface StarPoint {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
}

const STAR_FIELD: StarPoint[] = (() => {
  const rng = mulberry32(20270101);
  const stars: StarPoint[] = [];
  for (let i = 0; i < 115; i++) {
    stars.push({
      x: rng(),
      y: rng() * 0.68,
      r: 0.65 + rng() * 1.75,
      phase: rng() * Math.PI * 2,
      speed: 1.5 + rng() * 4.0,
    });
  }
  return stars;
})();

interface TrailBuffer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  cssW: number;
  cssH: number;
  scale: number;
  lastT: number;
  mode: 'show' | 'cover';
}

const trailBuffers = new WeakMap<CanvasRenderingContext2D, TrailBuffer>();

function getOrCreateTrailBuffer(
  targetCtx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  mode: 'show' | 'cover'
): TrailBuffer | null {
  if (typeof document === 'undefined' || typeof targetCtx.drawImage !== 'function') {
    return null;
  }

  // Match the target canvas resolution (supports adaptive quality scaling in the player)
  const targetCanvas = (targetCtx as CanvasRenderingContext2D & { canvas?: HTMLCanvasElement })
    .canvas;
  const fallbackScale = Math.min(
    2,
    typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
  );
  const scale =
    targetCanvas && targetCanvas.width > 0 && width > 0
      ? Math.max(0.5, Math.min(2, targetCanvas.width / width))
      : fallbackScale;
  const pixelW = Math.max(1, Math.round(width * scale));
  const pixelH = Math.max(1, Math.round(height * scale));

  let buf = trailBuffers.get(targetCtx);
  let mustReset = false;

  if (!buf) {
    const canvas = document.createElement('canvas');
    canvas.width = pixelW;
    canvas.height = pixelH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    buf = {
      canvas,
      ctx,
      cssW: width,
      cssH: height,
      scale,
      lastT: t,
      mode,
    };
    trailBuffers.set(targetCtx, buf);
    mustReset = true;
  } else {
    if (
      buf.canvas.width !== pixelW ||
      buf.canvas.height !== pixelH ||
      buf.mode !== mode ||
      t < buf.lastT - 0.001 ||
      t - buf.lastT > 0.35
    ) {
      buf.canvas.width = pixelW;
      buf.canvas.height = pixelH;
      buf.cssW = width;
      buf.cssH = height;
      buf.scale = scale;
      buf.mode = mode;
      mustReset = true;
    }
  }

  buf.ctx.setTransform(scale, 0, 0, scale, 0, 0);
  if (mustReset) {
    buf.ctx.clearRect(0, 0, width, height);
  } else {
    // Frame-rate independent long-exposure fade: identical trail length at 30, 60 or 120 Hz
    const frameDt = Math.max(0, t - buf.lastT);
    const fade = Math.min(0.9, 1 - Math.pow(1 - 0.21, frameDt * 60));
    if (fade > 0.002) {
      buf.ctx.save();
      buf.ctx.globalCompositeOperation = 'destination-out';
      buf.ctx.fillStyle = `rgba(0, 0, 0, ${fade.toFixed(3)})`;
      buf.ctx.fillRect(0, 0, width, height);
      buf.ctx.restore();
    }
  }

  buf.lastT = t;
  return buf;
}

function drawShootingStar(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number
) {
  const cycle = t % 6.4;
  if (cycle > 0.82) return;
  const u = cycle / 0.82;
  const seed = Math.floor(t / 6.4);
  const startX = width * (0.14 + ((seed * 37) % 62) / 100);
  const startY = height * (0.06 + ((seed * 19) % 18) / 100);
  const dx = width * 0.24 * (seed % 2 === 0 ? 1 : -1);
  const dy = height * 0.13;

  const hx = startX + dx * u;
  const hy = startY + dy * u;
  const tailU = Math.max(0, u - 0.28);
  const tx = startX + dx * tailU;
  const ty = startY + dy * tailU;
  const alpha = Math.sin(u * Math.PI) * 0.82;

  ctx.save();
  const g = ctx.createLinearGradient(tx, ty, hx, hy);
  g.addColorStop(0, 'rgba(255, 255, 255, 0)');
  g.addColorStop(1, `rgba(255, 252, 235, ${alpha.toFixed(3)})`);
  ctx.strokeStyle = g;
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.restore();
}

function drawFireworksWithTrails(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  fireworks: ShowTimeline['fireworks'],
  textFireworks: ShowTimeline['textFireworks'],
  palette: (typeof PALETTES)[keyof typeof PALETTES],
  totalDuration: number,
  mode: 'show' | 'cover'
): HTMLCanvasElement | null {
  const trailBuf = getOrCreateTrailBuffer(ctx, width, height, t, mode);
  if (trailBuf) {
    renderAllFireworks(
      trailBuf.ctx,
      t,
      width,
      height,
      fireworks,
      textFireworks,
      palette,
      totalDuration
    );
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(trailBuf.canvas, 0, 0, width, height);
    ctx.restore();
    return trailBuf.canvas;
  }

  renderAllFireworks(
    ctx,
    t,
    width,
    height,
    fireworks,
    textFireworks,
    palette,
    totalDuration
  );
  return null;
}

export function renderShowFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  config: GreetingConfig,
  timeline: ShowTimeline,
  t: number,
  extraBursts?: FireworkCue[]
) {
  const palette = PALETTES[config.palette];
  const allBursts =
    extraBursts && extraBursts.length > 0
      ? [...timeline.fireworks, ...extraBursts]
      : timeline.fireworks;
  const impact = computeCameraImpact(t, allBursts, timeline.textFireworks);

  ctx.save();

  // 1. Deep tropical Manila Bay midnight sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, palette.skyTop);
  skyGrad.addColorStop(0.52, palette.skyMid);
  skyGrad.addColorStop(1, palette.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle upper-sky cosmic twilight glow
  const nebula = ctx.createRadialGradient(
    width * 0.5,
    height * 0.16,
    0,
    width * 0.5,
    height * 0.16,
    Math.max(width, height) * 0.58
  );
  nebula.addColorStop(0, 'rgba(99, 102, 241, 0.12)');
  nebula.addColorStop(0.6, 'rgba(236, 72, 153, 0.05)');
  nebula.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = nebula;
  ctx.fillRect(0, 0, width, height * 0.72);

  // Subtle camera shake on huge Midnight / Triple Crown / Sky-Name shell impacts
  if (Math.abs(impact.shakeX) > 0.05 || Math.abs(impact.shakeY) > 0.05) {
    ctx.translate(impact.shakeX, impact.shakeY);
  }

  // Colored atmospheric sky flash wash matching exploding shells!
  if (impact.flash > 0.02) {
    const [r, g, b] = impact.tintRgb;
    const wash = ctx.createRadialGradient(
      width * 0.5,
      height * 0.28,
      0,
      width * 0.5,
      height * 0.28,
      Math.max(width, height) * 0.76
    );
    wash.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(impact.flash * 0.24).toFixed(3)})`);
    wash.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = wash;
    ctx.fillRect(-12, -12, width + 24, height + 24);
  }

  // 2. Twinkling night stars, shooting star, BPM-synced MOA concert searchlights & lasers!
  for (const s of STAR_FIELD) {
    const twinkle = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
    ctx.fillStyle = `rgba(255, 252, 235, ${twinkle.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  drawShootingStar(ctx, width, height, t);

  const isConcertPeak =
    t >= timeline.midnightTime &&
    (t < timeline.acts.countdown.end + 1.5 ||
      (t >= timeline.acts.pyroDrop.start && t <= timeline.acts.pyroDrop.end) ||
      t >= timeline.acts.finale.start);

  renderConcertSpotlights(
    ctx,
    width,
    height,
    t,
    timeline.bpm,
    impact.tintRgb,
    isConcertPeak ? 1.05 : impact.flash * 0.72
  );

  renderConcertLaserShow(
    ctx,
    width,
    height,
    t,
    timeline.bpm,
    isConcertPeak ? 0.92 : impact.flash * 0.5,
    impact.tintRgb
  );

  renderFloatingLanterns(ctx, width, height, t);

  // 3. Championship 18-shell PyroMusical fireworks & sky-writing name bursts with silky persistence trails
  const mirrorCanvas = drawFireworksWithTrails(
    ctx,
    width,
    height,
    t,
    allBursts,
    timeline.textFireworks,
    palette,
    timeline.totalDuration,
    'show'
  );

  // 4. Manila Bay MOA Eye + Pinoy Seaside + LIVE MIRRORED WATER REFLECTION + BPM Horizon Beat Bars
  renderPinoyStreet(ctx, {
    width,
    height,
    t,
    timeline,
    skyFlash: impact.flash,
    tintRgb: impact.tintRgb,
    fireworksMirrorCanvas: mirrorCanvas,
  });

  // 5. Synchronized show acts (Countdown, Name sky, Hirit, PyroDrop, Message, Finale)
  renderShowCards(ctx, config, timeline, t, width, height);

  ctx.restore();
}

export function renderCoverFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  config: GreetingConfig,
  timeline: ShowTimeline,
  ambientT: number
) {
  const palette = PALETTES[config.palette];
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, palette.skyTop);
  skyGrad.addColorStop(0.55, palette.skyMid);
  skyGrad.addColorStop(1, palette.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  for (const s of STAR_FIELD) {
    const twinkle = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(ambientT * s.speed + s.phase));
    ctx.fillStyle = `rgba(255, 252, 235, ${twinkle.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  drawShootingStar(ctx, width, height, ambientT);

  renderConcertSpotlights(
    ctx,
    width,
    height,
    ambientT,
    timeline.bpm,
    [254, 224, 128],
    0.42
  );

  renderConcertLaserShow(
    ctx,
    width,
    height,
    ambientT,
    timeline.bpm,
    0.34,
    [254, 224, 128]
  );

  renderFloatingLanterns(ctx, width, height, ambientT);

  const mirrorCanvas = drawFireworksWithTrails(
    ctx,
    width,
    height,
    timeline.totalDuration + (ambientT % 24),
    [],
    [],
    palette,
    timeline.totalDuration,
    'cover'
  );

  renderPinoyStreet(ctx, {
    width,
    height,
    t: ambientT,
    timeline,
    skyFlash: 0.22,
    fireworksMirrorCanvas: mirrorCanvas,
  });
}
