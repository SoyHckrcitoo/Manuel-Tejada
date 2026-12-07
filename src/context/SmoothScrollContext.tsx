import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  computeScrollCapability,
  type ScrollCapability,
} from '../shared/releaseLogic';

gsap.registerPlugin(ScrollTrigger);

export interface ScrollStateSnapshot {
  scrollY: number;
  progress: number;
  direction: number;
  velocity: number;
}

type ScrollSubscriber = (snapshot: ScrollStateSnapshot) => void;

interface SmoothScrollContextValue {
  scrollTo: (
    target: string | number | HTMLElement,
    options?: { offset?: number; immediate?: boolean },
  ) => void;
  setScrollLocked: (locked: boolean) => void;
  refreshScrollTriggers: () => void;
  subscribeScroll: (cb: ScrollSubscriber) => () => void;
  capability: ScrollCapability;
}

const SmoothScrollContext = createContext<SmoothScrollContextValue | null>(
  null,
);

function readCurrentCapability(): ScrollCapability {
  if (typeof window === 'undefined') {
    return {
      smoothWheel: false,
      allowPinnedHorizontal: false,
      allowParallax: false,
      parallaxTier: 'reduced',
      parallaxMultiplier: 0,
      allowPointerTilt: false,
    };
  }
  const reducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const hw =
    typeof navigator !== 'undefined' &&
    typeof navigator.hardwareConcurrency === 'number'
      ? navigator.hardwareConcurrency
      : 4;
  return computeScrollCapability({
    reducedMotion,
    viewportWidth: window.innerWidth,
    hardwareConcurrency: hw,
    coarsePointer,
  });
}

export function SmoothScrollProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [capability, setCapability] = useState<ScrollCapability>(() =>
    readCurrentCapability(),
  );
  const lenisRef = useRef<Lenis | null>(null);
  const lastLenisWrittenYRef = useRef<number | null>(null);
  const subscribersRef = useRef<Set<ScrollSubscriber>>(new Set());
  const snapshotRef = useRef<ScrollStateSnapshot>({
    scrollY: 0,
    progress: 0,
    direction: 1,
    velocity: 0,
  });

  const emitSnapshot = useCallback((snap: ScrollStateSnapshot) => {
    snapshotRef.current = snap;
    subscribersRef.current.forEach((cb) => cb(snap));
  }, []);

  // Live listener for viewport resizes, pointer precision, & reduced-motion
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pmq = window.matchMedia('(pointer: coarse)');
    const updateCap = () => {
      const next = readCurrentCapability();
      setCapability((prev) =>
        prev.smoothWheel === next.smoothWheel &&
        prev.allowPinnedHorizontal === next.allowPinnedHorizontal &&
        prev.allowParallax === next.allowParallax &&
        prev.parallaxTier === next.parallaxTier &&
        prev.parallaxMultiplier === next.parallaxMultiplier &&
        prev.allowPointerTilt === next.allowPointerTilt
          ? prev
          : next,
      );
    };
    window.addEventListener('resize', updateCap, { passive: true });
    mq.addEventListener('change', updateCap);
    pmq.addEventListener('change', updateCap);
    return () => {
      window.removeEventListener('resize', updateCap);
      mq.removeEventListener('change', updateCap);
      pmq.removeEventListener('change', updateCap);
    };
  }, []);

  // Synchronized Lenis + GSAP ScrollTrigger frame loop
  useEffect(() => {
    if (!capability.smoothWheel) {
      lenisRef.current = null;
      const onNativeScroll = () => {
        const docHeight =
          document.documentElement.scrollHeight - window.innerHeight;
        const progress =
          docHeight > 0
            ? Math.max(0, Math.min(1, window.scrollY / docHeight))
            : 0;
        emitSnapshot({
          scrollY: window.scrollY,
          progress,
          direction: 1,
          velocity: 0,
        });
        ScrollTrigger.update();
      };
      onNativeScroll();
      window.addEventListener('scroll', onNativeScroll, { passive: true });
      return () => window.removeEventListener('scroll', onNativeScroll);
    }

    const lenis = new Lenis({
      autoRaf: false,
      lerp: 0.088,
      smoothWheel: true,
      syncTouch: false,
      wheelMultiplier: 0.95,
    });
    lenisRef.current = lenis;
    lastLenisWrittenYRef.current = window.scrollY;

    const handleLenisScroll = () => {
      const limit = Math.max(1, lenis.limit);
      emitSnapshot({
        scrollY: lenis.scroll,
        progress: Math.max(0, Math.min(1, lenis.scroll / limit)),
        direction: lenis.direction,
        velocity: lenis.velocity,
      });
      ScrollTrigger.update();
    };

    lenis.on('scroll', handleLenisScroll);

    const onGsapTick = (timeSeconds: number) => {
      if (
        lastLenisWrittenYRef.current !== null &&
        Math.abs(window.scrollY - lastLenisWrittenYRef.current) > 4
      ) {
        lenis.reset();
      }
      lenis.raf(timeSeconds * 1000);
      lastLenisWrittenYRef.current = window.scrollY;
    };
    gsap.ticker.add(onGsapTick);
    gsap.ticker.lagSmoothing(0);

    // Trigger initial snapshot
    handleLenisScroll();

    return () => {
      gsap.ticker.remove(onGsapTick);
      lenis.off('scroll', handleLenisScroll);
      lenis.destroy();
      lenisRef.current = null;
      lastLenisWrittenYRef.current = null;
    };
  }, [capability.smoothWheel, emitSnapshot]);

  const scrollTo = useCallback(
    (
      target: string | number | HTMLElement,
      options?: { offset?: number; immediate?: boolean },
    ) => {
      const lenis = lenisRef.current;
      const offset = options?.offset ?? 0;
      const immediate = Boolean(options?.immediate || !capability.smoothWheel);

      if (lenis) {
        lenis.resize();
        if (
          immediate ||
          Math.abs(lenis.actualScroll - lenis.animatedScroll) > 2
        ) {
          lenis.reset();
        }

        let numericTarget: number | null = null;
        if (typeof target === 'number') {
          numericTarget = Math.max(0, target + offset);
        } else {
          const el =
            typeof target === 'string'
              ? target.startsWith('#')
                ? document.getElementById(target.slice(1))
                : document.querySelector<HTMLElement>(target)
              : target;
          if (el) {
            numericTarget = Math.max(
              0,
              el.getBoundingClientRect().top + window.scrollY + offset,
            );
          }
        }

        if (numericTarget === null) return;

        lenis.scrollTo(numericTarget, {
          immediate,
          duration: immediate ? 0 : 0.8,
        });
        if (immediate) {
          lastLenisWrittenYRef.current = window.scrollY;
        }
        return;
      }

      if (typeof target === 'number') {
        window.scrollTo({
          top: Math.max(0, target + offset),
          behavior: 'auto',
        });
        return;
      }

      const el =
        typeof target === 'string'
          ? target.startsWith('#')
            ? document.getElementById(target.slice(1))
            : document.querySelector<HTMLElement>(target)
          : target;
      if (el) {
        const y = el.getBoundingClientRect().top + window.scrollY + offset;
        window.scrollTo({ top: Math.max(0, y), behavior: 'auto' });
      }
    },
    [capability.smoothWheel],
  );

  const setScrollLocked = useCallback((locked: boolean) => {
    const lenis = lenisRef.current;
    if (lenis) {
      if (locked) lenis.stop();
      else lenis.start();
    }
    document.documentElement.style.overflowY = locked ? 'hidden' : '';
  }, []);

  const refreshScrollTriggers = useCallback(() => {
    requestAnimationFrame(() => {
      lenisRef.current?.resize();
      ScrollTrigger.refresh();
    });
  }, []);

  const subscribeScroll = useCallback((cb: ScrollSubscriber) => {
    subscribersRef.current.add(cb);
    cb(snapshotRef.current);
    return () => {
      subscribersRef.current.delete(cb);
    };
  }, []);

  return (
    <SmoothScrollContext.Provider
      value={{
        scrollTo,
        setScrollLocked,
        refreshScrollTriggers,
        subscribeScroll,
        capability,
      }}
    >
      {children}
    </SmoothScrollContext.Provider>
  );
}

export function useSmoothScroll(): SmoothScrollContextValue {
  const ctx = useContext(SmoothScrollContext);
  if (!ctx) {
    throw new Error('useSmoothScroll must be used inside SmoothScrollProvider');
  }
  return ctx;
}
