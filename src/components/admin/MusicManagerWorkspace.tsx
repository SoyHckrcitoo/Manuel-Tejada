import {
  ArrowDown,
  ArrowUp,
  Check,
  Disc3,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Lock,
  Music2,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import React, { useMemo, useState } from 'react';
import type { MediaAssetRecord } from '../../shared/cmsTypes';
import { MOTION_DURATION, MOTION_EASE, MOTION_SPRING } from '../../shared/motionSystem';
import type { ReleaseRecord, ReleaseType, TrackRecord } from '../../shared/types';
import { ArtworkImage } from '../ArtworkImage';
import { MediaPickerModal } from './MediaPickerModal';

interface MusicManagerWorkspaceProps {
  adminToken: string;
  releases: ReleaseRecord[];
  media: MediaAssetRecord[];
  onRefresh: () => Promise<void>;
  onCatalogUpdated: () => void;
  onMessage: (msg: string) => void;
}

export function MusicManagerWorkspace({
  adminToken,
  releases,
  media,
  onRefresh,
  onCatalogUpdated,
  onMessage,
}: MusicManagerWorkspaceProps) {
  const [filterOrigin, setFilterOrigin] = useState<'all' | 'spotify' | 'manual'>('all');
  const [selectedId, setSelectedId] = useState<string>(releases[0]?.id || '');
  const [showAddForm, setShowAddForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const prefersReduced = Boolean(useReducedMotion());
  const [pickerCtx, setPickerCtx] = useState<
    null | {
      category: 'image' | 'audio';
      target:
        | 'newArtwork'
        | 'newTrackAudio'
        | 'editArtwork'
        | 'newChildTrackAudio'
        | { editTrackId: string };
    }
  >(null);

  // Add manual release form state
  const [newForm, setNewForm] = useState({
    title: '',
    releaseType: 'single' as ReleaseType,
    releaseDate: new Date().toISOString().slice(0, 10),
    artworkUrl: '',
    spotifyUrl: '',
    description: '',
    trackTitle: '',
    previewUrl: '',
    durationSec: 180,
    isFeatured: false,
    isPublished: true,
    isNew: true,
  });

  // Add track to existing release
  const [addTrackForm, setAddTrackForm] = useState({
    title: '',
    previewUrl: '',
    durationSec: 180,
  });

  // Inline track editing map
  const [trackEdits, setTrackEdits] = useState<
    Record<string, { title: string; previewUrl: string; durationSec: number }>
  >({});

  const filteredReleases = useMemo(() => {
    return releases.filter((r) => {
      const origin = r.origin || 'spotify';
      if (filterOrigin !== 'all' && origin !== filterOrigin) return false;
      return true;
    });
  }, [releases, filterOrigin]);

  const selectedRelease = useMemo(
    () =>
      releases.find((r) => r.id === selectedId) ??
      filteredReleases[0] ??
      releases[0] ??
      null,
    [releases, filteredReleases, selectedId],
  );

  // Edit state synced cleanly on selection
  const [editMeta, setEditMeta] = useState<{
    releaseId: string;
    title: string;
    releaseType: ReleaseType;
    releaseDate: string;
    artworkUrl: string;
    spotifyUrl: string;
    description: string;
    linksJsonText: string;
  } | null>(null);

  const activeEdit =
    selectedRelease && editMeta?.releaseId === selectedRelease.id
      ? editMeta
      : selectedRelease
        ? {
            releaseId: selectedRelease.id,
            title: selectedRelease.title,
            releaseType: selectedRelease.releaseType,
            releaseDate: selectedRelease.releaseDate,
            artworkUrl: selectedRelease.artworkUrl || '',
            spotifyUrl: selectedRelease.spotifyUrl,
            description: selectedRelease.description || '',
            linksJsonText: (selectedRelease.externalLinks || [])
              .map((l) => `${l.label} | ${l.url}`)
              .join('\n'),
          }
        : null;

  const afterMutation = async (msg: string) => {
    onMessage(msg);
    await onRefresh();
    onCatalogUpdated();
  };

  const handleCreateManualRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/releases', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(newForm),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      id?: string;
      error?: string;
    };
    if (!res.ok) {
      onMessage(data.error || 'Could not create release.');
      return;
    }
    setNewForm({
      title: '',
      releaseType: 'single',
      releaseDate: new Date().toISOString().slice(0, 10),
      artworkUrl: '',
      spotifyUrl: '',
      description: '',
      trackTitle: '',
      previewUrl: '',
      durationSec: 180,
      isFeatured: false,
      isPublished: true,
      isNew: true,
    });
    setShowAddForm(false);
    if (data.id) setSelectedId(data.id);
    await afterMutation('Manual release added to discography archive.');
  };

  const handlePatchRelease = async (
    releaseId: string,
    payload: Record<string, unknown>,
    successMsg: string,
  ) => {
    const res = await fetch(`/api/admin/releases/${encodeURIComponent(releaseId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok) {
      onMessage(data.error || 'Failed to update release.');
      return;
    }
    await afterMutation(successMsg);
  };

  const handleSaveMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEdit || !selectedRelease) return;
    const parsedLinks = activeEdit.linksJsonText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [label, url] = line.split('|').map((s) => s.trim());
        return { label: label || 'Listen', url: url || '' };
      })
      .filter((l) => l.url.startsWith('http'));

    await handlePatchRelease(
      selectedRelease.id,
      {
        title: activeEdit.title,
        releaseType: activeEdit.releaseType,
        releaseDate: activeEdit.releaseDate,
        artworkUrl: activeEdit.artworkUrl,
        spotifyUrl:
          selectedRelease.origin === 'manual'
            ? activeEdit.spotifyUrl
            : undefined,
        description: activeEdit.description,
        externalLinks: parsedLinks,
      },
      `Saved metadata for "${activeEdit.title}".`,
    );
  };

  const handleDeleteRelease = async (releaseId: string) => {
    const res = await fetch(`/api/admin/releases/${encodeURIComponent(releaseId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (!res.ok) {
      onMessage('Could not delete release.');
      return;
    }
    setConfirmDeleteId(null);
    await afterMutation('Release removed from database.');
  };

  const handleAddTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRelease) return;
    const res = await fetch(
      `/api/admin/releases/${encodeURIComponent(selectedRelease.id)}/tracks`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(addTrackForm),
      },
    );
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok) {
      onMessage(data.error || 'Could not add track.');
      return;
    }
    setAddTrackForm({ title: '', previewUrl: '', durationSec: 180 });
    await afterMutation(`Track added to "${selectedRelease.title}".`);
  };

  const handleSaveTrack = async (track: TrackRecord) => {
    const draft = trackEdits[track.id];
    if (!draft) return;
    const res = await fetch(`/api/admin/tracks/${encodeURIComponent(track.id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(draft),
    });
    if (!res.ok) {
      onMessage('Could not update track.');
      return;
    }
    setTrackEdits((prev) => {
      const next = { ...prev };
      delete next[track.id];
      return next;
    });
    await afterMutation(`Track "${draft.title}" updated.`);
  };

  const handleMoveTrack = async (
    tracks: TrackRecord[],
    idx: number,
    dir: -1 | 1,
  ) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= tracks.length) return;
    const a = tracks[idx];
    const b = tracks[targetIdx];
    await Promise.all([
      fetch(`/api/admin/tracks/${encodeURIComponent(a.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ trackNumber: targetIdx + 1 }),
      }),
      fetch(`/api/admin/tracks/${encodeURIComponent(b.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ trackNumber: idx + 1 }),
      }),
    ]);
    await afterMutation('Track order updated.');
  };

  const handleDeleteTrack = async (trackId: string) => {
    await fetch(`/api/admin/tracks/${encodeURIComponent(trackId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    await afterMutation('Track deleted.');
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="border border-white/15 bg-[#0D0D10] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono-tabular text-xs text-[#D92B2B] mb-1">
            Catalog &amp; Tracklist Studio
          </p>
          <h2 className="font-display text-2xl font-bold text-white">
            Music Manager (Spotify-Synced &amp; Manual Releases)
          </h2>
          <p className="text-xs text-[#9898A2] mt-1">
            Manage cover art, featured release spotlight, visibility, tracklists, and
            uploaded MP3/WAV audio previews while keeping official Spotify IDs protected.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((p) => !p)}
          className="ui-press inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{showAddForm ? 'Close Form' : 'Add Manual Release'}</span>
        </button>
      </div>

      {/* Add Manual Release Form */}
      <AnimatePresence initial={false}>
        {showAddForm && (
          <motion.form
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE.expoOut }}
            onSubmit={handleCreateManualRelease}
            className="border border-[#D92B2B]/40 bg-[#0D0D10] p-6 space-y-4 overflow-hidden"
          >
          <h3 className="font-display text-lg font-bold text-white">
            Create Manual Release / Studio Edition
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              type="text"
              required
              placeholder="Release title *"
              value={newForm.title}
              onChange={(e) => setNewForm((p) => ({ ...p, title: e.target.value }))}
              className="bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
            />
            <select
              value={newForm.releaseType}
              onChange={(e) =>
                setNewForm((p) => ({
                  ...p,
                  releaseType: e.target.value as ReleaseType,
                }))
              }
              className="bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
            >
              <option value="single">Single</option>
              <option value="ep">EP</option>
              <option value="album">Album</option>
              <option value="collaboration">Collaboration</option>
            </select>
            <input
              type="date"
              value={newForm.releaseDate}
              onChange={(e) =>
                setNewForm((p) => ({ ...p, releaseDate: e.target.value }))
              }
              className="bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Cover artwork URL or /uploads/image/..."
                value={newForm.artworkUrl}
                onChange={(e) =>
                  setNewForm((p) => ({ ...p, artworkUrl: e.target.value }))
                }
                className="flex-1 bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
              />
              <button
                type="button"
                onClick={() =>
                  setPickerCtx({ category: 'image', target: 'newArtwork' })
                }
                className="inline-flex items-center gap-1 px-3 py-2 text-xs bg-[#18181D] border border-white/15 text-white hover:border-[#D92B2B] cursor-pointer shrink-0"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[#D92B2B]" aria-hidden="true" />
                <span>Artwork</span>
              </button>
            </div>
            <input
              type="url"
              placeholder="Optional Spotify / Bandcamp URL (https://...)"
              value={newForm.spotifyUrl}
              onChange={(e) =>
                setNewForm((p) => ({ ...p, spotifyUrl: e.target.value }))
              }
              className="bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
            />
          </div>

          <textarea
            rows={2}
            placeholder="Release notes / sleeve description..."
            value={newForm.description}
            onChange={(e) =>
              setNewForm((p) => ({ ...p, description: e.target.value }))
            }
            className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-white/10">
            <input
              type="text"
              placeholder="Initial track title (defaults to release title)"
              value={newForm.trackTitle}
              onChange={(e) =>
                setNewForm((p) => ({ ...p, trackTitle: e.target.value }))
              }
              className="bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
            />
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Audio preview URL (/uploads/audio/...)"
                value={newForm.previewUrl}
                onChange={(e) =>
                  setNewForm((p) => ({ ...p, previewUrl: e.target.value }))
                }
                className="flex-1 bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
              />
              <button
                type="button"
                onClick={() =>
                  setPickerCtx({ category: 'audio', target: 'newTrackAudio' })
                }
                className="inline-flex items-center gap-1 px-3 py-2 text-xs bg-[#18181D] border border-white/15 text-white hover:border-[#D92B2B] cursor-pointer shrink-0"
              >
                <Music2 className="w-3.5 h-3.5 text-[#D92B2B]" aria-hidden="true" />
                <span>Audio</span>
              </button>
            </div>
            <input
              type="number"
              min={1}
              max={3600}
              value={newForm.durationSec}
              onChange={(e) =>
                setNewForm((p) => ({
                  ...p,
                  durationSec: Number(e.target.value) || 180,
                }))
              }
              aria-label="Duration in seconds"
              placeholder="Duration (sec)"
              className="bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-5 text-xs text-[#EAEAEA]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newForm.isFeatured}
                  onChange={(e) =>
                    setNewForm((p) => ({ ...p, isFeatured: e.target.checked }))
                  }
                />
                <span>Set as Featured Hero Release</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newForm.isPublished}
                  onChange={(e) =>
                    setNewForm((p) => ({ ...p, isPublished: e.target.checked }))
                  }
                />
                <span>Published Live</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newForm.isNew}
                  onChange={(e) =>
                    setNewForm((p) => ({ ...p, isNew: e.target.checked }))
                  }
                />
                <span>Highlight NEW Badge</span>
              </label>
            </div>

            <button
              type="submit"
              className="ui-press px-5 py-2 text-xs font-medium bg-white text-[#060607] hover:bg-[#EAEAEA] transition-colors cursor-pointer"
            >
              Create Release
            </button>
          </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Split View: Release Selector + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Release List */}
        <div className="lg:col-span-5 border border-white/15 bg-[#0D0D10] overflow-hidden">
          <div className="p-3 border-b border-white/10 bg-[#060607] flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: `All (${releases.length})` },
                { id: 'spotify', label: 'Spotify Synced' },
                { id: 'manual', label: 'Manual Studio' },
              ] as const
            ).map((f) => {
              const active = filterOrigin === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterOrigin(f.id)}
                  className={`ui-press relative px-2.5 py-1 text-[11px] font-mono-tabular border transition-colors cursor-pointer ${
                    active
                      ? 'text-[#060607] border-white font-medium'
                      : 'bg-[#0D0D10] border-white/10 text-[#9898A2] hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="music-manager-origin-pill"
                      transition={prefersReduced ? { duration: 0 } : MOTION_SPRING.snappy}
                      aria-hidden="true"
                      className="absolute inset-0 bg-white"
                    />
                  )}
                  <span className="relative z-10">{f.label}</span>
                </button>
              );
            })}
          </div>

          <div className="divide-y divide-white/10 max-h-[680px] overflow-y-auto">
            {filteredReleases.map((rel) => {
              const selected = selectedRelease?.id === rel.id;
              return (
                <div
                  key={rel.id}
                  onClick={() => {
                    setSelectedId(rel.id);
                    setEditMeta(null);
                  }}
                  className={`p-4 cursor-pointer flex items-center gap-3.5 transition-colors ${
                    selected
                      ? 'bg-[#191114] border-l-2 border-l-[#D92B2B]'
                      : 'hover:bg-[#131318]'
                  }`}
                >
                  <div className="w-14 h-14 border border-white/15 bg-[#060607] overflow-hidden shrink-0">
                    <ArtworkImage
                      src={rel.artworkUrl}
                      alt={rel.title}
                      title={rel.title}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-display text-sm font-bold text-white truncate">
                        {rel.title}
                      </p>
                      {rel.isFeatured && (
                        <Star
                          className="w-3.5 h-3.5 text-[#D92B2B] fill-[#D92B2B] shrink-0"
                          aria-label="Featured"
                        />
                      )}
                    </div>
                    <p className="font-mono-tabular text-[11px] text-[#9898A2]">
                      {rel.releaseType} · {rel.releaseDate} · {rel.tracks.length} track(s)
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span className="px-1.5 py-0.5 font-mono-tabular text-[10px] border border-white/15 text-[#EAEAEA]">
                        {rel.origin === 'manual' ? 'Manual' : 'Spotify Synced'}
                      </span>
                      {rel.isPublished === false && (
                        <span className="px-1.5 py-0.5 font-mono-tabular text-[10px] border border-amber-500/40 text-amber-400">
                          Hidden
                        </span>
                      )}
                      {rel.isNew && (
                        <span className="px-1.5 py-0.5 font-mono-tabular text-[10px] bg-[#D92B2B] text-white">
                          NEW
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Release Detail & Tracklist */}
        <div className="lg:col-span-7 border border-white/15 bg-[#0D0D10] p-6 space-y-6">
          {!selectedRelease || !activeEdit ? (
            <p className="text-xs text-[#9898A2]">Select a release to edit.</p>
          ) : (
            <motion.div
              key={selectedRelease.id}
              initial={prefersReduced ? false : { opacity: 0.45, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASE.expoOut }}
              className="space-y-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-white/10">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    {selectedRelease.origin !== 'manual' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 font-mono-tabular text-[10px] border border-emerald-500/40 text-emerald-400">
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        <span>Spotify Album ID Protected</span>
                      </span>
                    )}
                    <span className="font-mono-tabular text-[11px] text-[#767680]">
                      ID: {selectedRelease.id}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-white">
                    {selectedRelease.title}
                  </h3>
                </div>

                {/* Quick Status Toggles */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handlePatchRelease(
                        selectedRelease.id,
                        { isFeatured: !selectedRelease.isFeatured },
                        selectedRelease.isFeatured
                          ? 'Removed featured flag.'
                          : `"${selectedRelease.title}" set as Homepage Featured Release.`,
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border cursor-pointer ${
                      selectedRelease.isFeatured
                        ? 'bg-[#D92B2B] border-[#D92B2B] text-white'
                        : 'border-white/15 text-[#9898A2] hover:text-white'
                    }`}
                  >
                    <Star className="w-3 h-3" aria-hidden="true" />
                    <span>{selectedRelease.isFeatured ? 'Featured' : 'Feature'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handlePatchRelease(
                        selectedRelease.id,
                        { isPublished: selectedRelease.isPublished === false },
                        selectedRelease.isPublished === false
                          ? `"${selectedRelease.title}" published.`
                          : `"${selectedRelease.title}" hidden from public catalog.`,
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border cursor-pointer ${
                      selectedRelease.isPublished !== false
                        ? 'border-emerald-500/40 text-emerald-400'
                        : 'border-amber-500/40 text-amber-400'
                    }`}
                  >
                    {selectedRelease.isPublished !== false ? (
                      <>
                        <Eye className="w-3 h-3" aria-hidden="true" />
                        <span>Published</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3 h-3" aria-hidden="true" />
                        <span>Hidden</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handlePatchRelease(
                        selectedRelease.id,
                        { isNew: !selectedRelease.isNew },
                        `Updated NEW badge for "${selectedRelease.title}".`,
                      )
                    }
                    className={`px-3 py-1.5 text-xs border cursor-pointer ${
                      selectedRelease.isNew
                        ? 'border-[#D92B2B] text-[#D92B2B]'
                        : 'border-white/15 text-[#9898A2] hover:text-white'
                    }`}
                  >
                    {selectedRelease.isNew ? 'NEW Active' : 'Mark NEW'}
                  </button>
                </div>
              </div>

              {/* Release Metadata Form */}
              <form onSubmit={handleSaveMetadata} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                      Title
                    </label>
                    <input
                      type="text"
                      value={activeEdit.title}
                      onChange={(e) =>
                        setEditMeta({ ...activeEdit, title: e.target.value })
                      }
                      className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                      Release Format
                    </label>
                    <select
                      value={activeEdit.releaseType}
                      onChange={(e) =>
                        setEditMeta({
                          ...activeEdit,
                          releaseType: e.target.value as ReleaseType,
                        })
                      }
                      className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                    >
                      <option value="single">Single</option>
                      <option value="ep">EP</option>
                      <option value="album">Album</option>
                      <option value="collaboration">Collaboration</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                      Release Date
                    </label>
                    <input
                      type="date"
                      value={activeEdit.releaseDate}
                      onChange={(e) =>
                        setEditMeta({ ...activeEdit, releaseDate: e.target.value })
                      }
                      className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                    Artwork URL
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={activeEdit.artworkUrl}
                      onChange={(e) =>
                        setEditMeta({ ...activeEdit, artworkUrl: e.target.value })
                      }
                      className="flex-1 bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPickerCtx({ category: 'image', target: 'editArtwork' })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs bg-[#18181D] border border-white/15 text-white hover:border-[#D92B2B] cursor-pointer shrink-0"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-[#D92B2B]" aria-hidden="true" />
                      <span>Media Picker</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                    Release Description / Sleeve Notes
                  </label>
                  <textarea
                    rows={2}
                    value={activeEdit.description}
                    onChange={(e) =>
                      setEditMeta({ ...activeEdit, description: e.target.value })
                    }
                    className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                    Streaming Links (one per line: Label | https://...)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Bandcamp | https://..."
                    value={activeEdit.linksJsonText}
                    onChange={(e) =>
                      setEditMeta({
                        ...activeEdit,
                        linksJsonText: e.target.value,
                      })
                    }
                    className="w-full bg-[#060607] border border-white/15 px-3 py-2 font-mono-tabular text-xs text-white"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-medium bg-white text-[#060607] hover:bg-[#EAEAEA] cursor-pointer"
                  >
                    Save Release Changes
                  </button>

                  {confirmDeleteId === selectedRelease.id ? (
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-[#F87171]">
                        {selectedRelease.origin !== 'manual'
                          ? 'Spotify sync may re-import unless Hidden — delete?'
                          : 'Delete release permanently?'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteRelease(selectedRelease.id)}
                        className="px-3 py-1.5 bg-[#D92B2B] text-white cursor-pointer"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1.5 border border-white/15 text-[#9898A2] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(selectedRelease.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-white/15 text-[#9898A2] hover:text-[#F87171] hover:border-[#F87171]/50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Delete Release</span>
                    </button>
                  )}
                </div>
              </form>

              {/* Tracklist CRUD Manager */}
              <div className="pt-5 border-t border-white/10 space-y-4">
                <h4 className="font-display text-base font-bold text-white flex items-center gap-2">
                  <Disc3 className="w-4 h-4 text-[#D92B2B]" aria-hidden="true" />
                  <span>Tracklist &amp; Audio Previews ({selectedRelease.tracks.length})</span>
                </h4>

                <div className="space-y-2">
                  {selectedRelease.tracks.map((track, idx) => {
                    const editing = trackEdits[track.id];
                    return (
                      <div
                        key={track.id}
                        className="p-3 bg-[#060607] border border-white/10 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-white truncate">
                              {String(track.trackNumber).padStart(2, '0')} · {track.title}
                            </p>
                            <p className="font-mono-tabular text-[11px] text-[#767680] truncate">
                              {Math.round(track.durationMs / 1000)}s ·{' '}
                              {track.previewUrl || 'No custom audio file'}
                            </p>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label="Move track up"
                              disabled={idx === 0}
                              onClick={() =>
                                handleMoveTrack(selectedRelease.tracks, idx, -1)
                              }
                              className="p-1.5 border border-white/10 text-[#9898A2] hover:text-white disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label="Move track down"
                              disabled={idx === selectedRelease.tracks.length - 1}
                              onClick={() =>
                                handleMoveTrack(selectedRelease.tracks, idx, 1)
                              }
                              className="p-1.5 border border-white/10 text-[#9898A2] hover:text-white disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                editing
                                  ? setTrackEdits((prev) => {
                                      const n = { ...prev };
                                      delete n[track.id];
                                      return n;
                                    })
                                  : setTrackEdits((prev) => ({
                                      ...prev,
                                      [track.id]: {
                                        title: track.title,
                                        previewUrl: track.previewUrl || '',
                                        durationSec: Math.max(
                                          1,
                                          Math.round(track.durationMs / 1000),
                                        ),
                                      },
                                    }))
                              }
                              className="px-2.5 py-1 text-[11px] border border-white/15 text-[#EAEAEA] hover:border-white cursor-pointer"
                            >
                              {editing ? 'Cancel' : 'Edit'}
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete track ${track.title}`}
                              onClick={() => handleDeleteTrack(track.id)}
                              className="p-1.5 text-[#9898A2] hover:text-[#F87171] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {track.previewUrl && !editing && (
                          <audio
                            controls
                            preload="none"
                            src={track.previewUrl}
                            className="w-full h-8"
                          />
                        )}

                        <AnimatePresence initial={false}>
                          {editing && (
                            <motion.div
                              initial={prefersReduced ? { opacity: 1 } : { opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                              transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASE.expoOut }}
                              className="pt-2 border-t border-white/10 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center overflow-hidden"
                            >
                            <input
                              type="text"
                              value={editing.title}
                              onChange={(e) =>
                                setTrackEdits((prev) => ({
                                  ...prev,
                                  [track.id]: {
                                    ...editing,
                                    title: e.target.value,
                                  },
                                }))
                              }
                              className="sm:col-span-4 bg-[#0D0D10] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                            />
                            <div className="sm:col-span-5 flex items-center gap-1.5">
                              <input
                                type="text"
                                placeholder="/uploads/audio/..."
                                value={editing.previewUrl}
                                onChange={(e) =>
                                  setTrackEdits((prev) => ({
                                    ...prev,
                                    [track.id]: {
                                      ...editing,
                                      previewUrl: e.target.value,
                                    },
                                  }))
                                }
                                className="flex-1 bg-[#0D0D10] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setPickerCtx({
                                    category: 'audio',
                                    target: { editTrackId: track.id },
                                  })
                                }
                                className="px-2 py-1.5 text-[11px] bg-[#18181D] border border-white/15 text-white cursor-pointer"
                              >
                                Pick
                              </button>
                            </div>
                            <input
                              type="number"
                              min={1}
                              value={editing.durationSec}
                              onChange={(e) =>
                                setTrackEdits((prev) => ({
                                  ...prev,
                                  [track.id]: {
                                    ...editing,
                                    durationSec: Number(e.target.value) || 180,
                                  },
                                }))
                              }
                              className="sm:col-span-1 bg-[#0D0D10] border border-white/15 px-2 py-1.5 text-xs text-white"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveTrack(track)}
                              className="ui-press sm:col-span-2 inline-flex items-center justify-center gap-1 py-1.5 text-xs bg-[#D92B2B] text-white cursor-pointer"
                            >
                              <Check className="w-3 h-3" aria-hidden="true" />
                              <span>Save</span>
                            </button>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>

                {/* Add Track Form */}
                <form
                  onSubmit={handleAddTrack}
                  className="p-3 bg-[#060607] border border-white/10 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                >
                  <input
                    type="text"
                    required
                    placeholder="New track title"
                    value={addTrackForm.title}
                    onChange={(e) =>
                      setAddTrackForm((p) => ({ ...p, title: e.target.value }))
                    }
                    className="sm:col-span-4 bg-[#0D0D10] border border-white/15 px-2.5 py-2 text-xs text-white"
                  />
                  <div className="sm:col-span-5 flex items-center gap-1.5">
                    <input
                      type="text"
                      placeholder="Audio URL (/uploads/audio/...)"
                      value={addTrackForm.previewUrl}
                      onChange={(e) =>
                        setAddTrackForm((p) => ({
                          ...p,
                          previewUrl: e.target.value,
                        }))
                      }
                      className="flex-1 bg-[#0D0D10] border border-white/15 px-2.5 py-2 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPickerCtx({
                          category: 'audio',
                          target: 'newChildTrackAudio',
                        })
                      }
                      className="px-2.5 py-2 text-xs bg-[#18181D] border border-white/15 text-white hover:border-[#D92B2B] cursor-pointer"
                    >
                      Audio
                    </button>
                  </div>
                  <input
                    type="number"
                    min={1}
                    value={addTrackForm.durationSec}
                    onChange={(e) =>
                      setAddTrackForm((p) => ({
                        ...p,
                        durationSec: Number(e.target.value) || 180,
                      }))
                    }
                    className="sm:col-span-1 bg-[#0D0D10] border border-white/15 px-2 py-2 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="ui-press sm:col-span-2 inline-flex items-center justify-center gap-1 py-2 text-xs font-medium bg-white text-[#060607] hover:bg-[#EAEAEA] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add Track</span>
                  </button>
                </form>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      <MediaPickerModal
        key={pickerCtx ? `picker-${pickerCtx.category}` : 'picker-closed'}
        open={Boolean(pickerCtx)}
        adminToken={adminToken}
        media={media}
        filterCategory={pickerCtx?.category || 'all'}
        title={
          pickerCtx?.category === 'audio'
            ? 'Select Uploaded Audio Master / Preview'
            : 'Select Release Cover Artwork'
        }
        onMediaUpdated={onRefresh}
        onSelect={(asset) => {
          if (!pickerCtx) return;
          if (pickerCtx.target === 'newArtwork') {
            setNewForm((p) => ({ ...p, artworkUrl: asset.url }));
          } else if (pickerCtx.target === 'newTrackAudio') {
            setNewForm((p) => ({ ...p, previewUrl: asset.url }));
          } else if (pickerCtx.target === 'editArtwork' && activeEdit) {
            setEditMeta({ ...activeEdit, artworkUrl: asset.url });
          } else if (pickerCtx.target === 'newChildTrackAudio') {
            setAddTrackForm((p) => ({ ...p, previewUrl: asset.url }));
          } else if (typeof pickerCtx.target === 'object') {
            const trackId = pickerCtx.target.editTrackId;
            const current = trackEdits[trackId];
            if (current) {
              setTrackEdits((prev) => ({
                ...prev,
                [trackId]: { ...current, previewUrl: asset.url },
              }));
            }
          }
          setPickerCtx(null);
        }}
        onClose={() => setPickerCtx(null)}
      />
    </div>
  );
}
