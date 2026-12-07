import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { clampPreviewTime, stepQueueIndex } from '../shared/releaseLogic';
import {
  PREVIEW_DURATION_LIMIT_SEC,
  type ReleaseRecord,
  type TrackRecord,
} from '../shared/types';

export interface ActiveAudioItem {
  track: TrackRecord;
  release: ReleaseRecord;
}

interface AudioPlayerContextValue {
  currentItem: ActiveAudioItem | null;
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  progress: number;
  volume: number;
  previewCompleted: boolean;
  previewUnavailable: boolean;
  audioError: string | null;
  queue: ActiveAudioItem[];
  history: ActiveAudioItem[];
  audioEnergyRef: React.MutableRefObject<number>;
  playTrack: (track: TrackRecord, release: ReleaseRecord) => void;
  togglePlayPause: () => void;
  replayPreview: () => void;
  stopPlayback: () => void;
  seekPreview: (seconds: number) => void;
  setVolume: (vol: number) => void;
  addToQueue: (track: TrackRecord, release: ReleaseRecord) => void;
  removeFromQueue: (trackId: string) => void;
  clearQueue: () => void;
  setCatalogQueueDefaults: (releases: ReleaseRecord[]) => void;
  playNext: () => void;
  playPrevious: () => void;
}

const AudioPlayerContext = createContext<AudioPlayerContextValue | null>(null);

export function AudioPlayerProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const audioEnergyRef = useRef<number>(0);

  const [currentItem, setCurrentItem] = useState<ActiveAudioItem | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [progress, setProgress] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [lastNonZeroVolume, setLastNonZeroVolume] = useState(0.8);
  const [previewCompleted, setPreviewCompleted] = useState(false);
  const [previewUnavailable, setPreviewUnavailable] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [queue, setQueue] = useState<ActiveAudioItem[]>([]);
  const [history, setHistory] = useState<ActiveAudioItem[]>([]);

  const ensureAudioElement = useCallback(() => {
    if (audioRef.current) return audioRef.current;
    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';
    audio.volume = volume;

    audio.addEventListener('timeupdate', () => {
      const clamped = clampPreviewTime(
        audio.currentTime,
        PREVIEW_DURATION_LIMIT_SEC,
      );
      setCurrentTime(clamped.currentTime);
      setProgress(clamped.progress);
      if (clamped.shouldStop) {
        audio.pause();
        audio.currentTime = 0;
        setIsPlaying(false);
        setPreviewCompleted(true);
        audioEnergyRef.current = 0;
      }
    });

    audio.addEventListener('ended', () => {
      setIsPlaying(false);
      setPreviewCompleted(true);
      setCurrentTime(PREVIEW_DURATION_LIMIT_SEC);
      setProgress(1);
      audioEnergyRef.current = 0;
    });

    audio.addEventListener('playing', () => {
      setIsLoading(false);
      setIsPlaying(true);
      setAudioError(null);
    });

    audio.addEventListener('pause', () => {
      setIsPlaying(false);
      audioEnergyRef.current = 0;
    });

    audio.addEventListener('error', () => {
      setIsLoading(false);
      setIsPlaying(false);
      audioEnergyRef.current = 0;
      setAudioError(
        'Audio preview stream could not be loaded. Use the Spotify embed or link instead.',
      );
    });

    audioRef.current = audio;
    return audio;
  }, [volume]);

  const connectAnalyser = useCallback((audio: HTMLAudioElement) => {
    if (analyserRef.current) return;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const source = ctx.createMediaElementSource(audio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      analyser.connect(ctx.destination);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      freqDataRef.current = new Uint8Array(
        new ArrayBuffer(analyser.frequencyBinCount),
      );
    } catch {
      // Headless or browser restriction: playback continues cleanly without FFT
    }
  }, []);

  useEffect(() => {
    let rafId = 0;
    const sampleEnergy = () => {
      if (isPlaying && analyserRef.current && freqDataRef.current) {
        analyserRef.current.getByteFrequencyData(freqDataRef.current);
        let sum = 0;
        const bins = Math.min(12, freqDataRef.current.length);
        for (let i = 0; i < bins; i++) {
          sum += freqDataRef.current[i];
        }
        const normalized = sum / (bins * 255);
        audioEnergyRef.current = Math.max(0.08, normalized);
      } else if (isPlaying) {
        audioEnergyRef.current = 0.35 + Math.sin(performance.now() * 0.008) * 0.15;
      } else {
        audioEnergyRef.current = 0;
      }
      if (isPlaying) {
        rafId = requestAnimationFrame(sampleEnergy);
      }
    };
    if (isPlaying) {
      rafId = requestAnimationFrame(sampleEnergy);
    } else {
      audioEnergyRef.current = 0;
    }
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const recordHistory = useCallback((item: ActiveAudioItem) => {
    setHistory((prev) => {
      const filtered = prev.filter((h) => h.track.id !== item.track.id);
      return [item, ...filtered].slice(0, 20);
    });
  }, []);

  const playTrack = useCallback(
    (track: TrackRecord, release: ReleaseRecord) => {
      const audio = ensureAudioElement();
      audio.pause();
      audio.currentTime = 0;

      const nextItem = { track, release };
      setCurrentItem(nextItem);
      recordHistory(nextItem);
      setQueue((prev) =>
        prev.some((q) => q.track.id === track.id) ? prev : [...prev, nextItem],
      );

      setCurrentTime(0);
      setProgress(0);
      setPreviewCompleted(false);
      setAudioError(null);

      if (!track.previewUrl) {
        setIsPlaying(false);
        setIsLoading(false);
        setPreviewUnavailable(true);
        return;
      }

      setPreviewUnavailable(false);
      setIsLoading(true);
      connectAnalyser(audio);
      if (audioCtxRef.current?.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }

      audio.src = track.previewUrl;
      audio.load();
      audio
        .play()
        .then(() => {
          setIsPlaying(true);
          setIsLoading(false);
        })
        .catch(() => {
          setIsLoading(false);
          setIsPlaying(false);
          setAudioError(
            'Press Play in the player bar to start the 15-second preview.',
          );
        });
    },
    [connectAnalyser, ensureAudioElement, recordHistory],
  );

  const togglePlayPause = useCallback(() => {
    if (!currentItem || previewUnavailable) return;
    const audio = ensureAudioElement();
    if (isPlaying) {
      audio.pause();
      return;
    }
    if (previewCompleted) {
      audio.currentTime = 0;
      setCurrentTime(0);
      setProgress(0);
      setPreviewCompleted(false);
    }
    if (audioCtxRef.current?.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    audio
      .play()
      .then(() => {
        setIsPlaying(true);
        setAudioError(null);
      })
      .catch(() => {
        setAudioError('Unable to resume preview playback.');
      });
  }, [
    currentItem,
    ensureAudioElement,
    isPlaying,
    previewCompleted,
    previewUnavailable,
  ]);

  const replayPreview = useCallback(() => {
    if (!currentItem) return;
    playTrack(currentItem.track, currentItem.release);
  }, [currentItem, playTrack]);

  const stopPlayback = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setCurrentTime(0);
    setProgress(0);
    setPreviewCompleted(false);
    setCurrentItem(null);
    setPreviewUnavailable(false);
    setAudioError(null);
  }, []);

  const seekPreview = useCallback(
    (seconds: number) => {
      if (!currentItem || previewUnavailable) return;
      const audio = ensureAudioElement();
      const target = Math.max(
        0,
        Math.min(seconds, PREVIEW_DURATION_LIMIT_SEC - 0.05),
      );
      audio.currentTime = target;
      const clamped = clampPreviewTime(target, PREVIEW_DURATION_LIMIT_SEC);
      setCurrentTime(clamped.currentTime);
      setProgress(clamped.progress);
      setPreviewCompleted(false);
    },
    [currentItem, ensureAudioElement, previewUnavailable],
  );

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    if (clamped > 0) {
      setLastNonZeroVolume(clamped);
    }
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
  }, []);

  const addToQueue = useCallback(
    (track: TrackRecord, release: ReleaseRecord) => {
      setQueue((prev) => {
        if (prev.some((q) => q.track.id === track.id)) return prev;
        return [...prev, { track, release }];
      });
    },
    [],
  );

  const removeFromQueue = useCallback((trackId: string) => {
    setQueue((prev) => prev.filter((q) => q.track.id !== trackId));
  }, []);

  const clearQueue = useCallback(() => {
    setQueue(currentItem ? [currentItem] : []);
  }, [currentItem]);

  const setCatalogQueueDefaults = useCallback((releases: ReleaseRecord[]) => {
    setQueue((prev) => {
      if (prev.length > 0) return prev;
      const defaults: ActiveAudioItem[] = [];
      for (const rel of releases) {
        for (const trk of rel.tracks) {
          if (defaults.length < 12) {
            defaults.push({ track: trk, release: rel });
          }
        }
      }
      return defaults;
    });
  }, []);

  const playNext = useCallback(() => {
    if (queue.length === 0) return;
    const idx = currentItem
      ? queue.findIndex((q) => q.track.id === currentItem.track.id)
      : -1;
    const nextIdx = stepQueueIndex(queue.length, idx, 1);
    const nextItem = queue[nextIdx];
    if (nextItem) {
      playTrack(nextItem.track, nextItem.release);
    }
  }, [currentItem, playTrack, queue]);

  const playPrevious = useCallback(() => {
    if (queue.length === 0) return;
    const idx = currentItem
      ? queue.findIndex((q) => q.track.id === currentItem.track.id)
      : -1;
    const prevIdx = stepQueueIndex(queue.length, idx, -1);
    const prevItem = queue[prevIdx];
    if (prevItem) {
      playTrack(prevItem.track, prevItem.release);
    }
  }, [currentItem, playTrack, queue]);

  // Global keyboard shortcuts for playback control
  const shortcutRefs = useRef({
    currentItem,
    currentTime,
    volume,
    lastNonZeroVolume,
    togglePlayPause,
    seekPreview,
    setVolume,
    playNext,
    playPrevious,
  });

  useEffect(() => {
    shortcutRefs.current = {
      currentItem,
      currentTime,
      volume,
      lastNonZeroVolume,
      togglePlayPause,
      seekPreview,
      setVolume,
      playNext,
      playPrevious,
    };
  }, [
    currentItem,
    currentTime,
    volume,
    lastNonZeroVolume,
    togglePlayPause,
    seekPreview,
    setVolume,
    playNext,
    playPrevious,
  ]);

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      const target = ev.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const s = shortcutRefs.current;
      if (!s.currentItem) return;

      if (ev.code === 'Space') {
        ev.preventDefault();
        s.togglePlayPause();
      } else if (ev.code === 'KeyM') {
        s.setVolume(s.volume > 0 ? 0 : s.lastNonZeroVolume || 0.8);
      } else if (ev.code === 'ArrowRight') {
        ev.preventDefault();
        s.seekPreview(s.currentTime + 2);
      } else if (ev.code === 'ArrowLeft') {
        ev.preventDefault();
        s.seekPreview(s.currentTime - 2);
      } else if (ev.code === 'KeyN') {
        s.playNext();
      } else if (ev.code === 'KeyP') {
        s.playPrevious();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <AudioPlayerContext.Provider
      value={{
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
        addToQueue,
        removeFromQueue,
        clearQueue,
        setCatalogQueueDefaults,
        playNext,
        playPrevious,
      }}
    >
      {children}
    </AudioPlayerContext.Provider>
  );
}

export function useAudioPlayer(): AudioPlayerContextValue {
  const ctx = useContext(AudioPlayerContext);
  if (!ctx) {
    throw new Error('useAudioPlayer must be used within AudioPlayerProvider');
  }
  return ctx;
}
