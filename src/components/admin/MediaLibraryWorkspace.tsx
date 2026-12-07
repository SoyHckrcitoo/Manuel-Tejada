import {
  Check,
  Copy,
  Film,
  FolderOpen,
  HardDrive,
  Music2,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import React, { useMemo, useRef, useState } from 'react';
import type {
  MediaAssetRecord,
  MediaCategory,
  MediaStorageUsage,
} from '../../shared/cmsTypes';
import { MOTION_DURATION, MOTION_EASE, MOTION_SPRING } from '../../shared/motionSystem';
import { formatBytes } from './adminTypes';

interface MediaLibraryWorkspaceProps {
  adminToken: string;
  media: MediaAssetRecord[];
  usage: MediaStorageUsage;
  onRefresh: () => Promise<void> | void;
  onMessage: (msg: string) => void;
}

export function MediaLibraryWorkspace({
  adminToken,
  media,
  usage,
  onRefresh,
  onMessage,
}: MediaLibraryWorkspaceProps) {
  const [category, setCategory] = useState<'all' | MediaCategory>('all');
  const [folderFilter, setFolderFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [uploadFolder, setUploadFolder] = useState('general');
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [duplicatesNotice, setDuplicatesNotice] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(media[0]?.id ?? null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const prefersReduced = Boolean(useReducedMotion());

  const selectedAsset = useMemo(
    () => media.find((m) => m.id === selectedId) ?? media[0] ?? null,
    [media, selectedId],
  );

  const [editMeta, setEditMeta] = useState<{
    id: string;
    originalName: string;
    folder: string;
    altText: string;
    caption: string;
    description: string;
  } | null>(null);

  const activeMeta =
    selectedAsset && editMeta?.id === selectedAsset.id
      ? editMeta
      : selectedAsset
        ? {
            id: selectedAsset.id,
            originalName: selectedAsset.originalName,
            folder: selectedAsset.folder,
            altText: selectedAsset.altText,
            caption: selectedAsset.caption,
            description: selectedAsset.description,
          }
        : null;

  const folders = useMemo(() => {
    const set = new Set<string>(['general']);
    for (const m of media) {
      if (m.folder) set.add(m.folder);
    }
    return Array.from(set);
  }, [media]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return media.filter((m) => {
      if (category !== 'all' && m.category !== category) return false;
      if (folderFilter !== 'all' && m.folder !== folderFilter) return false;
      if (
        q &&
        !m.originalName.toLowerCase().includes(q) &&
        !m.altText.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [media, category, folderFilter, search]);

  const uploadFilesWithProgress = (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setDuplicatesNotice(null);
    setUploadProgress(0);

    const fd = new FormData();
    fd.append('folder', uploadFolder.trim() || 'general');
    for (const f of files) {
      fd.append('files', f);
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/admin/media/upload');
    xhr.setRequestHeader('Authorization', `Bearer ${adminToken}`);

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        setUploadProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };

    xhr.onload = async () => {
      setUploadProgress(null);
      try {
        const res = JSON.parse(xhr.responseText) as {
          ok?: boolean;
          uploaded?: MediaAssetRecord[];
          duplicates?: Array<{ uploadedName: string; existingName: string }>;
          error?: string;
        };
        if (xhr.status >= 400 || !res.ok) {
          onMessage(res.error || 'Upload failed.');
          return;
        }
        if (res.duplicates && res.duplicates.length > 0) {
          setDuplicatesNotice(
            `Duplicate file content detected for: ${res.duplicates
              .map((d) => `${d.uploadedName} (matches ${d.existingName})`)
              .join(', ')}`,
          );
        }
        await onRefresh();
        if (res.uploaded?.[0]) {
          setSelectedId(res.uploaded[0].id);
        }
        onMessage(`Uploaded ${res.uploaded?.length ?? files.length} file(s) to Media Library.`);
      } catch {
        onMessage('Upload completed with unexpected server response.');
      }
    };

    xhr.onerror = () => {
      setUploadProgress(null);
      onMessage('Network error during file upload.');
    };

    xhr.send(fd);
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMeta) return;
    const res = await fetch(
      `/api/admin/media/${encodeURIComponent(activeMeta.id)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(activeMeta),
      },
    );
    if (res.ok) {
      await onRefresh();
      onMessage('Media metadata saved.');
    } else {
      onMessage('Failed to update media metadata.');
    }
  };

  const handleReplaceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedAsset) return;
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch(
      `/api/admin/media/${encodeURIComponent(selectedAsset.id)}/replace`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: fd,
      },
    );
    if (replaceInputRef.current) replaceInputRef.current.value = '';
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok) {
      onMessage(data.error || 'Failed to replace file.');
      return;
    }
    await onRefresh();
    onMessage(`Replaced file for "${selectedAsset.originalName}".`);
  };

  const handleDeleteAsset = async (id: string) => {
    await fetch(`/api/admin/media/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    setConfirmDeleteId(null);
    if (selectedId === id) setSelectedId(null);
    await onRefresh();
    onMessage('Media file deleted.');
  };

  return (
    <div className="space-y-6">
      {/* Storage Usage & Dropzone */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            if (e.dataTransfer.files?.length) {
              uploadFilesWithProgress(e.dataTransfer.files);
            }
          }}
          className={`lg:col-span-8 border p-6 transition-colors ${
            dragActive
              ? 'border-[#D92B2B] bg-[#161013]'
              : 'border-white/15 bg-[#0D0D10]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Upload Images, Audio &amp; Video
              </h2>
              <p className="text-xs text-[#9898A2]">
                Supports JPG, PNG, WebP, GIF, SVG, MP3, WAV, OGG, FLAC, MP4, WebM up to 50 MB per file.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="media-upload-folder" className="sr-only">
                Target folder
              </label>
              <input
                id="media-upload-folder"
                type="text"
                value={uploadFolder}
                onChange={(e) => setUploadFolder(e.target.value)}
                placeholder="Folder (e.g. covers)"
                className="bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white w-36"
              />
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,audio/*,video/*"
                onChange={(e) => {
                  if (e.target.files) uploadFilesWithProgress(e.target.files);
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="ui-press inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Select Files</span>
              </button>
            </div>
          </div>

          <div
            onClick={() => fileInputRef.current?.click()}
            className="border border-dashed border-white/20 bg-[#060607] py-7 px-4 text-center cursor-pointer transition-colors hover:border-white/40"
          >
            <p className="text-xs text-[#EAEAEA]">
              Drag and drop media files anywhere here, or click to browse.
            </p>
          </div>

          <AnimatePresence initial={false}>
            {uploadProgress !== null && (
              <motion.div
                initial={prefersReduced ? { opacity: 1 } : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASE.expoOut }}
                className="mt-4 space-y-1.5 overflow-hidden"
              >
                <div className="flex justify-between font-mono-tabular text-[11px] text-[#EAEAEA]">
                  <span>Uploading assets...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-1.5 w-full bg-white/10">
                  <div
                    className="h-full bg-[#D92B2B] transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence initial={false}>
            {duplicatesNotice && (
              <motion.p
                initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: MOTION_DURATION.fast }}
                className="mt-3 text-xs text-amber-300 border border-amber-500/30 bg-[#17140D] px-3 py-2"
              >
                {duplicatesNotice}
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        <div className="lg:col-span-4 border border-white/10 bg-[#0D0D10] p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center gap-2 text-[#9898A2]">
            <HardDrive className="w-4 h-4 text-[#D92B2B]" aria-hidden="true" />
            <span className="font-mono-tabular text-xs">
              Storage Usage ({usage.provider})
            </span>
          </div>
          <div>
            <p className="font-display text-2xl font-bold text-white tabular-nums">
              {formatBytes(usage.totalBytes)}
            </p>
            <p className="font-mono-tabular text-xs text-[#9898A2] mt-1 tabular-nums">
              {usage.totalFiles} Asset(s) Persisted
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-3 font-mono-tabular text-[11px] text-[#9898A2] tabular-nums">
            <div>
              <p className="text-[#767680]">Images</p>
              <p className="text-white">{formatBytes(usage.imageBytes)}</p>
            </div>
            <div>
              <p className="text-[#767680]">Audio</p>
              <p className="text-white">{formatBytes(usage.audioBytes)}</p>
            </div>
            <div>
              <p className="text-[#767680]">Video</p>
              <p className="text-white">{formatBytes(usage.videoBytes)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'image', 'audio', 'video'] as const).map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`ui-press relative px-3.5 py-2 text-xs font-mono-tabular border transition-colors cursor-pointer capitalize ${
                  active
                    ? 'border-[#D92B2B] text-white font-medium'
                    : 'bg-[#0D0D10] border-white/10 text-[#9898A2] hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="media-library-category-pill"
                    transition={prefersReduced ? { duration: 0 } : MOTION_SPRING.snappy}
                    aria-hidden="true"
                    className="absolute inset-0 bg-[#D92B2B]"
                  />
                )}
                <span className="relative z-10">
                  {cat === 'all' ? `All (${media.length})` : `${cat}s`}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <FolderOpen className="w-3.5 h-3.5 text-[#9898A2]" aria-hidden="true" />
            <select
              aria-label="Filter media folder"
              value={folderFilter}
              onChange={(e) => setFolderFilter(e.target.value)}
              className="bg-[#0D0D10] border border-white/15 px-3 py-2 text-xs font-mono-tabular text-white"
            >
              <option value="all">All Folders</option>
              {folders.map((f) => (
                <option key={f} value={f}>
                  /{f}
                </option>
              ))}
            </select>
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search filename or alt text..."
            className="bg-[#0D0D10] border border-white/15 px-3 py-2 text-xs text-white w-56"
          />
        </div>
      </div>

      {/* Grid + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          {filtered.length === 0 ? (
            <div className="border border-white/10 bg-[#0D0D10] p-12 text-center">
              <p className="text-sm text-white mb-1">No media files match these filters.</p>
              <p className="text-xs text-[#9898A2]">
                Upload images, audio excerpts, or videos above to reuse across the entire website.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {filtered.map((asset) => {
                const isSelected = selectedAsset?.id === asset.id;
                return (
                  <div
                    key={asset.id}
                    onClick={() => {
                      setSelectedId(asset.id);
                      setEditMeta({
                        id: asset.id,
                        originalName: asset.originalName,
                        folder: asset.folder,
                        altText: asset.altText,
                        caption: asset.caption,
                        description: asset.description,
                      });
                    }}
                    className={`border cursor-pointer transition-colors overflow-hidden bg-[#0D0D10] ${
                      isSelected
                        ? 'border-[#D92B2B]'
                        : 'border-white/10 hover:border-white/30'
                    }`}
                  >
                    <div className="aspect-[4/3] w-full bg-[#060607] border-b border-white/10 flex items-center justify-center overflow-hidden">
                      {asset.category === 'image' ? (
                        <img
                          src={asset.url}
                          alt={asset.altText || asset.originalName}
                          className="w-full h-full object-cover"
                        />
                      ) : asset.category === 'audio' ? (
                        <div className="p-3 w-full flex flex-col items-center gap-2">
                          <Music2 className="w-6 h-6 text-[#D92B2B]" aria-hidden="true" />
                          <audio controls src={asset.url} className="w-full h-8" />
                        </div>
                      ) : (
                        <video
                          src={asset.url}
                          preload="metadata"
                          controls
                          className="w-full h-full object-cover bg-black"
                        />
                      )}
                    </div>
                    <div className="p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-white truncate">
                          {asset.originalName}
                        </p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigator.clipboard?.writeText(asset.url).catch(() => {});
                            setCopiedId(asset.id);
                            setTimeout(() => setCopiedId(null), 1500);
                          }}
                          aria-label={`Copy URL for ${asset.originalName}`}
                          className="p-1 text-[#9898A2] hover:text-white cursor-pointer shrink-0"
                        >
                          {copiedId === asset.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      <p className="font-mono-tabular text-[11px] text-[#767680] mt-1 tabular-nums truncate">
                        {asset.extension.toUpperCase()} · {formatBytes(asset.sizeBytes)} · /{asset.folder}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Asset Inspector */}
        <div className="lg:col-span-4 border border-white/15 bg-[#0D0D10] p-5 space-y-4">
          {selectedAsset && activeMeta ? (
            <motion.div
              key={selectedAsset.id}
              initial={prefersReduced ? false : { opacity: 0.4, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASE.expoOut }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                <div className="min-w-0">
                  <p className="font-mono-tabular text-[11px] text-[#D92B2B]">
                    Asset Inspector · {selectedAsset.category.toUpperCase()}
                  </p>
                  <p className="text-sm font-medium text-white truncate">
                    {selectedAsset.originalName}
                  </p>
                </div>
                {selectedAsset.category === 'video' && (
                  <Film className="w-4 h-4 text-[#9898A2] shrink-0" />
                )}
              </div>

              <div className="font-mono-tabular text-[11px] text-[#9898A2] space-y-1 tabular-nums">
                <p className="truncate text-white">URL: {selectedAsset.url}</p>
                <p>
                  Size: {formatBytes(selectedAsset.sizeBytes)}
                  {selectedAsset.width && selectedAsset.height
                    ? ` · ${selectedAsset.width} × ${selectedAsset.height} px`
                    : ''}
                </p>
              </div>

              <form onSubmit={handleSaveMeta} className="space-y-3">
                <div>
                  <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                    Display Filename
                  </label>
                  <input
                    type="text"
                    value={activeMeta.originalName}
                    onChange={(e) =>
                      setEditMeta({ ...activeMeta, originalName: e.target.value })
                    }
                    className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                    Folder / Group
                  </label>
                  <input
                    type="text"
                    value={activeMeta.folder}
                    onChange={(e) =>
                      setEditMeta({ ...activeMeta, folder: e.target.value })
                    }
                    className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                    Alt Text / Accessibility Label
                  </label>
                  <input
                    type="text"
                    value={activeMeta.altText}
                    onChange={(e) =>
                      setEditMeta({ ...activeMeta, altText: e.target.value })
                    }
                    className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                    Caption
                  </label>
                  <input
                    type="text"
                    value={activeMeta.caption}
                    onChange={(e) =>
                      setEditMeta({ ...activeMeta, caption: e.target.value })
                    }
                    className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="ui-press w-full py-2 text-xs font-medium bg-white text-[#060607] hover:bg-[#EAEAEA] transition-colors cursor-pointer"
                >
                  Save Asset Details
                </button>
              </form>

              <div className="pt-3 border-t border-white/10 space-y-2">
                <input
                  ref={replaceInputRef}
                  type="file"
                  accept="image/*,audio/*,video/*"
                  onChange={handleReplaceFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => replaceInputRef.current?.click()}
                  className="ui-press w-full inline-flex items-center justify-center gap-2 py-2 text-xs border border-white/15 text-[#EAEAEA] hover:border-white/40 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Replace File</span>
                </button>

                <AnimatePresence mode="wait" initial={false}>
                  {confirmDeleteId === selectedAsset.id ? (
                    <motion.div
                      key="confirm-delete"
                      initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: MOTION_DURATION.fast }}
                      className="p-2.5 border border-[#D92B2B] bg-[#190D0F] flex items-center justify-between gap-2"
                    >
                      <span className="text-[11px] text-white">Confirm delete?</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleDeleteAsset(selectedAsset.id)}
                          className="ui-press px-2.5 py-1 text-[11px] bg-[#D92B2B] text-white cursor-pointer"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="ui-press px-2 py-1 text-[11px] text-[#9898A2] hover:text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.button
                      key="trigger-delete"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: MOTION_DURATION.fast }}
                      type="button"
                      onClick={() => setConfirmDeleteId(selectedAsset.id)}
                      className="ui-press w-full inline-flex items-center justify-center gap-2 py-2 text-xs border border-white/10 text-[#F87171] hover:border-[#D92B2B] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Delete Asset</span>
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          ) : (
            <p className="text-xs text-[#9898A2]">
              Select any media file from the grid to inspect, rename, copy URL, replace, or delete.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
