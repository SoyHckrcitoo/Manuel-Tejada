import {
  ArrowDown,
  ArrowDownRight,
  ArrowUpRight,
  ExternalLink,
  Play,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { usePointerParallax } from '../context/PointerParallaxContext';
import { useSmoothScroll } from '../context/SmoothScrollContext';
import type { CmsSection } from '../shared/cmsTypes';
import { MOTION_DURATION, MOTION_EASE } from '../shared/motionSystem';
import {
  computeHeroScrollState,
  computePointerParallax,
  formatPublicReleaseDate,
  formatReleaseTypeLabel,
  sanitizePublicCopy,
} from '../shared/releaseLogic';
import type {
  MonitorStatus,
  ReleaseRecord,
  SiteContent,
} from '../shared/types';
import { MouseDepthLayer } from './Parallax';
import { HeroDustParticles } from './reactbits/Atmosphere';
import { Magnet, SpotlightCard, TiltedCard } from './reactbits/Interactions';
import { IntroWordmarkText } from './IntroWordmarkText';
import { BlurText, DecryptedText } from './reactbits/TextAnimations';
import { BorderBeam, EqualizerBars } from './ui/MotionPrimitives';

const HERO_FALLBACK_IMAGE =
  '/src/assets/images/hero_acoustic_monolith_1796161877435.jpg';
const DEFAULT_HERO_ART =
  '/assets/aistudio/Gemini_Generated_Image_134scg134scg134s_16a6a765.jpg';

interface LatestReleaseHeroProps {
  latestRelease: ReleaseRecord | null;
  content: SiteContent;
  releasesCount: number;
  monitor: MonitorStatus;
  hasLatestTrack: boolean;
  onPlayLatest: () => void;
  onEnter3DSpace: () => void;
  onNavigateSection?: (sectionId: string) => void;
  onInspectLatest: (release: ReleaseRecord) => void;
  cmsSection?: CmsSection;
  previewMode?: boolean;
}

export function LatestReleaseHero({
  latestRelease,
  content,
  releasesCount,
  hasLatestTrack,
  onPlayLatest,
  onEnter3DSpace,
  onNavigateSection,
  onInspectLatest,
  cmsSection,
  previewMode = false,
}: LatestReleaseHeroProps) {
  const prefersReduced = useReducedMotion();
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const pointerLayerRef = useRef<HTMLDivElement | null>(null);
  const lightLayerRef = useRef<HTMLDivElement | null>(null);
  const cursorSpotlightRef = useRef<HTMLDivElement | null>(null);
  const topMetaRef = useRef<HTMLDivElement | null>(null);
  const heroTitleColRef = useRef<HTMLDivElement | null>(null);
  const heroCardColRef = useRef<HTMLDivElement | null>(null);
  const bottomStripRef = useRef<HTMLDivElement | null>(null);

  const scrollProgressRef = useRef<number>(0);

  const [imageError, setImageError] = useState(false);
  const { subscribeScroll, scrollTo, capability } = useSmoothScroll();
  const { subscribePointer, pointerRef } = usePointerParallax();
  const { isPlaying } = useAudioPlayer();

  const latestArtwork = latestRelease?.artworkUrl?.trim() || '';
  const cmsCustomArt =
    cmsSection?.mediaUrl?.trim() &&
    cmsSection.mediaUrl.trim() !== DEFAULT_HERO_ART
      ? cmsSection.mediaUrl.trim()
      : '';
  const activeArtworkSrc =
    !imageError && (cmsCustomArt || latestArtwork)
      ? cmsCustomArt || latestArtwork
      : HERO_FALLBACK_IMAGE;

  const heroHeading = cmsSection?.heading?.trim() || 'Manuel Tejada';
  const heroKicker =
    cmsSection?.kicker?.trim() ||
    'Manuel Tejada · Electronic Music & Sound Architecture';
  const heroSubline =
    cmsSection?.subheading?.trim() ||
    sanitizePublicCopy(content.heroTagline) ||
    'Atmospheric electronic sound, visual studies, and spatial architecture.';

  // Automatically adopt newly detected artwork if latestRelease changes
  useEffect(() => {
    setImageError(false);
  }, [latestArtwork, cmsCustomArt]);

  // Synchronized Lenis multi-layer scroll parallax & artwork zoom-out dissolve
  useEffect(() => {
    const backdropEl = backdropRef.current;
    const lightEl = lightLayerRef.current;
    const topMetaEl = topMetaRef.current;
    const titleColEl = heroTitleColRef.current;
    const cardColEl = heroCardColRef.current;
    const bottomEl = bottomStripRef.current;
    if (!backdropEl) return;

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');

    const applyForY = (scrollY: number) => {
      const isReduced = Boolean(prefersReduced) || mq.matches;
      const state = computeHeroScrollState(
        scrollY,
        window.innerHeight,
        isReduced,
      );
      scrollProgressRef.current = state.progress;

      backdropEl.style.opacity = String(state.opacity);
      backdropEl.style.visibility = state.opacity <= 0.002 ? 'hidden' : 'visible';
      backdropEl.style.transform = `translate3d(0, ${state.translateY}px, 0) scale(${state.scale})`;

      const mult =
        isReduced || !capability.allowParallax ? 0 : capability.parallaxMultiplier;
      const ptr = pointerRef.current;

      if (lightEl) {
        if (mult <= 0) {
          lightEl.style.transform = 'none';
        } else {
          const lightShiftY = -(state.progress * 38 * mult);
          lightEl.style.transform = `translate3d(${(ptr.x * -22 * mult).toFixed(1)}px, ${(lightShiftY + ptr.y * -16 * mult).toFixed(1)}px, 0)`;
        }
      }

      if (topMetaEl) {
        if (mult <= 0) {
          topMetaEl.style.transform = 'none';
          topMetaEl.style.opacity = '1';
        } else {
          topMetaEl.style.transform = `translate3d(0, ${(-state.progress * 14 * mult).toFixed(1)}px, 0)`;
          topMetaEl.style.opacity = Math.max(
            0.25,
            1 - state.progress * 0.85,
          ).toFixed(3);
        }
      }

      if (titleColEl) {
        if (mult <= 0) {
          titleColEl.style.transform = 'none';
          titleColEl.style.opacity = '1';
        } else {
          titleColEl.style.transform = `translate3d(${(-state.progress * 10 * mult).toFixed(1)}px, ${(-state.progress * 34 * mult).toFixed(1)}px, 0)`;
          titleColEl.style.opacity = Math.max(
            0.16,
            1 - Math.max(0, state.progress - 0.12) * 0.96,
          ).toFixed(3);
        }
      }

      if (cardColEl) {
        if (mult <= 0) {
          cardColEl.style.transform = 'none';
          cardColEl.style.opacity = '1';
        } else {
          cardColEl.style.transform = `translate3d(${(state.progress * 10 * mult).toFixed(1)}px, ${(-state.progress * 56 * mult).toFixed(1)}px, 0)`;
          cardColEl.style.opacity = Math.max(
            0.14,
            1 - Math.max(0, state.progress - 0.08) * 1.05,
          ).toFixed(3);
        }
      }

      if (bottomEl) {
        if (mult <= 0) {
          bottomEl.style.transform = 'none';
        } else {
          bottomEl.style.transform = `translate3d(0, ${(-state.progress * 10 * mult).toFixed(1)}px, 0)`;
        }
      }
    };

    const unsub = subscribeScroll(({ scrollY }) => applyForY(scrollY));
    const onResizeOrMedia = () => applyForY(window.scrollY);
    window.addEventListener('resize', onResizeOrMedia, { passive: true });
    mq.addEventListener('change', onResizeOrMedia);

    return () => {
      unsub();
      window.removeEventListener('resize', onResizeOrMedia);
      mq.removeEventListener('change', onResizeOrMedia);
    };
  }, [
    prefersReduced,
    subscribeScroll,
    pointerRef,
    capability.allowParallax,
    capability.parallaxMultiplier,
  ]);

  // Unified global smoothed pointer subscription: drives 3D perspective tilt,
  // counter-directional backdrop shift, and cursor-tracking hero light wash
  useEffect(() => {
    const layer = pointerLayerRef.current;
    const lightEl = lightLayerRef.current;
    const spotEl = cursorSpotlightRef.current;
    if (!layer) return;

    if (prefersReduced || !capability.allowPointerTilt) {
      layer.style.transform =
        'perspective(1200px) rotateX(0deg) rotateY(0deg) translate3d(0px, 0px, 0)';
      if (spotEl) spotEl.style.opacity = '0';
      return;
    }

    return subscribePointer(({ x, y, active }) => {
      const tilt = computePointerParallax(x, y, true, 3.6, 20);
      layer.style.transform = `perspective(1200px) rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg) translate3d(${tilt.shiftX}px, ${tilt.shiftY}px, 0)`;

      const scrollP = scrollProgressRef.current;
      const mult = capability.parallaxMultiplier;

      if (lightEl) {
        lightEl.style.transform = `translate3d(${(-x * 24 * mult).toFixed(1)}px, ${(-(scrollP * 38 * mult) - y * 18 * mult).toFixed(1)}px, 0)`;
      }

      if (spotEl) {
        const px = ((x * 0.5 + 0.5) * 100).toFixed(1);
        const py = ((y * 0.5 + 0.5) * 100).toFixed(1);
        spotEl.style.opacity = active ? String(Math.max(0, 1 - scrollP)) : '0';
        spotEl.style.background = `radial-gradient(640px circle at ${px}% ${py}%, rgba(217, 43, 43, 0.16), rgba(255, 255, 255, 0.04) 38%, transparent 70%)`;
      }
    });
  }, [
    prefersReduced,
    capability.allowPointerTilt,
    capability.parallaxMultiplier,
    subscribePointer,
  ]);

  return (
    <section
      id="intro"
      className="relative min-h-[calc(100svh-4rem)] flex flex-col justify-between overflow-x-clip"
    >
      {/* Layer 1: Full-Viewport Dynamic Latest-Release Backdrop (zooms out & dissolves cleanly on scroll) */}
      <div
        ref={backdropRef}
        data-testid="hero-backdrop"
        data-artwork-src={activeArtworkSrc}
        aria-hidden="true"
        className={`${
          previewMode ? 'absolute' : 'fixed'
        } inset-0 z-0 pointer-events-none overflow-hidden bg-[#060607] will-change-[transform,opacity]`}
      >
        {/* Layer 2: Smoothed 3D Pointer Perspective Tilt Frame */}
        <div
          ref={pointerLayerRef}
          data-testid="hero-pointer-layer"
          className="absolute -inset-10 will-change-transform"
        >
          <img
            src={activeArtworkSrc}
            alt=""
            onError={() => setImageError(true)}
            className="w-full h-full object-cover object-center animate-hero-ken-burns select-none"
          />
        </div>

        {/* Multi-layer editorial scrim for depth & guaranteed AA contrast */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#060607] via-[#060607]/42 to-[#060607]/82" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#060607]/88 via-[#060607]/28 to-transparent" />

        {/* Layer 3a: Independent Atmospheric Crimson/Indigo Light Aura */}
        <div
          ref={lightLayerRef}
          className="absolute -inset-12 will-change-transform bg-[radial-gradient(ellipse_at_72%_32%,rgba(217,43,43,0.16),transparent_58%)]"
        />

        {/* Layer 3b: Smoothed Cursor-Tracking Ambient Light Wash */}
        <div
          ref={cursorSpotlightRef}
          className="absolute inset-0 opacity-0 transition-opacity duration-500"
        />

        {/* Layer 3c: Independent Floating Dust & Optical Particles */}
        <HeroDustParticles
          scrollProgressRef={scrollProgressRef}
          pointerOffsetRef={pointerRef}
        />
      </div>

      {/* Layer 4: Multi-Speed Editorial Foreground */}
      <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-8 pt-10 sm:pt-14 pb-8 sm:pb-12 flex-1 flex flex-col justify-between">
        {/* Top Metadata Whisper (slow foreground drift) */}
        <div ref={topMetaRef} className="will-change-[transform,opacity]">
          <MouseDepthLayer depth={0.18} maxShiftPx={14}>
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-4"
            >
              <p className="font-mono-tabular text-xs text-[#EAEAEA]/90">
                <DecryptedText
                  text={heroKicker}
                  speed={12}
                  maxIterations={4}
                  animateOn="view"
                />
              </p>
              <p className="font-mono-tabular text-xs text-[#EAEAEA]">
                <span className="text-[#FF5A5A]">Latest Release</span>
                <span aria-hidden="true"> · </span>
                {latestRelease
                  ? formatPublicReleaseDate(latestRelease.releaseDate)
                  : 'Official Archive'}
              </p>
            </motion.div>
          </MouseDepthLayer>
        </div>

        {/* Bottom Anchor Stage — leaves center artwork open & cinematic */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end pt-28 sm:pt-36">
          {/* Artist Wordmark & Primary Actions (medium-speed scroll + forward mouse depth) */}
          <div
            ref={heroTitleColRef}
            data-testid="hero-title-layer"
            className="lg:col-span-7 min-w-0 will-change-[transform,opacity]"
          >
            <MouseDepthLayer depth={0.32} maxShiftPx={14}>
              <h1 className="text-[2rem] sm:text-5xl lg:text-[3.5rem] xl:text-[4rem] font-bold text-white leading-[1.06] mb-5 drop-shadow-[0_6px_28px_rgba(0,0,0,0.65)]">
                <IntroWordmarkText text={heroHeading} staggerMs={70} />
              </h1>

              <p className="text-base sm:text-xl text-[#F2F2F5] font-medium mb-8 max-w-xl leading-snug drop-shadow-[0_2px_16px_rgba(0,0,0,0.75)]">
                <BlurText
                  text={heroSubline}
                  animateBy="words"
                  direction="bottom"
                  delayMs={45}
                />
              </p>

              <div className="flex flex-wrap items-center gap-3.5">
                {cmsSection?.primaryButton?.visible !== false && (
                  <Magnet magnetStrength={0.22}>
                    <button
                      type="button"
                      onClick={onPlayLatest}
                      disabled={!hasLatestTrack}
                      data-cursor="PLAY"
                      className="ui-press inline-flex items-center gap-2.5 px-6 py-3.5 text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] cursor-pointer max-w-full disabled:opacity-50"
                    >
                      {isPlaying ? (
                        <EqualizerBars active bars={3} barClassName="bg-white" />
                      ) : (
                        <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                      <span className="truncate">
                        {cmsSection?.primaryButton?.label &&
                        cmsSection.primaryButton.label !== 'Play 15s Latest'
                          ? cmsSection.primaryButton.label
                          : `Play 15s: ${latestRelease?.title ?? 'Latest Release'}`}
                      </span>
                    </button>
                  </Magnet>
                )}

                {cmsSection?.secondaryButton?.visible !== false && (
                  <Magnet magnetStrength={0.18}>
                    <button
                      type="button"
                      onClick={onEnter3DSpace}
                      data-cursor="ENTER"
                      className="group ui-press inline-flex items-center gap-2 px-5 py-3.5 text-xs font-medium border border-white/25 bg-[#060607]/65 text-white hover:border-white/60 cursor-pointer whitespace-nowrap"
                    >
                      <span>{cmsSection?.secondaryButton?.label || 'Enter 3D Space'}</span>
                      <ArrowDownRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5" aria-hidden="true" />
                    </button>
                  </Magnet>
                )}

                {latestRelease && (
                  <a
                    href={latestRelease.spotifyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group ui-press ui-link-underline inline-flex items-center gap-1.5 px-4 py-3.5 text-xs font-medium text-[#EAEAEA] hover:text-white whitespace-nowrap"
                  >
                    <span>Spotify</span>
                    <ExternalLink className="w-3.5 h-3.5 ui-icon-nudge-tr" aria-hidden="true" />
                  </a>
                )}
              </div>
            </MouseDepthLayer>
          </div>

          {/* Right: Editorial Latest Release Plate Info (higher foreground depth + interactive 3D card) */}
          <div
            ref={heroCardColRef}
            data-testid="hero-card-layer"
            className="lg:col-span-5 flex flex-col items-start lg:items-end justify-end gap-5 will-change-[transform,opacity]"
          >
            <MouseDepthLayer depth={0.55} maxShiftPx={14} className="w-full lg:max-w-md flex flex-col items-start lg:items-end gap-5">
              {latestRelease && (
                <TiltedCard
                  rotateAmplitude={4.5}
                  scaleOnHover={1.015}
                  imageParallaxPx={0}
                  spotlightColor="rgba(217, 43, 43, 0.16)"
                  className="w-full"
                >
                  <SpotlightCard
                    spotlightColor="rgba(217, 43, 43, 0.16)"
                    className="relative w-full border-t border-b border-white/20 bg-[#060607]/72 overflow-hidden"
                  >
                    <BorderBeam />
                    <button
                      type="button"
                      onClick={() => onInspectLatest(latestRelease)}
                      data-cursor="INSPECT"
                      className="ui-press w-full px-5 py-4 text-left hover:border-[#D92B2B] cursor-pointer group block"
                    >
                      <div className="flex items-center justify-between gap-3 mb-2">
                        <span className="font-mono-tabular text-[11px] text-[#D92B2B]">
                          Featured {formatReleaseTypeLabel(latestRelease.releaseType)}
                        </span>
                        <ArrowUpRight
                          className="w-4 h-4 text-[#9898A2] group-hover:text-[#D92B2B] ui-icon-nudge-tr transition-colors"
                          aria-hidden="true"
                        />
                      </div>
                      <p className="font-display text-2xl sm:text-3xl font-bold text-white group-hover:text-[#D92B2B] transition-colors truncate">
                        {latestRelease.title}
                      </p>
                      <p className="font-mono-tabular text-xs text-[#B4B4BE] mt-1.5">
                        Released {formatPublicReleaseDate(latestRelease.releaseDate)} · View Release Notes
                      </p>
                    </button>
                  </SpotlightCard>
                </TiltedCard>
              )}

              <motion.a
                href="#latest"
                initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: MOTION_DURATION.slow, delay: 0.25, ease: MOTION_EASE.expoOut }}
                onClick={(e) => {
                  e.preventDefault();
                  if (onNavigateSection) {
                    onNavigateSection('latest');
                  } else {
                    scrollTo('#latest', { offset: -64 });
                  }
                }}
                className="group ui-press inline-flex items-center gap-2 font-mono-tabular text-xs text-[#B4B4BE] hover:text-white"
              >
                <span>Explore Discography &amp; Studio Space</span>
                <ArrowDown className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-y-0.5" aria-hidden="true" />
              </motion.a>
            </MouseDepthLayer>
          </div>
        </div>
      </div>

      {/* Archival Divider Marquee & Curated Navigation Highlights */}
      <div
        ref={bottomStripRef}
        className="relative z-10 border-t border-b border-white/10 bg-[#08080B]/92 will-change-transform"
      >
        <div className="overflow-hidden py-2.5 border-b border-white/10">
          <div className="flex w-max animate-archive-marquee whitespace-nowrap font-mono-tabular text-xs text-[#8C8C96]">
            <span className="mx-6">
              Manuel Tejada · {latestRelease?.title ?? 'Latest Release'} ·
              Selected Discography · 15-Second Listening Room · Audiovisual
              Studies · Spatial Sound Installation ·
            </span>
            <span className="mx-6" aria-hidden="true">
              Manuel Tejada · {latestRelease?.title ?? 'Latest Release'} ·
              Selected Discography · 15-Second Listening Room · Audiovisual
              Studies · Spatial Sound Installation ·
            </span>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-4 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="font-mono-tabular text-[11px] text-[#767680]">
              Latest Release
            </p>
            <p className="font-mono-tabular text-sm text-white mt-0.5 truncate">
              {latestRelease?.title ?? 'In Time'}
            </p>
          </div>
          <div>
            <p className="font-mono-tabular text-[11px] text-[#767680]">
              Discography
            </p>
            <p className="font-mono-tabular text-sm text-white mt-0.5">
              {releasesCount} Official Releases
            </p>
          </div>
          <div>
            <p className="font-mono-tabular text-[11px] text-[#767680]">
              Listening Room
            </p>
            <p className="font-mono-tabular text-sm text-white mt-0.5">
              15-Second Audio Previews
            </p>
          </div>
          <div>
            <p className="font-mono-tabular text-[11px] text-[#767680]">
              Sound &amp; Vision
            </p>
            <p className="font-mono-tabular text-sm text-white mt-0.5 truncate">
              Spatial 3D Acoustic Space
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
