import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Cpu,
  ExternalLink,
  FileText,
  HardDrive,
  History,
  Menu,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import React, { useState } from 'react';
import { cloneCmsState, createCustomPage } from '../../shared/cmsLogic';
import type {
  AiProviderInfo,
  CmsNavItem,
  CmsPage,
  CmsVersionRecord,
  MediaStorageUsage,
  SiteCmsState,
} from '../../shared/cmsTypes';
import type {
  AnnouncementItem,
  ArtistProfile,
  ExternalLink as OfficialExternalLink,
  SiteContent,
} from '../../shared/types';
import { formatBytes } from './adminTypes';

/* ── PAGES MANAGER ────────────────────────────────────────────────────────── */
export function PagesManagerView({
  adminToken,
  draftCms,
  onDraftChange,
  onOverviewRefresh,
  onCatalogUpdated,
  onOpenInEditor,
  onMessage,
}: {
  adminToken: string;
  draftCms: SiteCmsState;
  onDraftChange: (next: SiteCmsState) => void;
  onOverviewRefresh: () => Promise<void>;
  onCatalogUpdated: () => void;
  onOpenInEditor: (pageId: string) => void;
  onMessage: (msg: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [seoDescription, setSeoDescription] = useState('');

  const persist = async (next: SiteCmsState, publish: boolean, summary: string) => {
    onDraftChange(next);
    if (publish) {
      await fetch('/api/admin/cms/publish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ draft: next, summary, source: 'manual' }),
      });
      onCatalogUpdated();
    } else {
      await fetch('/api/admin/cms/draft', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ draft: next }),
      });
    }
    await onOverviewRefresh();
    onMessage(summary);
  };

  const handleCreatePage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !slug.trim()) return;
    const id = `page-${Date.now().toString(36)}`;
    const next = createCustomPage(draftCms, {
      id,
      slug,
      title,
      seoDescription,
    });
    if (next.pages.length === draftCms.pages.length) {
      onMessage('Slug is invalid or already exists.');
      return;
    }
    setTitle('');
    setSlug('');
    setSeoDescription('');
    await persist(next, false, `Created custom page "${title.trim()}".`);
  };

  const updatePage = (pageId: string, patch: Partial<CmsPage>) => {
    const next = cloneCmsState(draftCms);
    next.pages = next.pages.map((p) => (p.id === pageId ? { ...p, ...patch } : p));
    return next;
  };

  const deletePage = (pageId: string) => {
    const next = cloneCmsState(draftCms);
    next.pages = next.pages.filter((p) => p.id !== pageId);
    return next;
  };

  return (
    <div className="space-y-6">
      <div className="border border-white/15 bg-[#0D0D10] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono-tabular text-xs text-[#D92B2B] mb-1">
            Multi-Page Architecture
          </p>
          <h2 className="font-display text-2xl font-bold text-white">
            Pages &amp; Custom Routes
          </h2>
          <p className="text-xs text-[#9898A2] mt-1">
            Create standalone press kits, biography features, live sets pages, or custom
            artist pages (`#page/slug`), then customize sections in the Visual Editor.
          </p>
        </div>
        <button
          type="button"
          onClick={() => persist(draftCms, true, 'Published page structure live.')}
          className="ui-press inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] transition-colors cursor-pointer"
        >
          <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Publish Pages Live</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleCreatePage}
          className="lg:col-span-4 border border-white/15 bg-[#0D0D10] p-6 space-y-4"
        >
          <h3 className="font-display text-lg font-bold text-white">
            Create New Page
          </h3>
          <input
            type="text"
            required
            placeholder="Page Title (e.g. Press Kit)"
            value={title}
            onChange={(e) => {
              const val = e.target.value;
              setTitle(val);
              if (!slug) {
                setSlug(
                  val
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-|-$/g, ''),
                );
              }
            }}
            className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
          />
          <input
            type="text"
            required
            placeholder="Slug (e.g. press-kit)"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="w-full bg-[#060607] border border-white/15 px-3 py-2 font-mono-tabular text-xs text-white"
          />
          <textarea
            rows={2}
            placeholder="SEO description..."
            value={seoDescription}
            onChange={(e) => setSeoDescription(e.target.value)}
            className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
          />
          <button
            type="submit"
            className="ui-press w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium bg-white text-[#060607] hover:bg-[#EAEAEA] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Create Page</span>
          </button>
        </form>

        <div className="lg:col-span-8 space-y-3">
          {draftCms.pages.map((p) => (
            <div
              key={p.id}
              className="border border-white/15 bg-[#0D0D10] hover:border-white/30 transition-colors p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#D92B2B]" aria-hidden="true" />
                  <h4 className="font-display text-lg font-bold text-white">
                    {p.title}
                  </h4>
                  <span className="font-mono-tabular text-[11px] px-2 py-0.5 bg-[#060607] border border-white/15 text-[#9898A2]">
                    {p.slug === 'home' ? '/' : `#page/${p.slug}`}
                  </span>
                </div>
                <p className="text-xs text-[#9898A2]">
                  {p.sections.length} section(s) · {p.seoDescription || 'No SEO note'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!p.isSystem && (
                  <select
                    value={p.status}
                    onChange={(e) =>
                      persist(
                        updatePage(p.id, {
                          status: e.target.value as CmsPage['status'],
                        }),
                        false,
                        `Updated "${p.title}" status to ${e.target.value}.`,
                      )
                    }
                    className="bg-[#060607] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                    <option value="hidden">Hidden</option>
                  </select>
                )}

                <button
                  type="button"
                  onClick={() => onOpenInEditor(p.id)}
                  className="ui-press px-3.5 py-1.5 text-xs font-medium bg-white text-[#060607] hover:bg-[#EAEAEA] transition-colors cursor-pointer"
                >
                  Edit Sections
                </button>

                {!p.isSystem && (
                  <button
                    type="button"
                    onClick={() =>
                      persist(deletePage(p.id), false, `Removed page "${p.title}".`)
                    }
                    aria-label={`Delete page ${p.title}`}
                    className="ui-press p-2 text-[#9898A2] hover:text-[#F87171] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── NAVIGATION MANAGER ───────────────────────────────────────────────────── */
export function NavigationManagerView({
  adminToken,
  draftCms,
  onDraftChange,
  onOverviewRefresh,
  onCatalogUpdated,
  onMessage,
}: {
  adminToken: string;
  draftCms: SiteCmsState;
  onDraftChange: (next: SiteCmsState) => void;
  onOverviewRefresh: () => Promise<void>;
  onCatalogUpdated: () => void;
  onMessage: (msg: string) => void;
}) {
  const nav = draftCms.navigation;
  const [newItem, setNewItem] = useState<{
    location: 'header' | 'footer';
    label: string;
    targetType: CmsNavItem['targetType'];
    target: string;
  }>({
    location: 'header',
    label: '',
    targetType: 'section',
    target: 'music',
  });

  const saveNav = async (next: SiteCmsState, publish: boolean) => {
    onDraftChange(next);
    if (publish) {
      await fetch('/api/admin/cms/publish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          draft: next,
          summary: 'Updated site navigation & header CTA',
          source: 'manual',
        }),
      });
      onCatalogUpdated();
      onMessage('Navigation published live.');
    } else {
      await fetch('/api/admin/cms/draft', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ draft: next }),
      });
      onMessage('Navigation saved to Draft.');
    }
    await onOverviewRefresh();
  };

  const updateNavConfig = (patch: Partial<SiteCmsState['navigation']>) => {
    const next = cloneCmsState(draftCms);
    next.navigation = { ...next.navigation, ...patch };
    onDraftChange(next);
  };

  const moveNavItem = (
    listKey: 'items' | 'footerLinks',
    idx: number,
    dir: -1 | 1,
  ) => {
    const next = cloneCmsState(draftCms);
    const list = next.navigation[listKey];
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const [item] = list.splice(idx, 1);
    list.splice(targetIdx, 0, item);
    onDraftChange(next);
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItem.label.trim() || !newItem.target.trim()) return;
    const next = cloneCmsState(draftCms);
    const item: CmsNavItem = {
      id: `nav-${Date.now().toString(36)}`,
      label: newItem.label.trim(),
      targetType: newItem.targetType,
      target: newItem.target.trim(),
      visible: true,
    };
    if (newItem.location === 'footer') {
      next.navigation.footerLinks.push(item);
    } else {
      next.navigation.items.push(item);
    }
    onDraftChange(next);
    setNewItem({ location: 'header', label: '', targetType: 'section', target: '' });
  };

  return (
    <div className="space-y-6">
      <div className="border border-white/15 bg-[#0D0D10] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono-tabular text-xs text-[#D92B2B] mb-1">
            Header, CTA &amp; Footer Bar
          </p>
          <h2 className="font-display text-2xl font-bold text-white">
            Navigation &amp; Site Framing
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => saveNav(draftCms, false)}
            className="ui-press inline-flex items-center gap-1.5 px-4 py-2 text-xs border border-white/15 text-white hover:border-white transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Save Draft</span>
          </button>
          <button
            type="button"
            onClick={() => saveNav(draftCms, true)}
            className="ui-press inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] transition-colors cursor-pointer"
          >
            <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Publish Navigation</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Brand & Top CTA + Footer Copy */}
        <div className="lg:col-span-5 border border-white/15 bg-[#0D0D10] p-6 space-y-4">
          <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
            <Menu className="w-4 h-4 text-[#D92B2B]" aria-hidden="true" />
            <span>Brand &amp; Primary Header CTA</span>
          </h3>
          <div>
            <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
              Navbar Brand Text
            </label>
            <input
              type="text"
              value={nav.brandTitle}
              onChange={(e) => updateNavConfig({ brandTitle: e.target.value })}
              className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                CTA Button Label
              </label>
              <input
                type="text"
                value={nav.ctaLabel}
                onChange={(e) => updateNavConfig({ ctaLabel: e.target.value })}
                className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
                CTA Action Mode
              </label>
              <select
                value={nav.ctaMode}
                onChange={(e) =>
                  updateNavConfig({
                    ctaMode: e.target.value as SiteCmsState['navigation']['ctaMode'],
                  })
                }
                className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
              >
                <option value="play-latest">Play Latest 15s</option>
                <option value="section">Scroll to Section</option>
                <option value="page">Open CMS Page</option>
                <option value="external">External URL</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-mono-tabular text-[11px] text-[#9898A2] mb-1">
              Footer Copyright Text
            </label>
            <input
              type="text"
              value={nav.footerCopyright}
              onChange={(e) =>
                updateNavConfig({ footerCopyright: e.target.value })
              }
              className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
            />
          </div>

          <form
            onSubmit={handleAddItem}
            className="pt-4 border-t border-white/10 space-y-3"
          >
            <p className="font-mono-tabular text-xs text-[#9898A2]">
              Add Navigation Link
            </p>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newItem.location}
                onChange={(e) =>
                  setNewItem((p) => ({
                    ...p,
                    location: e.target.value as 'header' | 'footer',
                  }))
                }
                className="bg-[#060607] border border-white/15 px-2.5 py-2 text-xs text-white"
              >
                <option value="header">Header Bar</option>
                <option value="footer">Footer Bar</option>
              </select>
              <select
                value={newItem.targetType}
                onChange={(e) =>
                  setNewItem((p) => ({
                    ...p,
                    targetType: e.target.value as CmsNavItem['targetType'],
                  }))
                }
                className="bg-[#060607] border border-white/15 px-2.5 py-2 text-xs text-white"
              >
                <option value="section">Homepage Section</option>
                <option value="page">Custom Page</option>
                <option value="external">External URL</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Label (e.g. Press Kit)"
                value={newItem.label}
                onChange={(e) =>
                  setNewItem((p) => ({ ...p, label: e.target.value }))
                }
                className="bg-[#060607] border border-white/15 px-2.5 py-2 text-xs text-white"
              />
              <input
                type="text"
                required
                placeholder="Target (e.g. archive, press-kit)"
                value={newItem.target}
                onChange={(e) =>
                  setNewItem((p) => ({ ...p, target: e.target.value }))
                }
                className="bg-[#060607] border border-white/15 px-2.5 py-2 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-white text-[#060607] hover:bg-[#EAEAEA] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Menu Item</span>
            </button>
          </form>
        </div>

        {/* Header & Footer Link Lists */}
        <div className="lg:col-span-7 space-y-6">
          {(
            [
              { title: 'Header Menu Items', key: 'items' as const },
              { title: 'Footer Links', key: 'footerLinks' as const },
            ]
          ).map((group) => (
            <div
              key={group.key}
              className="border border-white/15 bg-[#0D0D10] p-5 space-y-3"
            >
              <h3 className="font-display text-base font-bold text-white">
                {group.title}
              </h3>
              <div className="space-y-2">
                {nav[group.key].map((item, idx) => (
                  <div
                    key={item.id}
                    className="p-3 bg-[#060607] border border-white/10 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-white">
                        {item.label}{' '}
                        {!item.visible && (
                          <span className="text-amber-400">(Hidden)</span>
                        )}
                      </p>
                      <p className="font-mono-tabular text-[11px] text-[#767680]">
                        {item.targetType} → {item.target}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveNavItem(group.key, idx, -1)}
                        className="p-1.5 border border-white/10 text-[#9898A2] hover:text-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === nav[group.key].length - 1}
                        onClick={() => moveNavItem(group.key, idx, 1)}
                        className="p-1.5 border border-white/10 text-[#9898A2] hover:text-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = cloneCmsState(draftCms);
                          next.navigation[group.key] = next.navigation[
                            group.key
                          ].map((it) =>
                            it.id === item.id
                              ? { ...it, visible: !it.visible }
                              : it,
                          );
                          onDraftChange(next);
                        }}
                        className="px-2.5 py-1 text-[11px] border border-white/15 text-[#9898A2] hover:text-white cursor-pointer"
                      >
                        {item.visible ? 'Hide' : 'Show'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = cloneCmsState(draftCms);
                          next.navigation[group.key] = next.navigation[
                            group.key
                          ].filter((it) => it.id !== item.id);
                          onDraftChange(next);
                        }}
                        className="p-1.5 text-[#9898A2] hover:text-[#F87171] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── VERSION HISTORY & BACKUPS ────────────────────────────────────────────── */
export function VersionHistoryView({
  adminToken,
  versions,
  onDraftRestored,
  onOverviewRefresh,
  onCatalogUpdated,
  onMessage,
}: {
  adminToken: string;
  versions: CmsVersionRecord[];
  onDraftRestored: (nextDraft: SiteCmsState) => void;
  onOverviewRefresh: () => Promise<void>;
  onCatalogUpdated: () => void;
  onMessage: (msg: string) => void;
}) {
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const handleRestore = async (id: string, publishImmediately: boolean) => {
    setRestoringId(id);
    try {
      const res = await fetch(
        `/api/admin/cms/versions/${encodeURIComponent(id)}/restore`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ publishImmediately }),
        },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        cms?: { draft: SiteCmsState };
        error?: string;
      };
      if (!res.ok || !data.cms) {
        onMessage(data.error || 'Could not restore snapshot.');
        return;
      }
      onDraftRestored(data.cms.draft);
      if (publishImmediately) onCatalogUpdated();
      await onOverviewRefresh();
      onMessage(
        publishImmediately
          ? 'Snapshot restored and published live.'
          : 'Snapshot loaded into Draft for preview.',
      );
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border border-white/15 bg-[#0D0D10] p-5">
        <p className="font-mono-tabular text-xs text-[#D92B2B] mb-1">
          Published Snapshots &amp; Rollback
        </p>
        <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
          <History className="w-5 h-5 text-[#D92B2B]" aria-hidden="true" />
          <span>Version History ({versions.length})</span>
        </h2>
        <p className="text-xs text-[#9898A2] mt-1">
          Every publish action archives an immutable JSON snapshot of your pages,
          navigation, and theme tokens so you can roll back cleanly at any time.
        </p>
      </div>

      <div className="divide-y divide-white/10 border border-white/15 bg-[#0D0D10]">
        {versions.map((v) => (
          <div
            key={v.id}
            className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 font-mono-tabular text-[11px] bg-[#D92B2B] text-white">
                  v{v.versionNumber}
                </span>
                <span className="px-2 py-0.5 font-mono-tabular text-[10px] border border-white/15 text-[#9898A2] uppercase">
                  {v.source}
                </span>
                <span className="font-mono-tabular text-xs text-[#767680]">
                  {new Date(v.createdAt).toLocaleString()}
                </span>
              </div>
              <p className="text-sm font-medium text-white">{v.summary}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={restoringId === v.id}
                onClick={() => handleRestore(v.id, false)}
                className="ui-press inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-white/15 text-white hover:border-white transition-colors cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Restore to Draft</span>
              </button>
              <button
                type="button"
                disabled={restoringId === v.id}
                onClick={() => handleRestore(v.id, true)}
                className="ui-press inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white text-[#060607] hover:bg-[#EAEAEA] transition-colors cursor-pointer disabled:opacity-50"
              >
                <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Restore &amp; Publish</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── SETTINGS / EDITORIAL / LINKS / DISPATCHES ────────────────────────────── */
export function SettingsManagerView({
  adminToken,
  artist,
  content,
  announcements,
  links,
  aiProviders,
  mediaUsage,
  onRefresh,
  onCatalogUpdated,
  onMessage,
}: {
  adminToken: string;
  artist: ArtistProfile;
  content: SiteContent;
  announcements: AnnouncementItem[];
  links: OfficialExternalLink[];
  aiProviders: AiProviderInfo[];
  mediaUsage: MediaStorageUsage;
  onRefresh: () => Promise<void>;
  onCatalogUpdated: () => void;
  onMessage: (msg: string) => void;
}) {
  const [contentForm, setContentForm] = useState<SiteContent & { bio: string }>({
    ...content,
    bio: artist.bio,
  });
  const [annForm, setAnnForm] = useState({
    title: '',
    category: 'dispatch' as AnnouncementItem['category'],
    publishedAt: new Date().toISOString().slice(0, 10),
    body: '',
    verifiedBy: 'Verified by Administrator',
  });
  const [linkForm, setLinkForm] = useState({
    label: '',
    platform: '',
    url: '',
    verificationNote: '',
  });

  const handleSaveContent = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/content', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(contentForm),
    });
    if (res.ok) {
      onMessage('Site editorial identity and contact settings saved.');
      await onRefresh();
      onCatalogUpdated();
    }
  };

  const handleAddAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/announcements', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(annForm),
    });
    if (res.ok) {
      setAnnForm({
        title: '',
        category: 'dispatch',
        publishedAt: new Date().toISOString().slice(0, 10),
        body: '',
        verifiedBy: 'Verified by Administrator',
      });
      onMessage('Dispatch published.');
      await onRefresh();
      onCatalogUpdated();
    }
  };

  const handleAddLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/links', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ ...linkForm, isVerified: true }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok) {
      onMessage(data.error || 'Could not add official link.');
      return;
    }
    setLinkForm({ label: '', platform: '', url: '', verificationNote: '' });
    onMessage('Official external channel saved.');
    await onRefresh();
    onCatalogUpdated();
  };

  return (
    <div className="space-y-8">
      {/* AI Provider & Storage Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-white/15 bg-[#0D0D10] p-6 space-y-3">
          <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#D92B2B]" aria-hidden="true" />
            <span>Free &amp; Open-Source AI Providers</span>
          </h3>
          <p className="text-xs text-[#9898A2]">
            All optional external AI keys stay strictly in server environment variables.
          </p>
          <div className="space-y-2">
            {aiProviders.map((p) => (
              <div
                key={p.id}
                className="p-3 bg-[#060607] border border-white/10 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-white">{p.name}</p>
                  <p className="text-[11px] text-[#767680]">{p.limitsNotice}</p>
                </div>
                <span
                  className={`font-mono-tabular text-[10px] px-2 py-0.5 border shrink-0 ${
                    p.available
                      ? 'border-emerald-500/40 text-emerald-400'
                      : 'border-white/15 text-[#9898A2]'
                  }`}
                >
                  {p.available ? 'READY' : 'ENV OPTIONAL'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="border border-white/15 bg-[#0D0D10] p-6 space-y-3">
          <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-[#D92B2B]" aria-hidden="true" />
            <span>Media Storage Adapter</span>
          </h3>
          <p className="font-mono-tabular text-xs text-white">
            Provider: {mediaUsage.provider} · {mediaUsage.totalFiles} files ·{' '}
            {formatBytes(mediaUsage.totalBytes)}
          </p>
          <p className="text-xs text-[#9898A2]">
            Max file upload size: {formatBytes(mediaUsage.maxUploadBytes)}. All image,
            audio, and video uploads validate MIME + magic bytes and sanitize SVG markup.
          </p>
          <div className="grid grid-cols-3 gap-2 pt-2 font-mono-tabular text-xs">
            <div className="p-2.5 bg-[#060607] border border-white/10">
              <p className="text-[#767680] text-[10px]">IMAGES</p>
              <p className="text-white">{formatBytes(mediaUsage.imageBytes)}</p>
            </div>
            <div className="p-2.5 bg-[#060607] border border-white/10">
              <p className="text-[#767680] text-[10px]">AUDIO</p>
              <p className="text-white">{formatBytes(mediaUsage.audioBytes)}</p>
            </div>
            <div className="p-2.5 bg-[#060607] border border-white/10">
              <p className="text-[#767680] text-[10px]">VIDEO</p>
              <p className="text-white">{formatBytes(mediaUsage.videoBytes)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Editorial Content & Bio */}
      <form
        onSubmit={handleSaveContent}
        className="border border-white/15 bg-[#0D0D10] p-6 space-y-4"
      >
        <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#D92B2B]" aria-hidden="true" />
          <span>Artist Biography &amp; Editorial Copy</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            type="text"
            placeholder="Hero Tagline"
            value={contentForm.heroTagline}
            onChange={(e) =>
              setContentForm((p) => ({ ...p, heroTagline: e.target.value }))
            }
            className="bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
          />
          <input
            type="email"
            placeholder="Contact Email"
            value={contentForm.contactEmail}
            onChange={(e) =>
              setContentForm((p) => ({ ...p, contactEmail: e.target.value }))
            }
            className="bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
          />
        </div>
        <textarea
          rows={2}
          placeholder="Hero Subheadline"
          value={contentForm.heroSubheadline}
          onChange={(e) =>
            setContentForm((p) => ({ ...p, heroSubheadline: e.target.value }))
          }
          className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
        />
        <textarea
          rows={3}
          placeholder="Artist Biography"
          value={contentForm.bio}
          onChange={(e) =>
            setContentForm((p) => ({ ...p, bio: e.target.value }))
          }
          className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
        />
        <textarea
          rows={2}
          placeholder="Artist Statement"
          value={contentForm.artistStatement}
          onChange={(e) =>
            setContentForm((p) => ({ ...p, artistStatement: e.target.value }))
          }
          className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
        />
        <textarea
          rows={2}
          placeholder="Booking Note"
          value={contentForm.bookingNote}
          onChange={(e) =>
            setContentForm((p) => ({ ...p, bookingNote: e.target.value }))
          }
          className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
        />
        <button
          type="submit"
          className="ui-press px-5 py-2 text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] transition-colors cursor-pointer"
        >
          Save Editorial Identity
        </button>
      </form>

      {/* Dispatches & Official Links */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-white/15 bg-[#0D0D10] p-6 space-y-4">
          <h3 className="font-display text-lg font-bold text-white">
            News &amp; Dispatches ({announcements.length})
          </h3>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {announcements.map((a) => (
              <div
                key={a.id}
                className="p-3 bg-[#060607] border border-white/10 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-mono-tabular text-[11px] text-[#D92B2B]">
                    {a.category} · {a.publishedAt}
                  </p>
                  <p className="text-xs font-medium text-white">{a.title}</p>
                  <p className="text-xs text-[#9898A2] mt-0.5">{a.body}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(
                      `/api/admin/announcements/${encodeURIComponent(a.id)}`,
                      {
                        method: 'DELETE',
                        headers: { Authorization: `Bearer ${adminToken}` },
                      },
                    );
                    await onRefresh();
                    onCatalogUpdated();
                  }}
                  className="p-1.5 text-[#9898A2] hover:text-[#F87171] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
          <form
            onSubmit={handleAddAnnouncement}
            className="space-y-2.5 pt-3 border-t border-white/10"
          >
            <input
              type="text"
              required
              placeholder="Dispatch title"
              value={annForm.title}
              onChange={(e) =>
                setAnnForm((p) => ({ ...p, title: e.target.value }))
              }
              className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
            />
            <textarea
              required
              rows={2}
              placeholder="Announcement body..."
              value={annForm.body}
              onChange={(e) =>
                setAnnForm((p) => ({ ...p, body: e.target.value }))
              }
              className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-white text-[#060607] cursor-pointer"
            >
              Publish Dispatch
            </button>
          </form>
        </div>

        <div className="border border-white/15 bg-[#0D0D10] p-6 space-y-4">
          <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
            <ExternalLink className="w-4 h-4 text-[#D92B2B]" aria-hidden="true" />
            <span>Official External Channels ({links.length})</span>
          </h3>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {links.map((l) => (
              <div
                key={l.id}
                className="p-3 bg-[#060607] border border-white/10 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-white truncate">
                    {l.label} ({l.platform})
                  </p>
                  <p className="font-mono-tabular text-[11px] text-[#767680] truncate">
                    {l.url}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/admin/links/${encodeURIComponent(l.id)}`, {
                      method: 'DELETE',
                      headers: { Authorization: `Bearer ${adminToken}` },
                    });
                    await onRefresh();
                    onCatalogUpdated();
                  }}
                  className="p-1.5 text-[#9898A2] hover:text-[#F87171] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
          <form
            onSubmit={handleAddLink}
            className="space-y-2.5 pt-3 border-t border-white/10"
          >
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Label (e.g. SoundCloud)"
                value={linkForm.label}
                onChange={(e) =>
                  setLinkForm((p) => ({ ...p, label: e.target.value }))
                }
                className="bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                required
                placeholder="Platform"
                value={linkForm.platform}
                onChange={(e) =>
                  setLinkForm((p) => ({ ...p, platform: e.target.value }))
                }
                className="bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
              />
            </div>
            <input
              type="url"
              required
              placeholder="https://..."
              value={linkForm.url}
              onChange={(e) =>
                setLinkForm((p) => ({ ...p, url: e.target.value }))
              }
              className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              placeholder="Verification note"
              value={linkForm.verificationNote}
              onChange={(e) =>
                setLinkForm((p) => ({ ...p, verificationNote: e.target.value }))
              }
              className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-white text-[#060607] cursor-pointer"
            >
              Add Official Channel
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
