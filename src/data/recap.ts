export type SongId =
  | 'sb19'
  | 'stars'
  | 'mapa'
  | 'sinced1'
  | 'ulti'
  | 'hevabi'
  | 'oside'
  | 'budots'
  | 'multo'
  | 'none';

export type ExportMusicStyle = 'anthem' | 'hype';

export interface SongDefinition {
  id: SongId;
  label: string;
  shortLabel: string;
  storySearchQuery: string;
  emoji: string;
  vibe: string;
  bpm: number;
  musicStyle: ExportMusicStyle;
  primaryYouTubeId: string | null;
  fallbackYouTubeId: string | null;
  startSec: number;
}

export const SONG_ORDER: SongId[] = [
  'sb19',
  'stars',
  'mapa',
  'sinced1',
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
    storySearchQuery: 'SB19 Memories',
    emoji: '🎵',
    vibe: 'Default emotional NYE',
    bpm: 118,
    musicStyle: 'anthem',
    primaryYouTubeId: 'qlklEF_fySU',
    fallbackYouTubeId: 'ccb_-47G2xo',
    startSec: 50,
  },
  stars: {
    id: 'stars',
    label: 'SB19 — Shooting for the Stars',
    shortLabel: 'SB19 • Shooting for the Stars',
    storySearchQuery: 'SB19 Shooting for the Stars',
    emoji: '✨',
    vibe: 'Inspiring 2027 dreams',
    bpm: 122,
    musicStyle: 'anthem',
    primaryYouTubeId: 'vkzu7s20TAU',
    fallbackYouTubeId: 'qlklEF_fySU',
    startSec: 46,
  },
  mapa: {
    id: 'mapa',
    label: 'SB19 — MAPA',
    shortLabel: 'SB19 • MAPA',
    storySearchQuery: 'SB19 MAPA',
    emoji: '💛',
    vibe: 'Pamilya & OFW anthem',
    bpm: 78,
    musicStyle: 'anthem',
    primaryYouTubeId: 'DDyr3DbTPtk',
    fallbackYouTubeId: 'xIfWCE2ESuo',
    startSec: 55,
  },
  sinced1: {
    id: 'sinced1',
    label: 'Skusta Clee ft. Flow G — Since Day One',
    shortLabel: 'Since Day One ❤️‍🔥',
    storySearchQuery: 'Skusta Clee Since Day One',
    emoji: '❤️‍🔥',
    vibe: 'Viral 2026 kilig & hype',
    bpm: 91,
    musicStyle: 'hype',
    primaryYouTubeId: 'T8DLCWW6EpY',
    fallbackYouTubeId: 'CWzsCGpd2V0',
    startSec: 46,
  },
  ulti: {
    id: 'ulti',
    label: 'Grizzy Bub — ULTI AGAD',
    shortLabel: 'ULTI AGAD 🔥',
    storySearchQuery: 'Grizzy Bub ULTI AGAD',
    emoji: '🔥',
    vibe: 'Viral Pinoy hype',
    bpm: 132,
    musicStyle: 'hype',
    primaryYouTubeId: 'nYco9PZrNn4',
    fallbackYouTubeId: 'DpzPkt2T3kw',
    startSec: 24,
  },
  hevabi: {
    id: 'hevabi',
    label: 'Hev Abi — Alam Mo Ba Girl',
    shortLabel: 'Hev Abi • Geng Geng',
    storySearchQuery: 'Hev Abi Alam Mo Ba Girl',
    emoji: '😎',
    vibe: 'Pinoy hip-hop chill',
    bpm: 96,
    musicStyle: 'hype',
    primaryYouTubeId: 'YYWJj2ImR30',
    fallbackYouTubeId: null,
    startSec: 38,
  },
  oside: {
    id: 'oside',
    label: 'O Side Mafia — Get Low',
    shortLabel: 'O Side Mafia • Get Low',
    storySearchQuery: 'O Side Mafia Get Low',
    emoji: '🔊',
    vibe: 'Geng geng party',
    bpm: 108,
    musicStyle: 'hype',
    primaryYouTubeId: 'cGxb2w-EsOg',
    fallbackYouTubeId: null,
    startSec: 32,
  },
  budots: {
    id: 'budots',
    label: 'Geng Geng Budots 2026',
    shortLabel: 'Budots 2026 🕺',
    storySearchQuery: 'Budots Remix',
    emoji: '🎉',
    vibe: 'Kalye midnight party',
    bpm: 138,
    musicStyle: 'hype',
    primaryYouTubeId: 'GUvkBn2W24k',
    fallbackYouTubeId: null,
    startSec: 28,
  },
  multo: {
    id: 'multo',
    label: 'Cup of Joe — Multo',
    shortLabel: 'Cup of Joe • Multo',
    storySearchQuery: 'Cup of Joe Multo',
    emoji: '🎸',
    vibe: 'OPM feels',
    bpm: 94,
    musicStyle: 'anthem',
    primaryYouTubeId: 'YGNOrGlYSmk',
    fallbackYouTubeId: null,
    startSec: 48,
  },
  none: {
    id: 'none',
    label: 'Fireworks SFX Only',
    shortLabel: 'Fireworks SFX',
    storySearchQuery: 'SB19 Memories',
    emoji: '🎆',
    vibe: 'No YouTube music',
    bpm: 120,
    musicStyle: 'anthem',
    primaryYouTubeId: null,
    fallbackYouTubeId: null,
    startSec: 0,
  },
};

export function isSongId(value: unknown): value is SongId {
  return typeof value === 'string' && value in SONGS;
}
