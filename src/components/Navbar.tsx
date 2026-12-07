import { Menu, Play, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { useSmoothScroll } from '../context/SmoothScrollContext';
import { isSafeCmsUrl } from '../shared/cmsLogic';
import type { CmsNavItem, CmsNavigationConfig } from '../shared/cmsTypes';
import {
  MOTION_DURATION,
  MOTION_EASE,
  MOTION_SPRING,
  createDrawerVariants,
  getStaggerDelaySec,
} from '../shared/motionSystem';
import {
  normalizeSectionHash,
  resolveActiveNavTarget,
} from '../shared/scrollSpy';
import { ManuelTejadaTypography } from './IntroWordmarkText';
import { EqualizerBars } from './ui/MotionPrimitives';

export type ActivePage = 'home' | 'admin' | 'custom-page';

interface NavbarProps {
  activePage: ActivePage;
  activeCustomSlug?: string | null;
  activeSectionId?: string | null;
  orderedSectionIds?: string[];
  onNavigatePage: (page: ActivePage, sectionId?: string) => void;
  onNavigateCustomPage?: (slug: string) => void;
  onPlayLatest: () => void;
  hasLatestTrack: boolean;
  navigation?: CmsNavigationConfig;
}

const DEFAULT_NAV_ITEMS: CmsNavItem[] = [
  { id: 'nav-releases', label: 'Releases', targetType: 'section', target: 'latest', visible: true },
  { id: 'nav-timeline', label: 'Timeline', targetType: 'section', target: 'timeline', visible: true },
  { id: 'nav-lab', label: 'Lab', targetType: 'section', target: 'lab', visible: true },
  { id: 'nav-archive', label: 'Archive', targetType: 'section', target: 'archive', visible: true },
];

const FALLBACK_ORDERED_SECTIONS = [
  'intro',
  'latest',
  'music',
  'timeline',
  'previews',
  'audiovisual',
  'lab',
  'space-3d',
  'visual-archive',
  'news',
  'artist',
  'archive',
  'contact',
];

export function Navbar({
  activePage,
  activeCustomSlug = null,
  activeSectionId = null,
  orderedSectionIds = [],
  onNavigatePage,
  onNavigateCustomPage,
  onPlayLatest,
  hasLatestTrack,
  navigation,
}: NavbarProps) {
  const prefersReduced = Boolean(useReducedMotion());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const { subscribeScroll, setScrollLocked } = useSmoothScroll();
  const { isPlaying } = useAudioPlayer();

  const navItems = navigation?.items?.filter((i) => i.visible) ?? DEFAULT_NAV_ITEMS;
  const brandTitle = navigation?.brandTitle?.trim() || 'Manuel Tejada';
  const ctaLabel = navigation?.ctaLabel?.trim() || 'Play Latest';
  const isPlayCta = (navigation?.ctaMode || 'play-latest') === 'play-latest';
  const drawerVariants = createDrawerVariants(prefersReduced);

  // Scroll hairline & sticky header backdrop polarity
  useEffect(() => {
    return subscribeScroll(({ scrollY, progress }) => {
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${progress})`;
      }
      const nextScrolled = scrollY > 48;
      setIsScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));
    });
  }, [subscribeScroll]);

  useEffect(() => {
    setScrollLocked(mobileMenuOpen);
    return () => setScrollLocked(false);
  }, [mobileMenuOpen, setScrollLocked]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const resolvedNavSectionTarget = useMemo(() => {
    if (activePage !== 'home') return null;
    const sections =
      orderedSectionIds.length > 0 ? orderedSectionIds : FALLBACK_ORDERED_SECTIONS;
    return resolveActiveNavTarget({
      activeSectionId,
      navItems,
      orderedSectionIds: sections,
    });
  }, [activePage, activeSectionId, navItems, orderedSectionIds]);

  const handleNavItemClick = (item: CmsNavItem) => {
    setMobileMenuOpen(false);
    if (item.targetType === 'page') {
      onNavigateCustomPage?.(item.target);
      return;
    }
    if (item.targetType === 'external' && isSafeCmsUrl(item.target)) {
      window.open(item.target, '_blank', 'noopener,noreferrer');
      return;
    }
    onNavigatePage('home', item.target);
  };

  const handleCtaAction = () => {
    setMobileMenuOpen(false);
    const mode = navigation?.ctaMode || 'play-latest';
    const target = navigation?.ctaTarget || '';
    if (mode === 'section' && target) {
      onNavigatePage('home', target.replace(/^#/, ''));
      return;
    }
    if (mode === 'page' && target) {
      onNavigateCustomPage?.(target);
      return;
    }
    if (mode === 'external' && isSafeCmsUrl(target)) {
      window.open(target, '_blank', 'noopener,noreferrer');
      return;
    }
    onPlayLatest();
  };

  const currentNavKey =
    activePage === 'admin'
      ? 'admin'
      : activePage === 'custom-page'
        ? `page:${activeCustomSlug}`
        : resolvedNavSectionTarget;

  return (
    <header
      data-site-header
      className={`sticky top-0 z-30 border-b transition-colors duration-300 ${
        isScrolled
          ? 'border-white/15 bg-[#060607]/98'
          : 'border-white/10 bg-[#060607]/86'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Wordmark */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onNavigatePage('home', 'intro');
          }}
          data-cursor="HOME"
          aria-label={brandTitle}
          className="ui-press inline-flex items-center py-2 text-[11px] sm:text-[13px] md:text-[12px] lg:text-[15px] xl:text-[17.5px] font-bold text-white whitespace-nowrap shrink-0 cursor-pointer hover:text-[#D92B2B] transition-colors"
        >
          <ManuelTejadaTypography
            text={brandTitle.toUpperCase()}
            animate={false}
            singleLine
            capHeightEm={0.74}
          />
        </button>

        {/* Zone 2: Concise Single-Line Navigation Links synchronized with ScrollSpy */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-7 text-sm text-[#9898A2]"
        >
          {navItems.map((item) => {
            const matchKey =
              item.targetType === 'page'
                ? `page:${item.target}`
                : (normalizeSectionHash(item.target) ?? item.target);
            const isActive =
              item.targetType !== 'external' && currentNavKey === matchKey;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavItemClick(item)}
                aria-current={
                  isActive
                    ? item.targetType === 'page'
                      ? 'page'
                      : 'location'
                    : undefined
                }
                className={`ui-press relative py-1 whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive ? 'text-white' : 'hover:text-white ui-link-underline'
                }`}
              >
                <span>{item.label}</span>
                {isActive && (
                  <motion.span
                    layoutId="navbar-active-underline"
                    transition={prefersReduced ? { duration: 0 } : MOTION_SPRING.snappy}
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-px h-[1.5px] bg-[#D92B2B]"
                  />
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onNavigatePage('admin');
            }}
            aria-current={currentNavKey === 'admin' ? 'page' : undefined}
            className={`ui-press relative py-1 whitespace-nowrap shrink-0 cursor-pointer ${
              currentNavKey === 'admin' ? 'text-white' : 'hover:text-white ui-link-underline'
            }`}
          >
            <span>Admin</span>
            {currentNavKey === 'admin' && (
              <motion.span
                layoutId="navbar-active-underline"
                transition={prefersReduced ? { duration: 0 } : MOTION_SPRING.snappy}
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-px h-[1.5px] bg-[#D92B2B]"
              />
            )}
          </button>
        </nav>

        {/* Zone 3: 1 Primary Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          {activePage === 'admin' ? (
            <button
              type="button"
              onClick={() => onNavigatePage('home', 'intro')}
              className="ui-press px-4 min-h-[40px] text-xs font-medium bg-white text-[#060607] hover:bg-[#EAEAEA] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Artist Site
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCtaAction}
              disabled={isPlayCta && !hasLatestTrack}
              aria-pressed={isPlayCta ? isPlaying : undefined}
              data-cursor="PLAY"
              className="ui-press inline-flex items-center gap-2 px-4 min-h-[40px] text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {isPlayCta && isPlaying ? (
                <EqualizerBars active bars={3} barClassName="bg-white" />
              ) : (
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{ctaLabel}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            className="ui-press md:hidden inline-flex items-center justify-center w-11 h-11 text-[#EAEAEA] border border-white/15 hover:border-white/40 cursor-pointer"
          >
            <AnimatePresence mode="wait" initial={false}>
              {mobileMenuOpen ? (
                <motion.span
                  key="close-icon"
                  initial={prefersReduced ? false : { opacity: 0, rotate: -45, scale: 0.85 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={prefersReduced ? undefined : { opacity: 0, rotate: 45, scale: 0.85 }}
                  transition={{ duration: MOTION_DURATION.micro, ease: MOTION_EASE.expoOut }}
                  className="inline-flex"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </motion.span>
              ) : (
                <motion.span
                  key="menu-icon"
                  initial={prefersReduced ? false : { opacity: 0, rotate: 45, scale: 0.85 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={prefersReduced ? undefined : { opacity: 0, rotate: -45, scale: 0.85 }}
                  transition={{ duration: MOTION_DURATION.micro, ease: MOTION_EASE.expoOut }}
                  className="inline-flex"
                >
                  <Menu className="w-5 h-5" aria-hidden="true" />
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </div>
      </div>

      {/* Zero-Rerender Scroll Progress Hairline */}
      <div className="h-[1.5px] w-full bg-white/5 overflow-hidden">
        <div
          ref={progressBarRef}
          data-testid="scroll-progress-bar"
          className="h-full bg-[#D92B2B] origin-left scale-x-0 will-change-transform"
        />
      </div>

      {/* Mobile Touch-Friendly Animated Drawer (44px+ touch targets) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.nav
            key="mobile-nav-drawer"
            aria-label="Mobile Navigation"
            data-lenis-prevent
            initial={drawerVariants.initial}
            animate={drawerVariants.animate}
            exit={drawerVariants.exit}
            className="md:hidden border-t border-white/10 bg-[#0A0A0D] px-4 py-4 flex flex-col gap-1 text-sm max-h-[80vh] overflow-y-auto"
          >
            {navItems.map((item, idx) => {
              const matchKey =
                item.targetType === 'page'
                  ? `page:${item.target}`
                  : (normalizeSectionHash(item.target) ?? item.target);
              const isActive =
                item.targetType !== 'external' && currentNavKey === matchKey;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  initial={prefersReduced ? false : { opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    duration: MOTION_DURATION.fast,
                    delay: prefersReduced ? 0 : getStaggerDelaySec(idx, 0.035, 0.2),
                    ease: MOTION_EASE.expoOut,
                  }}
                  onClick={() => handleNavItemClick(item)}
                  aria-current={
                    isActive
                      ? item.targetType === 'page'
                        ? 'page'
                        : 'location'
                      : undefined
                  }
                  className={`ui-press text-left min-h-[44px] px-2 flex items-center justify-between border-b border-white/5 cursor-pointer ${
                    isActive
                      ? 'text-white font-medium'
                      : 'text-[#EAEAEA] hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="w-1.5 h-1.5 bg-[#D92B2B]" aria-hidden="true" />
                  )}
                </motion.button>
              );
            })}
            <motion.button
              type="button"
              initial={prefersReduced ? false : { opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{
                duration: MOTION_DURATION.fast,
                delay: prefersReduced
                  ? 0
                  : getStaggerDelaySec(navItems.length, 0.035, 0.22),
                ease: MOTION_EASE.expoOut,
              }}
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigatePage('admin');
              }}
              className="ui-press text-left min-h-[44px] px-2 flex items-center text-[#D92B2B] font-medium cursor-pointer"
            >
              Admin Console
            </motion.button>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
