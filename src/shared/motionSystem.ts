/**
 * Global Motion Design System — Manuel Tejada
 *
 * Centralizes easing curves, durations, spring physics, stagger budgets,
 * viewport reveal thresholds, and capability-aware helpers so every public
 * section, modal, dock, 3D surface, and admin workspace moves coherently.
 */

export type MotionMode = 'full' | 'moderate' | 'reduced';

export const MOTION_EASE = {
  /** Architectural deceleration: fast departure, crisp editorial settle */
  expoOut: [0.16, 1, 0.3, 1] as const,
  /** Balanced smooth deceleration for drawers, tabs, and overlays */
  smoothOut: [0.22, 1, 0.36, 1] as const,
  /** Quick crisp exit curve */
  sharpInOut: [0.4, 0, 0.2, 1] as const,
} as const;

export const MOTION_DURATION = {
  micro: 0.16,
  fast: 0.22,
  base: 0.32,
  slow: 0.48,
  dramatic: 0.72,
} as const;

export const MOTION_SPRING = {
  snappy: { type: 'spring' as const, stiffness: 420, damping: 34, mass: 0.7 },
  tactile: { type: 'spring' as const, stiffness: 360, damping: 30, mass: 0.8 },
  gentle: { type: 'spring' as const, stiffness: 240, damping: 28, mass: 0.9 },
} as const;

export const MOTION_VIEWPORT = {
  once: true,
  amount: 0.08,
} as const;

export interface MotionCapabilityInput {
  reducedMotion: boolean;
  coarsePointer: boolean;
  saveData?: boolean;
}

/**
 * Resolves the effective motion tier based on user OS preferences,
 * input device capability, and bandwidth settings.
 */
export function resolveMotionMode({
  reducedMotion,
  coarsePointer,
  saveData = false,
}: MotionCapabilityInput): MotionMode {
  if (reducedMotion) return 'reduced';
  if (coarsePointer || saveData) return 'moderate';
  return 'full';
}

/**
 * Computes capped stagger delay in seconds so long lists or grids never leave
 * trailing elements waiting behind an excessive cascade.
 */
export function getStaggerDelaySec(
  index: number,
  stepSec = 0.045,
  maxCapSec = 0.36,
  baseDelaySec = 0,
): number {
  const safeIndex = Math.max(0, Math.floor(index));
  const safeStep = Math.max(0, stepSec);
  const safeCap = Math.max(0, maxCapSec);
  const offset = Math.min(safeCap, safeIndex * safeStep);
  return Number((Math.max(0, baseDelaySec) + offset).toFixed(4));
}

export interface EntranceVariantOptions {
  reducedMotion?: boolean;
  y?: number;
  x?: number;
  scale?: number;
  initialOpacity?: number;
  duration?: number;
  delay?: number;
}

/**
 * Creates compositor-only Motion variants for section/card entrances.
 */
export function createEntranceVariants({
  reducedMotion = false,
  y = 14,
  x = 0,
  scale = 1,
  initialOpacity = 0.01,
  duration = MOTION_DURATION.base,
  delay = 0,
}: EntranceVariantOptions = {}) {
  if (reducedMotion) {
    return {
      hidden: { opacity: 1, x: 0, y: 0, scale: 1 },
      visible: {
        opacity: 1,
        x: 0,
        y: 0,
        scale: 1,
        transition: { duration: 0 },
      },
    };
  }

  return {
    hidden: {
      opacity: initialOpacity,
      x,
      y,
      scale,
    },
    visible: {
      opacity: 1,
      x: 0,
      y: 0,
      scale: 1,
      transition: {
        duration,
        delay,
        ease: MOTION_EASE.expoOut,
      },
    },
  };
}

/**
 * Creates crisp slide-up/down variants for docked bars (PersistentPlayer, mobile dock).
 */
export function createDockVariants(reducedMotion = false, offsetY = 28) {
  if (reducedMotion) {
    return {
      hidden: { opacity: 1, y: 0 },
      visible: { opacity: 1, y: 0, transition: { duration: 0 } },
      exit: { opacity: 0, y: 0, transition: { duration: 0.1 } },
    };
  }

  return {
    hidden: { opacity: 0, y: offsetY },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: MOTION_DURATION.base,
        ease: MOTION_EASE.expoOut,
      },
    },
    exit: {
      opacity: 0,
      y: offsetY,
      transition: {
        duration: MOTION_DURATION.fast,
        ease: MOTION_EASE.sharpInOut,
      },
    },
  };
}

/**
 * Creates modal frame + backdrop variants with reduced-motion fallback.
 */
export function createModalVariants(reducedMotion = false) {
  if (reducedMotion) {
    return {
      backdrop: {
        initial: { opacity: 1 },
        animate: { opacity: 1 },
        exit: { opacity: 0, transition: { duration: 0.1 } },
      },
      panel: {
        initial: { opacity: 1, y: 0, scale: 1 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, y: 0, scale: 1, transition: { duration: 0.1 } },
      },
    };
  }

  return {
    backdrop: {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: { duration: 0.2, ease: 'easeOut' as const } },
      exit: { opacity: 0, transition: { duration: 0.16, ease: 'easeIn' as const } },
    },
    panel: {
      initial: { opacity: 0, y: 14, scale: 0.985 },
      animate: {
        opacity: 1,
        y: 0,
        scale: 1,
        transition: { duration: 0.26, ease: MOTION_EASE.expoOut },
      },
      exit: {
        opacity: 0,
        y: 10,
        scale: 0.985,
        transition: { duration: 0.18, ease: MOTION_EASE.sharpInOut },
      },
    },
  };
}

/**
 * Creates mobile navigation or collapsible drawer height/fade variants.
 */
export function createDrawerVariants(reducedMotion = false) {
  if (reducedMotion) {
    return {
      initial: { opacity: 1 },
      animate: { opacity: 1, transition: { duration: 0 } },
      exit: { opacity: 0, transition: { duration: 0.08 } },
    };
  }

  return {
    initial: { opacity: 0, y: -10 },
    animate: {
      opacity: 1,
      y: 0,
      transition: { duration: MOTION_DURATION.fast, ease: MOTION_EASE.expoOut },
    },
    exit: {
      opacity: 0,
      y: -8,
      transition: { duration: MOTION_DURATION.micro, ease: MOTION_EASE.sharpInOut },
    },
  };
}

/**
 * Computes consistent pointer parallax/tilt sensitivity across desktop vs coarse touch.
 */
export function resolveParallaxMultiplier(mode: MotionMode): number {
  switch (mode) {
    case 'reduced':
      return 0;
    case 'moderate':
      return 0.4;
    case 'full':
    default:
      return 1;
  }
}
