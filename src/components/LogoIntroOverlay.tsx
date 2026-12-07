import { gsap } from 'gsap';
import { useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSmoothScroll } from '../context/SmoothScrollContext';
import {
  type IntroStage,
  MT_SYMBOL_PATHS,
  MT_SYMBOL_VIEWBOX,
  WORDMARK_ASSET_SRC,
  WORDMARK_CROP,
  getIntroSchedule,
} from '../shared/introSequence';

interface LogoIntroOverlayProps {
  catalogReady: boolean;
  onComplete: () => void;
}

export function LogoIntroOverlay({
  catalogReady,
  onComplete,
}: LogoIntroOverlayProps) {
  const prefersReduced = Boolean(useReducedMotion());
  const { setScrollLocked } = useSmoothScroll();

  const [stage, setStage] = useState<IntroStage>('darkness');

  const overlayRef = useRef<HTMLDivElement | null>(null);
  const ambientRef = useRef<HTMLDivElement | null>(null);
  const lockupRef = useRef<HTMLDivElement | null>(null);
  const outlineGroupRef = useRef<SVGGElement | null>(null);
  const fillGroupRef = useRef<SVGGElement | null>(null);
  const wordmarkWrapRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLDivElement | null>(null);

  const mChevronRef = useRef<SVGPathElement | null>(null);
  const mBodyRef = useRef<SVGPathElement | null>(null);
  const tBarRef = useRef<SVGPathElement | null>(null);
  const tStemRef = useRef<SVGPathElement | null>(null);

  const catalogReadyRef = useRef(catalogReady);
  const holdReachedRef = useRef(false);
  const exitStartedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const triggerExit = useCallback(() => {
    if (exitStartedRef.current) return;
    exitStartedRef.current = true;
    setStage('exit');
    setScrollLocked(false);

    const overlay = overlayRef.current;
    const lockup = lockupRef.current;
    if (!overlay) {
      setStage('done');
      onCompleteRef.current();
      return;
    }

    const schedule = getIntroSchedule(prefersReduced);
    const durationSec = schedule.exitDurationMs / 1000;

    const exitTl = gsap.timeline({
      onComplete: () => {
        setStage('done');
        onCompleteRef.current();
      },
    });

    if (lockup && !prefersReduced) {
      exitTl.to(
        lockup,
        {
          scale: 1.022,
          opacity: 0,
          duration: durationSec * 0.85,
          ease: 'power2.inOut',
        },
        0,
      );
    }

    exitTl.to(
      overlay,
      {
        opacity: 0,
        duration: durationSec,
        ease: 'power2.inOut',
      },
      prefersReduced ? 0 : 0.08,
    );
  }, [prefersReduced, setScrollLocked]);

  // Keep catalogReadyRef synchronized and release exit if Stage 4 hold already finished
  useEffect(() => {
    catalogReadyRef.current = catalogReady;
    if (catalogReady && holdReachedRef.current && !exitStartedRef.current) {
      triggerExit();
    }
  }, [catalogReady, triggerExit]);

  // Lock page scroll only while the opaque intro screen covers the viewport
  useEffect(() => {
    setScrollLocked(true);
    return () => {
      setScrollLocked(false);
    };
  }, [setScrollLocked]);

  // Allow keyboard Escape to advance cleanly once past darkness
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && catalogReadyRef.current) {
        triggerExit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerExit]);

  // Main GSAP 5-stage intro choreography
  useEffect(() => {
    const overlay = overlayRef.current;
    const ambient = ambientRef.current;
    const lockup = lockupRef.current;
    const outlineGroup = outlineGroupRef.current;
    const fillGroup = fillGroupRef.current;
    const wordmarkWrap = wordmarkWrapRef.current;
    const sheen = sheenRef.current;
    const paths = [
      mChevronRef.current,
      mBodyRef.current,
      tBarRef.current,
      tStemRef.current,
    ];

    if (
      !overlay ||
      !ambient ||
      !lockup ||
      !outlineGroup ||
      !fillGroup ||
      !wordmarkWrap ||
      paths.some((p) => !p)
    ) {
      return;
    }

    const schedule = getIntroSchedule(prefersReduced);
    const tl = gsap.timeline();

    if (prefersReduced) {
      gsap.set(ambient, { opacity: 0.4 });
      gsap.set(outlineGroup, { opacity: 0 });
      gsap.set(fillGroup, { opacity: 1 });
      gsap.set(lockup, { opacity: 0, scale: 1 });
      gsap.set(wordmarkWrap, { opacity: 1, clipPath: 'inset(0 0% 0 0)' });

      tl.call(() => setStage('symbol'), undefined, schedule.darknessEndMs / 1000)
        .to(lockup, { opacity: 1, duration: 0.42, ease: 'power1.out' })
        .call(() => setStage('wordmark'), undefined, schedule.symbolEndMs / 1000)
        .call(() => setStage('hold'), undefined, schedule.wordmarkEndMs / 1000)
        .to({}, { duration: Math.max(0.25, (schedule.minExitStartMs - schedule.wordmarkEndMs) / 1000) })
        .call(() => {
          holdReachedRef.current = true;
          if (catalogReadyRef.current) {
            triggerExit();
          }
        });

      return () => {
        tl.kill();
      };
    }

    // Prepare path stroke lengths for progressive light-drawn outline
    const strokeLengths = paths.map((p) => {
      const len = Math.ceil(p!.getTotalLength());
      gsap.set(p, {
        strokeDasharray: len,
        strokeDashoffset: len,
      });
      return len;
    });

    gsap.set(ambient, { opacity: 0 });
    gsap.set(lockup, { opacity: 0, scale: 0.965 });
    gsap.set(outlineGroup, { opacity: 1 });
    gsap.set(fillGroup, { opacity: 0 });
    gsap.set(wordmarkWrap, {
      opacity: 0,
      clipPath: 'inset(0 100% 0 0)',
      scale: 1.015,
    });
    if (sheen) {
      gsap.set(sheen, { xPercent: -120, opacity: 0 });
    }

    const tDarkEnd = schedule.darknessEndMs / 1000; // ~0.36s
    const tWordmarkStart = 1.65;
    const tHoldStart = schedule.wordmarkEndMs / 1000; // ~2.55s
    const tExitStart = schedule.minExitStartMs / 1000; // ~3.35s

    // Stage 1 — Darkness settle
    tl.to(
      ambient,
      {
        opacity: 0.65,
        duration: tDarkEnd,
        ease: 'sine.out',
      },
      0,
    );

    // Stage 2 — Geometric MT symbol light outline reveal -> crisp white fill
    tl.call(() => setStage('symbol'), undefined, tDarkEnd);

    // Bring lockup container to full opacity fast so the light-drawn stroke stays luminous
    tl.to(
      lockup,
      {
        opacity: 1,
        duration: 0.2,
        ease: 'power1.out',
      },
      tDarkEnd,
    ).to(
      lockup,
      {
        scale: 1,
        duration: 1.35,
        ease: 'power2.out',
      },
      tDarkEnd,
    );

    const strokeOffsets = [0, 0.16, 0.32, 0.44];
    paths.forEach((pathEl, idx) => {
      if (!pathEl || strokeLengths[idx] <= 0) return;
      tl.to(
        pathEl,
        {
          strokeDashoffset: 0,
          duration: 0.92,
          ease: 'power2.inOut',
        },
        tDarkEnd + strokeOffsets[idx],
      );
    });

    // Crisp white solid fill settles in as outline strokes finish
    tl.to(
      fillGroup,
      {
        opacity: 1,
        duration: 0.56,
        ease: 'power2.out',
      },
      tDarkEnd + 0.88,
    );

    tl.to(
      outlineGroup,
      {
        opacity: 0.2,
        duration: 0.45,
        ease: 'power2.out',
      },
      tDarkEnd + 1.05,
    );

    // Stage 3 — Official MANUEL TEJADA wordmark reveal (horizontal light wipe + fade)
    tl.call(() => setStage('wordmark'), undefined, tWordmarkStart);

    tl.to(
      wordmarkWrap,
      {
        opacity: 1,
        clipPath: 'inset(0 0% 0 0)',
        scale: 1,
        duration: 0.9,
        ease: 'power3.out',
      },
      tWordmarkStart,
    );

    // Stage 4 — Hold full lockup cleanly on pure black with subtle restrained sheen
    tl.call(() => setStage('hold'), undefined, tHoldStart);

    if (sheen) {
      tl.to(
        sheen,
        {
          opacity: 1,
          duration: 0.16,
          ease: 'sine.out',
        },
        tHoldStart,
      )
        .to(
          sheen,
          {
            xPercent: 220,
            duration: 0.72,
            ease: 'sine.inOut',
          },
          tHoldStart,
        )
        .to(
          sheen,
          {
            opacity: 0,
            duration: 0.18,
            ease: 'sine.in',
          },
          tHoldStart + 0.58,
        );
    }

    // Stage 5 — Release into homepage once Stage 4 completes AND catalog is ready
    tl.call(
      () => {
        holdReachedRef.current = true;
        if (catalogReadyRef.current) {
          triggerExit();
        }
      },
      undefined,
      tExitStart,
    );

    return () => {
      tl.kill();
    };
  }, [prefersReduced, triggerExit]);

  return (
    <div
      ref={overlayRef}
      role="status"
      aria-label="Manuel Tejada"
      data-intro-stage={stage}
      className="fixed inset-0 z-[100] bg-[#000000] flex items-center justify-center px-6 select-none overflow-hidden"
    >
      {/* Minimal ambient depth vignette on pure black */}
      <div
        ref={ambientRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(255, 255, 255, 0.022) 0%, rgba(10, 10, 12, 0.01) 38%, rgba(0, 0, 0, 0) 70%)',
        }}
      />

      {/* Centered brand lockup: Geometric MT Symbol + Official MANUEL TEJADA Wordmark */}
      <div
        ref={lockupRef}
        className="relative flex flex-col items-center justify-center gap-6 sm:gap-7 md:gap-8 opacity-0 will-change-transform"
      >
        {/* Geometric MT Emblem (exact geometry from official WA0017 reference) */}
        <div className="relative w-[136px] sm:w-[178px] md:w-[214px] aspect-[864/308]">
          <svg
            viewBox={MT_SYMBOL_VIEWBOX}
            className="w-full h-full overflow-visible"
            aria-hidden="true"
            shapeRendering="geometricPrecision"
          >
            {/* Stage 2 progressive light-drawn outline */}
            <g
              ref={outlineGroupRef}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={2.6}
              strokeLinejoin="miter"
              strokeMiterlimit={4}
              style={{
                filter: 'drop-shadow(0 0 10px rgba(255, 255, 255, 0.42))',
              }}
            >
              <path ref={mChevronRef} d={MT_SYMBOL_PATHS.mChevron} />
              <path ref={mBodyRef} d={MT_SYMBOL_PATHS.mBody} />
              <path ref={tBarRef} d={MT_SYMBOL_PATHS.tBar} />
              <path ref={tStemRef} d={MT_SYMBOL_PATHS.tStem} />
            </g>

            {/* Pure crisp white geometric emblem */}
            <g ref={fillGroupRef} fill="#FFFFFF" className="opacity-0">
              <path d={MT_SYMBOL_PATHS.mChevron} />
              <path d={MT_SYMBOL_PATHS.mBody} />
              <path d={MT_SYMBOL_PATHS.tBar} />
              <path d={MT_SYMBOL_PATHS.tStem} />
            </g>
          </svg>
        </div>

        {/* Official MANUEL TEJADA Wordmark (exact lettering from WA0016 reference) */}
        <div
          ref={wordmarkWrapRef}
          className="relative w-[228px] sm:w-[298px] md:w-[358px] aspect-[492/48] overflow-hidden opacity-0 mix-blend-screen will-change-transform"
        >
          <img
            src={WORDMARK_ASSET_SRC}
            alt="Manuel Tejada"
            decoding="sync"
            loading="eager"
            draggable={false}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 max-w-none aspect-square object-contain brightness-[0.94] contrast-[1.45] pointer-events-none"
            style={{
              width: `${WORDMARK_CROP.imageScaleWidthPercent}%`,
            }}
          />
        </div>

        {/* Restrained single diagonal light sweep across lockup in Stage 4 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-10 -inset-y-6 overflow-hidden"
        >
          <div
            ref={sheenRef}
            className="h-full w-28 -skew-x-12 opacity-0"
            style={{
              background:
                'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.14) 50%, rgba(255,255,255,0) 100%)',
            }}
          />
        </div>
      </div>
    </div>
  );
}
