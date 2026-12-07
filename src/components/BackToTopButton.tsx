import { ArrowUp } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useSmoothScroll } from '../context/SmoothScrollContext';

interface BackToTopButtonProps {
  hasPlayer: boolean;
  onScrollTop?: () => void;
}

const CIRCLE_RADIUS = 18;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;

export function BackToTopButton({
  hasPlayer,
  onScrollTop,
}: BackToTopButtonProps) {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const ringRef = useRef<SVGCircleElement | null>(null);
  const { scrollTo, subscribeScroll } = useSmoothScroll();

  useEffect(() => {
    const btn = btnRef.current;
    const ring = ringRef.current;
    if (!btn || !ring) return;

    return subscribeScroll(({ scrollY, progress }) => {
      const visible = scrollY > 480;
      btn.style.opacity = visible ? '1' : '0';
      btn.style.transform = visible
        ? 'translate3d(0, 0, 0)'
        : 'translate3d(0, 14px, 0)';
      btn.style.pointerEvents = visible ? 'auto' : 'none';
      btn.setAttribute('aria-hidden', visible ? 'false' : 'true');
      btn.tabIndex = visible ? 0 : -1;

      const dashOffset = CIRCLE_CIRCUMFERENCE * (1 - progress);
      ring.style.strokeDashoffset = String(dashOffset);
    });
  }, [subscribeScroll]);

  return (
    <button
      ref={btnRef}
      type="button"
      onClick={() => (onScrollTop ? onScrollTop() : scrollTo(0))}
      aria-label="Scroll back to top"
      data-testid="back-to-top"
      data-cursor="TOP"
      className={`group ui-press hidden sm:inline-flex fixed right-6 z-25 w-11 h-11 items-center justify-center bg-[#0A0A0D]/95 border border-white/15 text-white hover:border-[#D92B2B] opacity-0 pointer-events-none transition-[opacity,transform,border-color] duration-300 cursor-pointer ${
        hasPlayer ? 'bottom-24' : 'bottom-6'
      }`}
    >
      <svg
        aria-hidden="true"
        className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
        viewBox="0 0 44 44"
      >
        <circle
          cx="22"
          cy="22"
          r={CIRCLE_RADIUS}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="1.5"
        />
        <circle
          ref={ringRef}
          cx="22"
          cy="22"
          r={CIRCLE_RADIUS}
          fill="none"
          stroke="#D92B2B"
          strokeWidth="1.75"
          strokeDasharray={CIRCLE_CIRCUMFERENCE}
          strokeDashoffset={CIRCLE_CIRCUMFERENCE}
        />
      </svg>
      <ArrowUp
        className="w-4 h-4 relative z-10 transition-transform duration-200 group-hover:-translate-y-0.5"
        aria-hidden="true"
      />
    </button>
  );
}
