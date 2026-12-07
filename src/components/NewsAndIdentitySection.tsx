import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Disc3 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useSmoothScroll } from '../context/SmoothScrollContext';
import {
  formatPublicReleaseDate,
  sanitizePublicCopy,
} from '../shared/releaseLogic';
import type {
  AnnouncementItem,
  ArtistProfile,
  SiteContent,
} from '../shared/types';
import { ArtworkImage } from './ArtworkImage';
import { ParallaxLayer, ParallaxMediaFrame } from './Parallax';
import {
  AnimatedContent,
  SpotlightCard,
  TiltedCard,
} from './reactbits/Interactions';
import { BlurText, DecryptedText } from './reactbits/TextAnimations';

gsap.registerPlugin(ScrollTrigger);

interface NewsAndIdentitySectionProps {
  announcements: AnnouncementItem[];
  artist: ArtistProfile;
  content: SiteContent;
}

export function NewsAndIdentitySection({
  announcements,
  artist,
  content,
}: NewsAndIdentitySectionProps) {
  const { capability } = useSmoothScroll();
  const sectionRef = useRef<HTMLElement | null>(null);
  const cardsGridRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || !capability.smoothWheel) return;

    const ctx = gsap.context(() => {
      if (cardsGridRef.current) {
        const cards = gsap.utils.toArray<HTMLElement>(
          '[data-announcement-wrapper]',
          cardsGridRef.current,
        );
        if (cards.length > 0) {
          gsap.fromTo(
            cards,
            { y: 18, opacity: 0.25 },
            {
              y: 0,
              opacity: 1,
              duration: 0.58,
              stagger: 0.08,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: cardsGridRef.current,
                start: 'top 90%',
                once: true,
              },
            },
          );
        }
      }
    }, section);

    return () => ctx.revert();
  }, [announcements.length, capability.smoothWheel]);

  return (
    <section
      ref={sectionRef}
      id="news"
      className="relative z-10 py-20 sm:py-28 border-t border-white/10 bg-[#060607] overflow-x-clip"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-20">
        {/* Verified Dispatches & Announcements */}
        {announcements.length > 0 && (
          <div>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <ParallaxLayer xRange={[-14, 14]} minWidth={1024}>
                <p className="font-mono-tabular text-xs text-[#D92B2B] mb-2">
                  <DecryptedText text="09 · Dispatches" animateOn="view" />
                </p>
                <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white text-balance">
                  <BlurText text="News & Official Announcements" />
                </h2>
              </ParallaxLayer>
              <ParallaxLayer xRange={[14, -14]} minWidth={1024}>
                <p className="text-sm text-[#9898A2] max-w-md">
                  Release announcements, live session notes, and studio updates
                  from Manuel Tejada.
                </p>
              </ParallaxLayer>
            </div>

            <div
              ref={cardsGridRef}
              className="grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-white/10 pt-8"
            >
              {announcements.map((item, idx) => (
                <ParallaxLayer
                  key={item.id}
                  yRange={idx % 3 === 1 ? [18, -18] : [-8, 8]}
                  minWidth={1024}
                  className="h-full"
                >
                  <div data-announcement-wrapper className="h-full">
                    <SpotlightCard
                      spotlightColor="rgba(217, 43, 43, 0.16)"
                      className="border border-white/10 bg-[#0D0D10] h-full"
                    >
                      <article
                        data-testid="announcement-card"
                        className="p-6 h-full flex flex-col justify-between gap-5"
                      >
                        <div>
                          <p className="font-mono-tabular text-xs text-[#D92B2B] mb-2 capitalize">
                            {item.category} ·{' '}
                            {formatPublicReleaseDate(item.publishedAt)}
                          </p>
                          <h3 className="font-display text-xl font-bold text-white mb-3 text-balance">
                            {sanitizePublicCopy(item.title)}
                          </h3>
                          <p className="text-sm text-[#B4B4BE] leading-relaxed">
                            {sanitizePublicCopy(item.body)}
                          </p>
                        </div>
                        <p className="font-mono-tabular text-[11px] text-[#767680] pt-3 border-t border-white/10">
                          Manuel Tejada · Official Dispatch
                        </p>
                      </article>
                    </SpotlightCard>
                  </div>
                </ParallaxLayer>
              ))}
            </div>
          </div>
        )}

        {/* Artist Biography & Identity Verification Protocol */}
        <div
          id="artist"
          data-scrollspy-section
          className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch border-t border-white/10 pt-16"
        >
          <ParallaxLayer
            yRange={[16, -16]}
            minWidth={768}
            className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4"
          >
            <TiltedCard
              rotateAmplitude={5.5}
              scaleOnHover={1.018}
              imageParallaxPx={10}
              spotlightColor="rgba(217, 43, 43, 0.16)"
            >
              <ParallaxMediaFrame
                intensity={1.15}
                zoomOut
                className="border border-white/15 bg-[#0D0D10] aspect-[4/3] lg:aspect-[16/10]"
              >
                <img
                  src="/src/assets/images/artist_studio_silhouette_1796161878983.jpg"
                  alt="Electronic music studio silhouette atmosphere"
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </ParallaxMediaFrame>
            </TiltedCard>
            <SpotlightCard
              spotlightColor="rgba(217, 43, 43, 0.12)"
              className="border border-white/15 bg-[#0D0D10]"
            >
              <div className="p-4 flex items-center gap-4">
                <TiltedCard
                  rotateAmplitude={7}
                  scaleOnHover={1.03}
                  imageParallaxPx={5}
                  className="w-20 h-20 shrink-0"
                >
                  <ParallaxMediaFrame
                    intensity={0.65}
                    className="w-full h-full border border-white/15 bg-[#060607]"
                  >
                    <ArtworkImage
                      src={artist.imageUrl}
                      alt="Artist Portrait for Manuel Tejada"
                      title="Manuel Tejada"
                      className="w-full h-full object-cover"
                    />
                  </ParallaxMediaFrame>
                </TiltedCard>
              <div className="min-w-0">
                <p className="font-mono-tabular text-[11px] text-[#D92B2B]">
                  Artist Portrait
                </p>
                <p className="font-display text-lg text-white truncate">
                  {artist.name}
                </p>
                <p className="font-mono-tabular text-xs text-[#9898A2] truncate">
                  Electronic Composer &amp; Producer
                </p>
                </div>
              </div>
            </SpotlightCard>
          </ParallaxLayer>

          <ParallaxLayer
            yRange={[-12, 16]}
            minWidth={768}
            className="lg:col-span-7 flex flex-col justify-between"
          >
            <div>
              <p className="font-mono-tabular text-xs text-[#D92B2B] mb-2">
                <DecryptedText text="10 · Artist Profile" animateOn="view" />
              </p>
              <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white mb-6 text-balance">
                <BlurText text="Sound Practice & Studio Vision" />
              </h2>
              <p className="text-base sm:text-lg text-[#EAEAEA] leading-relaxed mb-5">
                {sanitizePublicCopy(artist.bio)}
              </p>
              <p className="text-sm text-[#9898A2] leading-relaxed mb-8">
                {sanitizePublicCopy(content.artistStatement)}
              </p>
            </div>

            <AnimatedContent distance={22} delay={0.08}>
              <SpotlightCard
                spotlightColor="rgba(255, 255, 255, 0.08)"
                className="border border-white/15 bg-[#0D0D10]"
              >
                <div className="p-6">
                  <div className="flex items-center gap-2 text-white mb-2">
                    <Disc3
                      className="w-4 h-4 text-[#D92B2B] shrink-0"
                      aria-hidden="true"
                    />
                    <h3 className="font-display text-base font-bold">
                      Editorial Scope
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm text-[#9898A2] leading-relaxed">
                    {sanitizePublicCopy(content.identityNotice)}
                  </p>
                </div>
              </SpotlightCard>
            </AnimatedContent>
          </ParallaxLayer>
        </div>
      </div>
    </section>
  );
}
