export type IntroStage =
  | 'darkness'
  | 'symbol'
  | 'wordmark'
  | 'hold'
  | 'exit'
  | 'done';

/**
 * Exact geometric coordinates measured from the official Manuel Tejada
 * MT emblem asset (`IMG-20261203-WA0017_cfc599e5.jpg`, 1193x409).
 */
export const MT_SYMBOL_VIEWBOX = '236 96 864 308';

export const MT_SYMBOL_PATHS = {
  // Top chevron ribbon of the M
  mChevron: 'M 240 100 L 459 247 L 664 101 L 760 101 L 459 318 L 240 160 Z',
  // Lower vertical body and angled valley of the M
  mBody:
    'M 240 174 L 459 332 L 686 168 L 686 399 L 595 399 L 595 297 L 459 391 L 331 300 L 331 399 L 240 399 Z',
  // Upper angled bar of the T
  tBar: 'M 778 101 L 1095 101 L 1005 178 L 674 178 Z',
  // Lower stem and angled horizontal wing of the T
  tStem: 'M 702 192 L 998 192 L 938 243 L 785 243 L 785 399 L 702 399 Z',
} as const;

/**
 * Official black-background wordmark (`IMG-20261203-WA0016_31d9faae.jpg`, 1254x1254)
 * with centered glyph bounds [398..856, 613..641] -> width 459px, height 29px.
 */
export const WORDMARK_ASSET_SRC =
  '/assets/aistudio/IMG-20261203-WA0016_31d9faae.jpg';

export const WORDMARK_CROP = {
  sourceSizePx: 1254,
  frameWidthPx: 492,
  frameHeightPx: 48,
  /** Percentage width of the square source inside the cropped aspect box */
  imageScaleWidthPercent: (1254 / 492) * 100,
} as const;

export interface IntroSchedule {
  darknessEndMs: number;
  symbolEndMs: number;
  wordmarkEndMs: number;
  minExitStartMs: number;
  exitDurationMs: number;
}

export const FULL_INTRO_SCHEDULE: IntroSchedule = {
  darknessEndMs: 360,
  symbolEndMs: 1700,
  wordmarkEndMs: 2550,
  minExitStartMs: 3350,
  exitDurationMs: 820,
};

export const REDUCED_INTRO_SCHEDULE: IntroSchedule = {
  darknessEndMs: 120,
  symbolEndMs: 360,
  wordmarkEndMs: 560,
  minExitStartMs: 920,
  exitDurationMs: 360,
};

export function getIntroSchedule(reducedMotion: boolean): IntroSchedule {
  return reducedMotion ? REDUCED_INTRO_SCHEDULE : FULL_INTRO_SCHEDULE;
}

export function shouldSkipIntro(params: {
  search?: string;
  hash?: string;
}): boolean {
  const search = params.search ?? '';
  const hash = params.hash ?? '';

  if (hash === '#admin') {
    return true;
  }

  try {
    const query = new URLSearchParams(search);
    if (query.get('autostart') === '1') {
      return true;
    }
  } catch {
    // Ignore malformed query strings
  }

  return false;
}

export function getIntroStageAtElapsed(
  elapsedMs: number,
  catalogReady: boolean,
  reducedMotion = false,
): IntroStage {
  const schedule = getIntroSchedule(reducedMotion);
  const t = Math.max(0, elapsedMs);

  if (t < schedule.darknessEndMs) {
    return 'darkness';
  }
  if (t < schedule.symbolEndMs) {
    return 'symbol';
  }
  if (t < schedule.wordmarkEndMs) {
    return 'wordmark';
  }
  if (!catalogReady || t < schedule.minExitStartMs) {
    return 'hold';
  }
  if (t < schedule.minExitStartMs + schedule.exitDurationMs) {
    return 'exit';
  }
  return 'done';
}
