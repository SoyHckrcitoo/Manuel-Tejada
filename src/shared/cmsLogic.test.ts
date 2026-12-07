import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addSectionToPage,
  buildMediaCategoryFromMime,
  createCustomPage,
  createDefaultCmsState,
  deleteSectionFromPage,
  diffCmsChangedSections,
  duplicateSectionInPage,
  isSafeCmsUrl,
  makeSection,
  proposeLocalAiCmsEdit,
  reorderSectionsInPage,
  sanitizeSvgContent,
  updateSectionInPage,
  validateCmsState,
  validateUploadedVideoUrl,
} from './cmsLogic';
import type { MediaAssetRecord } from './cmsTypes';
import type { ReleaseRecord, VideoItem } from './types';

test('createDefaultCmsState produces valid homepage schema with all sections', () => {
  const cms = createDefaultCmsState();
  assert.ok(validateCmsState(cms));
  assert.equal(cms.pages[0].slug, 'home');
  assert.ok(cms.pages[0].sections.length >= 10);
});

test('CMS section CRUD: add, edit, duplicate, reorder, and delete preserve schema integrity', () => {
  const cms = createDefaultCmsState();
  const pageId = cms.pages[0].id;
  const initialCount = cms.pages[0].sections.length;

  const added = addSectionToPage(
    cms,
    pageId,
    makeSection({
      id: 'sec-test-1',
      kind: 'custom-editorial',
      name: 'Studio Manifest',
      heading: 'Acoustic Tension',
    }),
  );
  assert.equal(added.pages[0].sections.length, initialCount + 1);

  const edited = updateSectionInPage(added, pageId, 'sec-test-1', {
    heading: 'Sub-Bass Architecture',
    visible: false,
  });
  const editedSec = edited.pages[0].sections.find((s) => s.id === 'sec-test-1');
  assert.equal(editedSec?.heading, 'Sub-Bass Architecture');
  assert.equal(editedSec?.visible, false);

  const duplicated = duplicateSectionInPage(
    edited,
    pageId,
    'sec-test-1',
    'sec-test-1-copy',
  );
  assert.equal(duplicated.pages[0].sections.length, initialCount + 2);

  const reordered = reorderSectionsInPage(duplicated, pageId, 0, 2);
  assert.equal(reordered.pages[0].sections[2].id, 'sec-hero');

  const deleted = deleteSectionFromPage(reordered, pageId, 'sec-test-1-copy');
  assert.equal(deleted.pages[0].sections.length, initialCount + 1);
});

test('createCustomPage generates clean slugs and blocks duplicates', () => {
  const cms = createDefaultCmsState();
  const withPage = createCustomPage(cms, {
    id: 'page-press',
    slug: 'Press Kit 2026!',
    title: 'Press Kit',
  });
  assert.equal(withPage.pages.length, 2);
  assert.equal(withPage.pages[1].slug, 'press-kit-2026');
  assert.equal(withPage.pages[1].status, 'draft');

  const dup = createCustomPage(withPage, {
    id: 'page-press-2',
    slug: 'press-kit-2026',
    title: 'Duplicate',
  });
  assert.equal(dup.pages.length, 2);
});

test('SVG sanitizer strips script tags, event handlers, and javascript URIs', () => {
  const dirty =
    '<svg onload="alert(1)"><script>fetch("/evil")</script><a href="javascript:alert(2)"><rect width="10" height="10" onclick="xss()"/></a></svg>';
  const clean = sanitizeSvgContent(dirty);
  assert.equal(clean.includes('<script'), false);
  assert.equal(clean.includes('onload='), false);
  assert.equal(clean.includes('onclick='), false);
  assert.equal(clean.includes('javascript:'), false);
});

test('URL & media validation blocks unsafe paths and verifies uploaded video separation', () => {
  assert.equal(isSafeCmsUrl('/uploads/image/cover.webp'), true);
  assert.equal(isSafeCmsUrl('/uploads/../etc/passwd'), false);
  assert.equal(isSafeCmsUrl('javascript:alert(1)'), false);
  assert.equal(validateUploadedVideoUrl('/uploads/video/clip.mp4'), true);
  assert.equal(validateUploadedVideoUrl('https://youtube.com/watch?v=abc'), false);
  assert.equal(buildMediaCategoryFromMime('image/png', '.png'), 'image');
  assert.equal(buildMediaCategoryFromMime('audio/mpeg', '.mp3'), 'audio');
  assert.equal(buildMediaCategoryFromMime('application/x-msdownload', '.exe'), null);
});

test('proposeLocalAiCmsEdit adds latest video section, applies uploaded media, optimizes mobile, and flags destructive deletes', () => {
  const cms = createDefaultCmsState();
  const mediaAssets: MediaAssetRecord[] = [
    {
      id: 'med-1',
      filename: 'studio-cover.jpg',
      originalName: 'studio-cover.jpg',
      category: 'image',
      folder: 'artwork',
      mimeType: 'image/jpeg',
      extension: '.jpg',
      sizeBytes: 240000,
      width: 1920,
      height: 1080,
      durationSec: null,
      sha256: 'abc',
      url: '/uploads/image/studio-cover.jpg',
      altText: 'Studio stage',
      caption: '',
      description: '',
      storageProvider: 'local-disk',
      createdAt: '2026-12-02T00:00:00Z',
      updatedAt: '2026-12-02T00:00:00Z',
    },
  ];
  const videos: VideoItem[] = [
    {
      id: 'yt-1',
      title: 'No Words Visual',
      description: 'Official visual',
      sourceType: 'youtube',
      externalId: '5oDzqEioS2M',
      embedUrl: 'https://www.youtube-nocookie.com/embed/5oDzqEioS2M',
      thumbnailUrl: 'https://i.ytimg.com/vi/5oDzqEioS2M/hqdefault.jpg',
      publishedAt: '2026-09-18',
      verificationNote: 'Official',
      verifiedBy: 'Admin',
      sortOrder: 1,
    },
  ];
  const releases: ReleaseRecord[] = [];

  const videoAdd = proposeLocalAiCmsEdit({
    instruction: 'Add a new section with my latest music video',
    currentCms: cms,
    pageId: 'page-home',
    mediaAssets,
    videos,
    releases,
    proposalId: 'prop-1',
    nowIso: '2026-12-02T10:00:00Z',
  });
  assert.equal(videoAdd.isDestructive, false);
  assert.ok(
    videoAdd.proposedCms.pages[0].sections.some(
      (s) => s.kind === 'custom-video-spotlight' && s.featuredVideoId === 'yt-1',
    ),
  );
  assert.ok(diffCmsChangedSections(cms, videoAdd.proposedCms).length >= 1);

  const heroBg = proposeLocalAiCmsEdit({
    instruction: 'Change the hero background to this uploaded image',
    currentCms: cms,
    pageId: 'page-home',
    selectedMediaId: 'med-1',
    mediaAssets,
    videos,
    releases,
    proposalId: 'prop-2',
    nowIso: '2026-12-02T10:01:00Z',
  });
  assert.equal(
    heroBg.proposedCms.pages[0].sections[0].mediaUrl,
    '/uploads/image/studio-cover.jpg',
  );

  const mobileOpt = proposeLocalAiCmsEdit({
    instruction: 'Improve the mobile layout',
    currentCms: cms,
    pageId: 'page-home',
    mediaAssets,
    videos,
    releases,
    proposalId: 'prop-3',
    nowIso: '2026-12-02T10:02:00Z',
  });
  assert.equal(mobileOpt.proposedCms.pages[0].sections[0].responsive.mobile.paddingY, 'compact');

  const removeCheck = proposeLocalAiCmsEdit({
    instruction: 'Remove the timeline section',
    currentCms: cms,
    pageId: 'page-home',
    mediaAssets,
    videos,
    releases,
    proposalId: 'prop-4',
    nowIso: '2026-12-02T10:03:00Z',
  });
  assert.equal(removeCheck.isDestructive, true);
  assert.equal(
    removeCheck.proposedCms.pages[0].sections.some((s) => s.id === 'sec-timeline'),
    false,
  );
});
