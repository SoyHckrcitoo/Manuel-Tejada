import {
  OFFICIAL_SPOTIFY_ARTIST_ID,
  PREVIEW_DURATION_LIMIT_SEC,
  type ReleaseDetectionEvent,
  type ReleaseRecord,
  type ReleaseType,
} from './types';

export function verifyArtistIdentity(
  spotifyArtistId: string,
  expectedId: string = OFFICIAL_SPOTIFY_ARTIST_ID,
): boolean {
  return spotifyArtistId.trim() === expectedId;
}

export function normalizeReleaseType(
  spotifyAlbumType: string,
  totalTracks: number,
  albumGroup?: string,
): ReleaseType {
  const group = (albumGroup || '').toLowerCase();
  const type = (spotifyAlbumType || '').toLowerCase();
  if (group === 'appears_on') {
    return 'collaboration';
  }
  const normalized = group || type;
  if (normalized === 'album' && totalTracks >= 7) {
    return 'album';
  }
  if (
    normalized === 'ep' ||
    (normalized === 'single' && totalTracks >= 3 && totalTracks <= 6) ||
    (normalized === 'album' && totalTracks >= 3 && totalTracks <= 6)
  ) {
    return 'ep';
  }
  if (normalized === 'album') {
    return 'album';
  }
  return 'single';
}

export interface DetectionDiffResult {
  newReleases: ReleaseRecord[];
  mergedReleases: ReleaseRecord[];
  notifications: Array<Omit<ReleaseDetectionEvent, 'id'>>;
}

/**
 * Compares incoming Spotify releases against existing persisted IDs.
 * - Rejects releases belonging to any other artist ID.
 * - Prevents duplicate detections if release ID already exists.
 * - Records detection timestamp separately from official releaseDate.
 */
export function detectNewReleases(
  existingReleases: ReleaseRecord[],
  incomingReleases: ReleaseRecord[],
  detectedAtIso: string,
  source: string = 'Spotify Web API',
): DetectionDiffResult {
  const existingMap = new Map<string, ReleaseRecord>();
  for (const rel of existingReleases) {
    existingMap.set(rel.id, rel);
  }

  const newReleases: ReleaseRecord[] = [];
  const notifications: Array<Omit<ReleaseDetectionEvent, 'id'>> = [];

  for (const incoming of incomingReleases) {
    if (!verifyArtistIdentity(incoming.artistId)) {
      continue;
    }

    const existing = existingMap.get(incoming.id);
    if (!existing) {
      const created: ReleaseRecord = {
        ...incoming,
        detectedAt: detectedAtIso,
        isNew: true,
        verificationSource: source,
      };
      existingMap.set(created.id, created);
      newReleases.push(created);
      notifications.push({
        releaseId: created.id,
        releaseTitle: created.title,
        releaseType: created.releaseType,
        releaseDate: created.releaseDate,
        detectedAt: detectedAtIso,
        source,
        isNewAnnouncement: true,
      });
    } else {
      // Preserve original detectedAt, isNew flag, and local /assets/ overrides
      const preservedArtwork =
        existing.artworkUrl && existing.artworkUrl.startsWith('/assets/')
          ? existing.artworkUrl
          : incoming.artworkUrl || existing.artworkUrl;
      existingMap.set(existing.id, {
        ...incoming,
        artworkUrl: preservedArtwork,
        detectedAt: existing.detectedAt,
        isNew: existing.isNew,
        tracks: incoming.tracks.length > 0 ? incoming.tracks : existing.tracks,
      });
    }
  }

  const mergedReleases = Array.from(existingMap.values()).sort((a, b) =>
    b.releaseDate.localeCompare(a.releaseDate),
  );

  return { newReleases, mergedReleases, notifications };
}

export interface PreviewClampResult {
  currentTime: number;
  progress: number;
  shouldStop: boolean;
}

export function clampPreviewTime(
  elapsedSeconds: number,
  maxDurationSeconds: number = PREVIEW_DURATION_LIMIT_SEC,
): PreviewClampResult {
  const safeMax = Math.max(1, maxDurationSeconds);
  const clamped = Math.max(0, Math.min(elapsedSeconds, safeMax));
  const shouldStop = elapsedSeconds >= safeMax;
  return {
    currentTime: clamped,
    progress: clamped / safeMax,
    shouldStop,
  };
}

export interface ArchiveFilterOptions {
  type: 'all' | ReleaseType;
  year: string;
  query: string;
}

export function filterReleases(
  releases: ReleaseRecord[],
  options: ArchiveFilterOptions,
): ReleaseRecord[] {
  const q = options.query.trim().toLowerCase();
  const year = options.year.trim();

  return releases.filter((release) => {
    if (options.type !== 'all' && release.releaseType !== options.type) {
      return false;
    }
    if (year && year !== 'all' && !release.releaseDate.startsWith(year)) {
      return false;
    }
    if (q) {
      const titleMatch = release.title.toLowerCase().includes(q);
      const trackMatch = release.tracks.some((t) =>
        t.title.toLowerCase().includes(q),
      );
      if (!titleMatch && !trackMatch) {
        return false;
      }
    }
    return true;
  });
}

export function formatDurationMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

export function isSafeArtworkUrl(candidate: string): boolean {
  const trimmed = candidate.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('/uploads/')
  ) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export interface TimelineYearGroup {
  year: string;
  releases: ReleaseRecord[];
}

export function groupReleasesByYear(
  releases: ReleaseRecord[],
): TimelineYearGroup[] {
  const sorted = [...releases].sort((a, b) =>
    b.releaseDate.localeCompare(a.releaseDate),
  );
  const buckets = new Map<string, ReleaseRecord[]>();
  for (const rel of sorted) {
    const year = /^\d{4}/.test(rel.releaseDate)
      ? rel.releaseDate.slice(0, 4)
      : 'Archive';
    const list = buckets.get(year) ?? [];
    list.push(rel);
    buckets.set(year, list);
  }
  return Array.from(buckets.entries()).map(([year, items]) => ({
    year,
    releases: items,
  }));
}

export interface QueueTrackRef {
  trackId: string;
  releaseId: string;
}

export function enqueueUniqueTrack<T extends QueueTrackRef>(
  queue: T[],
  item: T,
): T[] {
  if (queue.some((q) => q.trackId === item.trackId)) {
    return queue;
  }
  return [...queue, item];
}

export function removeQueuedTrack<T extends QueueTrackRef>(
  queue: T[],
  trackId: string,
): T[] {
  return queue.filter((q) => q.trackId !== trackId);
}

export function stepQueueIndex(
  length: number,
  currentIndex: number,
  direction: 1 | -1,
): number {
  if (length <= 0) return -1;
  if (currentIndex < 0 || currentIndex >= length) {
    return direction === 1 ? 0 : length - 1;
  }
  return (currentIndex + direction + length) % length;
}

export interface HeroScrollState {
  progress: number;
  opacity: number;
  scale: number;
  blurPx: number;
  translateY: number;
}

/**
 * Computes smooth scroll-driven backdrop transitions for the full-bleed
 * latest-release hero image. Starts slightly zoomed in (1.14) and smoothly
 * zooms out toward 1.0 as the visitor scrolls while fading cleanly to 0
 * before the next section claims the viewport.
 */
export function computeHeroScrollState(
  scrollY: number,
  viewportHeight: number,
  reducedMotion: boolean = false,
): HeroScrollState {
  const safeVh = Math.max(360, viewportHeight || 900);
  const fadeDistance = Math.max(320, safeVh * 0.78);
  const rawProgress = Math.max(0, Math.min(1, scrollY / fadeDistance));
  // Smoothstep curve for organic ease-in-out fade
  const eased = rawProgress * rawProgress * (3 - 2 * rawProgress);
  const opacity = Number(Math.max(0, Math.min(1, 1 - eased)).toFixed(4));

  if (reducedMotion) {
    return {
      progress: rawProgress,
      opacity,
      scale: 1,
      blurPx: 0,
      translateY: 0,
    };
  }

  return {
    progress: rawProgress,
    opacity,
    scale: Number((1.14 - eased * 0.14).toFixed(4)),
    blurPx: Number((eased * 12).toFixed(2)),
    translateY: Number((-eased * 62).toFixed(2)),
  };
}

export type ParallaxTier = 'desktop' | 'tablet' | 'mobile' | 'reduced';

export interface ScrollCapability {
  smoothWheel: boolean;
  allowPinnedHorizontal: boolean;
  allowParallax: boolean;
  parallaxTier: ParallaxTier;
  parallaxMultiplier: number;
  allowPointerTilt: boolean;
}

/**
 * Evaluates device performance, pointer precision, and accessibility preferences
 * so multi-layer parallax amplitudes scale cleanly across desktop, tablet,
 * mobile, and reduced-motion modes.
 */
export function computeScrollCapability(params: {
  reducedMotion: boolean;
  viewportWidth: number;
  hardwareConcurrency?: number;
  coarsePointer?: boolean;
}): ScrollCapability {
  const {
    reducedMotion,
    viewportWidth,
    hardwareConcurrency = 4,
    coarsePointer = false,
  } = params;

  if (reducedMotion) {
    return {
      smoothWheel: false,
      allowPinnedHorizontal: false,
      allowParallax: false,
      parallaxTier: 'reduced',
      parallaxMultiplier: 0,
      allowPointerTilt: false,
    };
  }

  const hasAdequateHardware = hardwareConcurrency > 2;
  if (!hasAdequateHardware) {
    return {
      smoothWheel: true,
      allowPinnedHorizontal: false,
      allowParallax: false,
      parallaxTier: 'reduced',
      parallaxMultiplier: 0,
      allowPointerTilt: false,
    };
  }

  if (viewportWidth >= 1024) {
    return {
      smoothWheel: true,
      allowPinnedHorizontal: true,
      allowParallax: true,
      parallaxTier: 'desktop',
      parallaxMultiplier: 1,
      allowPointerTilt: !coarsePointer,
    };
  }

  if (viewportWidth >= 768) {
    return {
      smoothWheel: true,
      allowPinnedHorizontal: false,
      allowParallax: true,
      parallaxTier: 'tablet',
      parallaxMultiplier: 0.5,
      allowPointerTilt: false,
    };
  }

  return {
    smoothWheel: true,
    allowPinnedHorizontal: false,
    allowParallax: true,
    parallaxTier: 'mobile',
    parallaxMultiplier: 0.28,
    allowPointerTilt: false,
  };
}

export interface PointerParallaxState {
  rotateX: number;
  rotateY: number;
  shiftX: number;
  shiftY: number;
}

/**
 * Computes clamped 3D pointer tilt and planar offset from normalized pointer
 * coordinates in [-1, 1], returning neutral zeroed values when disabled.
 */
export function computePointerParallax(
  nx: number,
  ny: number,
  enabled: boolean,
  maxTiltDeg: number = 3.2,
  maxShiftPx: number = 14,
): PointerParallaxState {
  if (!enabled) {
    return { rotateX: 0, rotateY: 0, shiftX: 0, shiftY: 0 };
  }
  const cx = Math.max(-1, Math.min(1, nx));
  const cy = Math.max(-1, Math.min(1, ny));
  return {
    rotateX: Number((-cy * maxTiltDeg).toFixed(3)),
    rotateY: Number((cx * maxTiltDeg).toFixed(3)),
    shiftX: Number((-cx * maxShiftPx).toFixed(2)),
    shiftY: Number((-cy * maxShiftPx).toFixed(2)),
  };
}

/**
 * Returns normalized 0..1 progress as an element traverses the viewport
 * from bottom-entry (0) to top-exit (1).
 */
export function computeNormalizedElementProgress(
  rectTop: number,
  rectHeight: number,
  viewportHeight: number,
): number {
  const totalTravel = Math.max(1, viewportHeight + rectHeight);
  const covered = viewportHeight - rectTop;
  return Math.max(0, Math.min(1, covered / totalTravel));
}

/**
 * Frame-rate-independent exponential smoothing step used by global pointer
 * parallax, interactive 3D cards, and cursor spotlights.
 */
export function dampValue(
  current: number,
  target: number,
  lambda: number,
  dtSeconds: number,
): number {
  const clampedDt = Math.max(0, Math.min(0.1, dtSeconds));
  const t = 1 - Math.exp(-Math.max(0.01, lambda) * clampedDt);
  return current + (target - current) * t;
}

export interface DepthOffset {
  x: number;
  y: number;
}

/**
 * Computes global cursor-driven planar displacement based on layer depth.
 * Negative depth shifts opposite the cursor (background planes), positive
 * shifts gently forward (foreground accents).
 */
export function computeDepthOffset(
  nx: number,
  ny: number,
  depth: number,
  maxShiftPx: number = 18,
  enabled: boolean = true,
): DepthOffset {
  if (!enabled || depth === 0) {
    return { x: 0, y: 0 };
  }
  const cx = Math.max(-1, Math.min(1, nx));
  const cy = Math.max(-1, Math.min(1, ny));
  return {
    x: Number((cx * depth * maxShiftPx).toFixed(2)),
    y: Number((cy * depth * maxShiftPx).toFixed(2)),
  };
}

export interface InteractiveCardState {
  rotateX: number;
  rotateY: number;
  scale: number;
  imgShiftX: number;
  imgShiftY: number;
  spotX: number;
  spotY: number;
}

/**
 * Computes target 3D tilt, container scale, inner masked image parallax
 * offset, and spotlight % position from local card pointer coordinates [0..1].
 */
export function computeInteractiveCardState(params: {
  px: number;
  py: number;
  hovered: boolean;
  enabled: boolean;
  maxTiltDeg?: number;
  maxImageShiftPx?: number;
  hoverScale?: number;
}): InteractiveCardState {
  const {
    px,
    py,
    hovered,
    enabled,
    maxTiltDeg = 7,
    maxImageShiftPx = 10,
    hoverScale = 1.025,
  } = params;

  if (!enabled || !hovered) {
    return {
      rotateX: 0,
      rotateY: 0,
      scale: 1,
      imgShiftX: 0,
      imgShiftY: 0,
      spotX: 50,
      spotY: 50,
    };
  }

  const cx = Math.max(0, Math.min(1, px));
  const cy = Math.max(0, Math.min(1, py));
  const nx = (cx - 0.5) * 2;
  const ny = (cy - 0.5) * 2;

  return {
    rotateX: Number((-ny * maxTiltDeg).toFixed(3)),
    rotateY: Number((nx * maxTiltDeg).toFixed(3)),
    scale: hoverScale,
    imgShiftX: Number((-nx * maxImageShiftPx).toFixed(2)),
    imgShiftY: Number((-ny * maxImageShiftPx).toFixed(2)),
    spotX: Number((cx * 100).toFixed(1)),
    spotY: Number((cy * 100).toFixed(1)),
  };
}

const KNOWN_INTERNAL_ID_RE =
  /\b(?:5kB81OjCIhSYqysDk2iGxL|7FD9DOcyBZZBo3G4JjqNZQ|4QLAKAdM2GNHwDaT3fyhrb|2bmbGobAgajOxkatBPUL5x|13jNjfC87eb67j3bfjcgmG|1JQsG2gjR0lqNAHUzRZ6hY|1Csy56NejMSeqk5T0p3fNs|0QtOwCtMWe5HuwXQiYGjGM|6xi3WdmzUQf7VRIAjhvAqP)\b/g;

export function sanitizePublicCopy(text: string): string {
  if (!text) return '';
  let cleaned = text
    .replace(/spotify:artist:[A-Za-z0-9]+/gi, 'Spotify')
    .replace(/\(\s*(?:Spotify\s+)?(?:Artist|Album|Track|Release)?\s*ID[:\s]*[A-Za-z0-9]+\s*\)/gi, '')
    .replace(/\(\s*4QLAKAdM2GNHwDaT3fyhrb\s*\)/g, '')
    .replace(
      /(?:under|anchored\s+(?:strictly\s+|directly\s+)?to|against|matching|with)\s+Spotify\s+(?:Artist|Release|Track)\s+ID\s+[A-Za-z0-9]+/gi,
      'on Spotify',
    )
    .replace(
      /(?:Spotify\s+)?(?:Artist|Release|Track)\s+ID\s*[:#]?\s*[A-Za-z0-9]{10,}/gi,
      'official Spotify catalog',
    )
    .replace(KNOWN_INTERNAL_ID_RE, '')
    .replace(/\bIdentity Verification Protocol\s*:?\s*/gi, '')
    .replace(/\bSystem Verification Protocol\b/gi, 'Artist Studio')
    .replace(/\bVerified Spotify Catalog Baseline\b/gi, 'Official Discography')
    .replace(/\bAutomated Cross-Reference\b/gi, 'Official Archive')
    .replace(/\bLive Spotify Monitor\b/gi, 'Official Discography')
    .replace(/\s*\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .trim();

  if (cleaned.startsWith('Official digital archive, spatial sound installation, and Official Discography')) {
    cleaned =
      'Official electronic music archive, audio previews, and spatial sound installation by Manuel Tejada.';
  }

  return cleaned;
}

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatPublicReleaseDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthLabel = MONTH_SHORT[monthIdx];
  if (!monthLabel || Number.isNaN(day)) return isoDate;
  return `${monthLabel} ${day}, ${year}`;
}

export function formatReleaseTypeLabel(releaseType: ReleaseType): string {
  if (releaseType === 'ep') return 'EP';
  if (releaseType === 'album') return 'Album';
  if (releaseType === 'collaboration') return 'Collaboration';
  return 'Single';
}




