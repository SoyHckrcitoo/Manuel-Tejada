import { useReducedMotion } from 'motion/react';
import React, { useEffect, useRef, useState } from 'react';
import {
  computeInteractiveCardState,
  dampValue,
} from '../../shared/releaseLogic';

function isCoarsePointer(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(pointer: coarse)').matches;
}

interface MagnetProps {
  children: React.ReactNode;
  className?: string;
  magnetStrength?: number;
  padding?: number;
  disabled?: boolean;
}

/**
 * React Bits Magnet: gently attracts primary CTA buttons toward the cursor
 * using continuous frame-rate-independent rAF damping, resetting smoothly on
 * pointer exit. Automatically inert on touch devices & reduced motion.
 */
export function Magnet({
  children,
  className = '',
  magnetStrength = 0.22,
  padding = 34,
  disabled = false,
}: MagnetProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (disabled || prefersReduced || isCoarsePointer()) return;
    const wrapper = wrapperRef.current;
    const inner = innerRef.current;
    if (!wrapper || !inner) return;

    let rafId = 0;
    let lastMs = performance.now();
    let curX = 0;
    let curY = 0;
    let tgtX = 0;
    let tgtY = 0;

    const tick = (nowMs: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (nowMs - lastMs) / 1000));
      lastMs = nowMs;

      curX = dampValue(curX, tgtX, 11, dt);
      curY = dampValue(curY, tgtY, 11, dt);
      inner.style.transform = `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, 0)`;

      if (Math.abs(tgtX - curX) > 0.05 || Math.abs(tgtY - curY) > 0.05) {
        rafId = requestAnimationFrame(tick);
      } else {
        curX = tgtX;
        curY = tgtY;
        inner.style.transform =
          curX === 0 && curY === 0
            ? 'translate3d(0px, 0px, 0)'
            : `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, 0)`;
        rafId = 0;
      }
    };

    const startTick = () => {
      if (!rafId) {
        lastMs = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    const handleMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
        return;
      }
      const rect = wrapper.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const inRange =
        Math.abs(dx) < rect.width / 2 + padding &&
        Math.abs(dy) < rect.height / 2 + padding;

      if (inRange) {
        tgtX = dx * magnetStrength;
        tgtY = dy * magnetStrength;
      } else {
        tgtX = 0;
        tgtY = 0;
      }
      if (
        Math.abs(tgtX - curX) > 0.05 ||
        Math.abs(tgtY - curY) > 0.05
      ) {
        startTick();
      }
    };

    const handleLeave = () => {
      tgtX = 0;
      tgtY = 0;
      startTick();
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    document.addEventListener('pointerleave', handleLeave);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handleMove);
      document.removeEventListener('pointerleave', handleLeave);
      if (inner) inner.style.transform = 'translate3d(0px, 0px, 0)';
    };
  }, [disabled, magnetStrength, padding, prefersReduced]);

  return (
    <div ref={wrapperRef} className={`inline-block ${className}`}>
      <div ref={innerRef} className="will-change-transform">
        {children}
      </div>
    </div>
  );
}

interface TiltedCardProps {
  children: React.ReactNode;
  className?: string;
  rotateAmplitude?: number;
  scaleOnHover?: number;
  imageParallaxPx?: number;
  spotlightColor?: string;
}

/**
 * React Bits TiltedCard (Phase 6): Spring-smoothed 3D X/Y perspective tilt,
 * moving radial light sheen, and inner masked image depth displacement via CSS
 * variables (--card-img-x / --card-img-y / --card-img-scale). Cleanly returns
 * to neutral on pointer leave and is inert on touch devices & reduced motion.
 */
export function TiltedCard({
  children,
  className = '',
  rotateAmplitude = 7,
  scaleOnHover = 1.022,
  imageParallaxPx = 9,
  spotlightColor = 'rgba(255, 255, 255, 0.14)',
}: TiltedCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number>(0);
  const prefersReduced = useReducedMotion();

  const currentRef = useRef({
    rx: 0,
    ry: 0,
    scale: 1,
    ix: 0,
    iy: 0,
    imgScale: 1,
    sx: 50,
    sy: 50,
    sheenOpacity: 0,
  });

  const targetRef = useRef({
    rx: 0,
    ry: 0,
    scale: 1,
    ix: 0,
    iy: 0,
    imgScale: 1,
    sx: 50,
    sy: 50,
    sheenOpacity: 0,
  });

  const lastMsRef = useRef<number>(0);

  const runSpringLoop = () => {
    if (rafRef.current) return;
    lastMsRef.current = performance.now();

    const step = (nowMs: number) => {
      const dt = Math.min(
        0.05,
        Math.max(0.004, (nowMs - lastMsRef.current) / 1000),
      );
      lastMsRef.current = nowMs;

      const c = currentRef.current;
      const t = targetRef.current;
      const lambda = 11.5;

      c.rx = dampValue(c.rx, t.rx, lambda, dt);
      c.ry = dampValue(c.ry, t.ry, lambda, dt);
      c.scale = dampValue(c.scale, t.scale, lambda, dt);
      c.ix = dampValue(c.ix, t.ix, lambda, dt);
      c.iy = dampValue(c.iy, t.iy, lambda, dt);
      c.imgScale = dampValue(c.imgScale, t.imgScale, lambda, dt);
      c.sx = dampValue(c.sx, t.sx, 14, dt);
      c.sy = dampValue(c.sy, t.sy, 14, dt);
      c.sheenOpacity = dampValue(c.sheenOpacity, t.sheenOpacity, 10, dt);

      const card = cardRef.current;
      if (card) {
        card.style.transform = `perspective(1050px) rotateX(${c.rx.toFixed(2)}deg) rotateY(${c.ry.toFixed(2)}deg) scale3d(${c.scale.toFixed(4)}, ${c.scale.toFixed(4)}, 1)`;
        card.style.setProperty('--card-img-x', `${c.ix.toFixed(2)}px`);
        card.style.setProperty('--card-img-y', `${c.iy.toFixed(2)}px`);
        card.style.setProperty('--card-img-scale', c.imgScale.toFixed(4));
      }

      if (sheenRef.current) {
        sheenRef.current.style.opacity = c.sheenOpacity.toFixed(3);
        sheenRef.current.style.background = `radial-gradient(380px circle at ${c.sx.toFixed(1)}% ${c.sy.toFixed(1)}%, ${spotlightColor}, transparent 62%)`;
      }

      const settled =
        Math.abs(t.rx - c.rx) < 0.02 &&
        Math.abs(t.ry - c.ry) < 0.02 &&
        Math.abs(t.scale - c.scale) < 0.0005 &&
        Math.abs(t.ix - c.ix) < 0.04 &&
        Math.abs(t.iy - c.iy) < 0.04 &&
        Math.abs(t.sheenOpacity - c.sheenOpacity) < 0.01;

      if (!settled) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        Object.assign(c, t);
        if (card) {
          card.style.transform = `perspective(1050px) rotateX(${t.rx.toFixed(2)}deg) rotateY(${t.ry.toFixed(2)}deg) scale3d(${t.scale.toFixed(4)}, ${t.scale.toFixed(4)}, 1)`;
          card.style.setProperty('--card-img-x', `${t.ix.toFixed(2)}px`);
          card.style.setProperty('--card-img-y', `${t.iy.toFixed(2)}px`);
          card.style.setProperty('--card-img-scale', t.imgScale.toFixed(4));
        }
        if (sheenRef.current) {
          sheenRef.current.style.opacity = t.sheenOpacity.toFixed(3);
        }
        rafRef.current = 0;
      }
    };

    rafRef.current = requestAnimationFrame(step);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReduced || isCoarsePointer()) return;
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
      return;
    }
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width);
    const py = (e.clientY - rect.top) / Math.max(1, rect.height);
    const next = computeInteractiveCardState({
      px,
      py,
      hovered: true,
      enabled: true,
      maxTiltDeg: rotateAmplitude,
      maxImageShiftPx: imageParallaxPx,
      hoverScale: scaleOnHover,
    });

    targetRef.current = {
      rx: next.rotateX,
      ry: next.rotateY,
      scale: next.scale,
      ix: next.imgShiftX,
      iy: next.imgShiftY,
      imgScale: 1.028,
      sx: next.spotX,
      sy: next.spotY,
      sheenOpacity: 1,
    };
    runSpringLoop();
  };

  const handlePointerLeave = () => {
    targetRef.current = {
      rx: 0,
      ry: 0,
      scale: 1,
      ix: 0,
      iy: 0,
      imgScale: 1,
      sx: 50,
      sy: 50,
      sheenOpacity: 0,
    };
    runSpringLoop();
  };

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <div
      ref={cardRef}
      data-testid="interactive-tilt-card"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`relative will-change-transform ${className}`}
    >
      {children}
      <div
        ref={sheenRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 z-20"
      />
    </div>
  );
}

interface SpotlightCardProps {
  children: React.ReactNode;
  className?: string;
  spotlightColor?: string;
}

/**
 * React Bits SpotlightCard: smoothly interpolates cursor radial illumination via
 * CSS custom properties in rAF so pointer movement causes zero React renders.
 */
export function SpotlightCard({
  children,
  className = '',
  spotlightColor = 'rgba(217, 43, 43, 0.16)',
}: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();
  const rafRef = useRef<number>(0);
  const posRef = useRef({ cx: 50, cy: 50, tx: 50, ty: 50, active: false });

  useEffect(() => {
    if (ref.current) {
      ref.current.style.setProperty('--spot-color', spotlightColor);
    }
  }, [spotlightColor]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const tick = () => {
    const p = posRef.current;
    p.cx += (p.tx - p.cx) * 0.22;
    p.cy += (p.ty - p.cy) * 0.22;
    if (ref.current) {
      ref.current.style.setProperty('--spot-x', `${p.cx.toFixed(1)}%`);
      ref.current.style.setProperty('--spot-y', `${p.cy.toFixed(1)}%`);
      ref.current.style.setProperty('--spot-opacity', p.active ? '1' : '0');
    }
    if (Math.abs(p.tx - p.cx) > 0.15 || Math.abs(p.ty - p.cy) > 0.15) {
      rafRef.current = requestAnimationFrame(tick);
    } else {
      rafRef.current = 0;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReduced || isCoarsePointer()) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    posRef.current.tx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
    posRef.current.ty = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
    posRef.current.active = true;
    if (!rafRef.current) {
      rafRef.current = requestAnimationFrame(tick);
    }
  };

  const handlePointerLeave = () => {
    posRef.current.active = false;
    if (ref.current) {
      ref.current.style.setProperty('--spot-opacity', '0');
    }
  };

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`spotlight-surface relative overflow-hidden ${className}`}
    >
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

interface PixelTransitionProps {
  firstContent: React.ReactNode;
  secondContent: React.ReactNode;
  gridSize?: number;
  pixelColor?: string;
  className?: string;
}

/**
 * React Bits PixelTransition: crisp grid dissolve transition on hover/focus
 * revealing technical release overlays or alternate artwork plates.
 */
export function PixelTransition({
  firstContent,
  secondContent,
  gridSize = 6,
  pixelColor = '#D92B2B',
  className = '',
}: PixelTransitionProps) {
  const [active, setActive] = useState(false);
  const [tilesVisible, setTilesVisible] = useState(false);
  const timeoutRef = useRef<number | null>(null);
  const prefersReduced = useReducedMotion();

  const triggerSwap = (nextState: boolean) => {
    if (prefersReduced || isCoarsePointer()) {
      setActive(nextState);
      return;
    }
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
    }
    setTilesVisible(true);
    timeoutRef.current = window.setTimeout(() => {
      setActive(nextState);
      timeoutRef.current = window.setTimeout(() => {
        setTilesVisible(false);
      }, 170);
    }, 110);
  };

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const totalCells = gridSize * gridSize;

  return (
    <div
      onMouseEnter={() => triggerSwap(true)}
      onMouseLeave={() => triggerSwap(false)}
      className={`relative overflow-hidden ${className}`}
    >
      <div
        className={`w-full h-full transition-opacity duration-200 ${
          active ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        {firstContent}
      </div>

      <div
        className={`absolute inset-0 w-full h-full transition-opacity duration-200 ${
          active ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {secondContent}
      </div>

      {!prefersReduced && tilesVisible && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 grid"
          style={{
            gridTemplateColumns: `repeat(${gridSize}, 1fr)`,
            gridTemplateRows: `repeat(${gridSize}, 1fr)`,
          }}
        >
          {Array.from({ length: totalCells }).map((_, idx) => (
            <span
              key={idx}
              style={{
                backgroundColor:
                  idx % 3 === 0 ? pixelColor : 'rgba(10, 10, 13, 0.92)',
                opacity: (idx * 37) % 10 > 2 ? 0.85 : 0.25,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface AnimatedContentProps {
  children: React.ReactNode;
  className?: string;
  distance?: number;
  direction?: 'vertical' | 'horizontal';
  reverse?: boolean;
  duration?: number;
  delay?: number;
  initialScale?: number;
  threshold?: number;
}

/**
 * React Bits AnimatedContent: directional entrance reveal triggered once
 * when entering the viewport, cleanly disabled when prefers-reduced-motion.
 */
export function AnimatedContent({
  children,
  className = '',
  distance = 12,
  direction = 'vertical',
  reverse = false,
  duration = 0.24,
  delay = 0,
  initialScale = 1,
  threshold = 0.01,
}: AnimatedContentProps) {
  const elRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (prefersReduced) {
      setVisible(true);
      return;
    }
    const el = elRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold, rootMargin: '80px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [prefersReduced, threshold]);

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  const signed = reverse ? -distance : distance;
  const hiddenTransform =
    direction === 'horizontal'
      ? `translate3d(${signed}px, 0, 0) scale(${initialScale})`
      : `translate3d(0, ${signed}px, 0) scale(${initialScale})`;

  return (
    <div
      ref={elRef}
      className={`transition-[transform,opacity] ease-out will-change-transform ${className}`}
      style={{
        transitionDuration: `${Math.round(duration * 1000)}ms`,
        transitionDelay: `${Math.round(delay * 1000)}ms`,
        opacity: visible ? 1 : 0.25,
        transform: visible ? 'translate3d(0, 0, 0) scale(1)' : hiddenTransform,
      }}
    >
      {children}
    </div>
  );
}
