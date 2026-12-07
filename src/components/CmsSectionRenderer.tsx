import { ArrowUpRight, Film, Mail, Play } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import React, { Suspense, useState } from 'react';
import type { CmsSection } from '../shared/cmsTypes';
import { MOTION_DURATION, MOTION_EASE } from '../shared/motionSystem';
import { sanitizePublicCopy } from '../shared/releaseLogic';
import type { PublicCatalogResponse, ReleaseRecord } from '../shared/types';
import { ArchiveSection } from './ArchiveSection';
import { ArtworkImage } from './ArtworkImage';
import { AudiovisualSection } from './AudiovisualSection';
import { LatestReleaseHero } from './LatestReleaseHero';
import {
  AudioPreviewsSection,
  LatestReleaseSection,
  MusicCollectionSection,
} from './MusicSections';
import { NewsAndIdentitySection } from './NewsAndIdentitySection';
import { ParallaxLayer, ParallaxMediaFrame } from './Parallax';
import { SpotlightCard, TiltedCard } from './reactbits/Interactions';
import { BlurText, DecryptedText } from './reactbits/TextAnimations';
import { ReleaseTimelineSection } from './ReleaseTimelineSection';
import { SectionReveal } from './ui/MotionPrimitives';
import { VisualArchiveSection } from './VisualArchiveSection';
import { VisualLabSection } from './VisualLabSection';

const ExperimentalSpace3D = React.lazy(
  () => import('./ExperimentalSpace3D'),
);

export type PreviewDevice = 'desktop' | 'tablet' | 'mobile';

interface CmsSectionRendererProps {
  sections: CmsSection[];
  catalog: PublicCatalogResponse;
  hasLatestTrack: boolean;
  onPlayLatest: () => void;
  onEnter3DSpace: () => void;
  onNavigateSection?: (sectionId: string) => void;
  onInspectRelease: (release: ReleaseRecord) => void;
  mount3D: boolean;
  onLoad3D: () => void;
  previewMode?: boolean;
  previewDevice?: PreviewDevice;
  selectedSectionId?: string | null;
  onSelectSection?: (sectionId: string) => void;
  onNavigateTarget?: (href: string) => void;
}

function getVisibilityClass(
  sec: CmsSection,
  previewMode: boolean,
  previewDevice: PreviewDevice,
): string {
  if (!sec.visible) return 'hidden';
  if (previewMode) {
    if (previewDevice === 'mobile' && sec.responsive.mobile.hidden) return 'hidden';
    if (previewDevice === 'tablet' && sec.responsive.tablet.hidden) return 'hidden';
    if (previewDevice === 'desktop' && sec.responsive.desktop.hidden) return 'hidden';
    return '';
  }
  const classes: string[] = [];
  if (sec.responsive.mobile.hidden) classes.push('hidden md:block');
  if (sec.responsive.tablet.hidden) {
    classes.push('md:hidden lg:block');
  }
  if (sec.responsive.desktop.hidden) classes.push('lg:hidden');
  return classes.join(' ');
}

function getPaddingClass(padding: 'compact' | 'standard' | 'spacious' | 'cinematic'): string {
  switch (padding) {
    case 'compact':
      return 'py-10 sm:py-14';
    case 'standard':
      return 'py-16 sm:py-20';
    case 'cinematic':
      return 'py-24 sm:py-36';
    case 'spacious':
    default:
      return 'py-20 sm:py-28';
  }
}

export function CmsSectionRenderer({
  sections,
  catalog,
  hasLatestTrack,
  onPlayLatest,
  onEnter3DSpace,
  onNavigateSection,
  onInspectRelease,
  mount3D,
  onLoad3D,
  previewMode = false,
  previewDevice = 'desktop',
  selectedSectionId = null,
  onSelectSection,
  onNavigateTarget,
}: CmsSectionRendererProps) {
  return (
    <>
      {sections.map((sec) => {
        const visClass = getVisibilityClass(sec, previewMode, previewDevice);
        if (visClass === 'hidden' && !previewMode) return null;
        const isHiddenInPreview =
          previewMode &&
          (!sec.visible || visClass === 'hidden');
        if (isHiddenInPreview) return null;

        const isSelected = previewMode && selectedSectionId === sec.id;
        const wrapClasses = `${visClass} relative ${
          previewMode ? 'group/cms-sec cursor-pointer' : ''
        } ${
          isSelected
            ? 'outline outline-2 -outline-offset-2 outline-[#D92B2B]'
            : previewMode
              ? 'hover:outline hover:outline-1 hover:-outline-offset-1 hover:outline-white/30'
              : ''
        }`;

        const handleWrapperClick = (e: React.MouseEvent) => {
          if (!previewMode || !onSelectSection) return;
          e.stopPropagation();
          onSelectSection(sec.id);
        };

        return (
          <div
            key={sec.id}
            data-cms-section-id={sec.id}
            onClick={handleWrapperClick}
            className={wrapClasses}
            style={{
              backgroundColor: sec.styles.backgroundColor || undefined,
              color: sec.styles.textColor || undefined,
            }}
          >
            {previewMode && (
              <div
                className={`absolute top-2 right-3 z-40 px-2.5 py-1 font-mono-tabular text-[10px] border pointer-events-none transition-opacity ${
                  isSelected
                    ? 'bg-[#D92B2B] border-[#D92B2B] text-white opacity-100'
                    : 'bg-[#060607]/90 border-white/15 text-[#EAEAEA] opacity-0 group-hover/cms-sec:opacity-100'
                }`}
              >
                {sec.name} · {sec.layoutVariant}
              </div>
            )}

            {renderSingleSection({
              sec,
              catalog,
              hasLatestTrack,
              onPlayLatest,
              onEnter3DSpace,
              onNavigateSection,
              onInspectRelease,
              mount3D,
              onLoad3D,
              previewMode,
              previewDevice,
              onNavigateTarget,
            })}
          </div>
        );
      })}
    </>
  );
}

function renderSingleSection(ctx: {
  sec: CmsSection;
  catalog: PublicCatalogResponse;
  hasLatestTrack: boolean;
  onPlayLatest: () => void;
  onEnter3DSpace: () => void;
  onNavigateSection?: (sectionId: string) => void;
  onInspectRelease: (release: ReleaseRecord) => void;
  mount3D: boolean;
  onLoad3D: () => void;
  previewMode: boolean;
  previewDevice: PreviewDevice;
  onNavigateTarget?: (href: string) => void;
}) {
  const {
    sec,
    catalog,
    hasLatestTrack,
    onPlayLatest,
    onEnter3DSpace,
    onNavigateSection,
    onInspectRelease,
    mount3D,
    onLoad3D,
    previewMode,
    previewDevice,
    onNavigateTarget,
  } = ctx;

  const vp =
    previewMode && previewDevice === 'mobile'
      ? sec.responsive.mobile
      : previewMode && previewDevice === 'tablet'
        ? sec.responsive.tablet
        : sec.responsive.desktop;
  const padClass = getPaddingClass(vp.paddingY);

  switch (sec.kind) {
    case 'hero':
      return (
        <LatestReleaseHero
          latestRelease={catalog.latestRelease}
          content={catalog.content}
          releasesCount={catalog.releases.length}
          monitor={catalog.monitor}
          hasLatestTrack={hasLatestTrack}
          onPlayLatest={onPlayLatest}
          onEnter3DSpace={onEnter3DSpace}
          onNavigateSection={onNavigateSection}
          onInspectLatest={onInspectRelease}
          cmsSection={sec}
          previewMode={previewMode}
        />
      );

    case 'latest-release':
      return (
        <LatestReleaseSection
          latestRelease={catalog.latestRelease}
          recentDetections={catalog.recentDetections}
          monitor={catalog.monitor}
          onInspectRelease={onInspectRelease}
        />
      );

    case 'music-grid':
      return (
        <MusicCollectionSection
          releases={catalog.releases}
          onInspectRelease={onInspectRelease}
        />
      );

    case 'timeline':
      return (
        <ReleaseTimelineSection
          releases={catalog.releases}
          onInspectRelease={onInspectRelease}
        />
      );

    case 'previews':
      return <AudioPreviewsSection releases={catalog.releases} />;

    case 'audiovisual':
      return (
        <AudiovisualSection
          videos={catalog.videos}
          latestRelease={catalog.latestRelease}
          cmsSection={sec}
        />
      );

    case 'visual-lab':
      return <VisualLabSection latestRelease={catalog.latestRelease} />;

    case 'space-3d':
      return (
        <section
          id="space-3d"
          className={`relative z-10 ${padClass} border-t border-white/10 overflow-x-clip`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <ParallaxLayer xRange={[-16, 16]} minWidth={1024}>
                <p
                  className="font-mono-tabular text-xs mb-2"
                  style={{ color: sec.styles.accentColor || '#D92B2B' }}
                >
                  <DecryptedText
                    text={sec.kicker || '07 · Spatial Sound Installation'}
                    animateOn="view"
                  />
                </p>
                <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white text-balance">
                  <BlurText
                    text={sec.heading || 'Harmonic Monolith — Interactive 3D Space'}
                  />
                </h2>
              </ParallaxLayer>
              <ParallaxLayer xRange={[16, -16]} minWidth={1024}>
                <p className="text-sm text-[#9898A2] max-w-md">
                  {sec.subheading ||
                    'Switch across four spatial environments (Monolith, Fluid, Lattice, Chamber), click the core for a resonance pulse, or drive acoustic distortions directly with 15-second track playback.'}
                </p>
              </ParallaxLayer>
            </div>

            {previewMode ? (
              <div className="w-full h-[320px] border border-white/10 bg-[#0D0D10] flex flex-col items-center justify-center p-6 text-center">
                <p className="font-display text-xl text-white mb-2">
                  Interactive Three.js Spatial Stage
                </p>
                <p className="font-mono-tabular text-xs text-[#9898A2]">
                  Live WebGL canvas runs automatically on the published artist website.
                </p>
              </div>
            ) : mount3D ? (
              <Suspense
                fallback={
                  <div className="w-full h-[540px] sm:h-[640px] border border-white/10 bg-[#0D0D10] flex items-center justify-center">
                    <p className="font-mono-tabular text-xs text-[#9898A2]">
                      Initializing 3D Spatial Installation...
                    </p>
                  </div>
                }
              >
                <ExperimentalSpace3D />
              </Suspense>
            ) : (
              <div className="w-full h-[540px] sm:h-[640px] border border-white/10 bg-[#0D0D10] flex items-center justify-center">
                <button
                  type="button"
                  onClick={onLoad3D}
                  className="px-5 py-2.5 text-xs font-medium bg-white text-[#060607] cursor-pointer"
                >
                  Load 3D Space
                </button>
              </div>
            )}
          </div>
        </section>
      );

    case 'visual-archive':
      return <VisualArchiveSection releases={catalog.releases} />;

    case 'news-identity':
      return (
        <NewsAndIdentitySection
          announcements={catalog.announcements}
          artist={catalog.artist}
          content={catalog.content}
        />
      );

    case 'archive':
      return (
        <ArchiveSection
          releases={catalog.releases}
          onInspectRelease={onInspectRelease}
        />
      );

    case 'contact':
      return (
        <section
          id="contact"
          className={`relative z-10 ${padClass} border-t border-white/10 overflow-x-clip`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              <ParallaxLayer
                yRange={[-12, 12]}
                minWidth={768}
                className="lg:col-span-7"
              >
                <p
                  className="font-mono-tabular text-xs mb-2"
                  style={{ color: sec.styles.accentColor || '#D92B2B' }}
                >
                  <DecryptedText
                    text={sec.kicker || '12 · Contact & Official Channels'}
                    animateOn="view"
                  />
                </p>
                <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white mb-4 text-balance">
                  <BlurText
                    text={sec.heading || 'Official Channels & Studio Contact'}
                  />
                </h2>
                <p className="text-sm text-[#9898A2] max-w-xl mb-8">
                  {sec.subheading ||
                    sanitizePublicCopy(catalog.content.bookingNote)}
                </p>

                <div className="mb-8 pb-6 border-b border-white/10">
                  <p className="font-mono-tabular text-xs text-[#767680] mb-1">
                    Studio &amp; Management Inquiries
                  </p>
                  <a
                    href={`mailto:${catalog.content.contactEmail}`}
                    className="ui-press ui-link-underline inline-flex items-center gap-2 font-display text-xl sm:text-2xl text-white hover:text-[#D92B2B]"
                  >
                    <Mail className="w-5 h-5" aria-hidden="true" />
                    <span>{catalog.content.contactEmail}</span>
                  </a>
                </div>

                <div className="space-y-3">
                  {catalog.links.map((link, idx) => (
                    <SectionReveal key={link.id} delayIndex={idx} y={10}>
                      <SpotlightCard
                        spotlightColor="rgba(217, 43, 43, 0.14)"
                        className="border border-white/10 bg-[#0D0D10] hover:border-[#D92B2B] transition-colors"
                      >
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ui-press flex items-center justify-between gap-4 p-4 group"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-white group-hover:text-[#D92B2B] transition-colors">
                              {link.label}
                            </p>
                            <p className="font-mono-tabular text-xs text-[#9898A2] truncate mt-0.5">
                              {link.platform} · Official Channel
                            </p>
                          </div>
                          <ArrowUpRight
                            className="w-4 h-4 text-[#9898A2] group-hover:text-white ui-icon-nudge-tr shrink-0"
                            aria-hidden="true"
                          />
                        </a>
                      </SpotlightCard>
                    </SectionReveal>
                  ))}
                </div>
              </ParallaxLayer>

              <ParallaxLayer
                yRange={[16, -16]}
                minWidth={768}
                className="lg:col-span-5"
              >
                <TiltedCard
                  rotateAmplitude={5.5}
                  scaleOnHover={1.018}
                  imageParallaxPx={10}
                  spotlightColor="rgba(217, 43, 43, 0.16)"
                  className="h-full"
                >
                  <ParallaxMediaFrame
                    intensity={1.15}
                    zoomOut
                    className="h-full min-h-[300px] border border-white/15 bg-[#0D0D10]"
                  >
                    <img
                      src={
                        sec.mediaUrl ||
                        '/src/assets/images/archive_texture_vinyl_1796161878661.jpg'
                      }
                      alt="Matte black vinyl grooves and dark brushed aluminum turntable hardware"
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </ParallaxMediaFrame>
                </TiltedCard>
              </ParallaxLayer>
            </div>
          </div>
        </section>
      );

    case 'custom-video-spotlight':
      return (
        <CustomVideoSpotlightBlock
          sec={sec}
          catalog={catalog}
          padClass={padClass}
          onNavigateTarget={onNavigateTarget}
        />
      );

    case 'custom-gallery':
      return <CustomGalleryBlock sec={sec} padClass={padClass} />;

    case 'custom-cta':
      return (
        <section
          id={sec.id}
          className={`relative z-10 ${padClass} border-t border-white/10`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-8">
            <SectionReveal>
              <div className="border border-white/15 bg-[#0D0D10] p-8 sm:p-14 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                <div className="max-w-2xl">
                  {sec.kicker && (
                    <p
                      className="font-mono-tabular text-xs mb-2"
                      style={{ color: sec.styles.accentColor || '#D92B2B' }}
                    >
                      <DecryptedText text={sec.kicker} animateOn="view" />
                    </p>
                  )}
                  <h2 className="font-display text-3xl sm:text-5xl font-bold text-white mb-3 text-balance">
                    <BlurText text={sec.heading} />
                  </h2>
                  {sec.subheading && (
                    <p className="text-sm sm:text-base text-[#B4B4BE] leading-relaxed">
                      {sec.subheading}
                    </p>
                  )}
                </div>
                {sec.primaryButton?.visible !== false && sec.primaryButton?.label && (
                  <button
                    type="button"
                    onClick={() => onNavigateTarget?.(sec.primaryButton?.href || '#latest')}
                    className="group ui-press inline-flex items-center gap-2 px-6 py-3.5 text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <span>{sec.primaryButton.label}</span>
                    <ArrowUpRight className="w-4 h-4 ui-icon-nudge-tr" aria-hidden="true" />
                  </button>
                )}
              </div>
            </SectionReveal>
          </div>
        </section>
      );

    case 'custom-editorial':
    default: {
      const hasMedia = Boolean(sec.mediaUrl?.trim());
      const centered =
        sec.layoutVariant === 'centered' || vp.align === 'center';
      return (
        <section
          id={sec.id}
          className={`relative z-10 ${padClass} border-t border-white/10`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-8">
            <div
              className={`grid grid-cols-1 ${
                hasMedia ? 'lg:grid-cols-12 gap-10 items-center' : ''
              }`}
            >
              <SectionReveal
                className={`${
                  hasMedia ? 'lg:col-span-7' : centered ? 'max-w-3xl mx-auto text-center' : 'max-w-3xl'
                }`}
              >
                {sec.kicker && (
                  <p
                    className="font-mono-tabular text-xs mb-2"
                    style={{ color: sec.styles.accentColor || '#D92B2B' }}
                  >
                    <DecryptedText text={sec.kicker} animateOn="view" />
                  </p>
                )}
                <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white mb-4 text-balance">
                  <BlurText text={sec.heading} />
                </h2>
                {sec.subheading && (
                  <p className="text-base sm:text-lg text-[#EAEAEA] mb-4 leading-snug">
                    {sec.subheading}
                  </p>
                )}
                {sec.body && (
                  <p className="text-sm sm:text-base text-[#9898A2] leading-relaxed mb-7">
                    {sec.body}
                  </p>
                )}
                {sec.primaryButton?.visible && sec.primaryButton.label && (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigateTarget?.(sec.primaryButton?.href || '#archive')
                    }
                    className="group ui-press inline-flex items-center gap-2 px-5 py-3 text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] cursor-pointer"
                  >
                    <span>{sec.primaryButton.label}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 ui-icon-nudge-tr" aria-hidden="true" />
                  </button>
                )}
              </SectionReveal>

              {hasMedia && (
                <SectionReveal delayIndex={1} className="lg:col-span-5">
                  <div className="aspect-[4/3] border border-white/15 bg-[#0D0D10] overflow-hidden">
                    <ArtworkImage
                      src={sec.mediaUrl}
                      alt={sec.heading}
                      title={sec.heading}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </SectionReveal>
              )}
            </div>
          </div>
        </section>
      );
    }
  }
}

function CustomVideoSpotlightBlock({
  sec,
  catalog,
  padClass,
  onNavigateTarget,
}: {
  sec: CmsSection;
  catalog: PublicCatalogResponse;
  padClass: string;
  onNavigateTarget?: (href: string) => void;
}) {
  const [playing, setPlaying] = useState(false);
  const video =
    catalog.videos.find((v) => v.id === sec.featuredVideoId) ??
    catalog.videos[0] ??
    null;

  return (
    <section
      id={sec.id}
      className={`relative z-10 ${padClass} border-t border-white/10`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7">
            <div className="relative aspect-video border border-white/15 bg-[#0A0A0D] overflow-hidden">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={playing ? 'playing' : 'poster'}
                  initial={{ opacity: 0.25 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0.25 }}
                  transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASE.expoOut }}
                  className="w-full h-full"
                >
                  {video && playing ? (
                    video.sourceType === 'uploaded' ? (
                      <video
                        src={video.embedUrl}
                        poster={video.thumbnailUrl}
                        controls
                        autoPlay
                        playsInline
                        className="w-full h-full object-contain bg-black"
                      />
                    ) : (
                      <iframe
                        title={video.title}
                        src={video.embedUrl}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                        allowFullScreen
                        className="w-full h-full border-0"
                      />
                    )
                  ) : (
                    <>
                      <ArtworkImage
                        src={sec.mediaUrl || video?.thumbnailUrl || ''}
                        alt={sec.heading}
                        title={sec.heading}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent flex items-end justify-between p-6">
                        <span className="font-mono-tabular text-xs text-[#EAEAEA] flex items-center gap-2">
                          <Film className="w-3.5 h-3.5 text-[#D92B2B]" aria-hidden="true" />
                          <span>{video?.title || sec.heading}</span>
                        </span>
                        {video && (
                          <button
                            type="button"
                            onClick={() => setPlaying(true)}
                            className="ui-press inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Play Video</span>
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          <div className="lg:col-span-5">
            {sec.kicker && (
              <p
                className="font-mono-tabular text-xs mb-2"
                style={{ color: sec.styles.accentColor || '#D92B2B' }}
              >
                <DecryptedText text={sec.kicker} animateOn="view" />
              </p>
            )}
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mb-3 text-balance">
              <BlurText text={sec.heading} />
            </h2>
            {sec.subheading && (
              <p className="text-sm sm:text-base text-[#B4B4BE] leading-relaxed mb-6">
                {sec.subheading}
              </p>
            )}
            {sec.primaryButton?.visible && sec.primaryButton.label && (
              <button
                type="button"
                onClick={() =>
                  video
                    ? setPlaying(true)
                    : onNavigateTarget?.(sec.primaryButton?.href || '#audiovisual')
                }
                className="group ui-press inline-flex items-center gap-2 px-5 py-3 text-xs font-medium bg-white text-[#060607] hover:bg-[#EAEAEA] cursor-pointer"
              >
                <span>{sec.primaryButton.label}</span>
                <ArrowUpRight className="w-3.5 h-3.5 ui-icon-nudge-tr" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function CustomGalleryBlock({
  sec,
  padClass,
}: {
  sec: CmsSection;
  padClass: string;
}) {
  const images =
    sec.galleryMediaUrls && sec.galleryMediaUrls.length > 0
      ? sec.galleryMediaUrls
      : [
          '/src/assets/images/hero_acoustic_monolith_1796161877435.jpg',
          '/src/assets/images/visual_study_refraction_1796161877214.jpg',
          '/src/assets/images/artist_studio_silhouette_1796161878983.jpg',
        ];

  return (
    <section
      id={sec.id}
      className={`relative z-10 ${padClass} border-t border-white/10`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="mb-10">
          {sec.kicker && (
            <p
              className="font-mono-tabular text-xs mb-2"
              style={{ color: sec.styles.accentColor || '#D92B2B' }}
            >
              <DecryptedText text={sec.kicker} animateOn="view" />
            </p>
          )}
          <h2 className="font-display text-3xl sm:text-5xl font-bold text-white text-balance">
            <BlurText text={sec.heading} />
          </h2>
          {sec.subheading && (
            <p className="text-sm text-[#9898A2] mt-2 max-w-xl">
              {sec.subheading}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {images.map((url, idx) => (
            <SectionReveal key={`${url}-${idx}`} delayIndex={idx}>
              <div className="group aspect-[4/3] border border-white/15 bg-[#0D0D10] overflow-hidden">
                <ArtworkImage
                  src={url}
                  alt={`${sec.heading} frame ${idx + 1}`}
                  title={`${sec.heading} ${idx + 1}`}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </div>
            </SectionReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
