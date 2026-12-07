import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { BackToTopButton } from './components/BackToTopButton';
import { CmsSectionRenderer } from './components/CmsSectionRenderer';
import { CustomCursor } from './components/CustomCursor';
import { LogoIntroOverlay } from './components/LogoIntroOverlay';
import { type ActivePage, Navbar } from './components/Navbar';
import { PersistentPlayer } from './components/PersistentPlayer';
import { ReleaseDetailModal } from './components/ReleaseDetailModal';
import {
  AudioPlayerProvider,
  useAudioPlayer,
} from './context/AudioPlayerContext';
import { PointerParallaxProvider } from './context/PointerParallaxContext';
import {
  SmoothScrollProvider,
  useSmoothScroll,
} from './context/SmoothScrollContext';
import { createDefaultCmsState, isSafeCmsUrl } from './shared/cmsLogic';
import { shouldSkipIntro } from './shared/introSequence';
import { MOTION_DURATION, MOTION_EASE } from './shared/motionSystem';
import {
  computeActiveSectionId,
  normalizeSectionHash,
  type SectionLayoutRect,
} from './shared/scrollSpy';
import {
  OFFICIAL_SPOTIFY_ARTIST_URL,
  type PublicCatalogResponse,
  type ReleaseRecord,
} from './shared/types';

gsap.registerPlugin(ScrollTrigger);

function getStickyHeaderHeight(): number {
  const header = document.querySelector<HTMLElement>('[data-site-header]');
  const h = header?.getBoundingClientRect().height;
  return h && h > 0 ? Math.round(h) : 64;
}

function measureHomeSections(scrollY: number): SectionLayoutRect[] {
  const main = document.querySelector('main');
  if (!main) return [];
  const seen = new Set<string>();
  const nodes: HTMLElement[] = [];

  main.querySelectorAll<HTMLElement>('section[id], [data-scrollspy-section][id]').forEach((el) => {
    const id = el.id;
    if (!id || seen.has(id)) return;
    // Skip hidden responsive blocks whose height is 0
    const rect = el.getBoundingClientRect();
    if (rect.height <= 0) return;
    seen.add(id);
    nodes.push(el);
  });

  return nodes.map((el) => {
    const rect = el.getBoundingClientRect();
    const top = rect.top + scrollY;
    return {
      id: el.id,
      top,
      bottom: top + rect.height,
    };
  });
}

function ArtistSiteShell() {
  const [catalog, setCatalog] = useState<PublicCatalogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activePage, setActivePage] = useState<ActivePage>(() => {
    if (window.location.hash === '#admin') return 'admin';
    if (window.location.hash.startsWith('#page/')) return 'custom-page';
    return 'home';
  });
  const [activeCustomSlug, setActiveCustomSlug] = useState<string | null>(() =>
    window.location.hash.startsWith('#page/')
      ? window.location.hash.slice('#page/'.length).trim()
      : null,
  );
  const [activeSectionId, setActiveSectionId] = useState<string | null>(
    () => normalizeSectionHash(window.location.hash) ?? 'intro',
  );
  const [orderedSectionIds, setOrderedSectionIds] = useState<string[]>([]);
  const [mount3D, setMount3D] = useState(() => {
    const h = normalizeSectionHash(window.location.hash);
    return h === 'space-3d';
  });
  const [inspectedRelease, setInspectedRelease] =
    useState<ReleaseRecord | null>(null);
  const [showIntro, setShowIntro] = useState<boolean>(() =>
    !shouldSkipIntro({
      search: window.location.search,
      hash: window.location.hash,
    }),
  );

  const {
    playTrack,
    togglePlayPause,
    setCatalogQueueDefaults,
    currentItem,
  } = useAudioPlayer();
  const { scrollTo, refreshScrollTriggers, subscribeScroll } = useSmoothScroll();
  const prefersReduced = useReducedMotion();

  const suppressSpyUntilRef = useRef<number>(0);
  const activeSectionRef = useRef<string | null>(activeSectionId);
  activeSectionRef.current = activeSectionId;
  const activePageRef = useRef<ActivePage>(activePage);
  activePageRef.current = activePage;
  const showIntroRef = useRef<boolean>(showIntro);
  showIntroRef.current = showIntro;
  const historyScrollTimerRef = useRef<number | null>(null);
  const navScrollTimerRef = useRef<number | null>(null);
  const hasScrolledOutOfInitialHeroRef = useRef<boolean>(
    Boolean(normalizeSectionHash(window.location.hash)),
  );
  const pendingDeepLinkHandledRef = useRef<boolean>(false);

  const fetchCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/catalog');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as PublicCatalogResponse;
      setCatalog(data);
      setCatalogQueueDefaults(data.releases);
      setError(null);
    } catch {
      setError('Unable to load the Manuel Tejada catalog right now.');
    } finally {
      setLoading(false);
    }
  }, [setCatalogQueueDefaults]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const cms = useMemo(
    () => catalog?.cms ?? createDefaultCmsState(),
    [catalog?.cms],
  );

  const activeCmsPage = useMemo(() => {
    if (activePage === 'custom-page' && activeCustomSlug) {
      const matched = cms.pages.find(
        (p) => p.slug === activeCustomSlug && p.status === 'published',
      );
      if (matched) return matched;
    }
    return cms.pages.find((p) => p.slug === 'home') ?? cms.pages[0];
  }, [activeCustomSlug, activePage, cms.pages]);

  // Synchronize document title with active view / CMS page
  useEffect(() => {
    if (activePage === 'admin') {
      document.title = 'Manuel Tejada — Admin Studio';
    } else if (activePage === 'custom-page' && activeCmsPage) {
      document.title = `Manuel Tejada — ${activeCmsPage.title}`;
    } else {
      document.title = 'Manuel Tejada — Electronic Music Producer & Official Archive';
    }
  }, [activePage, activeCmsPage]);

  // Cancel programmatic scroll suppression immediately if user manually takes over scroll
  useEffect(() => {
    const releaseSuppression = () => {
      suppressSpyUntilRef.current = 0;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'ArrowDown' ||
        e.key === 'ArrowUp' ||
        e.key === 'PageDown' ||
        e.key === 'PageUp' ||
        e.key === 'Home' ||
        e.key === 'End'
      ) {
        suppressSpyUntilRef.current = 0;
      }
    };
    window.addEventListener('wheel', releaseSuppression, { passive: true });
    window.addEventListener('touchstart', releaseSuppression, { passive: true });
    window.addEventListener('keydown', onKeyDown, { passive: true });
    return () => {
      window.removeEventListener('wheel', releaseSuppression);
      window.removeEventListener('touchstart', releaseSuppression);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Disable automatic browser scroll restoration so Lenis + ScrollSpy own Back/Forward positioning
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  // Scroll cleanly to initial deep-linked section hash once catalog finishes loading
  useEffect(() => {
    if (loading || pendingDeepLinkHandledRef.current) return;
    pendingDeepLinkHandledRef.current = true;
    refreshScrollTriggers();

    const rawHash = window.location.hash;
    const resolved = normalizeSectionHash(rawHash);
    if (resolved) {
      if (resolved === 'space-3d') setMount3D(true);
      suppressSpyUntilRef.current = performance.now() + 1400;
      activeSectionRef.current = resolved;
      setActiveSectionId(resolved);
      if (rawHash !== `#${resolved}`) {
        window.history.replaceState(window.history.state, '', `#${resolved}`);
      }
      requestAnimationFrame(() => {
        refreshScrollTriggers();
        requestAnimationFrame(() => {
          const target = document.getElementById(resolved);
          if (target) {
            scrollTo(target, {
              offset: -getStickyHeaderHeight(),
              immediate: true,
            });
          }
        });
      });
    }
  }, [loading, refreshScrollTriggers, scrollTo]);

  // Recalculate Lenis & GSAP metrics when active page or 3D canvas changes
  useEffect(() => {
    if (!loading) {
      refreshScrollTriggers();
    }
  }, [loading, activePage, activeCustomSlug, mount3D, refreshScrollTriggers]);

  // Handle Browser Back / Forward (popstate + hashchange) across pages AND home sections
  useEffect(() => {
    const syncFromLocationHash = () => {
      if (historyScrollTimerRef.current !== null) {
        window.clearTimeout(historyScrollTimerRef.current);
        historyScrollTimerRef.current = null;
      }

      const h = window.location.hash;
      if (h === '#admin') {
        activePageRef.current = 'admin';
        suppressSpyUntilRef.current = performance.now() + 1400;
        setActivePage('admin');
        setActiveCustomSlug(null);
        setActiveSectionId(null);
        scrollTo(0, { immediate: true });
        return;
      }
      if (h.startsWith('#page/')) {
        activePageRef.current = 'custom-page';
        suppressSpyUntilRef.current = performance.now() + 1400;
        setActiveCustomSlug(h.slice('#page/'.length).trim());
        setActivePage('custom-page');
        setActiveSectionId(null);
        scrollTo(0, { immediate: true });
        return;
      }

      const targetSection = normalizeSectionHash(h);
      const switchingToHome = activePageRef.current !== 'home';
      activePageRef.current = 'home';
      setActivePage('home');
      setActiveCustomSlug(null);
      suppressSpyUntilRef.current = performance.now() + 950;

      if (!targetSection || targetSection === 'intro') {
        activeSectionRef.current = 'intro';
        setActiveSectionId('intro');
        historyScrollTimerRef.current = window.setTimeout(() => {
          historyScrollTimerRef.current = null;
          scrollTo(0, { immediate: switchingToHome });
        }, switchingToHome ? 140 : 16);
        return;
      }

      if (h !== `#${targetSection}`) {
        window.history.replaceState(window.history.state, '', `#${targetSection}`);
      }
      if (targetSection === 'space-3d') setMount3D(true);
      activeSectionRef.current = targetSection;
      setActiveSectionId(targetSection);
      hasScrolledOutOfInitialHeroRef.current = true;

      historyScrollTimerRef.current = window.setTimeout(() => {
        historyScrollTimerRef.current = null;
        const el = document.getElementById(targetSection);
        if (el) {
          scrollTo(el, {
            offset: -getStickyHeaderHeight(),
            immediate: switchingToHome,
          });
        }
      }, switchingToHome ? 160 : 20);
    };

    window.addEventListener('hashchange', syncFromLocationHash);
    window.addEventListener('popstate', syncFromLocationHash);
    return () => {
      if (historyScrollTimerRef.current !== null) {
        window.clearTimeout(historyScrollTimerRef.current);
        historyScrollTimerRef.current = null;
      }
      window.removeEventListener('hashchange', syncFromLocationHash);
      window.removeEventListener('popstate', syncFromLocationHash);
    };
  }, [scrollTo]);

  // Unified ScrollSpy: continuously syncs active section & URL hash without history spam or flicker
  useEffect(() => {
    if (loading || activePage !== 'home' || showIntro) return;

    let rafPending = 0;

    const evaluate = (scrollY: number) => {
      if (activePageRef.current !== 'home' || showIntroRef.current) {
        return;
      }
      if (performance.now() < suppressSpyUntilRef.current) {
        return;
      }

      const sections = measureHomeSections(scrollY);
      if (sections.length === 0) return;

      const ids = sections.map((s) => s.id);
      setOrderedSectionIds((prev) =>
        prev.length === ids.length && prev.every((id, i) => id === ids[i])
          ? prev
          : ids,
      );

      const headerHeight = getStickyHeaderHeight();
      const docHeight = Math.max(
        document.documentElement.scrollHeight,
        document.body.scrollHeight,
      );

      const nextActive = computeActiveSectionId({
        sections,
        scrollY,
        viewportHeight: window.innerHeight || 900,
        docHeight,
        headerHeight,
        previousActiveId: activeSectionRef.current,
        hysteresisPx: 28,
      });

      if (!nextActive) return;

      if (nextActive !== 'intro' || scrollY > 48) {
        hasScrolledOutOfInitialHeroRef.current = true;
      }

      if (activeSectionRef.current !== nextActive) {
        activeSectionRef.current = nextActive;
        setActiveSectionId(nextActive);
      }

      const targetHash = `#${nextActive}`;
      const shouldUpdateUrl =
        nextActive !== 'intro' ||
        hasScrolledOutOfInitialHeroRef.current ||
        Boolean(window.location.hash);

      if (shouldUpdateUrl && window.location.hash !== targetHash) {
        window.history.replaceState(window.history.state, '', targetHash);
      }
    };

    const scheduleEval = () => {
      if (rafPending) return;
      rafPending = requestAnimationFrame(() => {
        rafPending = 0;
        evaluate(window.scrollY);
      });
    };

    const onWindowScroll = () => {
      evaluate(window.scrollY);
    };

    const unsubScroll = subscribeScroll(({ scrollY }) => {
      evaluate(scrollY);
    });
    window.addEventListener('scroll', onWindowScroll, { passive: true });

    // Observe dynamic height changes (3D Space mount, archive filters, CMS updates)
    const mainEl = document.querySelector('main');
    const resizeObserver =
      mainEl && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => scheduleEval())
        : null;
    if (mainEl && resizeObserver) {
      resizeObserver.observe(mainEl);
    }

    // Observe section intersections as an additional reliability trigger for sticky/pinned bands
    const sectionElements = Array.from(
      document.querySelectorAll<HTMLElement>(
        'main section[id], main [data-scrollspy-section][id]',
      ),
    );
    const io =
      typeof IntersectionObserver !== 'undefined' && sectionElements.length > 0
        ? new IntersectionObserver(() => scheduleEval(), {
            rootMargin: `-${getStickyHeaderHeight()}px 0px -35% 0px`,
            threshold: [0, 0.25, 0.6],
          })
        : null;
    sectionElements.forEach((el) => io?.observe(el));

    // Initial evaluation pass
    evaluate(window.scrollY);

    return () => {
      if (rafPending) cancelAnimationFrame(rafPending);
      unsubScroll();
      window.removeEventListener('scroll', onWindowScroll);
      resizeObserver?.disconnect();
      io?.disconnect();
    };
  }, [loading, activePage, showIntro, activeCmsPage?.sections.length, subscribeScroll]);

  // Lazy-mount Three.js 3D space when #space-3d approaches viewport
  useEffect(() => {
    if (activePage !== 'home') return;
    const target = document.getElementById('space-3d');
    if (!target || typeof IntersectionObserver === 'undefined') {
      setMount3D(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setMount3D(true);
          observer.disconnect();
        }
      },
      { rootMargin: '500px 0px' },
    );
    observer.observe(target);
    return () => {
      observer.disconnect();
    };
  }, [activePage, loading, activeCmsPage?.sections.length]);

  const handleNavigatePage = useCallback(
    (page: ActivePage, sectionId?: string) => {
      if (navScrollTimerRef.current !== null) {
        window.clearTimeout(navScrollTimerRef.current);
        navScrollTimerRef.current = null;
      }

      const switchingPage = page !== activePageRef.current;
      activePageRef.current = page;
      setActivePage(page);

      if (page === 'admin') {
        suppressSpyUntilRef.current = performance.now() + 1400;
        activeSectionRef.current = null;
        setActiveCustomSlug(null);
        setActiveSectionId(null);
        if (window.location.hash !== '#admin') {
          window.history.pushState({ page: 'admin' }, '', '#admin');
        }
        scrollTo(0, { immediate: switchingPage });
        return;
      }

      if (page === 'home') {
        setActiveCustomSlug(null);
      }

      if (sectionId) {
        const resolved = normalizeSectionHash(sectionId) ?? sectionId;
        if (resolved === 'space-3d') setMount3D(true);
        const targetHash = `#${resolved}`;

        suppressSpyUntilRef.current = performance.now() + 950;
        hasScrolledOutOfInitialHeroRef.current = true;
        activeSectionRef.current = resolved;
        setActiveSectionId(resolved);

        if (window.location.hash !== targetHash) {
          window.history.pushState({ section: resolved }, '', targetHash);
        }

        navScrollTimerRef.current = window.setTimeout(
          () => {
            navScrollTimerRef.current = null;
            if (resolved === 'intro') {
              scrollTo(0, { immediate: switchingPage });
              return;
            }
            const el = document.getElementById(resolved);
            if (el) {
              scrollTo(el, {
                offset: -getStickyHeaderHeight(),
                immediate: switchingPage,
              });
            }
          },
          switchingPage ? 160 : 16,
        );
      } else {
        suppressSpyUntilRef.current = performance.now() + 1200;
        activeSectionRef.current = 'intro';
        setActiveSectionId('intro');
        const nextUrl = window.location.pathname + window.location.search;
        if (window.location.hash) {
          window.history.pushState({ section: 'intro' }, '', nextUrl);
        }
        scrollTo(0, { immediate: switchingPage });
      }
    },
    [scrollTo],
  );

  const handleNavigateCustomPage = useCallback(
    (slug: string) => {
      if (navScrollTimerRef.current !== null) {
        window.clearTimeout(navScrollTimerRef.current);
        navScrollTimerRef.current = null;
      }
      activePageRef.current = 'custom-page';
      suppressSpyUntilRef.current = performance.now() + 1400;
      activeSectionRef.current = null;
      setActiveCustomSlug(slug);
      setActivePage('custom-page');
      setActiveSectionId(null);
      const targetHash = `#page/${slug}`;
      if (window.location.hash !== targetHash) {
        window.history.pushState({ page: slug }, '', targetHash);
      }
      scrollTo(0, { immediate: true });
    },
    [scrollTo],
  );

  const handleNavigateTarget = useCallback(
    (href: string) => {
      const clean = (href || '').trim();
      if (!clean) return;
      if (clean.startsWith('#page/')) {
        handleNavigateCustomPage(clean.slice('#page/'.length));
        return;
      }
      if (clean.startsWith('#')) {
        handleNavigatePage('home', clean.slice(1));
        return;
      }
      if (isSafeCmsUrl(clean)) {
        window.open(clean, '_blank', 'noopener,noreferrer');
      }
    },
    [handleNavigateCustomPage, handleNavigatePage],
  );

  const handlePlayLatest = useCallback(() => {
    if (activePage === 'admin') {
      setActivePage('home');
    }
    const latest = catalog?.latestRelease;
    const track = latest?.tracks[0];
    if (!latest || !track) return;
    if (currentItem?.track.id === track.id) {
      togglePlayPause();
    } else {
      playTrack(track, latest);
    }
  }, [activePage, catalog?.latestRelease, currentItem?.track.id, playTrack, togglePlayPause]);

  const hasLatestTrack = Boolean(catalog?.latestRelease?.tracks[0]);

  return (
    <div
      className={`min-h-screen text-[#EAEAEA] relative overflow-x-clip ${
        currentItem ? 'pb-24' : ''
      }`}
      style={{
        backgroundColor: cms.themeTokens.canvasBg || '#060607',
      }}
    >
      {/* Accessible keyboard skip link */}
      <a
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          const mainEl = document.getElementById('main-content');
          if (mainEl) {
            mainEl.focus({ preventScroll: true });
            scrollTo(mainEl, { offset: -getStickyHeaderHeight() });
          }
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[120] focus:px-4 focus:py-2 focus:bg-[#D92B2B] focus:text-white focus:text-xs focus:font-medium"
      >
        Skip to main content
      </a>

      {/* Cinematic MT + MANUEL TEJADA opening intro */}
      {showIntro && (
        <LogoIntroOverlay
          catalogReady={!loading}
          onComplete={() => {
            setShowIntro(false);
            refreshScrollTriggers();
          }}
        />
      )}

      {/* Subtle non-interactive analog film grain */}
      <div
        className="film-grain fixed inset-0 z-[45] pointer-events-none"
        style={{ opacity: cms.themeTokens.grainOpacity ?? 0.055 }}
      />
      <CustomCursor />

      <Navbar
        activePage={activePage}
        activeCustomSlug={activeCustomSlug}
        activeSectionId={activeSectionId}
        orderedSectionIds={orderedSectionIds}
        onNavigatePage={handleNavigatePage}
        onNavigateCustomPage={handleNavigateCustomPage}
        onPlayLatest={handlePlayLatest}
        hasLatestTrack={hasLatestTrack}
        navigation={cms.navigation}
      />

      {loading ? (
        <main
          id="main-content"
          tabIndex={-1}
          className="min-h-screen bg-[#000000] outline-none"
          aria-hidden="true"
        />
      ) : error || !catalog ? (
        <main
          id="main-content"
          tabIndex={-1}
          className="min-h-[80vh] flex flex-col items-center justify-center px-6 text-center outline-none"
        >
          <p className="font-display text-2xl text-white mb-2">
            Catalog Temporarily Unavailable
          </p>
          <p className="text-sm text-[#9898A2] mb-6">{error}</p>
          <button
            type="button"
            onClick={fetchCatalog}
            className="ui-press px-5 py-2.5 text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] cursor-pointer"
          >
            Retry Connection
          </button>
        </main>
      ) : (
        <AnimatePresence mode="wait">
          {activePage === 'admin' ? (
            <motion.main
              key="admin-view"
              id="main-content"
              tabIndex={-1}
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASE.expoOut }}
              className="relative z-10 bg-[#060607] outline-none"
            >
              <AdminDashboard
                catalog={catalog}
                onCatalogUpdated={fetchCatalog}
                onExitToSite={() => handleNavigatePage('home', 'intro')}
              />
            </motion.main>
          ) : (
            <motion.main
              key={activeCmsPage?.id || 'home-view'}
              id="main-content"
              tabIndex={-1}
              initial={prefersReduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={prefersReduced ? undefined : { opacity: 0 }}
              transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE.expoOut }}
              className="editorial-grid-bg relative z-10 outline-none"
            >
              <CmsSectionRenderer
                sections={activeCmsPage?.sections ?? []}
                catalog={catalog}
                hasLatestTrack={hasLatestTrack}
                onPlayLatest={handlePlayLatest}
                onEnter3DSpace={() => handleNavigatePage('home', 'space-3d')}
                onNavigateSection={(sectionId) =>
                  handleNavigatePage('home', sectionId)
                }
                onInspectRelease={setInspectedRelease}
                mount3D={mount3D}
                onLoad3D={() => setMount3D(true)}
                onNavigateTarget={handleNavigateTarget}
              />
            </motion.main>
          )}
        </AnimatePresence>
      )}

      {/* FOOTER */}
      <footer className="relative z-10 border-t border-white/10 bg-[#050506] py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="font-display text-base font-bold text-white">
              {cms.navigation.brandTitle || 'Manuel Tejada'}
            </p>
            <p className="font-mono-tabular text-xs text-[#767680] mt-1">
              {cms.navigation.footerCopyright ||
                '© 2026 Manuel Tejada · Official Artist Site'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-[#9898A2]">
            <a
              href={OFFICIAL_SPOTIFY_ARTIST_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="ui-press ui-link-underline hover:text-white py-0.5"
            >
              Spotify Profile
            </a>
            {cms.navigation.footerLinks
              .filter((fl) => fl.visible)
              .map((fl) => (
                <button
                  key={fl.id}
                  type="button"
                  onClick={() => {
                    if (fl.targetType === 'page') {
                      handleNavigateCustomPage(fl.target);
                    } else if (fl.targetType === 'external' && isSafeCmsUrl(fl.target)) {
                      window.open(fl.target, '_blank', 'noopener,noreferrer');
                    } else {
                      handleNavigatePage('home', fl.target);
                    }
                  }}
                  className="ui-press ui-link-underline hover:text-white py-0.5 cursor-pointer"
                >
                  {fl.label}
                </button>
              ))}
            <button
              type="button"
              onClick={() => handleNavigatePage('admin')}
              className="ui-press ui-link-underline hover:text-white py-0.5 cursor-pointer"
            >
              Administrator Console
            </button>
          </div>
        </div>
      </footer>

      <ReleaseDetailModal
        release={inspectedRelease}
        onClose={() => setInspectedRelease(null)}
      />
      <BackToTopButton
        hasPlayer={Boolean(currentItem)}
        onScrollTop={() => handleNavigatePage('home', 'intro')}
      />
      <PersistentPlayer />
    </div>
  );
}

export default function App() {
  return (
    <SmoothScrollProvider>
      <PointerParallaxProvider>
        <AudioPlayerProvider>
          <ArtistSiteShell />
        </AudioPlayerProvider>
      </PointerParallaxProvider>
    </SmoothScrollProvider>
  );
}
