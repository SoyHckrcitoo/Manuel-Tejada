import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Database,
  ExternalLink,
  FileText,
  Film,
  HardDrive,
  History,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Music2,
  Radio,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import React, { useCallback, useEffect, useState } from 'react';
import {
  MOTION_DURATION,
  MOTION_EASE,
  MOTION_SPRING,
  getStaggerDelaySec,
} from '../shared/motionSystem';
import type { SiteCmsState } from '../shared/cmsTypes';
import {
  OFFICIAL_SPOTIFY_ARTIST_ID,
  type PublicCatalogResponse,
} from '../shared/types';
import { AiEditorWorkspace } from './admin/AiEditorWorkspace';
import {
  type AdminOverviewPayload,
  type AdminSectionId,
  formatBytes,
} from './admin/adminTypes';
import { MediaLibraryWorkspace } from './admin/MediaLibraryWorkspace';
import { MusicManagerWorkspace } from './admin/MusicManagerWorkspace';
import {
  NavigationManagerView,
  PagesManagerView,
  SettingsManagerView,
  VersionHistoryView,
} from './admin/PagesNavVersionsWorkspace';
import { VideoManagerWorkspace } from './admin/VideoManagerWorkspace';
import { VisualEditorWorkspace } from './admin/VisualEditorWorkspace';

interface AdminDashboardProps {
  catalog: PublicCatalogResponse;
  onCatalogUpdated: () => void;
  onExitToSite: () => void;
}

const SIDEBAR_ITEMS: Array<{
  id: AdminSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'editor', label: 'Visual Editor', icon: Sliders },
  { id: 'ai-editor', label: 'AI Editor', icon: Sparkles },
  { id: 'media', label: 'Media Library', icon: ImageIcon },
  { id: 'music', label: 'Music', icon: Music2 },
  { id: 'videos', label: 'Videos', icon: Film },
  { id: 'pages', label: 'Pages', icon: FileText },
  { id: 'navigation', label: 'Navigation', icon: Compass },
  { id: 'spotify-sync', label: 'Spotify Sync', icon: Radio },
  { id: 'versions', label: 'Version History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AdminDashboard({
  catalog,
  onCatalogUpdated,
  onExitToSite,
}: AdminDashboardProps) {
  // Token kept strictly in React memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<
    'loading' | 'needs_setup' | 'login'
  >('loading');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeSection, setActiveSection] =
    useState<AdminSectionId>('dashboard');
  const [editorPageId, setEditorPageId] = useState<string | undefined>(
    undefined,
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [draftCms, setDraftCms] = useState<SiteCmsState | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [publishingQuick, setPublishingQuick] = useState(false);
  const [intervalHours, setIntervalHours] = useState(6);
  const prefersReduced = Boolean(useReducedMotion());

  useEffect(() => {
    fetch('/api/admin/auth-status')
      .then((r) => r.json())
      .then((data: { mode: string; isConfigured: boolean }) => {
        setAuthMode(data.isConfigured ? 'login' : 'needs_setup');
      })
      .catch(() => setAuthMode('login'));
  }, []);

  const loadOverview = useCallback(async (token: string) => {
    setLoadingOverview(true);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setAdminToken(null);
        setAuthError('Session expired. Please sign in again.');
        return;
      }
      const data = (await res.json()) as AdminOverviewPayload;
      setOverview(data);
      setDraftCms(data.cms.draft);
      setIntervalHours(data.monitor.intervalHours);
    } catch {
      setActionMessage('Failed to load administrator workspace.');
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    if (adminToken) {
      void loadOverview(adminToken);
    }
  }, [adminToken, loadOverview]);

  const handleRefresh = useCallback(async () => {
    if (!adminToken) return;
    await loadOverview(adminToken);
  }, [adminToken, loadOverview]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const endpoint =
        authMode === 'needs_setup' ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }
      setPasscodeInput('');
      setAdminToken(data.token);
      setAuthMode('login');
    } catch {
      setAuthError('Network error while authenticating.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleManualSync = async () => {
    if (!adminToken) return;
    setSyncing(true);
    setActionMessage(null);
    try {
      const res = await fetch('/api/admin/sync', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = (await res.json()) as {
        result: { ok: boolean; status: string; message: string };
      };
      setActionMessage(data.result.message);
      await loadOverview(adminToken);
      onCatalogUpdated();
    } catch {
      setActionMessage('Manual synchronization request failed.');
    } finally {
      setSyncing(false);
    }
  };

  const handleIntervalUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    const res = await fetch('/api/admin/monitor', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ intervalHours }),
    });
    if (res.ok) {
      setActionMessage(
        `Monitoring frequency updated to every ${intervalHours} hour(s).`,
      );
      await loadOverview(adminToken);
      onCatalogUpdated();
    }
  };

  const handleDismissAnnouncements = async () => {
    if (!adminToken) return;
    await fetch('/api/admin/announcements/dismiss', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    setActionMessage('New release flags cleared.');
    await loadOverview(adminToken);
    onCatalogUpdated();
  };

  const handleQuickPublish = async () => {
    if (!adminToken || !draftCms) return;
    setPublishingQuick(true);
    try {
      const res = await fetch('/api/admin/cms/publish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          draft: draftCms,
          summary: 'Published live from Admin Studio',
          source: 'manual',
        }),
      });
      if (res.ok) {
        setActionMessage('Draft CMS state published live.');
        onCatalogUpdated();
        await loadOverview(adminToken);
      } else {
        setActionMessage('Could not publish CMS draft.');
      }
    } finally {
      setPublishingQuick(false);
    }
  };

  if (!adminToken) {
    return (
      <section className="min-h-[75vh] py-20 px-4 sm:px-8 flex items-center justify-center">
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: MOTION_DURATION.slow, ease: MOTION_EASE.expoOut }}
          className="w-full max-w-md border border-white/15 bg-[#0D0D10] p-8"
        >
          <div className="flex items-center gap-2 text-[#D92B2B] mb-3">
            <KeyRound className="w-4 h-4" aria-hidden="true" />
            <span className="font-mono-tabular text-xs">
              Private Studio Access
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold text-white mb-2">
            {authMode === 'needs_setup'
              ? 'Claim Administrator Passcode'
              : 'Manuel Tejada · Admin Studio'}
          </h1>
          <p className="text-sm text-[#9898A2] mb-6">
            {authMode === 'needs_setup'
              ? 'No ADMIN_PASSCODE environment secret is set yet. Choose an initial passcode (8+ characters) to lock this CMS workspace.'
              : 'Enter your administrator passcode to open the visual website editor, AI design architect, media library, music/video managers, and Spotify sync.'}
          </p>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-passcode-input"
                className="block font-mono-tabular text-xs text-[#9898A2] mb-1.5"
              >
                Passcode
              </label>
              <input
                id="admin-passcode-input"
                type="password"
                required
                minLength={authMode === 'needs_setup' ? 8 : 1}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder={
                  authMode === 'needs_setup'
                    ? 'Minimum 8 characters'
                    : 'Enter administrator passcode'
                }
                className="w-full bg-[#060607] border border-white/15 px-3.5 py-2.5 text-sm text-white transition-colors focus:outline-none focus:border-[#D92B2B]"
              />
            </div>

            <AnimatePresence initial={false}>
              {authError && (
                <motion.p
                  role="alert"
                  initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: MOTION_DURATION.fast }}
                  className="text-xs text-[#F87171]"
                >
                  {authError}
                </motion.p>
              )}
            </AnimatePresence>

            <button
              type="submit"
              disabled={authSubmitting || authMode === 'loading'}
              className="ui-press w-full py-2.5 text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] transition-colors cursor-pointer disabled:opacity-50"
            >
              {authSubmitting
                ? 'Verifying...'
                : authMode === 'needs_setup'
                  ? 'Set Passcode & Enter Studio'
                  : 'Sign In to Admin Studio'}
            </button>
          </form>
        </motion.div>
      </section>
    );
  }

  return (
    <section
      data-testid="admin-dashboard"
      className="min-h-screen pt-6 pb-16 px-4 sm:px-6 lg:px-8 max-w-[1600px] mx-auto"
    >
      {/* Top Studio Header Bar */}
      <header className="border border-white/15 bg-[#0D0D10] px-4 sm:px-6 py-4 mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen((p) => !p)}
            aria-label="Toggle studio navigation"
            className="lg:hidden p-2 border border-white/15 text-white cursor-pointer"
          >
            <Menu className="w-4 h-4" aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <p className="font-mono-tabular text-[11px] text-[#D92B2B] truncate">
              PRIVATE ADMIN CMS · ARTIST ID {OFFICIAL_SPOTIFY_ARTIST_ID}
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-white truncate">
              Manuel Tejada Studio Control
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExitToSite}
            className="ui-press group inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-white/15 text-[#EAEAEA] hover:border-white cursor-pointer transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5 ui-icon-nudge-tr" aria-hidden="true" />
            <span>View Public Site</span>
          </button>
          {draftCms && (
            <button
              type="button"
              disabled={publishingQuick}
              onClick={handleQuickPublish}
              className="ui-press inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] cursor-pointer transition-colors disabled:opacity-50"
            >
              <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{publishingQuick ? 'Publishing...' : 'Publish Live'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setAdminToken(null)}
            className="ui-press inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-white/15 text-[#9898A2] hover:text-white hover:border-white/30 cursor-pointer transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <AnimatePresence initial={false}>
        {actionMessage && (
          <motion.div
            role="status"
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASE.expoOut }}
            className="mb-6 border border-white/15 bg-[#141418] px-4 py-3 text-sm text-white flex items-center justify-between gap-4"
          >
            <span>{actionMessage}</span>
            <button
              type="button"
              onClick={() => setActionMessage(null)}
              className="ui-press text-xs text-[#9898A2] hover:text-white underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Responsive Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Navigation Sidebar */}
        <nav
          aria-label="Admin workspace navigation"
          className={`lg:col-span-2 border border-white/15 bg-[#0D0D10] lg:sticky lg:top-20 ${
            mobileNavOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="divide-y divide-white/10">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveSection(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`ui-press relative w-full px-4 py-3 flex items-center gap-3 text-left text-xs transition-colors cursor-pointer ${
                    active
                      ? 'text-white font-medium'
                      : 'text-[#9898A2] hover:text-white hover:bg-[#131318]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="admin-sidebar-active"
                      transition={prefersReduced ? { duration: 0 } : MOTION_SPRING.snappy}
                      aria-hidden="true"
                      className="absolute inset-0 bg-[#D92B2B]"
                    />
                  )}
                  <Icon className="relative z-10 w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="relative z-10 truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Active Workspace Canvas */}
        <div className="lg:col-span-10 min-w-0">
          {loadingOverview && !overview ? (
            <div className="border border-white/15 bg-[#0D0D10] p-12 text-center">
              <p className="font-mono-tabular text-sm text-[#9898A2]">
                Loading Admin Studio database &amp; CMS state...
              </p>
            </div>
          ) : (
            overview &&
            draftCms && (
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeSection}
                  initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASE.expoOut }}
                >
                {activeSection === 'dashboard' && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                      <KpiCard
                        index={0}
                        label="Visual CMS Pages"
                        value={`${draftCms.pages.length} Page(s)`}
                        sub={`${draftCms.pages.reduce((sum, p) => sum + p.sections.length, 0)} total sections`}
                        icon={Sliders}
                      />
                      <KpiCard
                        index={1}
                        label="Discography Archive"
                        value={`${overview.database.releaseCount} Releases`}
                        sub={`${overview.database.trackCount} tracks · ${overview.videos.length} videos`}
                        icon={Music2}
                      />
                      <KpiCard
                        index={2}
                        label="Media Library"
                        value={`${overview.mediaUsage.totalFiles} Files`}
                        sub={`${formatBytes(overview.mediaUsage.totalBytes)} · ${overview.mediaUsage.provider}`}
                        icon={HardDrive}
                      />
                      <KpiCard
                        index={3}
                        label="Version Snapshots"
                        value={`${overview.versions.length} Saved`}
                        sub={`Live: ${overview.cms.publishedAt ? new Date(overview.cms.publishedAt).toLocaleDateString() : 'Active'}`}
                        icon={History}
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                      <QuickActionCard
                        title="Open Visual Editor"
                        body="Drag-and-drop sections, edit text, adjust colors/motion, and inspect Desktop/Tablet/Mobile live previews."
                        cta="Launch Visual Editor"
                        onClick={() => setActiveSection('editor')}
                      />
                      <QuickActionCard
                        title="Launch AI Architect"
                        body="Describe layout, style, video, or responsive updates in natural language with diff preview and 1-click Undo."
                        cta="Open AI Editor"
                        onClick={() => setActiveSection('ai-editor')}
                      />
                      <QuickActionCard
                        title="Upload & Manage Media"
                        body="Upload high-res artwork, audio stems, and MP4/WebM video clips into the persistent Media Library."
                        cta="Open Media Library"
                        onClick={() => setActiveSection('media')}
                      />
                      <QuickActionCard
                        title="Manage Music & Tracks"
                        body="Add manual studio releases, upload audio previews, toggle featured spotlight, or edit release metadata."
                        cta="Open Music Manager"
                        onClick={() => setActiveSection('music')}
                      />
                      <QuickActionCard
                        title="Manage Videos"
                        body="Embed YouTube/Vimeo films or select uploaded videos with homepage showcase controls."
                        cta="Open Video Manager"
                        onClick={() => setActiveSection('videos')}
                      />
                      <QuickActionCard
                        title="Spotify Monitor & Sync"
                        body={
                          overview.monitor.spotifyConfigured
                            ? 'Automated Spotify sync active.'
                            : 'Verify API credentials, run manual sync, and inspect detection & error logs.'
                        }
                        cta="Inspect Spotify Sync"
                        onClick={() => setActiveSection('spotify-sync')}
                      />
                    </div>
                  </div>
                )}

                {activeSection === 'editor' && (
                  <VisualEditorWorkspace
                    adminToken={adminToken}
                    draftCms={draftCms}
                    updatedAt={overview.cms.updatedAt}
                    publishedAt={overview.cms.publishedAt}
                    catalog={catalog}
                    media={overview.media}
                    initialPageId={editorPageId}
                    onDraftChange={setDraftCms}
                    onOverviewRefresh={handleRefresh}
                    onCatalogUpdated={onCatalogUpdated}
                    onSwitchToAi={() => setActiveSection('ai-editor')}
                    onMessage={(m) => setActionMessage(m)}
                  />
                )}

                {activeSection === 'ai-editor' && (
                  <AiEditorWorkspace
                    adminToken={adminToken}
                    draftCms={draftCms}
                    media={overview.media}
                    providers={overview.aiProviders}
                    history={overview.aiHistory}
                    onDraftApplied={setDraftCms}
                    onOverviewRefresh={handleRefresh}
                    onCatalogUpdated={onCatalogUpdated}
                    onSwitchToManual={() => setActiveSection('editor')}
                    onMessage={(m) => setActionMessage(m)}
                  />
                )}

                {activeSection === 'media' && (
                  <MediaLibraryWorkspace
                    adminToken={adminToken}
                    media={overview.media}
                    usage={overview.mediaUsage}
                    onRefresh={handleRefresh}
                    onMessage={(m) => setActionMessage(m)}
                  />
                )}

                {activeSection === 'music' && (
                  <MusicManagerWorkspace
                    adminToken={adminToken}
                    releases={overview.releases}
                    media={overview.media}
                    onRefresh={handleRefresh}
                    onCatalogUpdated={onCatalogUpdated}
                    onMessage={(m) => setActionMessage(m)}
                  />
                )}

                {activeSection === 'videos' && (
                  <VideoManagerWorkspace
                    adminToken={adminToken}
                    videos={overview.videos}
                    media={overview.media}
                    onRefresh={handleRefresh}
                    onCatalogUpdated={onCatalogUpdated}
                    onMessage={(m) => setActionMessage(m)}
                  />
                )}

                {activeSection === 'pages' && (
                  <PagesManagerView
                    adminToken={adminToken}
                    draftCms={draftCms}
                    onDraftChange={setDraftCms}
                    onOverviewRefresh={handleRefresh}
                    onCatalogUpdated={onCatalogUpdated}
                    onOpenInEditor={(pageId) => {
                      setEditorPageId(pageId);
                      setActiveSection('editor');
                    }}
                    onMessage={(m) => setActionMessage(m)}
                  />
                )}

                {activeSection === 'navigation' && (
                  <NavigationManagerView
                    adminToken={adminToken}
                    draftCms={draftCms}
                    onDraftChange={setDraftCms}
                    onOverviewRefresh={handleRefresh}
                    onCatalogUpdated={onCatalogUpdated}
                    onMessage={(m) => setActionMessage(m)}
                  />
                )}

                {activeSection === 'versions' && (
                  <VersionHistoryView
                    adminToken={adminToken}
                    versions={overview.versions}
                    onDraftRestored={setDraftCms}
                    onOverviewRefresh={handleRefresh}
                    onCatalogUpdated={onCatalogUpdated}
                    onMessage={(m) => setActionMessage(m)}
                  />
                )}

                {activeSection === 'settings' && (
                  <SettingsManagerView
                    adminToken={adminToken}
                    artist={overview.artist}
                    content={overview.content}
                    announcements={overview.announcements}
                    links={overview.links}
                    aiProviders={overview.aiProviders}
                    mediaUsage={overview.mediaUsage}
                    onRefresh={handleRefresh}
                    onCatalogUpdated={onCatalogUpdated}
                    onMessage={(m) => setActionMessage(m)}
                  />
                )}

                {activeSection === 'spotify-sync' && (
                  <div className="space-y-8">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div className="border border-white/10 bg-[#0D0D10] p-6">
                        <div className="flex items-center gap-2 mb-3">
                          {overview.monitor.spotifyConfigured ? (
                            <CheckCircle2
                              className="w-4 h-4 text-emerald-400"
                              aria-hidden="true"
                            />
                          ) : (
                            <AlertTriangle
                              className="w-4 h-4 text-amber-400"
                              aria-hidden="true"
                            />
                          )}
                          <span className="font-mono-tabular text-xs text-[#9898A2]">
                            Spotify Web API Connection
                          </span>
                        </div>
                        <p className="font-display text-xl text-white mb-2">
                          {overview.monitor.spotifyConfigured
                            ? 'Credentials Active'
                            : 'Credentials Not Configured'}
                        </p>
                        <p className="text-xs text-[#9898A2] leading-relaxed">
                          {overview.monitor.lastMessage}
                        </p>
                      </div>

                      <div className="border border-white/10 bg-[#0D0D10] p-6">
                        <div className="flex items-center gap-2 mb-3">
                          <ShieldCheck
                            className="w-4 h-4 text-[#D92B2B]"
                            aria-hidden="true"
                          />
                          <span className="font-mono-tabular text-xs text-[#9898A2]">
                            Artist ID Lock &amp; Sync
                          </span>
                        </div>
                        <p className="font-mono-tabular text-sm text-white mb-2">
                          {overview.monitor.artistId}
                        </p>
                        <p className="font-mono-tabular text-xs text-[#9898A2]">
                          Last Sync:{' '}
                          {overview.monitor.lastSyncAt
                            ? new Date(
                                overview.monitor.lastSyncAt,
                              ).toLocaleString()
                            : 'Not yet executed'}
                        </p>
                        <p className="font-mono-tabular text-xs text-[#9898A2] mt-1">
                          Last Success:{' '}
                          {overview.monitor.lastSuccessAt
                            ? new Date(
                                overview.monitor.lastSuccessAt,
                              ).toLocaleString()
                            : 'Awaiting Spotify API credentials'}
                        </p>
                      </div>

                      <div className="border border-white/10 bg-[#0D0D10] p-6">
                        <div className="flex items-center gap-2 mb-3">
                          <Database
                            className="w-4 h-4 text-[#EAEAEA]"
                            aria-hidden="true"
                          />
                          <span className="font-mono-tabular text-xs text-[#9898A2]">
                            Persistent SQLite Database
                          </span>
                        </div>
                        <p className="font-mono-tabular text-sm text-white mb-2">
                          {overview.database.releaseCount} Releases ·{' '}
                          {overview.database.trackCount} Tracks
                        </p>
                        <p className="font-mono-tabular text-xs text-[#9898A2]">
                          {overview.database.videoCount} Videos ·{' '}
                          {overview.database.mediaCount} Media ·{' '}
                          {overview.database.errorLogCount} Error Logs
                        </p>
                      </div>
                    </div>

                    {!overview.monitor.spotifyConfigured && (
                      <div className="border border-amber-500/30 bg-[#12100C] p-6">
                        <h2 className="font-display text-lg font-bold text-white mb-2">
                          Spotify Web API Setup Guide
                        </h2>
                        <p className="text-sm text-[#CCCCCC] mb-4">
                          Live automated Spotify Web API polling requires
                          server-side client credentials. Until configured, the
                          archive displays verified releases from Spotify Artist
                          ID{' '}
                          <code className="font-mono-tabular text-white">
                            {OFFICIAL_SPOTIFY_ARTIST_ID}
                          </code>{' '}
                          and manual studio entries without fabricating API runs.
                        </p>
                        <ol className="list-decimal list-inside space-y-1.5 text-xs text-[#9898A2]">
                          <li>
                            Create an application in the Spotify Developer
                            Dashboard (developer.spotify.com/dashboard).
                          </li>
                          <li>
                            Add server Secrets{' '}
                            <code className="text-white">SPOTIFY_CLIENT_ID</code>{' '}
                            and{' '}
                            <code className="text-white">
                              SPOTIFY_CLIENT_SECRET
                            </code>
                            .
                          </li>
                          <li>
                            Restart the server and click{' '}
                            <strong className="text-white">
                              Run Manual Sync Now
                            </strong>{' '}
                            below.
                          </li>
                        </ol>
                      </div>
                    )}

                    <div className="border border-white/10 bg-[#0D0D10] p-6 flex flex-wrap items-end justify-between gap-6">
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={handleManualSync}
                          disabled={syncing}
                          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`}
                            aria-hidden="true"
                          />
                          <span>
                            {syncing
                              ? 'Synchronizing...'
                              : 'Run Manual Sync Now'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDismissAnnouncements}
                          className="px-4 py-2.5 text-xs font-medium border border-white/15 text-[#EAEAEA] hover:border-white/40 cursor-pointer"
                        >
                          Clear New Release Badges
                        </button>
                      </div>

                      <form
                        onSubmit={handleIntervalUpdate}
                        className="flex flex-wrap items-end gap-3"
                      >
                        <div>
                          <label
                            htmlFor="monitor-interval-select"
                            className="block font-mono-tabular text-xs text-[#9898A2] mb-1.5"
                          >
                            Scheduled Check Interval
                          </label>
                          <select
                            id="monitor-interval-select"
                            value={intervalHours}
                            onChange={(e) =>
                              setIntervalHours(Number(e.target.value))
                            }
                            className="bg-[#060607] border border-white/15 px-3 py-2 text-xs font-mono-tabular text-white cursor-pointer"
                          >
                            <option value={1}>Every 1 Hour</option>
                            <option value={3}>Every 3 Hours</option>
                            <option value={6}>Every 6 Hours (Default)</option>
                            <option value={12}>Every 12 Hours</option>
                            <option value={24}>Every 24 Hours</option>
                          </select>
                        </div>
                        <button
                          type="submit"
                          className="px-4 py-2 text-xs font-medium bg-white text-[#060607] hover:bg-[#EAEAEA] cursor-pointer"
                        >
                          Save Schedule
                        </button>
                      </form>
                    </div>

                    {/* Detection History, Error Logs & Sync Runs */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="border border-white/10 bg-[#0D0D10] p-6">
                        <h3 className="font-display text-lg font-bold text-white mb-4">
                          Release Detection History
                        </h3>
                        <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                          {overview.detectionHistory.map((ev) => (
                            <div
                              key={ev.id}
                              className="border-b border-white/10 pb-3 last:border-b-0"
                            >
                              <p className="text-sm font-medium text-white">
                                {ev.releaseTitle}
                              </p>
                              <p className="font-mono-tabular text-xs text-[#9898A2] mt-1">
                                {ev.releaseType} · Official Release:{' '}
                                {ev.releaseDate} · Detected:{' '}
                                {ev.detectedAt.slice(0, 19).replace('T', ' ')}
                              </p>
                              <p className="font-mono-tabular text-xs text-[#767680] mt-0.5">
                                Source: {ev.source}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="border border-white/10 bg-[#0D0D10] p-6">
                        <h3 className="font-display text-lg font-bold text-white mb-4">
                          API Error Logs
                        </h3>
                        {overview.errorLogs.length === 0 ? (
                          <p className="text-xs text-[#9898A2]">
                            No API errors logged yet.
                          </p>
                        ) : (
                          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                            {overview.errorLogs.map((log) => (
                              <div
                                key={log.id}
                                className="border-b border-white/10 pb-3 last:border-b-0"
                              >
                                <p className="font-mono-tabular text-xs text-[#F87171]">
                                  {log.errorCode}{' '}
                                  {log.statusCode
                                    ? `(HTTP ${log.statusCode})`
                                    : ''}{' '}
                                  · {log.occurredAt.slice(0, 19).replace('T', ' ')}
                                </p>
                                <p className="text-xs text-[#CCCCCC] mt-1">
                                  {log.message}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="border border-white/10 bg-[#0D0D10] p-6">
                      <h3 className="font-display text-lg font-bold text-white mb-4">
                        Spotify Synchronization Executions
                      </h3>
                      {overview.syncLogs.length === 0 ? (
                        <p className="text-xs text-[#9898A2]">
                          No synchronization runs executed yet.
                        </p>
                      ) : (
                        <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                          {overview.syncLogs.map((s) => (
                            <div
                              key={s.id}
                              className="border-b border-white/10 pb-3 last:border-b-0 flex flex-wrap items-center justify-between gap-2"
                            >
                              <div>
                                <p className="font-mono-tabular text-xs text-white">
                                  [{s.trigger.toUpperCase()}] ·{' '}
                                  <span
                                    className={
                                      s.status === 'ok'
                                        ? 'text-emerald-400'
                                        : 'text-amber-400'
                                    }
                                  >
                                    {s.status}
                                  </span>{' '}
                                  · {s.syncedAt.slice(0, 19).replace('T', ' ')}
                                </p>
                                <p className="text-xs text-[#9898A2] mt-0.5">
                                  {s.message}
                                </p>
                              </div>
                              <span className="font-mono-tabular text-xs text-[#767680]">
                                Checked: {s.releasesChecked} · New:{' '}
                                {s.newReleasesFound}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
                </motion.div>
              </AnimatePresence>
            )
          )}
        </div>
      </div>
    </section>
  );
}

function KpiCard({
  index = 0,
  label,
  value,
  sub,
  icon: Icon,
}: {
  index?: number;
  label: string;
  value: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  const prefersReduced = Boolean(useReducedMotion());
  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0.4, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: MOTION_DURATION.base,
        delay: prefersReduced ? 0 : getStaggerDelaySec(index, 0.04, 0.2),
        ease: MOTION_EASE.expoOut,
      }}
      className="border border-white/15 bg-[#0D0D10] hover:border-white/25 transition-colors p-5"
    >
      <div className="flex items-center justify-between mb-2">
        <span className="font-mono-tabular text-[11px] text-[#9898A2] uppercase">
          {label}
        </span>
        <Icon className="w-4 h-4 text-[#D92B2B]" aria-hidden="true" />
      </div>
      <p className="font-display text-2xl font-bold text-white tabular-nums">
        {value}
      </p>
      <p className="font-mono-tabular text-xs text-[#767680] mt-1 truncate">
        {sub}
      </p>
    </motion.div>
  );
}

function QuickActionCard({
  title,
  body,
  cta,
  onClick,
}: {
  title: string;
  body: string;
  cta: string;
  onClick: () => void;
}) {
  return (
    <div className="border border-white/15 bg-[#0D0D10] hover:border-white/30 transition-colors p-5 flex flex-col justify-between gap-4">
      <div>
        <h3 className="font-display text-lg font-bold text-white mb-1.5">
          {title}
        </h3>
        <p className="text-xs text-[#9898A2] leading-relaxed">{body}</p>
      </div>
      <button
        type="button"
        onClick={onClick}
        className="ui-press self-start px-3.5 py-2 text-xs font-medium bg-white text-[#060607] hover:bg-[#EAEAEA] cursor-pointer transition-colors"
      >
        {cta}
      </button>
    </div>
  );
}
