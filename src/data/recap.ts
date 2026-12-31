export type ClipCategory = 'pinoy' | 'comedy' | 'relatable' | 'global' | 'animals';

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
  bpm: number;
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
    bpm: 118,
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
    bpm: 122,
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
    bpm: 78,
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
    bpm: 132,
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
    bpm: 96,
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
    bpm: 108,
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
    bpm: 138,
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
    bpm: 94,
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
    bpm: 120,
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
  handle: string;
  likes: string;
  comments: string;
  shares: string;
  hashtags: string;
  punchline: string;
  accent: string;
  imagePath: string;
  watchUrl: string;
  youtubeVideoId?: string;
  youtubeStartSec?: number;
  tiktokVideoId?: string;
}

export const CLIP_CATEGORIES: Array<{ id: ClipCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All Memes (30)' },
  { id: 'pinoy', label: '🇵🇭 Pinoy Viral' },
  { id: 'comedy', label: '😂 Pinoy Comedy' },
  { id: 'relatable', label: '🍲 Relatable PH' },
  { id: 'global', label: '🌍 Global TikTok' },
  { id: 'animals', label: '🐒 Cute Memes' },
];

export const MAX_SELECTED_CLIPS = 10;

/**
 * 30 verified vertical 9:16 TikTok Meme Shorts (ZERO music videos, ZERO politics!).
 * Every single YouTube ID is a real vertical 9:16 Short verified playable in embed.
 */
export const CLIP_CATALOG: RecapCard[] = [
  // 🇵🇭 PINOY VIRAL 2026 MEMES (0..7)
  {
    id: 'linda-719',
    index: 0,
    category: 'pinoy',
    title: 'Linda Walker (719 Exam)',
    handle: '@lindawalker719',
    likes: '2.4M',
    comments: '48.2K',
    shares: '192K',
    hashtags: '#LindaWalker #719 #2026MemesPH',
    punchline: 'Si Linda 719 ang exam. Tayo, 7:19 na nasa kama pa rin.',
    accent: '#facc15',
    imagePath: './memes/linda-719.jpg',
    watchUrl: 'https://www.youtube.com/shorts/UKPO5lo9-GI',
    youtubeVideoId: 'UKPO5lo9-GI',
    youtubeStartSec: 2,
  },
  {
    id: 'pitik-queen',
    index: 1,
    category: 'pinoy',
    title: 'Pitik Queen (Official)',
    handle: '@pitikqueen',
    likes: '3.1M',
    comments: '62.9K',
    shares: '240K',
    hashtags: '#PitikQueen #IanMoves #FYP',
    punchline: 'Hawak niya ang pitik. Tayo, hawak lang ang lumpia.',
    accent: '#ec4899',
    imagePath: './memes/pitik-queen.jpg',
    watchUrl: 'https://www.youtube.com/shorts/jnmZHXw7PrA',
    youtubeVideoId: 'jnmZHXw7PrA',
    youtubeStartSec: 2,
  },
  {
    id: 'sharmaine-melanie',
    index: 2,
    category: 'pinoy',
    title: 'Sharmaine & Melanie 🍊🥑',
    handle: '@sharmainemelanie',
    likes: '1.9M',
    comments: '39.4K',
    shares: '154K',
    hashtags: '#Sharmaine #Melanie #PinoyTikTok',
    punchline: 'Pati orange at avocado, may character development sa 2026.',
    accent: '#fb923c',
    imagePath: './memes/sharmaine-melanie.jpg',
    watchUrl: 'https://www.youtube.com/shorts/VaGAkm_nlF0',
    youtubeVideoId: 'VaGAkm_nlF0',
    youtubeStartSec: 6,
  },
  {
    id: 'goodness-gracious',
    index: 3,
    category: 'pinoy',
    title: 'Goodness Gracious! (Girly)',
    handle: '@iwant',
    likes: '2.8M',
    comments: '55.1K',
    shares: '210K',
    hashtags: '#GoodnessGracious #ViceGanda #FYP',
    punchline: 'Official reaction pag nakita ang total ng bills.',
    accent: '#a855f7',
    imagePath: './memes/goodness-gracious.jpg',
    watchUrl: 'https://www.youtube.com/shorts/U1C2QQBCQ90',
    youtubeVideoId: 'U1C2QQBCQ90',
    youtubeStartSec: 4,
  },
  {
    id: 'karylle-method',
    index: 4,
    category: 'pinoy',
    title: 'The Karylle Method Smile',
    handle: '@karyllemethod',
    likes: '1.3M',
    comments: '24.6K',
    shares: '88.3K',
    hashtags: '#KarylleMethod #PinoyMemes #FYP',
    punchline: 'Ngiti lang sa tanong ng tita: "Kailan ka mag-aasawa?"',
    accent: '#38bdf8',
    imagePath: './memes/karylle-method.jpg',
    watchUrl: 'https://www.youtube.com/shorts/qAKsCGIkjPc',
    youtubeVideoId: 'qAKsCGIkjPc',
    youtubeStartSec: 1,
  },
  {
    id: 'malupiton-arayko',
    index: 5,
    category: 'pinoy',
    title: 'Malupiton — "Arayy Ko!"',
    handle: '@malupiton',
    likes: '3.6M',
    comments: '71.2K',
    shares: '310K',
    hashtags: '#Malupiton #Bossing #ArayKo',
    punchline: 'Arayy ko! Ubos na naman ang 13th month sa Media Noche!',
    accent: '#ff334b',
    imagePath: './memes/goodness-gracious.jpg',
    watchUrl: 'https://www.youtube.com/shorts/IooAiGXYlho',
    youtubeVideoId: 'IooAiGXYlho',
    youtubeStartSec: 1,
  },
  {
    id: 'geng-geng-vibe',
    index: 6,
    category: 'pinoy',
    title: 'Geng Geng Snow Vibe 👽',
    handle: '@genggengph',
    likes: '1.7M',
    comments: '29.8K',
    shares: '115K',
    hashtags: '#GengGeng #UltiAgad #PinoyTikTok',
    punchline: 'Kahit malamig ang simoy ng hangin, Geng Geng pa rin!',
    accent: '#00f2ea',
    imagePath: './memes/pitik-queen.jpg',
    watchUrl: 'https://www.youtube.com/shorts/LDIuPleSF28',
    youtubeVideoId: 'LDIuPleSF28',
    youtubeStartSec: 3,
  },
  {
    id: 'ulti-agad-dance',
    index: 7,
    category: 'pinoy',
    title: 'ULTI AGAD TikTok Dance 🔥',
    handle: '@ultiagaddc',
    likes: '2.2M',
    comments: '34.5K',
    shares: '148K',
    hashtags: '#UltiAgad #TikTokDancePH #2026',
    punchline: 'Sinagad sa 2026 — ulti agad sa 2027! 🔥',
    accent: '#f43f5e',
    imagePath: './memes/pitik-queen.jpg',
    watchUrl: 'https://www.youtube.com/shorts/Bp-MmgFDQE4',
    youtubeVideoId: 'Bp-MmgFDQE4',
    youtubeStartSec: 3,
  },

  // 😂 PINOY COMEDY TIKTOKS (8..14)
  {
    id: 'sassa-gurl',
    index: 8,
    category: 'comedy',
    title: 'Sassa Gurl Best TikToks 💅',
    handle: '@tiktokph',
    likes: '2.5M',
    comments: '41.3K',
    shares: '165K',
    hashtags: '#SassaGurl #Mima #TikTokPH',
    punchline: 'Mima energy hanggang Bagong Taon! 💅',
    accent: '#f472b6',
    imagePath: './memes/goodness-gracious.jpg',
    watchUrl: 'https://www.youtube.com/shorts/iPkM-mpaTJU',
    youtubeVideoId: 'iPkM-mpaTJU',
    youtubeStartSec: 5,
  },
  {
    id: 'esnyr-public-school',
    index: 9,
    category: 'comedy',
    title: 'Esnyr Public School POV',
    handle: '@esnyrrr',
    likes: '4.1M',
    comments: '89.4K',
    shares: '350K',
    hashtags: '#Esnyr #PinoyClassmate #FYP',
    punchline: 'Yung kaklase mong laging main character sa 2026! 😂',
    accent: '#38bdf8',
    imagePath: './memes/linda-719.jpg',
    watchUrl: 'https://www.youtube.com/shorts/AvfBDj6m8dA',
    youtubeVideoId: 'AvfBDj6m8dA',
    youtubeStartSec: 5,
  },
  {
    id: 'mimiyuuuh-trend',
    index: 10,
    category: 'comedy',
    title: 'Mimiyuuuh Viral Trend 😂',
    handle: '@mimiyuuuh',
    likes: '1.8M',
    comments: '28.9K',
    shares: '97.4K',
    hashtags: '#Mimiyuuuh #DrinkYourWater #FYP',
    punchline: 'Drink your water at mag-lumpia ngayong 2027! 🍗',
    accent: '#fbbf24',
    imagePath: './memes/sharmaine-melanie.jpg',
    watchUrl: 'https://www.youtube.com/shorts/MYRnAJKLphI',
    youtubeVideoId: 'MYRnAJKLphI',
    youtubeStartSec: 2,
  },
  {
    id: 'vice-monyeka',
    index: 11,
    category: 'comedy',
    title: 'Vice Ganda — "Monyeka!"',
    handle: '@viceganda',
    likes: '3.2M',
    comments: '52.7K',
    shares: '215K',
    hashtags: '#ViceGanda #PinoyComedy #FYP',
    punchline: 'Good vibes lang, walang nega sa 2027! ✨',
    accent: '#c084fc',
    imagePath: './memes/goodness-gracious.jpg',
    watchUrl: 'https://www.youtube.com/shorts/E6LP4B_JLcQ',
    youtubeVideoId: 'E6LP4B_JLcQ',
    youtubeStartSec: 2,
  },
  {
    id: 'kween-yasmin',
    index: 12,
    category: 'comedy',
    title: 'Kween Yasmin Spoken Poetry',
    handle: '@kweenyasmin',
    likes: '1.6M',
    comments: '33.1K',
    shares: '124K',
    hashtags: '#KweenYasmin #NgalaNgala #PinoyMeme',
    punchline: 'All-purpose queen energy papasok ng 2027! 👑',
    accent: '#fb7185',
    imagePath: './memes/karylle-method.jpg',
    watchUrl: 'https://www.youtube.com/shorts/RJHpvKzesuQ',
    youtubeVideoId: 'RJHpvKzesuQ',
    youtubeStartSec: 3,
  },
  {
    id: 'congtv-laughtrip',
    index: 13,
    category: 'comedy',
    title: 'Cong TV Laughtrip Memes',
    handle: '@congtv',
    likes: '2.9M',
    comments: '45.8K',
    shares: '180K',
    hashtags: '#CongTV #TeamPayaman #Pawer',
    punchline: 'PAWER! Sana lahat mag-payaman sa 2027! ☝️',
    accent: '#4ade80',
    imagePath: './memes/linda-719.jpg',
    watchUrl: 'https://www.youtube.com/shorts/OFm1h_5tJtY',
    youtubeVideoId: 'OFm1h_5tJtY',
    youtubeStartSec: 3,
  },
  {
    id: 'pinoy-mentality-core',
    index: 14,
    category: 'comedy',
    title: 'Pinoy Mentality Core 🇵🇭',
    handle: '@pinoycore',
    likes: '2.1M',
    comments: '38.6K',
    shares: '162K',
    hashtags: '#PinoyMentality #FilipinoCore #FYP',
    punchline: 'Only in the Philippines — walang tatalo sa Pinoy humor!',
    accent: '#facc15',
    imagePath: './memes/pitik-queen.jpg',
    watchUrl: 'https://www.youtube.com/shorts/cD9f0L4yEtk',
    youtubeVideoId: 'cD9f0L4yEtk',
    youtubeStartSec: 3,
  },

  // 🍲 PINOY RELATABLE & KALYE MEMES (15..19)
  {
    id: 'tupperware-ni-mama',
    index: 15,
    category: 'relatable',
    title: "Lola's Tupperware Rule 🍲",
    handle: '@tupperwareph',
    likes: '2.7M',
    comments: '51.9K',
    shares: '268K',
    hashtags: '#Tupperware #PinoyNanay #MediaNoche',
    punchline: "Bagong taon na, ibalik na 'yung Tupperware ni Mama!",
    accent: '#fb923c',
    imagePath: './memes/sharmaine-melanie.jpg',
    watchUrl: 'https://www.youtube.com/shorts/HqyOoMpn7To',
    youtubeVideoId: 'HqyOoMpn7To',
    youtubeStartSec: 4,
  },
  {
    id: 'lumpiang-shanghai',
    index: 16,
    category: 'relatable',
    title: 'Lumpiang Shanghai Tray 🥟',
    handle: '@lumpiaph',
    likes: '1.9M',
    comments: '29.3K',
    shares: '174K',
    hashtags: '#LumpiangShanghai #Handaan #PinoyFood',
    punchline: 'Hindi pa nag-start ang countdown, ubos na ang Shanghai!',
    accent: '#fde047',
    imagePath: './memes/sharmaine-melanie.jpg',
    watchUrl: 'https://www.youtube.com/shorts/OqpcHocyExQ',
    youtubeVideoId: 'OqpcHocyExQ',
    youtubeStartSec: 4,
  },
  {
    id: 'jeepney-pov',
    index: 17,
    category: 'relatable',
    title: 'Pinoy Jeepney POV 💅😂',
    handle: '@ceejvisuals',
    likes: '2.3M',
    comments: '44.2K',
    shares: '189K',
    hashtags: '#Jeepney #PinoyCommute #ComedyPH',
    punchline: 'Bayad po! Isa lang sa 2027, walang stress!',
    accent: '#ec4899',
    imagePath: './memes/goodness-gracious.jpg',
    watchUrl: 'https://www.youtube.com/shorts/2HX5rIhvUbc',
    youtubeVideoId: '2HX5rIhvUbc',
    youtubeStartSec: 1,
  },
  {
    id: 'geng-geng-mabango',
    index: 18,
    category: 'relatable',
    title: 'Geng Geng: Mabango Na 😭🧼',
    handle: '@pinoystories888',
    likes: '1.5M',
    comments: '26.4K',
    shares: '95.2K',
    hashtags: '#GengGeng #PinoyComedy #NewYear',
    punchline: 'New Year, new me — naligo na bago mag-2027! 🧼',
    accent: '#2dd4bf',
    imagePath: './memes/pitik-queen.jpg',
    watchUrl: 'https://www.youtube.com/shorts/-YiD7uwv_LY',
    youtubeVideoId: '-YiD7uwv_LY',
    youtubeStartSec: 4,
  },
  {
    id: 'andyan-si-crush',
    index: 19,
    category: 'relatable',
    title: 'Pag Andyan Si Crush 👀',
    handle: '@esnyrcrush',
    likes: '3.4M',
    comments: '67.1K',
    shares: '290K',
    hashtags: '#Crush #Esnyr #KiligPH #2027',
    punchline: '2027 plot twist: sana mapansin ka na ni Crush! 💘',
    accent: '#ff4d8d',
    imagePath: './memes/karylle-method.jpg',
    watchUrl: 'https://www.youtube.com/shorts/3bYlDd-YkEg',
    youtubeVideoId: '3bYlDd-YkEg',
    youtubeStartSec: 1,
  },

  // 🌍 GLOBAL VIRAL TIKTOK MEMES LOVED BY PINOYS (20..25)
  {
    id: 'six-seven-2027',
    index: 20,
    category: 'global',
    title: '6-7 Kid: 2026 → 2027 💀',
    handle: '@sixseven2027',
    likes: '5.2M',
    comments: '112K',
    shares: '480K',
    hashtags: '#67Meme #2026to2027 #TikTokViral',
    punchline: '6-7 era tapos na — 2027 na tayo mga lods! 💀',
    accent: '#00f2ea',
    imagePath: './memes/linda-719.jpg',
    watchUrl: 'https://www.youtube.com/shorts/vFvT7D56Wrk',
    youtubeVideoId: 'vFvT7D56Wrk',
    youtubeStartSec: 1,
  },
  {
    id: 'six-seven-original',
    index: 21,
    category: 'global',
    title: '6-7 Kid Original Meme',
    handle: '@67original',
    likes: '6.8M',
    comments: '148K',
    shares: '610K',
    hashtags: '#SixSeven #OriginalMeme #FYP',
    punchline: 'Kahit saan ka pumunta sa 2026, may sumisigaw ng 6-7!',
    accent: '#a855f7',
    imagePath: './memes/pitik-queen.jpg',
    watchUrl: 'https://www.youtube.com/shorts/LChT7wX3MIA',
    youtubeVideoId: 'LChT7wX3MIA',
    youtubeStartSec: 1,
  },
  {
    id: 'oiia-spinning-cat',
    index: 22,
    category: 'global',
    title: 'OIIA OIIA Spinning Cat 🐱',
    handle: '@oiiacat',
    likes: '7.4M',
    comments: '134K',
    shares: '590K',
    hashtags: '#OIIA #SpinningCat #CatMeme',
    punchline: 'Utak ko tuwing 3AM ng 2026: O-I-I-A-I-O-I-I-I-A-I 🌀',
    accent: '#facc15',
    imagePath: './memes/punch-monkey.jpg',
    watchUrl: 'https://www.youtube.com/shorts/OquoxiFr2gE',
    youtubeVideoId: 'OquoxiFr2gE',
    youtubeStartSec: 2,
  },
  {
    id: 'just-a-chill-guy',
    index: 23,
    category: 'global',
    title: 'Just a Chill Guy 😌',
    handle: '@chillguy',
    likes: '4.6M',
    comments: '81.5K',
    shares: '320K',
    hashtags: '#ChillGuy #Lowkey #2027Vibes',
    punchline: "Pag tina-tanong kung may ipon ka na: I'm just a chill guy.",
    accent: '#60a5fa',
    imagePath: './memes/karylle-method.jpg',
    watchUrl: 'https://www.youtube.com/shorts/wTuxD5kVTkc',
    youtubeVideoId: 'wTuxD5kVTkc',
    youtubeStartSec: 1,
  },
  {
    id: 'bebot-makeup',
    index: 24,
    category: 'global',
    title: 'Bebot 2026 Makeup Trend ✨',
    handle: '@bebotglam',
    likes: '3.9M',
    comments: '58.3K',
    shares: '245K',
    hashtags: '#BebotMakeup #Y2KPH #GlowUp',
    punchline: '2006 glam balik sa 2026 — timeless ang Pinay beauty ✨',
    accent: '#fb7185',
    imagePath: './memes/karylle-method.jpg',
    watchUrl: 'https://www.youtube.com/shorts/PXCn7PX7N5A',
    youtubeVideoId: 'PXCn7PX7N5A',
    youtubeStartSec: 2,
  },
  {
    id: 'trend-2016-2026',
    index: 25,
    category: 'global',
    title: '2016 vs 2026 Throwback 📸',
    handle: '@throwback2016',
    likes: '4.3M',
    comments: '92.1K',
    shares: '370K',
    hashtags: '#2016in2026 #Nostalgia #FYP',
    punchline: 'Nag-throwback sa 2016 — pati ipon pang-2016 pa rin.',
    accent: '#2dd4bf',
    imagePath: './memes/linda-719.jpg',
    watchUrl: 'https://www.youtube.com/shorts/zdDjvXZo_iA',
    youtubeVideoId: 'zdDjvXZo_iA',
    youtubeStartSec: 3,
  },

  // 🐒 CUTE VIRAL ANIMAL MEMES (26..29)
  {
    id: 'punch-monkey',
    index: 26,
    category: 'animals',
    title: 'Punch the Baby Monkey 🐒',
    handle: '@babypunch',
    likes: '5.8M',
    comments: '96.4K',
    shares: '440K',
    hashtags: '#BabyPunch #PunchMonkey #Cute',
    punchline: 'Yakap sa plushie sa 2026 — yakap din sa 2027 🧡',
    accent: '#4ade80',
    imagePath: './memes/punch-monkey.jpg',
    watchUrl: 'https://www.youtube.com/shorts/Zzpqnqw4QNY',
    youtubeVideoId: 'Zzpqnqw4QNY',
    youtubeStartSec: 4,
  },
  {
    id: 'aspin-on-patrol',
    index: 27,
    category: 'animals',
    title: 'Pinoy Aspin on Patrol 🐕',
    handle: '@aspinph',
    likes: '1.9M',
    comments: '31.7K',
    shares: '142K',
    hashtags: '#AspinDog #PinoyPets #Bantay',
    punchline: 'Bantay ng kalye — pero biglang nawala pag may putukan!',
    accent: '#fbbf24',
    imagePath: './memes/punch-monkey.jpg',
    watchUrl: 'https://www.youtube.com/shorts/CDNBF97JQ-4',
    youtubeVideoId: 'CDNBF97JQ-4',
    youtubeStartSec: 3,
  },
  {
    id: 'never-trust-cat',
    index: 28,
    category: 'animals',
    title: 'Never Trust Your Cat 🐈',
    handle: '@funnycats',
    likes: '4.9M',
    comments: '74.2K',
    shares: '315K',
    hashtags: '#FunnyCats #Mingming #CatTikTok',
    punchline: 'Si Mingming na kunwari inosente pagkatapos kumain ng hamon.',
    accent: '#38bdf8',
    imagePath: './memes/punch-monkey.jpg',
    watchUrl: 'https://www.youtube.com/shorts/frix7gi2kWo',
    youtubeVideoId: 'frix7gi2kWo',
    youtubeStartSec: 2,
  },
  {
    id: 'moo-deng-hippo',
    index: 29,
    category: 'animals',
    title: 'Moo Deng Baby Hippo 🦛',
    handle: '@moodeng',
    likes: '6.1M',
    comments: '108K',
    shares: '510K',
    hashtags: '#MooDeng #BabyHippo #ViralMeme',
    punchline: 'Bouncy, chaotic, at unbothered — 2027 mood check! 🦛',
    accent: '#f472b6',
    imagePath: './memes/punch-monkey.jpg',
    watchUrl: 'https://www.youtube.com/shorts/t0nPIHZMXd8',
    youtubeVideoId: 't0nPIHZMXd8',
    youtubeStartSec: 5,
  },
];

// Default 8 iconic viral TikTok memes (100% pure memes, ZERO music videos!)
export const DEFAULT_CLIP_INDICES: number[] = [0, 1, 2, 3, 5, 8, 20, 22];

export type ClipPresetId = 'pinoy' | 'comedy' | 'relatable' | 'global';

export function getPresetClipIndices(preset: ClipPresetId): number[] {
  if (preset === 'pinoy') return [0, 1, 2, 3, 4, 5, 6, 7];
  if (preset === 'comedy') return [8, 9, 10, 11, 12, 13, 14, 5];
  if (preset === 'relatable') return [15, 16, 17, 18, 19, 0, 2, 3];
  return [20, 21, 22, 23, 24, 25, 26, 29];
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
        category: 'pinoy',
        title: `Your 2026 Clip #${idx + 1}`,
        handle: '@putukanna2027',
        likes: '999K',
        comments: '20.2K',
        shares: '88.5K',
        hashtags: '#2026Rewind #PutukanNa2027 #FYP',
        punchline: 'Isa sa mga best meme moments ng 2026! 🔥',
        accent: idx % 2 === 0 ? '#00f2ea' : '#ff0050',
        imagePath: CLIP_CATALOG[idx % 6].imagePath,
        watchUrl: isYt
          ? `https://www.youtube.com/shorts/${rawId}`
          : `https://www.tiktok.com/t/${rawId}`,
        ...(isYt
          ? { youtubeVideoId: rawId, youtubeStartSec: 2 }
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
