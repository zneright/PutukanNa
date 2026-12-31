import { describe, expect, it } from 'vitest';
import { createDefaultConfig, sanitizeGreetingConfig } from '../core/state';
import { SONG_ORDER, SONGS } from '../data/recap';
import {
  pickRandomHirit,
  VERSION_ORDER,
  VERSIONS,
} from '../data/versions';
import { buildShowTimeline } from '../engine/timeline';

describe('Versions, 10 BPM-synced songs & Extraordinary 18-Shell Manila Bay PyroMusical timeline', () => {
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

  it('defines 10 selectable BPM-synced soundtracks including Since Day One with Story Music Sticker queries', () => {
    expect(SONG_ORDER).toHaveLength(10);
    expect(SONG_ORDER).toContain('sinced1');
    for (const sid of SONG_ORDER) {
      const song = SONGS[sid];
      expect(song.bpm).toBeGreaterThanOrEqual(60);
      expect(song.bpm).toBeLessThanOrEqual(160);
      expect(['anthem', 'hype']).toContain(song.musicStyle);
      expect(song.storySearchQuery.length).toBeGreaterThan(3);
      if (sid === 'none') {
        expect(song.primaryYouTubeId).toBeNull();
      } else {
        expect(song.primaryYouTubeId).toMatch(/^[A-Za-z0-9_-]{11}$/);
      }
    }
    expect(SONGS.sb19.primaryYouTubeId).toBe('qlklEF_fySU');
    expect(SONGS.stars.primaryYouTubeId).toBe('vkzu7s20TAU');
    expect(SONGS.mapa.primaryYouTubeId).toBe('DDyr3DbTPtk');
    expect(SONGS.sinced1.primaryYouTubeId).toBe('T8DLCWW6EpY');
    expect(SONGS.sinced1.fallbackYouTubeId).toBe('CWzsCGpd2V0');
    expect(SONGS.sinced1.bpm).toBe(91);
    expect(SONGS.ulti.primaryYouTubeId).toBe('nYco9PZrNn4');
  });

  it('never includes politics or excluded explicit slang anywhere across versions or songs', () => {
    const combinedText = [
      ...VERSION_ORDER.flatMap((v) => [
        VERSIONS[v].defaultHirit,
        VERSIONS[v].defaultMessage,
        ...VERSIONS[v].hiritPool,
        ...VERSIONS[v].messageIdeas,
      ]),
      ...SONG_ORDER.flatMap((s) => [
        SONGS[s].label,
        SONGS[s].vibe,
        SONGS[s].storySearchQuery,
      ]),
    ]
      .join(' ')
      .toLowerCase();

    expect(combinedText).not.toContain('esmiringhoy');
    expect(combinedText).not.toContain('senate');
    expect(combinedText).not.toContain('cctv');
    expect(combinedText).not.toContain('impeachment');
    expect(combinedText).not.toContain('flood control');
  });

  it('builds a ~31.2s BPM-synced 18-shell Championship Manila Bay PyroMusical timeline with 8.4s PyroDrop', () => {
    const cfg = sanitizeGreetingConfig({
      ...createDefaultConfig('pamilya'),
      to: 'Mama',
      song: 'sinced1',
    });
    const tl = buildShowTimeline(cfg);

    expect(tl.bpm).toBe(91);
    expect(tl.musicStyle).toBe('hype');
    expect(tl.totalDuration).toBeCloseTo(31.2, 1);
    expect(tl.acts.pyroDrop.end - tl.acts.pyroDrop.start).toBeCloseTo(8.4, 2);
    expect(tl.acts.finale.end - tl.acts.finale.start).toBeCloseTo(5.0, 2);
    expect(tl.countdownBeats.map((b) => b.number)).toEqual([5, 4, 3, 2, 1]);
    expect(tl.textFireworks[0].text).toBe('MAMA');
    expect(tl.textFireworks[1].text).toBe('2027');

    // Verify all 18 Championship Manila Bay PyroMusical shell styles appear in the choreography!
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
      'ghostShell',
      'spiralComet',
      'horsetail',
      'confettiShower',
      'tripleCrown',
      'xCross',
    ] as const) {
      expect(stylesUsed.has(style)).toBe(true);
    }

    expect(tl.acts.countdown.end).toBe(tl.acts.nameSky.start);
    expect(tl.acts.nameSky.end).toBe(tl.acts.hirit.start);
    expect(tl.acts.hirit.end).toBe(tl.acts.pyroDrop.start);
    expect(tl.acts.pyroDrop.end).toBe(tl.acts.message.start);
    expect(tl.acts.message.end).toBe(tl.acts.finale.start);
    expect(tl.acts.finale.end).toBe(tl.totalDuration);
  });

  it('propagates exact anthem/hype musicStyle and BPM across tracks', () => {
    const sb19Tl = buildShowTimeline(
      sanitizeGreetingConfig({
        ...createDefaultConfig('general'),
        to: 'Kaibigan',
        song: 'sb19',
      })
    );
    expect(sb19Tl.bpm).toBe(118);
    expect(sb19Tl.musicStyle).toBe('anthem');

    const ultiTl = buildShowTimeline(
      sanitizeGreetingConfig({
        ...createDefaultConfig('barkada'),
        to: 'Tropa',
        song: 'ulti',
      })
    );
    expect(ultiTl.bpm).toBe(132);
    expect(ultiTl.musicStyle).toBe('hype');
  });
});
