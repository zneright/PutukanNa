import { mulberry32 } from '../engine/prng';
import type { FireworkCue, ShowTimeline, TorototCue } from '../engine/timeline';

export interface ScheduleAudioOptions {
  /**
   * When true (selected YouTube song plays live via MusicController), schedules ONLY crisp
   * countdown ticks, torotot fanfare, firework booms/crackles, and cut whooshes so there is zero melody clash!
   */
  sfxOnly?: boolean;
}

function createNoiseBuffer(ctx: BaseAudioContext, seconds = 2.5): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  const rng = mulberry32(202799);
  for (let i = 0; i < length; i++) {
    data[i] = rng() * 2 - 1;
  }
  return buffer;
}

function connectWithPan(
  ctx: BaseAudioContext,
  source: AudioNode,
  dest: AudioNode,
  panX: number
) {
  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-0.75, Math.min(0.75, (panX - 0.5) * 1.4));
    source.connect(panner);
    panner.connect(dest);
  } else {
    source.connect(dest);
  }
}

function scheduleCountdownBeat(
  ctx: BaseAudioContext,
  dest: AudioNode,
  time: number,
  number: number
) {
  const kickOsc = ctx.createOscillator();
  const kickGain = ctx.createGain();
  kickOsc.type = 'sine';
  kickOsc.frequency.setValueAtTime(155, time);
  kickOsc.frequency.exponentialRampToValueAtTime(42, time + 0.18);
  kickGain.gain.setValueAtTime(0.0001, time);
  kickGain.gain.linearRampToValueAtTime(0.55, time + 0.01);
  kickGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
  kickOsc.connect(kickGain);
  kickGain.connect(dest);
  kickOsc.start(time);
  kickOsc.stop(time + 0.24);

  const freqs: Record<number, number> = {
    5: 523.25,
    4: 587.33,
    3: 659.25,
    2: 783.99,
    1: 987.77,
  };
  const freq = freqs[number] ?? 523.25;
  const chime = ctx.createOscillator();
  const chimeGain = ctx.createGain();
  chime.type = 'triangle';
  chime.frequency.setValueAtTime(freq, time);
  chimeGain.gain.setValueAtTime(0.0001, time);
  chimeGain.gain.linearRampToValueAtTime(0.22, time + 0.01);
  chimeGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.3);
  chime.connect(chimeGain);
  chimeGain.connect(dest);
  chime.start(time);
  chime.stop(time + 0.32);
}

function scheduleCountdownRiserAndCheer(
  ctx: BaseAudioContext,
  noiseBuffer: AudioBuffer,
  dest: AudioNode,
  timeline: ShowTimeline,
  offset: number
) {
  const riserStart = offset + Math.max(0.15, timeline.midnightTime - 1.6);
  const riserEnd = offset + timeline.midnightTime;
  const riserSrc = ctx.createBufferSource();
  riserSrc.buffer = noiseBuffer;
  riserSrc.loop = true;

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 3.2;
  bp.frequency.setValueAtTime(340, riserStart);
  bp.frequency.exponentialRampToValueAtTime(3500, riserEnd);

  const rGain = ctx.createGain();
  rGain.gain.setValueAtTime(0.0001, riserStart);
  rGain.gain.linearRampToValueAtTime(0.2, riserEnd - 0.04);
  rGain.gain.exponentialRampToValueAtTime(0.0001, riserEnd + 0.08);

  riserSrc.connect(bp);
  bp.connect(rGain);
  rGain.connect(dest);
  riserSrc.start(riserStart);
  riserSrc.stop(riserEnd + 0.1);

  const cheerStart = offset + timeline.midnightTime + 0.04;
  const cheerSrc = ctx.createBufferSource();
  cheerSrc.buffer = noiseBuffer;
  cheerSrc.loop = true;
  const cFilter = ctx.createBiquadFilter();
  cFilter.type = 'bandpass';
  cFilter.frequency.setValueAtTime(950, cheerStart);
  cFilter.frequency.linearRampToValueAtTime(1450, cheerStart + 0.8);
  cFilter.Q.value = 0.9;
  const cGain = ctx.createGain();
  cGain.gain.setValueAtTime(0.0001, cheerStart);
  cGain.gain.linearRampToValueAtTime(0.15, cheerStart + 0.25);
  cGain.gain.exponentialRampToValueAtTime(0.0001, cheerStart + 1.8);
  cheerSrc.connect(cFilter);
  cFilter.connect(cGain);
  cGain.connect(dest);
  cheerSrc.start(cheerStart);
  cheerSrc.stop(cheerStart + 1.85);
}

function scheduleWhooshCut(
  ctx: BaseAudioContext,
  noiseBuffer: AudioBuffer,
  dest: AudioNode,
  time: number,
  intensity = 0.18
) {
  const start = Math.max(0.01, time - 0.12);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.9;
  bp.frequency.setValueAtTime(420, start);
  bp.frequency.exponentialRampToValueAtTime(2800, time + 0.04);
  bp.frequency.exponentialRampToValueAtTime(520, time + 0.16);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(intensity, time);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);

  src.connect(bp);
  bp.connect(g);
  g.connect(dest);
  src.start(start);
  src.stop(time + 0.2);
}

function scheduleTorotot(
  ctx: BaseAudioContext,
  noiseBuffer: AudioBuffer,
  dest: AudioNode,
  cue: TorototCue,
  offset: number
) {
  const start = offset + cue.time;
  const dur = cue.duration;

  const freqs = [cue.baseFreq, cue.baseFreq * 1.008, cue.baseFreq * 1.498];
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(cue.baseFreq * 2.2, start);
  filter.Q.value = 3.0;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(cue.volume * 0.3, start + 0.04);
  env.gain.setValueAtTime(cue.volume * 0.26, start + Math.max(0.06, dur - 0.12));
  env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  filter.connect(env);
  env.connect(dest);

  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = 28;
  lfoGain.gain.value = cue.baseFreq * 0.024;
  lfo.connect(lfoGain);

  const end = start + dur + 0.04;
  freqs.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f * 0.86, start);
    osc.frequency.exponentialRampToValueAtTime(f * 1.04, start + 0.085);
    osc.frequency.linearRampToValueAtTime(f * 0.98, start + dur);
    lfoGain.connect(osc.frequency);
    const g = ctx.createGain();
    g.gain.value = idx === 2 ? 0.34 : 0.68;
    osc.connect(g);
    g.connect(filter);
    osc.start(start);
    osc.stop(end);
  });

  lfo.start(start);
  lfo.stop(end);

  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  const nFilter = ctx.createBiquadFilter();
  nFilter.type = 'bandpass';
  nFilter.frequency.value = 1850;
  nFilter.Q.value = 2.0;
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.0001, start);
  nGain.gain.linearRampToValueAtTime(cue.volume * 0.07, start + 0.03);
  nGain.gain.exponentialRampToValueAtTime(0.0001, start + dur * 0.85);
  noise.connect(nFilter);
  nFilter.connect(nGain);
  nGain.connect(dest);
  noise.start(start);
  noise.stop(end);
}

function scheduleFireworkSound(
  ctx: BaseAudioContext,
  noiseBuffer: AudioBuffer,
  dest: AudioNode,
  fw: FireworkCue,
  offset: number
) {
  const launch = offset + fw.launchTime;
  const burst = offset + fw.burstTime;

  if (fw.hasWhistle && burst - launch > 0.22) {
    const wOsc = ctx.createOscillator();
    const wGain = ctx.createGain();
    wOsc.type = 'sine';
    wOsc.frequency.setValueAtTime(820, launch);
    wOsc.frequency.exponentialRampToValueAtTime(2450, burst - 0.05);
    wGain.gain.setValueAtTime(0.0001, launch);
    wGain.gain.linearRampToValueAtTime(0.055 * fw.volume, launch + 0.08);
    wGain.gain.exponentialRampToValueAtTime(0.0001, burst);
    wOsc.connect(wGain);
    connectWithPan(ctx, wGain, dest, fw.x);
    wOsc.start(launch);
    wOsc.stop(burst + 0.02);
  }

  const boomNoise = ctx.createBufferSource();
  boomNoise.buffer = noiseBuffer;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(980, burst);
  lp.frequency.exponentialRampToValueAtTime(105, burst + 0.72);

  const boomGain = ctx.createGain();
  const peak = 0.4 * fw.volume * Math.min(1.25, fw.scale);
  boomGain.gain.setValueAtTime(0.0001, burst);
  boomGain.gain.linearRampToValueAtTime(peak, burst + 0.015);
  boomGain.gain.exponentialRampToValueAtTime(0.0001, burst + 0.82);

  boomNoise.connect(lp);
  lp.connect(boomGain);
  connectWithPan(ctx, boomGain, dest, fw.x);
  boomNoise.start(burst);
  boomNoise.stop(burst + 0.86);

  if (fw.scale >= 0.95) {
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(112, burst);
    sub.frequency.exponentialRampToValueAtTime(32, burst + 0.25);
    subGain.gain.setValueAtTime(0.0001, burst);
    subGain.gain.linearRampToValueAtTime(0.32 * fw.volume, burst + 0.01);
    subGain.gain.exponentialRampToValueAtTime(0.0001, burst + 0.28);
    sub.connect(subGain);
    subGain.connect(dest);
    sub.start(burst);
    sub.stop(burst + 0.3);
  }

  if (fw.style === 'fanMine' || fw.style === 'sweepingWave') {
    const shots = fw.style === 'sweepingWave' ? 9 : 7;
    const step = fw.style === 'sweepingWave' ? 0.1 : 0.065;
    for (let r = 0; r < shots; r++) {
      const rt = burst + r * step;
      const popSrc = ctx.createBufferSource();
      popSrc.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1000 + r * 240;
      bp.Q.value = 1.9;
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(0.0001, rt);
      pg.gain.linearRampToValueAtTime(0.18 * fw.volume, rt + 0.01);
      pg.gain.exponentialRampToValueAtTime(0.0001, rt + 0.16);
      popSrc.connect(bp);
      bp.connect(pg);
      connectWithPan(ctx, pg, dest, 0.12 + (r / Math.max(1, shots - 1)) * 0.76);
      popSrc.start(rt);
      popSrc.stop(rt + 0.18);
    }
  } else if (fw.style === 'goldCurtain') {
    const sizzleSrc = ctx.createBufferSource();
    sizzleSrc.buffer = noiseBuffer;
    sizzleSrc.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(3400, burst);
    hp.frequency.exponentialRampToValueAtTime(1600, burst + 1.8);
    hp.Q.value = 1.4;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.0001, burst);
    sg.gain.linearRampToValueAtTime(0.12 * fw.volume, burst + 0.15);
    sg.gain.exponentialRampToValueAtTime(0.0001, burst + 1.85);
    sizzleSrc.connect(hp);
    hp.connect(sg);
    sg.connect(dest);
    sizzleSrc.start(burst);
    sizzleSrc.stop(burst + 1.9);
  } else if (
    fw.style === 'crackle' ||
    fw.style === 'chrysanthemum' ||
    fw.style === 'crossette' ||
    fw.style === 'kamuro' ||
    fw.style === 'brocade' ||
    fw.style === 'strobePeony' ||
    fw.style === 'doubleRing'
  ) {
    const rng = mulberry32(fw.seed ^ 0x9e3779b9);
    const pops =
      fw.style === 'crackle' || fw.style === 'strobePeony'
        ? 10
        : fw.style === 'crossette'
          ? 8
          : fw.style === 'kamuro'
            ? 7
            : 5;
    const baseDelay = fw.style === 'crossette' ? 0.38 : 0.16;
    const spreadTime =
      fw.style === 'kamuro' || fw.style === 'brocade' || fw.style === 'strobePeony'
        ? 0.96
        : 0.62;
    for (let i = 0; i < pops; i++) {
      const pt = burst + baseDelay + rng() * spreadTime;
      const popSrc = ctx.createBufferSource();
      popSrc.buffer = noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 2600 + rng() * 2600;
      hp.Q.value = 2.6;
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(0.0001, pt);
      pg.gain.linearRampToValueAtTime(0.14 * fw.volume, pt + 0.005);
      pg.gain.exponentialRampToValueAtTime(0.0001, pt + 0.055);
      popSrc.connect(hp);
      hp.connect(pg);
      connectWithPan(ctx, pg, dest, fw.x + (rng() - 0.5) * 0.28);
      popSrc.start(pt);
      popSrc.stop(pt + 0.065);
    }
  }
}

function scheduleFallbackBackingMusic(
  ctx: BaseAudioContext,
  noiseBuffer: AudioBuffer,
  dest: AudioNode,
  timeline: ShowTimeline,
  offset: number
) {
  const startBeat = timeline.midnightTime + 0.2;
  const endBeat = timeline.totalDuration - 0.3;
  const stepDur = 0.25;

  const melody = [
    523.25, 659.25, 783.99, 1046.5, 987.77, 783.99, 659.25, 783.99,
    587.33, 783.99, 880.0, 1046.5, 880.0, 783.99, 659.25, 587.33,
  ];
  const bassNotes = [130.81, 146.83, 164.81, 196.0];

  let step = 0;
  for (let t = startBeat; t < endBeat; t += stepDur) {
    const absT = offset + t;
    const isReels = t >= timeline.acts.recap.start && t < timeline.acts.recap.end;
    const isMessage = t >= timeline.acts.message.start && t < timeline.acts.message.end;
    const isFinale = t >= timeline.acts.finale.start;

    if ((isReels || isFinale) && step % 2 === 0) {
      const kick = ctx.createOscillator();
      const kg = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(135, absT);
      kick.frequency.exponentialRampToValueAtTime(44, absT + 0.12);
      kg.gain.setValueAtTime(0.0001, absT);
      kg.gain.linearRampToValueAtTime(isReels ? 0.24 : 0.2, absT + 0.008);
      kg.gain.exponentialRampToValueAtTime(0.0001, absT + 0.15);
      kick.connect(kg);
      kg.connect(dest);
      kick.start(absT);
      kick.stop(absT + 0.17);
    }

    if (step % 2 === 0 || (isReels && step % 4 === 3)) {
      const freq = melody[step % melody.length];
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isMessage ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, absT);
      gain.gain.setValueAtTime(0.0001, absT);
      gain.gain.linearRampToValueAtTime(
        isMessage ? 0.065 : isReels ? 0.1 : 0.08,
        absT + 0.012
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, absT + (isMessage ? 0.48 : 0.28));
      osc.connect(gain);
      gain.connect(dest);
      osc.start(absT);
      osc.stop(absT + 0.5);
    }

    if (!isMessage && step % 4 === 0) {
      const bFreq = bassNotes[Math.floor(step / 4) % bassNotes.length];
      const bass = ctx.createOscillator();
      const bGain = ctx.createGain();
      bass.type = 'sine';
      bass.frequency.setValueAtTime(bFreq, absT);
      bGain.gain.setValueAtTime(0.0001, absT);
      bGain.gain.linearRampToValueAtTime(0.11, absT + 0.016);
      bGain.gain.exponentialRampToValueAtTime(0.0001, absT + 0.42);
      bass.connect(bGain);
      bGain.connect(dest);
      bass.start(absT);
      bass.stop(absT + 0.45);
    }

    if (!isMessage && step % 2 === 1) {
      const sh = ctx.createBufferSource();
      sh.buffer = noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 5800;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.0001, absT);
      sg.gain.linearRampToValueAtTime(0.036, absT + 0.005);
      sg.gain.exponentialRampToValueAtTime(0.0001, absT + 0.055);
      sh.connect(hp);
      hp.connect(sg);
      sg.connect(dest);
      sh.start(absT);
      sh.stop(absT + 0.065);
    }

    step++;
  }
}

export function scheduleShowAudio(
  ctx: BaseAudioContext,
  timeline: ShowTimeline,
  destination: AudioNode,
  startOffset = 0,
  options: ScheduleAudioOptions = {}
) {
  const { sfxOnly = false } = options;

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.knee.value = 18;
  comp.ratio.value = 6;
  comp.attack.value = 0.005;
  comp.release.value = 0.16;

  const master = ctx.createGain();
  master.gain.value = sfxOnly ? 0.72 : 0.94;
  master.connect(comp);
  comp.connect(destination);

  const noiseBuffer = createNoiseBuffer(ctx, 2.2);

  for (const beat of timeline.countdownBeats) {
    scheduleCountdownBeat(ctx, master, startOffset + beat.time, beat.number);
  }

  scheduleCountdownRiserAndCheer(ctx, noiseBuffer, master, timeline, startOffset);

  for (const torotot of timeline.torototCues) {
    scheduleTorotot(ctx, noiseBuffer, master, torotot, startOffset);
  }

  for (const fw of timeline.fireworks) {
    scheduleFireworkSound(ctx, noiseBuffer, master, fw, startOffset);
  }

  for (const tfw of timeline.textFireworks) {
    scheduleFireworkSound(
      ctx,
      noiseBuffer,
      master,
      {
        id: 9000,
        launchTime: tfw.launchTime,
        burstTime: tfw.burstTime,
        launchX: 0.5,
        x: 0.5,
        y: tfw.y,
        style: 'crackle',
        color: tfw.color,
        secondaryColor: tfw.secondaryColor,
        scale: 1.32,
        seed: tfw.seed,
        hasWhistle: true,
        volume: 0.9,
      },
      startOffset
    );
  }

  // Snappy transition whooshes on every clip switch (works cleanly over SB19 too!)
  if (timeline.acts.recapIntro.end > timeline.acts.recapIntro.start) {
    scheduleWhooshCut(
      ctx,
      noiseBuffer,
      master,
      startOffset + timeline.acts.recapIntro.start,
      0.2
    );
  }
  for (const slide of timeline.recapSlides) {
    scheduleWhooshCut(ctx, noiseBuffer, master, startOffset + slide.start, 0.16);
  }

  if (!sfxOnly) {
    scheduleFallbackBackingMusic(ctx, noiseBuffer, master, timeline, startOffset);
  }
}

export class LiveAudioController {
  private ctx: AudioContext | null = null;
  private outGain: GainNode | null = null;
  private muted = false;
  private hasScheduled = false;

  public get isMuted(): boolean {
    return this.muted;
  }

  /**
   * Call SYNCHRONOUSLY inside a click/tap gesture so Safari & mobile WebViews
   * unlock Web Audio even if we wait briefly for YouTube music to confirm PLAYING.
   */
  public unlockFromTap(): void {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx || this.hasScheduled) {
      this.stop();
      this.ctx = new AudioCtx();
      this.hasScheduled = false;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public async start(
    timeline: ShowTimeline,
    options: ScheduleAudioOptions = {}
  ): Promise<void> {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx || this.hasScheduled) {
      this.stop();
      this.ctx = new AudioCtx();
    }

    const ctx = this.ctx;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const outGain = ctx.createGain();
    outGain.gain.value = this.muted ? 0 : 1;
    outGain.connect(ctx.destination);

    this.outGain = outGain;
    this.hasScheduled = true;

    scheduleShowAudio(ctx, timeline, outGain, ctx.currentTime + 0.02, options);
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.ctx && this.outGain) {
      this.outGain.gain.setTargetAtTime(mute ? 0 : 1, this.ctx.currentTime, 0.03);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public stop(): void {
    if (this.ctx) {
      try {
        void this.ctx.close();
      } catch {
        // ignore close errors
      }
      this.ctx = null;
      this.outGain = null;
      this.hasScheduled = false;
    }
  }
}
