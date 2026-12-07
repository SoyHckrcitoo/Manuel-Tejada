import { Film, Image as ImageIcon, Music2, Upload, X } from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import type { MediaAssetRecord, MediaCategory } from '../../shared/cmsTypes';
import { EditorialDialog } from '../ui/MotionPrimitives';
import { formatBytes } from './adminTypes';

interface MediaPickerModalProps {
  open: boolean;
  adminToken: string;
  media: MediaAssetRecord[];
  filterCategory?: MediaCategory | 'all';
  title?: string;
  onSelect: (asset: MediaAssetRecord) => void;
  onMediaUpdated: () => Promise<void> | void;
  onClose: () => void;
}

export function MediaPickerModal({
  open,
  adminToken,
  media,
  filterCategory = 'all',
  title = 'Select from Media Library',
  onSelect,
  onMediaUpdated,
  onClose,
}: MediaPickerModalProps) {
  const [category, setCategory] = useState<MediaCategory | 'all'>(filterCategory);
  const [search, setSearch] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return media.filter((m) => {
      if (category !== 'all' && m.category !== category) return false;
      if (q && !m.originalName.toLowerCase().includes(q) && !m.folder.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [media, category, search]);

  const acceptAttr =
    category === 'audio'
      ? 'audio/*'
      : category === 'video'
        ? 'video/*'
        : category === 'image'
          ? 'image/*'
          : 'image/*,audio/*,video/*';

  const handleDirectUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    setUploadError(null);
    try {
      const fd = new FormData();
      fd.append('folder', category === 'all' ? 'general' : category);
      for (let i = 0; i < files.length; i++) {
        fd.append('files', files[i]);
      }
      const res = await fetch('/api/admin/media/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: fd,
      });
      const data = (await res.json()) as {
        ok?: boolean;
        uploaded?: MediaAssetRecord[];
        error?: string;
      };
      if (!res.ok || !data.uploaded?.length) {
        setUploadError(data.error || 'Upload rejected.');
        return;
      }
      await onMediaUpdated();
      onSelect(data.uploaded[0]);
      onClose();
    } catch {
      setUploadError('Network error while uploading file.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <EditorialDialog
      open={open}
      onClose={onClose}
      ariaLabel={title}
      maxWidthClass="max-w-4xl"
    >
      <div className="max-h-[85vh] bg-[#0D0D10] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div>
            <p className="font-mono-tabular text-[11px] text-[#D92B2B]">
              Media Library Picker
            </p>
            <h2 className="font-display text-lg font-bold text-white">{title}</h2>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept={acceptAttr}
              onChange={handleDirectUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="ui-press inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{uploading ? 'Uploading...' : 'Upload New File'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close media picker"
              className="ui-press p-2 border border-white/15 text-[#9898A2] hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="px-5 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-[#060607]">
          <div className="flex items-center gap-1.5">
            {(['all', 'image', 'audio', 'video'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`ui-press px-3 py-1.5 text-xs font-mono-tabular border transition-colors cursor-pointer capitalize ${
                  category === cat
                    ? 'bg-white text-[#060607] border-white font-medium'
                    : 'bg-[#0D0D10] border-white/10 text-[#9898A2] hover:text-white'
                }`}
              >
                {cat === 'all' ? 'All Media' : `${cat}s`}
              </button>
            ))}
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search uploaded files..."
            className="bg-[#0D0D10] border border-white/15 px-3 py-1.5 text-xs text-white w-56"
          />
        </div>

        {uploadError && (
          <div className="px-5 py-2 bg-[#231012] border-b border-[#D92B2B]/40 text-xs text-[#F87171]">
            {uploadError}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5">
          {filtered.length === 0 ? (
            <div className="border border-dashed border-white/15 p-10 text-center">
              <p className="text-sm text-white mb-1">No matching media files yet.</p>
              <p className="text-xs text-[#9898A2]">
                Click &quot;Upload New File&quot; above to upload an image, audio sample, or video directly.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {filtered.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => {
                    onSelect(asset);
                    onClose();
                  }}
                  className="ui-press group text-left border border-white/10 bg-[#060607] hover:border-[#D92B2B] transition-colors cursor-pointer flex flex-col overflow-hidden"
                >
                  <div className="aspect-square w-full bg-[#0A0A0D] flex items-center justify-center overflow-hidden border-b border-white/10">
                    {asset.category === 'image' ? (
                      <img
                        src={asset.url}
                        alt={asset.altText || asset.originalName}
                        className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
                      />
                    ) : asset.category === 'audio' ? (
                      <div className="flex flex-col items-center gap-2 text-[#D92B2B] p-4">
                        <Music2 className="w-8 h-8" aria-hidden="true" />
                        <span className="font-mono-tabular text-[11px] text-[#9898A2]">
                          {asset.extension.toUpperCase()}
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-[#EAEAEA] p-4">
                        <Film className="w-8 h-8 text-[#D92B2B]" aria-hidden="true" />
                        <span className="font-mono-tabular text-[11px] text-[#9898A2]">
                          {asset.extension.toUpperCase()} Video
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="p-2.5 min-w-0">
                    <p className="text-xs font-medium text-white truncate flex items-center gap-1.5">
                      {asset.category === 'image' && <ImageIcon className="w-3 h-3 shrink-0 text-[#9898A2]" />}
                      <span className="truncate">{asset.originalName}</span>
                    </p>
                    <p className="font-mono-tabular text-[11px] text-[#767680] mt-0.5 truncate">
                      {formatBytes(asset.sizeBytes)}
                      {asset.width && asset.height ? ` · ${asset.width}x${asset.height}` : ''}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </EditorialDialog>
  );
}
