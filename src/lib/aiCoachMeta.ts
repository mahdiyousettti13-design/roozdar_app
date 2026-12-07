import type {
  ActiveTab,
  AppIconName,
  GoalHorizon,
  GoalTrackingMode,
  MentalResistance,
  TaskDifficulty,
  TaskPriority,
} from '../types';
import {
  jalaliToDateKey,
  pad2,
  shiftDateKey,
  toEnglishDigits,
} from './jalali';

export const AI_CONFIG_STORAGE_KEY = 'roozdar_ai_coach_config_v1';
export const AI_HISTORY_STORAGE_KEY = 'roozdar_ai_coach_conversations_v1';

export type AICoachPersona = 'friendly' | 'strict' | 'analytical';

export interface AICoachPrivacy {
  tasksAndRoutines: boolean;
  goalsAndSkills: boolean;
  obstaclesAndFocus: boolean;
  nightReflections: boolean;
}

export interface AIProviderProfile {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  fetchedModels: string[];
  favoriteModels: string[];
}

export interface AIPinnedModelEntry {
  key: string;
  providerId: string;
  providerName: string;
  baseUrl: string;
  apiKey: string;
  model: string;
}

export type AIBenchmarkStatus =
  | 'fast'
  | 'normal'
  | 'congested'
  | 'rate_limited'
  | 'error';

export interface AIBenchmarkResult {
  key: string;
  providerId: string;
  providerName: string;
  model: string;
  ok: boolean;
  status: AIBenchmarkStatus;
  statusLabel: string;
  ttftMs: number | null;
  totalMs: number;
  tokensPerSec: number | null;
  estimatedTokens: number;
  httpStatus: number | null;
  errorMessage?: string;
  testedAt: number;
}

export interface AICoachConfig {
  providers: AIProviderProfile[];
  activeProviderId: string;
  activeModel: string;
  // Kept synchronized with the active provider/model for full backward compatibility
  baseUrl: string;
  apiKey: string;
  model: string;
  maxTokens: number;
  persona: AICoachPersona;
  privacy: AICoachPrivacy;
}

export const DEFAULT_AI_MAX_TOKENS = 8192;

export const DEFAULT_AI_COACH_CONFIG: AICoachConfig = {
  providers: [],
  activeProviderId: '',
  activeModel: '',
  baseUrl: '',
  apiKey: '',
  model: '',
  maxTokens: DEFAULT_AI_MAX_TOKENS,
  persona: 'friendly',
  privacy: {
    tasksAndRoutines: true,
    goalsAndSkills: true,
    obstaclesAndFocus: true,
    nightReflections: false,
  },
};

export const AI_PERSONA_OPTIONS: Array<{
  id: AICoachPersona;
  label: string;
  shortDesc: string;
}> = [
  {
    id: 'friendly',
    label: 'دوستانه و انگیزشی',
    shortDesc: 'گرم، همراه، امیدوارکننده و واقع‌بین',
  },
  {
    id: 'strict',
    label: 'جدی و منظم',
    shortDesc: 'قاطع، ساختارمند، بدون تعارف و نتیجه‌محور',
  },
  {
    id: 'analytical',
    label: 'تحلیلگر و کوتاه',
    shortDesc: 'دقیق، داده‌محور، خلاصه و بدون حاشیه',
  },
];

export const AI_QUICK_PROMPTS: string[] = [
  'تحلیل آسیب‌شناسی موانع من',
  'برنامه فردام رو هوشمند بچین',
  'هدفم رو به کارهای روزانه بشکن',
  'نقاط ضعف این هفته‌ام چیه؟',
  'کارهای عقب‌افتاده رو ساماندهی کن',
];

export type AIActionType =
  | 'add_task'
  | 'update_task'
  | 'delete_task'
  | 'toggle_task'
  | 'carry_task_to_tomorrow'
  | 'add_missed_reason'
  | 'add_goal'
  | 'update_goal'
  | 'toggle_goal_milestone'
  | 'complete_goal'
  | 'add_routine'
  | 'toggle_routine'
  | 'add_habit'
  | 'add_custom_reward'
  | 'add_skill'
  | 'add_countdown'
  | 'add_preset'
  | 'update_night_reflection'
  | 'start_focus'
  | 'navigate';

export interface AIProposedAction {
  id: string;
  type: AIActionType;
  label: string;
  payload: Record<string, unknown>;
  status?: 'pending' | 'applied' | 'failed';
  resultNote?: string;
}

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  reasoning?: string;
  actions?: AIProposedAction[];
  createdAt: number;
  isError?: boolean;
}

export interface AIChatConversation {
  id: string;
  title: string;
  messages: AIChatMessage[];
  createdAt: number;
  updatedAt: number;
}

// --- Shared In-Memory Benchmark Store (Syncs Live Results Between Settings & Chat Switcher) ---
let benchmarkCache: Record<string, AIBenchmarkResult> = {};
const benchmarkListeners = new Set<() => void>();

export function getBenchmarkCache(): Record<string, AIBenchmarkResult> {
  return benchmarkCache;
}

export function setBenchmarkResult(result: AIBenchmarkResult): void {
  benchmarkCache = {
    ...benchmarkCache,
    [result.key]: result,
  };
  benchmarkListeners.forEach((fn) => fn());
}

export function clearBenchmarkCache(): void {
  benchmarkCache = {};
  benchmarkListeners.forEach((fn) => fn());
}

export function subscribeBenchmarkCache(listener: () => void): () => void {
  benchmarkListeners.add(listener);
  return () => {
    benchmarkListeners.delete(listener);
  };
}

// --- Pre-compiled Fast Thinking / Reasoning Stripper ---
const CLOSED_REASONING_RE =
  /<(?:think|thinking|thought|reasoning)\b[^>]*>[\s\S]*?<\/(?:think|thinking|thought|reasoning)>/gi;
const ORPHAN_CLOSE_REASONING_RE =
  /^[\s\S]*?<\/(?:think|thinking|thought|reasoning)>\s*/i;
const OPEN_REASONING_RE = /<(?:think|thinking|thought|reasoning)\b[^>]*>/i;
const STRAY_CLOSE_REASONING_RE = /<\/(?:think|thinking|thought|reasoning)>/gi;
const TRAILING_PARTIAL_REASONING_RE =
  /<(?:t(?:h(?:i(?:n(?:k(?:i(?:n(?:g)?)?)?)?)?|o(?:u(?:g(?:h(?:t)?)?)?)?)?)?|r(?:e(?:a(?:s(?:o(?:n(?:i(?:n(?:g)?)?)?)?)?)?)?)?)?$/i;
const TRAILING_PARTIAL_ACTION_RE =
  /<{1,3}(?:A(?:P(?:P(?:_(?:A(?:C(?:T(?:I(?:O(?:N(?:S)?)?)?)?)?)?)?)?)?)?)?$/i;

export function stripReasoningBlocks(
  rawText: string,
  extraReasoning = ''
): {cleanText: string; reasoning: string; isThinkingNow: boolean} {
  let text = typeof rawText === 'string' ? rawText : '';
  const trimmedExtra = extraReasoning ? extraReasoning.trim() : '';

  if (!text.includes('<')) {
    return {
      cleanText: text.trim(),
      reasoning: trimmedExtra,
      isThinkingNow: false,
    };
  }

  let isThinkingNow = false;
  text = text.replace(CLOSED_REASONING_RE, '');

  if (ORPHAN_CLOSE_REASONING_RE.test(text)) {
    text = text.replace(ORPHAN_CLOSE_REASONING_RE, '');
  }

  const openMatch = OPEN_REASONING_RE.exec(text);
  if (openMatch && openMatch.index !== undefined) {
    isThinkingNow = true;
    text = text.slice(0, openMatch.index);
  }

  text = text.replace(STRAY_CLOSE_REASONING_RE, '');

  if (text.includes('<')) {
    text = text.replace(TRAILING_PARTIAL_REASONING_RE, '');
  }

  return {
    cleanText: text.trim(),
    reasoning: trimmedExtra,
    isThinkingNow,
  };
}

export function stripPartialActionBlockForPreview(text: string): string {
  if (!text.includes('<')) return text;
  const startMarker = '<<<APP_ACTIONS>>>';
  const idx = text.indexOf(startMarker);
  if (idx !== -1) {
    return text
      .slice(0, idx)
      .replace(/```(?:json)?\s*$/i, '')
      .trim();
  }
  return text.replace(TRAILING_PARTIAL_ACTION_RE, '').trim();
}

export function sanitizeMessageForDisplay(rawText: string): string {
  const {cleanText} = stripReasoningBlocks(rawText);
  const startMarker = '<<<APP_ACTIONS>>>';
  const endMarker = '<<<END_APP_ACTIONS>>>';
  const startIdx = cleanText.indexOf(startMarker);
  if (startIdx === -1) return cleanText;

  const endIdx = cleanText.indexOf(endMarker, startIdx + startMarker.length);
  const before = cleanText
    .slice(0, startIdx)
    .replace(/```(?:json)?\s*$/i, '')
    .trimEnd();
  const after =
    endIdx !== -1
      ? cleanText
          .slice(endIdx + endMarker.length)
          .replace(/^\s*```/, '')
          .trimStart()
      : '';
  return [before, after].filter(Boolean).join('\n\n').trim();
}

// --- Multi-Provider & LocalStorage Helpers (Strictly On-Device, Zero Defaults for Credentials) ---

export function makeModelEntryKey(providerId: string, model: string): string {
  return `${providerId}::${model.trim()}`;
}

export function createEmptyProviderProfile(): AIProviderProfile {
  return {
    id: `ai_prov_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: '',
    baseUrl: '',
    apiKey: '',
    fetchedModels: [],
    favoriteModels: [],
  };
}

export function getProviderDisplayName(provider: Pick<AIProviderProfile, 'name'>, fallbackIndex?: number): string {
  const trimmed = provider.name.trim();
  if (trimmed) return trimmed;
  return typeof fallbackIndex === 'number' ? `API ${fallbackIndex + 1}` : 'پروفایل API';
}

export function syncActiveProviderFields(config: AICoachConfig): AICoachConfig {
  const providers = Array.isArray(config.providers) ? config.providers : [];
  let activeProvider =
    providers.find((p) => p.id === config.activeProviderId) ?? null;

  let activeModel = (config.activeModel || '').trim();

  if (!activeProvider && providers.length > 0) {
    activeProvider =
      providers.find(
        (p) => p.baseUrl.trim() && p.apiKey.trim() && p.favoriteModels.length > 0
      ) ??
      providers.find((p) => p.favoriteModels.length > 0) ??
      providers[0];
  }

  if (activeProvider) {
    if (!activeModel) {
      activeModel = activeProvider.favoriteModels[0] ?? '';
    }
    return {
      ...config,
      providers,
      activeProviderId: activeProvider.id,
      activeModel,
      baseUrl: activeProvider.baseUrl,
      apiKey: activeProvider.apiKey,
      model: activeModel,
    };
  }

  return {
    ...config,
    providers,
    activeProviderId: '',
    activeModel: '',
    baseUrl: '',
    apiKey: '',
    model: '',
  };
}

export function selectActiveModel(
  config: AICoachConfig,
  providerId: string,
  model: string
): AICoachConfig {
  const cleanModel = model.trim();
  const provider = config.providers.find((p) => p.id === providerId);
  if (!provider) return syncActiveProviderFields(config);
  return syncActiveProviderFields({
    ...config,
    activeProviderId: provider.id,
    activeModel: cleanModel,
  });
}

export function getActiveAIConnection(config: AICoachConfig): {
  providerId: string;
  providerName: string;
  baseUrl: string;
  apiKey: string;
  model: string;
} {
  const synced = syncActiveProviderFields(config);
  const idx = synced.providers.findIndex((p) => p.id === synced.activeProviderId);
  const provider = idx >= 0 ? synced.providers[idx] : null;
  return {
    providerId: provider?.id ?? '',
    providerName: provider ? getProviderDisplayName(provider, idx) : '',
    baseUrl: synced.baseUrl.trim(),
    apiKey: synced.apiKey.trim(),
    model: synced.model.trim(),
  };
}

export function getPinnedModelEntries(config: AICoachConfig): AIPinnedModelEntry[] {
  const entries: AIPinnedModelEntry[] = [];
  const providers = Array.isArray(config.providers) ? config.providers : [];
  providers.forEach((provider, idx) => {
    const providerName = getProviderDisplayName(provider, idx);
    const seen = new Set<string>();
    for (const rawModel of provider.favoriteModels) {
      const model = rawModel.trim();
      if (!model || seen.has(model)) continue;
      seen.add(model);
      entries.push({
        key: makeModelEntryKey(provider.id, model),
        providerId: provider.id,
        providerName,
        baseUrl: provider.baseUrl.trim(),
        apiKey: provider.apiKey.trim(),
        model,
      });
    }
  });
  return entries;
}

function sanitizeProviderProfile(raw: unknown): AIProviderProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<AIProviderProfile>;
  const id =
    typeof r.id === 'string' && r.id.trim().length > 0
      ? r.id.trim()
      : `ai_prov_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const fetchedModels = Array.isArray(r.fetchedModels)
    ? Array.from(
        new Set(
          r.fetchedModels
            .filter((m): m is string => typeof m === 'string')
            .map((m) => m.trim())
            .filter(Boolean)
        )
      )
    : [];
  const favoriteModels = Array.isArray(r.favoriteModels)
    ? Array.from(
        new Set(
          r.favoriteModels
            .filter((m): m is string => typeof m === 'string')
            .map((m) => m.trim())
            .filter(Boolean)
        )
      )
    : [];

  return {
    id,
    name: typeof r.name === 'string' ? r.name : '',
    baseUrl: typeof r.baseUrl === 'string' ? r.baseUrl : '',
    apiKey: typeof r.apiKey === 'string' ? r.apiKey : '',
    fetchedModels,
    favoriteModels,
  };
}

export function loadAIConfig(): AICoachConfig {
  const createFreshDefault = (): AICoachConfig => ({
    ...DEFAULT_AI_COACH_CONFIG,
    providers: [],
    privacy: {...DEFAULT_AI_COACH_CONFIG.privacy},
  });

  if (typeof window === 'undefined') return createFreshDefault();
  try {
    const raw = localStorage.getItem(AI_CONFIG_STORAGE_KEY);
    if (!raw) return createFreshDefault();

    const parsed = JSON.parse(raw) as Partial<AICoachConfig>;
    const rawPrivacy: Partial<AICoachPrivacy> =
      parsed.privacy && typeof parsed.privacy === 'object' ? parsed.privacy : {};
    const persona: AICoachPersona =
      parsed.persona === 'strict' || parsed.persona === 'analytical' || parsed.persona === 'friendly'
        ? parsed.persona
        : 'friendly';
    const rawMaxTokens =
      typeof parsed.maxTokens === 'number' && Number.isFinite(parsed.maxTokens)
        ? Math.max(256, Math.min(32768, Math.round(parsed.maxTokens)))
        : DEFAULT_AI_MAX_TOKENS;

    let providers: AIProviderProfile[] = [];
    let activeProviderId = typeof parsed.activeProviderId === 'string' ? parsed.activeProviderId : '';
    let activeModel = typeof parsed.activeModel === 'string' ? parsed.activeModel : '';

    if (Array.isArray(parsed.providers)) {
      providers = parsed.providers
        .map(sanitizeProviderProfile)
        .filter((p): p is AIProviderProfile => p !== null);
    } else {
      const legacyBase = typeof parsed.baseUrl === 'string' ? parsed.baseUrl : '';
      const legacyKey = typeof parsed.apiKey === 'string' ? parsed.apiKey : '';
      const legacyModel = typeof parsed.model === 'string' ? parsed.model.trim() : '';
      if (legacyBase.trim() || legacyKey.trim() || legacyModel) {
        const migratedId = `ai_prov_migrated_${Date.now()}`;
        providers = [
          {
            id: migratedId,
            name: 'API اول',
            baseUrl: legacyBase,
            apiKey: legacyKey,
            fetchedModels: legacyModel ? [legacyModel] : [],
            favoriteModels: legacyModel ? [legacyModel] : [],
          },
        ];
        activeProviderId = migratedId;
        activeModel = legacyModel;
      }
    }

    return syncActiveProviderFields({
      providers,
      activeProviderId,
      activeModel,
      baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : '',
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      model: typeof parsed.model === 'string' ? parsed.model : '',
      maxTokens: rawMaxTokens,
      persona,
      privacy: {
        tasksAndRoutines:
          typeof rawPrivacy.tasksAndRoutines === 'boolean'
            ? rawPrivacy.tasksAndRoutines
            : true,
        goalsAndSkills:
          typeof rawPrivacy.goalsAndSkills === 'boolean'
            ? rawPrivacy.goalsAndSkills
            : true,
        obstaclesAndFocus:
          typeof rawPrivacy.obstaclesAndFocus === 'boolean'
            ? rawPrivacy.obstaclesAndFocus
            : true,
        nightReflections:
          typeof rawPrivacy.nightReflections === 'boolean'
            ? rawPrivacy.nightReflections
            : false,
      },
    });
  } catch {
    return createFreshDefault();
  }
}

export function saveAIConfig(config: AICoachConfig): void {
  if (typeof window === 'undefined') return;
  try {
    const synced = syncActiveProviderFields(config);
    localStorage.setItem(AI_CONFIG_STORAGE_KEY, JSON.stringify(synced));
  } catch {
    // Ignore localStorage quota errors
  }
}

export function clearAIConfigAndHistory(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(AI_CONFIG_STORAGE_KEY);
    localStorage.removeItem(AI_HISTORY_STORAGE_KEY);
    clearBenchmarkCache();
  } catch {
    // Ignore storage errors
  }
}

export function isAIConfigReady(config: AICoachConfig): boolean {
  const conn = getActiveAIConnection(config);
  return conn.baseUrl.length > 0 && conn.apiKey.length > 0 && conn.model.length > 0;
}

export function stripSecretsFromAIConfig(rawConfig: unknown): Partial<AICoachConfig> | undefined {
  if (!rawConfig || typeof rawConfig !== 'object' || Array.isArray(rawConfig)) return undefined;
  const r = rawConfig as Partial<AICoachConfig>;
  const safeProviders = Array.isArray(r.providers)
    ? r.providers
        .map(sanitizeProviderProfile)
        .filter((p): p is AIProviderProfile => p !== null)
        .map((p) => ({
          ...p,
          apiKey: '',
        }))
    : undefined;
  return {
    ...r,
    apiKey: '',
    ...(safeProviders ? {providers: safeProviders} : {}),
  };
}

export function exportSanitizedAIConfigForBackup(): Partial<AICoachConfig> {
  const current = loadAIConfig();
  return {
    ...current,
    apiKey: '',
    providers: current.providers.map((p) => ({
      ...p,
      apiKey: '',
    })),
  };
}

function normalizeProviderUrlKey(url: string): string {
  return url.trim().replace(/\/+$/, '').toLowerCase();
}

export function importAIConfigFromBackup(rawConfig: unknown): void {
  if (!rawConfig || typeof rawConfig !== 'object') return;
  try {
    const incoming = rawConfig as Partial<AICoachConfig>;
    const existing = loadAIConfig();
    const existingKeyById = new Map<string, string>();
    const existingKeyByUrl = new Map<string, string>();
    for (const p of existing.providers) {
      if (p.apiKey.trim()) {
        existingKeyById.set(p.id, p.apiKey);
        const normUrl = normalizeProviderUrlKey(p.baseUrl);
        if (normUrl) existingKeyByUrl.set(normUrl, p.apiKey);
      }
    }

    const incomingProviders = Array.isArray(incoming.providers)
      ? incoming.providers
          .map(sanitizeProviderProfile)
          .filter((p): p is AIProviderProfile => p !== null)
          .map((p) => {
            const normUrl = normalizeProviderUrlKey(p.baseUrl);
            const preservedKey =
              existingKeyById.get(p.id) ||
              (normUrl ? existingKeyByUrl.get(normUrl) : undefined) ||
              '';
            return {
              ...p,
              apiKey: preservedKey,
            };
          })
      : existing.providers;

    const nextActiveId =
      typeof incoming.activeProviderId === 'string' && incoming.activeProviderId
        ? incoming.activeProviderId
        : existing.activeProviderId;
    const matchedActiveProvider = incomingProviders.find((p) => p.id === nextActiveId);
    const normIncomingBase =
      typeof incoming.baseUrl === 'string' ? normalizeProviderUrlKey(incoming.baseUrl) : '';
    const preservedTopKey =
      matchedActiveProvider?.apiKey ||
      (normIncomingBase ? existingKeyByUrl.get(normIncomingBase) : undefined) ||
      (normIncomingBase && normalizeProviderUrlKey(existing.baseUrl) === normIncomingBase
        ? existing.apiKey
        : '');

    const merged: AICoachConfig = syncActiveProviderFields({
      ...existing,
      ...(incoming.persona ? {persona: incoming.persona} : {}),
      ...(typeof incoming.maxTokens === 'number' ? {maxTokens: incoming.maxTokens} : {}),
      ...(incoming.privacy && typeof incoming.privacy === 'object'
        ? {privacy: {...existing.privacy, ...incoming.privacy}}
        : {}),
      providers: incomingProviders.length > 0 ? incomingProviders : existing.providers,
      activeProviderId: nextActiveId,
      activeModel:
        typeof incoming.activeModel === 'string' && incoming.activeModel
          ? incoming.activeModel
          : existing.activeModel,
      baseUrl: typeof incoming.baseUrl === 'string' ? incoming.baseUrl : existing.baseUrl,
      apiKey: preservedTopKey,
      model: typeof incoming.model === 'string' ? incoming.model : existing.model,
    });
    saveAIConfig(merged);
  } catch {
    // Safe ignore
  }
}

export function exportAIConversationsForBackup(): AIChatConversation[] {
  return loadAIConversations();
}

export function importAIConversationsFromBackup(
  rawConversations: unknown,
  mode: 'replace' | 'merge'
): void {
  if (!Array.isArray(rawConversations)) return;
  try {
    const incoming = rawConversations
      .filter((c): c is AIChatConversation => Boolean(c && typeof c === 'object' && typeof c.id === 'string' && Array.isArray(c.messages)))
      .slice(0, 10)
      .map((conv) => ({
        ...conv,
        title: typeof conv.title === 'string' && conv.title.trim() ? conv.title : 'گفتگوی مربی',
        updatedAt: typeof conv.updatedAt === 'number' && Number.isFinite(conv.updatedAt) ? conv.updatedAt : Date.now(),
        messages: conv.messages
          .filter(
            (m): m is AIChatMessage =>
              Boolean(
                m &&
                  typeof m === 'object' &&
                  typeof m.id === 'string' &&
                  (m.role === 'user' || m.role === 'assistant') &&
                  typeof m.content === 'string'
              )
          )
          .slice(-50)
          .map((m) =>
            m.role === 'assistant' && !m.isError
              ? {
                  ...m,
                  content: sanitizeMessageForDisplay(m.content),
                  reasoning: undefined,
                }
              : m
          ),
      }));

    if (mode === 'replace') {
      saveAIConversations(incoming);
      return;
    }

    const existing = loadAIConversations();
    const byId = new Map<string, AIChatConversation>();
    for (const c of existing) byId.set(c.id, c);
    for (const c of incoming) {
      const prev = byId.get(c.id);
      if (!prev || c.updatedAt >= prev.updatedAt) {
        byId.set(c.id, c);
      }
    }
    const merged = Array.from(byId.values())
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 10);
    saveAIConversations(merged);
  } catch {
    // Safe ignore
  }
}

export function loadAIConversations(): AIChatConversation[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(AI_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((c): c is AIChatConversation => Boolean(c && typeof c.id === 'string' && Array.isArray(c.messages)))
      .slice(0, 10)
      .map((conv) => ({
        ...conv,
        title: typeof conv.title === 'string' && conv.title.trim() ? conv.title : 'گفتگوی مربی',
        updatedAt: typeof conv.updatedAt === 'number' && Number.isFinite(conv.updatedAt) ? conv.updatedAt : Date.now(),
        messages: conv.messages
          .filter(
            (m): m is AIChatMessage =>
              Boolean(
                m &&
                  typeof m === 'object' &&
                  typeof m.id === 'string' &&
                  (m.role === 'user' || m.role === 'assistant') &&
                  typeof m.content === 'string'
              )
          )
          .slice(-50)
          .map((m) =>
            m.role === 'assistant' && !m.isError
              ? {
                  ...m,
                  content: sanitizeMessageForDisplay(m.content),
                  reasoning: undefined,
                }
              : m
          ),
      }));
  } catch {
    return [];
  }
}

export function saveAIConversations(conversations: AIChatConversation[]): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = conversations.slice(0, 10).map((conv) => ({
      ...conv,
      messages: conv.messages.slice(-50),
    }));
    localStorage.setItem(AI_HISTORY_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore localStorage quota errors
  }
}

export function createNewConversation(firstPrompt?: string): AIChatConversation {
  const now = Date.now();
  const title = firstPrompt
    ? firstPrompt.trim().slice(0, 42)
    : 'گفتگوی جدید با مربی';
  return {
    id: `ai_conv_${now}_${Math.random().toString(36).slice(2, 7)}`,
    title,
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

// --- URL, Time & Action Normalization Helpers ---

function normalizeBaseOriginUrl(
  rawBaseUrl: string
): {ok: true; base: string} | {ok: false; error: string} {
  const cleaned = rawBaseUrl
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/chat\/completions$/i, '')
    .replace(/\/models$/i, '')
    .replace(/\/+$/, '');
  if (!cleaned) {
    return {ok: false, error: 'آدرس Base URL وارد نشده است.'};
  }
  if (!/^https?:\/\//i.test(cleaned)) {
    return {
      ok: false,
      error: 'آدرس Base URL باید با https:// یا http:// شروع شود.',
    };
  }
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {ok: false, error: 'پروتکل Base URL معتبر نیست.'};
    }
  } catch {
    return {ok: false, error: 'فرمت آدرس Base URL معتبر نیست.'};
  }
  return {ok: true, base: cleaned};
}

export function buildChatCompletionsUrl(
  rawBaseUrl: string
): {ok: true; url: string} | {ok: false; error: string} {
  const res = normalizeBaseOriginUrl(rawBaseUrl);
  if (!res.ok) return res;
  return {ok: true, url: `${res.base}/chat/completions`};
}

export function buildModelsUrl(
  rawBaseUrl: string
): {ok: true; url: string} | {ok: false; error: string} {
  const res = normalizeBaseOriginUrl(rawBaseUrl);
  if (!res.ok) return res;
  return {ok: true, url: `${res.base}/models`};
}

export function normalizeTime24(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const eng = toEnglishDigits(raw).trim();
  const match = /^(\d{1,2}):(\d{1,2})$/.exec(eng);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return `${pad2(h)}:${pad2(m)}`;
}

export function normalizeDateKey(raw: unknown, todayKey: string): string | null {
  if (typeof raw !== 'string') return null;
  const eng = toEnglishDigits(raw).trim();
  if (!eng) return null;

  const lower = eng.toLowerCase().replace(/\u200c/g, ' ').replace(/\s+/g, ' ');
  if (lower === 'today' || lower === 'امروز') {
    return todayKey;
  }
  if (lower === 'tomorrow' || lower === 'فردا') {
    return shiftDateKey(todayKey, 1);
  }
  if (
    lower === 'day_after_tomorrow' ||
    lower === 'day after tomorrow' ||
    lower === 'پس فردا' ||
    lower === 'پسفردا'
  ) {
    return shiftDateKey(todayKey, 2);
  }
  if (lower === 'yesterday' || lower === 'دیروز') {
    return shiftDateKey(todayKey, -1);
  }

  const dateMatch = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(eng);
  if (dateMatch) {
    const y = Number(dateMatch[1]);
    const m = Number(dateMatch[2]);
    const d = Number(dateMatch[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      if (y >= 1300 && y <= 1550) {
        return jalaliToDateKey(y, m, d);
      }
      if (y >= 2000 && y <= 2150) {
        return `${y}-${pad2(m)}-${pad2(d)}`;
      }
    }
  }

  return null;
}

export function resolveActionDateKey(
  payload: Record<string, unknown>,
  todayKey: string
): string {
  const candidates = [
    payload.dateKey,
    payload.date_key,
    payload.date,
    payload.day,
    payload.forDate,
    payload.targetDateKey,
    payload.targetDate,
  ];
  for (const candidate of candidates) {
    const resolved = normalizeDateKey(candidate, todayKey);
    if (resolved) return resolved;
  }

  const rawOffset = payload.dayOffset ?? payload.day_offset ?? payload.offsetDays;
  if (typeof rawOffset === 'number' && Number.isFinite(rawOffset)) {
    const clamped = Math.max(-30, Math.min(365, Math.round(rawOffset)));
    return shiftDateKey(todayKey, clamped);
  }
  if (typeof rawOffset === 'string' && /^-?\d+$/.test(toEnglishDigits(rawOffset).trim())) {
    const parsed = Number(toEnglishDigits(rawOffset).trim());
    const clamped = Math.max(-30, Math.min(365, parsed));
    return shiftDateKey(todayKey, clamped);
  }
  return todayKey;
}

export const ALLOWED_PRIORITIES: TaskPriority[] = [
  'urgent_important',
  'important',
  'urgent',
  'normal',
];
export const ALLOWED_DIFFICULTIES: TaskDifficulty[] = ['easy', 'medium', 'hard'];
export const ALLOWED_RESISTANCES: MentalResistance[] = ['none', 'medium', 'high'];
export const ALLOWED_HORIZONS: GoalHorizon[] = ['week', 'month', 'year', 'long_term', 'custom'];
export const ALLOWED_TRACKING_MODES: GoalTrackingMode[] = ['milestones', 'numeric', 'open'];
export const ALLOWED_TABS: ActiveTab[] = ['plan', 'today', 'growth', 'progress', 'hub', 'settings'];
export const ALLOWED_ICONS: AppIconName[] = [
  'book',
  'briefcase',
  'heart',
  'palette',
  'wallet',
  'code',
  'dumbbell',
  'brain',
  'music',
  'globe',
  'sparkles',
  'flame',
  'trophy',
  'gift',
  'coffee',
  'gamepad',
  'film',
  'star',
  'target',
  'graduation',
  'plane',
  'calendar',
  'flag',
  'zap',
];
