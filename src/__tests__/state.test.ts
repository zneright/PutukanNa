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
import {
  DEFAULT_CLIP_INDICES,
  extractTikTokVideoId,
  extractYouTubeVideoId,
  MAX_SELECTED_CLIPS,
  parseCustomVideoRef,
  SONG_ORDER,
} from '../data/recap';
import { PALETTE_ORDER, VERSION_ORDER } from '../data/versions';
import { buildMessengerInviteText } from '../export/socialShare';

describe('URL state codec, 9 songs, 30-clip selection & Messenger sharing', () => {
  it('round-trips all 7 versions, all 9 songs, custom clip picks, and custom YT/TikTok refs', () => {
    VERSION_ORDER.forEach((version, idx) => {
      const song = SONG_ORDER[idx % SONG_ORDER.length];
      const customClips = [0, 2, 5, 8, 14, 15, 21, 29];
      const cfg = sanitizeGreetingConfig({
        to: `Ate Maria ${idx + 1}`,
        from: 'Renz',
        version,
        hirit: `Custom hirit para sa ${version}! 🎉`,
        message: "Manigong Bagong Taon 2027! 'Yung tupperware balik mo na ha 😂",
        palette: PALETTE_ORDER[idx % PALETTE_ORDER.length],
        recap: idx % 2 === 0,
        song,
        clips: idx % 2 === 0 ? customClips : [...DEFAULT_CLIP_INDICES],
        tiktokIds:
          idx === 0
            ? [
                'https://www.tiktok.com/@user/video/7481928374651928374',
                'https://www.youtube.com/shorts/A-mLurP8F24',
              ]
            : [],
      });

      const encoded = encodeGreetingConfig(cfg);
      expect(encoded.length).toBeGreaterThan(10);
      expect(encoded.length).toBeLessThan(680);

      const decoded = decodeGreetingConfig(encoded);
      expect(decoded).toEqual(cfg);
    });
  });

  it('round-trips every single SongId cleanly including stars, mapa, ulti, budots, and none', () => {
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

  it('deduplicates, validates, and clamps clip indices to MAX_SELECTED_CLIPS', () => {
    const safe = sanitizeGreetingConfig({
      to: 'Tropa',
      clips: [-2, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 999],
    });
    expect(safe.clips).toHaveLength(MAX_SELECTED_CLIPS);
    expect(safe.clips).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);

    const fallback = sanitizeGreetingConfig({
      to: 'Tropa',
      clips: [-5, 100],
    });
    expect(fallback.clips).toEqual(DEFAULT_CLIP_INDICES);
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

  it('parses both ?g= query URLs and #g= hash URLs', () => {
    const cfg = sanitizeGreetingConfig({
      ...createDefaultConfig('ofw'),
      to: 'Kuya Jay',
      from: 'Pamilya sa Pinas',
      song: 'mapa',
      recap: true,
      clips: [16, 15, 21, 22, 23, 29],
    });
    const url = new URL(buildShareUrl(cfg, 'https://putukanna.vercel.app/'));
    expect(parseGreetingFromLocation(url.search, '')).toEqual(cfg);

    const code = url.searchParams.get('g')!;
    expect(parseGreetingFromLocation('', `#g=${code}`)).toEqual(cfg);
    expect(parseGreetingFromLocation('', `#${code}`)).toEqual(cfg);
  });

  it('returns null gracefully on corrupted payloads', () => {
    expect(decodeGreetingConfig('')).toBeNull();
    expect(decodeGreetingConfig('not-valid-compressed-data!!!')).toBeNull();
    expect(parseGreetingFromLocation('?g=broken', '')).toBeNull();
  });

  it('creates clean filename slugs and ready-to-send Messenger invite copy', () => {
    expect(makeSafeFilenameSlug('Ate Maria & Tropa!')).toBe('ate-maria-tropa');
    expect(makeSafeFilenameSlug('🎉🎆')).toBe('2027');

    const cfg = sanitizeGreetingConfig({ to: 'Ate Maria', from: 'Renz' });
    const text = buildMessengerInviteText(cfg, 'https://putukanna.vercel.app/?g=abc');
    expect(text).toContain('Hindi ito utang');
    expect(text).toContain('Ate Maria');
    expect(text).toContain('https://putukanna.vercel.app/?g=abc');
  });

  it('extracts valid TikTok & YouTube Shorts video IDs cleanly', () => {
    expect(
      extractTikTokVideoId(
        'https://www.tiktok.com/@pinoymeme/video/7481928374651928374?is_from_webapp=1'
      )
    ).toBe('7481928374651928374');
    expect(
      extractYouTubeVideoId('https://www.youtube.com/shorts/A-mLurP8F24')
    ).toBe('A-mLurP8F24');
    expect(extractYouTubeVideoId('https://youtu.be/qlklEF_fySU')).toBe('qlklEF_fySU');
    expect(parseCustomVideoRef('https://www.youtube.com/shorts/v5Vj-logk_E')).toBe(
      'yt:v5Vj-logk_E'
    );
    expect(parseCustomVideoRef('https://www.tiktok.com/@x/video/7481928374651928374')).toBe(
      'tt:7481928374651928374'
    );
    expect(parseCustomVideoRef('https://example.com/nope')).toBeNull();
  });
});
