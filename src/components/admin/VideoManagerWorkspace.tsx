import {
  Check,
  Eye,
  EyeOff,
  Film,
  Home,
  Image as ImageIcon,
  Play,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import React, { useState } from 'react';
import type { MediaAssetRecord } from '../../shared/cmsTypes';
import { MOTION_DURATION, MOTION_EASE, MOTION_SPRING } from '../../shared/motionSystem';
import type { VideoItem } from '../../shared/types';
import { ArtworkImage } from '../ArtworkImage';
import { EditorialDialog } from '../ui/MotionPrimitives';
import { MediaPickerModal } from './MediaPickerModal';

interface VideoManagerWorkspaceProps {
  adminToken: string;
  videos: VideoItem[];
  media: MediaAssetRecord[];
  onRefresh: () => Promise<void>;
  onCatalogUpdated: () => void;
  onMessage: (msg: string) => void;
}

export function VideoManagerWorkspace({
  adminToken,
  videos,
  media,
  onRefresh,
  onCatalogUpdated,
  onMessage,
}: VideoManagerWorkspaceProps) {
  const [sourceMode, setSourceMode] = useState<'youtube' | 'vimeo' | 'uploaded'>(
    'youtube',
  );
  const [form, setForm] = useState({
    title: '',
    urlOrId: '',
    publishedAt: new Date().toISOString().slice(0, 10),
    category: 'Visual',
    thumbnailUrl: '',
    description: '',
    verificationNote: 'Curated in Admin Studio',
    isFeatured: false,
    isPublished: true,
    showOnHome: true,
  });

  const [editingVideo, setEditingVideo] = useState<VideoItem | null>(null);
  const [previewVideo, setPreviewVideo] = useState<VideoItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pickerCtx, setPickerCtx] = useState<
    null | { category: 'video' | 'image'; target: 'newUrl' | 'newThumb' | 'editThumb' }
  >(null);
  const prefersReduced = Boolean(useReducedMotion());

  const afterMutation = async (msg: string) => {
    onMessage(msg);
    await onRefresh();
    onCatalogUpdated();
  };

  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/videos', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        ...form,
        sourceType: sourceMode,
      }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok) {
      onMessage(data.error || 'Could not add video.');
      return;
    }
    setForm({
      title: '',
      urlOrId: '',
      publishedAt: new Date().toISOString().slice(0, 10),
      category: 'Visual',
      thumbnailUrl: '',
      description: '',
      verificationNote: 'Curated in Admin Studio',
      isFeatured: false,
      isPublished: true,
      showOnHome: true,
    });
    await afterMutation('Video saved to archive.');
  };

  const handlePatchVideo = async (
    id: string,
    payload: Record<string, unknown>,
    msg: string,
  ) => {
    const res = await fetch(`/api/admin/videos/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok) {
      onMessage(data.error || 'Update failed.');
      return;
    }
    await afterMutation(msg);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVideo) return;
    await handlePatchVideo(
      editingVideo.id,
      {
        title: editingVideo.title,
        description: editingVideo.description,
        category: editingVideo.category || 'Visual',
        thumbnailUrl: editingVideo.thumbnailUrl,
        isFeatured: Boolean(editingVideo.isFeatured),
        isPublished: editingVideo.isPublished !== false,
        showOnHome: editingVideo.showOnHome !== false,
      },
      `Updated video "${editingVideo.title}".`,
    );
    setEditingVideo(null);
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/admin/videos/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    setConfirmDeleteId(null);
    await afterMutation('Video deleted from archive.');
  };

  return (
    <div className="space-y-6">
      <div className="border border-white/15 bg-[#0D0D10] p-5">
        <p className="font-mono-tabular text-xs text-[#D92B2B] mb-1">
          Audiovisual Manager
        </p>
        <h2 className="font-display text-2xl font-bold text-white">
          Music Videos, Live Films &amp; Uploaded Clips
        </h2>
        <p className="text-xs text-[#9898A2] mt-1">
          Publish YouTube/Vimeo embeds or native MP4/WebM videos uploaded to your Media
          Library, with homepage placement, thumbnails, and featured spotlight controls.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Add Video Form */}
        <form
          onSubmit={handleAddVideo}
          className="lg:col-span-5 border border-white/15 bg-[#0D0D10] p-6 space-y-4"
        >
          <h3 className="font-display text-lg font-bold text-white">
            Add Music Video or Clip
          </h3>

          {/* Source Type Tabs */}
          <div className="grid grid-cols-3 border border-white/15 bg-[#060607]">
            {(
              [
                { id: 'youtube', label: 'YouTube' },
                { id: 'vimeo', label: 'Vimeo' },
                { id: 'uploaded', label: 'Upload MP4/WebM' },
              ] as const
            ).map((tab) => {
              const active = sourceMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSourceMode(tab.id);
                    setForm((p) => ({ ...p, urlOrId: '' }));
                  }}
                  className={`ui-press relative py-2 text-xs font-mono-tabular cursor-pointer transition-colors ${
                    active
                      ? 'text-white font-medium'
                      : 'text-[#9898A2] hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="video-source-tab"
                      transition={prefersReduced ? { duration: 0 } : MOTION_SPRING.snappy}
                      aria-hidden="true"
                      className="absolute inset-0 bg-[#D92B2B]"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <input
            type="text"
            required
            placeholder="Video Title *"
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
          />

          {sourceMode === 'uploaded' ? (
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  required
                  placeholder="/uploads/video/... (Pick or upload from Library)"
                  value={form.urlOrId}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, urlOrId: e.target.value }))
                  }
                  className="flex-1 bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() =>
                    setPickerCtx({ category: 'video', target: 'newUrl' })
                  }
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs bg-[#18181D] border border-white/15 text-white hover:border-[#D92B2B] cursor-pointer shrink-0"
                >
                  <Film className="w-3.5 h-3.5 text-[#D92B2B]" aria-hidden="true" />
                  <span>Select Video</span>
                </button>
              </div>
              <p className="text-[11px] text-[#767680]">
                Uploaded files must originate in `/uploads/video/` via Media Library.
              </p>
            </div>
          ) : (
            <input
              type="text"
              required
              placeholder={
                sourceMode === 'youtube'
                  ? 'YouTube URL or 11-char Video ID'
                  : 'Vimeo URL or numeric ID'
              }
              value={form.urlOrId}
              onChange={(e) =>
                setForm((p) => ({ ...p, urlOrId: e.target.value }))
              }
              className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
            />
          )}

          <div className="grid grid-cols-2 gap-3">
            <select
              value={form.category}
              onChange={(e) =>
                setForm((p) => ({ ...p, category: e.target.value }))
              }
              className="bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
            >
              <option value="Visual">Official Visual</option>
              <option value="Live">Live Set</option>
              <option value="Studio Session">Studio Session</option>
              <option value="Visualizer">Audio Visualizer</option>
            </select>
            <input
              type="date"
              value={form.publishedAt}
              onChange={(e) =>
                setForm((p) => ({ ...p, publishedAt: e.target.value }))
              }
              className="bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Custom thumbnail URL (optional)"
              value={form.thumbnailUrl}
              onChange={(e) =>
                setForm((p) => ({ ...p, thumbnailUrl: e.target.value }))
              }
              className="flex-1 bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
            />
            <button
              type="button"
              onClick={() =>
                setPickerCtx({ category: 'image', target: 'newThumb' })
              }
              className="inline-flex items-center gap-1 px-3 py-2 text-xs bg-[#18181D] border border-white/15 text-white hover:border-[#D92B2B] cursor-pointer shrink-0"
            >
              <ImageIcon className="w-3.5 h-3.5 text-[#D92B2B]" aria-hidden="true" />
              <span>Thumb</span>
            </button>
          </div>

          <textarea
            rows={2}
            placeholder="Video notes / credits..."
            value={form.description}
            onChange={(e) =>
              setForm((p) => ({ ...p, description: e.target.value }))
            }
            className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
          />

          <div className="flex flex-wrap gap-4 text-xs text-[#EAEAEA]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) =>
                  setForm((p) => ({ ...p, isPublished: e.target.checked }))
                }
              />
              <span>Published</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.showOnHome}
                onChange={(e) =>
                  setForm((p) => ({ ...p, showOnHome: e.target.checked }))
                }
              />
              <span>Show on Homepage</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) =>
                  setForm((p) => ({ ...p, isFeatured: e.target.checked }))
                }
              />
              <span>Featured Spotlight</span>
            </label>
          </div>

          <button
            type="submit"
            className="ui-press w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Video to Archive</span>
          </button>
        </form>

        {/* Right List */}
        <div className="lg:col-span-7 space-y-4">
          {videos.length === 0 ? (
            <div className="border border-white/15 bg-[#0D0D10] p-10 text-center">
              <p className="text-sm text-white">No videos saved yet.</p>
            </div>
          ) : (
            videos.map((v) => {
              const isEditing = editingVideo?.id === v.id;
              return (
                <div
                  key={v.id}
                  className="border border-white/15 bg-[#0D0D10] p-4 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="w-full sm:w-44 aspect-video bg-[#060607] border border-white/15 overflow-hidden shrink-0 relative">
                      <ArtworkImage
                        src={v.thumbnailUrl}
                        alt={v.title}
                        title={v.title}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setPreviewVideo(v)}
                        aria-label={`Preview ${v.title}`}
                        className="absolute inset-0 bg-black/45 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center text-white cursor-pointer"
                      >
                        <Play className="w-6 h-6 fill-white" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-tabular text-[11px] text-[#D92B2B] uppercase">
                          {v.sourceType} · {v.category || 'Visual'} · {v.publishedAt}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewVideo(v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] border border-white/15 text-white hover:border-white cursor-pointer"
                          >
                            <Play className="w-3 h-3" aria-hidden="true" />
                            <span>Play</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setEditingVideo(isEditing ? null : { ...v })
                            }
                            className="px-2.5 py-1 text-[11px] border border-white/15 text-white hover:border-white cursor-pointer"
                          >
                            {isEditing ? 'Close' : 'Edit'}
                          </button>
                        </div>
                      </div>

                      <h4 className="font-display text-base font-bold text-white truncate">
                        {v.title}
                      </h4>
                      <p className="text-xs text-[#9898A2] line-clamp-2">
                        {v.description || v.embedUrl}
                      </p>

                      {/* Visibility / Placement Toggles */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            handlePatchVideo(
                              v.id,
                              { isPublished: v.isPublished === false },
                              'Updated video publish state.',
                            )
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] border cursor-pointer ${
                            v.isPublished !== false
                              ? 'border-emerald-500/40 text-emerald-400'
                              : 'border-amber-500/40 text-amber-400'
                          }`}
                        >
                          {v.isPublished !== false ? (
                            <Eye className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <EyeOff className="w-3 h-3" aria-hidden="true" />
                          )}
                          <span>
                            {v.isPublished !== false ? 'Published' : 'Hidden'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handlePatchVideo(
                              v.id,
                              { showOnHome: v.showOnHome === false },
                              'Updated homepage visibility.',
                            )
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] border cursor-pointer ${
                            v.showOnHome !== false
                              ? 'border-white/30 text-white'
                              : 'border-white/10 text-[#767680]'
                          }`}
                        >
                          <Home className="w-3 h-3" aria-hidden="true" />
                          <span>
                            {v.showOnHome !== false ? 'On Home' : 'Off Home'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handlePatchVideo(
                              v.id,
                              { isFeatured: !v.isFeatured },
                              'Updated featured video spotlight.',
                            )
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] border cursor-pointer ${
                            v.isFeatured
                              ? 'bg-[#D92B2B] border-[#D92B2B] text-white'
                              : 'border-white/10 text-[#9898A2]'
                          }`}
                        >
                          <Star className="w-3 h-3" aria-hidden="true" />
                          <span>{v.isFeatured ? 'Featured' : 'Feature'}</span>
                        </button>

                        {confirmDeleteId === v.id ? (
                          <div className="flex items-center gap-1.5 ml-auto text-[11px]">
                            <button
                              type="button"
                              onClick={() => handleDelete(v.id)}
                              className="px-2.5 py-1 bg-[#D92B2B] text-white cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 border border-white/15 text-[#9898A2] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(v.id)}
                            aria-label={`Delete ${v.title}`}
                            className="ml-auto p-1.5 text-[#9898A2] hover:text-[#F87171] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Inline Edit Form */}
                  <AnimatePresence initial={false}>
                    {isEditing && editingVideo && (
                      <motion.form
                        initial={prefersReduced ? { opacity: 1 } : { opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={prefersReduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASE.expoOut }}
                        onSubmit={handleSaveEdit}
                        className="pt-4 border-t border-white/10 space-y-3 overflow-hidden"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            required
                            value={editingVideo.title}
                            onChange={(e) =>
                              setEditingVideo({
                                ...editingVideo,
                                title: e.target.value,
                              })
                            }
                            className="bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                          />
                          <input
                            type="text"
                            value={editingVideo.category || ''}
                            onChange={(e) =>
                              setEditingVideo({
                                ...editingVideo,
                                category: e.target.value,
                              })
                            }
                            placeholder="Category"
                            className="bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editingVideo.thumbnailUrl}
                            onChange={(e) =>
                              setEditingVideo({
                                ...editingVideo,
                                thumbnailUrl: e.target.value,
                              })
                            }
                            className="flex-1 bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setPickerCtx({
                                category: 'image',
                                target: 'editThumb',
                              })
                            }
                            className="ui-press px-3 py-2 text-xs bg-[#18181D] border border-white/15 text-white hover:border-[#D92B2B] cursor-pointer"
                          >
                            Pick Thumb
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          value={editingVideo.description}
                          onChange={(e) =>
                            setEditingVideo({
                              ...editingVideo,
                              description: e.target.value,
                            })
                          }
                          className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                        />
                        <button
                          type="submit"
                          className="ui-press inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-white text-[#060607] hover:bg-[#EAEAEA] cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Save Video Details</span>
                        </button>
                      </motion.form>
                    )}
                  </AnimatePresence>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Inline Video Player Preview Modal */}
      <EditorialDialog
        open={Boolean(previewVideo)}
        onClose={() => setPreviewVideo(null)}
        ariaLabel={previewVideo ? `Previewing ${previewVideo.title}` : 'Video preview'}
        maxWidthClass="max-w-4xl"
      >
        {previewVideo && (
          <div className="bg-[#0D0D10] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
              <p className="font-display text-base font-bold text-white truncate">
                {previewVideo.title}
              </p>
              <button
                type="button"
                onClick={() => setPreviewVideo(null)}
                aria-label="Close video preview"
                className="ui-press p-1.5 text-[#9898A2] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="aspect-video bg-black">
              {previewVideo.sourceType === 'uploaded' ? (
                <video
                  src={previewVideo.embedUrl}
                  poster={previewVideo.thumbnailUrl}
                  controls
                  autoPlay
                  playsInline
                  className="w-full h-full object-contain"
                />
              ) : (
                <iframe
                  title={previewVideo.title}
                  src={previewVideo.embedUrl}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              )}
            </div>
          </div>
        )}
      </EditorialDialog>

      <MediaPickerModal
        key={pickerCtx ? `vpicker-${pickerCtx.category}` : 'vpicker-closed'}
        open={Boolean(pickerCtx)}
        adminToken={adminToken}
        media={media}
        filterCategory={pickerCtx?.category || 'all'}
        title={
          pickerCtx?.category === 'video'
            ? 'Select or Upload Video File (MP4/WebM/MOV)'
            : 'Select Video Poster Image'
        }
        onMediaUpdated={onRefresh}
        onSelect={(asset) => {
          if (!pickerCtx) return;
          if (pickerCtx.target === 'newUrl') {
            setForm((p) => ({ ...p, urlOrId: asset.url }));
          } else if (pickerCtx.target === 'newThumb') {
            setForm((p) => ({ ...p, thumbnailUrl: asset.url }));
          } else if (pickerCtx.target === 'editThumb' && editingVideo) {
            setEditingVideo({ ...editingVideo, thumbnailUrl: asset.url });
          }
          setPickerCtx(null);
        }}
        onClose={() => setPickerCtx(null)}
      />
    </div>
  );
}
