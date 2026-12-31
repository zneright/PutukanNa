import type { GreetingConfig } from '../core/state';
import { getActiveRecapCards, type RecapCard } from '../data/recap';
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
  | 'fanMine';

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
  acts: {
    countdown: TimeSpan;
    nameSky: TimeSpan;
    hirit: TimeSpan;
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
  const colors = palette.burstColors;
  const seedBase = hashString(
    `${config.to}|${config.version}|${config.palette}|${config.recap ? 1 : 0}|${config.clips.join(',')}`
  );
  const rng = mulberry32(seedBase);

  const countdown: TimeSpan = { start: 0, end: 4.8 };
  const midnightTime = 3.55;

  const countdownBeats: CountdownBeat[] = [5, 4, 3, 2, 1].map((num, idx) => ({
    time: 0.25 + idx * 0.65,
    number: num,
  }));

  const nameSky: TimeSpan = { start: countdown.end, end: 10.1 };
  const hirit: TimeSpan = { start: nameSky.end, end: 12.9 };

  const activeCards = getActiveRecapCards(
    config.recap,
    config.clips,
    config.tiktokIds
  );
  const hasRecap = activeCards.length > 0;
  const introDur = hasRecap ? 0.65 : 0;
  const recapIntro: TimeSpan = { start: hirit.end, end: hirit.end + introDur };

  // Sweet-spot 1.75s real-video preview cuts (2.0s for custom TikTok embeds)
  const recapStart = recapIntro.end;
  let cursor = recapStart;
  const recapSlides: RecapSlideCue[] = activeCards.map((card, index) => {
    const dur = card.tiktokVideoId ? 2.0 : 1.75;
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
  const recapEnd = cursor;
  const recap: TimeSpan = { start: recapStart, end: recapEnd };

  const message: TimeSpan = { start: recapEnd, end: recapEnd + 4.0 };
  const finale: TimeSpan = { start: message.end, end: message.end + 3.4 };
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
    const flight = style === 'fanMine' ? 0.25 : 0.45 + rng() * 0.2;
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

  // =====================================================
  // ACT 1: COUNTDOWN SALVOS & MIDNIGHT PYROMUSICAL DROP!
  // =====================================================
  addFirework(1.05, 0.5, 0.42, 'fanMine', 0.92, 0.56, false);
  addFirework(2.15, 0.8, 0.24, 'saturn', 0.95, 0.58, true);
  addFirework(2.95, 0.2, 0.23, 'crossette', 0.96, 0.6, false);

  // Midnight 2027 Explosion — V-Formation Brocade, Saturn & Kamuro!
  addFirework(midnightTime, 0.5, 0.21, 'brocade', 1.46, 0.98, true);
  addFirework(midnightTime + 0.14, 0.22, 0.26, 'saturn', 1.24, 0.86, false);
  addFirework(midnightTime + 0.22, 0.78, 0.26, 'saturn', 1.24, 0.86, false);
  addFirework(midnightTime + 0.36, 0.5, 0.4, 'fanMine', 1.18, 0.84, false);
  addFirework(midnightTime + 0.64, 0.34, 0.19, 'crossette', 1.22, 0.82, false);
  addFirework(midnightTime + 0.78, 0.66, 0.19, 'crossette', 1.22, 0.82, false);
  addFirework(midnightTime + 0.96, 0.5, 0.19, 'kamuro', 1.34, 0.88, false);

  // =====================================================
  // ACT 2: SKY-NAME PYROTECHNICS + THEMED FLANKING SHELLS
  // =====================================================
  const nameBurstTime = nameSky.start + 0.65;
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
      holdDuration: 4.4,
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
      holdDuration: 2.9,
      y: 0.49,
      maxWidthRatio: 0.52,
      color: palette.textColors[2] ?? palette.burstColors[1],
      secondaryColor: palette.textColors[0],
      seed: Math.floor(rng() * 1e9),
    },
  ];

  // Symmetric heart/star & brocade shells framing the sky name (zero banners!)
  addFirework(nameBurstTime + 0.32, 0.14, 0.21, signatureShape, 1.04, 0.68, false);
  addFirework(nameBurstTime + 0.44, 0.86, 0.21, signatureShape, 1.04, 0.68, false);
  addFirework(yearBurstTime + 0.24, 0.15, 0.41, 'brocade', 1.0, 0.64, false);
  addFirework(yearBurstTime + 0.36, 0.85, 0.41, 'kamuro', 1.04, 0.68, true);

  // =====================================================
  // ACT 3: SOFT KAMURO RAIN BEHIND HIRIT QUOTE
  // =====================================================
  addFirework(hirit.start + 0.32, 0.15, 0.16, 'kamuro', 0.95, 0.42, false);
  addFirework(hirit.start + 1.52, 0.85, 0.16, 'brocade', 0.94, 0.42, false);

  // =====================================================
  // ACT 4: CORNER CROSSETTE & CRACKLE ACCENTS DURING RECAP
  // =====================================================
  for (let i = 0; i < recapSlides.length; i += 2) {
    const slide = recapSlides[i];
    addFirework(
      slide.start + 0.2,
      i % 4 === 0 ? 0.11 : 0.89,
      0.13,
      i % 4 === 0 ? 'crossette' : 'crackle',
      0.74,
      0.24,
      false
    );
  }

  // =====================================================
  // ACT 5: DREAMY GOLDEN BROCADE WILLOWS BEHIND MESSAGE
  // =====================================================
  addFirework(message.start + 0.28, 0.16, 0.17, 'brocade', 1.08, 0.44, false);
  addFirework(message.start + 1.55, 0.84, 0.17, 'kamuro', 1.1, 0.44, false);
  addFirework(message.start + 2.75, 0.5, 0.15, signatureShape, 0.92, 0.42, false);

  // =====================================================
  // ACT 6: MOA / BGC GRAND PYROMUSICAL FINALE!
  // =====================================================
  const finalePattern: Array<[number, number, number, FireworkStyle, number]> = [
    [0.06, 0.5, 0.42, 'fanMine', 1.26],
    [0.36, 0.22, 0.24, 'crossette', 1.26],
    [0.5, 0.5, 0.18, 'crossette', 1.32],
    [0.64, 0.78, 0.24, 'crossette', 1.26],
    [1.02, 0.26, 0.26, 'saturn', 1.28],
    [1.18, 0.74, 0.26, 'saturn', 1.28],
    [1.52, 0.18, 0.22, 'heart', 1.16],
    [1.68, 0.82, 0.22, 'star', 1.16],
    [1.98, 0.35, 0.2, 'brocade', 1.38],
    [2.16, 0.65, 0.2, 'brocade', 1.38],
    [2.44, 0.5, 0.25, 'crackle', 1.44],
    [2.68, 0.5, 0.17, 'kamuro', 1.56],
  ];

  finalePattern.forEach(([offset, x, y, style, scale], i) => {
    addFirework(
      finale.start + offset,
      x,
      y,
      style,
      scale,
      0.88,
      i === 0 || i === 4 || i === 11
    );
  });

  fireworks.sort((a, b) => a.burstTime - b.burstTime);

  const torototCues: TorototCue[] = [
    { time: midnightTime, duration: 0.85, baseFreq: 440, volume: 0.66 },
    { time: midnightTime + 0.9, duration: 0.42, baseFreq: 554.37, volume: 0.54 },
    { time: finale.start + 0.14, duration: 0.78, baseFreq: 523.25, volume: 0.62 },
    { time: finale.start + 1.85, duration: 0.98, baseFreq: 659.25, volume: 0.66 },
  ];

  return {
    totalDuration,
    acts: {
      countdown,
      nameSky,
      hirit,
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
