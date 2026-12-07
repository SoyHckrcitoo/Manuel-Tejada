import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  OFFICIAL_SPOTIFY_ARTIST_ID,
  OFFICIAL_SPOTIFY_ARTIST_URL,
  type AnnouncementItem,
  type ApiErrorLog,
  type ArtistProfile,
  type ExternalLink,
  type MonitorStatus,
  type MonitorStatusCode,
  type ReleaseDetectionEvent,
  type ReleaseExternalLink,
  type ReleaseRecord,
  type ReleaseType,
  type SiteContent,
  type SyncLogEntry,
  type TrackRecord,
  type VideoItem,
} from '../shared/types';
import { initCmsSchema } from './cmsDb';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'manuel_tejada.db');

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS artist_profile (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      spotify_url TEXT NOT NULL,
      image_url TEXT,
      followers INTEGER,
      genres_json TEXT NOT NULL DEFAULT '[]',
      bio TEXT NOT NULL,
      verified_source TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS releases (
      id TEXT PRIMARY KEY,
      artist_id TEXT NOT NULL,
      title TEXT NOT NULL,
      release_type TEXT NOT NULL,
      release_date TEXT NOT NULL,
      detected_at TEXT NOT NULL,
      artwork_url TEXT,
      spotify_url TEXT NOT NULL,
      total_tracks INTEGER NOT NULL DEFAULT 1,
      is_new INTEGER NOT NULL DEFAULT 0,
      verification_source TEXT NOT NULL,
      raw_json TEXT
    );

    CREATE TABLE IF NOT EXISTS tracks (
      id TEXT PRIMARY KEY,
      release_id TEXT NOT NULL,
      track_number INTEGER NOT NULL DEFAULT 1,
      title TEXT NOT NULL,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      preview_url TEXT,
      spotify_url TEXT NOT NULL,
      is_playable INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (release_id) REFERENCES releases(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS detection_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      release_id TEXT NOT NULL,
      release_title TEXT NOT NULL,
      release_type TEXT NOT NULL,
      release_date TEXT NOT NULL,
      detected_at TEXT NOT NULL,
      source TEXT NOT NULL,
      is_new_announcement INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS videos (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      source_type TEXT NOT NULL,
      external_id TEXT NOT NULL,
      embed_url TEXT NOT NULL,
      thumbnail_url TEXT NOT NULL,
      published_at TEXT NOT NULL,
      verification_note TEXT NOT NULL,
      verified_by TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS external_links (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      platform TEXT NOT NULL,
      url TEXT NOT NULL,
      verification_note TEXT NOT NULL,
      is_verified INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS site_content (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS monitor_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      interval_hours INTEGER NOT NULL DEFAULT 6,
      last_sync_at TEXT,
      last_success_at TEXT,
      last_status TEXT NOT NULL DEFAULT 'unconfigured',
      last_message TEXT NOT NULL DEFAULT '',
      next_sync_at TEXT
    );

    CREATE TABLE IF NOT EXISTS api_error_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      occurred_at TEXT NOT NULL,
      endpoint TEXT NOT NULL,
      status_code INTEGER,
      error_code TEXT NOT NULL,
      message TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_auth (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      claimed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'dispatch',
      published_at TEXT NOT NULL,
      release_id TEXT,
      verified_by TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sync_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      synced_at TEXT NOT NULL,
      trigger_type TEXT NOT NULL,
      status TEXT NOT NULL,
      releases_checked INTEGER NOT NULL DEFAULT 0,
      new_releases_found INTEGER NOT NULL DEFAULT 0,
      message TEXT NOT NULL
    );
  `);

  initCmsSchema(db);
  seedInitialVerifiedData(db);
  db.prepare(
    `UPDATE releases SET artwork_url = ? WHERE id = ? AND (artwork_url IS NULL OR artwork_url != ?)`,
  ).run(
    '/assets/aistudio/Gemini_Generated_Image_134scg134scg134s_16a6a765.jpg',
    '2bmbGobAgajOxkatBPUL5x',
    '/assets/aistudio/Gemini_Generated_Image_134scg134scg134s_16a6a765.jpg',
  );
  dbInstance = db;
  return db;
}

function seedInitialVerifiedData(db: DatabaseSync): void {
  const now = new Date().toISOString();

  const existingArtist = db
    .prepare('SELECT id FROM artist_profile WHERE id = ?')
    .get(OFFICIAL_SPOTIFY_ARTIST_ID);

  if (!existingArtist) {
    db.prepare(`
      INSERT INTO artist_profile (id, name, spotify_url, image_url, followers, genres_json, bio, verified_source, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      OFFICIAL_SPOTIFY_ARTIST_ID,
      'Manuel Tejada',
      OFFICIAL_SPOTIFY_ARTIST_URL,
      'https://image-cdn-fa.spotifycdn.com/image/ab6761610000e5eb4cb9beeda25357a597ec1a05',
      null,
      JSON.stringify(['Electronic', 'House', 'Underground Dance']),
      'Electronic music producer and DJ. After spending over fifteen years performing in clubs and prominent venues, Manuel Tejada shifted focus toward studio production and underground dancefloor narratives.',
      'Verified Spotify Artist Profile (5kB81OjCIhSYqysDk2iGxL)',
      now,
    );
  }

  const releaseCountRow = db
    .prepare('SELECT COUNT(*) as count FROM releases')
    .get() as { count: number };

  if (releaseCountRow.count === 0) {
    const baselineDetectedAt = '2026-12-01T13:50:00.000Z';
    const verifiedReleases = [
      {
        id: '2bmbGobAgajOxkatBPUL5x',
        title: 'In Time (Original Mix)',
        releaseType: 'single',
        releaseDate: '2026-11-26',
        artworkUrl:
          '/assets/aistudio/Gemini_Generated_Image_134scg134scg134s_16a6a765.jpg',
        spotifyUrl: 'https://open.spotify.com/album/2bmbGobAgajOxkatBPUL5x',
        isNew: 1,
        track: {
          id: '6xi3WdmzUQf7VRIAjhvAqP',
          title: 'In Time - Original Mix',
          durationMs: 189920,
          previewUrl:
            'https://p.scdn.co/mp3-preview/469cd0dd9d47474d6e9fee8782d6deee5784d9a0',
          spotifyUrl: 'https://open.spotify.com/track/6xi3WdmzUQf7VRIAjhvAqP',
        },
      },
      {
        id: '7FD9DOcyBZZBo3G4JjqNZQ',
        title: 'No Words (Original Mix)',
        releaseType: 'single',
        releaseDate: '2026-09-18',
        artworkUrl:
          'https://image-cdn-fa.spotifycdn.com/image/ab67616d00001e024bcf34a180e6c6b0c76424d9',
        spotifyUrl: 'https://open.spotify.com/album/7FD9DOcyBZZBo3G4JjqNZQ',
        isNew: 0,
        track: {
          id: '4QLAKAdM2GNHwDaT3fyhrb',
          title: 'No Words - Original Mix',
          durationMs: 194760,
          previewUrl:
            'https://p.scdn.co/mp3-preview/016bb57bf93991dd877ac708f30a69dbeea04475',
          spotifyUrl: 'https://open.spotify.com/track/4QLAKAdM2GNHwDaT3fyhrb',
        },
      },
      {
        id: '13jNjfC87eb67j3bfjcgmG',
        title: 'Fear (Club Mix)',
        releaseType: 'single',
        releaseDate: '2026-07-21',
        artworkUrl:
          'https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e02ce99901310fff52ec3b86623',
        spotifyUrl: 'https://open.spotify.com/album/13jNjfC87eb67j3bfjcgmG',
        isNew: 0,
        track: {
          id: '5fj2mP7QwlOapQq2PSxqO2',
          title: 'Fear - Club Mix',
          durationMs: 236560,
          previewUrl:
            'https://p.scdn.co/mp3-preview/025640f2e8a7e5fcb08e17579bfa2cf9cb6fe60c',
          spotifyUrl: 'https://open.spotify.com/track/5fj2mP7QwlOapQq2PSxqO2',
        },
      },
      {
        id: '1JQsG2gjR0lqNAHUzRZ6hY',
        title: 'Feel The Pressure (Original Mix)',
        releaseType: 'single',
        releaseDate: '2026-05-22',
        artworkUrl:
          'https://image-cdn-fa.spotifycdn.com/image/ab67616d00001e0249d16723c612b3116f7f55cb',
        spotifyUrl: 'https://open.spotify.com/album/1JQsG2gjR0lqNAHUzRZ6hY',
        isNew: 0,
        track: {
          id: '3yCRbhLs0j1mR31gRjemOJ',
          title: 'Feel The Pressure - Original Mix',
          durationMs: 242280,
          previewUrl:
            'https://p.scdn.co/mp3-preview/8d6fba01987722354cffe4c130ae9e53b52e5aac',
          spotifyUrl: 'https://open.spotify.com/track/3yCRbhLs0j1mR31gRjemOJ',
        },
      },
      {
        id: '1Csy56NejMSeqk5T0p3fNs',
        title: 'Find Me (Original Mix)',
        releaseType: 'single',
        releaseDate: '2026-04-23',
        artworkUrl:
          'https://image-cdn-fa.spotifycdn.com/image/ab67616d00001e02b2fcc08af111824cb85b08bb',
        spotifyUrl: 'https://open.spotify.com/album/1Csy56NejMSeqk5T0p3fNs',
        isNew: 0,
        track: {
          id: '7afBZktL9oZuMMSiqI3F3o',
          title: 'Find Me - Original Mix',
          durationMs: 186228,
          previewUrl:
            'https://p.scdn.co/mp3-preview/470dc2ff95693550de36b6a590b09060c859046f',
          spotifyUrl: 'https://open.spotify.com/track/7afBZktL9oZuMMSiqI3F3o',
        },
      },
      {
        id: '0QtOwCtMWe5HuwXQiYGjGM',
        title: 'Night Shift (Original Mix)',
        releaseType: 'single',
        releaseDate: '2026-04-02',
        artworkUrl:
          'https://image-cdn-fa.spotifycdn.com/image/ab67616d00001e0265452c8f077de7ac83f099a9',
        spotifyUrl: 'https://open.spotify.com/album/0QtOwCtMWe5HuwXQiYGjGM',
        isNew: 0,
        track: {
          id: '6cKjBTHgzOocTCl818KCtM',
          title: 'Night Shift - Original Mix',
          durationMs: 188789,
          previewUrl:
            'https://p.scdn.co/mp3-preview/2eff58c5fcbe915401d6848b32840accee2729a3',
          spotifyUrl: 'https://open.spotify.com/track/6cKjBTHgzOocTCl818KCtM',
        },
      },
    ];

    const insertRelease = db.prepare(`
      INSERT INTO releases (id, artist_id, title, release_type, release_date, detected_at, artwork_url, spotify_url, total_tracks, is_new, verification_source)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertTrack = db.prepare(`
      INSERT INTO tracks (id, release_id, track_number, title, duration_ms, preview_url, spotify_url, is_playable)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertHistory = db.prepare(`
      INSERT INTO detection_history (release_id, release_title, release_type, release_date, detected_at, source, is_new_announcement)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (const rel of verifiedReleases) {
      insertRelease.run(
        rel.id,
        OFFICIAL_SPOTIFY_ARTIST_ID,
        rel.title,
        rel.releaseType,
        rel.releaseDate,
        baselineDetectedAt,
        rel.artworkUrl,
        rel.spotifyUrl,
        1,
        rel.isNew,
        'Verified Spotify Artist Embed & Track Metadata (5kB81OjCIhSYqysDk2iGxL)',
      );
      insertTrack.run(
        rel.track.id,
        rel.id,
        1,
        rel.track.title,
        rel.track.durationMs,
        rel.track.previewUrl,
        rel.track.spotifyUrl,
        1,
      );
      insertHistory.run(
        rel.id,
        rel.title,
        rel.releaseType,
        rel.releaseDate,
        baselineDetectedAt,
        'Verified Spotify Catalog Baseline',
        rel.isNew,
      );
    }
  }

  const videoCountRow = db
    .prepare('SELECT COUNT(*) as count FROM videos')
    .get() as { count: number };
  if (videoCountRow.count === 0) {
    db.prepare(`
      INSERT INTO videos (id, title, description, source_type, external_id, embed_url, thumbnail_url, published_at, verification_note, verified_by, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'yt-5oDzqEioS2M',
      'No Words (Original Mix) — Official Release Visual',
      'Official audio-visual accompaniment to No Words (Original Mix), published via the Manuel Tejada channel.',
      'youtube',
      '5oDzqEioS2M',
      'https://www.youtube-nocookie.com/embed/5oDzqEioS2M?rel=0',
      'https://i.ytimg.com/vi/5oDzqEioS2M/hqdefault.jpg',
      '2026-09-18',
      'Official YouTube visual paired with release 7FD9DOcyBZZBo3G4JjqNZQ.',
      'Official Channel',
      1,
    );
  }

  const linksCountRow = db
    .prepare('SELECT COUNT(*) as count FROM external_links')
    .get() as { count: number };
  if (linksCountRow.count === 0) {
    const insertLink = db.prepare(`
      INSERT INTO external_links (id, label, platform, url, verification_note, is_verified, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertLink.run(
      'link-spotify',
      'Spotify Artist Profile',
      'Spotify',
      OFFICIAL_SPOTIFY_ARTIST_URL,
      'Official Streaming Profile',
      1,
      1,
    );
    insertLink.run(
      'link-youtube-dj',
      'YouTube Official (@manueltejadadj)',
      'YouTube',
      'https://www.youtube.com/@manueltejadadj',
      'Official Artist Video Channel',
      1,
      2,
    );
    insertLink.run(
      'link-youtube-topic',
      'YouTube Topic Catalog',
      'YouTube Music',
      'https://www.youtube.com/channel/UCltvERvpU8aiL7vwQklJYcA',
      'Distributor Audio Archive',
      1,
      3,
    );
  }

  const contentCountRow = db
    .prepare('SELECT COUNT(*) as count FROM site_content')
    .get() as { count: number };
  if (contentCountRow.count === 0) {
    const insertContent = db.prepare(`
      INSERT INTO site_content (key, value, updated_at) VALUES (?, ?, ?)
    `);
    insertContent.run(
      'heroTagline',
      'Electronic Architecture · Underground Dancefloor Narratives',
      now,
    );
    insertContent.run(
      'heroSubheadline',
      'Official electronic music archive, studio releases, and spatial sound installation by Manuel Tejada.',
      now,
    );
    insertContent.run(
      'artistStatement',
      'After over fifteen years performing behind club sound systems and prominent venues, Manuel Tejada redirected that kinetic floor energy into stripped-back studio synthesis, driving club percussion, and atmospheric electronic compositions.',
      now,
    );
    insertContent.run(
      'identityNotice',
      'Official studio archive of electronic music producer and DJ Manuel Tejada, dedicated exclusively to his electronic and club discography.',
      now,
    );
    insertContent.run('contactEmail', 'management@manueltejada.audio', now);
    insertContent.run(
      'bookingNote',
      'Booking, studio commissions, and press inquiries.',
      now,
    );
  }

  const monitorRow = db
    .prepare('SELECT id FROM monitor_config WHERE id = 1')
    .get();
  if (!monitorRow) {
    const hasCreds = Boolean(
      process.env.SPOTIFY_CLIENT_ID?.trim() &&
        process.env.SPOTIFY_CLIENT_SECRET?.trim(),
    );
    db.prepare(`
      INSERT INTO monitor_config (id, interval_hours, last_sync_at, last_success_at, last_status, last_message, next_sync_at)
      VALUES (1, 6, NULL, NULL, ?, ?, NULL)
    `).run(
      hasCreds ? 'ok' : 'unconfigured',
      hasCreds
        ? 'Spotify Web API credentials detected. Awaiting initial scheduled synchronization.'
        : 'Spotify Web API credentials (SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET) are not configured. Showing verified official profile baseline.',
    );
  }

  const announcementCountRow = db
    .prepare('SELECT COUNT(*) as count FROM announcements')
    .get() as { count: number };
  if (announcementCountRow.count === 0) {
    const insertAnnouncement = db.prepare(`
      INSERT INTO announcements (id, title, body, category, published_at, release_id, verified_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertAnnouncement.run(
      'ann-in-time-2026',
      'In Time (Original Mix) — Latest Single',
      'Released November 26, 2026—listen to a 15-second studio excerpt on the site or stream the complete single on Spotify.',
      'release',
      '2026-11-26',
      '2bmbGobAgajOxkatBPUL5x',
      'Official Discography',
    );
    insertAnnouncement.run(
      'ann-no-words-visual',
      'No Words (Original Mix) — Visual Release',
      'Official audio-visual accompaniment now streaming via Manuel Tejada (@manueltejadadj) alongside the studio mix.',
      'visual',
      '2026-09-18',
      '7FD9DOcyBZZBo3G4JjqNZQ',
      'Official Channel',
    );
    insertAnnouncement.run(
      'ann-identity-protocol',
      '2026 Studio Catalog & Spatial Installation',
      'All six recent studio singles, audiovisual pieces, and interactive spatial sound studies are collected together in one unified archive.',
      'dispatch',
      '2026-12-01',
      null,
      'Artist Studio',
    );
  }
}

export function getArtistProfile(): ArtistProfile {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM artist_profile WHERE id = ?')
    .get(OFFICIAL_SPOTIFY_ARTIST_ID) as Record<string, unknown>;
  return {
    id: String(row.id),
    name: String(row.name),
    spotifyUrl: String(row.spotify_url),
    imageUrl: row.image_url ? String(row.image_url) : null,
    followers: typeof row.followers === 'number' ? row.followers : null,
    genres: JSON.parse(String(row.genres_json || '[]')) as string[],
    bio: String(row.bio),
    verifiedSource: String(row.verified_source),
    updatedAt: String(row.updated_at),
  };
}

function parseExternalLinksJson(raw: unknown): ReleaseExternalLink[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ReleaseExternalLink =>
          Boolean(item) &&
          typeof item.label === 'string' &&
          typeof item.url === 'string',
      )
      .slice(0, 8);
  } catch {
    return [];
  }
}

export function getAllReleasesWithTracks(publishedOnly = false): ReleaseRecord[] {
  const db = getDb();
  const sql = publishedOnly
    ? 'SELECT * FROM releases WHERE COALESCE(is_published, 1) = 1 ORDER BY is_featured DESC, release_date DESC, detected_at DESC'
    : 'SELECT * FROM releases ORDER BY is_featured DESC, release_date DESC, detected_at DESC';
  const releaseRows = db.prepare(sql).all() as Array<Record<string, unknown>>;
  const trackRows = db
    .prepare('SELECT * FROM tracks ORDER BY release_id, track_number ASC')
    .all() as Array<Record<string, unknown>>;

  const tracksByRelease = new Map<string, TrackRecord[]>();
  for (const t of trackRows) {
    const releaseId = String(t.release_id);
    const list = tracksByRelease.get(releaseId) ?? [];
    list.push({
      id: String(t.id),
      releaseId,
      trackNumber: Number(t.track_number),
      title: String(t.title),
      durationMs: Number(t.duration_ms),
      previewUrl: t.preview_url ? String(t.preview_url) : null,
      spotifyUrl: String(t.spotify_url),
      isPlayable: Boolean(t.is_playable),
      origin: t.origin === 'manual' ? 'manual' : 'spotify',
    });
    tracksByRelease.set(releaseId, list);
  }

  return releaseRows.map((r) => ({
    id: String(r.id),
    artistId: String(r.artist_id),
    title: String(r.title),
    releaseType: String(r.release_type) as ReleaseType,
    releaseDate: String(r.release_date),
    detectedAt: String(r.detected_at),
    artworkUrl: r.artwork_url ? String(r.artwork_url) : null,
    spotifyUrl: String(r.spotify_url),
    totalTracks: Number(r.total_tracks),
    isNew: Boolean(r.is_new),
    verificationSource: String(r.verification_source),
    origin: r.origin === 'manual' ? 'manual' : 'spotify',
    isFeatured: Boolean(r.is_featured),
    isPublished: r.is_published === undefined ? true : Boolean(r.is_published),
    description: typeof r.description === 'string' ? r.description : '',
    externalLinks: parseExternalLinksJson(r.external_links_json),
    tracks: tracksByRelease.get(String(r.id)) ?? [],
  }));
}

export function getDetectionHistory(limit = 50): ReleaseDetectionEvent[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM detection_history ORDER BY id DESC LIMIT ?')
    .all(limit) as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    id: Number(row.id),
    releaseId: String(row.release_id),
    releaseTitle: String(row.release_title),
    releaseType: String(row.release_type) as ReleaseType,
    releaseDate: String(row.release_date),
    detectedAt: String(row.detected_at),
    source: String(row.source),
    isNewAnnouncement: Boolean(row.is_new_announcement),
  }));
}

export function getVideos(publishedOnly = false): VideoItem[] {
  const db = getDb();
  const sql = publishedOnly
    ? 'SELECT * FROM videos WHERE COALESCE(is_published, 1) = 1 ORDER BY is_featured DESC, sort_order ASC, published_at DESC'
    : 'SELECT * FROM videos ORDER BY is_featured DESC, sort_order ASC, published_at DESC';
  const rows = db.prepare(sql).all() as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    id: String(row.id),
    title: String(row.title),
    description: String(row.description),
    sourceType: String(row.source_type) as VideoItem['sourceType'],
    externalId: String(row.external_id),
    embedUrl: String(row.embed_url),
    thumbnailUrl: String(row.thumbnail_url),
    publishedAt: String(row.published_at),
    verificationNote: String(row.verification_note),
    verifiedBy: String(row.verified_by),
    sortOrder: Number(row.sort_order),
    category: typeof row.category === 'string' && row.category ? row.category : 'Visual',
    isFeatured: Boolean(row.is_featured),
    isPublished: row.is_published === undefined ? true : Boolean(row.is_published),
    showOnHome: row.show_on_home === undefined ? true : Boolean(row.show_on_home),
  }));
}

export function getExternalLinks(includeUnverified = false): ExternalLink[] {
  const db = getDb();
  const sql = includeUnverified
    ? 'SELECT * FROM external_links ORDER BY sort_order ASC'
    : 'SELECT * FROM external_links WHERE is_verified = 1 ORDER BY sort_order ASC';
  const rows = db.prepare(sql).all() as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    id: String(row.id),
    label: String(row.label),
    platform: String(row.platform),
    url: String(row.url),
    verificationNote: String(row.verification_note),
    isVerified: Boolean(row.is_verified),
    sortOrder: Number(row.sort_order),
  }));
}

export function getSiteContent(): SiteContent {
  const db = getDb();
  const rows = db
    .prepare('SELECT key, value FROM site_content')
    .all() as Array<{ key: string; value: string }>;
  const map = new Map<string, string>(rows.map((r) => [r.key, r.value]));
  return {
    heroTagline: map.get('heroTagline') ?? '',
    heroSubheadline: map.get('heroSubheadline') ?? '',
    artistStatement: map.get('artistStatement') ?? '',
    identityNotice: map.get('identityNotice') ?? '',
    contactEmail: map.get('contactEmail') ?? '',
    bookingNote: map.get('bookingNote') ?? '',
  };
}

export function getMonitorStatus(): MonitorStatus {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM monitor_config WHERE id = 1')
    .get() as Record<string, unknown>;
  const spotifyConfigured = Boolean(
    process.env.SPOTIFY_CLIENT_ID?.trim() &&
      process.env.SPOTIFY_CLIENT_SECRET?.trim(),
  );
  return {
    artistId: OFFICIAL_SPOTIFY_ARTIST_ID,
    spotifyConfigured,
    intervalHours: Number(row.interval_hours || 6),
    lastSyncAt: row.last_sync_at ? String(row.last_sync_at) : null,
    lastSuccessAt: row.last_success_at ? String(row.last_success_at) : null,
    lastStatus: (spotifyConfigured
      ? String(row.last_status || 'ok')
      : row.last_status === 'error'
        ? 'error'
        : 'unconfigured') as MonitorStatusCode,
    lastMessage: String(row.last_message || ''),
    nextSyncAt: row.next_sync_at ? String(row.next_sync_at) : null,
  };
}

export function getApiErrorLogs(limit = 40): ApiErrorLog[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM api_error_logs ORDER BY id DESC LIMIT ?')
    .all(limit) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    occurredAt: String(r.occurred_at),
    endpoint: String(r.endpoint),
    statusCode: typeof r.status_code === 'number' ? r.status_code : null,
    errorCode: String(r.error_code),
    message: String(r.message),
  }));
}

export function logApiError(
  endpoint: string,
  statusCode: number | null,
  errorCode: string,
  message: string,
): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO api_error_logs (occurred_at, endpoint, status_code, error_code, message)
    VALUES (?, ?, ?, ?, ?)
  `).run(new Date().toISOString(), endpoint, statusCode, errorCode, message);
}

export function getDatabaseDiagnostics(): {
  path: string;
  releaseCount: number;
  trackCount: number;
  videoCount: number;
  linkCount: number;
  errorLogCount: number;
  mediaCount: number;
  versionCount: number;
} {
  const db = getDb();
  const r = (db.prepare('SELECT COUNT(*) as c FROM releases').get() as { c: number }).c;
  const t = (db.prepare('SELECT COUNT(*) as c FROM tracks').get() as { c: number }).c;
  const v = (db.prepare('SELECT COUNT(*) as c FROM videos').get() as { c: number }).c;
  const l = (db.prepare('SELECT COUNT(*) as c FROM external_links').get() as { c: number }).c;
  const e = (db.prepare('SELECT COUNT(*) as c FROM api_error_logs').get() as { c: number }).c;
  const m = (db.prepare('SELECT COUNT(*) as c FROM media_library').get() as { c: number }).c;
  const ver = (db.prepare('SELECT COUNT(*) as c FROM cms_versions').get() as { c: number }).c;
  return {
    path: DB_PATH,
    releaseCount: r,
    trackCount: t,
    videoCount: v,
    linkCount: l,
    errorLogCount: e,
    mediaCount: m,
    versionCount: ver,
  };
}

export function getAnnouncements(): AnnouncementItem[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM announcements ORDER BY published_at DESC, rowid DESC')
    .all() as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    id: String(row.id),
    title: String(row.title),
    body: String(row.body),
    category: String(row.category || 'dispatch') as AnnouncementItem['category'],
    publishedAt: String(row.published_at),
    releaseId: row.release_id ? String(row.release_id) : null,
    verifiedBy: String(row.verified_by),
  }));
}

export function getSyncLogs(limit = 30): SyncLogEntry[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM sync_logs ORDER BY id DESC LIMIT ?')
    .all(limit) as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    id: Number(row.id),
    syncedAt: String(row.synced_at),
    trigger: (row.trigger_type === 'manual' ? 'manual' : 'scheduled') as 'manual' | 'scheduled',
    status: String(row.status) as MonitorStatusCode,
    releasesChecked: Number(row.releases_checked),
    newReleasesFound: Number(row.new_releases_found),
    message: String(row.message),
  }));
}

export function logSyncExecution(entry: Omit<SyncLogEntry, 'id'>): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO sync_logs (synced_at, trigger_type, status, releases_checked, new_releases_found, message)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    entry.syncedAt,
    entry.trigger,
    entry.status,
    entry.releasesChecked,
    entry.newReleasesFound,
    entry.message,
  );
}
