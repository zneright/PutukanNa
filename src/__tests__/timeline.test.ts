import { describe, expect, it } from 'vitest';
import { createDefaultConfig, sanitizeGreetingConfig } from '../core/state';
import { SONG_ORDER, SONGS } from '../data/recap';
import {
  pickRandomHirit,
  VERSION_ORDER,
  VERSIONS,
} from '../data/versions';
import { buildShowTimeline } from '../engine/timeline';

describe('Versions, 9 BPM-synced songs & Pure Manila Bay PyroMusical timeline', () => {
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

  it('defines 9 selectable BPM-synced soundtracks with Story Music Sticker search queries', () => {
    expect(SONG_ORDER).toHaveLength(9);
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

  it('builds a Pure ~28s BPM-synced 12-shell Manila Bay PyroMusical timeline with 6.8s PyroDrop', () => {
    const cfg = sanitizeGreetingConfig({
      ...createDefaultConfig('pamilya'),
      to: 'Mama',
      song: 'sb19',
    });
    const tl = buildShowTimeline(cfg);

    expect(tl.bpm).toBe(118);
    expect(tl.musicStyle).toBe('anthem');
    expect(tl.totalDuration).toBeCloseTo(28.2, 1);
    expect(tl.acts.pyroDrop.end - tl.acts.pyroDrop.start).toBeCloseTo(6.8, 2);
    expect(tl.countdownBeats.map((b) => b.number)).toEqual([5, 4, 3, 2, 1]);
    expect(tl.textFireworks[0].text).toBe('MAMA');
    expect(tl.textFireworks[1].text).toBe('2027');

    // Verify all 12 Manila Bay PyroMusical shell styles appear in the choreography!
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
    expect(tl.acts.hirit.end).toBe(tl.acts.pyroDrop.start);
    expect(tl.acts.pyroDrop.end).toBe(tl.acts.message.start);
    expect(tl.acts.message.end).toBe(tl.acts.finale.start);
    expect(tl.acts.finale.end).toBe(tl.totalDuration);
  });

  it('propagates hype musicStyle and exact BPM for ULTI AGAD / Budots tracks', () => {
    const cfg = sanitizeGreetingConfig({
      ...createDefaultConfig('barkada'),
      to: 'Tropa',
      song: 'ulti',
    });
    const tl = buildShowTimeline(cfg);
    expect(tl.bpm).toBe(132);
    expect(tl.musicStyle).toBe('hype');
  });
});
