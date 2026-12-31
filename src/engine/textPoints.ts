import { hashString, mulberry32 } from './prng';

export interface TextFireworkPoint {
  nx: number; // -0.5 .. 0.5 horizontal offset relative to text box width
  ny: number; // -0.5 .. 0.5 vertical offset relative to text box height
  letterU: number; // 0 .. 1 left-to-right ignition wave coordinate
  isEdge: boolean; // contour edge spark for razor-sharp letter readability
  seed: number;
  lineIndex: number;
}

export interface SampledTextCloud {
  lines: string[];
  aspect: number; // width / height
  points: TextFireworkPoint[];
}

const BITMAP_FONT: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '01010', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '01010', '00100', '00100', '00100', '01010', '10001'],
  Y: ['10001', '01010', '00100', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '&': ['01100', '10010', '01100', '10101', '10010', '10010', '01101'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

const sampleCache = new Map<string, SampledTextCloud>();

export function splitSkyLines(rawText: string): string[] {
  const clean = rawText.replace(/\s+/g, ' ').trim() || 'KAIBIGAN';
  if (clean.length <= 10 || !clean.includes(' ')) {
    return [clean];
  }
  const words = clean.split(' ');
  if (words.length === 2) {
    return words;
  }
  let bestSplit = 1;
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const left = words.slice(0, i).join(' ');
    const right = words.slice(i).join(' ');
    const diff = Math.abs(left.length - right.length);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestSplit = i;
    }
  }
  return [words.slice(0, bestSplit).join(' '), words.slice(bestSplit).join(' ')];
}

function downsamplePrioritizingEdges(
  points: TextFireworkPoint[],
  maxPoints: number,
  rng: () => number
): TextFireworkPoint[] {
  if (points.length <= maxPoints) return points;
  const edges = points.filter((p) => p.isEdge);
  const fills = points.filter((p) => !p.isEdge);

  const shuffle = (arr: TextFireworkPoint[]) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  shuffle(edges);
  shuffle(fills);

  // Keep ~70% crisp contour sparks + ~30% rich molten interior sparks!
  const edgeQuota = Math.min(edges.length, Math.floor(maxPoints * 0.72));
  const fillQuota = Math.min(fills.length, maxPoints - edgeQuota);
  return [...edges.slice(0, edgeQuota), ...fills.slice(0, fillQuota)];
}

function sampleViaBitmap(lines: string[], rng: () => number): SampledTextCloud {
  const charW = 6;
  const charH = 9;
  const maxCols = Math.max(...lines.map((l) => Math.max(1, l.length))) * charW;
  const totalRows = lines.length * charH;

  const rawPoints: TextFireworkPoint[] = [];
  lines.forEach((line, lineIndex) => {
    const normalized = line
      .toUpperCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '');
    const lineW = normalized.length * charW;
    const xStart = (maxCols - lineW) / 2;
    const yStart = lineIndex * charH;

    for (let c = 0; c < normalized.length; c++) {
      const glyph = BITMAP_FONT[normalized[c]] ?? BITMAP_FONT['A'];
      for (let r = 0; r < glyph.length; r++) {
        for (let col = 0; col < glyph[r].length; col++) {
          if (glyph[r][col] === '1') {
            const gx = xStart + c * charW + col;
            const gy = yStart + r;
            const nx = gx / maxCols - 0.5;
            const ny = gy / totalRows - 0.5;
            rawPoints.push({
              nx,
              ny,
              letterU: Math.max(0, Math.min(1, nx + 0.5)),
              isEdge: true,
              seed: rng(),
              lineIndex,
            });
          }
        }
      }
    }
  });

  return {
    lines,
    aspect: Math.max(1.2, maxCols / Math.max(1, totalRows)),
    points: downsamplePrioritizingEdges(rawPoints, 780, rng),
  };
}

export function sampleTextFirework(rawText: string): SampledTextCloud {
  const lines = splitSkyLines(rawText);
  const key = lines.join('\n');
  const cached = sampleCache.get(key);
  if (cached) return cached;

  const rng = mulberry32(hashString(`text-v2:${key}`));

  if (typeof document === 'undefined') {
    const result = sampleViaBitmap(lines, rng);
    sampleCache.set(key, result);
    return result;
  }

  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      const result = sampleViaBitmap(lines, rng);
      sampleCache.set(key, result);
      return result;
    }

    const fontSize = 112;
    const lineHeight = 124;
    const font = `800 ${fontSize}px "Bricolage Grotesque", "Fredoka", "Plus Jakarta Sans", sans-serif`;
    ctx.font = font;

    const widths = lines.map((l) => Math.max(60, Math.ceil(ctx.measureText(l).width)));
    const padX = 28;
    const padY = 24;
    const width = Math.max(140, Math.max(...widths) + padX * 2);
    const height = Math.max(120, lines.length * lineHeight + padY * 2);

    canvas.width = width;
    canvas.height = height;

    ctx.clearRect(0, 0, width, height);
    ctx.font = font;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    lines.forEach((line, idx) => {
      const cy = padY + lineHeight * (idx + 0.5);
      ctx.fillText(line, width / 2, cy);
    });

    const data = ctx.getImageData(0, 0, width, height).data;
    const alphaAt = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= width || y >= height) return 0;
      return data[(y * width + x) * 4 + 3];
    };

    const step = width > 700 ? 4 : 3;
    const collected: TextFireworkPoint[] = [];

    let minX = width;
    let maxX = 0;
    let minY = height;
    let maxY = 0;

    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        if (alphaAt(x, y) > 120) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;

          const isEdge =
            alphaAt(x - step, y) < 100 ||
            alphaAt(x + step, y) < 100 ||
            alphaAt(x, y - step) < 100 ||
            alphaAt(x, y + step) < 100;

          const lineIndex = Math.min(
            lines.length - 1,
            Math.max(0, Math.floor((y - padY) / lineHeight))
          );

          collected.push({
            nx: x,
            ny: y,
            letterU: 0,
            isEdge,
            seed: rng(),
            lineIndex,
          });
        }
      }
    }

    if (collected.length < 24) {
      const fallback = sampleViaBitmap(lines, rng);
      sampleCache.set(key, fallback);
      return fallback;
    }

    const boxW = Math.max(20, maxX - minX);
    const boxH = Math.max(20, maxY - minY);
    const normalized = collected.map((p) => {
      const nx = (p.nx - minX) / boxW - 0.5;
      const ny = (p.ny - minY) / boxH - 0.5;
      return {
        nx,
        ny,
        letterU: Math.max(0, Math.min(1, nx + 0.5)),
        isEdge: p.isEdge,
        seed: p.seed,
        lineIndex: p.lineIndex,
      };
    });

    const result: SampledTextCloud = {
      lines,
      aspect: Math.max(0.9, boxW / boxH),
      points: downsamplePrioritizingEdges(normalized, 800, rng),
    };
    sampleCache.set(key, result);
    return result;
  } catch {
    const fallback = sampleViaBitmap(lines, rng);
    sampleCache.set(key, fallback);
    return fallback;
  }
}
