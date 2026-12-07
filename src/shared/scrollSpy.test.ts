import assert from 'node:assert/strict';
import test from 'node:test';
import type { CmsNavItem } from './cmsTypes';
import {
  computeActiveSectionId,
  normalizeSectionHash,
  resolveActiveNavTarget,
  type SectionLayoutRect,
} from './scrollSpy';

const SAMPLE_SECTIONS: SectionLayoutRect[] = [
  { id: 'intro', top: 0, bottom: 900 },
  { id: 'latest', top: 900, bottom: 1850 },
  { id: 'music', top: 1850, bottom: 2950 },
  { id: 'timeline', top: 2950, bottom: 4000 },
  { id: 'previews', top: 4000, bottom: 4850 },
  { id: 'audiovisual', top: 4850, bottom: 5800 },
  { id: 'lab', top: 5800, bottom: 6600 },
  { id: 'archive', top: 6600, bottom: 7800 },
  { id: 'contact', top: 7800, bottom: 8200 },
];

const SAMPLE_NAV: CmsNavItem[] = [
  { id: 'n1', label: 'Releases', targetType: 'section', target: 'latest', visible: true },
  { id: 'n2', label: 'Timeline', targetType: 'section', target: 'timeline', visible: true },
  { id: 'n3', label: 'Lab', targetType: 'section', target: 'lab', visible: true },
  { id: 'n4', label: 'Archive', targetType: 'section', target: 'archive', visible: true },
];

test('normalizeSectionHash maps aliases and ignores admin/page routes', () => {
  assert.equal(normalizeSectionHash('#releases'), 'latest');
  assert.equal(normalizeSectionHash('#videos'), 'audiovisual');
  assert.equal(normalizeSectionHash('Latest'), 'latest');
  assert.equal(normalizeSectionHash('#bio'), 'artist');
  assert.equal(normalizeSectionHash('#timeline'), 'timeline');
  assert.equal(normalizeSectionHash('#admin'), null);
  assert.equal(normalizeSectionHash('#page/press-kit'), null);
  assert.equal(normalizeSectionHash(''), null);
});

test('computeActiveSectionId follows downward and upward scroll accurately', () => {
  const downToLatest = computeActiveSectionId({
    sections: SAMPLE_SECTIONS,
    scrollY: 720,
    viewportHeight: 900,
    docHeight: 8200,
    headerHeight: 64,
    previousActiveId: 'intro',
  });
  assert.equal(downToLatest, 'latest');

  const downToAudiovisual = computeActiveSectionId({
    sections: SAMPLE_SECTIONS,
    scrollY: 4700,
    viewportHeight: 900,
    docHeight: 8200,
    headerHeight: 64,
    previousActiveId: 'previews',
  });
  assert.equal(downToAudiovisual, 'audiovisual');

  const upToTimeline = computeActiveSectionId({
    sections: SAMPLE_SECTIONS,
    scrollY: 2800,
    viewportHeight: 900,
    docHeight: 8200,
    headerHeight: 64,
    previousActiveId: 'audiovisual',
  });
  assert.equal(upToTimeline, 'timeline');

  const backToHero = computeActiveSectionId({
    sections: SAMPLE_SECTIONS,
    scrollY: 0,
    viewportHeight: 900,
    docHeight: 8200,
    headerHeight: 64,
    previousActiveId: 'latest',
  });
  assert.equal(backToHero, 'intro');
});

test('computeActiveSectionId prevents boundary flicker via hysteresis and activates short trailing contact section at bottom', () => {
  // Borderline position near latest->music (top 1850, activationY = scrollY + 64 + 180 = scrollY + 244)
  // At scrollY = 1606, activationY = 1850. Previous is 'music' -> hysteresis keeps 'music' active.
  const stayOnMusic = computeActiveSectionId({
    sections: SAMPLE_SECTIONS,
    scrollY: 1600,
    viewportHeight: 900,
    docHeight: 8200,
    headerHeight: 64,
    previousActiveId: 'music',
    hysteresisPx: 28,
  });
  assert.equal(stayOnMusic, 'music');

  // At bottom of document even though contact top (7800) > scrollY + 244 (7300 + 244 = 7544)
  const atBottom = computeActiveSectionId({
    sections: SAMPLE_SECTIONS,
    scrollY: 7285,
    viewportHeight: 900,
    docHeight: 8200,
    headerHeight: 64,
    previousActiveId: 'archive',
  });
  assert.equal(atBottom, 'contact');
});

test('resolveActiveNavTarget maps granular sections to nav chapters and returns null on hero', () => {
  const ordered = SAMPLE_SECTIONS.map((s) => s.id);
  assert.equal(
    resolveActiveNavTarget({
      activeSectionId: 'intro',
      navItems: SAMPLE_NAV,
      orderedSectionIds: ordered,
    }),
    null,
  );
  assert.equal(
    resolveActiveNavTarget({
      activeSectionId: 'music',
      navItems: SAMPLE_NAV,
      orderedSectionIds: ordered,
    }),
    'latest',
  );
  assert.equal(
    resolveActiveNavTarget({
      activeSectionId: 'audiovisual',
      navItems: SAMPLE_NAV,
      orderedSectionIds: ordered,
    }),
    'timeline',
  );
  assert.equal(
    resolveActiveNavTarget({
      activeSectionId: 'contact',
      navItems: SAMPLE_NAV,
      orderedSectionIds: ordered,
    }),
    'archive',
  );
});
