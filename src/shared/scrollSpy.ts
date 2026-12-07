import type { CmsNavItem } from './cmsTypes';

export interface SectionLayoutRect {
  id: string;
  top: number;
  bottom: number;
}

const SECTION_HASH_ALIASES: Record<string, string> = {
  hero: 'intro',
  top: 'intro',
  releases: 'latest',
  release: 'latest',
  discography: 'music',
  videos: 'audiovisual',
  video: 'audiovisual',
  visuals: 'audiovisual',
  studio: 'lab',
  '3d': 'space-3d',
  space: 'space-3d',
  gallery: 'visual-archive',
  plates: 'visual-archive',
  dispatches: 'news',
  bio: 'artist',
  about: 'artist',
};

const CANONICAL_SECTION_IDS = new Set([
  'intro',
  'latest',
  'music',
  'timeline',
  'previews',
  'audiovisual',
  'lab',
  'space-3d',
  'visual-archive',
  'news',
  'artist',
  'archive',
  'contact',
]);

/**
 * Resolves a raw hash or section identifier to a canonical section ID on the homepage.
 * Returns null for empty values, admin route (#admin), or custom CMS pages (#page/*).
 */
export function normalizeSectionHash(rawHash: string): string | null {
  const clean = (rawHash || '').trim().replace(/^#/, '');
  if (!clean || clean === 'admin' || clean.startsWith('page/')) {
    return null;
  }
  const lower = clean.toLowerCase();
  if (SECTION_HASH_ALIASES[lower]) return SECTION_HASH_ALIASES[lower];
  if (CANONICAL_SECTION_IDS.has(lower)) return lower;
  return clean;
}

/**
 * Computes which homepage section is currently active given document-relative section bounds,
 * current scroll position, viewport height, and sticky header height.
 *
 * Uses hysteresis around the activation line (sticky header + editorial offset) and a
 * bottom-of-document check so trailing short sections (like #contact) activate reliably
 * without rapid flickering between adjacent sections.
 */
export function computeActiveSectionId(params: {
  sections: SectionLayoutRect[];
  scrollY: number;
  viewportHeight: number;
  docHeight: number;
  headerHeight: number;
  previousActiveId?: string | null;
  hysteresisPx?: number;
}): string | null {
  const {
    sections,
    scrollY,
    viewportHeight,
    docHeight,
    headerHeight,
    previousActiveId = null,
    hysteresisPx = 28,
  } = params;

  if (sections.length === 0) return null;

  const sorted = [...sections].sort((a, b) => a.top - b.top);

  // If the user has reached the very bottom of the document, activate the final visible section
  if (docHeight > viewportHeight && scrollY + viewportHeight >= docHeight - 24) {
    return sorted[sorted.length - 1].id;
  }

  // Activation line rests comfortably below the sticky header inside the upper third of the viewport
  const lead = Math.min(180, Math.max(88, Math.round(viewportHeight * 0.24)));
  const activationY = scrollY + headerHeight + lead;

  let candidate = sorted[0].id;
  for (const sec of sorted) {
    // Apply slight deadband hysteresis for the currently active section so sub-pixel wobble
    // along a border never causes hash flapping.
    const threshold =
      sec.id === previousActiveId ? sec.top - hysteresisPx : sec.top + hysteresisPx * 0.25;
    if (activationY >= threshold) {
      candidate = sec.id;
    }
  }

  return candidate;
}

/**
 * Resolves which top-level navigation item ID should be visually highlighted for the
 * currently visible homepage section ID, respecting dynamic CMS navigation items.
 */
export function resolveActiveNavTarget(params: {
  activeSectionId: string | null;
  navItems: CmsNavItem[];
  orderedSectionIds: string[];
}): string | null {
  const { activeSectionId, navItems, orderedSectionIds } = params;
  if (!activeSectionId || activeSectionId === 'intro') {
    return null;
  }

  const sectionNavTargets = navItems
    .filter((item) => item.visible && item.targetType === 'section')
    .map((item) => normalizeSectionHash(item.target) ?? item.target);

  if (sectionNavTargets.includes(activeSectionId)) {
    return activeSectionId;
  }

  const activeIdx = orderedSectionIds.indexOf(activeSectionId);
  if (activeIdx === -1) {
    return null;
  }

  // Highlight the closest preceding navigation section target so sub-sections
  // remain anchored to their parent editorial chapter (e.g., #music -> Releases, #previews -> Timeline).
  let bestTarget: string | null = null;
  let bestIdx = -1;
  for (const target of sectionNavTargets) {
    const idx = orderedSectionIds.indexOf(target);
    if (idx !== -1 && idx <= activeIdx && idx > bestIdx) {
      bestIdx = idx;
      bestTarget = target;
    }
  }

  return bestTarget;
}
