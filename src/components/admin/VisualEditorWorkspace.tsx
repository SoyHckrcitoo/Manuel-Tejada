import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Image as ImageIcon,
  Layers,
  Monitor,
  Plus,
  Redo2,
  Save,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Undo2,
  UploadCloud,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MOTION_DURATION, MOTION_EASE, MOTION_SPRING } from '../../shared/motionSystem';
import {
  addSectionToPage,
  cloneCmsState,
  deleteSectionFromPage,
  duplicateSectionInPage,
  makeSection,
  reorderSectionsInPage,
  updateSectionInPage,
} from '../../shared/cmsLogic';
import type {
  CmsEntranceAnimation,
  CmsLayoutVariant,
  CmsSection,
  CmsSectionKind,
  CmsThemeTokens,
  MediaAssetRecord,
  SiteCmsState,
} from '../../shared/cmsTypes';
import type { PublicCatalogResponse } from '../../shared/types';
import {
  CmsSectionRenderer,
  type PreviewDevice,
} from '../CmsSectionRenderer';
import { MediaPickerModal } from './MediaPickerModal';

interface VisualEditorWorkspaceProps {
  adminToken: string;
  draftCms: SiteCmsState;
  updatedAt: string;
  publishedAt: string;
  catalog: PublicCatalogResponse;
  media: MediaAssetRecord[];
  initialPageId?: string;
  onDraftChange: (nextDraft: SiteCmsState) => void;
  onOverviewRefresh: () => Promise<void>;
  onCatalogUpdated: () => void;
  onSwitchToAi: () => void;
  onMessage: (msg: string) => void;
}

type InspectorTab = 'content' | 'style' | 'motion' | 'responsive' | 'theme';

export function VisualEditorWorkspace({
  adminToken,
  draftCms,
  updatedAt,
  publishedAt,
  catalog,
  media,
  initialPageId,
  onDraftChange,
  onOverviewRefresh,
  onCatalogUpdated,
  onSwitchToAi,
  onMessage,
}: VisualEditorWorkspaceProps) {
  const [selectedPageId, setSelectedPageId] = useState<string>(
    initialPageId || draftCms.pages[0]?.id || 'page-home',
  );
  const [selectedSectionId, setSelectedSectionId] = useState<string>(
    draftCms.pages[0]?.sections[0]?.id || '',
  );
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('content');
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>('desktop');
  const [saveState, setSaveState] = useState<
    'saved' | 'dirty' | 'saving' | 'error'
  >('saved');
  const [publishing, setPublishing] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [addKind, setAddKind] = useState<CmsSectionKind>('custom-editorial');
  const prefersReduced = Boolean(useReducedMotion());

  // Undo / Redo stacks
  const [undoStack, setUndoStack] = useState<SiteCmsState[]>([]);
  const [redoStack, setRedoStack] = useState<SiteCmsState[]>([]);

  // Media picker modal target
  const [mediaTarget, setMediaTarget] = useState<
    null | { field: 'mediaUrl' | 'secondaryMediaUrl' | 'galleryAppend' }
  >(null);

  const debounceTimerRef = useRef<number | null>(null);
  const latestDraftRef = useRef<SiteCmsState>(draftCms);
  latestDraftRef.current = draftCms;

  useEffect(() => {
    if (
      initialPageId &&
      draftCms.pages.some((p) => p.id === initialPageId)
    ) {
      setSelectedPageId(initialPageId);
    }
  }, [initialPageId, draftCms.pages]);

  const activePage = useMemo(
    () =>
      draftCms.pages.find((p) => p.id === selectedPageId) ?? draftCms.pages[0],
    [draftCms.pages, selectedPageId],
  );

  useEffect(() => {
    if (
      activePage &&
      !activePage.sections.some((s) => s.id === selectedSectionId)
    ) {
      setSelectedSectionId(activePage.sections[0]?.id || '');
    }
  }, [activePage, selectedSectionId]);

  const selectedSection = useMemo(
    () => activePage?.sections.find((s) => s.id === selectedSectionId) ?? null,
    [activePage, selectedSectionId],
  );

  const persistDraft = useCallback(
    async (draftToSave: SiteCmsState) => {
      setSaveState('saving');
      try {
        const res = await fetch('/api/admin/cms/draft', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ draft: draftToSave }),
        });
        if (!res.ok) {
          setSaveState('error');
          return false;
        }
        setSaveState('saved');
        return true;
      } catch {
        setSaveState('error');
        return false;
      }
    },
    [adminToken],
  );

  const commitDraftEdit = useCallback(
    (nextDraft: SiteCmsState, recordUndo = true) => {
      if (recordUndo) {
        setUndoStack((prev) => [...prev.slice(-29), cloneCmsState(latestDraftRef.current)]);
        setRedoStack([]);
      }
      onDraftChange(nextDraft);
      setSaveState('dirty');
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        void persistDraft(nextDraft);
      }, 850);
    },
    [onDraftChange, persistDraft],
  );

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, cloneCmsState(draftCms)]);
    commitDraftEdit(prev, false);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, cloneCmsState(draftCms)]);
    commitDraftEdit(next, false);
  };

  const handleManualSaveDraft = async () => {
    if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
    const ok = await persistDraft(draftCms);
    onMessage(
      ok
        ? 'Draft saved to persistent SQLite CMS.'
        : 'Could not save draft — check URLs or fields.',
    );
  };

  const handlePublishLive = async () => {
    if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
    setPublishing(true);
    try {
      const res = await fetch('/api/admin/cms/publish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          draft: draftCms,
          summary: `Published edits on ${activePage?.title || 'site'} via Visual Editor`,
          source: 'manual',
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        version?: { versionNumber: number };
      };
      if (!res.ok) {
        onMessage(data.error || 'Publish failed.');
        return;
      }
      setSaveState('saved');
      onMessage(
        `Live website updated cleanly (Snapshot v${data.version?.versionNumber ?? '?'}).`,
      );
      onCatalogUpdated();
      await onOverviewRefresh();
    } catch {
      onMessage('Network error while publishing changes.');
    } finally {
      setPublishing(false);
    }
  };

  const handleAddSection = () => {
    if (!activePage) return;
    const suffix = Date.now().toString(36).slice(-5);
    const newId = `sec-${addKind}-${suffix}`;
    const presetMap: Record<
      CmsSectionKind,
      Partial<CmsSection> & { name: string }
    > = {
      'custom-editorial': {
        name: 'Editorial Feature',
        kicker: 'Studio Note',
        heading: 'Custom Editorial Statement',
        subheading: 'Curated section crafted in the Visual Editor.',
        body: 'Sculpted analog textures, atmospheric depth, and live narrative.',
        primaryButton: { label: 'Explore Releases', href: '#archive', visible: true },
      },
      'custom-video-spotlight': {
        name: 'Video Spotlight',
        kicker: 'Visual Premiere',
        heading: catalog.videos[0]?.title || 'Studio Performance Visual',
        subheading: catalog.videos[0]?.description || 'Featured audiovisual film.',
        featuredVideoId: catalog.videos[0]?.id,
        mediaUrl: catalog.videos[0]?.thumbnailUrl || '',
        primaryButton: { label: 'Play Video', href: '#audiovisual', visible: true },
      },
      'custom-gallery': {
        name: 'Visual Gallery',
        kicker: 'Selected Frames',
        heading: 'Studio Archive Plates',
        galleryMediaUrls: media
          .filter((m) => m.category === 'image')
          .slice(0, 3)
          .map((m) => m.url),
      },
      'custom-cta': {
        name: 'Call To Action',
        kicker: 'Direct Link',
        heading: 'Listen & Experience the Archive',
        subheading: 'Launch 15-second audio previews or enter the 3D installation.',
        primaryButton: { label: 'Enter 3D Space', href: '#space-3d', visible: true },
      },
      hero: { name: 'Hero Stage' },
      'latest-release': { name: 'Featured Release' },
      'music-grid': { name: 'Selected Discography' },
      timeline: { name: 'Release Timeline' },
      previews: { name: '15s Listening Room' },
      audiovisual: { name: 'Audiovisual Works' },
      'visual-lab': { name: 'Visual Laboratory' },
      'space-3d': { name: 'Spatial 3D Space' },
      'visual-archive': { name: 'Visual Archive' },
      'news-identity': { name: 'Dispatches & Bio' },
      archive: { name: 'Discography Archive' },
      contact: { name: 'Studio Contact' },
    };

    const nextSection = makeSection({
      id: newId,
      kind: addKind,
      ...presetMap[addKind],
    });
    const nextDraft = addSectionToPage(
      draftCms,
      activePage.id,
      nextSection,
      selectedSectionId || undefined,
    );
    commitDraftEdit(nextDraft);
    setSelectedSectionId(newId);
    onMessage(`Added "${nextSection.name}" to ${activePage.title}.`);
  };

  const patchSelectedSection = (patch: Partial<CmsSection>) => {
    if (!activePage || !selectedSection) return;
    const next = updateSectionInPage(
      draftCms,
      activePage.id,
      selectedSection.id,
      patch,
    );
    commitDraftEdit(next);
  };

  const patchTheme = (patch: Partial<CmsThemeTokens>) => {
    const next = cloneCmsState(draftCms);
    next.themeTokens = { ...next.themeTokens, ...patch };
    commitDraftEdit(next);
  };

  const previewCatalog = useMemo<PublicCatalogResponse>(
    () => ({ ...catalog, cms: draftCms }),
    [catalog, draftCms],
  );

  return (
    <div className="space-y-4">
      {/* Top Editor Action Bar */}
      <div className="border border-white/15 bg-[#0D0D10] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-tabular text-xs text-white px-2.5 py-1 bg-[#060607] border border-white/10">
            {saveState === 'saving'
              ? 'Autosaving...'
              : saveState === 'dirty'
                ? 'Unsaved edits'
                : saveState === 'error'
                  ? 'Save failed'
                  : 'Saved to Draft'}
          </span>

          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            title="Undo last edit"
            className="ui-press inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-white/15 text-[#EAEAEA] hover:border-white/40 transition-colors cursor-pointer disabled:opacity-35"
          >
            <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Undo</span>
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title="Redo edit"
            className="ui-press inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-white/15 text-[#EAEAEA] hover:border-white/40 transition-colors cursor-pointer disabled:opacity-35"
          >
            <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Redo</span>
          </button>

          <button
            type="button"
            onClick={onSwitchToAi}
            className="ui-press inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[#D92B2B]/50 text-[#EAEAEA] hover:border-[#D92B2B] hover:text-white transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#D92B2B]" aria-hidden="true" />
            <span>Switch to AI Editor</span>
          </button>
        </div>

        {/* Viewport Switcher */}
        <div
          role="group"
          aria-label="Preview viewport"
          className="flex items-center border border-white/15 bg-[#060607]"
        >
          {(
            [
              { id: 'desktop', label: 'Desktop', icon: Monitor },
              { id: 'tablet', label: 'Tablet', icon: Tablet },
              { id: 'mobile', label: 'Mobile', icon: Smartphone },
            ] as const
          ).map((vp) => {
            const Icon = vp.icon;
            const active = previewDevice === vp.id;
            return (
              <button
                key={vp.id}
                type="button"
                onClick={() => setPreviewDevice(vp.id)}
                className={`ui-press relative inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer transition-colors ${
                  active
                    ? 'text-[#060607] font-medium'
                    : 'text-[#9898A2] hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="visual-editor-viewport-pill"
                    transition={prefersReduced ? { duration: 0 } : MOTION_SPRING.snappy}
                    aria-hidden="true"
                    className="absolute inset-0 bg-white"
                  />
                )}
                <Icon className="relative z-10 w-3.5 h-3.5" aria-hidden="true" />
                <span className="relative z-10 hidden sm:inline">{vp.label}</span>
              </button>
            );
          })}
        </div>

        {/* Save / Publish Actions */}
        <div className="flex items-center gap-2">
          <span className="hidden xl:inline font-mono-tabular text-[11px] text-[#767680]">
            Draft: {updatedAt ? new Date(updatedAt).toLocaleTimeString() : 'Now'} · Live:{' '}
            {publishedAt ? new Date(publishedAt).toLocaleTimeString() : 'Seeded'}
          </span>
          <button
            type="button"
            onClick={handleManualSaveDraft}
            className="ui-press inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-white/15 text-white hover:border-white/40 transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Save Draft</span>
          </button>
          <button
            type="button"
            disabled={publishing}
            onClick={handlePublishLive}
            className="ui-press inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] transition-colors cursor-pointer disabled:opacity-50"
          >
            <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{publishing ? 'Publishing...' : 'Publish Live'}</span>
          </button>
        </div>
      </div>

      {/* 3-Column Studio Workbench */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT PANEL: Page Selector + Section Stack */}
        <aside className="xl:col-span-3 border border-white/15 bg-[#0D0D10] flex flex-col max-h-[820px]">
          <div className="p-3.5 border-b border-white/10 space-y-2">
            <label
              htmlFor="visual-editor-page-select"
              className="block font-mono-tabular text-[11px] text-[#9898A2] uppercase"
            >
              Editing Page
            </label>
            <select
              id="visual-editor-page-select"
              value={activePage?.id || ''}
              onChange={(e) => setSelectedPageId(e.target.value)}
              className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
            >
              {draftCms.pages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.slug === 'home' ? '/' : `#page/${p.slug}`}) ·{' '}
                  {p.status}
                </option>
              ))}
            </select>
          </div>

          <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between">
            <span className="font-mono-tabular text-[11px] text-[#9898A2] flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#D92B2B]" aria-hidden="true" />
              <span>Sections ({activePage?.sections.length ?? 0})</span>
            </span>
            <span className="font-mono-tabular text-[10px] text-[#767680]">
              Drag or use arrows
            </span>
          </div>

          <div
            data-lenis-prevent
            className="flex-1 overflow-y-auto divide-y divide-white/10"
          >
            {activePage?.sections.map((sec, idx) => {
              const isSelected = sec.id === selectedSection?.id;
              return (
                <div
                  key={sec.id}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIndex !== null && dragIndex !== idx && activePage) {
                      commitDraftEdit(
                        reorderSectionsInPage(
                          draftCms,
                          activePage.id,
                          dragIndex,
                          idx,
                        ),
                      );
                    }
                    setDragIndex(null);
                  }}
                  onClick={() => setSelectedSectionId(sec.id)}
                  className={`p-3 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#191114] border-l-2 border-l-[#D92B2B]'
                      : 'hover:bg-[#131318]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <GripVertical
                        className="w-3.5 h-3.5 text-[#767680] shrink-0"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-medium truncate ${
                            sec.visible ? 'text-white' : 'text-[#767680] line-through'
                          }`}
                        >
                          {sec.name}
                        </p>
                        <p className="font-mono-tabular text-[10px] text-[#767680] truncate">
                          {sec.kind} · {sec.layoutVariant}
                        </p>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        aria-label={`Move ${sec.name} up`}
                        disabled={idx === 0}
                        onClick={() =>
                          activePage &&
                          commitDraftEdit(
                            reorderSectionsInPage(
                              draftCms,
                              activePage.id,
                              idx,
                              idx - 1,
                            ),
                          )
                        }
                        className="p-1 text-[#9898A2] hover:text-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${sec.name} down`}
                        disabled={idx === activePage.sections.length - 1}
                        onClick={() =>
                          activePage &&
                          commitDraftEdit(
                            reorderSectionsInPage(
                              draftCms,
                              activePage.id,
                              idx,
                              idx + 1,
                            ),
                          )
                        }
                        className="p-1 text-[#9898A2] hover:text-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={sec.visible ? `Hide ${sec.name}` : `Show ${sec.name}`}
                        onClick={() =>
                          activePage &&
                          commitDraftEdit(
                            updateSectionInPage(draftCms, activePage.id, sec.id, {
                              visible: !sec.visible,
                            }),
                          )
                        }
                        className="p-1 text-[#9898A2] hover:text-white cursor-pointer"
                      >
                        {sec.visible ? (
                          <Eye className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          <EyeOff className="w-3 h-3 text-amber-400" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label={`Duplicate ${sec.name}`}
                        onClick={() => {
                          if (!activePage) return;
                          const copyId = `sec-copy-${Date.now().toString(36).slice(-5)}`;
                          commitDraftEdit(
                            duplicateSectionInPage(
                              draftCms,
                              activePage.id,
                              sec.id,
                              copyId,
                            ),
                          );
                          setSelectedSectionId(copyId);
                        }}
                        className="p-1 text-[#9898A2] hover:text-white cursor-pointer"
                      >
                        <Copy className="w-3 h-3" aria-hidden="true" />
                      </button>
                      {activePage.sections.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Delete ${sec.name}`}
                          onClick={() => setConfirmDeleteId(sec.id)}
                          className="p-1 text-[#9898A2] hover:text-[#F87171] cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  <AnimatePresence initial={false}>
                    {confirmDeleteId === sec.id && (
                      <motion.div
                        initial={prefersReduced ? { opacity: 1 } : { opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={prefersReduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASE.expoOut }}
                        onClick={(e) => e.stopPropagation()}
                        className="mt-2 pt-2 border-t border-[#D92B2B]/40 flex items-center justify-between gap-2 text-[11px] overflow-hidden"
                      >
                        <span className="text-[#F87171]">Remove section?</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (!activePage) return;
                              commitDraftEdit(
                                deleteSectionFromPage(
                                  draftCms,
                                  activePage.id,
                                  sec.id,
                                ),
                              );
                              setConfirmDeleteId(null);
                            }}
                            className="ui-press px-2 py-0.5 bg-[#D92B2B] text-white cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="ui-press px-2 py-0.5 border border-white/15 text-[#9898A2] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>

          {/* Add New Section Bar */}
          <div className="p-3 border-t border-white/10 bg-[#060607] space-y-2">
            <label
              htmlFor="add-section-kind-select"
              className="block font-mono-tabular text-[11px] text-[#9898A2]"
            >
              Add New Section
            </label>
            <div className="flex items-center gap-2">
              <select
                id="add-section-kind-select"
                value={addKind}
                onChange={(e) => setAddKind(e.target.value as CmsSectionKind)}
                className="flex-1 bg-[#0D0D10] border border-white/15 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="custom-editorial">Editorial Text &amp; Media</option>
                <option value="custom-video-spotlight">Video Spotlight</option>
                <option value="custom-gallery">Photo / Plate Gallery</option>
                <option value="custom-cta">Call To Action Banner</option>
              </select>
              <button
                type="button"
                onClick={handleAddSection}
                className="ui-press inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white text-[#060607] hover:bg-[#EAEAEA] transition-colors cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add</span>
              </button>
            </div>
          </div>
        </aside>

        {/* CENTER PANEL: Live Interactive Viewport Preview */}
        <div className="xl:col-span-6 border border-white/15 bg-[#040405] flex flex-col h-[820px]">
          <div className="px-4 py-2.5 border-b border-white/10 bg-[#0D0D10] flex items-center justify-between text-xs">
            <span className="font-mono-tabular text-[#9898A2]">
              Interactive Live Canvas · Click any section to inspect
            </span>
            <span className="font-mono-tabular text-[11px] text-[#D92B2B]">
              {previewDevice.toUpperCase()} VIEWPORT
            </span>
          </div>

          <div
            data-lenis-prevent
            className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-5 bg-[#040405]"
          >
            <div
              style={{
                backgroundColor: draftCms.themeTokens.canvasBg || '#060607',
                color: draftCms.themeTokens.textColor || '#EAEAEA',
              }}
              className={`mx-auto border border-white/15 overflow-hidden transition-all duration-300 ${
                previewDevice === 'mobile'
                  ? 'max-w-[390px]'
                  : previewDevice === 'tablet'
                    ? 'max-w-[768px]'
                    : 'w-full'
              }`}
            >
              {activePage && (
                <CmsSectionRenderer
                  sections={activePage.sections}
                  catalog={previewCatalog}
                  hasLatestTrack={false}
                  onPlayLatest={() => {}}
                  onEnter3DSpace={() => {}}
                  onInspectRelease={() => {}}
                  mount3D={false}
                  onLoad3D={() => {}}
                  previewMode
                  previewDevice={previewDevice}
                  selectedSectionId={selectedSection?.id || null}
                  onSelectSection={(secId) => setSelectedSectionId(secId)}
                />
              )}
            </div>
          </div>
        </div>

        {/* RIGHT PANEL: Contextual Inspector */}
        <aside className="xl:col-span-3 border border-white/15 bg-[#0D0D10] flex flex-col max-h-[820px]">
          <div
            role="tablist"
            aria-label="Inspector sections"
            className="grid grid-cols-5 border-b border-white/10 bg-[#060607]"
          >
            {(
              [
                { id: 'content', label: 'Copy' },
                { id: 'style', label: 'Style' },
                { id: 'motion', label: 'Motion' },
                { id: 'responsive', label: 'Device' },
                { id: 'theme', label: 'Theme' },
              ] as const
            ).map((t) => {
              const active = inspectorTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setInspectorTab(t.id)}
                  className={`ui-press relative py-2.5 text-[11px] font-mono-tabular cursor-pointer transition-colors ${
                    active
                      ? 'text-white bg-[#0D0D10]'
                      : 'text-[#9898A2] hover:text-white'
                  }`}
                >
                  <span className="relative z-10">{t.label}</span>
                  {active && (
                    <motion.span
                      layoutId="visual-editor-inspector-tab"
                      transition={prefersReduced ? { duration: 0 } : MOTION_SPRING.snappy}
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-[#D92B2B]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div
            data-lenis-prevent
            className="flex-1 overflow-y-auto p-4 space-y-4 text-xs"
          >
            {inspectorTab === 'theme' ? (
              <div className="space-y-4">
                <p className="font-mono-tabular text-[11px] text-[#D92B2B] uppercase">
                  Global Design Tokens
                </p>

                <ColorField
                  label="Canvas Background"
                  value={draftCms.themeTokens.canvasBg}
                  onChange={(v) => patchTheme({ canvasBg: v })}
                />
                <ColorField
                  label="Surface Panel Background"
                  value={draftCms.themeTokens.surfaceBg}
                  onChange={(v) => patchTheme({ surfaceBg: v })}
                />
                <ColorField
                  label="Primary Accent Color"
                  value={draftCms.themeTokens.accentColor}
                  onChange={(v) => patchTheme({ accentColor: v })}
                />
                <ColorField
                  label="Primary Text Color"
                  value={draftCms.themeTokens.textColor}
                  onChange={(v) => patchTheme({ textColor: v })}
                />

                <div>
                  <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                    Display Font
                  </label>
                  <select
                    value={draftCms.themeTokens.displayFont}
                    onChange={(e) =>
                      patchTheme({
                        displayFont: e.target
                          .value as CmsThemeTokens['displayFont'],
                      })
                    }
                    className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                  >
                    <option value="Syne">Syne (Editorial Avant-Garde)</option>
                    <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                    <option value="Playfair Display">Playfair Display</option>
                    <option value="Oswald">Oswald Condensed</option>
                  </select>
                </div>

                <div>
                  <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                    Film Grain Intensity ({draftCms.themeTokens.grainOpacity.toFixed(3)})
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={0.14}
                    step={0.005}
                    value={draftCms.themeTokens.grainOpacity}
                    onChange={(e) =>
                      patchTheme({ grainOpacity: Number(e.target.value) })
                    }
                    className="mt-range w-full"
                  />
                </div>
              </div>
            ) : !selectedSection ? (
              <p className="text-[#9898A2]">
                Select any section on the left or click inside the preview canvas to inspect its settings.
              </p>
            ) : inspectorTab === 'content' ? (
              <div className="space-y-3.5">
                <div className="pb-2 border-b border-white/10">
                  <p className="font-mono-tabular text-[10px] text-[#D92B2B] uppercase">
                    {selectedSection.kind}
                  </p>
                  <p className="font-display text-sm font-bold text-white truncate">
                    {selectedSection.name}
                  </p>
                </div>

                <TextField
                  label="Section Label (CMS)"
                  value={selectedSection.name}
                  onChange={(v) => patchSelectedSection({ name: v })}
                />
                <TextField
                  label="Eyebrow / Kicker"
                  value={selectedSection.kicker}
                  onChange={(v) => patchSelectedSection({ kicker: v })}
                />
                <TextField
                  label="Heading"
                  value={selectedSection.heading}
                  onChange={(v) => patchSelectedSection({ heading: v })}
                />
                <TextAreaField
                  label="Subheading"
                  rows={2}
                  value={selectedSection.subheading}
                  onChange={(v) => patchSelectedSection({ subheading: v })}
                />
                <TextAreaField
                  label="Editorial Body Copy"
                  rows={3}
                  value={selectedSection.body}
                  onChange={(v) => patchSelectedSection({ body: v })}
                />

                <div>
                  <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                    Layout Composition
                  </label>
                  <select
                    value={selectedSection.layoutVariant}
                    onChange={(e) =>
                      patchSelectedSection({
                        layoutVariant: e.target.value as CmsLayoutVariant,
                      })
                    }
                    className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                  >
                    <option value="cinematic">Cinematic Full Stage</option>
                    <option value="editorial">Editorial Asymmetric</option>
                    <option value="split">Split Content &amp; Media</option>
                    <option value="centered">Centered Focus</option>
                    <option value="minimal">Minimal Compact</option>
                  </select>
                </div>

                {/* Media / Background Image */}
                <div className="space-y-1.5 pt-2 border-t border-white/10">
                  <label className="block font-mono-tabular text-[11px] text-[#9898A2]">
                    Section Image / Background URL
                  </label>
                  <input
                    type="text"
                    value={selectedSection.mediaUrl}
                    onChange={(e) =>
                      patchSelectedSection({ mediaUrl: e.target.value })
                    }
                    placeholder="/uploads/image/... or https://..."
                    className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setMediaTarget({ field: 'mediaUrl' })}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#18181D] border border-white/15 text-white hover:border-[#D92B2B] cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-[#D92B2B]" aria-hidden="true" />
                    <span>Choose / Upload Image</span>
                  </button>
                </div>

                {/* Featured video selector for custom video spotlight */}
                {selectedSection.kind === 'custom-video-spotlight' && (
                  <div className="space-y-1.5 pt-2 border-t border-white/10">
                    <label className="block font-mono-tabular text-[11px] text-[#9898A2]">
                      Linked Catalog Video
                    </label>
                    <select
                      value={selectedSection.featuredVideoId || ''}
                      onChange={(e) =>
                        patchSelectedSection({ featuredVideoId: e.target.value })
                      }
                      className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                    >
                      <option value="">Latest Published Video</option>
                      {catalog.videos.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.title} ({v.sourceType})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Gallery Images Manager */}
                {selectedSection.kind === 'custom-gallery' && (
                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tabular text-[11px] text-[#9898A2]">
                        Gallery Plates ({selectedSection.galleryMediaUrls?.length ?? 0})
                      </span>
                      <button
                        type="button"
                        onClick={() => setMediaTarget({ field: 'galleryAppend' })}
                        className="text-xs text-[#D92B2B] hover:underline cursor-pointer"
                      >
                        + Add Image
                      </button>
                    </div>
                    <div className="space-y-1">
                      {(selectedSection.galleryMediaUrls || []).map((url, idx) => (
                        <div
                          key={`${url}-${idx}`}
                          className="flex items-center justify-between gap-2 bg-[#060607] border border-white/10 px-2 py-1"
                        >
                          <span className="truncate text-[11px] text-[#EAEAEA]">
                            {url}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              patchSelectedSection({
                                galleryMediaUrls: (
                                  selectedSection.galleryMediaUrls || []
                                ).filter((_, i) => i !== idx),
                              })
                            }
                            className="text-[#9898A2] hover:text-[#F87171] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Primary CTA */}
                <div className="space-y-2 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tabular text-[11px] text-[#9898A2]">
                      Primary Button
                    </span>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedSection.primaryButton?.visible ?? false}
                        onChange={(e) =>
                          patchSelectedSection({
                            primaryButton: {
                              label:
                                selectedSection.primaryButton?.label || 'Explore',
                              href:
                                selectedSection.primaryButton?.href || '#archive',
                              visible: e.target.checked,
                            },
                          })
                        }
                      />
                      <span className="text-[11px] text-[#9898A2]">Visible</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Button label"
                      value={selectedSection.primaryButton?.label || ''}
                      onChange={(e) =>
                        patchSelectedSection({
                          primaryButton: {
                            label: e.target.value,
                            href: selectedSection.primaryButton?.href || '#archive',
                            visible: selectedSection.primaryButton?.visible ?? true,
                          },
                        })
                      }
                      className="bg-[#060607] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      type="text"
                      placeholder="#latest or https://..."
                      value={selectedSection.primaryButton?.href || ''}
                      onChange={(e) =>
                        patchSelectedSection({
                          primaryButton: {
                            label:
                              selectedSection.primaryButton?.label || 'Explore',
                            href: e.target.value,
                            visible: selectedSection.primaryButton?.visible ?? true,
                          },
                        })
                      }
                      className="bg-[#060607] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            ) : inspectorTab === 'style' ? (
              <div className="space-y-3.5">
                <ColorField
                  label="Section Background"
                  value={selectedSection.styles.backgroundColor}
                  onChange={(v) =>
                    patchSelectedSection({
                      styles: { ...selectedSection.styles, backgroundColor: v },
                    })
                  }
                />
                <ColorField
                  label="Section Accent"
                  value={selectedSection.styles.accentColor}
                  onChange={(v) =>
                    patchSelectedSection({
                      styles: { ...selectedSection.styles, accentColor: v },
                    })
                  }
                />
                <ColorField
                  label="Section Text Color"
                  value={selectedSection.styles.textColor}
                  onChange={(v) =>
                    patchSelectedSection({
                      styles: { ...selectedSection.styles, textColor: v },
                    })
                  }
                />
                <div>
                  <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                    Heading Scale
                  </label>
                  <select
                    value={selectedSection.styles.headingScale}
                    onChange={(e) =>
                      patchSelectedSection({
                        styles: {
                          ...selectedSection.styles,
                          headingScale: e.target
                            .value as CmsSection['styles']['headingScale'],
                        },
                      })
                    }
                    className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                  >
                    <option value="sm">Compact Display</option>
                    <option value="md">Editorial Medium</option>
                    <option value="lg">Feature Large</option>
                    <option value="xl">Monumental XL</option>
                  </select>
                </div>
                <div>
                  <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                    Card Framing
                  </label>
                  <select
                    value={selectedSection.styles.cardStyle}
                    onChange={(e) =>
                      patchSelectedSection({
                        styles: {
                          ...selectedSection.styles,
                          cardStyle: e.target
                            .value as CmsSection['styles']['cardStyle'],
                        },
                      })
                    }
                    className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                  >
                    <option value="sharp">Sharp Brutalist Edge</option>
                    <option value="framed">Hairline Framed</option>
                    <option value="elevated">Atmospheric Elevated</option>
                  </select>
                </div>
              </div>
            ) : inspectorTab === 'motion' ? (
              <div className="space-y-4">
                <div>
                  <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                    Entrance Transition
                  </label>
                  <select
                    value={selectedSection.animation.entrance}
                    onChange={(e) =>
                      patchSelectedSection({
                        animation: {
                          ...selectedSection.animation,
                          entrance: e.target.value as CmsEntranceAnimation,
                        },
                      })
                    }
                    className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                  >
                    <option value="none">None (Immediate)</option>
                    <option value="fade-up">Cinematic Fade Up</option>
                    <option value="blur">Optical Blur Reveal</option>
                    <option value="scale">Subtle Scale Depth</option>
                  </select>
                </div>
                <div>
                  <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                    Parallax Intensity ({selectedSection.animation.parallaxIntensity.toFixed(2)}x)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={2}
                    step={0.05}
                    value={selectedSection.animation.parallaxIntensity}
                    onChange={(e) =>
                      patchSelectedSection({
                        animation: {
                          ...selectedSection.animation,
                          parallaxIntensity: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-range w-full"
                  />
                </div>
                <div>
                  <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                    Transition Duration ({selectedSection.animation.durationMs}ms)
                  </label>
                  <input
                    type="range"
                    min={200}
                    max={1400}
                    step={50}
                    value={selectedSection.animation.durationMs}
                    onChange={(e) =>
                      patchSelectedSection({
                        animation: {
                          ...selectedSection.animation,
                          durationMs: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-range w-full"
                  />
                </div>
              </div>
            ) : (
              /* Responsive Per-Viewport Rules */
              <div className="space-y-4">
                <p className="font-mono-tabular text-[11px] text-[#D92B2B] uppercase">
                  Rules for {previewDevice.toUpperCase()} Viewport
                </p>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedSection.responsive[previewDevice].hidden}
                    onChange={(e) =>
                      patchSelectedSection({
                        responsive: {
                          ...selectedSection.responsive,
                          [previewDevice]: {
                            ...selectedSection.responsive[previewDevice],
                            hidden: e.target.checked,
                          },
                        },
                      })
                    }
                  />
                  <span className="text-white">
                    Hide this section on {previewDevice}
                  </span>
                </label>

                <div>
                  <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                    Vertical Spacing ({previewDevice})
                  </label>
                  <select
                    value={selectedSection.responsive[previewDevice].paddingY}
                    onChange={(e) =>
                      patchSelectedSection({
                        responsive: {
                          ...selectedSection.responsive,
                          [previewDevice]: {
                            ...selectedSection.responsive[previewDevice],
                            paddingY: e.target
                              .value as CmsSection['responsive']['desktop']['paddingY'],
                          },
                        },
                      })
                    }
                    className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                  >
                    <option value="compact">Compact</option>
                    <option value="standard">Standard</option>
                    <option value="spacious">Spacious</option>
                    <option value="cinematic">Cinematic Tall</option>
                  </select>
                </div>

                <div>
                  <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                    Alignment ({previewDevice})
                  </label>
                  <select
                    value={selectedSection.responsive[previewDevice].align}
                    onChange={(e) =>
                      patchSelectedSection({
                        responsive: {
                          ...selectedSection.responsive,
                          [previewDevice]: {
                            ...selectedSection.responsive[previewDevice],
                            align: e.target.value as 'left' | 'center',
                          },
                        },
                      })
                    }
                    className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                  >
                    <option value="left">Editorial Left</option>
                    <option value="center">Centered</option>
                  </select>
                </div>

                <div>
                  <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                    Grid Columns ({previewDevice})
                  </label>
                  <select
                    value={selectedSection.responsive[previewDevice].columns}
                    onChange={(e) =>
                      patchSelectedSection({
                        responsive: {
                          ...selectedSection.responsive,
                          [previewDevice]: {
                            ...selectedSection.responsive[previewDevice],
                            columns: Number(e.target.value) as 1 | 2 | 3,
                          },
                        },
                      })
                    }
                    className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
                  >
                    <option value={1}>1 Column</option>
                    <option value={2}>2 Columns</option>
                    <option value={3}>3 Columns</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      <MediaPickerModal
        key={mediaTarget ? 'open' : 'closed'}
        open={Boolean(mediaTarget)}
        adminToken={adminToken}
        media={media}
        filterCategory="image"
        title="Pick Image for Section"
        onMediaUpdated={onOverviewRefresh}
        onSelect={(asset) => {
          if (!selectedSection || !mediaTarget) return;
          if (mediaTarget.field === 'galleryAppend') {
            patchSelectedSection({
              galleryMediaUrls: [
                ...(selectedSection.galleryMediaUrls || []),
                asset.url,
              ],
            });
          } else {
            patchSelectedSection({ [mediaTarget.field]: asset.url });
          }
          setMediaTarget(null);
        }}
        onClose={() => setMediaTarget(null)}
      />
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <div>
      <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
        {label}
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#D92B2B]"
      />
    </div>
  );
}

function TextAreaField({
  label,
  value,
  rows = 3,
  onChange,
}: {
  label: string;
  value: string;
  rows?: number;
  onChange: (next: string) => void;
}) {
  return (
    <div>
      <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
        {label}
      </label>
      <textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#D92B2B]"
      />
    </div>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
}) {
  const safeColor = /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#060607';
  return (
    <div>
      <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={safeColor}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`${label} swatch`}
          className="w-9 h-8 bg-[#060607] border border-white/15 p-0.5 cursor-pointer"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 bg-[#060607] border border-white/15 px-3 py-1.5 font-mono-tabular text-xs text-white"
        />
      </div>
    </div>
  );
}
