import {
  ExternalLink as ExternalLinkIcon,
  History,
  ListMusic,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import {
  MOTION_DURATION,
  MOTION_EASE,
  createDockVariants,
} from '../shared/motionSystem';
import { PREVIEW_DURATION_LIMIT_SEC } from '../shared/types';
import { ArtworkImage } from './ArtworkImage';
import { EqualizerBars, SegmentedControl } from './ui/MotionPrimitives';

function generateTrackWaveformSeed(trackId: string, bars = 56): number[] {
  let hash = 2166136261;
  for (let i = 0; i < trackId.length; i++) {
    hash ^= trackId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const vals: number[] = [];
  for (let i = 0; i < bars; i++) {
    hash ^= i + 17;
    hash = Math.imul(hash, 16777619);
    const norm = ((hash >>> 0) % 1000) / 1000;
    const envelope = Math.sin(((i + 1) / (bars + 1)) * Math.PI);
    vals.push(0.22 + (0.28 + norm * 0.5) * (0.45 + envelope * 0.55));
  }
  return vals;
}

export function PersistentPlayer() {
  const prefersReduced = Boolean(useReducedMotion());
  const {
    currentItem,
    isPlaying,
    isLoading,
    currentTime,
    progress,
    volume,
    previewCompleted,
    previewUnavailable,
    audioError,
    queue,
    history,
    audioEnergyRef,
    playTrack,
    togglePlayPause,
    replayPreview,
    stopPlayback,
    seekPreview,
    setVolume,
    removeFromQueue,
    clearQueue,
    playNext,
    playPrevious,
  } = useAudioPlayer();

  const [showEmbedFallback, setShowEmbedFallback] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'none' | 'queue' | 'history'>('none');
  const waveformCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingWaveformRef = useRef(false);
  const dockVariants = createDockVariants(prefersReduced, 32);

  const waveformBars = useMemo(
    () =>
      generateTrackWaveformSeed(
        currentItem?.track.id || 'manuel-tejada-default',
        56,
      ),
    [currentItem?.track.id],
  );

  // Animate waveform canvas synced to progress and live audio energy
  useEffect(() => {
    if (!currentItem) return;
    const canvas = waveformCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const drawFrame = (timeMs: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const count = waveformBars.length;
      const step = w / count;
      const barWidth = Math.max(2, step * 0.58);
      const energy = isPlaying ? audioEnergyRef.current || 0.25 : 0;

      for (let i = 0; i < count; i++) {
        const ratio = i / count;
        const ripple =
          isPlaying && !prefersReduced
            ? Math.sin(timeMs * 0.01 + i * 0.45) * energy * 0.35
            : 0;
        const amp = Math.max(0.14, Math.min(1, waveformBars[i] + ripple));
        const barH = amp * (h - 4);
        const x = i * step;
        const y = (h - barH) / 2;

        if (previewUnavailable) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        } else if (ratio <= progress) {
          ctx.fillStyle = '#D92B2B';
        } else {
          ctx.fillStyle = 'rgba(234, 234, 234, 0.24)';
        }
        ctx.fillRect(x, y, barWidth, barH);
      }

      if (isPlaying && !prefersReduced) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(performance.now());
    if (isPlaying && !prefersReduced) {
      rafId = requestAnimationFrame(drawFrame);
    }
    return () => cancelAnimationFrame(rafId);
  }, [audioEnergyRef, currentItem, isPlaying, prefersReduced, previewUnavailable, progress, waveformBars]);

  const seekFromClientX = (canvas: HTMLCanvasElement, clientX: number) => {
    if (previewUnavailable) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.max(
      0,
      Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)),
    );
    seekPreview(ratio * PREVIEW_DURATION_LIMIT_SEC);
  };

  const handleWaveformPointerDown = (
    e: React.PointerEvent<HTMLCanvasElement>,
  ) => {
    if (previewUnavailable) return;
    draggingWaveformRef.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    seekFromClientX(e.currentTarget, e.clientX);
  };

  const handleWaveformPointerMove = (
    e: React.PointerEvent<HTMLCanvasElement>,
  ) => {
    if (!draggingWaveformRef.current || previewUnavailable) return;
    seekFromClientX(e.currentTarget, e.clientX);
  };

  const handleWaveformPointerUp = (
    e: React.PointerEvent<HTMLCanvasElement>,
  ) => {
    if (!draggingWaveformRef.current) return;
    draggingWaveformRef.current = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const handleWaveformKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    if (previewUnavailable) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      seekPreview(currentTime + 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      seekPreview(currentTime - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      seekPreview(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      seekPreview(PREVIEW_DURATION_LIMIT_SEC - 0.1);
    }
  };

  return (
    <AnimatePresence>
      {currentItem && (
        <motion.aside
          key="persistent-player-dock"
          aria-label="Audio Preview Player"
          data-testid="persistent-player"
          data-playing={isPlaying ? 'true' : 'false'}
          data-completed={previewCompleted ? 'true' : 'false'}
          data-unavailable={previewUnavailable ? 'true' : 'false'}
          initial={dockVariants.hidden}
          animate={dockVariants.visible}
          exit={dockVariants.exit}
          className="fixed bottom-0 inset-x-0 z-40 border-t border-white/15 bg-[#08080B] text-[#EAEAEA]"
        >
          {/* Top 15-second scrub progress hairline */}
          <div className="h-[2px] w-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-[#D92B2B] transition-transform duration-100 origin-left"
              style={{ transform: `scaleX(${Math.max(0, Math.min(1, progress))})` }}
            />
          </div>

          {/* Expandable Queue / Playback History Drawer */}
          <AnimatePresence initial={false}>
            {drawerTab !== 'none' && (
              <motion.div
                key="player-drawer-panel"
                data-testid="player-drawer"
                initial={prefersReduced ? false : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={prefersReduced ? undefined : { opacity: 0, height: 0 }}
                transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASE.expoOut }}
                className="overflow-hidden border-b border-white/10 bg-[#0C0C10]"
              >
                <div className="max-w-7xl mx-auto px-4 sm:px-8 py-4">
                  <div className="flex items-center justify-between gap-4 pb-3 mb-3 border-b border-white/10">
                    <SegmentedControl
                      layoutId="player-drawer-tab"
                      ariaLabel="Player queue or history"
                      size="sm"
                      value={drawerTab === 'history' ? 'history' : 'queue'}
                      onChange={(next) => setDrawerTab(next)}
                      options={[
                        { id: 'queue', label: 'Up Next', meta: `(${queue.length})` },
                        { id: 'history', label: 'History', meta: `(${history.length})` },
                      ]}
                    />
                    <div className="flex items-center gap-3">
                      {drawerTab === 'queue' && queue.length > 1 && (
                        <button
                          type="button"
                          onClick={clearQueue}
                          className="ui-press font-mono-tabular text-[11px] text-[#9898A2] hover:text-white underline cursor-pointer"
                        >
                          Clear Queue
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDrawerTab('none')}
                        aria-label="Close drawer"
                        className="ui-press p-1 text-[#9898A2] hover:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="max-h-52 overflow-y-auto divide-y divide-white/5">
                    {(drawerTab === 'queue' ? queue : history).map((item) => {
                      const active = item.track.id === currentItem.track.id;
                      return (
                        <div
                          key={`${drawerTab}-${item.track.id}`}
                          className={`py-2 px-2 flex items-center justify-between gap-3 transition-colors ${
                            active ? 'bg-[#141418]' : 'hover:bg-[#111115]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => playTrack(item.track, item.release)}
                            className="ui-press flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <div className="w-8 h-8 shrink-0 border border-white/10 overflow-hidden bg-[#060607]">
                              <ArtworkImage
                                src={item.release.artworkUrl}
                                alt={item.release.title}
                                title={item.release.title}
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-white truncate flex items-center gap-2">
                                <span className="truncate">{item.track.title}</span>
                                {active && isPlaying && (
                                  <EqualizerBars active bars={3} />
                                )}
                              </p>
                              <p className="font-mono-tabular text-[11px] text-[#9898A2] truncate">
                                {item.release.title} ·{' '}
                                {item.track.previewUrl ? '15s Sample' : 'Spotify Only'}
                              </p>
                            </div>
                          </button>

                          {drawerTab === 'queue' && !active && (
                            <button
                              type="button"
                              onClick={() => removeFromQueue(item.track.id)}
                              aria-label={`Remove ${item.track.title} from queue`}
                              className="ui-press p-1.5 text-[#767680] hover:text-[#F87171] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Spotify Embed Fallback */}
          <AnimatePresence initial={false}>
            {showEmbedFallback && (
              <motion.div
                key="player-embed-fallback"
                initial={prefersReduced ? false : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={prefersReduced ? undefined : { opacity: 0, height: 0 }}
                transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASE.expoOut }}
                className="overflow-hidden border-b border-white/10"
              >
                <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-3 pb-2">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono-tabular text-xs text-[#9898A2]">
                      Official Spotify Track Embed — Full playback via Spotify
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowEmbedFallback(false)}
                      className="ui-press text-xs text-[#9898A2] hover:text-white underline cursor-pointer"
                    >
                      Hide Embed
                    </button>
                  </div>
                  <iframe
                    title={`Spotify Embed: ${currentItem.track.title}`}
                    src={`https://open.spotify.com/embed/track/${encodeURIComponent(currentItem.track.id)}?theme=0`}
                    width="100%"
                    height="80"
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                    loading="lazy"
                    className="border border-white/10 bg-[#060607]"
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Main Compact Player Bar (designed to stay <=84px on mobile) */}
          {(() => {
            const { track, release } = currentItem;
            const elapsedSec = Math.floor(currentTime);
            const remainingSec = Math.max(0, PREVIEW_DURATION_LIMIT_SEC - elapsedSec);
            const formattedTime = `0:${elapsedSec.toString().padStart(2, '0')}`;
            const formattedRemaining = `-0:${remainingSec.toString().padStart(2, '0')}`;

            return (
              <div className="max-w-7xl mx-auto px-3 sm:px-8 py-2.5 sm:py-3 flex items-center justify-between gap-3 sm:gap-5">
                {/* Track Artwork + Metadata with Smooth Track Crossfade */}
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={track.id}
                    initial={prefersReduced ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReduced ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: MOTION_DURATION.micro, ease: MOTION_EASE.expoOut }}
                    className="flex items-center gap-3 min-w-0 flex-1 lg:max-w-[300px]"
                  >
                    <div
                      className={`w-10 h-10 sm:w-12 sm:h-12 shrink-0 border overflow-hidden bg-[#141418] transition-colors duration-300 ${
                        isPlaying ? 'border-[#D92B2B]/70' : 'border-white/15'
                      }`}
                    >
                      <ArtworkImage
                        src={release.artworkUrl}
                        alt={`${release.title} cover artwork`}
                        title={release.title}
                        priority
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <p className="text-xs sm:text-sm font-medium text-white truncate">
                          {track.title}
                        </p>
                        {isPlaying && (
                          <EqualizerBars active bars={3} className="shrink-0" />
                        )}
                      </div>
                      <p className="font-mono-tabular text-[11px] text-[#9898A2] truncate">
                        {release.title}
                        {previewUnavailable
                          ? ' · Spotify Full'
                          : previewCompleted
                            ? ' · 15s Ended'
                            : ` · ${formattedRemaining}`}
                      </p>
                      {audioError && (
                        <p className="text-[11px] text-[#F87171] truncate">{audioError}</p>
                      )}
                    </div>
                  </motion.div>
                </AnimatePresence>

                {/* Center Interactive Waveform + 15s Timeline (Desktop / Tablet) */}
                <div className="hidden lg:flex items-center gap-3 flex-1 min-w-0 max-w-md">
                  <span className="font-mono-tabular text-[11px] text-[#9898A2] w-9 text-right shrink-0">
                    {formattedTime}
                  </span>
                  <canvas
                    ref={waveformCanvasRef}
                    width={320}
                    height={32}
                    role="slider"
                    tabIndex={previewUnavailable ? -1 : 0}
                    aria-label="Interactive 15-second waveform timeline"
                    aria-valuemin={0}
                    aria-valuemax={PREVIEW_DURATION_LIMIT_SEC}
                    aria-valuenow={Number(currentTime.toFixed(1))}
                    aria-valuetext={`${elapsedSec} of ${PREVIEW_DURATION_LIMIT_SEC} seconds`}
                    onPointerDown={handleWaveformPointerDown}
                    onPointerMove={handleWaveformPointerMove}
                    onPointerUp={handleWaveformPointerUp}
                    onPointerCancel={handleWaveformPointerUp}
                    onKeyDown={handleWaveformKeyDown}
                    className={`flex-1 min-w-0 h-8 block touch-none ${
                      previewUnavailable ? 'cursor-default' : 'cursor-pointer'
                    }`}
                  />
                  <span className="font-mono-tabular text-[11px] text-[#D92B2B] w-10 shrink-0">
                    {formattedRemaining}
                  </span>
                </div>

                {/* Transport & Queue Controls */}
                <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={playPrevious}
                    disabled={queue.length < 2}
                    aria-label="Previous track (P)"
                    className="ui-press hidden sm:inline-flex items-center justify-center w-9 h-9 text-[#9898A2] hover:text-white border border-white/10 hover:border-white/30 cursor-pointer disabled:opacity-40"
                  >
                    <SkipBack className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  {!previewUnavailable ? (
                    previewCompleted ? (
                      <button
                        type="button"
                        onClick={replayPreview}
                        aria-label={`Replay 15-second preview of ${track.title}`}
                        className="ui-press inline-flex items-center gap-1.5 px-3 sm:px-4 min-h-[40px] text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Replay 15s</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={togglePlayPause}
                        disabled={isLoading}
                        aria-label={
                          isPlaying
                            ? `Pause preview of ${track.title}`
                            : `Play 15-second preview of ${track.title}`
                        }
                        className="ui-press inline-flex items-center gap-1.5 px-3 sm:px-4 min-h-[40px] text-xs font-medium bg-white text-[#060607] hover:bg-[#EAEAEA] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                      >
                        <AnimatePresence mode="wait" initial={false}>
                          {isLoading ? (
                            <motion.span
                              key="loading-icon"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.12 }}
                              className="inline-flex"
                            >
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            </motion.span>
                          ) : isPlaying ? (
                            <motion.span
                              key="pause-icon"
                              initial={prefersReduced ? false : { opacity: 0, scale: 0.8 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={prefersReduced ? undefined : { opacity: 0, scale: 0.8 }}
                              transition={{ duration: 0.12 }}
                              className="inline-flex"
                            >
                              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                            </motion.span>
                          ) : (
                            <motion.span
                              key="play-icon"
                              initial={prefersReduced ? false : { opacity: 0, scale: 0.8 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={prefersReduced ? undefined : { opacity: 0, scale: 0.8 }}
                              transition={{ duration: 0.12 }}
                              className="inline-flex"
                            >
                              <Play className="w-3.5 h-3.5" aria-hidden="true" />
                            </motion.span>
                          )}
                        </AnimatePresence>
                        <span>
                          {isLoading ? 'Loading' : isPlaying ? 'Pause' : 'Play 15s'}
                        </span>
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowEmbedFallback((v) => !v)}
                      className="ui-press px-3 min-h-[40px] text-xs font-medium border border-white/20 text-white hover:border-white/50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {showEmbedFallback ? 'Hide Embed' : 'Spotify Embed'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={playNext}
                    disabled={queue.length < 2}
                    aria-label="Next track (N)"
                    className="ui-press hidden sm:inline-flex items-center justify-center w-9 h-9 text-[#9898A2] hover:text-white border border-white/10 hover:border-white/30 cursor-pointer disabled:opacity-40"
                  >
                    <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  {/* Queue & History Drawer Triggers */}
                  <button
                    type="button"
                    onClick={() =>
                      setDrawerTab((t) => (t === 'queue' ? 'none' : 'queue'))
                    }
                    aria-label="Toggle Up Next queue"
                    aria-expanded={drawerTab === 'queue'}
                    className={`ui-press inline-flex items-center justify-center w-9 h-9 border cursor-pointer ${
                      drawerTab === 'queue'
                        ? 'border-[#D92B2B] text-white bg-[#141418]'
                        : 'border-white/10 text-[#9898A2] hover:text-white'
                    }`}
                  >
                    <ListMusic className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setDrawerTab((t) => (t === 'history' ? 'none' : 'history'))
                    }
                    aria-label="Toggle playback history"
                    aria-expanded={drawerTab === 'history'}
                    className={`ui-press hidden md:inline-flex items-center justify-center w-9 h-9 border cursor-pointer ${
                      drawerTab === 'history'
                        ? 'border-[#D92B2B] text-white bg-[#141418]'
                        : 'border-white/10 text-[#9898A2] hover:text-white'
                    }`}
                  >
                    <History className="w-4 h-4" aria-hidden="true" />
                  </button>

                  {/* Volume Control */}
                  <div className="hidden xl:flex items-center gap-2 pl-2 border-l border-white/10">
                    <button
                      type="button"
                      onClick={() => setVolume(volume > 0 ? 0 : 0.8)}
                      aria-label={volume === 0 ? 'Unmute audio' : 'Mute audio'}
                      className="ui-press p-1.5 text-[#9898A2] hover:text-white cursor-pointer"
                    >
                      {volume === 0 ? (
                        <VolumeX className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Volume2 className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                    <label htmlFor="player-volume-slider" className="sr-only">
                      Volume
                    </label>
                    <input
                      id="player-volume-slider"
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={volume}
                      onChange={(e) => setVolume(Number(e.target.value))}
                      className="mt-range w-16 accent-[#D92B2B] cursor-pointer"
                    />
                  </div>

                  <a
                    href={track.spotifyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group ui-press hidden md:inline-flex items-center gap-1.5 px-3 min-h-[36px] text-xs font-medium border border-white/15 text-[#EAEAEA] hover:border-white/40 whitespace-nowrap shrink-0"
                  >
                    <span>Spotify</span>
                    <ExternalLinkIcon className="w-3 h-3 ui-icon-nudge-tr" aria-hidden="true" />
                  </a>

                  <button
                    type="button"
                    onClick={stopPlayback}
                    aria-label="Close audio player"
                    className="ui-press inline-flex items-center justify-center w-9 h-9 text-[#9898A2] hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })()}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
