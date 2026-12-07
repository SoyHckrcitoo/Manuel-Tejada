import {
  detectNewReleases,
  normalizeReleaseType,
  verifyArtistIdentity,
} from '../shared/releaseLogic';
import {
  OFFICIAL_SPOTIFY_ARTIST_ID,
  type ReleaseRecord,
  type TrackRecord,
} from '../shared/types';
import {
  getAllReleasesWithTracks,
  getDb,
  logApiError,
  logSyncExecution,
} from './db';

interface SpotifyTokenCache {
  accessToken: string;
  expiresAtMs: number;
}

let tokenCache: SpotifyTokenCache | null = null;
let schedulerTimer: NodeJS.Timeout | null = null;
let syncInFlight = false;
let onCatalogMutated: (() => void) | null = null;

export function setCatalogCacheInvalidator(fn: () => void): void {
  onCatalogMutated = fn;
}

export interface SyncExecutionResult {
  ok: boolean;
  status: 'unconfigured' | 'ok' | 'error' | 'rate_limited';
  message: string;
  newReleaseCount: number;
  syncedAt: string;
}

export function hasSpotifyCredentials(): boolean {
  return Boolean(
    process.env.SPOTIFY_CLIENT_ID?.trim() &&
      process.env.SPOTIFY_CLIENT_SECRET?.trim(),
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  maxAttempts = 3,
): Promise<Response> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const res = await fetch(url, init);
      if (res.status >= 500 && attempt < maxAttempts - 1) {
        await sleep(500 * Math.pow(2, attempt));
        continue;
      }
      return res;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts - 1) {
        await sleep(500 * Math.pow(2, attempt));
        continue;
      }
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error('Network request failed after retries');
}

async function getSpotifyAccessToken(forceRefresh = false): Promise<string> {
  const clientId = process.env.SPOTIFY_CLIENT_ID?.trim();
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error('SPOTIFY_CREDENTIALS_MISSING');
  }

  if (
    !forceRefresh &&
    tokenCache &&
    Date.now() < tokenCache.expiresAtMs - 60_000
  ) {
    return tokenCache.accessToken;
  }

  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString(
    'base64',
  );
  const res = await fetchWithRetry(
    'https://accounts.spotify.com/api/token',
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
      signal: AbortSignal.timeout(10_000),
    },
    3,
  );

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    logApiError(
      'accounts.spotify.com/api/token',
      res.status,
      'SPOTIFY_AUTH_FAILED',
      `Token exchange failed (${res.status}): ${bodyText.slice(0, 200)}`,
    );
    throw new Error(`Spotify token request failed with HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    access_token: string;
    expires_in: number;
  };
  tokenCache = {
    accessToken: data.access_token,
    expiresAtMs: Date.now() + Number(data.expires_in || 3600) * 1000,
  };
  return tokenCache.accessToken;
}

async function spotifyGet<T>(url: string, retried = false): Promise<T> {
  const token = await getSpotifyAccessToken(retried);
  const res = await fetchWithRetry(
    url,
    {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(12_000),
    },
    3,
  );

  if (res.status === 401 && !retried) {
    tokenCache = null;
    return spotifyGet<T>(url, true);
  }

  if (res.status === 429) {
    const retryAfter = res.headers.get('Retry-After') || '60';
    logApiError(
      url,
      429,
      'SPOTIFY_RATE_LIMITED',
      `Rate limited by Spotify API. Retry-After: ${retryAfter}s`,
    );
    throw new Error(`RATE_LIMITED:${retryAfter}`);
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    logApiError(
      url,
      res.status,
      'SPOTIFY_API_ERROR',
      `HTTP ${res.status}: ${errText.slice(0, 200)}`,
    );
    throw new Error(`Spotify API error HTTP ${res.status}`);
  }

  return (await res.json()) as T;
}

interface SpotifyArtistResponse {
  id: string;
  name: string;
  external_urls?: { spotify?: string };
  followers?: { total?: number };
  genres?: string[];
  images?: Array<{ url: string; width: number; height: number }>;
}

interface SpotifyAlbumSummary {
  id: string;
  name: string;
  album_type: string;
  album_group?: string;
  release_date: string;
  total_tracks: number;
  external_urls?: { spotify?: string };
  images?: Array<{ url: string }>;
  artists?: Array<{ id: string; name: string }>;
}

interface SpotifyAlbumDetail extends SpotifyAlbumSummary {
  tracks?: {
    items: Array<{
      id: string;
      name: string;
      track_number: number;
      duration_ms: number;
      preview_url: string | null;
      external_urls?: { spotify?: string };
      is_playable?: boolean;
    }>;
  };
}

export async function runSpotifySync(
  trigger: 'scheduled' | 'manual',
): Promise<SyncExecutionResult> {
  const db = getDb();
  const nowIso = new Date().toISOString();

  if (syncInFlight) {
    return {
      ok: false,
      status: 'error',
      message: 'A synchronization job is already running.',
      newReleaseCount: 0,
      syncedAt: nowIso,
    };
  }

  const configRow = db
    .prepare('SELECT interval_hours FROM monitor_config WHERE id = 1')
    .get() as { interval_hours: number };
  const intervalHours = Number(configRow?.interval_hours || 6);
  const nextSyncAt = new Date(
    Date.now() + intervalHours * 3600 * 1000,
  ).toISOString();

  if (!hasSpotifyCredentials()) {
    const msg =
      'Spotify Web API credentials (SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET) are not configured. Configure Secrets to enable live API synchronization.';
    if (trigger === 'manual') {
      logApiError(
        'spotifyMonitor/runSpotifySync',
        null,
        'SPOTIFY_CREDENTIALS_MISSING',
        msg,
      );
    }
    db.prepare(`
      UPDATE monitor_config
      SET last_sync_at = ?, last_status = 'unconfigured', last_message = ?, next_sync_at = ?
      WHERE id = 1
    `).run(nowIso, msg, nextSyncAt);

    logSyncExecution({
      syncedAt: nowIso,
      trigger,
      status: 'unconfigured',
      releasesChecked: 0,
      newReleasesFound: 0,
      message: msg,
    });

    return {
      ok: false,
      status: 'unconfigured',
      message: msg,
      newReleaseCount: 0,
      syncedAt: nowIso,
    };
  }

  syncInFlight = true;
  try {
    const artistUrl = `https://api.spotify.com/v1/artists/${OFFICIAL_SPOTIFY_ARTIST_ID}`;
    const artist = await spotifyGet<SpotifyArtistResponse>(artistUrl);

    if (!verifyArtistIdentity(artist.id)) {
      const msg = `Artist ID verification mismatch: expected ${OFFICIAL_SPOTIFY_ARTIST_ID}, got ${artist.id}`;
      logApiError(artistUrl, 200, 'IDENTITY_MISMATCH', msg);
      throw new Error(msg);
    }

    db.prepare(`
      UPDATE artist_profile
      SET name = ?, spotify_url = ?, image_url = ?, followers = ?, genres_json = ?, updated_at = ?
      WHERE id = ?
    `).run(
      artist.name,
      artist.external_urls?.spotify ||
        `https://open.spotify.com/artist/${OFFICIAL_SPOTIFY_ARTIST_ID}`,
      artist.images?.[0]?.url || null,
      artist.followers?.total ?? null,
      JSON.stringify(artist.genres || ['Electronic']),
      nowIso,
      OFFICIAL_SPOTIFY_ARTIST_ID,
    );

    const summaries: SpotifyAlbumSummary[] = [];
    const seenSummaryIds = new Set<string>();
    let nextUrl: string | null =
      `https://api.spotify.com/v1/artists/${OFFICIAL_SPOTIFY_ARTIST_ID}/albums?include_groups=album,single,appears_on&limit=50`;

    while (nextUrl) {
      const page: { items: SpotifyAlbumSummary[]; next: string | null } =
        await spotifyGet(nextUrl);
      for (const item of page.items || []) {
        if (seenSummaryIds.has(item.id)) continue;
        const belongsToArtist = (item.artists || []).some((a) =>
          verifyArtistIdentity(a.id),
        );
        if (belongsToArtist) {
          seenSummaryIds.add(item.id);
          summaries.push(item);
        }
      }
      nextUrl = page.next;
    }

    const existingReleases = getAllReleasesWithTracks();
    const existingIds = new Set(existingReleases.map((r) => r.id));
    const incomingReleases: ReleaseRecord[] = [];

    for (const summary of summaries) {
      const existing = existingReleases.find((r) => r.id === summary.id);
      let tracks: TrackRecord[] = existing?.tracks || [];

      if (!existingIds.has(summary.id) || tracks.length === 0) {
        const detail = await spotifyGet<SpotifyAlbumDetail>(
          `https://api.spotify.com/v1/albums/${encodeURIComponent(summary.id)}`,
        );
        tracks = (detail.tracks?.items || []).map((t) => ({
          id: t.id,
          releaseId: summary.id,
          trackNumber: t.track_number,
          title: t.name,
          durationMs: t.duration_ms,
          previewUrl: t.preview_url || null,
          spotifyUrl:
            t.external_urls?.spotify ||
            `https://open.spotify.com/track/${t.id}`,
          isPlayable: t.is_playable !== false,
        }));
      }

      incomingReleases.push({
        id: summary.id,
        artistId: OFFICIAL_SPOTIFY_ARTIST_ID,
        title: summary.name,
        releaseType: normalizeReleaseType(
          summary.album_type,
          summary.total_tracks,
          summary.album_group,
        ),
        releaseDate: summary.release_date,
        detectedAt: nowIso,
        artworkUrl: summary.images?.[0]?.url || null,
        spotifyUrl:
          summary.external_urls?.spotify ||
          `https://open.spotify.com/album/${summary.id}`,
        totalTracks: summary.total_tracks || tracks.length || 1,
        isNew: false,
        verificationSource: `Spotify Web API (${OFFICIAL_SPOTIFY_ARTIST_ID})`,
        tracks,
      });
    }

    const diff = detectNewReleases(
      existingReleases,
      incomingReleases,
      nowIso,
      `Spotify Web API (${trigger})`,
    );

    const upsertRelease = db.prepare(`
      INSERT INTO releases (id, artist_id, title, release_type, release_date, detected_at, artwork_url, spotify_url, total_tracks, is_new, verification_source)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        release_type = excluded.release_type,
        release_date = excluded.release_date,
        artwork_url = CASE
          WHEN releases.artwork_url LIKE '/assets/%' THEN releases.artwork_url
          ELSE COALESCE(excluded.artwork_url, releases.artwork_url)
        END,
        spotify_url = excluded.spotify_url,
        total_tracks = excluded.total_tracks,
        verification_source = excluded.verification_source
    `);

    const upsertTrack = db.prepare(`
      INSERT INTO tracks (id, release_id, track_number, title, duration_ms, preview_url, spotify_url, is_playable)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        track_number = excluded.track_number,
        title = excluded.title,
        duration_ms = excluded.duration_ms,
        preview_url = COALESCE(excluded.preview_url, tracks.preview_url),
        spotify_url = excluded.spotify_url,
        is_playable = excluded.is_playable
    `);

    const insertHistory = db.prepare(`
      INSERT INTO detection_history (release_id, release_title, release_type, release_date, detected_at, source, is_new_announcement)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (const rel of diff.mergedReleases) {
      upsertRelease.run(
        rel.id,
        rel.artistId,
        rel.title,
        rel.releaseType,
        rel.releaseDate,
        rel.detectedAt,
        rel.artworkUrl,
        rel.spotifyUrl,
        rel.totalTracks,
        rel.isNew ? 1 : 0,
        rel.verificationSource,
      );
      for (const trk of rel.tracks) {
        upsertTrack.run(
          trk.id,
          rel.id,
          trk.trackNumber,
          trk.title,
          trk.durationMs,
          trk.previewUrl,
          trk.spotifyUrl,
          trk.isPlayable ? 1 : 0,
        );
      }
    }

    for (const notif of diff.notifications) {
      insertHistory.run(
        notif.releaseId,
        notif.releaseTitle,
        notif.releaseType,
        notif.releaseDate,
        notif.detectedAt,
        notif.source,
        notif.isNewAnnouncement ? 1 : 0,
      );
    }

    const successMsg =
      diff.newReleases.length > 0
        ? `Detected ${diff.newReleases.length} new verified release(s) for Manuel Tejada.`
        : `Synchronized ${incomingReleases.length} verified releases. No new releases since last check.`;

    db.prepare(`
      UPDATE monitor_config
      SET last_sync_at = ?, last_success_at = ?, last_status = 'ok', last_message = ?, next_sync_at = ?
      WHERE id = 1
    `).run(nowIso, nowIso, successMsg, nextSyncAt);

    logSyncExecution({
      syncedAt: nowIso,
      trigger,
      status: 'ok',
      releasesChecked: incomingReleases.length,
      newReleasesFound: diff.newReleases.length,
      message: successMsg,
    });

    onCatalogMutated?.();

    return {
      ok: true,
      status: 'ok',
      message: successMsg,
      newReleaseCount: diff.newReleases.length,
      syncedAt: nowIso,
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const isRateLimited = rawMsg.startsWith('RATE_LIMITED:');
    const status = isRateLimited ? 'rate_limited' : 'error';
    if (!isRateLimited) {
      logApiError(
        `spotifyMonitor/runSpotifySync(${trigger})`,
        null,
        'SYNC_FAILED',
        rawMsg,
      );
    }
    db.prepare(`
      UPDATE monitor_config
      SET last_sync_at = ?, last_status = ?, last_message = ?, next_sync_at = ?
      WHERE id = 1
    `).run(nowIso, status, rawMsg, nextSyncAt);

    logSyncExecution({
      syncedAt: nowIso,
      trigger,
      status,
      releasesChecked: 0,
      newReleasesFound: 0,
      message: rawMsg,
    });

    return {
      ok: false,
      status,
      message: rawMsg,
      newReleaseCount: 0,
      syncedAt: nowIso,
    };
  } finally {
    syncInFlight = false;
  }
}

export function startMonitorScheduler(): void {
  if (schedulerTimer) {
    clearTimeout(schedulerTimer);
    schedulerTimer = null;
  }

  const db = getDb();
  const row = db
    .prepare('SELECT interval_hours FROM monitor_config WHERE id = 1')
    .get() as { interval_hours: number };
  const hours = Math.max(1, Math.min(168, Number(row?.interval_hours || 6)));
  const intervalMs = hours * 3600 * 1000;
  const nextSyncAt = new Date(Date.now() + intervalMs).toISOString();

  db.prepare('UPDATE monitor_config SET next_sync_at = ? WHERE id = 1').run(
    nextSyncAt,
  );

  schedulerTimer = setTimeout(async () => {
    await runSpotifySync('scheduled');
    startMonitorScheduler();
  }, intervalMs);

  if (typeof schedulerTimer.unref === 'function') {
    schedulerTimer.unref();
  }
}

export function updateMonitorInterval(hours: number): number {
  const clamped = Math.max(1, Math.min(168, Math.round(hours)));
  const db = getDb();
  db.prepare('UPDATE monitor_config SET interval_hours = ? WHERE id = 1').run(
    clamped,
  );
  startMonitorScheduler();
  return clamped;
}
