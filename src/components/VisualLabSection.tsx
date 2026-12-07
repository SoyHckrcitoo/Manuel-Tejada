import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Play, SlidersHorizontal } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { useSmoothScroll } from '../context/SmoothScrollContext';
import { computeNormalizedElementProgress } from '../shared/releaseLogic';
import type { ReleaseRecord } from '../shared/types';
import { BlurText, DecryptedText } from './reactbits/TextAnimations';
import { EqualizerBars, SegmentedControl } from './ui/MotionPrimitives';

gsap.registerPlugin(ScrollTrigger);

type LabStudyMode = 'phase-field' | 'lissajous' | 'spectral-grid';

interface VisualLabSectionProps {
  latestRelease: ReleaseRecord | null;
}

export function VisualLabSection({ latestRelease }: VisualLabSectionProps) {
  const [studyMode, setStudyMode] = useState<LabStudyMode>('phase-field');
  const [sensitivity, setSensitivity] = useState(0.65);
  const sectionRef = useRef<HTMLElement | null>(null);
  const consoleRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ x: 0.5, y: 0.5, impulse: 0 });
  const scrollPhaseRef = useRef(0);
  const { audioEnergyRef, isPlaying, playTrack } = useAudioPlayer();
  const { subscribeScroll, capability } = useSmoothScroll();

  const sensitivityRef = useRef(sensitivity);
  useEffect(() => {
    sensitivityRef.current = sensitivity;
  }, [sensitivity]);

  // Zero-rerender scroll phase feed for wave synthesis
  useEffect(() => {
    return subscribeScroll(() => {
      const section = sectionRef.current;
      if (!section) return;
      const rect = section.getBoundingClientRect();
      scrollPhaseRef.current = computeNormalizedElementProgress(
        rect.top,
        rect.height,
        window.innerHeight || 900,
      );
    });
  }, [subscribeScroll]);

  // Subtle console unveil transition
  useEffect(() => {
    const section = sectionRef.current;
    const panel = consoleRef.current;
    if (!section || !panel || !capability.smoothWheel) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        panel,
        { scale: 0.97, opacity: 0.72 },
        {
          scale: 1,
          opacity: 1,
          duration: 0.8,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: panel,
            start: 'top 84%',
            once: true,
          },
        },
      );
    }, section);

    return () => ctx.revert();
  }, [capability.smoothWheel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    let rafId = 0;
    let isVisible = false;
    const rect = canvas.getBoundingClientRect();
    isVisible = rect.top < (window.innerHeight || 900) && rect.bottom > 0;

    const render = (nowMs: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const t = nowMs * 0.001;
      const scrollPhase = prefersReduced ? 0 : scrollPhaseRef.current * Math.PI * 2.2;
      const ptr = pointerRef.current;
      ptr.impulse *= 0.94;
      const audio = audioEnergyRef.current || 0;
      const drive = 0.25 + (audio * 1.4 + ptr.impulse) * sensitivityRef.current;

      ctx.fillStyle = '#060608';
      ctx.fillRect(0, 0, w, h);

      if (studyMode === 'phase-field') {
        const rows = 28;
        for (let r = 0; r < rows; r++) {
          const yBase = ((r + 0.5) / rows) * h;
          ctx.beginPath();
          ctx.strokeStyle =
            r % 6 === 0
              ? 'rgba(217, 43, 43, 0.85)'
              : 'rgba(234, 234, 234, 0.22)';
          ctx.lineWidth = r % 6 === 0 ? 1.6 : 1;
          for (let x = 0; x <= w; x += 10) {
            const nx = x / w;
            const dx = nx - ptr.x;
            const dy = yBase / h - ptr.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const ripple =
              Math.exp(-dist * 4.0) * Math.sin(dist * 24 - t * 6) * 28;
            const y =
              yBase +
              Math.sin(nx * 9 + t * 2.1 + r * 0.35 + scrollPhase) * 18 * drive +
              ripple * (0.5 + drive);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      } else if (studyMode === 'lissajous') {
        const cx = w * 0.5;
        const cy = h * 0.5;
        const rx = w * 0.36;
        const ry = h * 0.38;
        const freqX = 3 + Math.round(ptr.x * 3);
        const freqY = 2 + Math.round(ptr.y * 3);

        for (let layer = 0; layer < 4; layer++) {
          ctx.beginPath();
          ctx.strokeStyle =
            layer === 0
              ? 'rgba(217, 43, 43, 0.92)'
              : `rgba(234, 234, 234, ${0.15 + layer * 0.1})`;
          ctx.lineWidth = layer === 0 ? 1.8 : 1;
          const steps = 320;
          for (let i = 0; i <= steps; i++) {
            const a = (i / steps) * Math.PI * 2;
            const x =
              cx +
              Math.sin(a * freqX + t * (0.7 + layer * 0.15) + scrollPhase * 0.4) *
                rx *
                (0.75 + drive * 0.22);
            const y =
              cy +
              Math.sin(a * freqY - t * 0.5 + layer * 0.4 - scrollPhase * 0.25) *
                ry *
                (0.75 + drive * 0.22);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      } else {
        const cols = 32;
        const rows = 14;
        const cellW = w / cols;
        const cellH = h / rows;
        for (let c = 0; c < cols; c++) {
          for (let r = 0; r < rows; r++) {
            const nx = (c + 0.5) / cols;
            const ny = (r + 0.5) / rows;
            const dist = Math.hypot(nx - ptr.x, ny - ptr.y);
            const wave = Math.sin(
              dist * 18 - t * 3.5 + c * 0.2 + scrollPhase * 0.85,
            );
            const barH = Math.max(
              2,
              (0.25 + Math.abs(wave) * 0.75) * cellH * 0.75 * Math.min(1.5, drive + 0.35),
            );
            ctx.fillStyle =
              wave > 0.72
                ? 'rgba(217, 43, 43, 0.9)'
                : 'rgba(234, 234, 234, 0.28)';
            ctx.fillRect(
              c * cellW + cellW * 0.25,
              r * cellH + (cellH - barH) * 0.5,
              Math.max(2, cellW * 0.5),
              barH,
            );
          }
        }
      }

      if (!prefersReduced && isVisible) {
        rafId = requestAnimationFrame(render);
      }
    };

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const nextVisible = entries.some((e) => e.isIntersecting);
              if (nextVisible === isVisible) return;
              isVisible = nextVisible;
              if (isVisible && !prefersReduced) {
                cancelAnimationFrame(rafId);
                rafId = requestAnimationFrame(render);
              }
            },
            { threshold: 0.02 },
          )
        : null;
    observer?.observe(canvas);

    render(performance.now());
    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [audioEnergyRef, studyMode]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointerRef.current.x = Math.max(
      0,
      Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)),
    );
    pointerRef.current.y = Math.max(
      0,
      Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)),
    );
  };

  const triggerImpulse = () => {
    pointerRef.current.impulse = 1.0;
  };

  return (
    <section
      ref={sectionRef}
      id="lab"
      data-testid="visual-lab"
      className="relative z-10 py-20 sm:py-28 border-t border-white/10 bg-[#08080A]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="font-mono-tabular text-xs text-[#D92B2B] mb-2">
              <DecryptedText text="06 · Visual Laboratory" animateOn="view" />
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white text-balance">
              <BlurText text="Signal Synthesis & Interference Studies" />
            </h2>
          </div>
          <p className="text-sm text-[#9898A2] max-w-md">
            Move across the surface or click to disturb the harmonic field. When
            a 15-second track sample plays, sound dynamics modulate the
            geometry alongside scroll motion.
          </p>
        </div>

        <div ref={consoleRef} className="border border-white/15 bg-[#060607]">
          {/* Controls Header */}
          <div className="px-4 sm:px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
            <SegmentedControl
              layoutId="lab-mode-tab"
              ariaLabel="Select visual synthesis mode"
              value={studyMode}
              onChange={setStudyMode}
              options={[
                { id: 'phase-field', label: 'Phase Field' },
                { id: 'lissajous', label: 'Lissajous' },
                { id: 'spectral-grid', label: 'Spectral Grid' },
              ]}
            />

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <SlidersHorizontal
                  className="w-3.5 h-3.5 text-[#9898A2]"
                  aria-hidden="true"
                />
                <label
                  htmlFor="lab-sensitivity"
                  className="font-mono-tabular text-xs text-[#9898A2]"
                >
                  Gain
                </label>
                <input
                  id="lab-sensitivity"
                  type="range"
                  min={0.2}
                  max={1.2}
                  step={0.05}
                  value={sensitivity}
                  onChange={(e) => setSensitivity(Number(e.target.value))}
                  className="mt-range w-24 accent-[#D92B2B] cursor-pointer"
                />
              </div>

              {latestRelease?.tracks[0] && (
                <button
                  type="button"
                  onClick={() => playTrack(latestRelease.tracks[0], latestRelease)}
                  className={`ui-press inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium cursor-pointer ${
                    isPlaying
                      ? 'bg-[#D92B2B] text-white'
                      : 'bg-white text-[#060607] hover:bg-[#EAEAEA]'
                  }`}
                >
                  {isPlaying ? (
                    <EqualizerBars active bars={3} barClassName="bg-white" />
                  ) : (
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {isPlaying ? 'Signal Active' : 'Drive with Latest Track'}
                  </span>
                </button>
              )}
            </div>
          </div>

          <canvas
            ref={canvasRef}
            width={1120}
            height={420}
            onPointerMove={handlePointerMove}
            onClick={triggerImpulse}
            data-cursor="PULSE"
            aria-label="Experimental visual laboratory interactive synthesis canvas"
            className="w-full h-[260px] sm:h-[360px] lg:h-[420px] block cursor-crosshair"
          />
        </div>
      </div>
    </section>
  );
}
