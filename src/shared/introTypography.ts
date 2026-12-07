/**
 * MANUEL TEJADA CUSTOM TYPEFACE (AUTHORITATIVE A-Z VECTOR GLYPH SYSTEM)
 *
 * Official single source of truth reconstructed directly from:
 * - Reference Image 2 (229997759_1796470762785859_7ba5c02a.jpg, full A-Z uppercase specimen)
 * - Intro wordmark lockup (IMG-20261203-WA0016 / step_843_media_1_31d9faae.jpg)
 *
 * Permanent Project Rule:
 * - Whenever "Manuel Tejada typography/font/typeface" is requested, use this
 *   exact reusable vector glyph system rather than any generic or similar font.
 * - Coordinate space: cap height = 100 units (y = 0 top cap line, y = 100 baseline).
 *   Note: uppercase Q includes a geometric tail descender reaching y = 114.6.
 * - Only uppercase A-Z exists in the supplied authoritative reference.
 *   Lowercase letters map cleanly to uppercase A-Z forms; digits (0-9) and
 *   punctuation are explicitly flagged as unreferenced and require additional
 *   reference artwork before exact vector reproduction.
 */

export const INTRO_CAP_HEIGHT = 100;

export type ReferenceGlyphChar =
  | 'A'
  | 'B'
  | 'C'
  | 'D'
  | 'E'
  | 'F'
  | 'G'
  | 'H'
  | 'I'
  | 'J'
  | 'K'
  | 'L'
  | 'M'
  | 'N'
  | 'O'
  | 'P'
  | 'Q'
  | 'R'
  | 'S'
  | 'T'
  | 'U'
  | 'V'
  | 'W'
  | 'X'
  | 'Y'
  | 'Z';

export interface IntroVectorGlyph {
  char: ReferenceGlyphChar;
  width: number;
  paths: readonly string[];
  fillRule?: 'nonzero' | 'evenodd';
}

export const REFERENCE_GLYPH_CHARS: readonly ReferenceGlyphChar[] = [
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
  'H',
  'I',
  'J',
  'K',
  'L',
  'M',
  'N',
  'O',
  'P',
  'Q',
  'R',
  'S',
  'T',
  'U',
  'V',
  'W',
  'X',
  'Y',
  'Z',
] as const;

const REFERENCE_GLYPH_SET = new Set<string>(REFERENCE_GLYPH_CHARS);

/**
 * Complete authoritative A-Z uppercase vector paths in 0..100 cap-height units.
 * Letters M, A, N, U, E, L, T, J, D preserve exact Phase 13 intro wordmark tuning;
 * remaining B, C, F, G, H, I, K, O, P, Q, R, S, V, W, X, Y, Z are measured at
 * subpixel precision from the 2752x1536 official alphabet specimen.
 */
export const INTRO_GLYPH_MAP: Record<ReferenceGlyphChar, IntroVectorGlyph> = {
  A: {
    char: 'A',
    width: 162.4,
    fillRule: 'nonzero',
    paths: [
      'M 71.5 2.4 Q 73.0 0 76.0 0 L 86.4 0 Q 89.4 0 90.9 2.4 L 162.4 100 L 129.0 100 L 81.2 34.8 L 33.4 100 L 0 100 Z',
    ],
  },
  B: {
    char: 'B',
    width: 113.8,
    fillRule: 'nonzero',
    paths: [
      'M 0 0 H 89.8 A 22 22 0 0 1 111.8 22.0 V 29.0 A 21 21 0 0 1 102.5 47.0 A 22 22 0 0 1 113.8 66.0 V 76.0 A 24 24 0 0 1 89.8 100 H 0 V 76.4 H 78.8 A 8 8 0 0 0 86.8 68.4 V 68.0 A 8 8 0 0 0 78.8 60.0 H 0 V 37.4 H 76.8 A 7 7 0 0 0 83.8 30.4 V 30.2 A 7 7 0 0 0 76.8 23.4 H 0 Z',
    ],
  },
  C: {
    char: 'C',
    width: 109.1,
    fillRule: 'nonzero',
    paths: [
      'M 32.0 0 H 109.1 V 23.4 H 36.8 A 10 10 0 0 0 26.8 33.4 V 66.4 A 10 10 0 0 0 36.8 76.4 H 109.1 V 100 H 32.0 A 32 32 0 0 1 0 68.0 V 32.0 A 32 32 0 0 1 32.0 0 Z',
    ],
  },
  D: {
    char: 'D',
    width: 125.2,
    fillRule: 'evenodd',
    paths: [
      'M 0 0 H 93.2 A 32 32 0 0 1 125.2 32.0 V 68.0 A 32 32 0 0 1 93.2 100 H 0 Z M 27.2 24.5 V 76.0 H 86.4 A 10 10 0 0 0 96.4 66.0 V 34.5 A 10 10 0 0 0 86.4 24.5 Z',
    ],
  },
  E: {
    char: 'E',
    width: 109.0,
    fillRule: 'nonzero',
    paths: [
      'M 0 0 H 109.0 V 24.5 H 0 Z',
      'M 0 36.8 H 109.0 V 61.5 H 0 Z',
      'M 0 76.0 H 109.0 V 100 H 0 Z',
    ],
  },
  F: {
    char: 'F',
    width: 104.2,
    fillRule: 'nonzero',
    paths: [
      'M 0 0 H 104.2 V 23.4 H 0 Z',
      'M 0 39.2 H 98.5 V 61.3 H 27.1 V 100 H 0 Z',
    ],
  },
  G: {
    char: 'G',
    width: 115.6,
    fillRule: 'nonzero',
    paths: [
      'M 32.0 0 H 113.7 V 23.4 H 36.8 A 10 10 0 0 0 26.8 33.4 V 66.4 A 10 10 0 0 0 36.8 76.4 H 89.4 V 44.9 H 115.6 V 86.0 A 14 14 0 0 1 101.6 100 H 32.0 A 32 32 0 0 1 0 68.0 V 32.0 A 32 32 0 0 1 32.0 0 Z',
    ],
  },
  H: {
    char: 'H',
    width: 118.0,
    fillRule: 'nonzero',
    paths: [
      'M 0 0 H 26.9 V 37.3 H 91.4 V 0 H 118.0 V 100 H 91.4 V 60.6 H 26.9 V 100 H 0 Z',
    ],
  },
  I: {
    char: 'I',
    width: 26.6,
    fillRule: 'nonzero',
    paths: ['M 0 0 H 26.6 V 100 H 0 Z'],
  },
  J: {
    char: 'J',
    width: 80.7,
    fillRule: 'nonzero',
    paths: [
      'M 52.2 0 H 80.7 V 70.0 A 29 30 0 0 1 51.7 100 H 0 V 76.0 H 42.2 A 10 10 0 0 0 52.2 66.0 Z',
    ],
  },
  K: {
    char: 'K',
    width: 118.8,
    fillRule: 'nonzero',
    paths: [
      'M 0 0 H 26.5 V 41.0 L 81.2 0 H 116.8 L 65.5 49.0 L 118.8 100 H 83.5 L 36.5 54.5 L 26.5 63.8 V 100 H 0 Z',
    ],
  },
  L: {
    char: 'L',
    width: 99.4,
    fillRule: 'nonzero',
    paths: ['M 0 0 H 26.7 V 76.0 H 99.4 V 100 H 0 Z'],
  },
  M: {
    char: 'M',
    width: 153.0,
    fillRule: 'nonzero',
    paths: [
      'M 2.2 0 L 29.2 0 L 76.5 69.0 L 123.8 0 L 150.8 0 Q 153.0 0 153.0 2.2 L 153.0 100 L 124.8 100 L 124.8 46.0 L 87.8 100 L 65.2 100 L 28.2 46.0 L 28.2 100 L 0 100 L 0 2.2 Q 0 0 2.2 0 Z',
    ],
  },
  N: {
    char: 'N',
    width: 123.1,
    fillRule: 'nonzero',
    paths: [
      'M 0 2.8 Q 0 0 2.8 0 L 23.6 0 Q 26.2 0 27.9 2.0 L 96.5 65.2 L 96.5 0 L 123.1 0 L 123.1 97.2 Q 123.1 100 120.3 100 L 99.5 100 Q 96.9 100 95.2 98.0 L 27.8 36.2 L 27.8 100 L 0 100 Z',
    ],
  },
  O: {
    char: 'O',
    width: 124.9,
    fillRule: 'evenodd',
    paths: [
      'M 33.0 0 H 91.9 A 33 33 0 0 1 124.9 33.0 V 67.0 A 33 33 0 0 1 91.9 100 H 33.0 A 33 33 0 0 1 0 67.0 V 33.0 A 33 33 0 0 1 33.0 0 Z M 37.7 23.0 A 11 11 0 0 0 26.7 34.0 V 66.0 A 11 11 0 0 0 37.7 77.0 H 87.0 A 11 11 0 0 0 98.0 66.0 V 34.0 A 11 11 0 0 0 87.0 23.0 Z',
    ],
  },
  P: {
    char: 'P',
    width: 112.9,
    fillRule: 'nonzero',
    paths: [
      'M 0 0 H 88.9 A 24 24 0 0 1 112.9 24.0 V 43.0 A 24 24 0 0 1 88.9 67.0 H 26.1 V 100 H 0 V 43.9 H 77.5 A 9 9 0 0 0 86.5 34.9 V 32.0 A 9 9 0 0 0 77.5 23.0 H 0 Z',
    ],
  },
  Q: {
    char: 'Q',
    width: 130.0,
    fillRule: 'evenodd',
    paths: [
      'M 33.0 0 H 91.2 A 33 33 0 0 1 124.2 33.0 V 67.0 A 33 33 0 0 1 107.0 95.5 L 130.0 114.6 H 97.5 L 77.5 99.6 Q 71.0 100 62.0 100 H 33.0 A 33 33 0 0 1 0 67.0 V 33.0 A 33 33 0 0 1 33.0 0 Z M 37.1 23.0 A 11 11 0 0 0 26.1 34.0 V 66.0 A 11 11 0 0 0 37.1 77.0 H 86.2 A 11 11 0 0 0 97.2 66.0 V 34.0 A 11 11 0 0 0 86.2 23.0 Z',
    ],
  },
  R: {
    char: 'R',
    width: 116.3,
    fillRule: 'nonzero',
    paths: [
      'M 0 0 H 89.5 A 24 24 0 0 1 113.5 24.0 V 39.4 A 24 24 0 0 1 91.2 63.3 L 116.3 100 H 85.4 L 62.6 63.4 H 26.5 V 100 H 0 V 40.7 H 77.8 A 9 9 0 0 0 86.8 31.7 V 31.3 A 9 9 0 0 0 77.8 23.3 H 0 Z',
    ],
  },
  S: {
    char: 'S',
    width: 115.4,
    fillRule: 'nonzero',
    paths: [
      'M 24.0 0 H 108.4 V 23.0 H 33.0 A 6 6 0 0 0 27.0 29.0 V 31.8 A 6 6 0 0 0 33.0 37.8 H 89.4 A 26 26 0 0 1 115.4 63.8 V 74.0 A 26 26 0 0 1 89.4 100 H 2.7 V 77.2 H 81.2 A 7.5 7.5 0 0 0 88.7 69.7 V 67.2 A 7.5 7.5 0 0 0 81.2 59.7 H 24.0 A 24 24 0 0 1 0 35.7 V 24.0 A 24 24 0 0 1 24.0 0 Z',
    ],
  },
  T: {
    char: 'T',
    width: 117.6,
    fillRule: 'nonzero',
    paths: ['M 0 0 H 117.6 V 24.5 H 72.2 V 100 H 45.4 V 24.5 H 0 Z'],
  },
  U: {
    char: 'U',
    width: 125.7,
    fillRule: 'nonzero',
    paths: [
      'M 0 0 L 27.4 0 L 27.4 66.0 A 10 10 0 0 0 37.4 76.0 L 87.1 76.0 A 10 10 0 0 0 97.1 66.0 L 97.1 0 L 125.7 0 L 125.7 69.0 A 31 31 0 0 1 94.7 100 L 31.0 100 A 31 31 0 0 1 0 69.0 Z',
    ],
  },
  V: {
    char: 'V',
    width: 136.9,
    fillRule: 'nonzero',
    paths: ['M 0 0 H 29.0 L 68.5 69.5 L 107.9 0 H 136.9 L 79.7 100 H 57.2 Z'],
  },
  W: {
    char: 'W',
    width: 174.0,
    fillRule: 'nonzero',
    paths: [
      'M 0 0 H 27.9 L 50.5 65.5 L 75.1 0 H 99.6 L 123.5 65.5 L 146.5 0 H 174.0 L 137.0 100 H 111.4 L 87.1 34.5 L 62.6 100 H 37.0 Z',
    ],
  },
  X: {
    char: 'X',
    width: 132.3,
    fillRule: 'nonzero',
    paths: [
      'M 1.3 0 H 35.0 L 66.2 31.8 L 97.3 0 H 131.0 L 84.4 49.5 L 132.3 100 H 98.1 L 66.2 66.0 L 34.2 100 H 0 L 47.6 49.5 Z',
    ],
  },
  Y: {
    char: 'Y',
    width: 139.3,
    fillRule: 'nonzero',
    paths: [
      'M 0 0 H 33.6 L 69.7 39.5 L 105.7 0 H 139.3 L 82.6 61.0 V 100 H 56.5 V 61.0 Z',
    ],
  },
  Z: {
    char: 'Z',
    width: 116.8,
    fillRule: 'nonzero',
    paths: [
      'M 2.5 0 H 116.0 V 21.8 L 40.5 77.2 H 116.8 V 100 H 0 V 78.2 L 75.5 23.0 H 2.5 Z',
    ],
  },
};

/**
 * Optical inter-glyph spacing in normalized 0..100 cap-height units, matching
 * the exact horizontal offsets measured from the reference wordmark.
 */
export const INTRO_PAIR_GAP: Record<string, number> = {
  MA: 5.2,
  AN: 6.4,
  NU: 16.6,
  UE: 15.4,
  EL: 17.5,
  TE: 14.7,
  EJ: 15.0,
  JA: -3.2,
  AD: 7.5,
  DA: -5.2,
};

export const INTRO_DEFAULT_GAP = 15.5;
export const INTRO_WORD_SPACE = 63.5;

export function getPairGap(prev: string, next: string): number {
  const key = `${prev.toUpperCase()}${next.toUpperCase()}`;
  if (Object.prototype.hasOwnProperty.call(INTRO_PAIR_GAP, key)) {
    return INTRO_PAIR_GAP[key];
  }
  const p = prev.toUpperCase();
  const n = next.toUpperCase();
  if ((p === 'D' || p === 'J' || p === 'P' || p === 'F' || p === 'T' || p === 'V' || p === 'W' || p === 'Y') && n === 'A') {
    return -2.5;
  }
  if (p === 'A' && (n === 'T' || n === 'V' || n === 'W' || n === 'Y')) return -1.5;
  if (p === 'L' && (n === 'T' || n === 'V' || n === 'W' || n === 'Y')) return 2.5;
  if (p === 'A' || n === 'A' || p === 'V' || n === 'V' || p === 'W' || n === 'W' || p === 'Y' || n === 'Y') {
    return 7.5;
  }
  return INTRO_DEFAULT_GAP;
}

export function isReferenceGlyphChar(char: string): char is ReferenceGlyphChar {
  return REFERENCE_GLYPH_SET.has(char.toUpperCase());
}

/**
 * Returns unique characters from `text` (ignoring whitespace) that are
 * not present in the authoritative A-Z uppercase alphabet reference
 * (e.g., numbers or punctuation).
 */
export function getMissingReferenceGlyphs(text: string): string[] {
  const missing = new Set<string>();
  for (const ch of text) {
    if (/\s/.test(ch)) continue;
    const upper = ch.toUpperCase();
    if (!REFERENCE_GLYPH_SET.has(upper)) {
      missing.add(upper);
    }
  }
  return Array.from(missing);
}

export interface PlacedGlyphItem {
  char: string;
  x: number;
  width: number;
  isReferenceGlyph: boolean;
  glyph: IntroVectorGlyph | null;
}

export interface LaidOutWord {
  rawWord: string;
  width: number;
  height: number;
  items: PlacedGlyphItem[];
  hasMissingReferenceGlyphs: boolean;
}

const FALLBACK_CHAR_ADVANCE = 96;

/**
 * Computes exact normalized SVG layout for a single word (no spaces) using
 * exact reference vector glyphs for A-Z, plus transparent fallback slots
 * for any unreferenced digits/punctuation.
 */
export function layoutWordSvg(word: string): LaidOutWord {
  const chars = Array.from(word);
  const items: PlacedGlyphItem[] = [];
  let cursorX = 0;
  let prevChar = '';
  let hasMissing = false;

  for (const ch of chars) {
    const upper = ch.toUpperCase();
    if (prevChar) {
      cursorX += getPairGap(prevChar, upper);
    }

    if (isReferenceGlyphChar(upper)) {
      const glyph = INTRO_GLYPH_MAP[upper];
      items.push({
        char: upper,
        x: Number(cursorX.toFixed(2)),
        width: glyph.width,
        isReferenceGlyph: true,
        glyph,
      });
      cursorX += glyph.width;
    } else {
      hasMissing = true;
      items.push({
        char: upper,
        x: Number(cursorX.toFixed(2)),
        width: FALLBACK_CHAR_ADVANCE,
        isReferenceGlyph: false,
        glyph: null,
      });
      cursorX += FALLBACK_CHAR_ADVANCE;
    }
    prevChar = upper;
  }

  return {
    rawWord: word,
    width: Math.max(1, Number(cursorX.toFixed(2))),
    height: INTRO_CAP_HEIGHT,
    items,
    hasMissingReferenceGlyphs: hasMissing,
  };
}
