import { describe, expect, it } from 'vitest';
import { createDefaultConfig, sanitizeGreetingConfig } from '../core/state';
import {
  CLIP_CATALOG,
  DEFAULT_CLIP_INDICES,
  getActiveRecapCards,
  getPresetClipIndices,
  MAX_SELECTED_CLIPS,
  pickRandomClipIndices,
  SONG_ORDER,
  SONGS,
} from '../data/recap';
import {
  pickRandomHirit,
  VERSION_ORDER,
  VERSIONS,
} from '../data/versions';
import { buildShowTimeline } from '../engine/timeline';

describe('Versions, 30 zero-politics 2026 clips, 9 songs & PyroMusical timeline', () => {
  it('includes all 7 versions including general with rich hirit pools', () => {
    expect(VERSION_ORDER).toHaveLength(7);
    expect(VERSION_ORDER).toContain('general');
    expect(VERSION_ORDER).toContain('pamilya');
    expect(VERSION_ORDER).toContain('barkada');
    expect(VERSION_ORDER).toContain('jowa');
    expect(VERSION_ORDER).toContain('single');
    expect(VERSION_ORDER).toContain('katrabaho');
    expect(VERSION_ORDER).toContain('ofw');

    for (const vid of VERSION_ORDER) {
      const def = VERSIONS[vid];
      expect(def.hiritPool.length).toBeGreaterThanOrEqual(4);
      expect(def.hiritPool[0]).toBe(def.defaultHirit);
      const next = pickRandomHirit(vid, def.defaultHirit, () => 0.35);
      expect(next).not.toBe(def.defaultHirit);
    }
  });

  it('has 30 verified real YouTube clips and 9 selectable soundtracks (zero politics!)', () => {
    expect(CLIP_CATALOG).toHaveLength(30);
    CLIP_CATALOG.forEach((card, idx) => {
      expect(card.index).toBe(idx);
      expect(card.youtubeVideoId).toMatch(/^[A-Za-z0-9_-]{11}$/);
      expect(card.youtubeStartSec).toBeGreaterThanOrEqual(0);
    });

    expect(SONG_ORDER).toHaveLength(9);
    for (const sid of SONG_ORDER) {
      const song = SONGS[sid];
      expect(song.bpm).toBeGreaterThanOrEqual(60);
      expect(song.bpm).toBeLessThanOrEqual(160);
      if (sid === 'none') {
        expect(song.primaryYouTubeId).toBeNull();
      } else {
        expect(song.primaryYouTubeId).toMatch(/^[A-Za-z0-9_-]{11}$/);
      }
    }
    expect(SONGS.sb19.primaryYouTubeId).toBe('qlklEF_fySU');
    expect(SONGS.stars.primaryYouTubeId).toBe('vkzu7s20TAU');
    expect(SONGS.mapa.primaryYouTubeId).toBe('DDyr3DbTPtk');
    expect(SONGS.ulti.primaryYouTubeId).toBe('nYco9PZrNn4');
  });

  it('never includes politics or excluded explicit slang anywhere across versions or clips', () => {
    const combinedText = [
      ...VERSION_ORDER.flatMap((v) => [
        VERSIONS[v].defaultHirit,
        VERSIONS[v].defaultMessage,
        ...VERSIONS[v].hiritPool,
        ...VERSIONS[v].messageIdeas,
      ]),
      ...CLIP_CATALOG.flatMap((c) => [c.id, c.title, c.punchline]),
    ]
      .join(' ')
      .toLowerCase();

    expect(combinedText).not.toContain('esmiringhoy');
    expect(combinedText).not.toContain('senate');
    expect(combinedText).not.toContain('cctv');
    expect(combinedText).not.toContain('impeachment');
    expect(combinedText).not.toContain('flood control');
  });

  it('supports randomizers and category presets returning unique valid clip indices', () => {
    const rand8 = pickRandomClipIndices(8);
    expect(rand8).toHaveLength(8);
    expect(new Set(rand8).size).toBe(8);

    const rand10 = pickRandomClipIndices(10);
    expect(rand10).toHaveLength(MAX_SELECTED_CLIPS);
    expect(new Set(rand10).size).toBe(MAX_SELECTED_CLIPS);

    for (const preset of ['pinoy', 'comedy', 'relatable', 'global'] as const) {
      const picks = getPresetClipIndices(preset);
      expect(picks.length).toBe(8);
      for (const idx of picks) {
        expect(idx).toBeGreaterThanOrEqual(0);
        expect(idx).toBeLessThan(CLIP_CATALOG.length);
      }
    }
  });

  it('builds a BPM-synced 12-shell PyroMusical timeline with 1.5s Wrapped Meme Cards when recap is ON', () => {
    const cfg = sanitizeGreetingConfig({
      ...createDefaultConfig('pamilya'),
      to: 'Mama',
      recap: true,
      song: 'sb19',
      clips: [...DEFAULT_CLIP_INDICES],
    });
    const tl = buildShowTimeline(cfg);

    expect(tl.bpm).toBe(118);
    expect(tl.recapSlides).toHaveLength(DEFAULT_CLIP_INDICES.length);
    expect(tl.recapSlides[0].end - tl.recapSlides[0].start).toBeCloseTo(1.5, 2);
    expect(tl.totalDuration).toBeGreaterThanOrEqual(33);
    expect(tl.totalDuration).toBeLessThanOrEqual(38);
    expect(tl.countdownBeats.map((b) => b.number)).toEqual([5, 4, 3, 2, 1]);
    expect(tl.textFireworks[0].text).toBe('MAMA');
    expect(tl.textFireworks[1].text).toBe('2027');

    // Verify all 12 PyroMusical shell styles appear in the choreography!
    const stylesUsed = new Set(tl.fireworks.map((f) => f.style));
    for (const style of [
      'brocade',
      'kamuro',
      'crossette',
      'saturn',
      'heart',
      'star',
      'crackle',
      'fanMine',
      'doubleRing',
      'sweepingWave',
      'goldCurtain',
      'strobePeony',
    ] as const) {
      expect(stylesUsed.has(style)).toBe(true);
    }

    expect(tl.acts.countdown.end).toBe(tl.acts.nameSky.start);
    expect(tl.acts.nameSky.end).toBe(tl.acts.hirit.start);
    expect(tl.acts.hirit.end).toBe(tl.acts.recapIntro.start);
    expect(tl.acts.recapIntro.end).toBe(tl.acts.recap.start);
    expect(tl.acts.recap.end).toBe(tl.acts.message.start);
    expect(tl.acts.message.end).toBe(tl.acts.finale.start);
    expect(tl.acts.finale.end).toBe(tl.totalDuration);
  });

  it('builds a dedicated 6.6s Manila Bay PyroMusical Drop when in Pure PyroMusical mode (recap OFF)', () => {
    const cfg = sanitizeGreetingConfig({
      ...createDefaultConfig('general'),
      to: 'Kaibigan',
      song: 'ulti',
      recap: false,
    });
    const tl = buildShowTimeline(cfg);
    expect(tl.bpm).toBe(132);
    expect(tl.recapSlides).toHaveLength(0);
    expect(tl.acts.pyroDrop.end - tl.acts.pyroDrop.start).toBeCloseTo(6.6, 2);
    expect(tl.acts.hirit.end).toBe(tl.acts.pyroDrop.start);
    expect(tl.acts.pyroDrop.end).toBe(tl.acts.message.start);
    expect(tl.totalDuration).toBeGreaterThanOrEqual(26);
    expect(tl.totalDuration).toBeLessThanOrEqual(30);
  });

  it('merges custom TikTok & YouTube clips ahead of selected catalog clips up to max 10', () => {
    expect(getActiveRecapCards(true, [0, 1, 2, 3])).toHaveLength(4);
    expect(getActiveRecapCards(false, [0, 1, 2, 3])).toHaveLength(0);

    const withCustom = getActiveRecapCards(
      true,
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
      ['tt:7481928374651928374', 'yt:A-mLurP8F24']
    );
    expect(withCustom[0].tiktokVideoId).toBe('7481928374651928374');
    expect(withCustom[1].youtubeVideoId).toBe('A-mLurP8F24');
    expect(withCustom).toHaveLength(MAX_SELECTED_CLIPS);
  });
});
