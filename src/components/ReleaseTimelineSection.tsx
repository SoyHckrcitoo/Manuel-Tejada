import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight, ExternalLink, Play } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { useSmoothScroll } from '../context/SmoothScrollContext';
import { MOTION_DURATION, MOTION_EASE } from '../shared/motionSystem';
import {
  formatPublicReleaseDate,
  formatReleaseTypeLabel,
  groupReleasesByYear,
} from '../shared/releaseLogic';
import type { ReleaseRecord } from '../shared/types';
import { ArtworkImage } from './ArtworkImage';
import { MouseDepthLayer, ParallaxLayer, ParallaxMediaFrame } from './Parallax';
import { ThreadsBackground } from './reactbits/Atmosphere';
import { TiltedCard } from './reactbits/Interactions';
import { BlurText, DecryptedText } from './reactbits/TextAnimations';
import { EqualizerBars, SegmentedControl } from './ui/MotionPrimitives';

gsap.registerPlugin(ScrollTrigger);

interface ReleaseTimelineSectionProps {
  releases: ReleaseRecord[];
  onInspectRelease: (release: ReleaseRecord) => void;
}

export function ReleaseTimelineSection({
  releases,
  onInspectRelease,
}: ReleaseTimelineSectionProps) {
  const prefersReduced = Boolean(useReducedMotion());
  const yearGroups = useMemo(() => groupReleasesByYear(releases), [releases]);
  const [selectedYear, setSelectedYear] = useState<string>(
    () => yearGroups[0]?.year || '2026',
  );
  const { playTrack, currentItem, isPlaying } = useAudioPlayer();
  const { capability, refreshScrollTriggers } = useSmoothScroll();
  const sectionRef = useRef<HTMLElement | null>(null);
  const trackListRef = useRef<HTMLDivElement | null>(null);
  const spineRef = useRef<HTMLDivElement | null>(null);

  const activeGroup =
    yearGroups.find((g) => g.year === selectedYear) ?? yearGroups[0];
  const activeYear = activeGroup?.year ?? selectedYear;

  useEffect(() => {
    const section = sectionRef.current;
    const list = trackListRef.current;
    const spine = spineRef.current;
    if (!section || !list || !capability.smoothWheel) return;

    const ctx = gsap.context(() => {
      if (spine) {
        gsap.fromTo(
          spine,
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: list,
              start: 'top 76%',
              end: 'bottom 68%',
              scrub: 0.45,
            },
          },
        );
      }

      const rows = gsap.utils.toArray<HTMLElement>('[data-timeline-row]', list);
      if (rows.length > 0) {
        gsap.fromTo(
          rows,
          { y: 14, opacity: 0.25 },
          {
            y: 0,
            opacity: 1,
            duration: 0.5,
            stagger: 0.06,
            ease: 'power3.out',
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
  }, [activeYear, capability.smoothWheel]);

  if (yearGroups.length === 0 || !activeGroup) {
    return null;
  }

  return (
    <section
      ref={sectionRef}
      id="timeline"
      data-testid="release-timeline"
      className="relative z-10 py-20 sm:py-28 border-t border-white/10 bg-[#060607] overflow-hidden"
    >
      <ParallaxLayer
        yRange={[-28, 28]}
        className="absolute inset-0 pointer-events-none"
      >
        <MouseDepthLayer depth={-0.65} maxShiftPx={20} className="w-full h-full">
          <ThreadsBackground className="opacity-55" enableMouseInteraction />
        </MouseDepthLayer>
      </ParallaxLayer>
      <div className="max-w-7xl mx-auto px-4 sm:px-8 relative z-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="font-mono-tabular text-xs text-[#D92B2B] mb-2">
              <DecryptedText
                text="03 · Release Chronology"
                animateOn="view"
                speed={16}
                maxIterations={4}
              />
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white text-balance">
              <BlurText text="Interactive Release Timeline" />
            </h2>
          </div>

          <SegmentedControl
            layoutId="timeline-year-tab"
            ariaLabel="Filter release timeline by year"
            value={activeYear}
            onChange={(year) => {
              setSelectedYear(year);
              refreshScrollTriggers();
            }}
            options={yearGroups.map((group) => ({
              id: group.year,
              label: group.year,
              meta: `(${group.releases.length})`,
            }))}
          />
        </div>

        {/* Vertical Architectural Timeline with Scrubbed Crimson Spine */}
        <div
          ref={trackListRef}
          className="relative border-l border-white/15 pl-6 sm:pl-10 space-y-8"
        >
          <div
            ref={spineRef}
            aria-hidden="true"
            className="absolute -left-px top-0 bottom-0 w-px bg-[#D92B2B] origin-top will-change-transform"
          />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeYear}
              initial={prefersReduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASE.expoOut }}
              className="space-y-8"
            >
              {activeGroup.releases.map((release, idx) => {
                const track = release.tracks[0];
                const isPlayingThis =
                  track && currentItem?.track.id === track.id && isPlaying;

                return (
                  <div
                    key={release.id}
                    data-timeline-row
                    className="relative grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-8 items-center pb-8 border-b border-white/10 last:border-b-0"
                  >
                    {/* Node Marker */}
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[29px] sm:-left-[45px] top-6 w-2.5 h-2.5 border border-[#060607] transition-transform duration-300 ${
                        isPlayingThis ? 'bg-white scale-125' : 'bg-[#D92B2B]'
                      }`}
                    />

                    <div className="md:col-span-2">
                      <p className="font-mono-tabular text-xs text-[#D92B2B]">
                        {formatPublicReleaseDate(release.releaseDate)}
                      </p>
                      <p className="font-mono-tabular text-[11px] text-[#767680] mt-1">
                        {String(idx + 1).padStart(2, '0')} ·{' '}
                        {formatReleaseTypeLabel(release.releaseType)}
                      </p>
                    </div>

                    <div className="md:col-span-2">
                      <TiltedCard
                        rotateAmplitude={7}
                        scaleOnHover={1.03}
                        imageParallaxPx={5}
                        className="w-24 h-24 sm:w-28 sm:h-28"
                      >
                        <button
                          type="button"
                          onClick={() => onInspectRelease(release)}
                          aria-label={`Inspect release details for ${release.title}`}
                          data-cursor="INSPECT"
                          className="focus-ring-inset ui-press block w-full h-full border border-white/15 bg-[#0D0D10] overflow-hidden cursor-pointer"
                        >
                          <ParallaxMediaFrame intensity={0.85} className="w-full h-full">
                            <ArtworkImage
                              src={release.artworkUrl}
                              alt={`${release.title} timeline cover`}
                              title={release.title}
                              className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                            />
                          </ParallaxMediaFrame>
                        </button>
                      </TiltedCard>
                    </div>

                    <div className="md:col-span-5 min-w-0">
                      <button
                        type="button"
                        onClick={() => onInspectRelease(release)}
                        className="text-left cursor-pointer group"
                      >
                        <h3 className="font-display text-2xl font-bold text-white group-hover:text-[#D92B2B] transition-colors">
                          {release.title}
                        </h3>
                      </button>
                      <p className="font-mono-tabular text-xs text-[#9898A2] mt-1">
                        {formatReleaseTypeLabel(release.releaseType)} ·{' '}
                        {release.totalTracks} track
                        {release.totalTracks === 1 ? '' : 's'}
                      </p>
                    </div>

                    <div className="md:col-span-3 flex flex-wrap md:justify-end items-center gap-2.5">
                      {track && (
                        <button
                          type="button"
                          onClick={() => playTrack(track, release)}
                          className={`ui-press inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium cursor-pointer whitespace-nowrap ${
                            isPlayingThis
                              ? 'bg-[#D92B2B] text-white'
                              : 'bg-white text-[#060607] hover:bg-[#EAEAEA]'
                          }`}
                        >
                          {isPlayingThis ? (
                            <EqualizerBars active bars={3} barClassName="bg-white" />
                          ) : (
                            <Play className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{isPlayingThis ? 'Playing 15s' : 'Play 15s'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onInspectRelease(release)}
                        aria-label={`Inspect ${release.title}`}
                        className="group ui-press p-2 border border-white/15 text-[#9898A2] hover:text-white hover:border-white/35 cursor-pointer"
                      >
                        <ArrowUpRight className="w-4 h-4 ui-icon-nudge-tr" aria-hidden="true" />
                      </button>
                      <a
                        href={release.spotifyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${release.title} on Spotify`}
                        className="group ui-press p-2 border border-white/15 text-[#9898A2] hover:text-white hover:border-white/35"
                      >
                        <ExternalLink className="w-4 h-4 ui-icon-nudge-tr" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
