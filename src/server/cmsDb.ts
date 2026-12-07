import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  createDefaultCmsState,
  validateCmsState,
} from '../shared/cmsLogic';
import type {
  AiEditHistoryEntry,
  CmsVersionRecord,
  MediaAssetRecord,
  MediaCategory,
  MediaStorageUsage,
  SiteCmsState,
} from '../shared/cmsTypes';
import { MAX_UPLOAD_BYTES } from './storage';

function ensureColumn(
  db: DatabaseSync,
  table: string,
  column: string,
  definition: string,
): void {
  const cols = db
    .prepare(`PRAGMA table_info(${table})`)
    .all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
  }
}

export function initCmsSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS cms_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      draft_json TEXT NOT NULL,
      published_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      published_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cms_versions (
      id TEXT PRIMARY KEY,
      version_number INTEGER NOT NULL,
      summary TEXT NOT NULL,
      author_label TEXT NOT NULL,
      source TEXT NOT NULL,
      snapshot_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS media_library (
      id TEXT PRIMARY KEY,
      filename TEXT NOT NULL,
      original_name TEXT NOT NULL,
      category TEXT NOT NULL,
      folder TEXT NOT NULL DEFAULT 'general',
      mime_type TEXT NOT NULL,
      extension TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      width INTEGER,
      height INTEGER,
      duration_sec REAL,
      sha256 TEXT NOT NULL,
      url TEXT NOT NULL,
      alt_text TEXT NOT NULL DEFAULT '',
      caption TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      storage_provider TEXT NOT NULL DEFAULT 'local-disk',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_edit_history (
      id TEXT PRIMARY KEY,
      instruction TEXT NOT NULL,
      provider_id TEXT NOT NULL,
      provider_name TEXT NOT NULL,
      summary TEXT NOT NULL,
      changed_sections_json TEXT NOT NULL,
      before_json TEXT NOT NULL,
      after_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'proposed',
      created_at TEXT NOT NULL
    );
  `);

  // Safe additive migrations on existing tables (never destructive)
  ensureColumn(db, 'releases', 'origin', "TEXT NOT NULL DEFAULT 'spotify'");
  ensureColumn(db, 'releases', 'is_featured', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'releases', 'is_published', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn(db, 'releases', 'description', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'releases', 'external_links_json', "TEXT NOT NULL DEFAULT '[]'");

  ensureColumn(db, 'tracks', 'origin', "TEXT NOT NULL DEFAULT 'spotify'");

  ensureColumn(db, 'videos', 'category', "TEXT NOT NULL DEFAULT 'Visual'");
  ensureColumn(db, 'videos', 'is_featured', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'videos', 'is_published', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn(db, 'videos', 'show_on_home', 'INTEGER NOT NULL DEFAULT 1');

  const cmsRow = db
    .prepare('SELECT id FROM cms_state WHERE id = 1')
    .get() as { id: number } | undefined;

  if (!cmsRow) {
    const now = new Date().toISOString();
    const defaults = createDefaultCmsState();
    const json = JSON.stringify(defaults);
    db.prepare(`
      INSERT INTO cms_state (id, draft_json, published_json, updated_at, published_at)
      VALUES (1, ?, ?, ?, ?)
    `).run(json, json, now, now);

    db.prepare(`
      INSERT INTO cms_versions (id, version_number, summary, author_label, source, snapshot_json, created_at)
      VALUES (?, 1, ?, ?, 'seed', ?, ?)
    `).run(
      `ver-seed-${crypto.randomBytes(3).toString('hex')}`,
      'Initial verified artist site architecture',
      'System Baseline',
      json,
      now,
    );
  }
}

export function getCmsState(db: DatabaseSync): {
  draft: SiteCmsState;
  published: SiteCmsState;
  updatedAt: string;
  publishedAt: string;
} {
  const row = db
    .prepare('SELECT * FROM cms_state WHERE id = 1')
    .get() as Record<string, unknown>;
  const defaults = createDefaultCmsState();
  const parsedDraft = row?.draft_json
    ? validateCmsState(JSON.parse(String(row.draft_json)))
    : null;
  const parsedPub = row?.published_json
    ? validateCmsState(JSON.parse(String(row.published_json)))
    : null;

  return {
    draft: parsedDraft ?? defaults,
    published: parsedPub ?? defaults,
    updatedAt: String(row?.updated_at || new Date().toISOString()),
    publishedAt: String(row?.published_at || new Date().toISOString()),
  };
}

export function saveCmsDraft(
  db: DatabaseSync,
  nextDraft: SiteCmsState,
): { draft: SiteCmsState; updatedAt: string } {
  const now = new Date().toISOString();
  const json = JSON.stringify(nextDraft);
  db.prepare(
    'UPDATE cms_state SET draft_json = ?, updated_at = ? WHERE id = 1',
  ).run(json, now);
  return { draft: nextDraft, updatedAt: now };
}

export function publishCmsDraft(
  db: DatabaseSync,
  params: {
    draft?: SiteCmsState;
    summary?: string;
    authorLabel?: string;
    source?: 'manual' | 'ai' | 'restore';
  },
): {
  draft: SiteCmsState;
  published: SiteCmsState;
  publishedAt: string;
  version: CmsVersionRecord;
} {
  const current = getCmsState(db);
  const stateToPublish = params.draft ?? current.draft;
  const now = new Date().toISOString();
  const json = JSON.stringify(stateToPublish);

  // Record previous published state if none matches, plus new published version
  const maxVerRow = db
    .prepare('SELECT MAX(version_number) as max_v FROM cms_versions')
    .get() as { max_v: number | null };
  const nextVersionNumber = Number(maxVerRow?.max_v || 0) + 1;
  const versionId = `ver-${crypto.randomBytes(4).toString('hex')}`;
  const summary =
    params.summary?.trim() ||
    `Published site update (v${nextVersionNumber})`;
  const authorLabel = params.authorLabel?.trim() || 'Administrator';
  const source = params.source || 'manual';

  db.prepare(`
    UPDATE cms_state
    SET draft_json = ?, published_json = ?, updated_at = ?, published_at = ?
    WHERE id = 1
  `).run(json, json, now, now);

  db.prepare(`
    INSERT INTO cms_versions (id, version_number, summary, author_label, source, snapshot_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(versionId, nextVersionNumber, summary, authorLabel, source, json, now);

  return {
    draft: stateToPublish,
    published: stateToPublish,
    publishedAt: now,
    version: {
      id: versionId,
      versionNumber: nextVersionNumber,
      summary,
      authorLabel,
      source,
      snapshotJson: json,
      createdAt: now,
    },
  };
}

export function listCmsVersions(
  db: DatabaseSync,
  limit = 30,
): CmsVersionRecord[] {
  const rows = db
    .prepare(
      'SELECT * FROM cms_versions ORDER BY version_number DESC, rowid DESC LIMIT ?',
    )
    .all(limit) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    versionNumber: Number(r.version_number),
    summary: String(r.summary),
    authorLabel: String(r.author_label),
    source: String(r.source) as CmsVersionRecord['source'],
    snapshotJson: String(r.snapshot_json),
    createdAt: String(r.created_at),
  }));
}

export function restoreCmsVersion(
  db: DatabaseSync,
  versionId: string,
  publishImmediately = false,
): { draft: SiteCmsState; published: SiteCmsState; restoredVersion: CmsVersionRecord } | null {
  const row = db
    .prepare('SELECT * FROM cms_versions WHERE id = ?')
    .get(versionId) as Record<string, unknown> | undefined;
  if (!row) return null;
  const parsed = validateCmsState(JSON.parse(String(row.snapshot_json)));
  if (!parsed) return null;

  if (publishImmediately) {
    const res = publishCmsDraft(db, {
      draft: parsed,
      summary: `Restored & published version #${Number(row.version_number)}`,
      authorLabel: 'Administrator',
      source: 'restore',
    });
    return {
      draft: res.draft,
      published: res.published,
      restoredVersion: res.version,
    };
  }

  saveCmsDraft(db, parsed);
  const current = getCmsState(db);
  return {
    draft: current.draft,
    published: current.published,
    restoredVersion: {
      id: String(row.id),
      versionNumber: Number(row.version_number),
      summary: String(row.summary),
      authorLabel: String(row.author_label),
      source: String(row.source) as CmsVersionRecord['source'],
      snapshotJson: String(row.snapshot_json),
      createdAt: String(row.created_at),
    },
  };
}

export function listMediaAssets(db: DatabaseSync): MediaAssetRecord[] {
  const rows = db
    .prepare('SELECT * FROM media_library ORDER BY created_at DESC, rowid DESC')
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    filename: String(r.filename),
    originalName: String(r.original_name),
    category: String(r.category) as MediaCategory,
    folder: String(r.folder || 'general'),
    mimeType: String(r.mime_type),
    extension: String(r.extension),
    sizeBytes: Number(r.size_bytes),
    width: typeof r.width === 'number' ? r.width : null,
    height: typeof r.height === 'number' ? r.height : null,
    durationSec: typeof r.duration_sec === 'number' ? r.duration_sec : null,
    sha256: String(r.sha256),
    url: String(r.url),
    altText: String(r.alt_text || ''),
    caption: String(r.caption || ''),
    description: String(r.description || ''),
    storageProvider: String(r.storage_provider || 'local-disk'),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

export function findDuplicateMediaByHash(
  db: DatabaseSync,
  sha256: string,
): MediaAssetRecord | null {
  const row = db
    .prepare('SELECT * FROM media_library WHERE sha256 = ? LIMIT 1')
    .get(sha256) as Record<string, unknown> | undefined;
  if (!row) return null;
  return listMediaAssets(db).find((m) => m.id === String(row.id)) ?? null;
}

export function insertMediaAsset(
  db: DatabaseSync,
  asset: MediaAssetRecord,
): MediaAssetRecord {
  db.prepare(`
    INSERT INTO media_library (
      id, filename, original_name, category, folder, mime_type, extension,
      size_bytes, width, height, duration_sec, sha256, url, alt_text, caption,
      description, storage_provider, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    asset.id,
    asset.filename,
    asset.originalName,
    asset.category,
    asset.folder,
    asset.mimeType,
    asset.extension,
    asset.sizeBytes,
    asset.width,
    asset.height,
    asset.durationSec,
    asset.sha256,
    asset.url,
    asset.altText,
    asset.caption,
    asset.description,
    asset.storageProvider,
    asset.createdAt,
    asset.updatedAt,
  );
  return asset;
}

export function getMediaStorageUsage(db: DatabaseSync): MediaStorageUsage {
  const rows = db
    .prepare(
      'SELECT category, COUNT(*) as cnt, COALESCE(SUM(size_bytes), 0) as total FROM media_library GROUP BY category',
    )
    .all() as Array<{ category: string; cnt: number; total: number }>;

  let totalFiles = 0;
  let totalBytes = 0;
  let imageBytes = 0;
  let audioBytes = 0;
  let videoBytes = 0;
  for (const r of rows) {
    totalFiles += Number(r.cnt);
    const bytes = Number(r.total);
    totalBytes += bytes;
    if (r.category === 'image') imageBytes += bytes;
    if (r.category === 'audio') audioBytes += bytes;
    if (r.category === 'video') videoBytes += bytes;
  }

  return {
    totalFiles,
    totalBytes,
    imageBytes,
    audioBytes,
    videoBytes,
    provider: 'local-disk',
    maxUploadBytes: MAX_UPLOAD_BYTES,
  };
}

export function listAiEditHistory(
  db: DatabaseSync,
  limit = 30,
): AiEditHistoryEntry[] {
  const rows = db
    .prepare(
      'SELECT * FROM ai_edit_history ORDER BY created_at DESC, rowid DESC LIMIT ?',
    )
    .all(limit) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    instruction: String(r.instruction),
    providerId: String(r.provider_id),
    providerName: String(r.provider_name),
    summary: String(r.summary),
    changedSectionsJson: String(r.changed_sections_json),
    beforeJson: String(r.before_json),
    afterJson: String(r.after_json),
    status: String(r.status) as AiEditHistoryEntry['status'],
    createdAt: String(r.created_at),
  }));
}

export function insertAiEditHistory(
  db: DatabaseSync,
  entry: AiEditHistoryEntry,
): void {
  db.prepare(`
    INSERT INTO ai_edit_history (
      id, instruction, provider_id, provider_name, summary,
      changed_sections_json, before_json, after_json, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    entry.id,
    entry.instruction,
    entry.providerId,
    entry.providerName,
    entry.summary,
    entry.changedSectionsJson,
    entry.beforeJson,
    entry.afterJson,
    entry.status,
    entry.createdAt,
  );
}
