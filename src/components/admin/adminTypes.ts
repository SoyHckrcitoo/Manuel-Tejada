import type {
  AiEditHistoryEntry,
  AiProviderInfo,
  CmsVersionRecord,
  MediaAssetRecord,
  MediaStorageUsage,
  SiteCmsState,
} from '../../shared/cmsTypes';
import type {
  AnnouncementItem,
  ApiErrorLog,
  ArtistProfile,
  ExternalLink,
  MonitorStatus,
  ReleaseDetectionEvent,
  ReleaseRecord,
  SiteContent,
  SyncLogEntry,
  VideoItem,
} from '../../shared/types';

export type AdminSectionId =
  | 'dashboard'
  | 'editor'
  | 'ai-editor'
  | 'media'
  | 'music'
  | 'videos'
  | 'pages'
  | 'navigation'
  | 'spotify-sync'
  | 'versions'
  | 'settings';

export interface AdminOverviewPayload {
  artist: ArtistProfile;
  monitor: MonitorStatus;
  database: {
    path: string;
    releaseCount: number;
    trackCount: number;
    videoCount: number;
    linkCount: number;
    errorLogCount: number;
    mediaCount: number;
    versionCount: number;
  };
  releases: ReleaseRecord[];
  detectionHistory: ReleaseDetectionEvent[];
  syncLogs: SyncLogEntry[];
  errorLogs: ApiErrorLog[];
  announcements: AnnouncementItem[];
  videos: VideoItem[];
  links: ExternalLink[];
  content: SiteContent;
  cms: {
    draft: SiteCmsState;
    published: SiteCmsState;
    updatedAt: string;
    publishedAt: string;
  };
  versions: CmsVersionRecord[];
  media: MediaAssetRecord[];
  mediaUsage: MediaStorageUsage;
  aiProviders: AiProviderInfo[];
  aiHistory: AiEditHistoryEntry[];
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
