import type { SiteCmsState } from './cmsTypes';

export const OFFICIAL_SPOTIFY_ARTIST_ID = '5kB81OjCIhSYqysDk2iGxL';
export const OFFICIAL_SPOTIFY_ARTIST_URL =
  'https://open.spotify.com/artist/5kB81OjCIhSYqysDk2iGxL';
export const PREVIEW_DURATION_LIMIT_SEC = 15;

export type ReleaseType = 'album' | 'single' | 'ep' | 'collaboration';

export interface TrackRecord {
  id: string;
  releaseId: string;
  trackNumber: number;
  title: string;
  durationMs: number;
  previewUrl: string | null;
  spotifyUrl: string;
  isPlayable: boolean;
  origin?: 'spotify' | 'manual';
}

export interface ReleaseExternalLink {
  label: string;
  url: string;
}

export interface ReleaseRecord {
  id: string;
  artistId: string;
  title: string;
  releaseType: ReleaseType;
  releaseDate: string;
  detectedAt: string;
  artworkUrl: string | null;
  spotifyUrl: string;
  totalTracks: number;
  isNew: boolean;
  verificationSource: string;
  origin?: 'spotify' | 'manual';
  isFeatured?: boolean;
  isPublished?: boolean;
  description?: string;
  externalLinks?: ReleaseExternalLink[];
  tracks: TrackRecord[];
}

export interface ArtistProfile {
  id: string;
  name: string;
  spotifyUrl: string;
  imageUrl: string | null;
  followers: number | null;
  genres: string[];
  bio: string;
  verifiedSource: string;
  updatedAt: string;
}

export interface ReleaseDetectionEvent {
  id: number;
  releaseId: string;
  releaseTitle: string;
  releaseType: ReleaseType;
  releaseDate: string;
  detectedAt: string;
  source: string;
  isNewAnnouncement: boolean;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  category: 'release' | 'studio' | 'visual' | 'dispatch';
  publishedAt: string;
  releaseId: string | null;
  verifiedBy: string;
}

export interface SyncLogEntry {
  id: number;
  syncedAt: string;
  trigger: 'scheduled' | 'manual';
  status: MonitorStatusCode;
  releasesChecked: number;
  newReleasesFound: number;
  message: string;
}

export interface VideoItem {
  id: string;
  title: string;
  description: string;
  sourceType: 'youtube' | 'vimeo' | 'uploaded';
  externalId: string;
  embedUrl: string;
  thumbnailUrl: string;
  publishedAt: string;
  verificationNote: string;
  verifiedBy: string;
  sortOrder: number;
  category?: string;
  isFeatured?: boolean;
  isPublished?: boolean;
  showOnHome?: boolean;
}

export interface ExternalLink {
  id: string;
  label: string;
  platform: string;
  url: string;
  verificationNote: string;
  isVerified: boolean;
  sortOrder: number;
}

export interface ApiErrorLog {
  id: number;
  occurredAt: string;
  endpoint: string;
  statusCode: number | null;
  errorCode: string;
  message: string;
}

export type MonitorStatusCode = 'unconfigured' | 'ok' | 'error' | 'rate_limited';

export interface MonitorStatus {
  artistId: string;
  spotifyConfigured: boolean;
  intervalHours: number;
  lastSyncAt: string | null;
  lastSuccessAt: string | null;
  lastStatus: MonitorStatusCode;
  lastMessage: string;
  nextSyncAt: string | null;
}

export interface SiteContent {
  heroTagline: string;
  heroSubheadline: string;
  artistStatement: string;
  identityNotice: string;
  contactEmail: string;
  bookingNote: string;
}

export interface PublicCatalogResponse {
  artist: ArtistProfile;
  latestRelease: ReleaseRecord | null;
  releases: ReleaseRecord[];
  recentDetections: ReleaseDetectionEvent[];
  announcements: AnnouncementItem[];
  videos: VideoItem[];
  links: ExternalLink[];
  monitor: MonitorStatus;
  content: SiteContent;
  cms?: SiteCmsState;
}

