import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import multer from 'multer';
import {
  generateAiCmsProposal,
  getAvailableAiProviders,
} from './src/server/aiEditor';
import {
  claimInitialAdminPasscode,
  getAdminAuthStatus,
  issueAdminToken,
  requireAdminAuth,
  verifyAdminPasscode,
} from './src/server/auth';
import {
  findDuplicateMediaByHash,
  getCmsState,
  getMediaStorageUsage,
  insertAiEditHistory,
  insertMediaAsset,
  listAiEditHistory,
  listCmsVersions,
  listMediaAssets,
  publishCmsDraft,
  restoreCmsVersion,
  saveCmsDraft,
} from './src/server/cmsDb';
import {
  getAllReleasesWithTracks,
  getAnnouncements,
  getApiErrorLogs,
  getArtistProfile,
  getDatabaseDiagnostics,
  getDb,
  getDetectionHistory,
  getExternalLinks,
  getMonitorStatus,
  getSiteContent,
  getSyncLogs,
  getVideos,
} from './src/server/db';
import {
  runSpotifySync,
  setCatalogCacheInvalidator,
  startMonitorScheduler,
  updateMonitorInterval,
} from './src/server/spotifyMonitor';
import {
  ensureUploadsDirectories,
  MAX_UPLOAD_BYTES,
  mediaStorage,
  UPLOADS_ROOT,
} from './src/server/storage';
import {
  isSafeCmsUrl,
  validateCmsState,
  validateUploadedVideoUrl,
} from './src/shared/cmsLogic';
import type { AiProviderId, MediaAssetRecord } from './src/shared/cmsTypes';
import { isSafeArtworkUrl } from './src/shared/releaseLogic';
import {
  OFFICIAL_SPOTIFY_ARTIST_ID,
  OFFICIAL_SPOTIFY_ARTIST_URL,
  type AnnouncementItem,
  type PublicCatalogResponse,
  type ReleaseType,
} from './src/shared/types';

dotenv.config();

const PORT = 3000;

let cachedCatalogJson: string | null = null;
let cachedCatalogEtag: string | null = null;

function invalidateCatalogCache(): void {
  cachedCatalogJson = null;
  cachedCatalogEtag = null;
}

function buildPublicCatalogPayload(): { json: string; etag: string } {
  if (cachedCatalogJson && cachedCatalogEtag) {
    return { json: cachedCatalogJson, etag: cachedCatalogEtag };
  }
  const db = getDb();
  const releases = getAllReleasesWithTracks(true);
  const featuredFirst =
    releases.find((r) => r.isFeatured) ?? releases[0] ?? null;
  const payload: PublicCatalogResponse = {
    artist: getArtistProfile(),
    latestRelease: featuredFirst,
    releases,
    recentDetections: getDetectionHistory(12),
    announcements: getAnnouncements(),
    videos: getVideos(true),
    links: getExternalLinks(false),
    monitor: getMonitorStatus(),
    content: getSiteContent(),
    cms: getCmsState(db).published,
  };
  const json = JSON.stringify(payload);
  const etag = `"${crypto.createHash('sha1').update(json).digest('hex').slice(0, 16)}"`;
  cachedCatalogJson = json;
  cachedCatalogEtag = etag;
  return { json, etag };
}

function isValidHttpUrl(candidate: string): boolean {
  try {
    const u = new URL(candidate);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function extractVideoEmbed(
  sourceType: 'youtube' | 'vimeo',
  rawInput: string,
): { externalId: string; embedUrl: string; thumbnailUrl: string } | null {
  const trimmed = rawInput.trim();
  if (sourceType === 'youtube') {
    let videoId = '';
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
      videoId = trimmed;
    } else if (isValidHttpUrl(trimmed)) {
      const u = new URL(trimmed);
      if (u.hostname.includes('youtu.be')) {
        videoId = u.pathname.replace(/^\//, '').slice(0, 11);
      } else if (u.hostname.includes('youtube.com')) {
        videoId =
          u.searchParams.get('v') ||
          u.pathname.split('/').filter(Boolean).pop() ||
          '';
      }
    }
    if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return null;
    return {
      externalId: videoId,
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    };
  }

  let vimeoId = '';
  if (/^\d{5,12}$/.test(trimmed)) {
    vimeoId = trimmed;
  } else if (isValidHttpUrl(trimmed)) {
    const u = new URL(trimmed);
    if (u.hostname.includes('vimeo.com')) {
      vimeoId = u.pathname.split('/').filter(Boolean).pop() || '';
    }
  }
  if (!/^\d{5,12}$/.test(vimeoId)) return null;
  return {
    externalId: vimeoId,
    embedUrl: `https://player.vimeo.com/video/${vimeoId}`,
    thumbnailUrl: '/src/assets/images/visual_study_refraction_1796161877214.jpg',
  };
}

async function createApp() {
  // Initialize SQLite database, uploads folder & background Spotify monitor scheduler
  getDb();
  ensureUploadsDirectories();
  setCatalogCacheInvalidator(invalidateCatalogCache);
  startMonitorScheduler();

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_UPLOAD_BYTES, files: 12 },
  });

  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // Serve authorized uploaded assets with strict content-type hardening
  app.use(
    '/uploads',
    express.static(UPLOADS_ROOT, {
      fallthrough: true,
      setHeaders: (res, filePath) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=604800');
        if (filePath.toLowerCase().endsWith('.svg')) {
          res.setHeader(
            'Content-Security-Policy',
            "default-src 'none'; style-src 'unsafe-inline'; sandbox",
          );
        }
      },
    }),
  );
  app.use('/uploads', (_req, res) => {
    res.status(404).json({ error: 'Uploaded asset not found.' });
  });

  // Public artist catalog endpoint with ETag & invalidation caching
  app.get('/api/catalog', (req, res) => {
    const { json, etag } = buildPublicCatalogPayload();
    res.setHeader('Cache-Control', 'public, max-age=30');
    res.setHeader('ETag', etag);
    if (req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.send(json);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, monitor: getMonitorStatus() });
  });

  // Admin Authentication Status & Bootstrap Setup
  app.get('/api/admin/auth-status', (_req, res) => {
    res.json(getAdminAuthStatus());
  });

  app.post('/api/admin/setup', (req, res) => {
    const passcode =
      typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 8) {
      res
        .status(400)
        .json({ error: 'Administrator passcode must be at least 8 characters.' });
      return;
    }
    const claimed = claimInitialAdminPasscode(passcode);
    if (!claimed) {
      res
        .status(409)
        .json({ error: 'Administrator passcode is already configured.' });
      return;
    }
    const token = issueAdminToken();
    res.json({ ok: true, token });
  });

  app.post('/api/admin/login', (req, res) => {
    const status = getAdminAuthStatus();
    if (!status.isConfigured) {
      res
        .status(400)
        .json({ error: 'Administrator passcode has not been set up yet.' });
      return;
    }
    const passcode =
      typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (!passcode || !verifyAdminPasscode(passcode)) {
      res.status(401).json({ error: 'Invalid administrator passcode.' });
      return;
    }
    const token = issueAdminToken();
    res.json({ ok: true, token });
  });

  // Protected Admin Dashboard Routes
  app.get('/api/admin/overview', requireAdminAuth, (_req, res) => {
    const db = getDb();
    res.json({
      artist: getArtistProfile(),
      monitor: getMonitorStatus(),
      database: getDatabaseDiagnostics(),
      releases: getAllReleasesWithTracks(false),
      detectionHistory: getDetectionHistory(50),
      syncLogs: getSyncLogs(30),
      errorLogs: getApiErrorLogs(40),
      announcements: getAnnouncements(),
      videos: getVideos(false),
      links: getExternalLinks(true),
      content: getSiteContent(),
      cms: getCmsState(db),
      versions: listCmsVersions(db, 30),
      media: listMediaAssets(db),
      mediaUsage: getMediaStorageUsage(db),
      aiProviders: getAvailableAiProviders(),
      aiHistory: listAiEditHistory(db, 30),
    });
  });

  app.post('/api/admin/sync', requireAdminAuth, async (_req, res) => {
    const result = await runSpotifySync('manual');
    invalidateCatalogCache();
    res.json({
      result,
      monitor: getMonitorStatus(),
      detectionHistory: getDetectionHistory(50),
      syncLogs: getSyncLogs(30),
      errorLogs: getApiErrorLogs(40),
      releases: getAllReleasesWithTracks(false),
    });
  });

  app.patch('/api/admin/monitor', requireAdminAuth, (req, res) => {
    const rawHours = Number(req.body?.intervalHours);
    if (!Number.isFinite(rawHours) || rawHours < 1 || rawHours > 168) {
      res
        .status(400)
        .json({ error: 'Interval hours must be between 1 and 168.' });
      return;
    }
    const updated = updateMonitorInterval(rawHours);
    invalidateCatalogCache();
    res.json({ ok: true, intervalHours: updated, monitor: getMonitorStatus() });
  });

  // ── CMS DRAFT / PUBLISH / VERSIONING ───────────────────────────────────────
  app.put('/api/admin/cms/draft', requireAdminAuth, (req, res) => {
    const validated = validateCmsState(req.body?.draft);
    if (!validated) {
      res.status(400).json({ error: 'Invalid CMS layout payload or unsafe URL detected.' });
      return;
    }
    const db = getDb();
    const saved = saveCmsDraft(db, validated);
    res.json({ ok: true, draft: saved.draft, updatedAt: saved.updatedAt });
  });

  app.post('/api/admin/cms/publish', requireAdminAuth, (req, res) => {
    const db = getDb();
    let draftInput = undefined;
    if (req.body?.draft !== undefined) {
      const validated = validateCmsState(req.body.draft);
      if (!validated) {
        res.status(400).json({ error: 'Invalid CMS layout payload or unsafe URL detected.' });
        return;
      }
      draftInput = validated;
    }
    const summary =
      typeof req.body?.summary === 'string' ? req.body.summary.slice(0, 180) : undefined;
    const source = req.body?.source === 'ai' ? 'ai' : 'manual';
    const result = publishCmsDraft(db, {
      draft: draftInput,
      summary,
      source,
    });
    invalidateCatalogCache();
    res.json({
      ok: true,
      draft: result.draft,
      published: result.published,
      publishedAt: result.publishedAt,
      version: result.version,
      versions: listCmsVersions(db, 30),
    });
  });

  app.post('/api/admin/cms/versions/:id/restore', requireAdminAuth, (req, res) => {
    const db = getDb();
    const versionId = String(req.params.id || '').trim();
    const publishImmediately = Boolean(req.body?.publishImmediately);
    const restored = restoreCmsVersion(db, versionId, publishImmediately);
    if (!restored) {
      res.status(404).json({ error: 'Saved version snapshot not found.' });
      return;
    }
    if (publishImmediately) invalidateCatalogCache();
    res.json({
      ok: true,
      cms: getCmsState(db),
      restoredVersion: restored.restoredVersion,
      versions: listCmsVersions(db, 30),
    });
  });

  // ── MEDIA LIBRARY CRUD & MULTIPART UPLOADS ─────────────────────────────────
  app.get('/api/admin/media', requireAdminAuth, (_req, res) => {
    const db = getDb();
    res.json({
      media: listMediaAssets(db),
      usage: getMediaStorageUsage(db),
    });
  });

  app.post(
    '/api/admin/media/upload',
    requireAdminAuth,
    upload.array('files', 12),
    async (req, res) => {
      try {
        const files = (req.files as Express.Multer.File[]) || [];
        if (files.length === 0) {
          res.status(400).json({ error: 'No files uploaded.' });
          return;
        }
        const db = getDb();
        const folder =
          typeof req.body?.folder === 'string' && req.body.folder.trim()
            ? req.body.folder.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 32)
            : 'general';
        const altText =
          typeof req.body?.altText === 'string' ? req.body.altText.trim().slice(0, 200) : '';
        const caption =
          typeof req.body?.caption === 'string' ? req.body.caption.trim().slice(0, 240) : '';

        const uploaded: MediaAssetRecord[] = [];
        const duplicates: Array<{ uploadedName: string; existingName: string; existingUrl: string }> = [];

        for (const file of files) {
          const desc = await mediaStorage.saveBuffer({
            buffer: file.buffer,
            originalName: file.originalname,
            mimeType: file.mimetype,
          });
          const dup = findDuplicateMediaByHash(db, desc.sha256);
          if (dup) {
            duplicates.push({
              uploadedName: file.originalname,
              existingName: dup.originalName,
              existingUrl: dup.url,
            });
          }
          const nowIso = new Date().toISOString();
          const record: MediaAssetRecord = {
            id: `med-${crypto.randomBytes(5).toString('hex')}`,
            filename: desc.filename,
            originalName: file.originalname.slice(0, 140),
            category: desc.category,
            folder,
            mimeType: desc.mimeType,
            extension: desc.extension,
            sizeBytes: desc.sizeBytes,
            width: desc.width,
            height: desc.height,
            durationSec: null,
            sha256: desc.sha256,
            url: desc.url,
            altText: altText || file.originalname.replace(/\.[^.]+$/, ''),
            caption,
            description: '',
            storageProvider: desc.providerName,
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          insertMediaAsset(db, record);
          uploaded.push(record);
        }

        res.status(201).json({
          ok: true,
          uploaded,
          duplicates,
          media: listMediaAssets(db),
          usage: getMediaStorageUsage(db),
        });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Media upload rejected.',
        });
      }
    },
  );

  app.post(
    '/api/admin/media/:id/replace',
    requireAdminAuth,
    upload.single('file'),
    async (req, res) => {
      try {
        const db = getDb();
        const id = String(req.params.id || '').trim();
        const existing = db
          .prepare('SELECT * FROM media_library WHERE id = ?')
          .get(id) as Record<string, unknown> | undefined;
        if (!existing) {
          res.status(404).json({ error: 'Media asset not found.' });
          return;
        }
        const file = req.file;
        if (!file) {
          res.status(400).json({ error: 'Replacement file is required.' });
          return;
        }
        const desc = await mediaStorage.replaceBuffer({
          existingRelativeUrl: String(existing.url),
          buffer: file.buffer,
          originalName: file.originalname,
          mimeType: file.mimetype,
        });
        const nowIso = new Date().toISOString();
        db.prepare(`
          UPDATE media_library
          SET filename = ?, original_name = ?, category = ?, mime_type = ?, extension = ?,
              size_bytes = ?, width = ?, height = ?, sha256 = ?, url = ?, updated_at = ?
          WHERE id = ?
        `).run(
          desc.filename,
          file.originalname.slice(0, 140),
          desc.category,
          desc.mimeType,
          desc.extension,
          desc.sizeBytes,
          desc.width,
          desc.height,
          desc.sha256,
          desc.url,
          nowIso,
          id,
        );
        invalidateCatalogCache();
        res.json({
          ok: true,
          media: listMediaAssets(db),
          usage: getMediaStorageUsage(db),
        });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Replacement failed.',
        });
      }
    },
  );

  app.patch('/api/admin/media/:id', requireAdminAuth, (req, res) => {
    const db = getDb();
    const id = String(req.params.id || '').trim();
    const existing = db
      .prepare('SELECT id FROM media_library WHERE id = ?')
      .get(id) as { id: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Media asset not found.' });
      return;
    }
    const nowIso = new Date().toISOString();
    if (typeof req.body?.originalName === 'string' && req.body.originalName.trim()) {
      db.prepare('UPDATE media_library SET original_name = ?, updated_at = ? WHERE id = ?').run(
        req.body.originalName.trim().slice(0, 140),
        nowIso,
        id,
      );
    }
    if (typeof req.body?.folder === 'string' && req.body.folder.trim()) {
      const folder = req.body.folder
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '-')
        .slice(0, 32) || 'general';
      db.prepare('UPDATE media_library SET folder = ?, updated_at = ? WHERE id = ?').run(
        folder,
        nowIso,
        id,
      );
    }
    if (typeof req.body?.altText === 'string') {
      db.prepare('UPDATE media_library SET alt_text = ?, updated_at = ? WHERE id = ?').run(
        req.body.altText.trim().slice(0, 200),
        nowIso,
        id,
      );
    }
    if (typeof req.body?.caption === 'string') {
      db.prepare('UPDATE media_library SET caption = ?, updated_at = ? WHERE id = ?').run(
        req.body.caption.trim().slice(0, 240),
        nowIso,
        id,
      );
    }
    if (typeof req.body?.description === 'string') {
      db.prepare('UPDATE media_library SET description = ?, updated_at = ? WHERE id = ?').run(
        req.body.description.trim().slice(0, 600),
        nowIso,
        id,
      );
    }
    res.json({ ok: true, media: listMediaAssets(db), usage: getMediaStorageUsage(db) });
  });

  app.delete('/api/admin/media/:id', requireAdminAuth, async (req, res) => {
    const db = getDb();
    const id = String(req.params.id || '').trim();
    const row = db
      .prepare('SELECT url FROM media_library WHERE id = ?')
      .get(id) as { url: string } | undefined;
    if (row) {
      await mediaStorage.deleteByUrl(row.url);
      db.prepare('DELETE FROM media_library WHERE id = ?').run(id);
    }
    invalidateCatalogCache();
    res.json({ ok: true, media: listMediaAssets(db), usage: getMediaStorageUsage(db) });
  });

  // ── MUSIC RELEASES & TRACKS CRUD (MANUAL + SPOTIFY-SAFE OVERRIDES) ─────────
  app.post('/api/admin/releases', requireAdminAuth, (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const rawType = typeof req.body?.releaseType === 'string' ? req.body.releaseType.trim() : 'single';
    const validTypes: ReleaseType[] = ['single', 'ep', 'album', 'collaboration'];
    const releaseType: ReleaseType = validTypes.includes(rawType as ReleaseType)
      ? (rawType as ReleaseType)
      : 'single';
    const releaseDate =
      typeof req.body?.releaseDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(req.body.releaseDate.trim())
        ? req.body.releaseDate.trim()
        : new Date().toISOString().slice(0, 10);
    const artworkUrl =
      typeof req.body?.artworkUrl === 'string' ? req.body.artworkUrl.trim() : '';
    const spotifyUrl =
      typeof req.body?.spotifyUrl === 'string' && isValidHttpUrl(req.body.spotifyUrl.trim())
        ? req.body.spotifyUrl.trim()
        : OFFICIAL_SPOTIFY_ARTIST_URL;
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 1200) : '';
    const isFeatured = Boolean(req.body?.isFeatured);
    const isPublished = req.body?.isPublished !== false;
    const isNew = Boolean(req.body?.isNew);

    if (!title) {
      res.status(400).json({ error: 'Release title is required.' });
      return;
    }
    if (artworkUrl && !isSafeArtworkUrl(artworkUrl)) {
      res.status(400).json({ error: 'Artwork URL must be https/http or uploaded media path.' });
      return;
    }

    const db = getDb();
    const id = `manual-${crypto.randomBytes(5).toString('hex')}`;
    const nowIso = new Date().toISOString();

    if (isFeatured) {
      db.prepare('UPDATE releases SET is_featured = 0').run();
    }

    db.prepare(`
      INSERT INTO releases (
        id, artist_id, title, release_type, release_date, detected_at,
        artwork_url, spotify_url, total_tracks, is_new, verification_source,
        origin, is_featured, is_published, description, external_links_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 'manual', ?, ?, ?, '[]')
    `).run(
      id,
      OFFICIAL_SPOTIFY_ARTIST_ID,
      title.slice(0, 140),
      releaseType,
      releaseDate,
      nowIso,
      artworkUrl || null,
      spotifyUrl.slice(0, 400),
      isNew ? 1 : 0,
      'Manual Studio Entry · Administrator',
      isFeatured ? 1 : 0,
      isPublished ? 1 : 0,
      description,
    );

    // Optionally seed initial track when audio preview or track title is provided
    const initialTrackTitle =
      typeof req.body?.trackTitle === 'string' && req.body.trackTitle.trim()
        ? req.body.trackTitle.trim().slice(0, 140)
        : title.slice(0, 140);
    const previewUrl =
      typeof req.body?.previewUrl === 'string' && isSafeCmsUrl(req.body.previewUrl.trim())
        ? req.body.previewUrl.trim()
        : null;
    const durationSec = Number(req.body?.durationSec);
    const durationMs = Number.isFinite(durationSec) && durationSec > 0 ? Math.round(durationSec * 1000) : 180000;

    db.prepare(`
      INSERT INTO tracks (id, release_id, track_number, title, duration_ms, preview_url, spotify_url, is_playable, origin)
      VALUES (?, ?, 1, ?, ?, ?, ?, 1, 'manual')
    `).run(
      `trk-manual-${crypto.randomBytes(5).toString('hex')}`,
      id,
      initialTrackTitle,
      durationMs,
      previewUrl,
      spotifyUrl.slice(0, 400),
    );

    invalidateCatalogCache();
    res.status(201).json({ ok: true, id, releases: getAllReleasesWithTracks(false) });
  });

  app.patch('/api/admin/releases/:id', requireAdminAuth, (req, res) => {
    const id = String(req.params.id || '').trim();
    const db = getDb();
    const existing = db
      .prepare('SELECT id, origin FROM releases WHERE id = ?')
      .get(id) as { id: string; origin?: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Release not found.' });
      return;
    }

    if (typeof req.body?.isNew === 'boolean') {
      db.prepare('UPDATE releases SET is_new = ? WHERE id = ?').run(
        req.body.isNew ? 1 : 0,
        id,
      );
    }

    if (typeof req.body?.isFeatured === 'boolean') {
      if (req.body.isFeatured) {
        db.prepare('UPDATE releases SET is_featured = 0').run();
      }
      db.prepare('UPDATE releases SET is_featured = ? WHERE id = ?').run(
        req.body.isFeatured ? 1 : 0,
        id,
      );
    }

    if (typeof req.body?.isPublished === 'boolean') {
      db.prepare('UPDATE releases SET is_published = ? WHERE id = ?').run(
        req.body.isPublished ? 1 : 0,
        id,
      );
    }

    if (typeof req.body?.description === 'string') {
      db.prepare('UPDATE releases SET description = ? WHERE id = ?').run(
        req.body.description.trim().slice(0, 1200),
        id,
      );
    }

    if (Array.isArray(req.body?.externalLinks)) {
      const safeLinks = req.body.externalLinks
        .filter(
          (l: unknown): l is { label: string; url: string } =>
            Boolean(l) &&
            typeof (l as { label?: unknown }).label === 'string' &&
            typeof (l as { url?: unknown }).url === 'string' &&
            isValidHttpUrl((l as { url: string }).url.trim()),
        )
        .slice(0, 8)
        .map((l: { label: string; url: string }) => ({
          label: l.label.trim().slice(0, 48),
          url: l.url.trim().slice(0, 300),
        }));
      db.prepare('UPDATE releases SET external_links_json = ? WHERE id = ?').run(
        JSON.stringify(safeLinks),
        id,
      );
    }

    if (typeof req.body?.title === 'string' && req.body.title.trim()) {
      db.prepare('UPDATE releases SET title = ? WHERE id = ?').run(
        req.body.title.trim().slice(0, 140),
        id,
      );
    }

    if (
      typeof req.body?.releaseType === 'string' &&
      ['single', 'ep', 'album', 'collaboration'].includes(req.body.releaseType)
    ) {
      db.prepare('UPDATE releases SET release_type = ? WHERE id = ?').run(
        req.body.releaseType,
        id,
      );
    }

    if (
      typeof req.body?.releaseDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(req.body.releaseDate.trim())
    ) {
      db.prepare('UPDATE releases SET release_date = ? WHERE id = ?').run(
        req.body.releaseDate.trim(),
        id,
      );
    }

    if (typeof req.body?.spotifyUrl === 'string' && isValidHttpUrl(req.body.spotifyUrl.trim())) {
      // Only allow modifying spotify_url freely on manual entries; preserve verified Spotify album URL on synced entries unless explicit valid Spotify URL
      if (existing.origin === 'manual' || req.body.spotifyUrl.includes('open.spotify.com/')) {
        db.prepare('UPDATE releases SET spotify_url = ? WHERE id = ?').run(
          req.body.spotifyUrl.trim().slice(0, 400),
          id,
        );
      }
    }

    if (typeof req.body?.artworkUrl === 'string') {
      const candidate = req.body.artworkUrl.trim();
      if (!isSafeArtworkUrl(candidate)) {
        res.status(400).json({
          error:
            'Artwork URL must be a valid https/http URL or local /assets/ or /uploads/ path.',
        });
        return;
      }
      db.prepare('UPDATE releases SET artwork_url = ? WHERE id = ?').run(
        candidate.slice(0, 500),
        id,
      );
    }

    invalidateCatalogCache();
    res.json({ ok: true, releases: getAllReleasesWithTracks(false) });
  });

  app.delete('/api/admin/releases/:id', requireAdminAuth, (req, res) => {
    const id = String(req.params.id || '').trim();
    const db = getDb();
    db.prepare('DELETE FROM releases WHERE id = ?').run(id);
    invalidateCatalogCache();
    res.json({ ok: true, releases: getAllReleasesWithTracks(false) });
  });

  app.post('/api/admin/releases/:id/tracks', requireAdminAuth, (req, res) => {
    const releaseId = String(req.params.id || '').trim();
    const db = getDb();
    const rel = db
      .prepare('SELECT id, spotify_url FROM releases WHERE id = ?')
      .get(releaseId) as { id: string; spotify_url: string } | undefined;
    if (!rel) {
      res.status(404).json({ error: 'Parent release not found.' });
      return;
    }
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    if (!title) {
      res.status(400).json({ error: 'Track title is required.' });
      return;
    }
    const previewUrl =
      typeof req.body?.previewUrl === 'string' && req.body.previewUrl.trim()
        ? req.body.previewUrl.trim()
        : null;
    if (previewUrl && !isSafeCmsUrl(previewUrl)) {
      res.status(400).json({ error: 'Invalid audio preview URL.' });
      return;
    }
    const durationSec = Number(req.body?.durationSec);
    const durationMs = Number.isFinite(durationSec) && durationSec > 0 ? Math.round(durationSec * 1000) : 180000;
    const countRow = db
      .prepare('SELECT COALESCE(MAX(track_number), 0) as max_num FROM tracks WHERE release_id = ?')
      .get(releaseId) as { max_num: number };
    const nextNum = Number(countRow.max_num || 0) + 1;

    db.prepare(`
      INSERT INTO tracks (id, release_id, track_number, title, duration_ms, preview_url, spotify_url, is_playable, origin)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'manual')
    `).run(
      `trk-manual-${crypto.randomBytes(5).toString('hex')}`,
      releaseId,
      nextNum,
      title.slice(0, 140),
      durationMs,
      previewUrl,
      rel.spotify_url,
    );
    db.prepare('UPDATE releases SET total_tracks = (SELECT COUNT(*) FROM tracks WHERE release_id = ?) WHERE id = ?').run(
      releaseId,
      releaseId,
    );
    invalidateCatalogCache();
    res.status(201).json({ ok: true, releases: getAllReleasesWithTracks(false) });
  });

  app.patch('/api/admin/tracks/:trackId', requireAdminAuth, (req, res) => {
    const trackId = String(req.params.trackId || '').trim();
    const db = getDb();
    const existing = db
      .prepare('SELECT id, release_id FROM tracks WHERE id = ?')
      .get(trackId) as { id: string; release_id: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Track not found.' });
      return;
    }
    if (typeof req.body?.title === 'string' && req.body.title.trim()) {
      db.prepare('UPDATE tracks SET title = ? WHERE id = ?').run(
        req.body.title.trim().slice(0, 140),
        trackId,
      );
    }
    if (typeof req.body?.previewUrl === 'string') {
      const pv = req.body.previewUrl.trim();
      if (pv && !isSafeCmsUrl(pv)) {
        res.status(400).json({ error: 'Invalid preview URL.' });
        return;
      }
      db.prepare('UPDATE tracks SET preview_url = ? WHERE id = ?').run(
        pv || null,
        trackId,
      );
    }
    if (Number.isFinite(Number(req.body?.durationSec)) && Number(req.body.durationSec) > 0) {
      db.prepare('UPDATE tracks SET duration_ms = ? WHERE id = ?').run(
        Math.round(Number(req.body.durationSec) * 1000),
        trackId,
      );
    }
    if (Number.isFinite(Number(req.body?.trackNumber)) && Number(req.body.trackNumber) >= 1) {
      db.prepare('UPDATE tracks SET track_number = ? WHERE id = ?').run(
        Math.round(Number(req.body.trackNumber)),
        trackId,
      );
    }
    invalidateCatalogCache();
    res.json({ ok: true, releases: getAllReleasesWithTracks(false) });
  });

  app.delete('/api/admin/tracks/:trackId', requireAdminAuth, (req, res) => {
    const trackId = String(req.params.trackId || '').trim();
    const db = getDb();
    const row = db
      .prepare('SELECT release_id FROM tracks WHERE id = ?')
      .get(trackId) as { release_id: string } | undefined;
    db.prepare('DELETE FROM tracks WHERE id = ?').run(trackId);
    if (row) {
      db.prepare('UPDATE releases SET total_tracks = (SELECT COUNT(*) FROM tracks WHERE release_id = ?) WHERE id = ?').run(
        row.release_id,
        row.release_id,
      );
    }
    invalidateCatalogCache();
    res.json({ ok: true, releases: getAllReleasesWithTracks(false) });
  });

  app.post('/api/admin/announcements', requireAdminAuth, (req, res) => {
    const title =
      typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    const rawCat =
      typeof req.body?.category === 'string' ? req.body.category.trim() : '';
    const validCategories: AnnouncementItem['category'][] = [
      'release',
      'studio',
      'visual',
      'dispatch',
    ];
    const category: AnnouncementItem['category'] = validCategories.includes(
      rawCat as AnnouncementItem['category'],
    )
      ? (rawCat as AnnouncementItem['category'])
      : 'dispatch';
    const publishedAt =
      typeof req.body?.publishedAt === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(req.body.publishedAt.trim())
        ? req.body.publishedAt.trim()
        : new Date().toISOString().slice(0, 10);
    const releaseId =
      typeof req.body?.releaseId === 'string' && req.body.releaseId.trim()
        ? req.body.releaseId.trim()
        : null;
    const verifiedBy =
      typeof req.body?.verifiedBy === 'string' && req.body.verifiedBy.trim()
        ? req.body.verifiedBy.trim()
        : 'Verified by Administrator';

    if (!title || !body) {
      res.status(400).json({
        error: 'Announcement title and verified dispatch text are required.',
      });
      return;
    }

    const db = getDb();
    const id = `ann-${crypto.randomBytes(4).toString('hex')}`;
    db.prepare(`
      INSERT INTO announcements (id, title, body, category, published_at, release_id, verified_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      title.slice(0, 160),
      body.slice(0, 800),
      category,
      publishedAt,
      releaseId,
      verifiedBy.slice(0, 120),
    );

    invalidateCatalogCache();
    res.status(201).json({ ok: true, announcements: getAnnouncements() });
  });

  app.delete('/api/admin/announcements/:id', requireAdminAuth, (req, res) => {
    const db = getDb();
    db.prepare('DELETE FROM announcements WHERE id = ?').run(
      String(req.params.id),
    );
    invalidateCatalogCache();
    res.json({ ok: true, announcements: getAnnouncements() });
  });

  app.post('/api/admin/videos', requireAdminAuth, (req, res) => {
    const title =
      typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const description =
      typeof req.body?.description === 'string'
        ? req.body.description.trim()
        : '';
    const sourceType: 'youtube' | 'vimeo' | 'uploaded' =
      req.body?.sourceType === 'uploaded'
        ? 'uploaded'
        : req.body?.sourceType === 'vimeo'
          ? 'vimeo'
          : 'youtube';
    const urlOrId =
      typeof req.body?.urlOrId === 'string' ? req.body.urlOrId.trim() : '';
    const publishedAt =
      typeof req.body?.publishedAt === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(req.body.publishedAt.trim())
        ? req.body.publishedAt.trim()
        : new Date().toISOString().slice(0, 10);
    const verificationNote =
      typeof req.body?.verificationNote === 'string' && req.body.verificationNote.trim()
        ? req.body.verificationNote.trim()
        : 'Added via Admin Studio';
    const category =
      typeof req.body?.category === 'string' && req.body.category.trim()
        ? req.body.category.trim().slice(0, 48)
        : 'Visual';
    const customThumb =
      typeof req.body?.thumbnailUrl === 'string' ? req.body.thumbnailUrl.trim() : '';
    const isFeatured = Boolean(req.body?.isFeatured);
    const isPublished = req.body?.isPublished !== false;
    const showOnHome = req.body?.showOnHome !== false;

    if (!title || !urlOrId) {
      res.status(400).json({
        error: 'Video title and YouTube/Vimeo link or uploaded video path are required.',
      });
      return;
    }
    if (customThumb && !isSafeArtworkUrl(customThumb)) {
      res.status(400).json({ error: 'Invalid thumbnail image URL.' });
      return;
    }

    let externalId = '';
    let embedUrl = '';
    let thumbnailUrl =
      customThumb || '/src/assets/images/visual_study_refraction_1796161877214.jpg';

    if (sourceType === 'uploaded') {
      if (!validateUploadedVideoUrl(urlOrId)) {
        res.status(400).json({
          error: 'Uploaded video must originate strictly from Media Library (/uploads/video/...).',
        });
        return;
      }
      externalId = path.basename(urlOrId);
      embedUrl = urlOrId;
    } else {
      const parsed = extractVideoEmbed(sourceType, urlOrId);
      if (!parsed) {
        res
          .status(400)
          .json({ error: 'Invalid YouTube or Vimeo video URL / ID.' });
        return;
      }
      externalId = parsed.externalId;
      embedUrl = parsed.embedUrl;
      thumbnailUrl = customThumb || parsed.thumbnailUrl;
    }

    const db = getDb();
    if (isFeatured) {
      db.prepare('UPDATE videos SET is_featured = 0').run();
    }
    const id = `${sourceType}-${crypto.randomBytes(4).toString('hex')}`;
    db.prepare(`
      INSERT INTO videos (
        id, title, description, source_type, external_id, embed_url,
        thumbnail_url, published_at, verification_note, verified_by, sort_order,
        category, is_featured, is_published, show_on_home
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      title.slice(0, 140),
      description.slice(0, 500),
      sourceType,
      externalId,
      embedUrl,
      thumbnailUrl,
      publishedAt,
      verificationNote.slice(0, 300),
      'Verified by Administrator',
      10,
      category,
      isFeatured ? 1 : 0,
      isPublished ? 1 : 0,
      showOnHome ? 1 : 0,
    );

    invalidateCatalogCache();
    res.status(201).json({ ok: true, id, videos: getVideos(false) });
  });

  app.patch('/api/admin/videos/:id', requireAdminAuth, (req, res) => {
    const id = String(req.params.id || '').trim();
    const db = getDb();
    const existing = db.prepare('SELECT id FROM videos WHERE id = ?').get(id) as
      | { id: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Video not found.' });
      return;
    }
    if (typeof req.body?.title === 'string' && req.body.title.trim()) {
      db.prepare('UPDATE videos SET title = ? WHERE id = ?').run(
        req.body.title.trim().slice(0, 140),
        id,
      );
    }
    if (typeof req.body?.description === 'string') {
      db.prepare('UPDATE videos SET description = ? WHERE id = ?').run(
        req.body.description.trim().slice(0, 500),
        id,
      );
    }
    if (typeof req.body?.category === 'string' && req.body.category.trim()) {
      db.prepare('UPDATE videos SET category = ? WHERE id = ?').run(
        req.body.category.trim().slice(0, 48),
        id,
      );
    }
    if (typeof req.body?.thumbnailUrl === 'string' && req.body.thumbnailUrl.trim()) {
      if (!isSafeArtworkUrl(req.body.thumbnailUrl.trim())) {
        res.status(400).json({ error: 'Invalid thumbnail image URL.' });
        return;
      }
      db.prepare('UPDATE videos SET thumbnail_url = ? WHERE id = ?').run(
        req.body.thumbnailUrl.trim().slice(0, 500),
        id,
      );
    }
    if (typeof req.body?.isFeatured === 'boolean') {
      if (req.body.isFeatured) db.prepare('UPDATE videos SET is_featured = 0').run();
      db.prepare('UPDATE videos SET is_featured = ? WHERE id = ?').run(
        req.body.isFeatured ? 1 : 0,
        id,
      );
    }
    if (typeof req.body?.isPublished === 'boolean') {
      db.prepare('UPDATE videos SET is_published = ? WHERE id = ?').run(
        req.body.isPublished ? 1 : 0,
        id,
      );
    }
    if (typeof req.body?.showOnHome === 'boolean') {
      db.prepare('UPDATE videos SET show_on_home = ? WHERE id = ?').run(
        req.body.showOnHome ? 1 : 0,
        id,
      );
    }
    if (Number.isFinite(Number(req.body?.sortOrder))) {
      db.prepare('UPDATE videos SET sort_order = ? WHERE id = ?').run(
        Math.round(Number(req.body.sortOrder)),
        id,
      );
    }
    invalidateCatalogCache();
    res.json({ ok: true, videos: getVideos(false) });
  });

  app.delete('/api/admin/videos/:id', requireAdminAuth, (req, res) => {
    const db = getDb();
    db.prepare('DELETE FROM videos WHERE id = ?').run(String(req.params.id));
    invalidateCatalogCache();
    res.json({ ok: true, videos: getVideos(false) });
  });

  app.post('/api/admin/links', requireAdminAuth, (req, res) => {
    const label =
      typeof req.body?.label === 'string' ? req.body.label.trim() : '';
    const platform =
      typeof req.body?.platform === 'string' ? req.body.platform.trim() : '';
    const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    const verificationNote =
      typeof req.body?.verificationNote === 'string'
        ? req.body.verificationNote.trim()
        : '';
    const isVerified = req.body?.isVerified !== false;

    if (!label || !platform || !isValidHttpUrl(url) || !verificationNote) {
      res.status(400).json({
        error:
          'Label, platform, valid https/http URL, and verification note are required.',
      });
      return;
    }

    const db = getDb();
    const id = `link-${crypto.randomBytes(4).toString('hex')}`;
    db.prepare(`
      INSERT INTO external_links (id, label, platform, url, verification_note, is_verified, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      label.slice(0, 80),
      platform.slice(0, 50),
      url.slice(0, 300),
      verificationNote.slice(0, 300),
      isVerified ? 1 : 0,
      20,
    );

    invalidateCatalogCache();
    res.status(201).json({ ok: true, links: getExternalLinks(true) });
  });

  app.delete('/api/admin/links/:id', requireAdminAuth, (req, res) => {
    const db = getDb();
    db.prepare('DELETE FROM external_links WHERE id = ?').run(
      String(req.params.id),
    );
    invalidateCatalogCache();
    res.json({ ok: true, links: getExternalLinks(true) });
  });

  app.patch('/api/admin/content', requireAdminAuth, (req, res) => {
    const allowedKeys = [
      'heroTagline',
      'heroSubheadline',
      'artistStatement',
      'identityNotice',
      'contactEmail',
      'bookingNote',
    ] as const;

    const db = getDb();
    const now = new Date().toISOString();
    const upsert = db.prepare(`
      INSERT INTO site_content (key, value, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `);

    for (const key of allowedKeys) {
      if (typeof req.body?.[key] === 'string') {
        upsert.run(key, req.body[key].trim().slice(0, 1200), now);
      }
    }

    if (typeof req.body?.bio === 'string' && req.body.bio.trim()) {
      db.prepare(
        'UPDATE artist_profile SET bio = ?, updated_at = ? WHERE id = ?',
      ).run(
        req.body.bio.trim().slice(0, 1200),
        now,
        getArtistProfile().id,
      );
    }

    invalidateCatalogCache();
    res.json({
      ok: true,
      content: getSiteContent(),
      artist: getArtistProfile(),
    });
  });

  app.post('/api/admin/announcements/dismiss', requireAdminAuth, (_req, res) => {
    const db = getDb();
    db.prepare('UPDATE releases SET is_new = 0').run();
    db.prepare('UPDATE detection_history SET is_new_announcement = 0').run();
    invalidateCatalogCache();
    res.json({ ok: true });
  });

  // ── AI WEBSITE EDITOR ROUTES (FREE LOCAL + OPTIONAL FREE OPEN-SOURCE) ──────
  app.get('/api/admin/ai/providers', requireAdminAuth, (_req, res) => {
    res.json({ providers: getAvailableAiProviders() });
  });

  app.post('/api/admin/ai/propose', requireAdminAuth, async (req, res) => {
    const instruction =
      typeof req.body?.instruction === 'string' ? req.body.instruction.trim() : '';
    if (!instruction || instruction.length < 3) {
      res.status(400).json({ error: 'Please provide an editing instruction.' });
      return;
    }
    const db = getDb();
    const currentCms = validateCmsState(req.body?.currentDraft) ?? getCmsState(db).draft;
    const pageId =
      typeof req.body?.pageId === 'string' && req.body.pageId.trim()
        ? req.body.pageId.trim()
        : currentCms.pages[0]?.id || 'page-home';
    const providerId: AiProviderId =
      req.body?.providerId === 'ollama' ||
      req.body?.providerId === 'huggingface' ||
      req.body?.providerId === 'openrouter'
        ? req.body.providerId
        : 'local-architect';

    const proposal = await generateAiCmsProposal({
      providerId,
      instruction: instruction.slice(0, 800),
      currentCms,
      pageId,
      targetSectionId:
        typeof req.body?.targetSectionId === 'string'
          ? req.body.targetSectionId
          : undefined,
      selectedMediaId:
        typeof req.body?.selectedMediaId === 'string'
          ? req.body.selectedMediaId
          : undefined,
      mediaAssets: listMediaAssets(db),
      videos: getVideos(false),
      releases: getAllReleasesWithTracks(false),
    });

    const autoApply = Boolean(req.body?.autoApply) && !proposal.isDestructive;
    const status = autoApply ? 'applied' : 'proposed';
    if (autoApply) {
      saveCmsDraft(db, proposal.proposedCms);
    }

    insertAiEditHistory(db, {
      id: proposal.id,
      instruction: proposal.instruction,
      providerId: proposal.providerId,
      providerName: proposal.providerName,
      summary: proposal.summary,
      changedSectionsJson: JSON.stringify(proposal.changedSectionIds),
      beforeJson: JSON.stringify(currentCms),
      afterJson: JSON.stringify(proposal.proposedCms),
      status,
      createdAt: proposal.createdAt,
    });

    res.json({
      ok: true,
      proposal,
      applied: autoApply,
      draft: autoApply ? proposal.proposedCms : currentCms,
      history: listAiEditHistory(db, 30),
    });
  });

  app.post('/api/admin/ai/history/:id/apply', requireAdminAuth, (req, res) => {
    const db = getDb();
    const id = String(req.params.id || '').trim();
    const row = db.prepare('SELECT * FROM ai_edit_history WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'AI proposal not found.' });
      return;
    }
    const parsed = validateCmsState(JSON.parse(String(row.after_json)));
    if (!parsed) {
      res.status(400).json({ error: 'Stored AI proposal could not be validated.' });
      return;
    }
    saveCmsDraft(db, parsed);
    db.prepare('UPDATE ai_edit_history SET status = ? WHERE id = ?').run('applied', id);
    res.json({ ok: true, draft: parsed, history: listAiEditHistory(db, 30) });
  });

  app.post('/api/admin/ai/history/:id/undo', requireAdminAuth, (req, res) => {
    const db = getDb();
    const id = String(req.params.id || '').trim();
    const row = db.prepare('SELECT * FROM ai_edit_history WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'AI edit entry not found.' });
      return;
    }
    const parsedBefore = validateCmsState(JSON.parse(String(row.before_json)));
    if (!parsedBefore) {
      res.status(400).json({ error: 'Rollback snapshot invalid.' });
      return;
    }
    saveCmsDraft(db, parsedBefore);
    db.prepare('UPDATE ai_edit_history SET status = ? WHERE id = ?').run('reverted', id);
    res.json({ ok: true, draft: parsedBefore, history: listAiEditHistory(db, 30) });
  });

  app.post('/api/admin/ai/history/:id/reject', requireAdminAuth, (req, res) => {
    const db = getDb();
    const id = String(req.params.id || '').trim();
    db.prepare('UPDATE ai_edit_history SET status = ? WHERE id = ?').run('rejected', id);
    res.json({ ok: true, history: listAiEditHistory(db, 30) });
  });

  // Vite dev middleware or production static assets
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Manuel Tejada artist server running at http://0.0.0.0:${PORT}`,
    );
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
