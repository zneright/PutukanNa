import LZString from 'lz-string';
import { isSongId, type SongId } from '../data/recap';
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
  song: SongId;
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
  s?: SongId | 0 | 1;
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

function normalizeSong(raw: unknown): SongId {
  if (isSongId(raw)) return raw;
  if (raw === false || raw === 0) return 'none';
  return 'sb19';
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
    song: 'sb19',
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
  const song = normalizeSong(raw?.song);

  return {
    to,
    from,
    version,
    hirit,
    message,
    palette,
    song,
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
  };
  if (safe.from) payload.f = safe.from;
  if (safe.hirit !== def.defaultHirit) payload.h = safe.hirit;
  if (safe.song !== 'sb19') payload.s = safe.song;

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
      song: normalizeSong(parsed.s),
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
