import LZString from 'lz-string';
import {
  CLIP_CATALOG,
  DEFAULT_CLIP_INDICES,
  isSongId,
  MAX_SELECTED_CLIPS,
  parseCustomVideoRef,
  type SongId,
} from '../data/recap';
import {
  VERSIONS,
  isPaletteId,
  isVersionId,
  type PaletteId,
  type VersionId,
} from '../data/versions';

export interface GreetingConfig {
  to: string;
  from: string;
  version: VersionId;
  hirit: string;
  message: string;
  palette: PaletteId;
  recap: boolean;
  song: SongId;
  clips: number[];
  tiktokIds: string[];
}

export const FIELD_LIMITS = {
  to: 28,
  from: 28,
  hirit: 150,
  message: 260,
} as const;

interface CompactPayload {
  t: string;
  f?: string;
  v: VersionId;
  h?: string;
  m: string;
  p: PaletteId;
  r: 0 | 1;
  s?: SongId | 0 | 1;
  c?: number[];
  k?: string[];
}

function cleanText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.replace(/\r\n/g, '\n').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function cleanMultilineText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLen);
}

function cleanVideoRefs(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const ref = parseCustomVideoRef(item);
    if (ref && !seen.has(ref)) {
      seen.add(ref);
      out.push(ref);
      if (out.length >= 4) break;
    }
  }
  return out;
}

function cleanClipIndices(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [...DEFAULT_CLIP_INDICES];
  const seen = new Set<number>();
  const out: number[] = [];
  for (const item of raw) {
    const n = Number(item);
    if (
      Number.isInteger(n) &&
      n >= 0 &&
      n < CLIP_CATALOG.length &&
      !seen.has(n)
    ) {
      seen.add(n);
      out.push(n);
      if (out.length >= MAX_SELECTED_CLIPS) break;
    }
  }
  return out.length > 0 ? out : [...DEFAULT_CLIP_INDICES];
}

function normalizeSong(raw: unknown): SongId {
  if (isSongId(raw)) return raw;
  if (raw === false || raw === 0) return 'none';
  return 'sb19';
}

function arraysEqual(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

export function createDefaultConfig(version: VersionId = 'general'): GreetingConfig {
  const def = VERSIONS[version];
  return {
    to: '',
    from: '',
    version,
    hirit: def.defaultHirit,
    message: def.defaultMessage,
    palette: def.defaultPalette,
    recap: false,
    song: 'sb19',
    clips: [...DEFAULT_CLIP_INDICES],
    tiktokIds: [],
  };
}

export function sanitizeGreetingConfig(
  raw: Partial<GreetingConfig> | null | undefined
): GreetingConfig {
  const version: VersionId = isVersionId(raw?.version) ? raw.version : 'general';
  const def = VERSIONS[version];
  const palette: PaletteId = isPaletteId(raw?.palette)
    ? raw.palette
    : def.defaultPalette;

  const to = cleanText(raw?.to, FIELD_LIMITS.to) || 'Kaibigan';
  const from = cleanText(raw?.from, FIELD_LIMITS.from);
  const hirit = cleanText(raw?.hirit, FIELD_LIMITS.hirit) || def.defaultHirit;
  const message =
    cleanMultilineText(raw?.message, FIELD_LIMITS.message) || def.defaultMessage;
  const recap = typeof raw?.recap === 'boolean' ? raw.recap : true;
  const song = normalizeSong(raw?.song);
  const clips = cleanClipIndices(raw?.clips);
  const tiktokIds = recap ? cleanVideoRefs(raw?.tiktokIds) : [];

  return {
    to,
    from,
    version,
    hirit,
    message,
    palette,
    recap,
    song,
    clips,
    tiktokIds,
  };
}

export function encodeGreetingConfig(config: GreetingConfig): string {
  const safe = sanitizeGreetingConfig(config);
  const def = VERSIONS[safe.version];
  const payload: CompactPayload = {
    t: safe.to,
    v: safe.version,
    m: safe.message,
    p: safe.palette,
    r: safe.recap ? 1 : 0,
  };
  if (safe.from) payload.f = safe.from;
  if (safe.hirit !== def.defaultHirit) payload.h = safe.hirit;
  if (safe.song !== 'sb19') payload.s = safe.song;
  if (safe.recap && !arraysEqual(safe.clips, DEFAULT_CLIP_INDICES)) {
    payload.c = safe.clips;
  }
  if (safe.recap && safe.tiktokIds.length > 0) payload.k = safe.tiktokIds;

  const json = JSON.stringify(payload);
  return LZString.compressToEncodedURIComponent(json);
}

export function decodeGreetingConfig(encoded: string): GreetingConfig | null {
  if (!encoded || encoded.length > 4096) return null;
  try {
    const json = LZString.decompressFromEncodedURIComponent(encoded);
    if (!json) return null;
    const parsed = JSON.parse(json) as Partial<CompactPayload>;
    if (!parsed || typeof parsed !== 'object') return null;

    const version: VersionId = isVersionId(parsed.v) ? parsed.v : 'general';
    const def = VERSIONS[version];

    return sanitizeGreetingConfig({
      to: parsed.t,
      from: parsed.f ?? '',
      version,
      hirit: parsed.h ?? def.defaultHirit,
      message: parsed.m ?? def.defaultMessage,
      palette: isPaletteId(parsed.p) ? parsed.p : def.defaultPalette,
      recap: parsed.r !== 0,
      song: normalizeSong(parsed.s),
      clips: parsed.c ?? DEFAULT_CLIP_INDICES,
      tiktokIds: parsed.r !== 0 ? parsed.k : [],
    });
  } catch {
    return null;
  }
}

export function buildShareUrl(config: GreetingConfig, baseHref?: string): string {
  const originAndPath =
    baseHref ?? `${window.location.origin}${window.location.pathname}`;
  const url = new URL(originAndPath, 'https://putukanna.local/');
  url.search = '';
  url.hash = '';
  url.searchParams.set('g', encodeGreetingConfig(config));
  return url.toString();
}

export function parseGreetingFromLocation(
  search: string,
  hash: string
): GreetingConfig | null {
  const searchParams = new URLSearchParams(search);
  const queryCode = searchParams.get('g');
  if (queryCode) {
    const decoded = decodeGreetingConfig(queryCode);
    if (decoded) return decoded;
  }

  const trimmedHash = hash.replace(/^#/, '');
  if (trimmedHash) {
    const hashParams = new URLSearchParams(
      trimmedHash.startsWith('g=') ? trimmedHash : ''
    );
    const hashCode =
      hashParams.get('g') ?? (trimmedHash.includes('=') ? null : trimmedHash);
    if (hashCode) {
      const decoded = decodeGreetingConfig(hashCode);
      if (decoded) return decoded;
    }
  }

  const rawTo = searchParams.get('to');
  if (rawTo) {
    const version = isVersionId(searchParams.get('v'))
      ? (searchParams.get('v') as VersionId)
      : 'general';
    return sanitizeGreetingConfig({
      to: rawTo,
      from: searchParams.get('from') ?? '',
      version,
      message: searchParams.get('msg') ?? undefined,
      palette: isPaletteId(searchParams.get('p'))
        ? (searchParams.get('p') as PaletteId)
        : undefined,
      recap: searchParams.get('recap') !== '0',
      song: normalizeSong(searchParams.get('song')),
    });
  }

  return null;
}

export function makeSafeFilenameSlug(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  return slug || '2027';
}
