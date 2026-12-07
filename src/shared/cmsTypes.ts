export type CmsSectionKind =
  | 'hero'
  | 'latest-release'
  | 'music-grid'
  | 'timeline'
  | 'previews'
  | 'audiovisual'
  | 'visual-lab'
  | 'space-3d'
  | 'visual-archive'
  | 'news-identity'
  | 'archive'
  | 'contact'
  | 'custom-editorial'
  | 'custom-video-spotlight'
  | 'custom-gallery'
  | 'custom-cta';

export type CmsLayoutVariant =
  | 'editorial'
  | 'split'
  | 'centered'
  | 'minimal'
  | 'cinematic';

export type CmsEntranceAnimation = 'none' | 'fade-up' | 'blur' | 'scale';

export interface CmsViewportLayout {
  paddingY: 'compact' | 'standard' | 'spacious' | 'cinematic';
  align: 'left' | 'center';
  columns: 1 | 2 | 3;
  hidden: boolean;
}

export interface CmsSectionStyles {
  backgroundColor: string;
  accentColor: string;
  textColor: string;
  headingScale: 'sm' | 'md' | 'lg' | 'xl';
  cardStyle: 'sharp' | 'framed' | 'elevated';
}

export interface CmsSectionAnimation {
  entrance: CmsEntranceAnimation;
  parallaxIntensity: number;
  durationMs: number;
}

export interface CmsButtonConfig {
  label: string;
  href: string;
  visible: boolean;
}

export interface CmsSection {
  id: string;
  kind: CmsSectionKind;
  name: string;
  visible: boolean;
  layoutVariant: CmsLayoutVariant;
  kicker: string;
  heading: string;
  subheading: string;
  body: string;
  mediaUrl: string;
  secondaryMediaUrl?: string;
  galleryMediaUrls?: string[];
  featuredVideoId?: string;
  primaryButton?: CmsButtonConfig;
  secondaryButton?: CmsButtonConfig;
  styles: CmsSectionStyles;
  animation: CmsSectionAnimation;
  responsive: {
    desktop: CmsViewportLayout;
    tablet: CmsViewportLayout;
    mobile: CmsViewportLayout;
  };
}

export interface CmsNavItem {
  id: string;
  label: string;
  targetType: 'section' | 'page' | 'external';
  target: string;
  visible: boolean;
}

export interface CmsPage {
  id: string;
  slug: string;
  title: string;
  status: 'draft' | 'published' | 'hidden';
  seoDescription: string;
  isSystem?: boolean;
  sections: CmsSection[];
}

export interface CmsThemeTokens {
  canvasBg: string;
  surfaceBg: string;
  accentColor: string;
  textColor: string;
  mutedColor: string;
  displayFont: 'Syne' | 'Plus Jakarta Sans' | 'Playfair Display' | 'Oswald';
  bodyFont: 'Plus Jakarta Sans' | 'Manrope' | 'DM Sans';
  radiusPx: number;
  grainOpacity: number;
}

export interface CmsNavigationConfig {
  brandTitle: string;
  ctaLabel: string;
  ctaMode: 'play-latest' | 'section' | 'page' | 'external';
  ctaTarget: string;
  items: CmsNavItem[];
  footerCopyright: string;
  footerLinks: CmsNavItem[];
}

export interface SiteCmsState {
  schemaVersion: number;
  themeTokens: CmsThemeTokens;
  navigation: CmsNavigationConfig;
  pages: CmsPage[];
}

export type MediaCategory = 'image' | 'audio' | 'video';

export interface MediaAssetRecord {
  id: string;
  filename: string;
  originalName: string;
  category: MediaCategory;
  folder: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationSec: number | null;
  sha256: string;
  url: string;
  altText: string;
  caption: string;
  description: string;
  storageProvider: string;
  createdAt: string;
  updatedAt: string;
}

export interface MediaStorageUsage {
  totalFiles: number;
  totalBytes: number;
  imageBytes: number;
  audioBytes: number;
  videoBytes: number;
  provider: string;
  maxUploadBytes: number;
}

export interface CmsVersionRecord {
  id: string;
  versionNumber: number;
  summary: string;
  authorLabel: string;
  source: 'manual' | 'ai' | 'restore' | 'seed';
  snapshotJson: string;
  createdAt: string;
}

export type AiProviderId =
  | 'local-architect'
  | 'ollama'
  | 'huggingface'
  | 'openrouter';

export interface AiProviderInfo {
  id: AiProviderId;
  name: string;
  available: boolean;
  costModel: 'free-local' | 'free-tier-external';
  limitsNotice: string;
  modelName: string;
}

export interface AiEditProposal {
  id: string;
  instruction: string;
  providerId: AiProviderId;
  providerName: string;
  summary: string;
  explanation: string;
  changedSectionIds: string[];
  isDestructive: boolean;
  warnings: string[];
  proposedCms: SiteCmsState;
  createdAt: string;
}

export interface AiEditHistoryEntry {
  id: string;
  instruction: string;
  providerId: string;
  providerName: string;
  summary: string;
  changedSectionsJson: string;
  beforeJson: string;
  afterJson: string;
  status: 'proposed' | 'applied' | 'reverted' | 'rejected';
  createdAt: string;
}
