import { describe, expect, it } from 'vitest';
import { sampleTextFirework, splitSkyLines } from '../engine/textPoints';

describe('Sky name pyrotechnic contour sampler', () => {
  it('keeps short names on one line and splits long multi-word names into two balanced lines', () => {
    expect(splitSkyLines('MAMA')).toEqual(['MAMA']);
    expect(splitSkyLines('KUYA MARCO REYES')).toEqual(['KUYA MARCO', 'REYES']);
    expect(splitSkyLines('   ')).toEqual(['KAIBIGAN']);
  });

  it('generates bounded deterministic firework contour points with left-to-right letterU', () => {
    const cloud1 = sampleTextFirework('ATE MARIA');
    const cloud2 = sampleTextFirework('ATE MARIA');
    expect(cloud1.points.length).toBeGreaterThan(30);
    expect(cloud1.points.length).toBeLessThanOrEqual(800);
    expect(cloud1.points).toEqual(cloud2.points);

    for (const pt of cloud1.points) {
      expect(pt.nx).toBeGreaterThanOrEqual(-0.5);
      expect(pt.nx).toBeLessThanOrEqual(0.5);
      expect(pt.ny).toBeGreaterThanOrEqual(-0.5);
      expect(pt.ny).toBeLessThanOrEqual(0.5);
      expect(pt.letterU).toBeGreaterThanOrEqual(0);
      expect(pt.letterU).toBeLessThanOrEqual(1);
    }
  });
});
