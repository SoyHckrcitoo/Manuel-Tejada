import type {
  AiEditProposal,
  CmsEntranceAnimation,
  CmsLayoutVariant,
  CmsNavItem,
  CmsPage,
  CmsSection,
  CmsSectionKind,
  CmsViewportLayout,
  MediaAssetRecord,
  SiteCmsState,
} from './cmsTypes';
import type { ReleaseRecord, VideoItem } from './types';

function makeDefaultViewport(
  paddingY: CmsViewportLayout['paddingY'] = 'spacious',
  columns: 1 | 2 | 3 = 2,
): CmsViewportLayout {
  return {
    paddingY,
    align: 'left',
    columns,
    hidden: false,
  };
}

export function makeSection(
  partial: Partial<CmsSection> & Pick<CmsSection, 'id' | 'kind' | 'name'>,
): CmsSection {
  return {
    visible: true,
    layoutVariant: 'editorial',
    kicker: '',
    heading: partial.name,
    subheading: '',
    body: '',
    mediaUrl: '',
    styles: {
      backgroundColor: '#060607',
      accentColor: '#D92B2B',
      textColor: '#EAEAEA',
      headingScale: 'lg',
      cardStyle: 'framed',
      ...(partial.styles || {}),
    },
    animation: {
      entrance: 'fade-up',
      parallaxIntensity: 1,
      durationMs: 650,
      ...(partial.animation || {}),
    },
    responsive: {
      desktop: makeDefaultViewport('spacious', 2),
      tablet: makeDefaultViewport('standard', 2),
      mobile: makeDefaultViewport('compact', 1),
      ...(partial.responsive || {}),
    },
    ...partial,
  };
}

export function createDefaultHomeSections(): CmsSection[] {
  return [
    makeSection({
      id: 'sec-hero',
      kind: 'hero',
      name: 'Hero Stage',
      layoutVariant: 'cinematic',
      kicker: 'Manuel Tejada · Electronic Music & Sound Architecture',
      heading: 'Manuel Tejada',
      subheading: 'Electronic Architecture · Underground Dancefloor Narratives',
      body: 'Full-viewport visual centerpiece synced to the latest release.',
      mediaUrl:
        '/assets/aistudio/Gemini_Generated_Image_134scg134scg134s_16a6a765.jpg',
      primaryButton: { label: 'Play 15s Latest', href: '#latest', visible: true },
      secondaryButton: {
        label: 'Enter 3D Space',
        href: '#space-3d',
        visible: true,
      },
      styles: {
        backgroundColor: '#060607',
        accentColor: '#D92B2B',
        textColor: '#FFFFFF',
        headingScale: 'xl',
        cardStyle: 'sharp',
      },
    }),
    makeSection({
      id: 'sec-latest-release',
      kind: 'latest-release',
      name: '01 · Featured Release',
      kicker: '01 · Featured Release',
      heading: 'New Release Out Now',
      body: "The latest chapter in Manuel Tejada's atmospheric electronic practice—sculpted analog percussion, nocturnal sub-bass, and spatial harmonic textures.",
      styles: {
        backgroundColor: '#060607',
        accentColor: '#D92B2B',
        textColor: '#EAEAEA',
        headingScale: 'lg',
        cardStyle: 'framed',
      },
    }),
    makeSection({
      id: 'sec-music-grid',
      kind: 'music-grid',
      name: '02 · Selected Discography',
      kicker: '02 · Selected Discography',
      heading: 'Music Releases & Club Mixes',
      subheading:
        'Studio singles, EPs, and club mixes from Manuel Tejada. Select any cover to view release notes or launch a 15-second preview.',
      styles: {
        backgroundColor: '#08080A',
        accentColor: '#D92B2B',
        textColor: '#EAEAEA',
        headingScale: 'lg',
        cardStyle: 'framed',
      },
    }),
    makeSection({
      id: 'sec-timeline',
      kind: 'timeline',
      name: '03 · Release Timeline',
      kicker: '03 · Release Chronology',
      heading: 'Interactive Release Timeline',
      styles: {
        backgroundColor: '#060607',
        accentColor: '#D92B2B',
        textColor: '#EAEAEA',
        headingScale: 'lg',
        cardStyle: 'sharp',
      },
    }),
    makeSection({
      id: 'sec-previews',
      kind: 'previews',
      name: '04 · 15s Listening Room',
      kicker: '04 · Listening Room',
      heading: '15-Second Audio Previews',
      subheading:
        "Stream 15-second master excerpts across Manuel Tejada's releases with waveform scrubbing and queue playback.",
      styles: {
        backgroundColor: '#060607',
        accentColor: '#D92B2B',
        textColor: '#EAEAEA',
        headingScale: 'md',
        cardStyle: 'sharp',
      },
    }),
    makeSection({
      id: 'sec-audiovisual',
      kind: 'audiovisual',
      name: '05 · Audiovisual Works',
      kicker: '05 · Audiovisual Works',
      heading: 'Visual Works & Sound Studies',
      subheading:
        'Official music videos, live performance films, and interactive visual studies synced with studio sound.',
      styles: {
        backgroundColor: '#060607',
        accentColor: '#D92B2B',
        textColor: '#EAEAEA',
        headingScale: 'lg',
        cardStyle: 'framed',
      },
    }),
    makeSection({
      id: 'sec-visual-lab',
      kind: 'visual-lab',
      name: '06 · Visual Laboratory',
      kicker: '06 · Visual Synthesis',
      heading: 'Harmonic Spectrum & Motion Studies',
      styles: {
        backgroundColor: '#08080A',
        accentColor: '#D92B2B',
        textColor: '#EAEAEA',
        headingScale: 'md',
        cardStyle: 'framed',
      },
    }),
    makeSection({
      id: 'sec-space-3d',
      kind: 'space-3d',
      name: '07 · Spatial 3D Space',
      kicker: '07 · Spatial Sound Installation',
      heading: 'Harmonic Monolith — Interactive 3D Space',
      subheading:
        'Switch across four spatial environments (Monolith, Fluid, Lattice, Chamber), click the core for a resonance pulse, or drive acoustic distortions directly with 15-second track playback.',
      styles: {
        backgroundColor: '#08080A',
        accentColor: '#D92B2B',
        textColor: '#EAEAEA',
        headingScale: 'lg',
        cardStyle: 'framed',
      },
    }),
    makeSection({
      id: 'sec-visual-archive',
      kind: 'visual-archive',
      name: '08 · Visual Archive',
      kicker: '08 · Curated Artwork & Visual Plates',
      heading: 'Visual Archive & Cover Plates',
      styles: {
        backgroundColor: '#060607',
        accentColor: '#D92B2B',
        textColor: '#EAEAEA',
        headingScale: 'lg',
        cardStyle: 'framed',
      },
    }),
    makeSection({
      id: 'sec-news-identity',
      kind: 'news-identity',
      name: '09 · Dispatches & Bio',
      kicker: '09 · Dispatches',
      heading: 'News & Official Announcements',
      subheading:
        'Release announcements, live session notes, and studio updates from Manuel Tejada.',
      mediaUrl: '/src/assets/images/artist_studio_silhouette_1796161878983.jpg',
      styles: {
        backgroundColor: '#060607',
        accentColor: '#D92B2B',
        textColor: '#EAEAEA',
        headingScale: 'lg',
        cardStyle: 'framed',
      },
    }),
    makeSection({
      id: 'sec-archive',
      kind: 'archive',
      name: '11 · Discography Archive',
      kicker: '11 · Complete Discography',
      heading: 'Chronological Release Archive',
      styles: {
        backgroundColor: '#08080A',
        accentColor: '#D92B2B',
        textColor: '#EAEAEA',
        headingScale: 'lg',
        cardStyle: 'framed',
      },
    }),
    makeSection({
      id: 'sec-contact',
      kind: 'contact',
      name: '12 · Studio Contact',
      kicker: '12 · Contact & Official Channels',
      heading: 'Official Channels & Studio Contact',
      mediaUrl: '/src/assets/images/archive_texture_vinyl_1796161878661.jpg',
      styles: {
        backgroundColor: '#060607',
        accentColor: '#D92B2B',
        textColor: '#EAEAEA',
        headingScale: 'lg',
        cardStyle: 'framed',
      },
    }),
  ];
}

export function createDefaultCmsState(): SiteCmsState {
  return {
    schemaVersion: 1,
    themeTokens: {
      canvasBg: '#060607',
      surfaceBg: '#0D0D10',
      accentColor: '#D92B2B',
      textColor: '#EAEAEA',
      mutedColor: '#9898A2',
      displayFont: 'Syne',
      bodyFont: 'Plus Jakarta Sans',
      radiusPx: 0,
      grainOpacity: 0.055,
    },
    navigation: {
      brandTitle: 'Manuel Tejada',
      ctaLabel: 'Play Latest',
      ctaMode: 'play-latest',
      ctaTarget: '#latest',
      items: [
        {
          id: 'nav-releases',
          label: 'Releases',
          targetType: 'section',
          target: 'latest',
          visible: true,
        },
        {
          id: 'nav-timeline',
          label: 'Timeline',
          targetType: 'section',
          target: 'timeline',
          visible: true,
        },
        {
          id: 'nav-lab',
          label: 'Lab',
          targetType: 'section',
          target: 'lab',
          visible: true,
        },
        {
          id: 'nav-archive',
          label: 'Archive',
          targetType: 'section',
          target: 'archive',
          visible: true,
        },
      ],
      footerCopyright: '© 2026 Manuel Tejada · Official Artist Site',
      footerLinks: [
        {
          id: 'foot-timeline',
          label: 'Timeline',
          targetType: 'section',
          target: 'timeline',
          visible: true,
        },
        {
          id: 'foot-archive',
          label: 'Discography',
          targetType: 'section',
          target: 'archive',
          visible: true,
        },
      ],
    },
    pages: [
      {
        id: 'page-home',
        slug: 'home',
        title: 'Homepage',
        status: 'published',
        seoDescription:
          'Official electronic music archive, studio releases, and spatial sound installation by Manuel Tejada.',
        isSystem: true,
        sections: createDefaultHomeSections(),
      },
    ],
  };
}

export function isSafeCmsUrl(url: string): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return true;
  if (
    trimmed.startsWith('#') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('/uploads/')
  ) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function cloneCmsState(state: SiteCmsState): SiteCmsState {
  return JSON.parse(JSON.stringify(state)) as SiteCmsState;
}

export function addSectionToPage(
  state: SiteCmsState,
  pageId: string,
  section: CmsSection,
  insertAfterId?: string,
): SiteCmsState {
  const next = cloneCmsState(state);
  const page = next.pages.find((p) => p.id === pageId) ?? next.pages[0];
  if (!page) return next;
  if (!insertAfterId) {
    page.sections.push(section);
    return next;
  }
  const idx = page.sections.findIndex((s) => s.id === insertAfterId);
  if (idx === -1) {
    page.sections.push(section);
  } else {
    page.sections.splice(idx + 1, 0, section);
  }
  return next;
}

export function updateSectionInPage(
  state: SiteCmsState,
  pageId: string,
  sectionId: string,
  patch: Partial<CmsSection>,
): SiteCmsState {
  const next = cloneCmsState(state);
  const page = next.pages.find((p) => p.id === pageId) ?? next.pages[0];
  if (!page) return next;
  page.sections = page.sections.map((sec) =>
    sec.id === sectionId
      ? {
          ...sec,
          ...patch,
          styles: patch.styles ? { ...sec.styles, ...patch.styles } : sec.styles,
          animation: patch.animation
            ? { ...sec.animation, ...patch.animation }
            : sec.animation,
          responsive: patch.responsive
            ? {
                desktop: { ...sec.responsive.desktop, ...patch.responsive.desktop },
                tablet: { ...sec.responsive.tablet, ...patch.responsive.tablet },
                mobile: { ...sec.responsive.mobile, ...patch.responsive.mobile },
              }
            : sec.responsive,
        }
      : sec,
  );
  return next;
}

export function deleteSectionFromPage(
  state: SiteCmsState,
  pageId: string,
  sectionId: string,
): SiteCmsState {
  const next = cloneCmsState(state);
  const page = next.pages.find((p) => p.id === pageId) ?? next.pages[0];
  if (!page) return next;
  page.sections = page.sections.filter((s) => s.id !== sectionId);
  return next;
}

export function duplicateSectionInPage(
  state: SiteCmsState,
  pageId: string,
  sectionId: string,
  newId: string,
): SiteCmsState {
  const next = cloneCmsState(state);
  const page = next.pages.find((p) => p.id === pageId) ?? next.pages[0];
  if (!page) return next;
  const idx = page.sections.findIndex((s) => s.id === sectionId);
  if (idx === -1) return next;
  const source = page.sections[idx];
  const copyKind: CmsSectionKind = source.kind.startsWith('custom-')
    ? source.kind
    : 'custom-editorial';
  const duplicate: CmsSection = {
    ...JSON.parse(JSON.stringify(source)),
    id: newId,
    kind: copyKind,
    name: `${source.name} (Copy)`,
  };
  page.sections.splice(idx + 1, 0, duplicate);
  return next;
}

export function reorderSectionsInPage(
  state: SiteCmsState,
  pageId: string,
  fromIndex: number,
  toIndex: number,
): SiteCmsState {
  const next = cloneCmsState(state);
  const page = next.pages.find((p) => p.id === pageId) ?? next.pages[0];
  if (!page) return next;
  if (
    fromIndex < 0 ||
    fromIndex >= page.sections.length ||
    toIndex < 0 ||
    toIndex >= page.sections.length ||
    fromIndex === toIndex
  ) {
    return next;
  }
  const [moved] = page.sections.splice(fromIndex, 1);
  page.sections.splice(toIndex, 0, moved);
  return next;
}

export function addNavItem(
  state: SiteCmsState,
  item: CmsNavItem,
  location: 'header' | 'footer' = 'header',
): SiteCmsState {
  const next = cloneCmsState(state);
  if (location === 'footer') {
    next.navigation.footerLinks.push(item);
  } else {
    next.navigation.items.push(item);
  }
  return next;
}

export function createCustomPage(
  state: SiteCmsState,
  params: { id: string; slug: string; title: string; seoDescription?: string },
): SiteCmsState {
  const next = cloneCmsState(state);
  const cleanSlug = params.slug
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '');
  if (!cleanSlug || next.pages.some((p) => p.slug === cleanSlug)) {
    return next;
  }
  const page: CmsPage = {
    id: params.id,
    slug: cleanSlug,
    title: params.title.trim() || cleanSlug,
    status: 'draft',
    seoDescription: params.seoDescription?.trim() || '',
    isSystem: false,
    sections: [
      makeSection({
        id: `sec-${cleanSlug}-hero`,
        kind: 'custom-editorial',
        name: `${params.title} Intro`,
        layoutVariant: 'cinematic',
        kicker: 'Studio Page',
        heading: params.title,
        subheading: params.seoDescription || 'Official Manuel Tejada feature page.',
        body: 'Customize this section visually or ask the AI Editor to expand its layout and content.',
      }),
    ],
  };
  next.pages.push(page);
  return next;
}

export function validateCmsState(raw: unknown): SiteCmsState | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<SiteCmsState>;
  if (!candidate.themeTokens || !candidate.navigation || !Array.isArray(candidate.pages)) {
    return null;
  }
  if (candidate.pages.length === 0) return null;
  for (const p of candidate.pages) {
    if (!p || typeof p.id !== 'string' || typeof p.slug !== 'string' || !Array.isArray(p.sections)) {
      return null;
    }
    for (const s of p.sections) {
      if (!s || typeof s.id !== 'string' || typeof s.kind !== 'string') {
        return null;
      }
      if (s.mediaUrl && !isSafeCmsUrl(s.mediaUrl)) {
        return null;
      }
      if (s.primaryButton?.href && !isSafeCmsUrl(s.primaryButton.href)) {
        return null;
      }
      if (s.secondaryButton?.href && !isSafeCmsUrl(s.secondaryButton.href)) {
        return null;
      }
    }
  }
  return candidate as SiteCmsState;
}

export function validateUploadedVideoUrl(candidate: string): boolean {
  const trimmed = (candidate || '').trim();
  return trimmed.startsWith('/uploads/video/') && !trimmed.includes('..');
}

export function buildMediaCategoryFromMime(
  mimeType: string,
  ext: string,
): 'image' | 'audio' | 'video' | null {
  const m = mimeType.toLowerCase();
  const e = ext.toLowerCase();
  if (
    m.startsWith('image/') &&
    ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg'].includes(e)
  ) {
    return 'image';
  }
  if (m.startsWith('audio/') && ['.mp3', '.wav', '.ogg', '.flac', '.m4a'].includes(e)) {
    return 'audio';
  }
  if (m.startsWith('video/') && ['.mp4', '.webm', '.mov'].includes(e)) {
    return 'video';
  }
  return null;
}

export function sanitizeSvgContent(svgRaw: string): string {
  // Strip executable script blocks, event handlers, foreignObject, and javascript: URIs
  return svgRaw
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<foreignObject\b[^<]*(?:(?!<\/foreignObject>)<[^<]*)*<\/foreignObject>/gi, '')
    .replace(/<(iframe|object|embed)\b[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, 'blocked:')
    .replace(/data\s*:\s*text\/html/gi, 'blocked:');
}

export function diffCmsChangedSections(
  before: SiteCmsState,
  after: SiteCmsState,
): string[] {
  const changed = new Set<string>();
  const beforeMap = new Map<string, string>();
  const afterMap = new Map<string, string>();

  for (const page of before.pages) {
    for (const sec of page.sections) {
      beforeMap.set(sec.id, JSON.stringify(sec));
    }
  }
  for (const page of after.pages) {
    for (const sec of page.sections) {
      afterMap.set(sec.id, JSON.stringify(sec));
    }
  }
  for (const [id, json] of afterMap) {
    if (beforeMap.get(id) !== json) changed.add(id);
  }
  for (const [id] of beforeMap) {
    if (!afterMap.has(id)) changed.add(id);
  }
  if (JSON.stringify(before.themeTokens) !== JSON.stringify(after.themeTokens)) {
    changed.add('theme-tokens');
  }
  if (JSON.stringify(before.navigation) !== JSON.stringify(after.navigation)) {
    changed.add('navigation');
  }
  return Array.from(changed);
}

/**
 * Deterministic Free Local Design Architect Engine.
 * Inspects the active CMS schema, media library, videos, and releases to produce
 * structured, reversible, brand-faithful edits without requiring any paid API.
 */
export function proposeLocalAiCmsEdit(params: {
  instruction: string;
  currentCms: SiteCmsState;
  pageId: string;
  targetSectionId?: string;
  selectedMediaId?: string;
  mediaAssets: MediaAssetRecord[];
  videos: VideoItem[];
  releases: ReleaseRecord[];
  proposalId: string;
  nowIso: string;
}): AiEditProposal {
  const {
    instruction,
    currentCms,
    pageId,
    targetSectionId,
    selectedMediaId,
    mediaAssets,
    videos,
    releases,
    proposalId,
    nowIso,
  } = params;

  const lower = instruction.toLowerCase();
  const next = cloneCmsState(currentCms);
  const page = next.pages.find((p) => p.id === pageId) ?? next.pages[0];
  const actionsTaken: string[] = [];
  const warnings: string[] = [];
  let isDestructive = false;

  const resolveSectionByHint = (): CmsSection | undefined => {
    if (targetSectionId) {
      const direct = page.sections.find((s) => s.id === targetSectionId);
      if (direct) return direct;
    }
    const keywords: Array<[RegExp, CmsSectionKind]> = [
      [/\bhero\b|portada|inicio|header/i, 'hero'],
      [/latest|último|reciente|featured/i, 'latest-release'],
      [/discograph|discograf|music|música|cards|tarjetas/i, 'music-grid'],
      [/timeline|cronolog/i, 'timeline'],
      [/preview|audio|listening|escucha/i, 'previews'],
      [/video|audiovisual/i, 'audiovisual'],
      [/lab|spectrum|laboratorio/i, 'visual-lab'],
      [/3d|space|espacio|monolith/i, 'space-3d'],
      [/gallery|galería|plates|visual archive/i, 'visual-archive'],
      [/news|noticias|bio|about|artista|identity/i, 'news-identity'],
      [/archive|archivo/i, 'archive'],
      [/contact|contacto|footer/i, 'contact'],
    ];
    for (const [re, kind] of keywords) {
      if (re.test(lower)) {
        const found = page.sections.find((s) => s.kind === kind);
        if (found) return found;
      }
    }
    return undefined;
  };

  // 1. Add new section (music video, discography, gallery, editorial/CTA)
  if (/(add|create|insert|new|añad|crea|agrega|nueva)\b.*\b(section|sección|block|bloque)/i.test(lower)) {
    const newId = `sec-ai-${proposalId.slice(-6)}`;
    if (/video|visual/i.test(lower)) {
      const latestVideo = videos.find((v) => v.isPublished !== false) ?? videos[0];
      page.sections.splice(
        Math.min(2, page.sections.length),
        0,
        makeSection({
          id: newId,
          kind: 'custom-video-spotlight',
          name: latestVideo ? `Spotlight · ${latestVideo.title}` : 'Featured Music Video',
          layoutVariant: 'cinematic',
          kicker: 'Featured Visual Release',
          heading: latestVideo?.title || 'Latest Studio Visual',
          subheading:
            latestVideo?.description ||
            'Official audiovisual premiere curated in the Admin Studio.',
          featuredVideoId: latestVideo?.id,
          mediaUrl: latestVideo?.thumbnailUrl || '',
          primaryButton: { label: 'Watch Visual', href: '#audiovisual', visible: true },
          styles: {
            backgroundColor: '#0A0D14',
            accentColor: next.themeTokens.accentColor,
            textColor: '#FFFFFF',
            headingScale: 'lg',
            cardStyle: 'framed',
          },
          animation: { entrance: 'blur', parallaxIntensity: 1.2, durationMs: 750 },
        }),
      );
      actionsTaken.push(
        latestVideo
          ? `Added a cinematic "Featured Visual Release" section linked to "${latestVideo.title}".`
          : 'Added a customizable video spotlight section to the page.',
      );
    } else if (/discograph|discograf|music|release|lanzamiento/i.test(lower)) {
      const existingDiscog = page.sections.find((s) => s.kind === 'music-grid');
      if (existingDiscog) {
        existingDiscog.visible = true;
        existingDiscog.layoutVariant = 'cinematic';
        existingDiscog.styles.cardStyle = 'elevated';
        existingDiscog.styles.headingScale = 'xl';
        existingDiscog.animation = {
          entrance: 'scale',
          parallaxIntensity: 1.25,
          durationMs: 700,
        };
        actionsTaken.push(
          'Upgraded the Discography section to cinematic elevated layout with enhanced typographic scale.',
        );
      } else {
        page.sections.push(
          makeSection({
            id: newId,
            kind: 'music-grid',
            name: 'Selected Discography',
            layoutVariant: 'cinematic',
            kicker: 'Selected Works',
            heading: 'Discography & Studio Editions',
            subheading: `${releases.length} official releases by Manuel Tejada.`,
          }),
        );
        actionsTaken.push('Created a new Discography section featuring persisted releases.');
      }
    } else if (/gallery|galería|photo|foto|image/i.test(lower)) {
      const images = mediaAssets.filter((m) => m.category === 'image').slice(0, 6);
      page.sections.push(
        makeSection({
          id: newId,
          kind: 'custom-gallery',
          name: 'Curated Studio Gallery',
          layoutVariant: 'editorial',
          kicker: 'Visual Exhibition',
          heading: 'Studio Frames & Cover Series',
          galleryMediaUrls: images.map((m) => m.url),
        }),
      );
      actionsTaken.push(
        `Added a Curated Studio Gallery section populated with ${images.length} library image(s).`,
      );
    } else {
      page.sections.push(
        makeSection({
          id: newId,
          kind: 'custom-editorial',
          name: 'Editorial Feature',
          layoutVariant: 'split',
          kicker: 'Studio Note',
          heading: 'Acoustic Practice & Live Narrative',
          subheading: 'Custom editorial section generated for Manuel Tejada.',
          body: 'Sculpted analog percussion, deep atmospheric beds, and spatial architecture composed for dark listening rooms and club systems.',
          primaryButton: { label: 'Explore Discography', href: '#archive', visible: true },
        }),
      );
      actionsTaken.push('Created a new custom editorial split section.');
    }
  }

  // 2. Hero background / uploaded media replacement
  if (
    selectedMediaId ||
    /(change|set|use|replace|cambia|usa|pon)\b.*\b(background|fondo|image|imagen|photo|foto|cover|portada)/i.test(
      lower,
    )
  ) {
    const pickedMedia =
      (selectedMediaId && mediaAssets.find((m) => m.id === selectedMediaId)) ||
      mediaAssets.find((m) => m.category === 'image');
    const targetSec = resolveSectionByHint() || page.sections.find((s) => s.kind === 'hero');
    if (pickedMedia && targetSec) {
      targetSec.mediaUrl = pickedMedia.url;
      actionsTaken.push(
        `Updated "${targetSec.name}" media background to uploaded file "${pickedMedia.originalName}".`,
      );
    } else {
      warnings.push(
        'No uploaded image matched in the Media Library. Upload an image in Media Library or select an asset to apply it automatically.',
      );
    }
  }

  // 3. Make homepage / hero more cinematic
  if (/cinematic|cinemátic|dramatic|atmospheric|inmersiv|immersive/i.test(lower)) {
    const hero = page.sections.find((s) => s.kind === 'hero');
    if (hero) {
      hero.layoutVariant = 'cinematic';
      hero.animation = {
        entrance: 'blur',
        parallaxIntensity: 1.35,
        durationMs: 850,
      };
      hero.responsive.desktop.paddingY = 'cinematic';
    }
    page.sections.forEach((s) => {
      if (s.kind === 'latest-release' || s.kind === 'audiovisual') {
        s.layoutVariant = 'cinematic';
        s.animation.parallaxIntensity = 1.2;
      }
    });
    next.themeTokens.grainOpacity = 0.07;
    actionsTaken.push(
      'Enhanced hero pacing to cinematic spacing, tuned multi-layer parallax intensity (1.35x), applied atmospheric grain depth (0.07), and aligned featured stages without altering brand identity.',
    );
  }

  // 4. Make music cards / layout more elegant / minimal
  if (/elegant|elegante|minimal|minimalista|refin|clean|limpio/i.test(lower)) {
    const target = resolveSectionByHint();
    const candidates = target
      ? [target]
      : page.sections.filter((s) =>
          ['music-grid', 'latest-release', 'archive', 'news-identity'].includes(s.kind),
        );
    for (const s of candidates) {
      s.styles.cardStyle = 'sharp';
      s.layoutVariant = 'editorial';
      s.responsive.desktop.paddingY = 'spacious';
      s.animation.entrance = 'fade-up';
      s.animation.durationMs = 550;
    }
    actionsTaken.push(
      `Refined ${candidates.length} section(s) with crisp sharp editorial framing and spacious vertical rhythm.`,
    );
  }

  // 5. Improve mobile layout
  if (/mobile|móvil|celular|responsive|tablet|compact/i.test(lower)) {
    page.sections.forEach((s) => {
      s.responsive.mobile.paddingY = 'compact';
      s.responsive.mobile.columns = 1;
      s.responsive.mobile.align = s.kind === 'hero' ? 'left' : 'left';
      s.responsive.tablet.columns = s.kind === 'music-grid' ? 2 : 1;
    });
    actionsTaken.push(
      'Adjusted responsive rules across all sections: compact vertical spacing on mobile, single-column stacking at 390px, and 2-column grid density on tablet.',
    );
  }

  // 6. Reorganize homepage (brings audiovisual & space-3d forward cleanly)
  if (/reorganize|reorder|reordena|reestruct|reorganiza/i.test(lower)) {
    const priorityOrder: CmsSectionKind[] = [
      'hero',
      'latest-release',
      'audiovisual',
      'music-grid',
      'previews',
      'timeline',
      'space-3d',
      'visual-lab',
      'visual-archive',
      'news-identity',
      'archive',
      'contact',
    ];
    page.sections.sort((a, b) => {
      const ia = priorityOrder.indexOf(a.kind);
      const ib = priorityOrder.indexOf(b.kind);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    actionsTaken.push(
      'Reorganized homepage section hierarchy so Audiovisual Works follow Featured Release closely and editorial pacing alternates media stages cleanly.',
    );
  }

  // 7. Remove / hide a section (flagged as destructive when deleting!)
  if (/(remove|delete|elimina|quita|borra|hide|oculta)\b/i.test(lower)) {
    const target = resolveSectionByHint();
    if (target) {
      const wantsHide = /\b(hide|oculta)\b/i.test(lower);
      if (wantsHide || target.kind === 'hero') {
        target.visible = false;
        actionsTaken.push(`Set section "${target.name}" to hidden (preserved non-destructively).`);
        if (target.kind === 'hero') {
          warnings.push('Hero section was hidden rather than permanently deleted so primary branding remains recoverable.');
        }
      } else {
        page.sections = page.sections.filter((s) => s.id !== target.id);
        isDestructive = true;
        actionsTaken.push(`Removed section "${target.name}" from "${page.title}".`);
        warnings.push(
          `Destructive structural removal of "${target.name}". Confirm before saving to draft or publishing.`,
        );
      }
    } else {
      warnings.push(
        'Could not identify which section to remove or hide. Select a target section in the editor or name it in your instruction.',
      );
    }
  }

  // 8. Heading / text replacement if quoted strings are provided
  const quotedMatch = instruction.match(/"([^"]{2,120})"/);
  if (quotedMatch && /(heading|title|título|text|texto|tagline|subtitulo)/i.test(lower)) {
    const target = resolveSectionByHint() ?? page.sections[0];
    if (target) {
      if (/tagline|subhead|subtítulo/i.test(lower)) {
        target.subheading = quotedMatch[1];
        actionsTaken.push(`Updated subheading on "${target.name}" to "${quotedMatch[1]}".`);
      } else {
        target.heading = quotedMatch[1];
        actionsTaken.push(`Updated heading on "${target.name}" to "${quotedMatch[1]}".`);
      }
    }
  }

  // 9. Animation tuning
  if (/animation|animación|parallax|paralaje|sutil|subtle|faster|más rápido|slower|lento/i.test(lower) && actionsTaken.length === 0) {
    const target = resolveSectionByHint();
    const entrance: CmsEntranceAnimation = /blur/i.test(lower)
      ? 'blur'
      : /scale|zoom/i.test(lower)
        ? 'scale'
        : /none|sin/i.test(lower)
          ? 'none'
          : 'fade-up';
    const list = target ? [target] : page.sections;
    for (const s of list) {
      s.animation.entrance = entrance;
      if (/faster|rápid/i.test(lower)) s.animation.durationMs = 350;
      if (/slower|lent/i.test(lower)) s.animation.durationMs = 900;
    }
    actionsTaken.push(`Updated animation presets (${entrance}) across ${list.length} section(s).`);
  }

  // 10. General visual hierarchy & typography polish fallback when instruction didn't match a specific rule
  if (actionsTaken.length === 0) {
    const target = resolveSectionByHint() ?? page.sections[0];
    if (target) {
      const nextLayout: CmsLayoutVariant =
        target.layoutVariant === 'editorial' ? 'cinematic' : 'editorial';
      target.layoutVariant = nextLayout;
      target.styles.headingScale = 'lg';
      actionsTaken.push(
        `Applied targeted visual refinement to "${target.name}" (${nextLayout} layout, balanced typographic scale) while keeping your custom content intact.`,
      );
    }
  }

  const changedSectionIds = diffCmsChangedSections(currentCms, next);

  return {
    id: proposalId,
    instruction,
    providerId: 'local-architect',
    providerName: 'Built-in Design Architect Engine (Free · Local)',
    summary: actionsTaken.join(' '),
    explanation:
      'Changes preserve Manuel Tejada’s obsidian/crimson design tokens, Spotify-synced catalog integrity, and audio player state.',
    changedSectionIds,
    isDestructive,
    warnings,
    proposedCms: next,
    createdAt: nowIso,
  };
}
