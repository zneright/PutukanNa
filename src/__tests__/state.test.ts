import LZString from 'lz-string';
import { describe, expect, it } from 'vitest';
import {
  buildShareUrl,
  createDefaultConfig,
  decodeGreetingConfig,
  encodeGreetingConfig,
  FIELD_LIMITS,
  makeSafeFilenameSlug,
  parseGreetingFromLocation,
  sanitizeGreetingConfig,
} from '../core/state';
import { SONG_ORDER, SONGS } from '../data/recap';
import { PALETTE_ORDER, VERSION_ORDER } from '../data/versions';
import {
  buildGreetingMessage,
  buildInviteText,
  buildPersonalInviteText,
} from '../export/socialShare';

describe('URL state codec, songs, and personal link messages', () => {
  it('round-trips all 7 versions and all 9 songs cleanly with compact URL payloads', () => {
    VERSION_ORDER.forEach((version, idx) => {
      const song = SONG_ORDER[idx % SONG_ORDER.length];
      const cfg = sanitizeGreetingConfig({
        to: `Ate Maria ${idx + 1}`,
        from: 'Renz',
        version,
        hirit: `Custom hirit para sa ${version}! 🎉`,
        message: "Manigong Bagong Taon 2027! 'Yung tupperware balik mo na ha 😂",
        palette: PALETTE_ORDER[idx % PALETTE_ORDER.length],
        song,
      });

      const encoded = encodeGreetingConfig(cfg);
      expect(encoded.length).toBeGreaterThan(10);
      expect(encoded.length).toBeLessThan(480);

      const decoded = decodeGreetingConfig(encoded);
      expect(decoded).toEqual(cfg);
    });
  });

  it('round-trips every single SongId cleanly including sb19, stars, mapa, ulti, budots, and none', () => {
    for (const song of SONG_ORDER) {
      const cfg = sanitizeGreetingConfig({
        ...createDefaultConfig('general'),
        to: 'Tropa',
        song,
      });
      const decoded = decodeGreetingConfig(encodeGreetingConfig(cfg));
      expect(decoded?.song).toBe(song);
    }
  });

  it('decodes legacy ?g= links that still carried old meme keys safely while keeping song', () => {
    const legacyPayload = LZString.compressToEncodedURIComponent(
      JSON.stringify({
        t: 'Mama',
        f: 'Renz',
        v: 'pamilya',
        m: 'Happy 2027!',
        p: 'fiesta',
        r: 1,
        s: 'mapa',
        c: [0, 1, 2],
        k: ['yt:qlklEF_fySU'],
      })
    );
    const decoded = decodeGreetingConfig(legacyPayload);
    expect(decoded).not.toBeNull();
    expect(decoded?.to).toBe('Mama');
    expect(decoded?.from).toBe('Renz');
    expect(decoded?.version).toBe('pamilya');
    expect(decoded?.song).toBe('mapa');
  });

  it('clamps overlong inputs to field limits and provides safe fallback name', () => {
    const safe = sanitizeGreetingConfig({
      to: '   ',
      from: 'A'.repeat(100),
      hirit: 'B'.repeat(500),
      message: 'C'.repeat(800),
    });
    expect(safe.to).toBe('Kaibigan');
    expect(safe.from.length).toBe(FIELD_LIMITS.from);
    expect(safe.hirit.length).toBe(FIELD_LIMITS.hirit);
    expect(safe.message.length).toBe(FIELD_LIMITS.message);
  });

  it('parses both ?g= query URLs, #g= hash URLs, and ?to= fallback params', () => {
    const cfg = sanitizeGreetingConfig({
      ...createDefaultConfig('ofw'),
      to: 'Kuya Jay',
      from: 'Pamilya sa Pinas',
      song: 'mapa',
    });
    const url = new URL(buildShareUrl(cfg, 'https://putukanna.vercel.app/'));
    expect(parseGreetingFromLocation(url.search, '')).toEqual(cfg);

    const code = url.searchParams.get('g')!;
    expect(parseGreetingFromLocation('', `#g=${code}`)).toEqual(cfg);
    expect(parseGreetingFromLocation('', `#${code}`)).toEqual(cfg);

    const plainQuery = parseGreetingFromLocation('?to=Crush&v=jowa&song=stars', '');
    expect(plainQuery?.to).toBe('Crush');
    expect(plainQuery?.version).toBe('jowa');
    expect(plainQuery?.song).toBe('stars');
  });

  it('returns null gracefully on corrupted payloads', () => {
    expect(decodeGreetingConfig('')).toBeNull();
    expect(decodeGreetingConfig('not-valid-compressed-data!!!')).toBeNull();
    expect(parseGreetingFromLocation('?g=broken', '')).toBeNull();
  });

  it('creates clean filename slugs and a ready-to-send greeting with a music callout', () => {
    expect(makeSafeFilenameSlug('Ate Maria & Tropa!')).toBe('ate-maria-tropa');
    expect(makeSafeFilenameSlug('🎉🎆')).toBe('2027');

    const cfg = sanitizeGreetingConfig({
      to: 'Ate Maria',
      from: 'Renz',
      song: 'stars',
    });
    const text = buildInviteText(cfg, 'https://putukanna.vercel.app/?g=abc');
    expect(text).toContain('Hindi ito utang');
    expect(text).toContain('Ate Maria');
    expect(text).toContain(SONGS.stars.label);
    expect(text).toContain('https://putukanna.vercel.app/?g=abc');

    const sfxCfg = sanitizeGreetingConfig({ to: 'Tropa', song: 'none' });
    const sfxText = buildInviteText(
      sfxCfg,
      'https://putukanna.vercel.app/?g=xyz'
    );
    expect(sfxText).not.toContain('Turn volume up');

    expect(buildGreetingMessage(cfg)).not.toContain(
      'https://putukanna.vercel.app/?g=abc'
    );
  });

  it('copies a personalized message with the link appended, or just the link when blank', () => {
    const url = 'https://putukanna.vercel.app/?g=abc';
    expect(buildPersonalInviteText('  Kita tayo sa New Year!  ', url)).toBe(
      `Kita tayo sa New Year!\n${url}`
    );
    expect(buildPersonalInviteText('   ', url)).toBe(url);
  });
});
