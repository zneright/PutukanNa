import type { GreetingConfig } from '../core/state';
import { getActiveRecapCards, SONGS, type RecapCard } from '../data/recap';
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
  | 'strobePeony';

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

export interface RecapSlideCue {
  card: RecapCard;
  start: number;
  end: number;
  index: number;
  total: number;
}

export interface ShowTimeline {
  totalDuration: number;
  bpm: number;
  acts: {
    countdown: TimeSpan;
    nameSky: TimeSpan;
    hirit: TimeSpan;
    pyroDrop: TimeSpan;
    recapIntro: TimeSpan;
    recap: TimeSpan;
    message: TimeSpan;
    finale: TimeSpan;
  };
  countdownBeats: CountdownBeat[];
  midnightTime: number;
  recapSlides: RecapSlideCue[];
  fireworks: FireworkCue[];
  textFireworks: TextFireworkCue[];
  torototCues: TorototCue[];
}

export function buildShowTimeline(config: GreetingConfig): ShowTimeline {
  const palette = PALETTES[config.palette];
  const songDef = SONGS[config.song];
  const bpm = songDef.bpm;
  const beatDur = 60 / bpm;
  const colors = palette.burstColors;
  const seedBase = hashString(
    `${config.to}|${config.version}|${config.palette}|${config.song}|${config.recap ? 1 : 0}|${config.clips.join(',')}`
  );
  const rng = mulberry32(seedBase);

  const countdown: TimeSpan = { start: 0, end: 4.8 };
  const midnightTime = 3.55;

  const countdownBeats: CountdownBeat[] = [5, 4, 3, 2, 1].map((num, idx) => ({
    time: 0.25 + idx * 0.65,
    number: num,
  }));

  const nameSky: TimeSpan = { start: countdown.end, end: 10.2 };
  const hirit: TimeSpan = { start: nameSky.end, end: 13.0 };

  const activeCards = getActiveRecapCards(
    config.recap,
    config.clips,
    config.tiktokIds
  );
  const hasRecap = activeCards.length > 0;

  let recapIntro: TimeSpan;
  let recap: TimeSpan;
  let pyroDrop: TimeSpan;
  let recapSlides: RecapSlideCue[] = [];
  let afterMidShow = hirit.end;

  if (hasRecap) {
    // Optional 60fps Canvas TikTok × Spotify Wrapped Kinetic Meme Cards (1.5s snappy cuts!)
    recapIntro = { start: hirit.end, end: hirit.end + 0.65 };
    let cursor = recapIntro.end;
    recapSlides = activeCards.map((card, index) => {
      const dur = 1.5;
      const slide: RecapSlideCue = {
        card,
        start: cursor,
        end: cursor + dur,
        index,
        total: activeCards.length,
      };
      cursor += dur;
      return slide;
    });
    recap = { start: recapIntro.end, end: cursor };
    pyroDrop = { start: cursor, end: cursor };
    afterMidShow = cursor;
  } else {
    // PURE PYROMUSICAL MODE: Dedicated 6.6s unobstructed MOA / Manila Bay Fireworks Interlude!
    recapIntro = { start: hirit.end, end: hirit.end };
    recap = { start: hirit.end, end: hirit.end };
    pyroDrop = { start: hirit.end, end: hirit.end + 6.6 };
    afterMidShow = pyroDrop.end;
  }

  const message: TimeSpan = { start: afterMidShow, end: afterMidShow + 4.2 };
  const finale: TimeSpan = { start: message.end, end: message.end + 4.2 };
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
      style === 'fanMine' || style === 'sweepingWave'
        ? 0.22
        : style === 'goldCurtain'
          ? 0.35
          : 0.46 + rng() * 0.18;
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

  // Helper to snap musical drops softly onto the song's BPM beat grid
  const beatOffset = (base: number, beats: number) =>
    Number((base + beats * Math.min(0.65, Math.max(0.38, beatDur))).toFixed(3));

  // =====================================================
  // ACT 1: COUNTDOWN SALVOS & MIDNIGHT PYROMUSICAL DROP!
  // =====================================================
  addFirework(0.95, 0.5, 0.42, 'fanMine', 0.96, 0.58, false);
  addFirework(2.1, 0.8, 0.24, 'doubleRing', 0.98, 0.62, true);
  addFirework(2.9, 0.2, 0.23, 'crossette', 0.98, 0.62, false);

  // Midnight 2027 Explosion — V-Formation Brocade, Saturn, DoubleRing & StrobePeony!
  addFirework(midnightTime, 0.5, 0.21, 'brocade', 1.48, 0.98, true);
  addFirework(midnightTime + 0.14, 0.22, 0.26, 'saturn', 1.26, 0.86, false);
  addFirework(midnightTime + 0.22, 0.78, 0.26, 'saturn', 1.26, 0.86, false);
  addFirework(midnightTime + 0.38, 0.5, 0.4, 'fanMine', 1.22, 0.84, false);
  addFirework(midnightTime + 0.64, 0.33, 0.19, 'doubleRing', 1.24, 0.82, false);
  addFirework(midnightTime + 0.78, 0.67, 0.19, 'strobePeony', 1.26, 0.84, false);
  addFirework(midnightTime + 0.98, 0.5, 0.19, 'kamuro', 1.38, 0.88, false);

  // =====================================================
  // ACT 2: SKY-NAME PYROTECHNICS + THEMED FLANKING SHELLS
  // =====================================================
  const nameBurstTime = nameSky.start + 0.62;
  const yearBurstTime = nameSky.start + 2.55;
  const signatureShape: FireworkStyle =
    config.version === 'jowa' || config.version === 'pamilya' || config.version === 'ofw'
      ? 'heart'
      : 'star';

  const textFireworks: TextFireworkCue[] = [
    {
      text: config.to.toUpperCase(),
      launchTime: nameBurstTime - 0.62,
      burstTime: nameBurstTime,
      holdDuration: 4.45,
      y: 0.26,
      maxWidthRatio: 0.9,
      color: palette.textColors[0],
      secondaryColor: palette.textColors[1] ?? palette.burstColors[0],
      seed: Math.floor(rng() * 1e9),
    },
    {
      text: '2027',
      launchTime: yearBurstTime - 0.58,
      burstTime: yearBurstTime,
      holdDuration: 2.95,
      y: 0.49,
      maxWidthRatio: 0.52,
      color: palette.textColors[2] ?? palette.burstColors[1],
      secondaryColor: palette.textColors[0],
      seed: Math.floor(rng() * 1e9),
    },
  ];

  addFirework(nameBurstTime + 0.3, 0.14, 0.21, signatureShape, 1.06, 0.68, false);
  addFirework(nameBurstTime + 0.42, 0.86, 0.21, signatureShape, 1.06, 0.68, false);
  addFirework(yearBurstTime + 0.22, 0.15, 0.41, 'doubleRing', 1.02, 0.66, false);
  addFirework(yearBurstTime + 0.34, 0.85, 0.41, 'kamuro', 1.06, 0.68, true);

  // =====================================================
  // ACT 3: SOFT KAMURO RAIN BEHIND HIRIT QUOTE
  // =====================================================
  addFirework(hirit.start + 0.3, 0.15, 0.16, 'kamuro', 0.98, 0.42, false);
  addFirework(hirit.start + 1.5, 0.85, 0.16, 'brocade', 0.96, 0.42, false);

  // =====================================================
  // ACT 4: BPM-SYNCED PYROMUSICAL CONCERT DROP OR 60FPS MEME CARDS
  // =====================================================
  if (!hasRecap) {
    // Pure Manila Bay / MOA PyroMusical Showcase!
    const p0 = pyroDrop.start;
    addFirework(beatOffset(p0, 0.4), 0.5, 0.28, 'sweepingWave', 1.16, 0.84, true);
    addFirework(beatOffset(p0, 2.2), 0.24, 0.22, 'doubleRing', 1.26, 0.82, false);
    addFirework(beatOffset(p0, 2.6), 0.76, 0.22, 'doubleRing', 1.26, 0.82, false);
    addFirework(beatOffset(p0, 4.0), 0.5, 0.19, 'strobePeony', 1.38, 0.9, true);
    addFirework(beatOffset(p0, 5.2), 0.2, 0.27, 'crossette', 1.22, 0.82, false);
    addFirework(beatOffset(p0, 5.5), 0.8, 0.27, 'crossette', 1.22, 0.82, false);
    addFirework(beatOffset(p0, 6.8), 0.5, 0.4, 'fanMine', 1.24, 0.84, false);
    addFirework(beatOffset(p0, 8.2), 0.32, 0.21, 'saturn', 1.24, 0.84, false);
    addFirework(beatOffset(p0, 8.6), 0.68, 0.21, 'saturn', 1.24, 0.84, false);
    addFirework(beatOffset(p0, 10.0), 0.5, 0.18, 'goldCurtain', 1.36, 0.86, false);
    addFirework(beatOffset(p0, 11.4), 0.26, 0.24, 'heart', 1.12, 0.72, false);
    addFirework(beatOffset(p0, 11.8), 0.74, 0.24, 'star', 1.12, 0.72, false);
  } else {
    // Choreographed corner concert accents framing 60fps Wrapped Meme Cards!
    const styles: FireworkStyle[] = [
      'crossette',
      'doubleRing',
      'strobePeony',
      'crackle',
    ];
    for (let i = 0; i < recapSlides.length; i += 2) {
      const slide = recapSlides[i];
      addFirework(
        slide.start + 0.18,
        i % 4 === 0 ? 0.11 : 0.89,
        0.13,
        styles[(i / 2) % styles.length],
        0.8,
        0.26,
        false
      );
    }
  }

  // =====================================================
  // ACT 5: NIAGARA GOLDEN CURTAIN BEHIND PERSONAL MESSAGE
  // =====================================================
  addFirework(message.start + 0.22, 0.5, 0.15, 'goldCurtain', 1.22, 0.44, false);
  addFirework(message.start + 1.45, 0.15, 0.18, 'brocade', 1.06, 0.42, false);
  addFirework(message.start + 2.35, 0.85, 0.18, 'kamuro', 1.08, 0.42, false);
  addFirework(message.start + 3.2, 0.5, 0.15, signatureShape, 0.94, 0.4, false);

  // =====================================================
  // ACT 6: MOA / MANILA BAY GRAND PYROMUSICAL FINALE!
  // =====================================================
  const f0 = finale.start;
  const finalePattern: Array<[number, number, number, FireworkStyle, number]> = [
    [0.06, 0.5, 0.3, 'sweepingWave', 1.24],
    [0.48, 0.5, 0.42, 'fanMine', 1.28],
    [0.92, 0.2, 0.24, 'crossette', 1.26],
    [1.06, 0.5, 0.18, 'doubleRing', 1.38],
    [1.2, 0.8, 0.24, 'crossette', 1.26],
    [1.62, 0.26, 0.25, 'saturn', 1.3],
    [1.76, 0.74, 0.25, 'saturn', 1.3],
    [2.14, 0.18, 0.22, 'heart', 1.18],
    [2.28, 0.82, 0.22, 'star', 1.18],
    [2.64, 0.34, 0.2, 'brocade', 1.4],
    [2.8, 0.66, 0.2, 'strobePeony', 1.42],
    [3.16, 0.5, 0.23, 'crackle', 1.48],
    [3.38, 0.5, 0.16, 'goldCurtain', 1.5],
    [3.56, 0.5, 0.17, 'kamuro', 1.6],
  ];

  finalePattern.forEach(([offset, x, y, style, scale], i) => {
    addFirework(
      f0 + offset,
      x,
      y,
      style,
      scale,
      0.9,
      i === 0 || i === 3 || i === 10 || i === 13
    );
  });

  fireworks.sort((a, b) => a.burstTime - b.burstTime);

  const torototCues: TorototCue[] = [
    { time: midnightTime, duration: 0.85, baseFreq: 440, volume: 0.66 },
    { time: midnightTime + 0.9, duration: 0.42, baseFreq: 554.37, volume: 0.54 },
    { time: finale.start + 0.14, duration: 0.78, baseFreq: 523.25, volume: 0.62 },
    { time: finale.start + 2.35, duration: 0.98, baseFreq: 659.25, volume: 0.66 },
  ];

  return {
    totalDuration,
    bpm,
    acts: {
      countdown,
      nameSky,
      hirit,
      pyroDrop,
      recapIntro,
      recap,
      message,
      finale,
    },
    countdownBeats,
    midnightTime,
    recapSlides,
    fireworks,
    textFireworks,
    torototCues,
  };
}
