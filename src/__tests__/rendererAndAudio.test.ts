import { describe, expect, it } from 'vitest';
import { scheduleShowAudio } from '../audio/synth';
import { createDefaultConfig, sanitizeGreetingConfig } from '../core/state';
import { renderCoverFrame, renderShowFrame } from '../engine/renderer';
import { buildShowTimeline } from '../engine/timeline';

function createMockCanvasContext() {
  let saveDepth = 0;
  let drawOps = 0;
  const nanErrors: string[] = [];
  const drawnTexts: string[] = [];

  const checkFinite = (fn: string, args: unknown[]) => {
    for (const a of args) {
      if (typeof a === 'number' && !Number.isFinite(a)) {
        nanErrors.push(`${fn}(${args.join(', ')})`);
      }
    }
  };

  const gradientStub = {
    addColorStop: (_offset: number, _color: string) => {},
  };

  const ctx = {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    font: '16px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    shadowColor: 'transparent',
    shadowBlur: 0,
    save() {
      saveDepth++;
    },
    restore() {
      saveDepth--;
    },
    translate(x: number, y: number) {
      checkFinite('translate', [x, y]);
    },
    rotate(a: number) {
      checkFinite('rotate', [a]);
    },
    scale(x: number, y: number) {
      checkFinite('scale', [x, y]);
    },
    beginPath() {},
    closePath() {},
    clip() {},
    moveTo(x: number, y: number) {
      checkFinite('moveTo', [x, y]);
    },
    lineTo(x: number, y: number) {
      checkFinite('lineTo', [x, y]);
    },
    quadraticCurveTo(a: number, b: number, c: number, d: number) {
      checkFinite('quadraticCurveTo', [a, b, c, d]);
    },
    arc(x: number, y: number, r: number, s: number, e: number) {
      checkFinite('arc', [x, y, r, s, e]);
    },
    ellipse(x: number, y: number, rx: number, ry: number, rot: number, s: number, e: number) {
      checkFinite('ellipse', [x, y, rx, ry, rot, s, e]);
    },
    rect(x: number, y: number, w: number, h: number) {
      checkFinite('rect', [x, y, w, h]);
    },
    roundRect(x: number, y: number, w: number, h: number, r?: number) {
      checkFinite('roundRect', [x, y, w, h, r ?? 0]);
    },
    fillRect(x: number, y: number, w: number, h: number) {
      checkFinite('fillRect', [x, y, w, h]);
      drawOps++;
    },
    strokeRect(x: number, y: number, w: number, h: number) {
      checkFinite('strokeRect', [x, y, w, h]);
      drawOps++;
    },
    fill() {
      drawOps++;
    },
    stroke() {
      drawOps++;
    },
    setLineDash(_seg: number[]) {},
    fillText(text: string, x: number, y: number, maxW?: number) {
      drawnTexts.push(text);
      checkFinite('fillText', [x, y, ...(maxW !== undefined ? [maxW] : [])]);
      drawOps++;
    },
    strokeText(text: string, x: number, y: number, maxW?: number) {
      drawnTexts.push(text);
      checkFinite('strokeText', [x, y, ...(maxW !== undefined ? [maxW] : [])]);
      drawOps++;
    },
    measureText(text: string) {
      return { width: text.length * 9 };
    },
    createLinearGradient(x0: number, y0: number, x1: number, y1: number) {
      checkFinite('createLinearGradient', [x0, y0, x1, y1]);
      return gradientStub;
    },
    createRadialGradient(
      x0: number,
      y0: number,
      r0: number,
      x1: number,
      y1: number,
      r1: number
    ) {
      checkFinite('createRadialGradient', [x0, y0, r0, x1, y1, r1]);
      return gradientStub;
    },
  };

  return {
    ctx: ctx as unknown as CanvasRenderingContext2D,
    getSaveDepth: () => saveDepth,
    getDrawOps: () => drawOps,
    getNanErrors: () => nanErrors,
    getDrawnTexts: () => drawnTexts,
  };
}

function createMockAudioContext() {
  const paramErrors: string[] = [];
  let scheduledSources = 0;

  const makeParam = (name: string) => ({
    value: 0,
    setValueAtTime(v: number, t: number) {
      if (!Number.isFinite(v) || !Number.isFinite(t) || t < 0) {
        paramErrors.push(`${name}.setValueAtTime(${v}, ${t})`);
      }
    },
    linearRampToValueAtTime(v: number, t: number) {
      if (!Number.isFinite(v) || !Number.isFinite(t) || t < 0) {
        paramErrors.push(`${name}.linearRamp(${v}, ${t})`);
      }
    },
    exponentialRampToValueAtTime(v: number, t: number) {
      if (!Number.isFinite(v) || v <= 0 || !Number.isFinite(t) || t < 0) {
        paramErrors.push(`${name}.expRamp(${v}, ${t})`);
      }
    },
  });

  const nodeBase = () => ({
    connect() {
      return this;
    },
  });

  const ctx = {
    sampleRate: 48000,
    destination: nodeBase(),
    createBuffer(channels: number, length: number, sampleRate: number) {
      const chData = Array.from({ length: channels }, () => new Float32Array(length));
      return {
        sampleRate,
        length,
        numberOfChannels: channels,
        getChannelData: (c: number) => chData[c],
      };
    },
    createGain() {
      return { ...nodeBase(), gain: makeParam('gain') };
    },
    createDynamicsCompressor() {
      return {
        ...nodeBase(),
        threshold: makeParam('threshold'),
        knee: makeParam('knee'),
        ratio: makeParam('ratio'),
        attack: makeParam('attack'),
        release: makeParam('release'),
      };
    },
    createBiquadFilter() {
      return {
        ...nodeBase(),
        type: 'lowpass',
        frequency: makeParam('frequency'),
        Q: makeParam('Q'),
      };
    },
    createStereoPanner() {
      return { ...nodeBase(), pan: makeParam('pan') };
    },
    createOscillator() {
      return {
        ...nodeBase(),
        type: 'sine',
        frequency: makeParam('oscFreq'),
        start(t = 0) {
          if (t < 0) paramErrors.push(`osc.start(${t})`);
          scheduledSources++;
        },
        stop(t = 0) {
          if (t < 0) paramErrors.push(`osc.stop(${t})`);
        },
      };
    },
    createBufferSource() {
      return {
        ...nodeBase(),
        buffer: null,
        start(t = 0) {
          if (t < 0) paramErrors.push(`buf.start(${t})`);
          scheduledSources++;
        },
        stop(t = 0) {
          if (t < 0) paramErrors.push(`buf.stop(${t})`);
        },
      };
    },
  };

  return {
    ctx: ctx as unknown as BaseAudioContext,
    getParamErrors: () => paramErrors,
    getScheduledSources: () => scheduledSources,
  };
}

describe('Canvas renderer, 8-shell PyroMusical engine, banner-free guarantee & Web Audio', () => {
  it('renders every act and every PyroMusical shell style with zero banners, balanced save/restore, and zero NaN coords', () => {
    const cfg = sanitizeGreetingConfig({
      ...createDefaultConfig('pamilya'),
      to: 'Ate Maria',
      from: 'Renz',
      hirit: 'Happy 2027 na talaga!',
      message: 'Manigong bagong taon sa iyo!',
      recap: true,
      song: 'sb19',
      clips: [0, 5, 6, 7, 8, 9, 14, 21],
    });
    const timeline = buildShowTimeline(cfg);

    const viewports: Array<[number, number]> = [
      [390, 844], // Phone portrait
      [580, 350], // Studio live preview stage
      [720, 1280], // 9:16 MP4 export
      [1280, 800], // Desktop landscape
    ];

    const sampleTimes = [
      0.3, 1.15, 2.3, 3.1, 3.7, 4.1, 4.6, 5.8, 7.8, 11.0, 13.1, 14.2, 16.0, 18.0,
      20.0, 22.0, 24.5, 26.5, 29.0, 30.8, 32.0, 33.2, 34.4, 36.5,
    ];

    // Also render Pure PyroMusical mode (recap OFF) to cover sweepingWave & pyroDrop!
    const pureCfg = sanitizeGreetingConfig({
      ...cfg,
      recap: false,
      song: 'ulti',
    });
    const pureTl = buildShowTimeline(pureCfg);

    for (const [w, h] of viewports) {
      const mock = createMockCanvasContext();
      renderCoverFrame(mock.ctx, w, h, cfg, timeline, 2.5);
      expect(mock.getSaveDepth()).toBe(0);

      for (const t of sampleTimes) {
        renderShowFrame(mock.ctx, w, h, cfg, timeline, t);
        expect(mock.getSaveDepth()).toBe(0);
      }

      for (const t of [13.5, 15.0, 16.8, 18.5, 21.0, 25.0, 27.0]) {
        renderShowFrame(mock.ctx, w, h, pureCfg, pureTl, t);
        expect(mock.getSaveDepth()).toBe(0);
      }

      expect(mock.getNanErrors()).toEqual([]);
      expect(mock.getDrawOps()).toBeGreaterThan(1000);

      // Strict banner-removal guarantee!
      const allText = mock.getDrawnTexts().join(' | ').toUpperCase();
      expect(allText).not.toContain('PARA SA PAMILYA');
      expect(allText).not.toContain('KILIG EDITION');
      expect(allText).not.toContain('PAMILYA EDITION');
      expect(allText).not.toContain('TALON PARA TUMANGKAD');
      expect(allText).not.toContain('PUTUKAN NA! 2027');
    }
  });

  it('schedules valid Web Audio parameters across all 8 shell styles in both sfxOnly and fallback mode', () => {
    const cfg = sanitizeGreetingConfig({
      ...createDefaultConfig('general'),
      to: 'Kaibigan',
      recap: true,
      song: 'ulti',
    });
    const timeline = buildShowTimeline(cfg);

    const sfxMock = createMockAudioContext();
    scheduleShowAudio(sfxMock.ctx, timeline, sfxMock.ctx.destination, 0, {
      sfxOnly: true,
    });
    expect(sfxMock.getParamErrors()).toEqual([]);
    expect(sfxMock.getScheduledSources()).toBeGreaterThan(40);

    const fullMock = createMockAudioContext();
    scheduleShowAudio(fullMock.ctx, timeline, fullMock.ctx.destination, 0, {
      sfxOnly: false,
    });
    expect(fullMock.getParamErrors()).toEqual([]);
    expect(fullMock.getScheduledSources()).toBeGreaterThan(
      sfxMock.getScheduledSources()
    );
  });
});
