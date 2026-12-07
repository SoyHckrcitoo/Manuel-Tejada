import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import React, { useEffect, useRef } from 'react';
import { usePointerParallax } from '../context/PointerParallaxContext';
import { useSmoothScroll } from '../context/SmoothScrollContext';
import { computeDepthOffset } from '../shared/releaseLogic';

gsap.registerPlugin(ScrollTrigger);

interface ParallaxMediaFrameProps {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  /** Vertical travel percentage inside overflow mask (default 1.0 => -6% to +6%) */
  intensity?: number;
  /** Optional subtle horizontal travel percentage inside overflow mask */
  horizontalIntensity?: number;
  /** Optional smooth scale zoom-out on scroll inside mask (e.g. 1.16 -> 1.08) */
  zoomOut?: boolean;
}

/**
 * Masked inner-image parallax container. Keeps parent layout and aspect ratio
 * invariant while gliding slightly overscaled artwork cleanly on scroll.
 * Resets statically under reduced motion or constrained hardware.
 */
export function ParallaxMediaFrame({
  children,
  className = '',
  innerClassName = '',
  intensity = 1,
  horizontalIntensity = 0,
  zoomOut = false,
}: ParallaxMediaFrameProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const { capability } = useSmoothScroll();

  useEffect(() => {
    const frame = frameRef.current;
    const inner = innerRef.current;
    if (!frame || !inner) return;

    const mult = capability.parallaxMultiplier;
    if (!capability.allowParallax || mult <= 0) {
      gsap.set(inner, { clearProps: 'transform' });
      return;
    }

    const ctx = gsap.context(() => {
      const ySwing = 2.4 * intensity * mult;
      const xSwing = 2.0 * horizontalIntensity * mult;
      const maxShift = Math.max(Math.abs(ySwing), Math.abs(xSwing)) / 100;
      const minSafeScale = Number((1 + maxShift * 2 + 0.012).toFixed(3));
      const baseScale = Math.max(1.055, minSafeScale);
      const startScale = zoomOut ? Number((baseScale + 0.035).toFixed(3)) : baseScale;
      const endScale = baseScale;

      gsap.fromTo(
        inner,
        {
          yPercent: -ySwing,
          xPercent: -xSwing,
          scale: startScale,
        },
        {
          yPercent: ySwing,
          xPercent: xSwing,
          scale: endScale,
          ease: 'none',
          scrollTrigger: {
            trigger: frame,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.65,
            invalidateOnRefresh: true,
          },
        },
      );
    }, frame);

    return () => ctx.revert();
  }, [
    capability.allowParallax,
    capability.parallaxMultiplier,
    intensity,
    horizontalIntensity,
    zoomOut,
  ]);

  const active = capability.allowParallax && capability.parallaxMultiplier > 0;

  return (
    <div
      ref={frameRef}
      data-parallax-media="true"
      className={`relative overflow-hidden ${className}`}
    >
      <div
        ref={innerRef}
        className={`w-full h-full ${active ? 'will-change-transform' : ''} ${innerClassName}`}
      >
        <div className="w-full h-full tilt-inner-media">{children}</div>
      </div>
    </div>
  );
}

interface ParallaxLayerProps {
  children: React.ReactNode;
  className?: string;
  /** Vertical pixel range [fromY, toY] at desktop 1.0x multiplier */
  yRange?: [number, number];
  /** Horizontal pixel range [fromX, toX] at desktop 1.0x multiplier */
  xRange?: [number, number];
  /** Minimum viewport width in px required for this layer (default 0) */
  minWidth?: number;
}

/**
 * Compositor-only multi-layer parallax wrapper. Scales displacement automatically
 * by the active device parallax tier (desktop 1.0, tablet 0.5, mobile 0.28, reduced 0).
 */
export function ParallaxLayer({
  children,
  className = '',
  yRange = [0, 0],
  xRange = [0, 0],
  minWidth = 0,
}: ParallaxLayerProps) {
  const layerRef = useRef<HTMLDivElement | null>(null);
  const { capability } = useSmoothScroll();

  useEffect(() => {
    const el = layerRef.current;
    if (!el) return;

    const mult = capability.parallaxMultiplier;
    const widthOk =
      typeof window === 'undefined' ? true : window.innerWidth >= minWidth;

    if (!capability.allowParallax || mult <= 0 || !widthOk) {
      gsap.set(el, { clearProps: 'transform' });
      return;
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        {
          y: yRange[0] * mult,
          x: xRange[0] * mult,
        },
        {
          y: yRange[1] * mult,
          x: xRange[1] * mult,
          ease: 'none',
          scrollTrigger: {
            trigger: el,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.6,
            invalidateOnRefresh: true,
          },
        },
      );
    }, el);

    return () => ctx.revert();
  }, [
    capability.allowParallax,
    capability.parallaxMultiplier,
    minWidth,
    xRange[0],
    xRange[1],
    yRange[0],
    yRange[1],
  ]);

  const active = capability.allowParallax && capability.parallaxMultiplier > 0;

  return (
    <div
      ref={layerRef}
      data-parallax-layer="true"
      className={`${active ? 'will-change-transform' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

interface MouseDepthLayerProps {
  children: React.ReactNode;
  className?: string;
  /** Depth coefficient: negative moves opposite cursor (backgrounds), positive moves with/ahead */
  depth?: number;
  maxShiftPx?: number;
}

/**
 * Global viewport-cursor depth layer powered by the smoothed PointerParallaxContext.
 * Isolates transform from parent scroll parallax layers so both compose seamlessly.
 */
export function MouseDepthLayer({
  children,
  className = '',
  depth = -0.6,
  maxShiftPx = 18,
}: MouseDepthLayerProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const { subscribePointer } = usePointerParallax();
  const { capability } = useSmoothScroll();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (!capability.allowPointerTilt) {
      el.style.transform = '';
      return;
    }

    return subscribePointer(({ x, y }) => {
      const offset = computeDepthOffset(x, y, depth, maxShiftPx, true);
      el.style.transform = `translate3d(${offset.x}px, ${offset.y}px, 0)`;
    });
  }, [capability.allowPointerTilt, depth, maxShiftPx, subscribePointer]);

  return (
    <div
      ref={ref}
      data-mouse-depth={String(depth)}
      className={`${capability.allowPointerTilt ? 'will-change-transform' : ''} ${className}`}
    >
      {children}
    </div>
  );
}
