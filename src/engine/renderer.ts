import type { GreetingConfig } from '../core/state';
import { PALETTES } from '../data/versions';
import { renderShowCards } from './cards';
import { computeCameraImpact, renderAllFireworks } from './fireworks';
import { mulberry32 } from './prng';
import { renderFloatingLanterns, renderPinoyStreet } from './streetScene';
import type { ShowTimeline } from './timeline';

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
  for (let i = 0; i < 95; i++) {
    stars.push({
      x: rng(),
      y: rng() * 0.7,
      r: 0.7 + rng() * 1.7,
      phase: rng() * Math.PI * 2,
      speed: 1.5 + rng() * 3.8,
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

  const scale = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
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
    // Silky long-exposure persistence fade (destination-out keeps sky crisp & dark!)
    buf.ctx.save();
    buf.ctx.globalCompositeOperation = 'destination-out';
    buf.ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    buf.ctx.fillRect(0, 0, width, height);
    buf.ctx.restore();
  }

  buf.lastT = t;
  return buf;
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
) {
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
  } else {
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
  }
}

export function renderShowFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  config: GreetingConfig,
  timeline: ShowTimeline,
  t: number
) {
  const palette = PALETTES[config.palette];
  const impact = computeCameraImpact(t, timeline.fireworks, timeline.textFireworks);

  ctx.save();

  // 1. Deep tropical midnight sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, palette.skyTop);
  skyGrad.addColorStop(0.55, palette.skyMid);
  skyGrad.addColorStop(1, palette.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle camera shake on huge midnight/sky-name shell impacts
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
      Math.max(width, height) * 0.72
    );
    wash.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(impact.flash * 0.2).toFixed(3)})`);
    wash.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = wash;
    ctx.fillRect(-12, -12, width + 24, height + 24);
  }

  // 2. Twinkling night stars + glowing rising Pinoy sky lanterns!
  for (const s of STAR_FIELD) {
    const twinkle = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
    ctx.fillStyle = `rgba(255, 252, 235, ${twinkle.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  renderFloatingLanterns(ctx, width, height, t);

  // 3. PyroMusical 8-shell fireworks & sky-writing name bursts with silky persistence trails
  drawFireworksWithTrails(
    ctx,
    width,
    height,
    t,
    timeline.fireworks,
    timeline.textFireworks,
    palette,
    timeline.totalDuration,
    'show'
  );

  // 4. Pinoy neighborhood street (parols, fairy lights, fountain, sparklers, videoke, jumping crowd)
  renderPinoyStreet(ctx, {
    width,
    height,
    t,
    timeline,
    skyFlash: impact.flash,
  });

  // 5. Synchronized show acts (Countdown, Name sky, Hirit, 2026 Video Clips, Message, Finale)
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
  skyGrad.addColorStop(0.58, palette.skyMid);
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

  renderFloatingLanterns(ctx, width, height, ambientT);

  drawFireworksWithTrails(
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
    skyFlash: 0.16,
  });
}
