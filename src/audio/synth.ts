import { mulberry32 } from '../engine/prng';
import type { FireworkCue, ShowTimeline, TorototCue } from '../engine/timeline';

export interface ScheduleAudioOptions {
  /**
   * When true (selected YouTube song plays live OR user exports SFX-only for IG/FB Music Sticker),
   * schedules ONLY crisp countdown ticks, torotot fanfare, and stereo firework booms/crackles!
   */
  sfxOnly?: boolean;
  /**
   * Optional real user-provided song AudioBuffer (MP3/M4A/WAV) mixed seamlessly with fireworks
   * during 9:16 IG / FB Story MP4 export!
   */
  customMusicBuffer?: AudioBuffer | null;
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

/**
 * Lush, full-produced BPM-locked Concert Soundtrack baked into exported 9:16 IG/FB Story MP4s!
 * - 'anthem' (SB19 Memories, Shooting for the Stars, MAPA, Multo): warm detuned stadium synth
 *   chord pads (I - V - vi - IV), sparkling piano/bell arpeggios, emotional bass swells & drums!
 * - 'hype' (ULTI AGAD, Hev Abi, O Side Mafia, Budots): punchy 808 sub-bass slides, crisp festival
 *   kicks/claps/hi-hats at the exact song BPM, and bright synth festival stabs!
 */
function scheduleConcertBackingMusic(
  ctx: BaseAudioContext,
  noiseBuffer: AudioBuffer,
  dest: AudioNode,
  timeline: ShowTimeline,
  offset: number
) {
  const startBeat = 0.25;
  const endBeat = timeline.totalDuration - 0.15;
  const bpm = Math.max(76, Math.min(144, timeline.bpm || 118));
  const beatDur = 60 / bpm;
  const eighth = beatDur / 2;
  const isHype = timeline.musicStyle === 'hype';

  // Warm lush C-major / A-minor anthemic chords (I -> V -> vi -> IV)
  const anthemChords = [
    [261.63, 329.63, 392.0, 493.88], // Cmaj7
    [196.0, 293.66, 392.0, 493.88], // G(add9)
    [220.0, 261.63, 329.63, 392.0], // Am7
    [174.61, 261.63, 329.63, 440.0], // Fmaj7
  ];
  const anthemRoots = [130.81, 98.0, 110.0, 87.31];
  const anthemLead = [
    523.25, 659.25, 783.99, 987.77, 783.99, 659.25, 587.33, 783.99,
    880.0, 783.99, 659.25, 523.25, 587.33, 659.25, 783.99, 1046.5,
  ];

  // Energetic festival minor/hyped progression for ULTI AGAD / Geng Geng / Budots
  const hypeRoots = [110.0, 110.0, 87.31, 98.0];
  const hypeStabs = [
    [220.0, 261.63, 329.63], // Am
    [220.0, 329.63, 440.0], // A5
    [174.61, 220.0, 261.63], // F
    [196.0, 246.94, 293.66], // G
  ];
  const hypeLead = [
    440.0, 523.25, 659.25, 523.25, 440.0, 392.0, 440.0, 659.25,
    587.33, 523.25, 440.0, 392.0, 440.0, 523.25, 659.25, 880.0,
  ];

  // Layer 1: Warm Stadium Chord Pads every 4 beats (1 bar)
  const barDur = beatDur * 4;
  let barIdx = 0;
  for (let bt = startBeat; bt < endBeat; bt += barDur) {
    const absT = offset + bt;
    const isDrop =
      bt >= timeline.midnightTime - 0.2 &&
      (bt < timeline.acts.hirit.start ||
        (bt >= timeline.acts.pyroDrop.start && bt < timeline.acts.message.start) ||
        bt >= timeline.acts.finale.start);
    const chord = isHype
      ? hypeStabs[barIdx % hypeStabs.length]
      : anthemChords[barIdx % anthemChords.length];
    const padDur = Math.min(barDur + 0.12, endBeat - bt + 0.15);

    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(isDrop ? 2400 : 1450, absT);
    const padGain = ctx.createGain();
    const peakPad = isHype ? 0.055 : isDrop ? 0.088 : 0.068;
    padGain.gain.setValueAtTime(0.0001, absT);
    padGain.gain.linearRampToValueAtTime(peakPad, absT + 0.14);
    padGain.gain.setValueAtTime(peakPad * 0.85, absT + Math.max(0.2, padDur - 0.25));
    padGain.gain.exponentialRampToValueAtTime(0.0001, absT + padDur);
    padFilter.connect(padGain);
    padGain.connect(dest);

    chord.forEach((freq, nIdx) => {
      const osc = ctx.createOscillator();
      osc.type = isHype ? 'sawtooth' : nIdx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq * (1 + (nIdx - 1.5) * 0.003), absT);
      osc.connect(padFilter);
      osc.start(absT);
      osc.stop(absT + padDur + 0.05);
    });

    barIdx++;
  }

  // Layer 2: BPM-Locked Beats, 808 Sub-Bass, Sparkling Lead & Festival Percussion
  let step = 0;
  for (let t = startBeat; t < endBeat; t += eighth) {
    const absT = offset + t;
    const isPreMidnight = t < timeline.midnightTime - 0.05;
    const isMessage = t >= timeline.acts.message.start && t < timeline.acts.message.end;
    const isPeak =
      (t >= timeline.midnightTime && t < timeline.acts.hirit.start) ||
      (t >= timeline.acts.pyroDrop.start && t < timeline.acts.message.start) ||
      t >= timeline.acts.finale.start;
    const bar = Math.floor(step / 8);

    // Punchy Kick / 808 Bass on beats
    if (!isPreMidnight && !isMessage && (step % 2 === 0 || (isHype && step % 8 === 3))) {
      const kick = ctx.createOscillator();
      const kg = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(isHype ? 150 : 132, absT);
      kick.frequency.exponentialRampToValueAtTime(42, absT + (isHype ? 0.16 : 0.12));
      kg.gain.setValueAtTime(0.0001, absT);
      kg.gain.linearRampToValueAtTime(isPeak ? 0.28 : 0.2, absT + 0.008);
      kg.gain.exponentialRampToValueAtTime(0.0001, absT + (isHype ? 0.2 : 0.15));
      kick.connect(kg);
      kg.connect(dest);
      kick.start(absT);
      kick.stop(absT + 0.22);
    }

    // Deep Sub-Bass Groove
    if (step % 4 === 0 && !isPreMidnight) {
      const bFreq = isHype
        ? hypeRoots[bar % hypeRoots.length]
        : anthemRoots[bar % anthemRoots.length];
      const bass = ctx.createOscillator();
      const bGain = ctx.createGain();
      bass.type = isHype ? 'triangle' : 'sine';
      bass.frequency.setValueAtTime(bFreq, absT);
      bGain.gain.setValueAtTime(0.0001, absT);
      bGain.gain.linearRampToValueAtTime(isMessage ? 0.08 : 0.15, absT + 0.018);
      bGain.gain.exponentialRampToValueAtTime(0.0001, absT + beatDur * 1.85);
      bass.connect(bGain);
      bGain.connect(dest);
      bass.start(absT);
      bass.stop(absT + beatDur * 1.9);
    }

    // Festival Snare / Clap on backbeat (beats 2 & 4)
    if (!isPreMidnight && !isMessage && step % 4 === 2) {
      const clap = ctx.createBufferSource();
      clap.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = isHype ? 1750 : 1450;
      bp.Q.value = 1.2;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.0001, absT);
      cg.gain.linearRampToValueAtTime(isPeak ? 0.14 : 0.09, absT + 0.006);
      cg.gain.exponentialRampToValueAtTime(0.0001, absT + 0.13);
      clap.connect(bp);
      bp.connect(cg);
      cg.connect(dest);
      clap.start(absT);
      clap.stop(absT + 0.15);
    }

    // Sparkling Bell/Piano Arpeggio or Hype Synth Hook
    if (step % 2 === 0 || (isPeak && step % 4 === 3)) {
      const leadArr = isHype ? hypeLead : anthemLead;
      const freq = leadArr[step % leadArr.length];
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isHype ? 'sawtooth' : isMessage ? 'sine' : 'triangle';
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(isHype ? 2600 : 3200, absT);
      osc.frequency.setValueAtTime(freq, absT);
      gain.gain.setValueAtTime(0.0001, absT);
      gain.gain.linearRampToValueAtTime(
        isMessage ? 0.075 : isPeak ? 0.115 : 0.082,
        absT + 0.012
      );
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        absT + (isMessage ? beatDur * 1.1 : eighth * 1.45)
      );
      osc.connect(lpf);
      lpf.connect(gain);
      gain.connect(dest);
      osc.start(absT);
      osc.stop(absT + beatDur * 1.2);
    }

    // Crisp Hi-Hat Shimmer
    if (!isPreMidnight && !isMessage && (step % 2 === 1 || (isHype && isPeak))) {
      const sh = ctx.createBufferSource();
      sh.buffer = noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6400;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.0001, absT);
      sg.gain.linearRampToValueAtTime(isPeak ? 0.045 : 0.028, absT + 0.004);
      sg.gain.exponentialRampToValueAtTime(0.0001, absT + 0.05);
      sh.connect(hp);
      hp.connect(sg);
      sg.connect(dest);
      sh.start(absT);
      sh.stop(absT + 0.06);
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
  const { sfxOnly = false, customMusicBuffer = null } = options;

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.knee.value = 18;
  comp.ratio.value = 6;
  comp.attack.value = 0.005;
  comp.release.value = 0.16;

  const master = ctx.createGain();
  master.gain.value = sfxOnly || customMusicBuffer ? 0.72 : 0.94;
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

  // Optional custom MP3/M4A song mixed cleanly into exported 9:16 IG/FB Story MP4!
  if (customMusicBuffer) {
    const songSrc = ctx.createBufferSource();
    songSrc.buffer = customMusicBuffer;
    songSrc.loop = true;
    const songGain = ctx.createGain();
    const fadeOutStart = startOffset + Math.max(0.5, timeline.totalDuration - 1.2);
    songGain.gain.setValueAtTime(0.0001, startOffset);
    songGain.gain.linearRampToValueAtTime(0.84, startOffset + 0.35);
    songGain.gain.setValueAtTime(0.84, fadeOutStart);
    songGain.gain.exponentialRampToValueAtTime(0.0001, startOffset + timeline.totalDuration + 0.08);
    songSrc.connect(songGain);
    songGain.connect(comp);
    songSrc.start(startOffset);
    songSrc.stop(startOffset + timeline.totalDuration + 0.12);
  } else if (!sfxOnly) {
    scheduleConcertBackingMusic(ctx, noiseBuffer, master, timeline, startOffset);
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
