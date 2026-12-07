import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Film, Maximize2, Play } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { useSmoothScroll } from '../context/SmoothScrollContext';
import type { CmsSection } from '../shared/cmsTypes';
import { MOTION_DURATION, MOTION_EASE } from '../shared/motionSystem';
import {
  formatPublicReleaseDate,
  sanitizePublicCopy,
} from '../shared/releaseLogic';
import type { ReleaseRecord, VideoItem } from '../shared/types';
import { ArtworkImage } from './ArtworkImage';
import { RefractionFieldOGL } from './ogl/RefractionFieldOGL';
import { MouseDepthLayer, ParallaxLayer, ParallaxMediaFrame } from './Parallax';
import { AuroraBackground } from './reactbits/Atmosphere';
import { Magnet, SpotlightCard, TiltedCard } from './reactbits/Interactions';
import { BlurText, DecryptedText } from './reactbits/TextAnimations';
import { EqualizerBars } from './ui/MotionPrimitives';

gsap.registerPlugin(ScrollTrigger);

interface AudiovisualSectionProps {
  videos: VideoItem[];
  latestRelease: ReleaseRecord | null;
  cmsSection?: CmsSection;
}

export function AudiovisualSection({
  videos,
  latestRelease,
  cmsSection,
}: AudiovisualSectionProps) {
  const visibleVideos = videos.filter(
    (v) => v.isPublished !== false && v.showOnHome !== false,
  );
  const [selectedId, setSelectedId] = useState<string>(
    cmsSection?.featuredVideoId || visibleVideos[0]?.id || 'generative-study',
  );
  const [embedActive, setEmbedActive] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const stageOuterRef = useRef<HTMLDivElement | null>(null);
  const reelListRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const { isPlaying, audioEnergyRef, playTrack } = useAudioPlayer();
  const { capability } = useSmoothScroll();

  const selectedVideo = visibleVideos.find((v) => v.id === selectedId) ?? null;
  const isGenerativeMode = selectedId === 'generative-study' || !selectedVideo;

  useEffect(() => {
    const section = sectionRef.current;
    const stageOuter = stageOuterRef.current;
    const reelList = reelListRef.current;
    if (!section || !stageOuter || !capability.smoothWheel) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        section,
        { backgroundColor: '#060607' },
        {
          backgroundColor: '#0A0D14',
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top 75%',
            end: 'center center',
            scrub: true,
          },
        },
      );

      gsap.fromTo(
        stageOuter,
        { y: 16, opacity: 0.55 },
        {
          y: 0,
          opacity: 1,
          duration: 0.65,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: stageOuter,
            start: 'top 95%',
            once: true,
          },
        },
      );

      if (
        reelList &&
        capability.allowParallax &&
        capability.parallaxMultiplier > 0 &&
        window.innerWidth >= 1024
      ) {
        const mult = capability.parallaxMultiplier;
        gsap.fromTo(
          reelList,
          { y: 24 * mult },
          {
            y: -22 * mult,
            ease: 'none',
            scrollTrigger: {
              trigger: stageOuter,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.6,
            },
          },
        );
      }
    }, section);

    return () => ctx.revert();
  }, [capability.allowParallax, capability.parallaxMultiplier, capability.smoothWheel]);

  useEffect(() => {
    setVideoError(false);
    if (
      selectedId !== 'generative-study' &&
      !visibleVideos.some((v) => v.id === selectedId) &&
      visibleVideos[0]
    ) {
      setSelectedId(visibleVideos[0].id);
    }
  }, [visibleVideos, selectedId]);

  const handleFullscreen = () => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
  };

  return (
    <section
      ref={sectionRef}
      id="audiovisual"
      className="relative z-10 py-20 sm:py-28 border-t border-white/10 bg-[#060607] overflow-hidden"
    >
      {/* Slow Background Aurora Layer (scroll + inverse cursor depth) */}
      <ParallaxLayer
        yRange={[-36, 36]}
        className="absolute inset-0 pointer-events-none"
      >
        <MouseDepthLayer depth={-0.75} maxShiftPx={24} className="w-full h-full">
          <AuroraBackground />
        </MouseDepthLayer>
      </ParallaxLayer>

      <div className="max-w-7xl mx-auto px-4 sm:px-8 relative z-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <ParallaxLayer xRange={[-16, 16]} minWidth={1024}>
            <p className="font-mono-tabular text-xs text-[#D92B2B] mb-2">
              <DecryptedText
                text={cmsSection?.kicker?.trim() || '05 · Audiovisual Works'}
                animateOn="view"
              />
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white text-balance">
              <BlurText text={cmsSection?.heading?.trim() || 'Visual Works & Sound Studies'} />
            </h2>
          </ParallaxLayer>
          <ParallaxLayer xRange={[16, -16]} minWidth={1024}>
            <p className="text-sm text-[#9898A2] max-w-md">
              {cmsSection?.subheading?.trim() ||
                'Official music videos, live performance films, and interactive visual studies synced with studio sound.'}
            </p>
          </ParallaxLayer>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Cinematic Player Stage */}
          <div ref={stageOuterRef} className="lg:col-span-8">
            <div
              ref={stageRef}
              className="relative aspect-video w-full bg-[#0A0A0D] border border-white/15 overflow-hidden"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`${selectedId}-${embedActive ? 'play' : 'poster'}`}
                  initial={{ opacity: 0.25 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0.25 }}
                  transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASE.expoOut }}
                  className="w-full h-full"
                >
              {isGenerativeMode ? (
                <div className="relative w-full h-full">
                  <RefractionFieldOGL
                    audioEnergyRef={audioEnergyRef}
                    className="absolute inset-0 w-full h-full"
                  />
                  <div className="absolute inset-x-0 bottom-0 z-20 p-5 sm:p-6 bg-gradient-to-t from-black/90 via-black/50 to-transparent flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <p className="font-mono-tabular text-xs text-[#D92B2B] mb-1">
                        Interactive Audiovisual Study · Live Signal Reactive
                      </p>
                      <h3 className="font-display text-xl text-white">
                        Refraction Field I — Studio Signal Study
                      </h3>
                    </div>
                    {latestRelease?.tracks[0] && (
                      <button
                        type="button"
                        onClick={() =>
                          playTrack(latestRelease.tracks[0], latestRelease)
                        }
                        className="ui-press inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white text-[#060607] hover:bg-[#EAEAEA] cursor-pointer whitespace-nowrap"
                      >
                        {isPlaying ? (
                          <EqualizerBars active bars={3} />
                        ) : (
                          <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {isPlaying
                            ? 'Audio Reactive Active'
                            : `Sync with ${latestRelease.tracks[0].title}`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              ) : embedActive ? (
                selectedVideo.sourceType === 'uploaded' ? (
                  videoError ? (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-[#0A0A0D] p-6 text-center">
                      <Film className="w-6 h-6 text-[#D92B2B] mb-2" aria-hidden="true" />
                      <p className="font-display text-lg text-white mb-1">
                        Video Stream Unavailable
                      </p>
                      <p className="text-xs text-[#9898A2] mb-4 max-w-sm">
                        This uploaded video could not be decoded in your browser.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setVideoError(false);
                          setEmbedActive(false);
                        }}
                        className="ui-press px-4 py-2 text-xs font-medium bg-white text-[#060607] hover:bg-[#EAEAEA] cursor-pointer"
                      >
                        Return to Poster
                      </button>
                    </div>
                  ) : (
                    <video
                      src={selectedVideo.embedUrl}
                      poster={selectedVideo.thumbnailUrl}
                      controls
                      autoPlay
                      playsInline
                      onError={() => setVideoError(true)}
                      className="w-full h-full object-contain bg-black"
                    />
                  )
                ) : (
                  <iframe
                    title={selectedVideo.title}
                    src={selectedVideo.embedUrl}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                    allowFullScreen
                    loading="lazy"
                    className="w-full h-full border-0"
                  />
                )
              ) : (
                <TiltedCard
                  rotateAmplitude={5}
                  scaleOnHover={1.014}
                  imageParallaxPx={10}
                  spotlightColor="rgba(217, 43, 43, 0.16)"
                  className="w-full h-full"
                >
                  <div className="relative w-full h-full">
                    <ParallaxMediaFrame
                      intensity={1.05}
                      zoomOut
                      className="w-full h-full"
                    >
                      <ArtworkImage
                        src={selectedVideo.thumbnailUrl}
                        alt={selectedVideo.title}
                        title={selectedVideo.title}
                        className="w-full h-full object-cover"
                      />
                    </ParallaxMediaFrame>
                    <div className="absolute inset-0 z-10 bg-gradient-to-t from-black/90 via-black/45 to-black/25 flex flex-col justify-between p-6">
                      <div className="flex items-center justify-between gap-4">
                        <span className="font-mono-tabular text-xs text-[#EAEAEA] bg-[#060607]/85 px-2.5 py-1 border border-white/15">
                          {selectedVideo.category || 'Official Visual'} ·{' '}
                          {formatPublicReleaseDate(selectedVideo.publishedAt)}
                        </span>
                        <button
                          type="button"
                          onClick={handleFullscreen}
                          aria-label="Toggle fullscreen video stage"
                          className="ui-press p-2 bg-[#060607]/85 border border-white/15 text-white hover:border-white/50 cursor-pointer"
                        >
                          <Maximize2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-end justify-between gap-4">
                        <div className="max-w-xl">
                          <h3 className="font-display text-2xl sm:text-3xl text-white mb-1.5">
                            {selectedVideo.title}
                          </h3>
                          <p className="text-xs sm:text-sm text-[#CCCCCC] line-clamp-2">
                            {sanitizePublicCopy(selectedVideo.description)}
                          </p>
                        </div>
                        <Magnet magnetStrength={0.18}>
                          <button
                            type="button"
                            onClick={() => setEmbedActive(true)}
                            data-cursor="WATCH"
                            className="ui-press inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Play className="w-4 h-4" aria-hidden="true" />
                            <span>Play Official Video</span>
                          </button>
                        </Magnet>
                      </div>
                    </div>
                  </div>
                </TiltedCard>
              )}
                </motion.div>
              </AnimatePresence>
            </div>

            {selectedVideo && !isGenerativeMode && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10 text-xs text-[#9898A2]">
                <div className="flex items-center gap-2">
                  <Film
                    className="w-4 h-4 text-[#D92B2B] shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    Official Video ·{' '}
                    {formatPublicReleaseDate(selectedVideo.publishedAt)}
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={handleFullscreen}
                    className="ui-press text-white hover:text-[#D92B2B] underline cursor-pointer"
                  >
                    Fullscreen
                  </button>
                  {embedActive && (
                    <button
                      type="button"
                      onClick={() => setEmbedActive(false)}
                      className="ui-press text-[#9898A2] hover:text-white underline cursor-pointer"
                    >
                      Reset Poster
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Gallery Selector List */}
          <div ref={reelListRef} className="lg:col-span-4 space-y-3 will-change-transform">
            <p className="font-mono-tabular text-xs text-[#9898A2] pb-2 border-b border-white/10">
              Visual Reels &amp; Studies ({visibleVideos.length + 1})
            </p>

            {visibleVideos.map((video) => {
              const active = selectedId === video.id;
              return (
                <SpotlightCard
                  key={video.id}
                  spotlightColor="rgba(217, 43, 43, 0.14)"
                  className={`border transition-colors ${
                    active
                      ? 'bg-[#141418] border-[#D92B2B]'
                      : 'bg-[#0D0D10] border-white/10 hover:border-white/30'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(video.id);
                      setEmbedActive(false);
                    }}
                    aria-pressed={active}
                    data-cursor="VIEW"
                    className="ui-press w-full text-left p-3 flex items-start gap-3 cursor-pointer"
                  >
                    <TiltedCard
                      rotateAmplitude={7}
                      scaleOnHover={1.03}
                      imageParallaxPx={5}
                      className="w-24 aspect-video shrink-0"
                    >
                      <ParallaxMediaFrame
                        intensity={0.7}
                        className="w-full h-full bg-[#060607] border border-white/10"
                      >
                        <ArtworkImage
                          src={video.thumbnailUrl}
                          alt={video.title}
                          title={video.title}
                          className="w-full h-full object-cover"
                        />
                      </ParallaxMediaFrame>
                    </TiltedCard>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-white line-clamp-2">
                        {video.title}
                      </p>
                      <p className="font-mono-tabular text-xs text-[#9898A2] mt-1">
                        {video.category || 'Official Visual'} · {formatPublicReleaseDate(video.publishedAt)}
                      </p>
                    </div>
                  </button>
                </SpotlightCard>
              );
            })}

            <SpotlightCard
              spotlightColor="rgba(217, 43, 43, 0.14)"
              className={`border transition-colors ${
                isGenerativeMode
                  ? 'bg-[#141418] border-[#D92B2B]'
                  : 'bg-[#0D0D10] border-white/10 hover:border-white/30'
              }`}
            >
              <button
                type="button"
                data-testid="audiovisual-generative-btn"
                onClick={() => {
                  setSelectedId('generative-study');
                  setEmbedActive(false);
                }}
                aria-pressed={isGenerativeMode}
                data-cursor="STUDY"
                className="ui-press w-full text-left p-3 flex items-start gap-3 cursor-pointer"
              >
                <TiltedCard
                  rotateAmplitude={7}
                  scaleOnHover={1.03}
                  imageParallaxPx={5}
                  className="w-24 aspect-video shrink-0"
                >
                  <ParallaxMediaFrame
                    intensity={0.7}
                    className="w-full h-full bg-[#060607] border border-white/10 relative flex items-center justify-center"
                  >
                    <img
                      src="/src/assets/images/visual_study_refraction_1796161877214.jpg"
                      alt="Refraction Study thumbnail"
                      className="w-full h-full object-cover opacity-70"
                    />
                    <Film
                      className="w-4 h-4 text-white absolute z-10"
                      aria-hidden="true"
                    />
                  </ParallaxMediaFrame>
                </TiltedCard>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-white">
                    Refraction Field I — Studio Signal Study
                  </p>
                  <p className="font-mono-tabular text-xs text-[#9898A2] mt-1">
                    Interactive Canvas · Audio-Reactive
                  </p>
                </div>
              </button>
            </SpotlightCard>
          </div>
        </div>
      </div>
    </section>
  );
}
