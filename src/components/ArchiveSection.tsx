import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowUpRight,
  ExternalLink,
  LayoutGrid,
  List,
  ListPlus,
  Play,
  Search,
  VolumeX,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { useSmoothScroll } from '../context/SmoothScrollContext';
import {
  MOTION_DURATION,
  MOTION_EASE,
  getStaggerDelaySec,
} from '../shared/motionSystem';
import {
  filterReleases,
  formatDurationMs,
  formatPublicReleaseDate,
  formatReleaseTypeLabel,
} from '../shared/releaseLogic';
import type { ReleaseRecord, ReleaseType } from '../shared/types';
import { ArtworkImage } from './ArtworkImage';
import { ParallaxMediaFrame } from './Parallax';
import { TiltedCard } from './reactbits/Interactions';
import { BlurText, DecryptedText } from './reactbits/TextAnimations';
import { EqualizerBars, SegmentedControl } from './ui/MotionPrimitives';

interface ArchiveSectionProps {
  releases: ReleaseRecord[];
  onInspectRelease: (release: ReleaseRecord) => void;
}

export function ArchiveSection({
  releases,
  onInspectRelease,
}: ArchiveSectionProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | ReleaseType>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'ledger' | 'grid'>('ledger');
  const prefersReduced = Boolean(useReducedMotion());
  const { playTrack, addToQueue, currentItem, isPlaying, queue } =
    useAudioPlayer();
  const { refreshScrollTriggers } = useSmoothScroll();
  const sectionRef = useRef<HTMLElement | null>(null);

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    for (const r of releases) {
      const y = r.releaseDate.slice(0, 4);
      if (/^\d{4}$/.test(y)) years.add(y);
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [releases]);

  const filtered = useMemo(
    () =>
      filterReleases(releases, {
        type: typeFilter,
        year: yearFilter,
        query: searchQuery,
      }),
    [releases, typeFilter, yearFilter, searchQuery],
  );

  // Recalculate Lenis & ScrollTrigger page bounds whenever archive height changes
  useEffect(() => {
    refreshScrollTriggers();
  }, [filtered.length, viewMode, refreshScrollTriggers]);

  const resetFilters = () => {
    setTypeFilter('all');
    setYearFilter('all');
    setSearchQuery('');
  };

  return (
    <section
      ref={sectionRef}
      id="archive"
      className="relative z-10 py-20 sm:py-28 border-t border-white/10 bg-[#08080A] overflow-x-clip"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <p className="font-mono-tabular text-xs text-[#D92B2B] mb-2">
              <DecryptedText text="11 · Complete Discography" animateOn="view" />
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white text-balance">
              <BlurText text="Chronological Release Archive" />
            </h2>
          </div>

          {/* Interactive Filters, Search & View Mode */}
          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
            {/* Release Type Tabs */}
            <SegmentedControl
              layoutId="archive-format-tab"
              ariaLabel="Filter releases by format"
              size="sm"
              value={typeFilter}
              onChange={setTypeFilter}
              options={[
                { id: 'all', label: 'All' },
                { id: 'album', label: 'Albums' },
                { id: 'single', label: 'Singles' },
                { id: 'ep', label: 'EPs' },
                { id: 'collaboration', label: 'Collabs' },
              ]}
            />

            {/* Year Select */}
            <div>
              <label htmlFor="archive-year-select" className="sr-only">
                Filter by release year
              </label>
              <select
                id="archive-year-select"
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="bg-[#0D0D10] border border-white/15 px-3 py-2 text-xs font-mono-tabular text-[#EAEAEA] focus:outline-none focus:border-[#D92B2B] cursor-pointer"
              >
                <option value="all">All Years</option>
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            {/* Search Input */}
            <div className="relative flex-1 min-w-[180px] sm:flex-initial">
              <Search
                className="w-3.5 h-3.5 text-[#9898A2] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="archive-search-input" className="sr-only">
                Search releases or tracks
              </label>
              <input
                id="archive-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title or track..."
                className="bg-[#0D0D10] border border-white/15 pl-9 pr-3 py-2 text-xs text-white placeholder:text-[#767680] focus:outline-none focus:border-[#D92B2B] w-full sm:w-56"
              />
            </div>

            {/* View Toggle */}
            <div
              role="group"
              aria-label="Archive layout mode"
              className="flex items-center border border-white/15 bg-[#0D0D10]"
            >
              <button
                type="button"
                onClick={() => setViewMode('ledger')}
                aria-label="Ledger view"
                aria-pressed={viewMode === 'ledger'}
                className={`ui-press p-2 cursor-pointer ${
                  viewMode === 'ledger'
                    ? 'bg-white text-[#060607]'
                    : 'text-[#9898A2] hover:text-white'
                }`}
              >
                <List className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Artwork grid view"
                aria-pressed={viewMode === 'grid'}
                className={`ui-press p-2 cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white text-[#060607]'
                    : 'text-[#9898A2] hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false}>
        {filtered.length === 0 ? (
          <motion.div
            key="archive-empty"
            initial={prefersReduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASE.expoOut }}
            className="border border-white/10 bg-[#0D0D10] p-12 text-center"
          >
            <p className="font-display text-xl text-white mb-2">
              No Releases Match Current Filters
            </p>
            <p className="text-sm text-[#9898A2] mb-6">
              Adjust your format, year, or search query to browse Manuel
              Tejada&apos;s discography.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="ui-press px-4 py-2 text-xs font-medium bg-white text-[#060607] hover:bg-[#EAEAEA] cursor-pointer"
            >
              Reset Filters
            </button>
          </motion.div>
        ) : viewMode === 'grid' ? (
          <motion.div
            key="archive-grid"
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASE.expoOut }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {filtered.map((release, idx) => {
              const primaryTrack = release.tracks[0];
              const isPlayingThis =
                primaryTrack &&
                currentItem?.track.id === primaryTrack.id &&
                isPlaying;
              return (
                <motion.article
                  key={release.id}
                  data-testid="archive-release-row"
                  initial={prefersReduced ? false : { opacity: 0.35, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: MOTION_DURATION.fast,
                    delay: prefersReduced ? 0 : getStaggerDelaySec(idx, 0.03, 0.22),
                    ease: MOTION_EASE.expoOut,
                  }}
                  className="group border border-white/10 hover:border-white/25 transition-colors bg-[#0D0D10] flex flex-col justify-between"
                >
                  <div>
                    <TiltedCard
                      rotateAmplitude={6.5}
                      scaleOnHover={1.02}
                      imageParallaxPx={8}
                      spotlightColor="rgba(217, 43, 43, 0.16)"
                    >
                      <button
                        type="button"
                        onClick={() => onInspectRelease(release)}
                        aria-label={`Inspect release details for ${release.title}`}
                        data-cursor="INSPECT"
                        className="focus-ring-inset block w-full aspect-square overflow-hidden border-b border-white/10 bg-[#060607] cursor-pointer"
                      >
                        <ParallaxMediaFrame intensity={0.8} className="w-full h-full">
                          <ArtworkImage
                            src={release.artworkUrl}
                            alt={`${release.title} cover art`}
                            title={release.title}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                          />
                        </ParallaxMediaFrame>
                      </button>
                    </TiltedCard>
                    <div className="p-5">
                      <p className="font-mono-tabular text-xs text-[#9898A2] mb-1.5">
                        {String(filtered.length - idx).padStart(2, '0')} ·{' '}
                        {formatReleaseTypeLabel(release.releaseType)} ·{' '}
                        {formatPublicReleaseDate(release.releaseDate)}
                      </p>
                      <h3 className="font-display text-xl font-bold text-white mb-1">
                        {release.title}
                      </h3>
                    </div>
                  </div>
                  <div className="px-5 pb-5 flex items-center justify-between gap-3">
                    {primaryTrack && (
                      <button
                        type="button"
                        onClick={() => playTrack(primaryTrack, release)}
                        className={`ui-press inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium cursor-pointer ${
                          isPlayingThis
                            ? 'bg-[#D92B2B] text-white'
                            : 'bg-white/10 text-white hover:bg-[#D92B2B]'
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
                      className="group/btn ui-press inline-flex items-center gap-1 text-xs text-[#9898A2] hover:text-white cursor-pointer"
                    >
                      <span>Details</span>
                      <ArrowUpRight className="w-3.5 h-3.5 ui-icon-nudge-tr" aria-hidden="true" />
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </motion.div>
        ) : (
          <motion.div
            key="archive-ledger"
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASE.expoOut }}
            className="divide-y divide-white/10 border-t border-b border-white/10"
          >
            {filtered.map((release, idx) => {
              const entryNum = String(filtered.length - idx).padStart(2, '0');
              return (
                <motion.article
                  key={release.id}
                  data-testid="archive-release-row"
                  initial={prefersReduced ? false : { opacity: 0.35, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: MOTION_DURATION.fast,
                    delay: prefersReduced ? 0 : getStaggerDelaySec(idx, 0.03, 0.22),
                    ease: MOTION_EASE.expoOut,
                  }}
                  className="py-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-start"
                >
                  {/* Artwork */}
                  <div className="md:col-span-2">
                    <TiltedCard
                      rotateAmplitude={6.5}
                      scaleOnHover={1.025}
                      imageParallaxPx={6}
                      className="w-28 md:w-full max-w-[160px]"
                    >
                      <button
                        type="button"
                        onClick={() => onInspectRelease(release)}
                        aria-label={`Inspect release details for ${release.title}`}
                        data-cursor="INSPECT"
                        className="focus-ring-inset block aspect-square w-full border border-white/10 bg-[#141418] overflow-hidden cursor-pointer"
                      >
                        <ParallaxMediaFrame intensity={0.65} className="w-full h-full">
                          <ArtworkImage
                            src={release.artworkUrl}
                            alt={`${release.title} cover art`}
                            title={release.title}
                            className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-500"
                          />
                        </ParallaxMediaFrame>
                      </button>
                    </TiltedCard>
                  </div>

                  {/* Release Metadata & Tracklist */}
                  <div className="md:col-span-7 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-xs text-[#9898A2] mb-2">
                      <span>{entryNum}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatReleaseTypeLabel(release.releaseType)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {formatPublicReleaseDate(release.releaseDate)}
                      </span>
                      {release.isNew && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#D92B2B] font-medium">
                            New Release
                          </span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onInspectRelease(release)}
                      className="text-left cursor-pointer group"
                    >
                      <h3 className="font-display text-2xl font-bold text-white group-hover:text-[#D92B2B] transition-colors mb-4">
                        {release.title}
                      </h3>
                    </button>

                    <div className="space-y-2">
                      {release.tracks.map((track) => {
                        const isCurrent =
                          currentItem?.track.id === track.id && isPlaying;
                        const isQueued = queue.some(
                          (q) => q.track.id === track.id,
                        );
                        return (
                          <div
                            key={track.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-2 px-3 bg-[#0D0D10] border border-white/5"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="font-mono-tabular text-xs text-[#767680] w-5 shrink-0">
                                {String(track.trackNumber).padStart(2, '0')}
                              </span>
                              <span className="text-sm text-[#EAEAEA] truncate">
                                {track.title}
                              </span>
                              <span className="font-mono-tabular text-xs text-[#767680] shrink-0">
                                {formatDurationMs(track.durationMs)}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => addToQueue(track, release)}
                                disabled={isQueued}
                                aria-label={`Add ${track.title} to queue`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-white/10 text-[#9898A2] hover:text-white cursor-pointer disabled:opacity-40"
                              >
                                <ListPlus
                                  className="w-3 h-3"
                                  aria-hidden="true"
                                />
                                <span>{isQueued ? 'Queued' : 'Queue'}</span>
                              </button>

                              {track.previewUrl ? (
                                <button
                                  type="button"
                                  onClick={() => playTrack(track, release)}
                                  className={`ui-press inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                                    isCurrent
                                      ? 'bg-[#D92B2B] text-white'
                                      : 'bg-white/10 text-white hover:bg-[#D92B2B]'
                                  }`}
                                >
                                  {isCurrent ? (
                                    <EqualizerBars active bars={3} barClassName="bg-white" />
                                  ) : (
                                    <Play
                                      className="w-3 h-3"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span>
                                    {isCurrent ? 'Playing 15s' : '15s Preview'}
                                  </span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => playTrack(track, release)}
                                  className="ui-press inline-flex items-center gap-1.5 px-3 py-1 text-xs text-[#9898A2] border border-white/10 hover:text-white cursor-pointer whitespace-nowrap"
                                >
                                  <VolumeX
                                    className="w-3 h-3"
                                    aria-hidden="true"
                                  />
                                  <span>Spotify Only</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* External & Inspect Actions */}
                  <div className="md:col-span-3 flex flex-wrap md:justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => onInspectRelease(release)}
                      className="group ui-press inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-white/15 text-[#EAEAEA] hover:border-white/40 cursor-pointer whitespace-nowrap"
                    >
                      <span>Details</span>
                      <ArrowUpRight className="w-3.5 h-3.5 ui-icon-nudge-tr" aria-hidden="true" />
                    </button>
                    <a
                      href={release.spotifyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group ui-press inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-white/20 text-white hover:border-[#D92B2B] hover:text-[#D92B2B] whitespace-nowrap"
                    >
                      <span>Spotify</span>
                      <ExternalLink className="w-3.5 h-3.5 ui-icon-nudge-tr" aria-hidden="true" />
                    </a>
                  </div>
                </motion.article>
              );
            })}
          </motion.div>
        )}
        </AnimatePresence>
      </div>
    </section>
  );
}
