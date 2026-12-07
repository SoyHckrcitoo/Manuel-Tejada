import { useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';

interface AuroraBackgroundProps {
  className?: string;
}

/**
 * React Bits-inspired Aurora atmospheric dark curtain tailored to obsidian
 * and crimson accents. Renders static subtle gradient under reduced-motion.
 */
export function AuroraBackground({ className = '' }: AuroraBackgroundProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      <div
        className="animate-aurora-drift absolute -top-36 -left-16 w-[65%] h-[340px] rounded-full opacity-30 blur-[90px]"
        style={{
          background:
            'radial-gradient(circle, rgba(217, 43, 43, 0.28) 0%, rgba(110, 16, 28, 0.12) 45%, transparent 72%)',
        }}
      />
      <div
        className="animate-aurora-drift absolute -top-24 right-0 w-[55%] h-[320px] rounded-full opacity-25 blur-[96px]"
        style={{
          animationDelay: '-9s',
          background:
            'radial-gradient(circle, rgba(72, 86, 138, 0.25) 0%, rgba(20, 22, 34, 0.1) 50%, transparent 72%)',
        }}
      />
    </div>
  );
}

interface ThreadsBackgroundProps {
  className?: string;
  enableMouseInteraction?: boolean;
}

/**
 * React Bits-inspired Threads subtle interactive wave filaments using HTML5
 * Canvas with IntersectionObserver visibility pausing and reduced-motion safety.
 */
export function ThreadsBackground({
  className = '',
  enableMouseInteraction = true,
}: ThreadsBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ x: 0.5, y: 0.5, active: false });
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const initialRect = canvas.getBoundingClientRect();
    let isVisible =
      initialRect.bottom > 0 && initialRect.top < window.innerHeight;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth || 1200;
      const h = parent.clientHeight || 600;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro && canvas.parentElement) ro.observe(canvas.parentElement);

    const draw = (nowMs: number) => {
      rafId = 0;
      if (!isVisible) return;

      const parent = canvas.parentElement;
      const w = parent?.clientWidth || 1200;
      const h = parent?.clientHeight || 600;

      ctx.clearRect(0, 0, w, h);
      const t = nowMs * 0.00055;
      const lines = 9;
      const ptr = pointerRef.current;

      for (let i = 0; i < lines; i++) {
        const ratio = i / (lines - 1);
        const baseY = h * (0.14 + ratio * 0.72);
        ctx.beginPath();
        ctx.lineWidth = i % 4 === 0 ? 1.1 : 0.75;
        ctx.strokeStyle =
          i % 4 === 0
            ? 'rgba(217, 43, 43, 0.24)'
            : 'rgba(255, 255, 255, 0.065)';

        for (let x = 0; x <= w; x += 28) {
          const nx = x / w;
          const mousePull = ptr.active
            ? Math.exp(-Math.pow(nx - ptr.x, 2) * 14) * (ptr.y - 0.5) * 38
            : 0;
          const y =
            baseY +
            Math.sin(nx * 5.2 + t + i * 0.55) * 18 +
            Math.cos(nx * 2.4 - t * 0.7 + i) * 9 +
            mousePull;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      if (!prefersReduced && isVisible) {
        rafId = requestAnimationFrame(draw);
      }
    };

    const scheduleDraw = () => {
      if (!rafId && isVisible && !prefersReduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const nextVisible = entries[0]?.isIntersecting ?? true;
              const wasVisible = isVisible;
              isVisible = nextVisible;
              if (nextVisible && !wasVisible) {
                if (prefersReduced) {
                  draw(performance.now());
                } else {
                  scheduleDraw();
                }
              }
            },
            { threshold: 0.02 },
          )
        : null;
    io?.observe(canvas);

    const onPointerMove = (e: PointerEvent) => {
      if (!enableMouseInteraction || prefersReduced || !isVisible) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerRef.current.x = (e.clientX - rect.left) / rect.width;
      pointerRef.current.y = (e.clientY - rect.top) / rect.height;
      pointerRef.current.active = true;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });

    if (isVisible) {
      draw(performance.now());
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      io?.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [enableMouseInteraction, prefersReduced]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 w-full h-full ${className}`}
    />
  );
}

interface HeroDustParticlesProps {
  className?: string;
  scrollProgressRef?: React.RefObject<number>;
  pointerOffsetRef?: React.RefObject<{ x: number; y: number }>;
}

/**
 * Lightweight atmospheric dust & optical ember layer moving independently from
 * the hero artwork and foreground typography. Automatically renders statically
 * when prefers-reduced-motion is enabled and pauses when scrolled past hero.
 */
export function HeroDustParticles({
  className = '',
  scrollProgressRef,
  pointerOffsetRef,
}: HeroDustParticlesProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles = Array.from({ length: 24 }, (_, i) => ({
      x: ((i * 197 + 31) % 1000) / 1000,
      y: ((i * 353 + 73) % 1000) / 1000,
      depth: 0.35 + ((i * 41) % 10) * 0.08,
      size: 0.9 + (i % 4) * 0.55,
      speedY: 0.008 + (i % 5) * 0.004,
      phase: (i * 0.71) % (Math.PI * 2),
      accent: i % 7 === 0,
    }));

    let rafId = 0;
    const initialRect = canvas.getBoundingClientRect();
    let isVisible =
      initialRect.bottom > 0 && initialRect.top < window.innerHeight;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = parent.clientWidth || 1280;
      const h = parent.clientHeight || 800;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro && canvas.parentElement) ro.observe(canvas.parentElement);

    const draw = (nowMs: number) => {
      rafId = 0;
      if (!isVisible) return;

      const scrollP = scrollProgressRef?.current ?? 0;
      const parent = canvas.parentElement;
      const w = parent?.clientWidth || 1280;
      const h = parent?.clientHeight || 800;

      if (scrollP >= 0.98) {
        ctx.clearRect(0, 0, w, h);
        return;
      }

      const t = nowMs * 0.001;
      const ptr = pointerOffsetRef?.current ?? { x: 0, y: 0 };

      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        const driftY = prefersReduced
          ? 0
          : (t * p.speedY + scrollP * 0.28 * p.depth) % 1;
        const px =
          ((p.x +
            Math.sin(t * 0.35 + p.phase) * 0.012 +
            ptr.x * 0.018 * p.depth +
            1) %
            1) *
          w;
        const py = ((p.y - driftY + 1) % 1) * h;
        const alpha =
          (0.16 + p.depth * 0.28) * Math.max(0, 1 - scrollP * 1.05);
        if (alpha <= 0.01) continue;

        ctx.fillStyle = p.accent
          ? `rgba(217, 43, 43, ${alpha.toFixed(3)})`
          : `rgba(234, 234, 242, ${(alpha * 0.8).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReduced && isVisible && scrollP < 0.98) {
        rafId = requestAnimationFrame(draw);
      }
    };

    const scheduleDraw = () => {
      if (!rafId && isVisible && !prefersReduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const nextVisible = entries[0]?.isIntersecting ?? true;
              const wasVisible = isVisible;
              isVisible = nextVisible;
              if (nextVisible && !wasVisible) {
                if (prefersReduced) {
                  draw(performance.now());
                } else {
                  scheduleDraw();
                }
              }
            },
            { threshold: 0.01 },
          )
        : null;
    io?.observe(canvas);

    // Also wake particles if user scrolls back up from below the fold
    const onScroll = () => {
      const scrollP = scrollProgressRef?.current ?? 0;
      if (isVisible && scrollP < 0.98 && !rafId && !prefersReduced) {
        scheduleDraw();
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    if (isVisible) {
      draw(performance.now());
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      io?.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, [prefersReduced, pointerOffsetRef, scrollProgressRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 w-full h-full ${className}`}
    />
  );
}

