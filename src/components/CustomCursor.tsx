import { useEffect, useRef, useState } from 'react';

export function CustomCursor() {
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [label, setLabel] = useState<string | null>(null);
  const reticleRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const computeEnabled = () => {
      const finePointer = window.matchMedia('(pointer: fine)').matches;
      const reducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;
      return finePointer && !reducedMotion && window.innerWidth >= 768;
    };

    if (!computeEnabled()) {
      setEnabled(false);
      return;
    }
    setEnabled(true);

    let rafId = 0;
    let targetX = -100;
    let targetY = -100;
    let curX = -100;
    let curY = -100;

    const loop = () => {
      rafId = 0;
      const dx = targetX - curX;
      const dy = targetY - curY;
      if (Math.abs(dx) < 0.25 && Math.abs(dy) < 0.25) {
        curX = targetX;
        curY = targetY;
      } else {
        curX += dx * 0.24;
        curY += dy * 0.24;
        rafId = requestAnimationFrame(loop);
      }
      if (reticleRef.current) {
        reticleRef.current.style.transform = `translate3d(${curX}px, ${curY}px, 0)`;
      }
    };

    const scheduleLoop = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(loop);
      }
    };

    const onMouseMove = (ev: MouseEvent) => {
      if (window.innerWidth < 768) {
        setVisible(false);
        return;
      }
      targetX = ev.clientX;
      targetY = ev.clientY;
      setVisible(true);

      const el = (ev.target as HTMLElement | null)?.closest?.('[data-cursor]');
      const nextLabel = el ? el.getAttribute('data-cursor') : null;
      setLabel((prev) => (prev === nextLabel ? prev : nextLabel));
      scheduleLoop();
    };

    const onMouseLeave = () => {
      setVisible(false);
    };

    const onResize = () => {
      if (window.innerWidth < 768) {
        setVisible(false);
        setEnabled(false);
      } else if (computeEnabled()) {
        setEnabled(true);
      }
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('mouseleave', onMouseLeave);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('mouseleave', onMouseLeave);
    };
  }, []);

  if (!enabled || !visible) return null;

  return (
    <div
      ref={reticleRef}
      aria-hidden="true"
      className="hidden md:block fixed top-0 left-0 z-[90] pointer-events-none -translate-x-1/2 -translate-y-1/2"
      style={{ willChange: 'transform' }}
    >
      <div
        className={`flex items-center justify-center transition-all duration-150 border ${
          label
            ? 'px-2.5 h-7 bg-[#D92B2B] border-[#D92B2B] text-white scale-100'
            : 'w-5 h-5 border-white/40 bg-transparent scale-95'
        }`}
      >
        {label ? (
          <span className="font-mono-tabular text-[10px] font-medium tracking-wider">
            {label}
          </span>
        ) : (
          <span className="w-1 h-1 bg-[#D92B2B]" />
        )}
      </div>
    </div>
  );
}
