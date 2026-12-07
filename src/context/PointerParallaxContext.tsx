import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
} from 'react';
import { dampValue } from '../shared/releaseLogic';
import { useSmoothScroll } from './SmoothScrollContext';

export interface PointerSnapshot {
  /** Smoothed normalized viewport X in [-1, 1] */
  x: number;
  /** Smoothed normalized viewport Y in [-1, 1] */
  y: number;
  /** Smoothed pointer velocity along X */
  vx: number;
  /** Smoothed pointer velocity along Y */
  vy: number;
  /** Whether pointer is actively hovering inside viewport */
  active: boolean;
}

type PointerSubscriber = (snapshot: PointerSnapshot) => void;

interface PointerParallaxContextValue {
  subscribePointer: (cb: PointerSubscriber) => () => void;
  pointerRef: React.RefObject<PointerSnapshot>;
}

const NEUTRAL_POINTER: PointerSnapshot = {
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  active: false,
};

const PointerParallaxContext =
  createContext<PointerParallaxContextValue | null>(null);

/**
 * Single global normalized cursor tracker with frame-rate-independent
 * exponential smoothing. Never triggers React state updates during mouse
 * movement; wakes rAF only while pointer state is converging.
 */
export function PointerParallaxProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { capability } = useSmoothScroll();
  const pointerRef = useRef<PointerSnapshot>({ ...NEUTRAL_POINTER });
  const targetRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const subscribersRef = useRef<Set<PointerSubscriber>>(new Set());

  const enabled = capability.allowPointerTilt;

  const notifySubscribers = useCallback(() => {
    const snap = pointerRef.current;
    subscribersRef.current.forEach((cb) => cb(snap));
  }, []);

  useEffect(() => {
    if (!enabled) {
      targetRef.current = { x: 0, y: 0, active: false };
      pointerRef.current = { ...NEUTRAL_POINTER };
      notifySubscribers();
      return;
    }

    let rafId = 0;
    let lastMs = performance.now();

    const step = (nowMs: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (nowMs - lastMs) / 1000));
      lastMs = nowMs;

      const cur = pointerRef.current;
      const tgt = targetRef.current;
      const prevX = cur.x;
      const prevY = cur.y;

      const nextX = dampValue(cur.x, tgt.x, 8.5, dt);
      const nextY = dampValue(cur.y, tgt.y, 8.5, dt);
      const nextVx = (nextX - prevX) / Math.max(0.008, dt);
      const nextVy = (nextY - prevY) / Math.max(0.008, dt);

      cur.x = nextX;
      cur.y = nextY;
      cur.vx = nextVx;
      cur.vy = nextVy;
      cur.active = tgt.active;

      notifySubscribers();

      const dx = Math.abs(tgt.x - nextX);
      const dy = Math.abs(tgt.y - nextY);
      if (dx > 0.0008 || dy > 0.0008) {
        rafId = requestAnimationFrame(step);
      } else {
        cur.x = tgt.x;
        cur.y = tgt.y;
        cur.vx = 0;
        cur.vy = 0;
        notifySubscribers();
        rafId = 0;
      }
    };

    const ensureLoop = () => {
      if (!rafId) {
        lastMs = performance.now();
        rafId = requestAnimationFrame(step);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
        return;
      }
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      targetRef.current.x = Math.max(-1, Math.min(1, (e.clientX / w - 0.5) * 2));
      targetRef.current.y = Math.max(-1, Math.min(1, (e.clientY / h - 0.5) * 2));
      targetRef.current.active = true;
      ensureLoop();
    };

    const onPointerLeave = () => {
      targetRef.current.x = 0;
      targetRef.current.y = 0;
      targetRef.current.active = false;
      ensureLoop();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('blur', onPointerLeave);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('blur', onPointerLeave);
    };
  }, [enabled, notifySubscribers]);

  const subscribePointer = useCallback((cb: PointerSubscriber) => {
    subscribersRef.current.add(cb);
    cb(pointerRef.current);
    return () => {
      subscribersRef.current.delete(cb);
    };
  }, []);

  return (
    <PointerParallaxContext.Provider
      value={{ subscribePointer, pointerRef }}
    >
      {children}
    </PointerParallaxContext.Provider>
  );
}

export function usePointerParallax(): PointerParallaxContextValue {
  const ctx = useContext(PointerParallaxContext);
  if (!ctx) {
    throw new Error(
      'usePointerParallax must be used inside PointerParallaxProvider',
    );
  }
  return ctx;
}
