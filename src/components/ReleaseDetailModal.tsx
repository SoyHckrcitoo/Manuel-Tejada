import { ExternalLink, ListPlus, Music2, Play, VolumeX, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect } from 'react';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { useSmoothScroll } from '../context/SmoothScrollContext';
import {
  MOTION_DURATION,
  MOTION_EASE,
  getStaggerDelaySec,
} from '../shared/motionSystem';
import {
  formatDurationMs,
  formatPublicReleaseDate,
  formatReleaseTypeLabel,
} from '../shared/releaseLogic';
import type { ReleaseRecord } from '../shared/types';
import { ArtworkImage } from './ArtworkImage';
import { EditorialDialog, EqualizerBars } from './ui/MotionPrimitives';

interface ReleaseDetailModalProps {
  release: ReleaseRecord | null;
  onClose: () => void;
}

export function ReleaseDetailModal({
  release,
  onClose,
}: ReleaseDetailModalProps) {
  const prefersReduced = Boolean(useReducedMotion());
  const { playTrack, addToQueue, currentItem, isPlaying, queue } =
    useAudioPlayer();
  const { setScrollLocked } = useSmoothScroll();

  useEffect(() => {
    setScrollLocked(Boolean(release));
    return () => setScrollLocked(false);
  }, [release, setScrollLocked]);

  useEffect(() => {
    if (!release) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [release, onClose]);

  return (
    <EditorialDialog
      open={Boolean(release)}
      onClose={onClose}
      ariaLabelledBy="release-modal-title"
      testId="release-detail-modal"
    >
      {release && (
        <>
          <div className="flex items-center justify-between px-5 sm:px-8 py-4 border-b border-white/10">
            <p className="font-mono-tabular text-xs text-[#D92B2B]">
              Release Notes · {formatReleaseTypeLabel(release.releaseType)}
            </p>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close release details"
              className="p-2 text-[#9898A2] hover:text-white border border-white/10 hover:border-white/30 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="p-5 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8">
            <div className="md:col-span-5">
              <div className="aspect-square w-full border border-white/15 bg-[#060607] overflow-hidden">
                <ArtworkImage
                  src={release.artworkUrl}
                  alt={`${release.title} cover artwork`}
                  title={release.title}
                />
              </div>

              <div className="mt-4 space-y-2 border-t border-white/10 pt-4 font-mono-tabular text-xs text-[#9898A2]">
                <p>
                  Released:{' '}
                  <span className="text-white">
                    {formatPublicReleaseDate(release.releaseDate)}
                  </span>
                </p>
                <p>
                  Tracks:{' '}
                  <span className="text-white">{release.totalTracks}</span>
                </p>
                <p className="flex items-start gap-1.5 text-[11px] text-[#767680] pt-1">
                  <Music2
                    className="w-3.5 h-3.5 text-[#D92B2B] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>Manuel Tejada · Official Studio Edition</span>
                </p>
              </div>
            </div>

            <div className="md:col-span-7 flex flex-col justify-between gap-6 min-w-0">
              <div>
                <h2
                  id="release-modal-title"
                  className="font-display text-2xl sm:text-4xl font-bold text-white mb-2 text-balance"
                >
                  {release.title}
                </h2>
                <p className="font-mono-tabular text-xs text-[#9898A2] mb-4">
                  {formatReleaseTypeLabel(release.releaseType)} ·{' '}
                  {formatPublicReleaseDate(release.releaseDate)}
                </p>

                {release.description && (
                  <p className="text-sm text-[#B4B4BE] leading-relaxed mb-5">
                    {release.description}
                  </p>
                )}

                <p className="font-mono-tabular text-xs text-[#9898A2] pb-2 border-b border-white/10">
                  Tracklist ({release.tracks.length})
                </p>

                <div className="divide-y divide-white/10 max-h-72 overflow-y-auto">
                  {release.tracks.map((track, idx) => {
                    const isCurrent =
                      currentItem?.track.id === track.id && isPlaying;
                    const queued = queue.some((q) => q.track.id === track.id);
                    return (
                      <motion.div
                        key={track.id}
                        initial={prefersReduced ? false : { opacity: 0.25, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: MOTION_DURATION.fast,
                          delay: prefersReduced ? 0 : getStaggerDelaySec(idx, 0.03, 0.2),
                          ease: MOTION_EASE.expoOut,
                        }}
                        className="py-3 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-white truncate">
                            {String(track.trackNumber).padStart(2, '0')} ·{' '}
                            {track.title}
                          </p>
                          <p className="font-mono-tabular text-xs text-[#767680]">
                            {formatDurationMs(track.durationMs)} ·{' '}
                            {track.previewUrl
                              ? 'Audio Preview'
                              : 'Full Stream on Spotify'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => playTrack(track, release)}
                            className={`ui-press inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                              isCurrent
                                ? 'bg-[#D92B2B] text-white'
                                : 'bg-white text-[#060607] hover:bg-[#EAEAEA]'
                            }`}
                          >
                            {isCurrent ? (
                              <EqualizerBars active bars={3} barClassName="bg-white" />
                            ) : track.previewUrl ? (
                              <Play className="w-3 h-3" aria-hidden="true" />
                            ) : (
                              <VolumeX className="w-3 h-3" aria-hidden="true" />
                            )}
                            <span>
                              {track.previewUrl
                                ? isCurrent
                                  ? 'Playing'
                                  : 'Play 15s'
                                : 'Open Embed'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => addToQueue(track, release)}
                            disabled={queued}
                            aria-label={`Add ${track.title} to queue`}
                            className="ui-press inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-white/15 text-[#9898A2] hover:text-white cursor-pointer disabled:opacity-45"
                          >
                            <ListPlus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{queued ? 'Queued' : 'Queue'}</span>
                          </button>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={release.spotifyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group ui-press inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222]"
                  >
                    <span>Listen on Spotify</span>
                    <ExternalLink className="w-3.5 h-3.5 ui-icon-nudge-tr" aria-hidden="true" />
                  </a>
                  {release.externalLinks?.map((extLink, idx) => (
                    <a
                      key={`${extLink.url}-${idx}`}
                      href={extLink.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group ui-press inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border border-white/20 text-[#EAEAEA] hover:border-white/50"
                    >
                      <span>{extLink.label}</span>
                      <ExternalLink className="w-3 h-3 ui-icon-nudge-tr" aria-hidden="true" />
                    </a>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="ui-press px-4 py-2.5 text-xs font-medium border border-white/15 text-[#EAEAEA] hover:border-white/40 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </EditorialDialog>
  );
}
