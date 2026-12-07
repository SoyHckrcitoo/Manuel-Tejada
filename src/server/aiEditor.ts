import crypto from 'node:crypto';
import {
  cloneCmsState,
  diffCmsChangedSections,
  proposeLocalAiCmsEdit,
  validateCmsState,
} from '../shared/cmsLogic';
import type {
  AiEditProposal,
  AiProviderId,
  AiProviderInfo,
  MediaAssetRecord,
  SiteCmsState,
} from '../shared/cmsTypes';
import type { ReleaseRecord, VideoItem } from '../shared/types';

export function getAvailableAiProviders(): AiProviderInfo[] {
  const ollamaUrl = process.env.OLLAMA_BASE_URL?.trim();
  const ollamaModel = process.env.OLLAMA_MODEL?.trim() || 'qwen2.5:7b-instruct';

  const hfKey = process.env.HUGGINGFACE_API_KEY?.trim();
  const hfModel =
    process.env.HUGGINGFACE_MODEL?.trim() || 'Qwen/Qwen2.5-7B-Instruct';

  const orKey = process.env.OPENROUTER_API_KEY?.trim();
  const orModel =
    process.env.OPENROUTER_MODEL?.trim() ||
    'meta-llama/llama-3.3-70b-instruct:free';

  return [
    {
      id: 'local-architect',
      name: 'Design Architect Engine (Built-In)',
      available: true,
      costModel: 'free-local',
      limitsNotice:
        'Runs locally on your server with zero external API keys, zero token fees, and no usage caps.',
      modelName: 'Deterministic CMS Architect v1',
    },
    {
      id: 'ollama',
      name: 'Ollama Open-Source Local LLM',
      available: Boolean(ollamaUrl),
      costModel: 'free-local',
      limitsNotice: ollamaUrl
        ? `Connected to self-hosted Ollama (${ollamaModel}). Limited only by host hardware.`
        : 'Not configured. Set OLLAMA_BASE_URL in server secrets to run open-source local models.',
      modelName: ollamaModel,
    },
    {
      id: 'huggingface',
      name: 'Hugging Face Free Inference API',
      available: Boolean(hfKey),
      costModel: 'free-tier-external',
      limitsNotice: hfKey
        ? `Uses HF Serverless free tier (${hfModel}). Subject to Hugging Face hourly rate limits.`
        : 'Not configured. Add HUGGINGFACE_API_KEY in Secrets to enable free-tier open-source inference.',
      modelName: hfModel,
    },
    {
      id: 'openrouter',
      name: 'OpenRouter Free Models',
      available: Boolean(orKey && orModel.endsWith(':free')),
      costModel: 'free-tier-external',
      limitsNotice: orKey
        ? orModel.endsWith(':free')
          ? `Restricted strictly to :free model (${orModel}). Subject to daily free-tier request quotas.`
          : 'Blocked: OPENROUTER_MODEL must end with :free to prevent paid API charges.'
        : 'Not configured. Add OPENROUTER_API_KEY with a :free model in Secrets.',
      modelName: orModel,
    },
  ];
}

function extractFirstJsonObject(raw: string): unknown | null {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
}

function buildDesignSystemPrompt(params: {
  instruction: string;
  currentCms: SiteCmsState;
  pageId: string;
  mediaAssets: MediaAssetRecord[];
  videos: VideoItem[];
}): string {
  const page =
    params.currentCms.pages.find((p) => p.id === params.pageId) ??
    params.currentCms.pages[0];
  const conciseSections = page.sections.map((s) => ({
    id: s.id,
    kind: s.kind,
    name: s.name,
    visible: s.visible,
    layoutVariant: s.layoutVariant,
    heading: s.heading,
    mediaUrl: s.mediaUrl,
  }));
  const mediaList = params.mediaAssets.slice(0, 12).map((m) => ({
    id: m.id,
    name: m.originalName,
    category: m.category,
    url: m.url,
  }));
  const videoList = params.videos.slice(0, 6).map((v) => ({
    id: v.id,
    title: v.title,
    thumbnailUrl: v.thumbnailUrl,
  }));

  return `You are an expert web design architect editing the Manuel Tejada electronic artist website.
Preserve the obsidian (#060607) and crimson (#D92B2B) identity and existing data integrations.
Admin instruction: ${JSON.stringify(params.instruction)}
Active page ID: ${page.id}
Current page sections: ${JSON.stringify(conciseSections)}
Uploaded Media Library items: ${JSON.stringify(mediaList)}
Videos: ${JSON.stringify(videoList)}

Respond strictly with valid JSON matching:
{
  "summary": "short crisp summary of changes",
  "explanation": "why these design adjustments work",
  "isDestructive": false,
  "warnings": [],
  "sectionUpdates": [{ "id": "...", "heading": "...", "subheading": "...", "layoutVariant": "cinematic|editorial|split|centered|minimal", "visible": true, "mediaUrl": "..." }],
  "newSections": []
}`;
}

async function queryExternalFreeLlm(params: {
  providerId: AiProviderId;
  prompt: string;
}): Promise<Record<string, unknown> | null> {
  if (params.providerId === 'ollama') {
    const base = process.env.OLLAMA_BASE_URL?.trim();
    const model = process.env.OLLAMA_MODEL?.trim() || 'qwen2.5:7b-instruct';
    if (!base) return null;
    const res = await fetch(`${base.replace(/\/$/, '')}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, prompt: params.prompt, stream: false }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { response?: string };
    const parsed = data.response ? extractFirstJsonObject(data.response) : null;
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, unknown>)
      : null;
  }

  if (params.providerId === 'huggingface') {
    const key = process.env.HUGGINGFACE_API_KEY?.trim();
    const model =
      process.env.HUGGINGFACE_MODEL?.trim() || 'Qwen/Qwen2.5-7B-Instruct';
    if (!key) return null;
    const res = await fetch(
      `https://api-inference.huggingface.co/models/${encodeURIComponent(model)}/v1/chat/completions`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: params.prompt }],
          max_tokens: 900,
          temperature: 0.3,
        }),
        signal: AbortSignal.timeout(15_000),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    const parsed = content ? extractFirstJsonObject(content) : null;
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, unknown>)
      : null;
  }

  if (params.providerId === 'openrouter') {
    const key = process.env.OPENROUTER_API_KEY?.trim();
    const model =
      process.env.OPENROUTER_MODEL?.trim() ||
      'meta-llama/llama-3.3-70b-instruct:free';
    // Enforce zero paid calls
    if (!key || !model.endsWith(':free')) return null;
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: params.prompt }],
        max_tokens: 900,
        temperature: 0.3,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    const parsed = content ? extractFirstJsonObject(content) : null;
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, unknown>)
      : null;
  }

  return null;
}

export async function generateAiCmsProposal(params: {
  providerId: AiProviderId;
  instruction: string;
  currentCms: SiteCmsState;
  pageId: string;
  targetSectionId?: string;
  selectedMediaId?: string;
  mediaAssets: MediaAssetRecord[];
  videos: VideoItem[];
  releases: ReleaseRecord[];
}): Promise<AiEditProposal> {
  const proposalId = `ai-${crypto.randomBytes(4).toString('hex')}`;
  const nowIso = new Date().toISOString();
  const providers = getAvailableAiProviders();
  const chosen = providers.find((p) => p.id === params.providerId);

  // If external free-tier or Ollama is selected & configured, attempt it cleanly
  if (
    params.providerId !== 'local-architect' &&
    chosen?.available
  ) {
    try {
      const prompt = buildDesignSystemPrompt(params);
      const rawReply = await queryExternalFreeLlm({
        providerId: params.providerId,
        prompt,
      });
      if (rawReply) {
        const next = cloneCmsState(params.currentCms);
        const page =
          next.pages.find((p) => p.id === params.pageId) ?? next.pages[0];
        const updates = Array.isArray(rawReply.sectionUpdates)
          ? rawReply.sectionUpdates
          : [];
        for (const u of updates) {
          if (!u || typeof u !== 'object') continue;
          const patch = u as Record<string, unknown>;
          const sec = page.sections.find((s) => s.id === patch.id);
          if (!sec) continue;
          if (typeof patch.heading === 'string') sec.heading = patch.heading.slice(0, 140);
          if (typeof patch.subheading === 'string')
            sec.subheading = patch.subheading.slice(0, 300);
          if (typeof patch.visible === 'boolean') sec.visible = patch.visible;
          if (
            typeof patch.layoutVariant === 'string' &&
            ['editorial', 'split', 'centered', 'minimal', 'cinematic'].includes(
              patch.layoutVariant,
            )
          ) {
            sec.layoutVariant = patch.layoutVariant as typeof sec.layoutVariant;
          }
          if (typeof patch.mediaUrl === 'string' && patch.mediaUrl.trim()) {
            sec.mediaUrl = patch.mediaUrl.trim();
          }
        }
        const validated = validateCmsState(next);
        if (validated) {
          return {
            id: proposalId,
            instruction: params.instruction,
            providerId: chosen.id,
            providerName: chosen.name,
            summary:
              typeof rawReply.summary === 'string'
                ? rawReply.summary
                : `Applied AI edits via ${chosen.name}.`,
            explanation:
              typeof rawReply.explanation === 'string'
                ? rawReply.explanation
                : chosen.limitsNotice,
            changedSectionIds: diffCmsChangedSections(
              params.currentCms,
              validated,
            ),
            isDestructive: Boolean(rawReply.isDestructive),
            warnings: Array.isArray(rawReply.warnings)
              ? rawReply.warnings.map(String)
              : [],
            proposedCms: validated,
            createdAt: nowIso,
          };
        }
      }
    } catch {
      // Fall through gracefully to free local engine with clear warning
    }
  }

  const localProposal = proposeLocalAiCmsEdit({
    instruction: params.instruction,
    currentCms: params.currentCms,
    pageId: params.pageId,
    targetSectionId: params.targetSectionId,
    selectedMediaId: params.selectedMediaId,
    mediaAssets: params.mediaAssets,
    videos: params.videos,
    releases: params.releases,
    proposalId,
    nowIso,
  });

  if (params.providerId !== 'local-architect' && (!chosen || !chosen.available)) {
    localProposal.warnings.unshift(
      `${chosen?.name || params.providerId} is unavailable or unconfigured; fell back to Built-In Design Architect Engine (Free · Local).`,
    );
  }

  return localProposal;
}
