export type ClipCategory = 'geng' | 'memes' | 'music' | 'sports' | 'trends';

export type SongId =
  | 'sb19'
  | 'stars'
  | 'mapa'
  | 'ulti'
  | 'hevabi'
  | 'oside'
  | 'budots'
  | 'multo'
  | 'none';

export interface SongDefinition {
  id: SongId;
  label: string;
  shortLabel: string;
  emoji: string;
  vibe: string;
  primaryYouTubeId: string | null;
  fallbackYouTubeId: string | null;
  startSec: number;
}

export const SONG_ORDER: SongId[] = [
  'sb19',
  'stars',
  'mapa',
  'ulti',
  'hevabi',
  'oside',
  'budots',
  'multo',
  'none',
];

export const SONGS: Record<SongId, SongDefinition> = {
  sb19: {
    id: 'sb19',
    label: 'SB19 — Memories',
    shortLabel: 'SB19 • Memories',
    emoji: '🎵',
    vibe: 'Default emotional NYE',
    primaryYouTubeId: 'qlklEF_fySU',
    fallbackYouTubeId: 'ccb_-47G2xo',
    startSec: 50,
  },
  stars: {
    id: 'stars',
    label: 'SB19 — Shooting for the Stars',
    shortLabel: 'SB19 • Shooting for the Stars',
    emoji: '✨',
    vibe: 'Inspiring 2027 dreams',
    primaryYouTubeId: 'vkzu7s20TAU',
    fallbackYouTubeId: 'qlklEF_fySU',
    startSec: 46,
  },
  mapa: {
    id: 'mapa',
    label: 'SB19 — MAPA',
    shortLabel: 'SB19 • MAPA',
    emoji: '💛',
    vibe: 'Pamilya & OFW anthem',
    primaryYouTubeId: 'DDyr3DbTPtk',
    fallbackYouTubeId: 'xIfWCE2ESuo',
    startSec: 55,
  },
  ulti: {
    id: 'ulti',
    label: 'Grizzy Bub — ULTI AGAD',
    shortLabel: 'ULTI AGAD 🔥',
    emoji: '🔥',
    vibe: 'Viral TikTok hype',
    primaryYouTubeId: 'nYco9PZrNn4',
    fallbackYouTubeId: 'DpzPkt2T3kw',
    startSec: 24,
  },
  hevabi: {
    id: 'hevabi',
    label: 'Hev Abi — Alam Mo Ba Girl',
    shortLabel: 'Hev Abi • Geng Geng',
    emoji: '😎',
    vibe: 'Pinoy hip-hop chill',
    primaryYouTubeId: 'YYWJj2ImR30',
    fallbackYouTubeId: null,
    startSec: 38,
  },
  oside: {
    id: 'oside',
    label: 'O Side Mafia — Get Low',
    shortLabel: 'O Side Mafia • Get Low',
    emoji: '🔊',
    vibe: 'Geng geng party',
    primaryYouTubeId: 'cGxb2w-EsOg',
    fallbackYouTubeId: null,
    startSec: 32,
  },
  budots: {
    id: 'budots',
    label: 'Geng Geng Budots 2026',
    shortLabel: 'Budots 2026 🕺',
    emoji: '🎉',
    vibe: 'Kalye midnight party',
    primaryYouTubeId: 'GUvkBn2W24k',
    fallbackYouTubeId: null,
    startSec: 28,
  },
  multo: {
    id: 'multo',
    label: 'Cup of Joe — Multo',
    shortLabel: 'Cup of Joe • Multo',
    emoji: '🎸',
    vibe: 'OPM feels',
    primaryYouTubeId: 'YGNOrGlYSmk',
    fallbackYouTubeId: null,
    startSec: 48,
  },
  none: {
    id: 'none',
    label: 'Fireworks SFX Only',
    shortLabel: 'Fireworks SFX',
    emoji: '🎆',
    vibe: 'No YouTube music',
    primaryYouTubeId: null,
    fallbackYouTubeId: null,
    startSec: 0,
  },
};

export function isSongId(value: unknown): value is SongId {
  return typeof value === 'string' && value in SONGS;
}

export interface RecapCard {
  id: string;
  index: number;
  category: ClipCategory;
  title: string;
  punchline: string;
  accent: string;
  imagePath: string;
  watchUrl: string;
  youtubeVideoId?: string;
  youtubeStartSec?: number;
  tiktokVideoId?: string;
}

export const CLIP_CATEGORIES: Array<{ id: ClipCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All (30)' },
  { id: 'geng', label: '🔥 Geng Geng' },
  { id: 'memes', label: '😂 TikTok Memes' },
  { id: 'music', label: '🎵 SB19 & OPM' },
  { id: 'sports', label: '🏆 PH Sports' },
  { id: 'trends', label: '✨ Manila' },
];

export const MAX_SELECTED_CLIPS = 10;

export const CLIP_CATALOG: RecapCard[] = [
  // 🔥 GENG GENG & HYPE (0..4)
  {
    id: 'ulti-agad',
    index: 0,
    category: 'geng',
    title: 'Grizzy Bub — ULTI AGAD',
    punchline: 'Sinagad ko sa 2026 — ulti agad sa 2027! 🔥',
    accent: '#ff334b',
    imagePath: './memes/pitik-queen.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=nYco9PZrNn4',
    youtubeVideoId: 'nYco9PZrNn4',
    youtubeStartSec: 24,
  },
  {
    id: 'hev-abi',
    index: 1,
    category: 'geng',
    title: 'Hev Abi — Alam Mo Ba Girl',
    punchline: 'Alam mo ba, 2027 na pero solid pa rin ang vibe! 😎',
    accent: '#a855f7',
    imagePath: './memes/goodness-gracious.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=YYWJj2ImR30',
    youtubeVideoId: 'YYWJj2ImR30',
    youtubeStartSec: 38,
  },
  {
    id: 'oside-getlow',
    index: 2,
    category: 'geng',
    title: 'O Side Mafia — Get Low',
    punchline: 'Geng geng energy hanggang Media Noche! 🔊',
    accent: '#00f2ea',
    imagePath: './memes/pitik-queen.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=cGxb2w-EsOg',
    youtubeVideoId: 'cGxb2w-EsOg',
    youtubeStartSec: 32,
  },
  {
    id: 'boss-toyo-geng',
    index: 3,
    category: 'geng',
    title: 'Boss Toyo — Geng Geng',
    punchline: 'Puno ng hype at blessings ang 2027 tropa!',
    accent: '#facc15',
    imagePath: './memes/linda-719.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=7_2fMFvCbPk',
    youtubeVideoId: '7_2fMFvCbPk',
    youtubeStartSec: 30,
  },
  {
    id: 'geng-budots',
    index: 4,
    category: 'geng',
    title: 'Geng Geng Budots 2026',
    punchline: 'Walang aawat — Budots hanggang alas-dose! 🕺',
    accent: '#4ade80',
    imagePath: './memes/pitik-queen.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=GUvkBn2W24k',
    youtubeVideoId: 'GUvkBn2W24k',
    youtubeStartSec: 28,
  },

  // 😂 VIRAL TIKTOK MEMES (5..13)
  {
    id: 'linda-719',
    index: 5,
    category: 'memes',
    title: 'Linda Walker (719)',
    punchline: 'Si Linda 719 ang exam. Tayo, 7:19 na nasa kama pa rin.',
    accent: '#facc15',
    imagePath: './memes/linda-719.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=eRkxeu8Uqjs',
    youtubeVideoId: 'eRkxeu8Uqjs',
    youtubeStartSec: 12,
  },
  {
    id: 'pitik-queen',
    index: 6,
    category: 'memes',
    title: 'Pitik Queen',
    punchline: 'Hawak niya ang beat. Tayo, hawak lang ang lumpia.',
    accent: '#ec4899',
    imagePath: './memes/pitik-queen.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=wkKVIVEYxDY',
    youtubeVideoId: 'wkKVIVEYxDY',
    youtubeStartSec: 10,
  },
  {
    id: 'sharmaine-melanie',
    index: 7,
    category: 'memes',
    title: 'Sharmaine & Melanie',
    punchline: 'Pati orange at avocado, may character development sa 2026.',
    accent: '#fb923c',
    imagePath: './memes/sharmaine-melanie.jpg',
    watchUrl: 'https://www.youtube.com/shorts/v5Vj-logk_E',
    youtubeVideoId: 'v5Vj-logk_E',
    youtubeStartSec: 8,
  },
  {
    id: 'goodness-gracious',
    index: 8,
    category: 'memes',
    title: 'Goodness Gracious!',
    punchline: 'Official reaction pag nakita ang total ng bills.',
    accent: '#a855f7',
    imagePath: './memes/goodness-gracious.jpg',
    watchUrl: 'https://www.youtube.com/shorts/A-mLurP8F24',
    youtubeVideoId: 'A-mLurP8F24',
    youtubeStartSec: 3,
  },
  {
    id: 'punch-monkey',
    index: 9,
    category: 'memes',
    title: 'Punch the Baby Monkey',
    punchline: 'Yakap sa plushie sa 2026 — yakap din sa 2027 🧡',
    accent: '#4ade80',
    imagePath: './memes/punch-monkey.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=0T-y83-6geU',
    youtubeVideoId: '0T-y83-6geU',
    youtubeStartSec: 8,
  },
  {
    id: 'anti-kamote',
    index: 10,
    category: 'memes',
    title: 'Anti-Kamote Gang',
    punchline: 'Bawal na ang kamote sa 2027 — safe vibes lang!',
    accent: '#38bdf8',
    imagePath: './memes/karylle-method.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=dFHNS5jwWaM',
    youtubeVideoId: 'dFHNS5jwWaM',
    youtubeStartSec: 18,
  },
  {
    id: 'sassa-gurl',
    index: 11,
    category: 'memes',
    title: 'Sassa Gurl Holiday TikToks',
    punchline: 'Mima energy hanggang Bagong Taon! 💅',
    accent: '#f472b6',
    imagePath: './memes/goodness-gracious.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=-342xiLSAjM',
    youtubeVideoId: '-342xiLSAjM',
    youtubeStartSec: 14,
  },
  {
    id: 'mimiyuuuh-mukbang',
    index: 12,
    category: 'memes',
    title: 'Mimiyuuuh Holiday Mukbang',
    punchline: 'Media Noche goals — drink your water, 2027 na! 🍗',
    accent: '#fbbf24',
    imagePath: './memes/sharmaine-melanie.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=QVk8brrTkWw',
    youtubeVideoId: 'QVk8brrTkWw',
    youtubeStartSec: 26,
  },
  {
    id: 'ale-bloomfields',
    index: 13,
    category: 'memes',
    title: 'The Bloomfields — "Ale"',
    punchline: 'Nasa langit na ba ako? Fit-check muna sa 2027! 🕺',
    accent: '#38bdf8',
    imagePath: './memes/pitik-queen.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=3W95CgKonWM',
    youtubeVideoId: '3W95CgKonWM',
    youtubeStartSec: 40,
  },

  // 🎵 SB19, P-POP & OPM (14..20)
  {
    id: 'sb19-dam',
    index: 14,
    category: 'music',
    title: 'SB19 — "DAM" Live',
    punchline: 'P-Pop Kings energy papasok ng 2027! 🔥',
    accent: '#facc15',
    imagePath: './memes/linda-719.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=Pb50L0i8GCE',
    youtubeVideoId: 'Pb50L0i8GCE',
    youtubeStartSec: 32,
  },
  {
    id: 'sb19-stars',
    index: 15,
    category: 'music',
    title: 'SB19 — Shooting for the Stars',
    punchline: 'Aim high, shoot for the stars ngayong 2027! ✨',
    accent: '#38bdf8',
    imagePath: './memes/linda-719.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=vkzu7s20TAU',
    youtubeVideoId: 'vkzu7s20TAU',
    youtubeStartSec: 46,
  },
  {
    id: 'sb19-mapa',
    index: 16,
    category: 'music',
    title: 'SB19 × Ben&Ben — "MAPA"',
    punchline: 'Salamat sa lahat ng pagmamahal, Pa at Ma! 💛',
    accent: '#fbbf24',
    imagePath: './memes/punch-monkey.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=xIfWCE2ESuo',
    youtubeVideoId: 'xIfWCE2ESuo',
    youtubeStartSec: 55,
  },
  {
    id: 'bini-signals',
    index: 17,
    category: 'music',
    title: 'BINI Signals World Tour Manila',
    punchline: "Nation's Girl Group — pantropiko buong 2026! 🌸",
    accent: '#f472b6',
    imagePath: './memes/karylle-method.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=FjkiGRFmLEY',
    youtubeVideoId: 'FjkiGRFmLEY',
    youtubeStartSec: 16,
  },
  {
    id: 'coj-multo',
    index: 18,
    category: 'music',
    title: 'Cup of Joe — "Multo"',
    punchline: '2027 na, iwan na sa 2026 ang multo ng nakaraan.',
    accent: '#a78bfa',
    imagePath: './memes/karylle-method.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=YGNOrGlYSmk',
    youtubeVideoId: 'YGNOrGlYSmk',
    youtubeStartSec: 48,
  },
  {
    id: 'dionela-marilag',
    index: 19,
    category: 'music',
    title: 'Dionela — "Marilag"',
    punchline: 'Soundtrack ng mga nagmahal at nag-overthink sa 2026.',
    accent: '#fb7185',
    imagePath: './memes/punch-monkey.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=bD9whtdq7dw',
    youtubeVideoId: 'bD9whtdq7dw',
    youtubeStartSec: 52,
  },
  {
    id: 'maki-dilaw',
    index: 20,
    category: 'music',
    title: 'Maki — "Dilaw"',
    punchline: 'Sana kasing-liwanag ng Dilaw ang 2027 mo! 💛',
    accent: '#fde047',
    imagePath: './memes/linda-719.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=M4Rw9frcH6M',
    youtubeVideoId: 'M4Rw9frcH6M',
    youtubeStartSec: 45,
  },

  // 🏆 PH SPORTS (21..25)
  {
    id: 'alex-eala',
    index: 21,
    category: 'sports',
    title: 'Alex Eala • Wimbledon',
    punchline: 'Siya, umabot sa Wimbledon. Tayo, hiningal sa hagdan.',
    accent: '#38bdf8',
    imagePath: './memes/linda-719.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=-sg3TzvEGAE',
    youtubeVideoId: '-sg3TzvEGAE',
    youtubeStartSec: 18,
  },
  {
    id: 'carlos-yulo',
    index: 22,
    category: 'sports',
    title: 'Carlos Yulo • 2× Gold',
    punchline: "Dalawang ginto. Tayo, nakasangla pa 'yung isa.",
    accent: '#facc15',
    imagePath: './memes/pitik-queen.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=R1oX6MvuanM',
    youtubeVideoId: 'R1oX6MvuanM',
    youtubeStartSec: 14,
  },
  {
    id: 'ej-obiena',
    index: 23,
    category: 'sports',
    title: 'EJ Obiena • 5.91m Record',
    punchline: 'Ang taas! Parang presyo ng bilihin.',
    accent: '#fb923c',
    imagePath: './memes/goodness-gracious.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=COrMgQuMn30',
    youtubeVideoId: 'COrMgQuMn30',
    youtubeStartSec: 16,
  },
  {
    id: 'gilas-2026',
    index: 24,
    category: 'sports',
    title: 'Gilas Pilipinas • Asiad',
    punchline: 'Puso hanggang buzzer — laban ulit sa 2027! 🏀',
    accent: '#60a5fa',
    imagePath: './memes/pitik-queen.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=D6iXYChfltU',
    youtubeVideoId: 'D6iXYChfltU',
    youtubeStartSec: 20,
  },
  {
    id: 'uaap-89',
    index: 25,
    category: 'sports',
    title: 'UAAP Season 89 Finals',
    punchline: 'Kasing-intense ng Finals ang habulan sa Media Noche!',
    accent: '#f43f5e',
    imagePath: './memes/goodness-gracious.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=TBhJ1CruvGU',
    youtubeVideoId: 'TBhJ1CruvGU',
    youtubeStartSec: 25,
  },

  // ✨ MANILA & TRENDS (26..29)
  {
    id: 'bebot-makeup',
    index: 26,
    category: 'trends',
    title: 'Bebot Makeup 2026',
    punchline: '2006 glam balik sa 2026 — timeless ang Pinay beauty ✨',
    accent: '#fb7185',
    imagePath: './memes/karylle-method.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=qLrvkLwseWw',
    youtubeVideoId: 'qLrvkLwseWw',
    youtubeStartSec: 15,
  },
  {
    id: 'trend-2016',
    index: 27,
    category: 'trends',
    title: '"2016 in 2026" Throwback',
    punchline: 'Nag-throwback sa 2016 — pati ipon pang-2016 pa rin.',
    accent: '#2dd4bf',
    imagePath: './memes/karylle-method.jpg',
    watchUrl: 'https://www.youtube.com/shorts/uRr4AhMgLho',
    youtubeVideoId: 'uRr4AhMgLho',
    youtubeStartSec: 4,
  },
  {
    id: 'asean-manila',
    index: 28,
    category: 'trends',
    title: 'ASEAN Summit Manila',
    punchline: 'Ang daming bisita. Nilabas ang magagandang plato.',
    accent: '#c084fc',
    imagePath: './memes/sharmaine-melanie.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=YrF3g79GlLg',
    youtubeVideoId: 'YrF3g79GlLg',
    youtubeStartSec: 10,
  },
  {
    id: 'manila-fireworks-4k',
    index: 29,
    category: 'trends',
    title: 'Manila NYE 4K Fireworks',
    punchline: 'Handa na ang Pinas — PUTUKAN NA 2027! 🎆',
    accent: '#ffd426',
    imagePath: './memes/linda-719.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=qk94g5ItMqs',
    youtubeVideoId: 'qk94g5ItMqs',
    youtubeStartSec: 14,
  },
];

export const DEFAULT_CLIP_INDICES: number[] = [0, 5, 6, 7, 8, 9, 14, 21];

export type ClipPresetId = 'geng' | 'memes' | 'opm' | 'sports';

export function getPresetClipIndices(preset: ClipPresetId): number[] {
  if (preset === 'geng') return [0, 1, 2, 3, 4, 5, 6, 8];
  if (preset === 'memes') return [5, 6, 7, 8, 9, 11, 12, 13];
  if (preset === 'opm') return [14, 15, 16, 17, 18, 19, 20, 29];
  return [21, 22, 23, 24, 25, 28, 29, 0];
}

export function pickRandomClipIndices(
  count = 8,
  rng: () => number = Math.random
): number[] {
  const safeCount = Math.max(1, Math.min(MAX_SELECTED_CLIPS, count));
  const pool = CLIP_CATALOG.map((c) => c.index);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, safeCount);
}

export function extractTikTokVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('tt:')) {
    const id = trimmed.slice(3);
    return /^\d{15,22}$/.test(id) ? id : null;
  }
  if (/^\d{15,22}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/\/(?:video|photo|v|player\/v1)\/(\d{15,22})/i);
  return match ? match[1] : null;
}

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('yt:')) {
    const id = trimmed.slice(3);
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  }
  const patterns = [
    /youtube\.com\/shorts\/([A-Za-z0-9_-]{11})/i,
    /youtube\.com\/watch\?[^#]*v=([A-Za-z0-9_-]{11})/i,
    /youtu\.be\/([A-Za-z0-9_-]{11})/i,
    /youtube\.com\/embed\/([A-Za-z0-9_-]{11})/i,
  ];
  for (const rx of patterns) {
    const m = trimmed.match(rx);
    if (m) return m[1];
  }
  return null;
}

export function parseCustomVideoRef(input: string): string | null {
  const yt = extractYouTubeVideoId(input);
  if (yt) return `yt:${yt}`;
  const tt = extractTikTokVideoId(input);
  if (tt) return `tt:${tt}`;
  return null;
}

export function buildTikTokEmbedUrl(videoId: string): string {
  return `https://www.tiktok.com/player/v1/${videoId}?autoplay=1&loop=1&controls=0&description=0&music_info=0&play_button=0&progress_bar=0&volume_control=0&rel=0`;
}

export function getCardThumbnailUrl(card: RecapCard): string {
  if (card.youtubeVideoId) {
    return `https://i.ytimg.com/vi/${card.youtubeVideoId}/hqdefault.jpg`;
  }
  return card.imagePath;
}

export function getActiveRecapCards(
  includeRecap: boolean,
  selectedIndices: number[] = DEFAULT_CLIP_INDICES,
  customRefs: string[] = []
): RecapCard[] {
  if (!includeRecap) return [];

  const customCards: RecapCard[] = customRefs
    .map((ref) => parseCustomVideoRef(ref))
    .filter((ref): ref is string => ref !== null)
    .slice(0, 4)
    .map((ref, idx) => {
      const isYt = ref.startsWith('yt:');
      const rawId = ref.slice(3);
      return {
        id: `custom-vid-${idx + 1}`,
        index: -1 - idx,
        category: 'memes',
        title: `Your 2026 Clip #${idx + 1}`,
        punchline: 'Isa sa mga best moments ng 2026! 🔥',
        accent: idx % 2 === 0 ? '#00f2ea' : '#ff0050',
        imagePath: CLIP_CATALOG[idx % 6].imagePath,
        watchUrl: isYt
          ? `https://www.youtube.com/watch?v=${rawId}`
          : `https://www.tiktok.com/t/${rawId}`,
        ...(isYt
          ? { youtubeVideoId: rawId, youtubeStartSec: 4 }
          : { tiktokVideoId: rawId }),
      };
    });

  const validPicked = selectedIndices
    .filter((idx) => Number.isInteger(idx) && idx >= 0 && idx < CLIP_CATALOG.length)
    .map((idx) => CLIP_CATALOG[idx]);

  const fallback =
    validPicked.length > 0
      ? validPicked
      : DEFAULT_CLIP_INDICES.map((i) => CLIP_CATALOG[i]);

  return [...customCards, ...fallback].slice(0, MAX_SELECTED_CLIPS);
}
