import {
  AlertTriangle,
  Check,
  Cpu,
  History,
  Image as ImageIcon,
  RotateCcw,
  Sliders,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import React, { useMemo, useState } from 'react';
import type {
  AiEditHistoryEntry,
  AiEditProposal,
  AiProviderId,
  AiProviderInfo,
  MediaAssetRecord,
  SiteCmsState,
} from '../../shared/cmsTypes';
import { MOTION_DURATION, MOTION_EASE } from '../../shared/motionSystem';
import { MediaPickerModal } from './MediaPickerModal';

interface AiEditorWorkspaceProps {
  adminToken: string;
  draftCms: SiteCmsState;
  media: MediaAssetRecord[];
  providers: AiProviderInfo[];
  history: AiEditHistoryEntry[];
  onDraftApplied: (nextDraft: SiteCmsState) => void;
  onOverviewRefresh: () => Promise<void>;
  onCatalogUpdated: () => void;
  onSwitchToManual: () => void;
  onMessage: (msg: string) => void;
}

const STARTER_PROMPTS = [
  'Make the homepage more cinematic',
  'Make the music cards cleaner and minimal',
  'Improve the mobile layout',
  'Add a new section with my latest music video',
  'Change hero background using my uploaded image',
  'Reorganize the homepage cleanly',
];

export function AiEditorWorkspace({
  adminToken,
  draftCms,
  media,
  providers,
  history,
  onDraftApplied,
  onOverviewRefresh,
  onCatalogUpdated,
  onSwitchToManual,
  onMessage,
}: AiEditorWorkspaceProps) {
  const [providerId, setProviderId] = useState<AiProviderId>('local-architect');
  const [pageId, setPageId] = useState<string>(draftCms.pages[0]?.id || 'page-home');
  const [targetSectionId, setTargetSectionId] = useState<string>('');
  const [selectedMediaId, setSelectedMediaId] = useState<string>('');
  const [instruction, setInstruction] = useState('');
  const [autoApply, setAutoApply] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [applying, setApplying] = useState(false);
  const [activeProposal, setActiveProposal] = useState<AiEditProposal | null>(null);
  const [mediaModalOpen, setMediaModalOpen] = useState(false);
  const prefersReduced = Boolean(useReducedMotion());

  const activePage = useMemo(
    () => draftCms.pages.find((p) => p.id === pageId) ?? draftCms.pages[0],
    [draftCms.pages, pageId],
  );

  const selectedProvider =
    providers.find((p) => p.id === providerId) ?? providers[0];

  const selectedMedia = media.find((m) => m.id === selectedMediaId) ?? null;

  const handleGenerateProposal = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!instruction.trim()) return;
    setGenerating(true);
    try {
      const res = await fetch('/api/admin/ai/propose', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          providerId,
          instruction: instruction.trim(),
          currentDraft: draftCms,
          pageId,
          targetSectionId: targetSectionId || undefined,
          selectedMediaId: selectedMediaId || undefined,
          autoApply,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        proposal?: AiEditProposal;
        applied?: boolean;
        draft?: SiteCmsState;
        error?: string;
      };
      if (!res.ok || !data.proposal) {
        onMessage(data.error || 'Could not generate AI edit proposal.');
        return;
      }
      setActiveProposal(data.proposal);
      if (data.applied && data.draft) {
        onDraftApplied(data.draft);
        onMessage('Reversible AI proposal generated and applied to Draft.');
      } else {
        onMessage(
          data.proposal.isDestructive
            ? 'Proposal involves structural removal — review diff carefully before applying.'
            : 'AI proposal ready for review.',
        );
      }
      await onOverviewRefresh();
    } catch {
      onMessage('Network error contacting AI editor endpoint.');
    } finally {
      setGenerating(false);
    }
  };

  const handleApplyProposal = async (publishAfter: boolean) => {
    if (!activeProposal) return;
    setApplying(true);
    try {
      const res = await fetch(
        `/api/admin/ai/history/${encodeURIComponent(activeProposal.id)}/apply`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${adminToken}` },
        },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        draft?: SiteCmsState;
        error?: string;
      };
      if (!res.ok || !data.draft) {
        onMessage(data.error || 'Could not apply AI proposal.');
        return;
      }
      onDraftApplied(data.draft);

      if (publishAfter) {
        await fetch('/api/admin/cms/publish', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            draft: data.draft,
            summary: `AI Edit: ${activeProposal.instruction.slice(0, 90)}`,
            source: 'ai',
          }),
        });
        onCatalogUpdated();
        onMessage('AI proposal applied and published live to website.');
      } else {
        onMessage('AI proposal applied to Draft. Preview or publish whenever ready.');
      }

      setActiveProposal(null);
      await onOverviewRefresh();
    } catch {
      onMessage('Failed to apply AI edit.');
    } finally {
      setApplying(false);
    }
  };

  const handleRejectProposal = async () => {
    if (!activeProposal) return;
    await fetch(
      `/api/admin/ai/history/${encodeURIComponent(activeProposal.id)}/reject`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      },
    );
    setActiveProposal(null);
    onMessage('AI proposal rejected cleanly.');
    await onOverviewRefresh();
  };

  const handleUndoHistory = async (entryId: string) => {
    const res = await fetch(
      `/api/admin/ai/history/${encodeURIComponent(entryId)}/undo`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      },
    );
    const data = (await res.json()) as {
      ok?: boolean;
      draft?: SiteCmsState;
      error?: string;
    };
    if (!res.ok || !data.draft) {
      onMessage(data.error || 'Could not revert AI edit.');
      return;
    }
    onDraftApplied(data.draft);
    onMessage('Draft restored to exact pre-AI state.');
    await onOverviewRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="border border-white/15 bg-[#0D0D10] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono-tabular text-xs text-[#D92B2B] mb-1">
            Free &amp; Open-Source Website Architect
          </p>
          <h2 className="font-display text-2xl font-bold text-white">
            AI-Powered Website Editor
          </h2>
          <p className="text-xs text-[#9898A2] mt-1 max-w-2xl">
            Propose structural layouts, typography hierarchy refinements, media swaps,
            and mobile layout tuning using 100% free local analysis or optional free-tier
            open-source models — with diff review and 1-click Undo.
          </p>
        </div>

        <button
          type="button"
          onClick={onSwitchToManual}
          className="ui-press inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-white/15 text-white hover:border-[#D92B2B] transition-colors cursor-pointer"
        >
          <Sliders className="w-3.5 h-3.5 text-[#D92B2B]" aria-hidden="true" />
          <span>Switch to Visual Manual Editor</span>
        </button>
      </div>

      {/* Main Grid: Prompt Studio + Proposal Diff */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleGenerateProposal}
          className="lg:col-span-6 border border-white/15 bg-[#0D0D10] p-6 space-y-5"
        >
          {/* Provider Selector */}
          <div>
            <label
              htmlFor="ai-provider-select"
              className="block font-mono-tabular text-xs text-[#9898A2] mb-1.5"
            >
              Active AI Engine (Free Only)
            </label>
            <select
              id="ai-provider-select"
              value={providerId}
              onChange={(e) => setProviderId(e.target.value as AiProviderId)}
              className="w-full bg-[#060607] border border-white/15 px-3 py-2.5 text-xs text-white"
            >
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {p.available ? 'Ready' : 'Env Required'}
                </option>
              ))}
            </select>
            {selectedProvider && (
              <div className="mt-2 p-3 bg-[#060607] border border-white/10 text-[11px] space-y-1">
                <p className="font-mono-tabular text-white flex items-center gap-2">
                  <Cpu className="w-3.5 h-3.5 text-[#D92B2B]" aria-hidden="true" />
                  <span>
                    {selectedProvider.modelName} ·{' '}
                    {selectedProvider.costModel === 'free-local'
                      ? 'Free Local Execution'
                      : 'Free-Tier External Provider'}
                  </span>
                </p>
                <p className="text-[#9898A2]">{selectedProvider.limitsNotice}</p>
              </div>
            )}
          </div>

          {/* Scope Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ai-page-select"
                className="block font-mono-tabular text-xs text-[#9898A2] mb-1.5"
              >
                Target Page
              </label>
              <select
                id="ai-page-select"
                value={pageId}
                onChange={(e) => {
                  setPageId(e.target.value);
                  setTargetSectionId('');
                }}
                className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
              >
                {draftCms.pages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="ai-section-select"
                className="block font-mono-tabular text-xs text-[#9898A2] mb-1.5"
              >
                Optional Target Section
              </label>
              <select
                id="ai-section-select"
                value={targetSectionId}
                onChange={(e) => setTargetSectionId(e.target.value)}
                className="w-full bg-[#060607] border border-white/15 px-3 py-2 text-xs text-white"
              >
                <option value="">Auto-detect from prompt</option>
                {activePage?.sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Attached Uploaded Media */}
          <div className="p-3 bg-[#060607] border border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono-tabular text-[11px] text-[#9898A2]">
                Optional Uploaded Media Asset
              </p>
              <p className="text-xs text-white truncate">
                {selectedMedia ? selectedMedia.originalName : 'No uploaded asset attached'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {selectedMedia && (
                <button
                  type="button"
                  onClick={() => setSelectedMediaId('')}
                  className="px-2 py-1 text-xs text-[#9898A2] hover:text-white border border-white/15 cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setMediaModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#18181D] border border-white/15 text-white hover:border-[#D92B2B] cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[#D92B2B]" aria-hidden="true" />
                <span>Pick Image</span>
              </button>
            </div>
          </div>

          {/* Instruction Textarea */}
          <div>
            <label
              htmlFor="ai-instruction-textarea"
              className="block font-mono-tabular text-xs text-[#9898A2] mb-1.5"
            >
              Editing Instruction (English or Spanish)
            </label>
            <textarea
              id="ai-instruction-textarea"
              required
              rows={3}
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder='e.g. "Make the homepage more cinematic" or "Add a new section with my latest music video"'
              className="w-full bg-[#060607] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#D92B2B]"
            />
          </div>

          {/* Starter Prompt Presets */}
          <div>
            <p className="font-mono-tabular text-[11px] text-[#767680] mb-2">
              Quick Prompt Examples
            </p>
            <div className="flex flex-wrap gap-1.5">
              {STARTER_PROMPTS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setInstruction(preset)}
                  className="ui-press px-2.5 py-1 text-[11px] bg-[#060607] border border-white/10 text-[#EAEAEA] hover:border-[#D92B2B] hover:text-white transition-colors cursor-pointer text-left"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/10">
            <label className="inline-flex items-center gap-2 text-xs text-[#9898A2] cursor-pointer">
              <input
                type="checkbox"
                checked={autoApply}
                onChange={(e) => setAutoApply(e.target.checked)}
              />
              <span>Auto-apply reversible edits to Draft</span>
            </label>

            <button
              type="submit"
              disabled={generating || !instruction.trim()}
              className="ui-press inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{generating ? 'Analyzing Schema...' : 'Generate AI Proposal'}</span>
            </button>
          </div>
        </form>

        {/* Right Column: Proposal Diff Review Card */}
        <div className="lg:col-span-6 border border-white/15 bg-[#0D0D10] p-6 space-y-5">
          <p className="font-mono-tabular text-xs text-[#D92B2B] uppercase">
            Proposal Diff &amp; Safeguard Review
          </p>

          <AnimatePresence mode="wait">
            {!activeProposal ? (
              <motion.div
                key="proposal-empty"
                initial={prefersReduced ? { opacity: 1 } : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASE.expoOut }}
                className="border border-dashed border-white/15 p-8 text-center space-y-2"
              >
                <Sparkles className="w-6 h-6 text-[#767680] mx-auto" aria-hidden="true" />
                <p className="text-sm text-white">No pending AI proposal in review</p>
                <p className="text-xs text-[#9898A2]">
                  Submit an instruction on the left to inspect exact changed sections,
                  warnings, and diff summary before applying or publishing live.
                </p>
              </motion.div>
            ) : (
              <motion.div
                key={activeProposal.id}
                initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE.expoOut }}
                className="space-y-4"
              >
              <div className="p-4 bg-[#060607] border border-white/10 space-y-2">
                <p className="font-mono-tabular text-[11px] text-[#9898A2]">
                  {activeProposal.providerName}
                </p>
                <p className="text-sm font-medium text-white">
                  &ldquo;{activeProposal.instruction}&rdquo;
                </p>
                <p className="text-xs text-[#EAEAEA] leading-relaxed">
                  {activeProposal.summary}
                </p>
                <p className="text-xs text-[#9898A2]">
                  {activeProposal.explanation}
                </p>
              </div>

              {(activeProposal.isDestructive ||
                activeProposal.warnings.length > 0) && (
                <div
                  role="alert"
                  className="p-4 bg-[#231214] border border-[#D92B2B]/50 space-y-1.5"
                >
                  <p className="text-xs font-medium text-[#F87171] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      {activeProposal.isDestructive
                        ? 'Destructive Structural Edit Requires Confirmation'
                        : 'Advisory Warning'}
                    </span>
                  </p>
                  {activeProposal.warnings.map((w, i) => (
                    <p key={i} className="text-xs text-[#EAEAEA]">
                      {w}
                    </p>
                  ))}
                </div>
              )}

              <div>
                <p className="font-mono-tabular text-[11px] text-[#9898A2] mb-2">
                  Impacted Schema Keys / Section IDs (
                  {activeProposal.changedSectionIds.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {activeProposal.changedSectionIds.map((id) => (
                    <span
                      key={id}
                      className="px-2.5 py-1 bg-[#060607] border border-white/15 font-mono-tabular text-[11px] text-white"
                    >
                      {id}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-white/10">
                <button
                  type="button"
                  disabled={applying}
                  onClick={() => handleApplyProposal(false)}
                  className="ui-press inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-white text-[#060607] hover:bg-[#EAEAEA] cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Apply to Draft</span>
                </button>
                <button
                  type="button"
                  disabled={applying}
                  onClick={() => handleApplyProposal(true)}
                  className="ui-press inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#D92B2B] text-white hover:bg-[#b82222] cursor-pointer"
                >
                  <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Apply &amp; Publish Live</span>
                </button>
                <button
                  type="button"
                  onClick={handleRejectProposal}
                  className="ui-press inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-white/15 text-[#9898A2] hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reject</span>
                </button>
              </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* AI Edit History with 1-Click Undo */}
      <div className="border border-white/15 bg-[#0D0D10] p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
            <History className="w-4 h-4 text-[#D92B2B]" aria-hidden="true" />
            <span>AI Edit History &amp; Instant Rollback</span>
          </h3>
          <span className="font-mono-tabular text-xs text-[#9898A2]">
            {history.length} logged action(s)
          </span>
        </div>

        {history.length === 0 ? (
          <p className="text-xs text-[#9898A2]">
            No AI edit proposals generated yet.
          </p>
        ) : (
          <div className="divide-y divide-white/10 border border-white/10 bg-[#060607]">
            {history.map((entry) => (
              <div
                key={entry.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 font-mono-tabular text-[10px] border uppercase ${
                        entry.status === 'applied'
                          ? 'border-emerald-500/40 text-emerald-400'
                          : entry.status === 'reverted'
                            ? 'border-amber-500/40 text-amber-400'
                            : entry.status === 'rejected'
                              ? 'border-white/15 text-[#767680]'
                              : 'border-[#D92B2B]/50 text-[#D92B2B]'
                      }`}
                    >
                      {entry.status}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#767680]">
                      {new Date(entry.createdAt).toLocaleString()} ·{' '}
                      {entry.providerName}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-white">
                    {entry.instruction}
                  </p>
                  <p className="text-xs text-[#9898A2]">{entry.summary}</p>
                </div>

                {entry.status === 'applied' && (
                  <button
                    type="button"
                    onClick={() => handleUndoHistory(entry.id)}
                    className="ui-press inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-white/15 text-white hover:border-[#D92B2B] transition-colors cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#D92B2B]" aria-hidden="true" />
                    <span>Undo Change</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <MediaPickerModal
        key={mediaModalOpen ? 'ai-media-open' : 'ai-media-closed'}
        open={mediaModalOpen}
        adminToken={adminToken}
        media={media}
        filterCategory="image"
        title="Attach Uploaded Image to AI Instruction"
        onMediaUpdated={onOverviewRefresh}
        onSelect={(asset) => {
          setSelectedMediaId(asset.id);
          setMediaModalOpen(false);
        }}
        onClose={() => setMediaModalOpen(false)}
      />
    </div>
  );
}
