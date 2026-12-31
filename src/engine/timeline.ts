import type { GreetingConfig } from '../core/state';
import { SONGS, type ExportMusicStyle } from '../data/recap';
import { PALETTES } from '../data/versions';
import { hashString, mulberry32 } from './prng';

export type FireworkStyle =
  | 'peony'
  | 'chrysanthemum'
  | 'willow'
  | 'crackle'
  | 'ring'
  | 'palm'
  | 'brocade'
  | 'kamuro'
  | 'crossette'
  | 'saturn'
  | 'heart'
  | 'star'
  | 'fanMine'
  | 'doubleRing'
  | 'sweepingWave'
  | 'goldCurtain'
  | 'strobePeony'
  | 'ghostShell'
  | 'spiralComet'
  | 'horsetail'
  | 'confettiShower'
  | 'tripleCrown'
  | 'xCross';

export interface FireworkCue {
  id: number;
  launchTime: number;
  burstTime: number;
  launchX: number;
  x: number;
  y: number;
  style: FireworkStyle;
  color: string;
  secondaryColor: string;
  scale: number;
  seed: number;
  hasWhistle: boolean;
  volume: number;
}

export interface TextFireworkCue {
  text: string;
  launchTime: number;
  burstTime: number;
  holdDuration: number;
  y: number;
  maxWidthRatio: number;
  color: string;
  secondaryColor: string;
  seed: number;
}

export interface TorototCue {
  time: number;
  duration: number;
  baseFreq: number;
  volume: number;
}

export interface CountdownBeat {
  time: number;
  number: number;
}

export interface TimeSpan {
  start: number;
  end: number;
}

export interface ShowTimeline {
  totalDuration: number;
  bpm: number;
  musicStyle: ExportMusicStyle;
  acts: {
    countdown: TimeSpan;
    nameSky: TimeSpan;
    hirit: TimeSpan;
    pyroDrop: TimeSpan;
    message: TimeSpan;
    finale: TimeSpan;
  };
  countdownBeats: CountdownBeat[];
  midnightTime: number;
  fireworks: FireworkCue[];
  textFireworks: TextFireworkCue[];
  torototCues: TorototCue[];
}

export function buildShowTimeline(config: GreetingConfig): ShowTimeline {
  const palette = PALETTES[config.palette];
  const songDef = SONGS[config.song];
  const bpm = songDef.bpm;
  const musicStyle = songDef.musicStyle;
  const beatDur = 60 / bpm;
  const colors = palette.burstColors;
  const seedBase = hashString(
    `${config.to}|${config.version}|${config.palette}|${config.song}`
  );
  const rng = mulberry32(seedBase);

  // Extraordinary ~31.2s Championship Manila Bay / MOA PyroMusical Concert!
  const countdown: TimeSpan = { start: 0, end: 4.8 };
  const midnightTime = 3.55;

  const countdownBeats: CountdownBeat[] = [5, 4, 3, 2, 1].map((num, idx) => ({
    time: 0.25 + idx * 0.65,
    number: num,
  }));

  const nameSky: TimeSpan = { start: countdown.end, end: 10.4 };
  const hirit: TimeSpan = { start: nameSky.end, end: 13.4 };
  const pyroDrop: TimeSpan = { start: hirit.end, end: hirit.end + 8.4 }; // 13.4 .. 21.8
  const message: TimeSpan = { start: pyroDrop.end, end: pyroDrop.end + 4.4 }; // 21.8 .. 26.2
  const finale: TimeSpan = { start: message.end, end: message.end + 5.0 }; // 26.2 .. 31.2
  const totalDuration = finale.end;

  const fireworks: FireworkCue[] = [];
  let nextId = 1;

  const pickColor = () => colors[Math.floor(rng() * colors.length) % colors.length];

  const addFirework = (
    burstTime: number,
    x: number,
    y: number,
    style: FireworkStyle,
    scale = 1,
    volume = 0.8,
    hasWhistle = false
  ) => {
    const flight =
      style === 'fanMine' || style === 'sweepingWave' || style === 'xCross'
        ? 0.22
        : style === 'goldCurtain'
          ? 0.34
          : style === 'spiralComet'
            ? 0.68
            : 0.48 + rng() * 0.16;
    const c1 = pickColor();
    let c2 = pickColor();
    if (c2 === c1 && colors.length > 1) {
      c2 = colors[(colors.indexOf(c1) + 1) % colors.length];
    }
    fireworks.push({
      id: nextId++,
      launchTime: Math.max(0.05, burstTime - flight),
      burstTime,
      launchX: Math.min(0.92, Math.max(0.08, x + (rng() - 0.5) * 0.1)),
      x,
      y,
      style,
      color: c1,
      secondaryColor: c2,
      scale,
      seed: Math.floor(rng() * 1e9),
      hasWhistle,
      volume,
    });
  };

  // Clamped beat duration so every song BPM (78..138) fills the 8.4s PyroDrop evenly!
  const stepBeat = Math.min(0.56, Math.max(0.38, beatDur));
  const beatOffset = (base: number, beats: number) =>
    Number((base + beats * stepBeat).toFixed(3));

  // ==========================================================
  // ACT 1: ELECTRIC COUNTDOWN SALVOS & MIDNIGHT PYROMUSICAL DROP!
  // ==========================================================
  addFirework(0.88, 0.5, 0.4, 'xCross', 1.0, 0.6, false);
  addFirework(1.62, 0.22, 0.26, 'spiralComet', 1.04, 0.62, true);
  addFirework(2.26, 0.78, 0.24, 'doubleRing', 1.06, 0.66, true);
  addFirework(2.92, 0.5, 0.42, 'fanMine', 1.06, 0.68, false);

  // MIDNIGHT IGNITION (3.55s): Triple Crown centerpiece + Twin Saturns + X-Cross + Confetti!
  addFirework(midnightTime, 0.5, 0.2, 'tripleCrown', 1.56, 1.0, true);
  addFirework(midnightTime + 0.12, 0.2, 0.27, 'saturn', 1.28, 0.86, false);
  addFirework(midnightTime + 0.2, 0.8, 0.27, 'saturn', 1.28, 0.86, false);
  addFirework(midnightTime + 0.34, 0.5, 0.38, 'xCross', 1.28, 0.86, false);
  addFirework(midnightTime + 0.48, 0.5, 0.17, 'confettiShower', 1.32, 0.72, false);
  addFirework(midnightTime + 0.66, 0.32, 0.19, 'ghostShell', 1.3, 0.84, false);
  addFirework(midnightTime + 0.82, 0.68, 0.19, 'strobePeony', 1.32, 0.86, false);
  addFirework(midnightTime + 1.0, 0.5, 0.18, 'kamuro', 1.44, 0.88, false);

  // ==========================================================
  // ACT 2: EXTRAORDINARY SKY-NAME PYROTECHNICS + FRAMING SHELLS
  // ==========================================================
  const nameBurstTime = nameSky.start + 0.64;
  const yearBurstTime = nameSky.start + 2.65;
  const signatureShape: FireworkStyle =
    config.version === 'jowa' || config.version === 'pamilya' || config.version === 'ofw'
      ? 'heart'
      : 'star';

  const textFireworks: TextFireworkCue[] = [
    {
      text: config.to.toUpperCase(),
      launchTime: nameBurstTime - 0.64,
      burstTime: nameBurstTime,
      holdDuration: 4.55,
      y: 0.25,
      maxWidthRatio: 0.9,
      color: palette.textColors[0],
      secondaryColor: palette.textColors[1] ?? palette.burstColors[0],
      seed: Math.floor(rng() * 1e9),
    },
    {
      text: '2027',
      launchTime: yearBurstTime - 0.58,
      burstTime: yearBurstTime,
      holdDuration: 3.0,
      y: 0.47,
      maxWidthRatio: 0.52,
      color: palette.textColors[2] ?? palette.burstColors[1],
      secondaryColor: palette.textColors[0],
      seed: Math.floor(rng() * 1e9),
    },
  ];

  addFirework(nameBurstTime + 0.28, 0.13, 0.2, signatureShape, 1.12, 0.7, false);
  addFirework(nameBurstTime + 0.4, 0.87, 0.2, signatureShape, 1.12, 0.7, false);
  addFirework(nameBurstTime + 1.25, 0.15, 0.34, 'spiralComet', 1.04, 0.66, true);
  addFirework(nameBurstTime + 1.38, 0.85, 0.34, 'spiralComet', 1.04, 0.66, true);
  addFirework(yearBurstTime + 0.2, 0.14, 0.4, 'ghostShell', 1.08, 0.68, false);
  addFirework(yearBurstTime + 0.34, 0.86, 0.4, 'kamuro', 1.12, 0.68, true);

  // ==========================================================
  // ACT 3: LUXURY WEEPING HORSETAIL PLUMES BEHIND WRAPPED HIRIT
  // ==========================================================
  addFirework(hirit.start + 0.26, 0.14, 0.15, 'horsetail', 1.08, 0.46, false);
  addFirework(hirit.start + 1.48, 0.86, 0.15, 'horsetail', 1.08, 0.46, false);
  addFirework(hirit.start + 2.35, 0.5, 0.14, 'brocade', 0.96, 0.42, false);

  // ==========================================================
  // ACT 4: 8.4s CHAMPIONSHIP MANILA BAY PYROMUSICAL SHOWCASE!
  // ==========================================================
  const p0 = pyroDrop.start;
  // Movement A: Grand Opening Piano Wave + Crisscrossing X-Mines!
  addFirework(beatOffset(p0, 0.35), 0.5, 0.28, 'sweepingWave', 1.26, 0.86, true);
  addFirework(beatOffset(p0, 1.5), 0.5, 0.38, 'xCross', 1.24, 0.84, false);

  // Movement B: Twin Japanese Chameleon Ghost Shells + Spinning Tourbillons!
  addFirework(beatOffset(p0, 2.7), 0.24, 0.2, 'ghostShell', 1.36, 0.88, false);
  addFirework(beatOffset(p0, 3.1), 0.76, 0.2, 'ghostShell', 1.36, 0.88, false);
  addFirework(beatOffset(p0, 4.3), 0.34, 0.25, 'spiralComet', 1.24, 0.82, true);
  addFirework(beatOffset(p0, 4.6), 0.66, 0.25, 'spiralComet', 1.24, 0.82, true);

  // Movement C: Championship Multi-Break Triple Crown + Crossettes + Strobe Sky!
  addFirework(beatOffset(p0, 5.8), 0.5, 0.18, 'tripleCrown', 1.5, 0.94, true);
  addFirework(beatOffset(p0, 7.1), 0.2, 0.26, 'crossette', 1.28, 0.84, false);
  addFirework(beatOffset(p0, 7.45), 0.8, 0.26, 'crossette', 1.28, 0.84, false);
  addFirework(beatOffset(p0, 8.6), 0.5, 0.4, 'fanMine', 1.32, 0.86, false);
  addFirework(beatOffset(p0, 9.8), 0.28, 0.21, 'doubleRing', 1.32, 0.84, false);
  addFirework(beatOffset(p0, 10.15), 0.72, 0.21, 'strobePeony', 1.38, 0.88, false);

  // Movement D: Saturn Twins + Golden Curtain Waterfall + Horsetails + Confetti!
  addFirework(beatOffset(p0, 11.4), 0.26, 0.22, 'saturn', 1.3, 0.84, false);
  addFirework(beatOffset(p0, 11.8), 0.74, 0.22, 'saturn', 1.3, 0.84, false);
  addFirework(beatOffset(p0, 12.9), 0.5, 0.16, 'goldCurtain', 1.44, 0.86, false);
  addFirework(beatOffset(p0, 13.7), 0.18, 0.18, 'horsetail', 1.26, 0.74, false);
  addFirework(beatOffset(p0, 14.0), 0.82, 0.18, 'horsetail', 1.26, 0.74, false);
  addFirework(beatOffset(p0, 14.8), 0.28, 0.23, 'heart', 1.18, 0.74, false);
  addFirework(beatOffset(p0, 15.1), 0.72, 0.23, 'star', 1.18, 0.74, false);
  addFirework(beatOffset(p0, 15.6), 0.5, 0.18, 'confettiShower', 1.28, 0.72, false);

  // ==========================================================
  // ACT 5: NIAGARA GOLDEN CURTAIN & WEEPING GOLD BEHIND MESSAGE
  // ==========================================================
  addFirework(message.start + 0.2, 0.5, 0.14, 'goldCurtain', 1.3, 0.44, false);
  addFirework(message.start + 1.25, 0.14, 0.16, 'horsetail', 1.16, 0.44, false);
  addFirework(message.start + 2.15, 0.86, 0.16, 'horsetail', 1.16, 0.44, false);
  addFirework(message.start + 3.05, 0.5, 0.14, signatureShape, 1.0, 0.42, false);

  // ==========================================================
  // ACT 6: 5.0s UNFORGETTABLE MOA GRAND FINALE ("SKY OF GOLD!")
  // ==========================================================
  const f0 = finale.start;
  const finalePattern: Array<[number, number, number, FireworkStyle, number]> = [
    [0.05, 0.5, 0.36, 'xCross', 1.34],
    [0.36, 0.5, 0.28, 'sweepingWave', 1.32],
    [0.78, 0.5, 0.41, 'fanMine', 1.32],
    [1.12, 0.2, 0.21, 'ghostShell', 1.36],
    [1.26, 0.8, 0.21, 'ghostShell', 1.36],
    [1.62, 0.24, 0.24, 'crossette', 1.3],
    [1.76, 0.5, 0.17, 'tripleCrown', 1.54],
    [1.9, 0.76, 0.24, 'crossette', 1.3],
    [2.26, 0.18, 0.26, 'spiralComet', 1.28],
    [2.38, 0.82, 0.26, 'spiralComet', 1.28],
    [2.72, 0.3, 0.21, 'saturn', 1.34],
    [2.86, 0.7, 0.21, 'saturn', 1.34],
    [3.16, 0.18, 0.2, 'heart', 1.24],
    [3.28, 0.82, 0.2, 'star', 1.24],
    [3.56, 0.32, 0.18, 'doubleRing', 1.44],
    [3.7, 0.68, 0.18, 'strobePeony', 1.48],
    [3.92, 0.5, 0.17, 'confettiShower', 1.48],
    [4.06, 0.22, 0.16, 'horsetail', 1.42],
    [4.14, 0.78, 0.16, 'horsetail', 1.42],
    [4.26, 0.5, 0.21, 'tripleCrown', 1.62],
    [4.44, 0.5, 0.15, 'goldCurtain', 1.58],
    [4.62, 0.5, 0.16, 'kamuro', 1.68],
    [4.74, 0.5, 0.22, 'crackle', 1.54],
  ];

  finalePattern.forEach(([offset, x, y, style, scale], i) => {
    addFirework(
      f0 + offset,
      x,
      y,
      style,
      scale,
      0.92,
      i === 0 || i === 1 || i === 6 || i === 15 || i === 19 || i === 21
    );
  });

  fireworks.sort((a, b) => a.burstTime - b.burstTime);

  const torototCues: TorototCue[] = [
    { time: midnightTime, duration: 0.88, baseFreq: 440, volume: 0.68 },
    { time: midnightTime + 0.92, duration: 0.44, baseFreq: 554.37, volume: 0.56 },
    { time: finale.start + 0.14, duration: 0.82, baseFreq: 523.25, volume: 0.64 },
    { time: finale.start + 3.45, duration: 1.05, baseFreq: 659.25, volume: 0.68 },
  ];

  return {
    totalDuration,
    bpm,
    musicStyle,
    acts: {
      countdown,
      nameSky,
      hirit,
      pyroDrop,
      message,
      finale,
    },
    countdownBeats,
    midnightTime,
    fireworks,
    textFireworks,
    torototCues,
  };
}
