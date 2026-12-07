import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowUpRight,
  ExternalLink,
  ListPlus,
  Music2,
  Play,
  Radio,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { useSmoothScroll } from '../context/SmoothScrollContext';
import {
  formatDurationMs,
  formatPublicReleaseDate,
  formatReleaseTypeLabel,
} from '../shared/releaseLogic';
import type {
  MonitorStatus,
  ReleaseDetectionEvent,
  ReleaseRecord,
} from '../shared/types';
import { ArtworkImage } from './ArtworkImage';
import { ParallaxLayer, ParallaxMediaFrame } from './Parallax';
import {
  AnimatedContent,
  Magnet,
  PixelTransition,
  SpotlightCard,
  TiltedCard,
} from './reactbits/Interactions';
import { BlurText, DecryptedText } from './reactbits/TextAnimations';
import { BorderBeam, EqualizerBars } from './ui/MotionPrimitives';

gsap.registerPlugin(ScrollTrigger);

interface LatestReleaseSectionProps {
  latestRelease: ReleaseRecord | null;
  recentDetections?: ReleaseDetectionEvent[];
  monitor?: MonitorStatus;
  onInspectRelease: (release: ReleaseRecord) => void;
}

export function LatestReleaseSection({
  latestRelease,
  onInspectRelease,
}: LatestReleaseSectionProps) {
  const { playTrack, addToQueue, currentItem, isPlaying, queue } =
    useAudioPlayer();
  const { capability } = useSmoothScroll();
  const sectionRef = useRef<HTMLElement | null>(null);
  const artworkMaskRef = useRef<HTMLDivElement | null>(null);
  const detailsColRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const maskEl = artworkMaskRef.current;
    const detailsEl = detailsColRef.current;
    if (!section || !maskEl || !detailsEl || !capability.smoothWheel) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        maskEl,
        { clipPath: 'inset(10% 0% 0% 0%)', opacity: 0.72 },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          opacity: 1,
          duration: 0.9,
          ease: 'power3.out',
          clearProps: 'clipPath',
          scrollTrigger: {
            trigger: section,
            start: 'top 78%',
            once: true,
          },
        },
      );

      gsap.fromTo(
        detailsEl,
        { y: 14, opacity: 0.75 },
        {
          y: 0,
          opacity: 1,
          duration: 0.35,
          ease: 'power2.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: section,
            start: 'top 92%',
            once: true,
          },
        },
      );
    }, section);

    return () => ctx.revert();
  }, [capability.smoothWheel, latestRelease?.id]);

  if (!latestRelease) {
    return null;
  }

  const primaryTrack = latestRelease.tracks[0];
  const isPlayingLatest =
    primaryTrack && currentItem?.track.id === primaryTrack.id && isPlaying;
  const isQueued =
    primaryTrack && queue.some((q) => q.track.id === primaryTrack.id);

  return (
    <section
      ref={sectionRef}
      id="latest"
      className="relative z-10 py-20 sm:py-28 border-t border-white/10 bg-[#060607] overflow-x-clip"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <ParallaxLayer xRange={[-14, 14]} minWidth={1024}>
            <p className="font-mono-tabular text-xs text-[#D92B2B] mb-2">
              01 · Featured Release
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white text-balance">
              <BlurText
                text={
                  latestRelease.isNew
                    ? 'New Release Out Now'
                    : 'Current Spotlight Release'
                }
              />
            </h2>
          </ParallaxLayer>

          <ParallaxLayer xRange={[14, -14]} minWidth={1024}>
            <p className="font-mono-tabular text-xs text-[#9898A2]">
              Official Edition ·{' '}
              {formatPublicReleaseDate(latestRelease.releaseDate)}
            </p>
          </ParallaxLayer>
        </div>

        {/* Editorial Asymmetric Spread */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-stretch border-t border-b border-white/15 py-10 sm:py-12">
          {/* Left: High-Resolution Artwork Frame with Masked Image Parallax & 3D TiltedCard */}
          <ParallaxLayer
            yRange={[16, -16]}
            minWidth={768}
            className="lg:col-span-5"
          >
            <div ref={artworkMaskRef} className="h-full">
              <TiltedCard
                rotateAmplitude={7}
                scaleOnHover={1.024}
                imageParallaxPx={10}
                spotlightColor="rgba(217, 43, 43, 0.18)"
              >
                <button
                  type="button"
                  onClick={() => onInspectRelease(latestRelease)}
                  data-cursor="INSPECT"
                  aria-label={`View release notes for ${latestRelease.title}`}
                  className="focus-ring-inset group relative block w-full aspect-square border border-white/15 bg-[#0A0A0D] overflow-hidden cursor-pointer text-left"
                >
                  <BorderBeam />
                  <ParallaxMediaFrame
                    intensity={1.15}
                    zoomOut
                    className="w-full h-full"
                  >
                    <ArtworkImage
                      src={latestRelease.artworkUrl}
                      alt={`${latestRelease.title} cover artwork`}
                      title={latestRelease.title}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                  </ParallaxMediaFrame>
                  <div className="absolute inset-x-0 bottom-0 z-10 p-4 bg-gradient-to-t from-black/85 via-black/40 to-transparent flex items-center justify-between opacity-90 group-hover:opacity-100 transition-opacity">
                    <span className="font-mono-tabular text-[11px] text-[#EAEAEA]">
                      View Release Notes
                    </span>
                    <ArrowUpRight
                      className="w-4 h-4 text-[#D92B2B] ui-icon-nudge-tr"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              </TiltedCard>
            </div>
          </ParallaxLayer>

          {/* Right: Typography & Track Controls */}
          <ParallaxLayer
            yRange={[-12, 18]}
            minWidth={768}
            className="lg:col-span-7 flex flex-col justify-between gap-8 min-w-0"
          >
            <div
              ref={detailsColRef}
              className="flex flex-col justify-between gap-8 min-w-0 h-full"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-xs text-[#9898A2] mb-5">
                  {latestRelease.isNew && (
                    <>
                      <span className="text-[#D92B2B] font-medium">
                        New Release
                      </span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span>{formatReleaseTypeLabel(latestRelease.releaseType)}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Released {formatPublicReleaseDate(latestRelease.releaseDate)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {latestRelease.totalTracks} track
                    {latestRelease.totalTracks === 1 ? '' : 's'}
                  </span>
                </div>

                <h3 className="font-display text-4xl sm:text-5xl xl:text-6xl font-extrabold tracking-tight text-white mb-5 leading-[0.98] text-balance">
                  {latestRelease.title}
                </h3>

                <p className="text-sm sm:text-base text-[#B4B4BE] leading-relaxed max-w-2xl mb-8">
                  The latest chapter in Manuel Tejada&apos;s atmospheric electronic
                  practice—sculpted analog percussion, nocturnal sub-bass, and
                  spatial harmonic textures. Preview 15 seconds directly or open
                  the full track on Spotify.
                </p>

                {/* Track Preview Bar */}
                {primaryTrack && (
                  <div className="border-t border-b border-white/15 py-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-base font-medium text-white truncate">
                        {primaryTrack.title}
                      </p>
                      <p className="font-mono-tabular text-xs text-[#9898A2] mt-1">
                        {formatDurationMs(primaryTrack.durationMs)} ·{' '}
                        {primaryTrack.previewUrl
                          ? '15-second studio sample'
                          : 'Available in full on Spotify'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Magnet magnetStrength={0.18}>
                        <button
                          type="button"
                          onClick={() => playTrack(primaryTrack, latestRelease)}
                          data-cursor="PLAY"
                          className="ui-press inline-flex items-center gap-2 px-5 min-h-[42px] text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] cursor-pointer whitespace-nowrap"
                        >
                          {isPlayingLatest ? (
                            <EqualizerBars active bars={3} barClassName="bg-white" />
                          ) : (
                            <Play className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {isPlayingLatest
                              ? 'Playing 15s Sample'
                              : 'Play 15s Preview'}
                          </span>
                        </button>
                      </Magnet>

                      <button
                        type="button"
                        onClick={() => addToQueue(primaryTrack, latestRelease)}
                        disabled={Boolean(isQueued)}
                        className="ui-press inline-flex items-center gap-1.5 px-3.5 min-h-[42px] text-xs font-medium border border-white/15 text-[#EAEAEA] hover:border-white/40 cursor-pointer disabled:opacity-45 whitespace-nowrap"
                      >
                        <ListPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isQueued ? 'Queued' : 'Queue'}</span>
                      </button>

                      <a
                        href={latestRelease.spotifyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group ui-press inline-flex items-center gap-2 px-4 min-h-[42px] text-xs font-medium border border-white/20 text-white hover:border-white/50 whitespace-nowrap"
                      >
                        <span>Spotify</span>
                        <ExternalLink
                          className="w-3.5 h-3.5 ui-icon-nudge-tr"
                          aria-hidden="true"
                        />
                      </a>
                    </div>
                  </div>
                )}
              </div>

              {/* Clean Curated Release Highlights (No Technical Ledgers) */}
              <AnimatedContent distance={22} delay={0.1}>
                <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
                  <p className="font-mono-tabular text-xs text-[#9898A2]">
                    Edition Details
                  </p>
                  <button
                    type="button"
                    data-testid="inspect-latest-btn"
                    onClick={() => onInspectRelease(latestRelease)}
                    className="group ui-press inline-flex items-center gap-1.5 font-mono-tabular text-xs text-[#D92B2B] hover:text-white cursor-pointer"
                  >
                    <span>View Release Notes</span>
                    <ArrowUpRight className="w-3.5 h-3.5 ui-icon-nudge-tr" aria-hidden="true" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <SpotlightCard
                    spotlightColor="rgba(217, 43, 43, 0.14)"
                    className="border border-white/10 bg-[#0B0B0E]"
                  >
                    <div className="px-4 py-3">
                      <p className="font-mono-tabular text-[11px] text-[#767680]">
                        Format &amp; Edition
                      </p>
                      <p className="text-xs font-medium text-white mt-1 truncate">
                        {formatReleaseTypeLabel(latestRelease.releaseType)} ·{' '}
                        {latestRelease.totalTracks} Track
                        {latestRelease.totalTracks === 1 ? '' : 's'}
                      </p>
                    </div>
                  </SpotlightCard>
                  <SpotlightCard
                    spotlightColor="rgba(217, 43, 43, 0.14)"
                    className="border border-white/10 bg-[#0B0B0E]"
                  >
                    <div className="px-4 py-3">
                      <p className="font-mono-tabular text-[11px] text-[#767680]">
                        Listening Format
                      </p>
                      <p className="text-xs font-medium text-white mt-1 truncate">
                        Master Stereo · Streaming on Spotify
                      </p>
                    </div>
                  </SpotlightCard>
                </div>
              </AnimatedContent>
            </div>
          </ParallaxLayer>
        </div>
      </div>
    </section>
  );
}

export function MusicCollectionSection({
  releases,
  onInspectRelease,
}: {
  releases: ReleaseRecord[];
  onInspectRelease: (release: ReleaseRecord) => void;
}) {
  const { playTrack, addToQueue, currentItem, isPlaying, queue } =
    useAudioPlayer();
  const { capability } = useSmoothScroll();
  const sectionRef = useRef<HTMLElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const grid = gridRef.current;
    if (!section || !grid || !capability.smoothWheel) return;

    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>('[data-music-plate]', grid);
      if (cards.length > 0) {
        gsap.fromTo(
          cards,
          { y: 20, opacity: 0.25 },
          {
            y: 0,
            opacity: 1,
            duration: 0.68,
            stagger: 0.07,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: grid,
              start: 'top 90%',
              once: true,
            },
          },
        );
      }

      if (
        capability.allowParallax &&
        capability.parallaxMultiplier > 0 &&
        window.innerWidth >= 1024
      ) {
        const mult = capability.parallaxMultiplier;
        const leftCards = gsap.utils.toArray<HTMLElement>('[data-music-col="0"]', grid);
        const midCards = gsap.utils.toArray<HTMLElement>('[data-music-col="1"]', grid);
        const rightCards = gsap.utils.toArray<HTMLElement>('[data-music-col="2"]', grid);

        leftCards.forEach((el) => {
          gsap.fromTo(
            el,
            { y: 12 * mult },
            {
              y: -12 * mult,
              ease: 'none',
              scrollTrigger: {
                trigger: grid,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.65,
              },
            },
          );
        });
        midCards.forEach((el) => {
          gsap.fromTo(
            el,
            { y: 30 * mult },
            {
              y: -26 * mult,
              ease: 'none',
              scrollTrigger: {
                trigger: grid,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.65,
              },
            },
          );
        });
        rightCards.forEach((el) => {
          gsap.fromTo(
            el,
            { y: -10 * mult },
            {
              y: 16 * mult,
              ease: 'none',
              scrollTrigger: {
                trigger: grid,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.65,
              },
            },
          );
        });
      }
    }, section);

    return () => ctx.revert();
  }, [capability.allowParallax, capability.parallaxMultiplier, capability.smoothWheel, releases.length]);

  return (
    <section
      ref={sectionRef}
      id="music"
      className="relative z-10 py-20 sm:py-28 border-t border-white/10 bg-[#08080A] overflow-x-clip"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <ParallaxLayer xRange={[-16, 16]} minWidth={1024}>
            <p className="font-mono-tabular text-xs text-[#D92B2B] mb-2">
              02 · Selected Discography
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white text-balance">
              <BlurText text="Music Releases & Club Mixes" />
            </h2>
          </ParallaxLayer>
          <ParallaxLayer xRange={[16, -16]} minWidth={1024}>
            <p className="text-sm text-[#9898A2] max-w-md">
              Studio singles, EPs, and club mixes from Manuel Tejada. Select
              any cover to view release notes or launch a 15-second preview.
            </p>
          </ParallaxLayer>
        </div>

        {/* Editorial Gallery Plates */}
        <div
          ref={gridRef}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10"
        >
          {releases.map((release, index) => {
            const track = release.tracks[0];
            const isActive =
              track && currentItem?.track.id === track.id && isPlaying;
            const isQueued = track && queue.some((q) => q.track.id === track.id);
            const colIndex = index % 3;

            return (
              <article
                key={release.id}
                data-music-plate
                data-music-col={String(colIndex)}
                className="group flex flex-col justify-between border-t border-white/15 pt-5"
              >
                <div>
                  <TiltedCard
                    rotateAmplitude={6.5}
                    scaleOnHover={1.02}
                    imageParallaxPx={9}
                    spotlightColor="rgba(217, 43, 43, 0.16)"
                    className="mb-5"
                  >
                    <button
                      type="button"
                      onClick={() => onInspectRelease(release)}
                      aria-label={`View release details for ${release.title}`}
                      data-cursor="INSPECT"
                      className="focus-ring-inset relative block w-full aspect-square overflow-hidden border border-white/10 bg-[#060607] cursor-pointer text-left"
                    >
                      <PixelTransition
                        gridSize={6}
                        className="w-full h-full"
                        firstContent={
                          <div className="relative w-full h-full">
                            <ParallaxMediaFrame
                              intensity={0.9}
                              horizontalIntensity={colIndex === 0 ? -0.45 : colIndex === 2 ? 0.45 : 0}
                              className="w-full h-full"
                            >
                              <ArtworkImage
                                src={release.artworkUrl}
                                alt={`${release.title} artwork`}
                                title={release.title}
                                className="w-full h-full object-cover"
                              />
                            </ParallaxMediaFrame>
                            <div className="absolute top-3 left-3 z-10 px-2 py-1 bg-[#060607]/85 border border-white/15 font-mono-tabular text-[11px] text-[#EAEAEA]">
                              {String(index + 1).padStart(2, '0')}
                            </div>
                          </div>
                        }
                        secondContent={
                          <div className="relative w-full h-full overflow-hidden">
                            <div className="w-full h-full tilt-inner-media">
                              <ArtworkImage
                                src={release.artworkUrl}
                                alt={`${release.title} cover detail`}
                                title={release.title}
                                className="w-full h-full object-cover scale-105 brightness-50"
                              />
                            </div>
                            <div className="absolute inset-0 p-5 flex flex-col justify-between bg-gradient-to-t from-[#060607]/90 via-transparent to-[#060607]/60">
                              <div className="flex items-center justify-between font-mono-tabular text-[11px] text-[#D92B2B]">
                                <span>
                                  {formatReleaseTypeLabel(release.releaseType)}
                                </span>
                                <span>{formatPublicReleaseDate(release.releaseDate)}</span>
                              </div>
                              <div>
                                <p className="font-mono-tabular text-[11px] text-[#B4B4BE] mb-1">
                                  Manuel Tejada
                                </p>
                                <p className="font-display text-xl font-bold text-white leading-tight">
                                  {release.title}
                                </p>
                                <p className="font-mono-tabular text-[11px] text-[#9898A2] mt-2">
                                  View Tracklist &amp; Credits
                                </p>
                              </div>
                            </div>
                          </div>
                        }
                      />
                    </button>
                  </TiltedCard>

                  <p className="font-mono-tabular text-xs text-[#9898A2] mb-1.5">
                    {formatReleaseTypeLabel(release.releaseType)} ·{' '}
                    {formatPublicReleaseDate(release.releaseDate)}
                    {release.isNew ? ' · New' : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => onInspectRelease(release)}
                    className="text-left cursor-pointer"
                  >
                    <h3 className="font-display text-2xl font-bold text-white group-hover:text-[#D92B2B] transition-colors mb-1.5">
                      {release.title}
                    </h3>
                  </button>
                  {track && (
                    <p className="font-mono-tabular text-xs text-[#767680] mb-4">
                      {formatDurationMs(track.durationMs)} ·{' '}
                      {track.previewUrl
                        ? '15s preview ready'
                        : 'Full stream on Spotify'}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {track ? (
                      <>
                        <button
                          type="button"
                          onClick={() => playTrack(track, release)}
                          data-cursor="PLAY"
                          className={`ui-press inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium cursor-pointer whitespace-nowrap ${
                            isActive
                              ? 'bg-[#D92B2B] text-white'
                              : 'bg-white/10 text-white hover:bg-[#D92B2B]'
                          }`}
                        >
                          {isActive ? (
                            <EqualizerBars active bars={3} barClassName="bg-white" />
                          ) : (
                            <Play className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{isActive ? 'Playing' : 'Preview 15s'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => addToQueue(track, release)}
                          disabled={Boolean(isQueued)}
                          aria-label={`Add ${track.title} to queue`}
                          className="ui-press p-2 border border-white/10 text-[#9898A2] hover:text-white hover:border-white/30 cursor-pointer disabled:opacity-40"
                        >
                          <ListPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </>
                    ) : (
                      <span className="text-xs text-[#767680]">
                        Tracklist pending
                      </span>
                    )}
                  </div>

                  <a
                    href={release.spotifyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group ui-press ui-link-underline inline-flex items-center gap-1 text-xs text-[#9898A2] hover:text-white whitespace-nowrap"
                  >
                    <span>Spotify</span>
                    <ExternalLink className="w-3 h-3 ui-icon-nudge-tr" aria-hidden="true" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function AudioPreviewsSection({
  releases,
}: {
  releases: ReleaseRecord[];
}) {
  const { playTrack, addToQueue, currentItem, isPlaying, queue } =
    useAudioPlayer();
  const { capability } = useSmoothScroll();
  const sectionRef = useRef<HTMLElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const tracksWithRelease = releases.flatMap((rel) =>
    rel.tracks.map((track) => ({ track, release: rel })),
  );

  useEffect(() => {
    const section = sectionRef.current;
    const list = listRef.current;
    if (!section || !list || !capability.smoothWheel) return;

    const ctx = gsap.context(() => {
      const rows = gsap.utils.toArray<HTMLElement>(
        '[data-testid="preview-track-row"]',
        list,
      );
      if (rows.length > 0) {
        gsap.fromTo(
          rows,
          { x: -14, opacity: 0.25 },
          {
            x: 0,
            opacity: 1,
            duration: 0.52,
            stagger: 0.05,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: list,
              start: 'top 90%',
              once: true,
            },
          },
        );
      }
    }, section);

    return () => ctx.revert();
  }, [capability.smoothWheel, tracksWithRelease.length]);

  return (
    <section
      ref={sectionRef}
      id="previews"
      className="relative z-10 py-20 sm:py-28 border-t border-white/10 bg-[#060607] overflow-x-clip"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <ParallaxLayer xRange={[-14, 14]} minWidth={1024}>
            <p className="font-mono-tabular text-xs text-[#D92B2B] mb-2">
              <DecryptedText text="04 · Listening Room" animateOn="view" />
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
              <BlurText text="15-Second Audio Previews" />
            </h2>
          </ParallaxLayer>
          <ParallaxLayer xRange={[14, -14]} minWidth={1024}>
            <p className="text-sm text-[#9898A2] max-w-md">
              Stream 15-second master excerpts across Manuel Tejada&apos;s
              releases with waveform scrubbing and queue playback.
            </p>
          </ParallaxLayer>
        </div>

        <div
          ref={listRef}
          className="border-t border-white/10 divide-y divide-white/10"
        >
          {tracksWithRelease.map(({ track, release }, idx) => {
            const isSelected = currentItem?.track.id === track.id;
            const isThisPlaying = isSelected && isPlaying;
            const isQueued = queue.some((q) => q.track.id === track.id);

            return (
              <div
                key={track.id}
                data-testid="preview-track-row"
                className={`py-4 px-3 sm:px-4 flex flex-wrap items-center justify-between gap-4 transition-colors ${
                  isSelected ? 'bg-[#141418]' : 'hover:bg-[#0D0D10]'
                }`}
              >
                <div className="flex items-center gap-4 min-w-0 flex-1">
                  <span className="font-mono-tabular text-xs text-[#767680] w-6 shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <TiltedCard
                    rotateAmplitude={6}
                    scaleOnHover={1.04}
                    imageParallaxPx={4}
                    className="w-12 h-12 shrink-0"
                  >
                    <ParallaxMediaFrame
                      intensity={0.65}
                      className="w-full h-full border border-white/10 bg-[#060607]"
                    >
                      <ArtworkImage
                        src={release.artworkUrl}
                        alt={`${track.title} artwork`}
                        title={track.title}
                        className="w-full h-full object-cover"
                      />
                    </ParallaxMediaFrame>
                  </TiltedCard>
                  <div className="min-w-0">
                    <p className="text-sm sm:text-base font-medium text-white truncate">
                      {track.title}
                    </p>
                    <p className="font-mono-tabular text-xs text-[#9898A2] truncate">
                      {release.title} ·{' '}
                      {formatPublicReleaseDate(release.releaseDate)} ·{' '}
                      {formatDurationMs(track.durationMs)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => addToQueue(track, release)}
                    disabled={isQueued}
                    aria-label={`Add ${track.title} to playback queue`}
                    className="ui-press hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-white/15 text-[#9898A2] hover:text-white cursor-pointer disabled:opacity-40 whitespace-nowrap"
                  >
                    <ListPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isQueued ? 'Queued' : 'Queue'}</span>
                  </button>

                  {track.previewUrl ? (
                    <button
                      type="button"
                      onClick={() => playTrack(track, release)}
                      aria-label={`Play 15-second preview of ${track.title}`}
                      className={`ui-press inline-flex items-center gap-2 px-4 py-2 text-xs font-medium cursor-pointer whitespace-nowrap ${
                        isThisPlaying
                          ? 'bg-[#D92B2B] text-white'
                          : 'bg-white text-[#060607] hover:bg-[#EAEAEA]'
                      }`}
                    >
                      {isThisPlaying ? (
                        <EqualizerBars active bars={3} barClassName="bg-white" />
                      ) : (
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {isThisPlaying ? 'Playing 15s' : 'Play 15s Sample'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => playTrack(track, release)}
                      className="ui-press inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-white/15 text-[#9898A2] hover:text-white cursor-pointer whitespace-nowrap"
                    >
                      <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Listen on Spotify</span>
                    </button>
                  )}

                  <a
                    href={track.spotifyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${track.title} on Spotify`}
                    className="group ui-press p-2 border border-white/15 text-[#9898A2] hover:text-white hover:border-white/40"
                  >
                    <ExternalLink className="w-3.5 h-3.5 ui-icon-nudge-tr" aria-hidden="true" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>

        {/* Clean listening fallback note */}
        <div className="mt-6 flex items-start gap-2.5 text-xs text-[#9898A2]">
          <Music2
            className="w-4 h-4 text-[#D92B2B] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p>
            Tracks without a 15-second sample stream open directly via the
            official Spotify player.
          </p>
        </div>
      </div>
    </section>
  );
}

