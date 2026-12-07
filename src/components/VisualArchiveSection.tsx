import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSmoothScroll } from '../context/SmoothScrollContext';
import {
  MOTION_DURATION,
  MOTION_EASE,
  createModalVariants,
} from '../shared/motionSystem';
import { formatPublicReleaseDate } from '../shared/releaseLogic';
import type { ReleaseRecord } from '../shared/types';
import { ArtworkImage } from './ArtworkImage';
import { ParallaxLayer, ParallaxMediaFrame } from './Parallax';
import { TiltedCard } from './reactbits/Interactions';
import { BlurText, DecryptedText } from './reactbits/TextAnimations';
import { SectionReveal } from './ui/MotionPrimitives';

gsap.registerPlugin(ScrollTrigger);

interface VisualPlate {
  id: string;
  title: string;
  subtitle: string;
  src: string;
  aspect: 'square' | 'wide';
}

interface VisualArchiveSectionProps {
  releases: ReleaseRecord[];
}

export function VisualArchiveSection({ releases }: VisualArchiveSectionProps) {
  const plates = useMemo<VisualPlate[]>(() => {
    const items: VisualPlate[] = [];
    for (const rel of releases) {
      if (rel.artworkUrl) {
        items.push({
          id: `rel-${rel.id}`,
          title: rel.title,
          subtitle: `Cover Artwork · ${formatPublicReleaseDate(rel.releaseDate)}`,
          src: rel.artworkUrl,
          aspect: 'square',
        });
      }
    }
    items.push(
      {
        id: 'studio-monolith',
        title: 'Acoustic Chamber Architecture I',
        subtitle: 'Spatial Sound Installation Study',
        src: '/src/assets/images/hero_acoustic_monolith_1796161877435.jpg',
        aspect: 'wide',
      },
      {
        id: 'studio-refraction',
        title: 'Refraction Study II',
        subtitle: 'Optical Light & Frequency Dispersion',
        src: '/src/assets/images/visual_study_refraction_1796161877214.jpg',
        aspect: 'wide',
      },
      {
        id: 'studio-silhouette',
        title: 'Studio Session Atmosphere',
        subtitle: 'Analog Hardware & Late-Night Synthesis',
        src: '/src/assets/images/artist_studio_silhouette_1796161878983.jpg',
        aspect: 'wide',
      },
    );
    return items;
  }, [releases]);

  const prefersReduced = Boolean(useReducedMotion());
  const modalVariants = createModalVariants(prefersReduced);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const { capability, setScrollLocked } = useSmoothScroll();

  const sectionRef = useRef<HTMLElement | null>(null);
  const pinWrapperRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const ribbonRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const plateIndexRef = useRef<HTMLSpanElement | null>(null);

  const isPinnedMode = capability.allowPinnedHorizontal && plates.length > 3;

  // GSAP ScrollTrigger Pinned Horizontal Exhibition Gallery + inner-plate horizontal parallax
  useEffect(() => {
    const section = sectionRef.current;
    const pinEl = pinWrapperRef.current;
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!section || !pinEl || !viewport || !track || !isPinnedMode) return;

    const ctx = gsap.context(() => {
      const getTravelDistance = () =>
        Math.max(240, track.scrollWidth - viewport.clientWidth + 64);

      const innerImgs = gsap.utils.toArray<HTMLElement>(
        '[data-archive-plate-img]',
        track,
      );

      gsap.to(track, {
        x: () => -getTravelDistance(),
        ease: 'none',
        scrollTrigger: {
          trigger: pinEl,
          pin: true,
          scrub: 0.7,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          start: 'top 64px',
          end: () => `+=${getTravelDistance()}`,
          onUpdate: (self) => {
            if (progressBarRef.current) {
              progressBarRef.current.style.transform = `scaleX(${Math.max(0.04, self.progress)})`;
            }
            if (plateIndexRef.current) {
              const idx = Math.min(
                plates.length,
                Math.max(1, Math.round(self.progress * (plates.length - 1)) + 1),
              );
              plateIndexRef.current.textContent = `Plate ${String(idx).padStart(2, '0')} / ${String(plates.length).padStart(2, '0')}`;
            }
            if (ribbonRef.current) {
              const shift = Math.max(0, self.progress * 64);
              ribbonRef.current.style.transform = `translate3d(${shift.toFixed(1)}px, 0, 0)`;
            }
            // Counter-slide overscaled artwork inside each square mask as plates travel horizontally
            innerImgs.forEach((imgWrap, idx) => {
              const plateCenter = idx / Math.max(1, innerImgs.length - 1);
              const offset = Math.max(-1, Math.min(1, (self.progress - plateCenter) * 2.1));
              imgWrap.style.transform = `scale(1.085) translate3d(${(offset * 3.4).toFixed(2)}%, 0, 0)`;
            });
          },
        },
      });
    }, section);

    return () => ctx.revert();
  }, [isPinnedMode, plates.length]);

  // Lightbox keyboard bindings & scroll lock
  useEffect(() => {
    setScrollLocked(lightboxIdx !== null);
    return () => setScrollLocked(false);
  }, [lightboxIdx, setScrollLocked]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setLightboxIdx(null);
      } else if (ev.key === 'ArrowRight') {
        setLightboxIdx((i) => (i === null ? null : (i + 1) % plates.length));
      } else if (ev.key === 'ArrowLeft') {
        setLightboxIdx((i) =>
          i === null ? null : (i - 1 + plates.length) % plates.length,
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIdx, plates.length]);

  const activePlate = lightboxIdx !== null ? plates[lightboxIdx] : null;

  return (
    <section
      ref={sectionRef}
      id="visual-archive"
      data-testid="visual-archive"
      className="relative z-10 border-t border-white/10 bg-[#060607] overflow-x-clip"
    >
      {isPinnedMode ? (
        <div
          ref={pinWrapperRef}
          data-testid="visual-archive-pinned"
          className="py-14 xl:py-16 min-h-[calc(100svh-4rem)] flex flex-col justify-center"
        >
          <div className="max-w-7xl mx-auto w-full px-4 sm:px-8 mb-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <p className="font-mono-tabular text-xs text-[#D92B2B] mb-2">
                  <DecryptedText text="08 · Curated Artwork & Visual Plates" animateOn="view" />
                </p>
                <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white text-balance">
                  <BlurText text="Visual Archive & Cover Plates" />
                </h2>
              </div>
              <div className="flex flex-col items-start md:items-end gap-2">
                <span
                  ref={plateIndexRef}
                  className="font-mono-tabular text-xs text-[#EAEAEA]"
                >
                  Plate 01 / {String(plates.length).padStart(2, '0')}
                </span>
                <p className="text-sm text-[#9898A2] max-w-md md:text-right">
                  Scroll down to glide horizontally through exhibition cover
                  plates. Select any frame for full-screen inspection.
                </p>
              </div>
            </div>

            {/* Counter-drifting metadata index strip */}
            <div className="mt-4 overflow-hidden">
              <div
                ref={ribbonRef}
                className="font-mono-tabular text-[11px] text-[#767680] whitespace-nowrap will-change-transform"
              >
                Exhibition Index · Cover Artworks &amp; Studio Visual Studies · Monolith / Refraction / Hardware
              </div>
            </div>

            {/* Scrubbed Horizontal Gallery Progress Line */}
            <div className="mt-3 h-px w-full bg-white/10 overflow-hidden">
              <div
                ref={progressBarRef}
                className="h-full w-full bg-[#D92B2B] origin-left scale-x-[0.08] will-change-transform"
              />
            </div>
          </div>

          <div
            ref={viewportRef}
            className="max-w-7xl mx-auto w-full px-4 sm:px-8 overflow-visible"
          >
            <div
              ref={trackRef}
              data-testid="visual-archive-track"
              className="flex items-stretch gap-6 w-max will-change-transform"
            >
              {plates.map((plate, index) => (
                <TiltedCard
                  key={plate.id}
                  rotateAmplitude={4}
                  scaleOnHover={1.015}
                  imageParallaxPx={0}
                  className="w-[330px] xl:w-[390px] aspect-square shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxIdx(index)}
                    aria-label={`Open visual plate: ${plate.title}`}
                    data-cursor="VIEW"
                    className="focus-ring-inset group relative w-full h-full overflow-hidden border border-white/15 bg-[#0D0D10] text-left cursor-pointer"
                  >
                    <div
                      data-archive-plate-img
                      className="w-full h-full will-change-transform scale-[1.085]"
                    >
                      <ArtworkImage
                        src={plate.src}
                        alt={plate.title}
                        title={plate.title}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/15 to-transparent opacity-85 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-4">
                      <div className="flex items-center justify-between">
                        <span className="font-mono-tabular text-[11px] text-[#D92B2B] bg-[#060607]/85 px-2 py-0.5 border border-white/10">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="p-1.5 bg-[#060607]/80 border border-white/15 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                          <Expand className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      </div>
                      <div>
                        <p className="font-display text-base xl:text-lg font-bold text-white truncate">
                          {plate.title}
                        </p>
                        <p className="font-mono-tabular text-[11px] text-[#B4B4BE] truncate">
                          {plate.subtitle}
                        </p>
                      </div>
                    </div>
                  </button>
                </TiltedCard>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-20 sm:py-28">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <ParallaxLayer xRange={[-12, 12]} minWidth={768}>
              <p className="font-mono-tabular text-xs text-[#D92B2B] mb-2">
                <DecryptedText text="08 · Curated Artwork & Visual Plates" animateOn="view" />
              </p>
              <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white text-balance">
                <BlurText text="Visual Archive & Cover Plates" />
              </h2>
            </ParallaxLayer>
            <p className="text-sm text-[#9898A2] max-w-md">
              High-resolution cover artworks and studio visual studies from
              Manuel Tejada&apos;s discography. Select any image for full-frame
              inspection.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
            {plates.map((plate, index) => {
              const isHeroSpan = index === 0;
              return (
                <SectionReveal
                  key={plate.id}
                  delayIndex={index}
                  className={
                    isHeroSpan
                      ? 'col-span-2 row-span-2 aspect-square'
                      : 'aspect-square'
                  }
                >
                  <TiltedCard
                    rotateAmplitude={6}
                    scaleOnHover={1.02}
                    imageParallaxPx={9}
                    className="w-full h-full"
                  >
                    <button
                      type="button"
                      onClick={() => setLightboxIdx(index)}
                      aria-label={`Open visual plate: ${plate.title}`}
                      data-cursor="VIEW"
                      className="focus-ring-inset ui-press group relative w-full h-full overflow-hidden border border-white/15 bg-[#0D0D10] text-left cursor-pointer"
                    >
                    <ParallaxMediaFrame
                      intensity={0.85}
                      horizontalIntensity={index % 2 === 0 ? -0.35 : 0.35}
                      className="w-full h-full"
                    >
                      <ArtworkImage
                        src={plate.src}
                        alt={plate.title}
                        title={plate.title}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                      />
                    </ParallaxMediaFrame>
                    <div className="absolute inset-0 z-10 bg-gradient-to-t from-black/85 via-black/15 to-transparent opacity-80 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-3 sm:p-4">
                      <div className="flex justify-end">
                        <span className="p-1.5 bg-[#060607]/80 border border-white/15 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                          <Expand className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      </div>
                      <div>
                        <p className="font-display text-sm sm:text-base font-bold text-white truncate">
                          {plate.title}
                        </p>
                        <p className="font-mono-tabular text-[11px] text-[#B4B4BE] truncate">
                          {plate.subtitle}
                        </p>
                      </div>
                    </div>
                  </button>
                  </TiltedCard>
                </SectionReveal>
              );
            })}
          </div>
        </div>
      )}

      {/* Animated Lightbox Modal (portaled above section stacking contexts & floating chrome) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {activePlate && (
              <motion.div
                key="visual-archive-lightbox"
                role="dialog"
                aria-modal="true"
                aria-label={`Visual Archive Lightbox: ${activePlate.title}`}
                data-testid="visual-lightbox"
                data-lenis-prevent
                initial={modalVariants.backdrop.initial}
                animate={modalVariants.backdrop.animate}
                exit={modalVariants.backdrop.exit}
                className="fixed inset-0 z-[80] bg-[#050507]/97 flex flex-col justify-between p-4 sm:p-8"
                onClick={() => setLightboxIdx(null)}
              >
            <motion.div
              initial={modalVariants.panel.initial}
              animate={modalVariants.panel.animate}
              exit={modalVariants.panel.exit}
              className="flex flex-col justify-between flex-1 min-h-0"
            >
              <div
                className="flex items-center justify-between gap-4 border-b border-white/15 pb-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div>
                  <p className="font-mono-tabular text-xs text-[#D92B2B]">
                    Plate {(lightboxIdx ?? 0) + 1} / {plates.length}
                  </p>
                  <p className="font-display text-lg sm:text-xl text-white">
                    {activePlate.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxIdx(null)}
                  aria-label="Close lightbox"
                  className="ui-press p-2.5 border border-white/15 text-white hover:border-white/50 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div
                className="flex-1 flex items-center justify-center my-4 min-h-0"
                onClick={(e) => e.stopPropagation()}
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.img
                    key={activePlate.id}
                    src={activePlate.src}
                    alt={activePlate.title}
                    initial={prefersReduced ? false : { opacity: 0.2, scale: 0.985 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={prefersReduced ? undefined : { opacity: 0.2, scale: 0.985 }}
                    transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASE.expoOut }}
                    className="max-h-[72vh] max-w-full object-contain border border-white/15 bg-[#0A0A0D]"
                  />
                </AnimatePresence>
              </div>

              <div
                className="flex items-center justify-between gap-4 border-t border-white/15 pt-4"
                onClick={(e) => e.stopPropagation()}
              >
                <p className="font-mono-tabular text-xs text-[#9898A2]">
                  {activePlate.subtitle}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx((i) =>
                        i === null ? null : (i - 1 + plates.length) % plates.length,
                      )
                    }
                    aria-label="Previous plate"
                    className="ui-press inline-flex items-center gap-1 px-3 py-2 text-xs border border-white/15 text-white hover:border-white/50 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Prev</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx((i) =>
                        i === null ? null : (i + 1) % plates.length,
                      )
                    }
                    aria-label="Next plate"
                    className="ui-press inline-flex items-center gap-1 px-3 py-2 text-xs border border-white/15 text-white hover:border-white/50 cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </section>
  );
}
