import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampPreviewTime,
  computeDepthOffset,
  computeHeroScrollState,
  computeInteractiveCardState,
  computeNormalizedElementProgress,
  computePointerParallax,
  computeScrollCapability,
  dampValue,
  detectNewReleases,
  enqueueUniqueTrack,
  filterReleases,
  formatDurationMs,
  groupReleasesByYear,
  isSafeArtworkUrl,
  normalizeReleaseType,
  removeQueuedTrack,
  stepQueueIndex,
  verifyArtistIdentity,
} from './releaseLogic';
import { OFFICIAL_SPOTIFY_ARTIST_ID, type ReleaseRecord } from './types';

function makeRelease(overrides: Partial<ReleaseRecord> = {}): ReleaseRecord {
  return {
    id: 'rel-1',
    artistId: OFFICIAL_SPOTIFY_ARTIST_ID,
    title: 'In Time (Original Mix)',
    releaseType: 'single',
    releaseDate: '2026-11-26',
    detectedAt: '2026-12-01T00:00:00.000Z',
    artworkUrl: null,
    spotifyUrl: 'https://open.spotify.com/album/2bmbGobAgajOxkatBPUL5x',
    totalTracks: 1,
    isNew: false,
    verificationSource: 'Spotify Official Profile',
    tracks: [
      {
        id: 'trk-1',
        releaseId: 'rel-1',
        trackNumber: 1,
        title: 'In Time - Original Mix',
        durationMs: 189920,
        previewUrl: 'https://p.scdn.co/mp3-preview/sample',
        spotifyUrl: 'https://open.spotify.com/track/6xi3WdmzUQf7VRIAjhvAqP',
        isPlayable: true,
      },
    ],
    ...overrides,
  };
}

test('verifyArtistIdentity accepts only exact Spotify artist ID', () => {
  assert.equal(verifyArtistIdentity(OFFICIAL_SPOTIFY_ARTIST_ID), true);
  assert.equal(verifyArtistIdentity(` ${OFFICIAL_SPOTIFY_ARTIST_ID} `), true);
  assert.equal(verifyArtistIdentity('dominican-composer-other-id'), false);
  assert.equal(verifyArtistIdentity(''), false);
});

test('normalizeReleaseType differentiates singles, EPs, albums, and collaborations', () => {
  assert.equal(normalizeReleaseType('single', 1), 'single');
  assert.equal(normalizeReleaseType('single', 4), 'ep');
  assert.equal(normalizeReleaseType('album', 5), 'ep');
  assert.equal(normalizeReleaseType('album', 10), 'album');
  assert.equal(normalizeReleaseType('single', 1, 'appears_on'), 'collaboration');
});

test('detectNewReleases identifies new releases without duplicating existing IDs or mixing artists', () => {
  const existing = [
    makeRelease({
      id: 'rel-1',
      releaseDate: '2026-11-26',
      artworkUrl: '/assets/aistudio/custom.jpg',
    }),
  ];
  const incoming = [
    makeRelease({
      id: 'rel-1',
      releaseDate: '2026-11-26',
      artworkUrl: 'https://i.scdn.co/image/lowres',
    }),
    makeRelease({
      id: 'rel-2',
      title: 'Midnight Horizon',
      releaseDate: '2026-12-01',
    }),
    makeRelease({
      id: 'rel-other-artist',
      artistId: 'wrong-artist-id',
      title: 'Unrelated Merengue Track',
      releaseDate: '2026-12-01',
    }),
  ];

  const result = detectNewReleases(
    existing,
    incoming,
    '2026-12-01T14:00:00.000Z',
    'Spotify Web API',
  );

  assert.equal(result.newReleases.length, 1);
  assert.equal(result.newReleases[0].id, 'rel-2');
  assert.equal(result.newReleases[0].detectedAt, '2026-12-01T14:00:00.000Z');
  assert.equal(result.newReleases[0].isNew, true);
  assert.equal(result.notifications.length, 1);
  assert.equal(result.mergedReleases.length, 2);
  const existingMerged = result.mergedReleases.find((r) => r.id === 'rel-1');
  assert.equal(existingMerged?.artworkUrl, '/assets/aistudio/custom.jpg');
  assert.equal(
    result.mergedReleases.some((r) => r.id === 'rel-other-artist'),
    false,
  );
});

test('clampPreviewTime enforces strict 15-second playback ceiling', () => {
  assert.deepEqual(clampPreviewTime(-2), {
    currentTime: 0,
    progress: 0,
    shouldStop: false,
  });
  assert.deepEqual(clampPreviewTime(7.5), {
    currentTime: 7.5,
    progress: 0.5,
    shouldStop: false,
  });
  assert.deepEqual(clampPreviewTime(15), {
    currentTime: 15,
    progress: 1,
    shouldStop: true,
  });
  assert.deepEqual(clampPreviewTime(22.4), {
    currentTime: 15,
    progress: 1,
    shouldStop: true,
  });
});

test('filterReleases filters by type, year, and search query across titles and tracklists', () => {
  const releases = [
    makeRelease({
      id: '1',
      title: 'In Time (Original Mix)',
      releaseType: 'single',
      releaseDate: '2026-11-26',
    }),
    makeRelease({
      id: '2',
      title: 'Subharmonic Studies',
      releaseType: 'ep',
      releaseDate: '2025-08-12',
      tracks: [
        {
          id: 't2',
          releaseId: '2',
          trackNumber: 1,
          title: 'Resonator B',
          durationMs: 240000,
          previewUrl: null,
          spotifyUrl: 'https://open.spotify.com/track/t2',
          isPlayable: true,
        },
      ],
    }),
  ];

  assert.equal(filterReleases(releases, { type: 'all', year: 'all', query: '' }).length, 2);
  assert.equal(filterReleases(releases, { type: 'ep', year: 'all', query: '' }).length, 1);
  assert.equal(filterReleases(releases, { type: 'all', year: '2026', query: '' }).length, 1);
  assert.equal(filterReleases(releases, { type: 'all', year: 'all', query: 'resonator' }).length, 1);
  assert.equal(filterReleases(releases, { type: 'single', year: '2025', query: '' }).length, 0);
});

test('formatDurationMs formats milliseconds as M:SS', () => {
  assert.equal(formatDurationMs(189920), '3:09');
  assert.equal(formatDurationMs(0), '0:00');
});

test('isSafeArtworkUrl allows https, http, and safe local asset paths while blocking dangerous schemes', () => {
  assert.equal(isSafeArtworkUrl('/assets/aistudio/cover.jpg'), true);
  assert.equal(isSafeArtworkUrl('https://image-cdn-fa.spotifycdn.com/image/abc'), true);
  assert.equal(isSafeArtworkUrl('javascript:alert(1)'), false);
  assert.equal(isSafeArtworkUrl('data:text/html,<script>'), false);
  assert.equal(isSafeArtworkUrl('/assets/../etc/passwd'), false);
});

test('groupReleasesByYear groups and sorts releases chronologically descending', () => {
  const groups = groupReleasesByYear([
    makeRelease({ id: 'a', releaseDate: '2025-05-01' }),
    makeRelease({ id: 'b', releaseDate: '2026-11-26' }),
    makeRelease({ id: 'c', releaseDate: '2026-04-02' }),
  ]);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].year, '2026');
  assert.deepEqual(
    groups[0].releases.map((r) => r.id),
    ['b', 'c'],
  );
  assert.equal(groups[1].year, '2025');
});

test('queue helpers avoid duplicate tracks and step circularly', () => {
  let q = enqueueUniqueTrack([], { trackId: 't1', releaseId: 'r1' });
  q = enqueueUniqueTrack(q, { trackId: 't1', releaseId: 'r1' });
  q = enqueueUniqueTrack(q, { trackId: 't2', releaseId: 'r2' });
  assert.equal(q.length, 2);
  assert.equal(stepQueueIndex(q.length, 0, 1), 1);
  assert.equal(stepQueueIndex(q.length, 0, -1), 1);
  q = removeQueuedTrack(q, 't1');
  assert.equal(q.length, 1);
  assert.equal(q[0].trackId, 't2');
});

test('computeHeroScrollState zooms out smoothly while dissolving opacity from 1 to 0 across hero scroll distance', () => {
  const atTop = computeHeroScrollState(0, 900, false);
  assert.equal(atTop.opacity, 1);
  assert.equal(atTop.blurPx, 0);
  assert.equal(atTop.translateY, 0);
  assert.equal(atTop.scale, 1.14);

  const mid = computeHeroScrollState(351, 900, false);
  assert.ok(mid.opacity > 0.35 && mid.opacity < 0.65);
  assert.ok(mid.blurPx > 0 && mid.blurPx < 12);
  assert.ok(mid.translateY < 0);
  assert.ok(mid.scale < atTop.scale && mid.scale > 1);

  const pastHero = computeHeroScrollState(800, 900, false);
  assert.equal(pastHero.opacity, 0);
  assert.equal(pastHero.blurPx, 12);
  assert.equal(pastHero.scale, 1);

  const reduced = computeHeroScrollState(351, 900, true);
  assert.equal(reduced.blurPx, 0);
  assert.equal(reduced.translateY, 0);
  assert.equal(reduced.scale, 1);
});

test('computeScrollCapability adapts parallax tiers across desktop, tablet, mobile, and reduced motion', () => {
  assert.deepEqual(
    computeScrollCapability({ reducedMotion: true, viewportWidth: 1440, hardwareConcurrency: 8 }),
    {
      smoothWheel: false,
      allowPinnedHorizontal: false,
      allowParallax: false,
      parallaxTier: 'reduced',
      parallaxMultiplier: 0,
      allowPointerTilt: false,
    },
  );
  assert.deepEqual(
    computeScrollCapability({ reducedMotion: false, viewportWidth: 390, hardwareConcurrency: 8, coarsePointer: true }),
    {
      smoothWheel: true,
      allowPinnedHorizontal: false,
      allowParallax: true,
      parallaxTier: 'mobile',
      parallaxMultiplier: 0.28,
      allowPointerTilt: false,
    },
  );
  assert.deepEqual(
    computeScrollCapability({ reducedMotion: false, viewportWidth: 820, hardwareConcurrency: 8, coarsePointer: true }),
    {
      smoothWheel: true,
      allowPinnedHorizontal: false,
      allowParallax: true,
      parallaxTier: 'tablet',
      parallaxMultiplier: 0.5,
      allowPointerTilt: false,
    },
  );
  assert.deepEqual(
    computeScrollCapability({ reducedMotion: false, viewportWidth: 1440, hardwareConcurrency: 2 }),
    {
      smoothWheel: true,
      allowPinnedHorizontal: false,
      allowParallax: false,
      parallaxTier: 'reduced',
      parallaxMultiplier: 0,
      allowPointerTilt: false,
    },
  );
  assert.deepEqual(
    computeScrollCapability({ reducedMotion: false, viewportWidth: 1440, hardwareConcurrency: 8, coarsePointer: false }),
    {
      smoothWheel: true,
      allowPinnedHorizontal: true,
      allowParallax: true,
      parallaxTier: 'desktop',
      parallaxMultiplier: 1,
      allowPointerTilt: true,
    },
  );
});

test('computePointerParallax clamps coordinates and returns zeroed state when disabled', () => {
  assert.deepEqual(computePointerParallax(0.8, -0.5, false), {
    rotateX: 0,
    rotateY: 0,
    shiftX: 0,
    shiftY: 0,
  });
  const active = computePointerParallax(2.5, -1.5, true, 4, 10);
  assert.equal(active.rotateX, 4);
  assert.equal(active.rotateY, 4);
  assert.equal(active.shiftX, -10);
  assert.equal(active.shiftY, 10);
});

test('computeNormalizedElementProgress clamps progress cleanly across viewport traversal', () => {
  assert.equal(computeNormalizedElementProgress(1000, 400, 900), 0);
  assert.ok(Math.abs(computeNormalizedElementProgress(250, 400, 900) - 0.5) < 0.01);
  assert.equal(computeNormalizedElementProgress(-500, 400, 900), 1);
});

test('dampValue converges smoothly toward target without overshoot', () => {
  const step1 = dampValue(0, 10, 8, 0.016);
  const step2 = dampValue(step1, 10, 8, 0.016);
  assert.ok(step1 > 0 && step1 < 10);
  assert.ok(step2 > step1 && step2 < 10);
  assert.equal(dampValue(5, 5, 8, 0.016), 5);
});

test('computeDepthOffset moves background layers opposite cursor and foreground forward', () => {
  assert.deepEqual(computeDepthOffset(0.5, -0.5, -1, 20, true), {
    x: -10,
    y: 10,
  });
  assert.deepEqual(computeDepthOffset(0.5, -0.5, 0.4, 20, true), {
    x: 4,
    y: -4,
  });
  assert.deepEqual(computeDepthOffset(0.5, -0.5, -1, 20, false), {
    x: 0,
    y: 0,
  });
});

test('computeInteractiveCardState computes 3D tilt, inner image offset, and spotlight with clean reset on mouse leave', () => {
  const hovered = computeInteractiveCardState({
    px: 1,
    py: 0,
    hovered: true,
    enabled: true,
    maxTiltDeg: 8,
    maxImageShiftPx: 12,
    hoverScale: 1.03,
  });
  assert.equal(hovered.rotateX, 8);
  assert.equal(hovered.rotateY, 8);
  assert.equal(hovered.scale, 1.03);
  assert.equal(hovered.imgShiftX, -12);
  assert.equal(hovered.imgShiftY, 12);
  assert.equal(hovered.spotX, 100);
  assert.equal(hovered.spotY, 0);

  const reset = computeInteractiveCardState({
    px: 1,
    py: 0,
    hovered: false,
    enabled: true,
  });
  assert.deepEqual(reset, {
    rotateX: 0,
    rotateY: 0,
    scale: 1,
    imgShiftX: 0,
    imgShiftY: 0,
    spotX: 50,
    spotY: 50,
  });

  const disabled = computeInteractiveCardState({
    px: 0.9,
    py: 0.2,
    hovered: true,
    enabled: false,
  });
  assert.equal(disabled.scale, 1);
  assert.equal(disabled.rotateX, 0);
});

import {
  formatPublicReleaseDate,
  formatReleaseTypeLabel,
  sanitizePublicCopy,
} from './releaseLogic';

test('sanitizePublicCopy removes internal Spotify IDs and technical protocol strings cleanly', () => {
  const dirty =
    'Identity Verification Protocol: Every release is strictly verified against Spotify Artist ID 5kB81OjCIhSYqysDk2iGxL.';
  const cleaned = sanitizePublicCopy(dirty);
  assert.equal(cleaned.includes('5kB81OjCIhSYqysDk2iGxL'), false);
  assert.equal(cleaned.includes('Spotify Artist ID'), false);
  assert.equal(cleaned.includes('Identity Verification Protocol'), false);
  assert.ok(cleaned.length > 15);

  const dirtyVideo =
    'Official visual cross-referenced with Spotify track No Words - Original Mix (4QLAKAdM2GNHwDaT3fyhrb) on @manueltejadadj.';
  const cleanedVideo = sanitizePublicCopy(dirtyVideo);
  assert.equal(cleanedVideo.includes('4QLAKAdM2GNHwDaT3fyhrb'), false);
  assert.ok(cleanedVideo.includes('@manueltejadadj'));
});

test('formatPublicReleaseDate and formatReleaseTypeLabel produce crisp editorial labels', () => {
  assert.equal(formatPublicReleaseDate('2026-11-26'), 'Nov 26, 2026');
  assert.equal(formatPublicReleaseDate('2026-04-02'), 'Apr 2, 2026');
  assert.equal(formatPublicReleaseDate('2025'), '2025');
  assert.equal(formatReleaseTypeLabel('ep'), 'EP');
  assert.equal(formatReleaseTypeLabel('single'), 'Single');
  assert.equal(formatReleaseTypeLabel('album'), 'Album');
  assert.equal(formatReleaseTypeLabel('collaboration'), 'Collaboration');
});




