import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Activity,
  AlertCircle,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  Eye,
  EyeOff,
  Gauge,
  KeyRound,
  Link2,
  ListFilter,
  Loader2,
  MessageSquare,
  Plus,
  Search,
  Server,
  ShieldCheck,
  Sparkles,
  Square,
  Star,
  Trash2,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import {NumeralSystem} from '../types';
import {formatDigits, toEnglishDigits} from '../lib/jalali';
import {useOnlineStatus} from '../lib/network';
import {
  AIBenchmarkResult,
  AICoachConfig,
  AICoachPersona,
  AICoachPrivacy,
  AIPinnedModelEntry,
  AIProviderProfile,
  AI_PERSONA_OPTIONS,
  DEFAULT_AI_MAX_TOKENS,
  benchmarkAIModel,
  benchmarkModelsList,
  createEmptyProviderProfile,
  fetchAvailableAIModels,
  getActiveAIConnection,
  getBenchmarkCache,
  getPinnedModelEntries,
  getProviderDisplayName,
  makeModelEntryKey,
  selectActiveModel,
  subscribeBenchmarkCache,
  syncActiveProviderFields,
} from '../lib/aiCoach';

interface AICoachSettingsCardProps {
  config: AICoachConfig;
  numeralSystem: NumeralSystem;
  onChange: (next: AICoachConfig) => void;
  onOpenChat?: () => void;
  compact?: boolean;
}

const PRIVACY_ITEMS: Array<{
  key: keyof AICoachPrivacy;
  title: string;
  desc: string;
}> = [
  {
    key: 'tasksAndRoutines',
    title: 'کارهای روزانه و روتین‌ها',
    desc: 'کارهای امروز، فردا، روتین‌ها و کارهای تیک‌نخورده اخیر',
  },
  {
    key: 'goalsAndSkills',
    title: 'اهداف چندبازه و مهارت‌ها',
    desc: 'اهداف فعال، درصد پیشرفت، مراحل کلیدی، مهارت‌ها و استریک',
  },
  {
    key: 'obstaclesAndFocus',
    title: 'آمار آسیب‌شناسی موانع و تایمر تمرکز',
    desc: 'دلایل تکرارشونده انجام نشدن کارها و دقایق تمرکز ۳۰ روز اخیر',
  },
  {
    key: 'nightReflections',
    title: 'گزارش‌های شبانه، درس‌ها و شکرگزاری‌ها',
    desc: 'خاموش به‌صورت پیش‌فرض · شامل متن گزارش شبانه ۷ روز اخیر',
  },
];

const MAX_TOKEN_PRESETS = [2048, 4096, 8192, 16384] as const;

export function formatLatencyFa(ms: number | null, num: NumeralSystem): string {
  if (ms === null || !Number.isFinite(ms)) return '—';
  if (ms < 1000) {
    return `${formatDigits(Math.round(ms), num)} میلی‌ثانیه`;
  }
  const sec = (ms / 1000).toFixed(2).replace(/\.?0+$/, '');
  return `${formatDigits(sec, num)} ثانیه`;
}

export function formatSpeedFa(
  tokensPerSec: number | null,
  totalMs: number,
  num: NumeralSystem
): string {
  if (tokensPerSec !== null && Number.isFinite(tokensPerSec) && tokensPerSec > 0) {
    return `${formatDigits(tokensPerSec.toFixed(1).replace(/\.0$/, ''), num)} توکن/ثانیه`;
  }
  return `کل: ${formatLatencyFa(totalMs, num)}`;
}

export function getBenchmarkStatusStyle(status: AIBenchmarkResult['status']): {
  badge: string;
  dot: string;
} {
  switch (status) {
    case 'fast':
      return {
        badge:
          'bg-emerald-500/12 border-emerald-500/35 text-emerald-700 dark:text-emerald-300',
        dot: 'bg-emerald-500',
      };
    case 'normal':
      return {
        badge: 'bg-amber-500/12 border-amber-500/35 text-amber-700 dark:text-amber-300',
        dot: 'bg-amber-500',
      };
    case 'congested':
      return {
        badge: 'bg-orange-500/12 border-orange-500/35 text-orange-700 dark:text-orange-300',
        dot: 'bg-orange-500',
      };
    case 'rate_limited':
    case 'error':
      return {
        badge: 'bg-rose-500/12 border-rose-500/35 text-rose-700 dark:text-rose-300',
        dot: 'bg-rose-500',
      };
  }
}

export const AICoachSettingsCard: React.FC<AICoachSettingsCardProps> = ({
  config,
  numeralSystem,
  onChange,
  onOpenChat,
  compact = false,
}) => {
  const isOnline = useOnlineStatus();
  const providers = config.providers ?? [];
  const activeConn = useMemo(() => getActiveAIConnection(config), [config]);
  const pinnedEntries = useMemo(() => getPinnedModelEntries(config), [config]);

  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (providers.length === 1 && providers[0]) {
      initial[providers[0].id] = true;
    } else if (config.activeProviderId) {
      initial[config.activeProviderId] = true;
    }
    return initial;
  });
  const [showKeyMap, setShowKeyMap] = useState<Record<string, boolean>>({});
  const [loadingModelsMap, setLoadingModelsMap] = useState<Record<string, boolean>>({});
  const [modelsErrorMap, setModelsErrorMap] = useState<Record<string, string | null>>({});
  const [modelSearchMap, setModelSearchMap] = useState<Record<string, string>>({});
  const [showAllModelsMap, setShowAllModelsMap] = useState<Record<string, boolean>>({});
  const [manualModelMap, setManualModelMap] = useState<Record<string, string>>({});

  // Live benchmark state synced with shared cache
  const [benchmarks, setBenchmarks] = useState<Record<string, AIBenchmarkResult>>(() =>
    getBenchmarkCache()
  );
  const [testingKeys, setTestingKeys] = useState<Record<string, boolean>>({});
  const [testingAll, setTestingAll] = useState(false);
  const benchAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return subscribeBenchmarkCache(() => {
      setBenchmarks(getBenchmarkCache());
    });
  }, []);

  useEffect(() => {
    return () => {
      benchAbortRef.current?.abort();
    };
  }, []);

  const currentMaxTokens = config.maxTokens || DEFAULT_AI_MAX_TOKENS;

  const commitConfig = (next: AICoachConfig) => {
    onChange(syncActiveProviderFields(next));
  };

  const updateProvider = (
    providerId: string,
    updater: (prev: AIProviderProfile) => AIProviderProfile,
    autoSelectModel?: string
  ) => {
    const nextProviders = providers.map((p) => (p.id === providerId ? updater(p) : p));
    const shouldAutoSelect =
      Boolean(autoSelectModel) &&
      (!activeConn.model || !activeConn.providerId);

    commitConfig({
      ...config,
      providers: nextProviders,
      activeProviderId: shouldAutoSelect ? providerId : config.activeProviderId,
      activeModel: shouldAutoSelect && autoSelectModel ? autoSelectModel : config.activeModel,
    });
  };

  const handleAddProvider = () => {
    const fresh = createEmptyProviderProfile();
    const nextProviders = [...providers, fresh];
    commitConfig({
      ...config,
      providers: nextProviders,
      activeProviderId: config.activeProviderId || fresh.id,
    });
    setExpandedIds((prev) => ({...prev, [fresh.id]: true}));
  };

  const handleDeleteProvider = (providerId: string) => {
    const nextProviders = providers.filter((p) => p.id !== providerId);
    const deletingActive = config.activeProviderId === providerId;
    commitConfig({
      ...config,
      providers: nextProviders,
      activeProviderId: deletingActive ? '' : config.activeProviderId,
      activeModel: deletingActive ? '' : config.activeModel,
    });
  };

  const handleClearAllProviders = () => {
    benchAbortRef.current?.abort();
    setTestingAll(false);
    setTestingKeys({});
    commitConfig({
      ...config,
      providers: [],
      activeProviderId: '',
      activeModel: '',
      baseUrl: '',
      apiKey: '',
      model: '',
      maxTokens: DEFAULT_AI_MAX_TOKENS,
    });
  };

  const handleFetchModels = async (provider: AIProviderProfile) => {
    if (loadingModelsMap[provider.id]) return;
    if (!isOnline) {
      setModelsErrorMap((prev) => ({
        ...prev,
        [provider.id]: 'اتصال اینترنت قطع است. برای دریافت لیست مدل‌ها به اینترنت متصل شوید.',
      }));
      return;
    }
    if (!provider.baseUrl.trim()) {
      setModelsErrorMap((prev) => ({
        ...prev,
        [provider.id]: 'لطفاً ابتدا آدرس سرور (Base URL) را وارد کن.',
      }));
      return;
    }
    setLoadingModelsMap((prev) => ({...prev, [provider.id]: true}));
    setModelsErrorMap((prev) => ({...prev, [provider.id]: null}));

    const res = await fetchAvailableAIModels(provider.baseUrl, provider.apiKey);
    if (res.ok) {
      updateProvider(provider.id, (prev) => ({
        ...prev,
        fetchedModels: res.models,
      }));
      setShowAllModelsMap((prev) => ({...prev, [provider.id]: true}));
    } else {
      setModelsErrorMap((prev) => ({...prev, [provider.id]: res.message}));
    }

    setLoadingModelsMap((prev) => ({...prev, [provider.id]: false}));
  };

  const handleToggleFavoriteModel = (provider: AIProviderProfile, modelId: string) => {
    const clean = modelId.trim();
    if (!clean) return;
    const exists = provider.favoriteModels.includes(clean);
    const nextFavs = exists
      ? provider.favoriteModels.filter((m) => m !== clean)
      : [...provider.favoriteModels, clean];

    const isRemovingActive =
      exists && config.activeProviderId === provider.id && config.activeModel.trim() === clean;

    const nextProviders = providers.map((p) =>
      p.id === provider.id ? {...p, favoriteModels: nextFavs} : p
    );

    if (!exists && (!activeConn.model || !activeConn.providerId)) {
      // Automatically activate first pinned model if none is active yet
      commitConfig({
        ...config,
        providers: nextProviders,
        activeProviderId: provider.id,
        activeModel: clean,
      });
      return;
    }

    if (isRemovingActive) {
      const nextSameProviderModel = nextFavs[0] ?? '';
      if (nextSameProviderModel) {
        commitConfig({
          ...config,
          providers: nextProviders,
          activeProviderId: provider.id,
          activeModel: nextSameProviderModel,
        });
      } else {
        const fallbackProvider = nextProviders.find((p) => p.favoriteModels.length > 0);
        commitConfig({
          ...config,
          providers: nextProviders,
          activeProviderId: fallbackProvider?.id ?? '',
          activeModel: fallbackProvider?.favoriteModels[0] ?? '',
        });
      }
      return;
    }

    commitConfig({
      ...config,
      providers: nextProviders,
    });
  };

  const handleAddManualModel = (provider: AIProviderProfile) => {
    const raw = (manualModelMap[provider.id] ?? '').trim();
    if (!raw) return;
    const nextFavs = provider.favoriteModels.includes(raw)
      ? provider.favoriteModels
      : [...provider.favoriteModels, raw];
    const nextFetched = provider.fetchedModels.includes(raw)
      ? provider.fetchedModels
      : [raw, ...provider.fetchedModels];

    updateProvider(
      provider.id,
      (prev) => ({
        ...prev,
        favoriteModels: nextFavs,
        fetchedModels: nextFetched,
      }),
      raw
    );
    setManualModelMap((prev) => ({...prev, [provider.id]: ''}));
  };

  const handleSelectActiveModel = (providerId: string, model: string) => {
    onChange(selectActiveModel(config, providerId, model));
  };

  const handleBenchmarkSingle = async (entry: AIPinnedModelEntry) => {
    if (testingKeys[entry.key] || !isOnline) return;
    setTestingKeys((prev) => ({...prev, [entry.key]: true}));
    try {
      await benchmarkAIModel(entry);
    } finally {
      setTestingKeys((prev) => ({...prev, [entry.key]: false}));
    }
  };

  const handleBenchmarkAll = async () => {
    if (testingAll) {
      benchAbortRef.current?.abort();
      benchAbortRef.current = null;
      setTestingAll(false);
      setTestingKeys({});
      return;
    }
    if (!isOnline) return;

    const testable = pinnedEntries.filter((e) => e.baseUrl && e.apiKey && e.model);
    if (testable.length === 0) return;

    const controller = new AbortController();
    benchAbortRef.current = controller;
    setTestingAll(true);

    const markAll: Record<string, boolean> = {};
    testable.forEach((e) => {
      markAll[e.key] = true;
    });
    setTestingKeys(markAll);

    try {
      await benchmarkModelsList(
        testable,
        (result) => {
          setTestingKeys((prev) => ({...prev, [result.key]: false}));
        },
        controller.signal
      );
    } finally {
      benchAbortRef.current = null;
      setTestingAll(false);
      setTestingKeys({});
    }
  };

  const fastestHealthyKey = useMemo(() => {
    let bestKey: string | null = null;
    let bestTtft = Infinity;
    for (const entry of pinnedEntries) {
      const r = benchmarks[entry.key];
      if (r && r.ok && r.ttftMs !== null && r.ttftMs < bestTtft) {
        bestTtft = r.ttftMs;
        bestKey = entry.key;
      }
    }
    return bestKey;
  }, [pinnedEntries, benchmarks]);

  const togglePrivacy = (key: keyof AICoachPrivacy) => {
    commitConfig({
      ...config,
      privacy: {
        ...config.privacy,
        [key]: !config.privacy[key],
      },
    });
  };

  const content = (
    <div className="space-y-4">
      {/* Header (only in full Settings card mode) */}
      {!compact && (
        <div className="flex items-center justify-between gap-2.5 border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-start gap-2 min-w-0">
            <Bot className="h-5 w-5 shrink-0 mt-0.5 text-[var(--accent)]" />
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-[var(--text-primary)] truncate">
                مربی هوش مصنوعی (Multi-API · OpenAI-Compatible)
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                چندین پروفایل API همزمان · انتخاب مدل‌های دلخواه · تست سرعت زنده · ذخیره فقط روی دستگاه خودت
              </p>
            </div>
          </div>

          {onOpenChat && (
            <button
              type="button"
              onClick={onOpenChat}
              className="min-h-[38px] px-3 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>باز کردن چت</span>
            </button>
          )}
        </div>
      )}

      {/* Offline Notice Banner (only when disconnected) */}
      {!isOnline && (
        <div className="p-3 rounded-xl bg-amber-500/12 border border-amber-500/35 text-amber-800 dark:text-amber-200 text-[11.5px] font-bold leading-relaxed flex items-start gap-2.5">
          <WifiOff className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            اتصال اینترنت قطع است. تمام پروفایل‌ها و مدل‌های ذخیره‌شده آماده هستند؛ اما دریافت لیست مدل‌ها و تست سرعت تا زمان اتصال مجدد به اینترنت غیرفعال است.
          </div>
        </div>
      )}

      {/* Offline & Privacy Guarantee Banner */}
      <div className="p-3 rounded-xl glass-inset text-[11.5px] text-[var(--text-secondary)] leading-relaxed flex items-start gap-2.5">
        <ShieldCheck className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" />
        <div>
          هیچ کلید یا سرور پیش‌فرضی در برنامه وجود ندارد. تمام پروفایل‌های API و کلیدها فقط در حافظه محلی همین دستگاه ذخیره می‌شوند و تا زمانی که پیامی نفرستی یا تست نگیری، برنامه ۱۰۰٪ آفلاین است.
        </div>
      </div>

      {/* 1. Multi-API Providers Manager */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Server className="h-4 w-4 text-[var(--accent)] shrink-0" />
            <h3 className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)] truncate">
              پروفایل‌های API ({formatDigits(providers.length, numeralSystem)})
            </h3>
          </div>

          <button
            type="button"
            onClick={handleAddProvider}
            className="min-h-[36px] px-3 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>افزودن API جدید</span>
          </button>
        </div>

        {providers.length === 0 ? (
          <div className="p-5 rounded-2xl glass-inset border border-dashed border-[var(--border-strong)] text-center space-y-3">
            <Server className="mx-auto h-7 w-7 text-[var(--accent)]" />
            <div className="space-y-1">
              <div className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
                هنوز پروفایل API تعریف نشده است
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed max-w-sm mx-auto">
                می‌توانی یک یا چند سرویس‌دهنده OpenAI-Compatible (مثلاً API اول، API دوم) اضافه کنی، مدل‌های دلخواهت را تیک بزنی و در صفحه چت با یک لمس بین آن‌ها جابه‌جا شوی.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddProvider}
              className="min-h-[40px] px-4 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>افزودن اولین پروفایل API</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {providers.map((provider, idx) => {
              const isExpanded = Boolean(expandedIds[provider.id]);
              const isActiveProvider = activeConn.providerId === provider.id;
              const displayName = getProviderDisplayName(provider, idx);
              const showKey = Boolean(showKeyMap[provider.id]);
              const isLoadingModels = Boolean(loadingModelsMap[provider.id]);
              const fetchError = modelsErrorMap[provider.id];
              const searchQuery = modelSearchMap[provider.id] ?? '';
              const showChecklist =
                provider.fetchedModels.length > 0 &&
                (showAllModelsMap[provider.id] ?? provider.favoriteModels.length === 0);
              const hasCreds = Boolean(provider.baseUrl.trim() && provider.apiKey.trim());

              const filteredFetched = searchQuery.trim()
                ? provider.fetchedModels.filter((m) =>
                    m.toLowerCase().includes(searchQuery.trim().toLowerCase())
                  )
                : provider.fetchedModels;

              return (
                <div
                  key={provider.id}
                  className={`rounded-2xl border transition-colors ${
                    isActiveProvider
                      ? 'border-[var(--accent)]/60 bg-[var(--bg-surface)]/80'
                      : 'border-[var(--border-subtle)] glass-inset'
                  }`}
                >
                  {/* Provider Card Header */}
                  <div className="p-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedIds((prev) => ({
                          ...prev,
                          [provider.id]: !prev[provider.id],
                        }))
                      }
                      className="flex-1 min-w-0 flex items-center gap-2.5 text-right cursor-pointer"
                    >
                      <Server
                        className={`h-4.5 w-4.5 shrink-0 ${
                          isActiveProvider ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)] truncate">
                            {displayName}
                          </span>
                          {isActiveProvider && activeConn.model && (
                            <span className="px-1.5 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-extrabold">
                              فعال
                            </span>
                          )}
                          {!hasCreds && (
                            <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                              ناقص
                            </span>
                          )}
                        </div>
                        <div className="text-[10.5px] text-[var(--text-muted)] flex items-center gap-1.5 truncate mt-0.5">
                          <span>
                            {formatDigits(provider.favoriteModels.length, numeralSystem)} مدل منتخب
                          </span>
                          {provider.baseUrl.trim() && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span
                                dir="ltr"
                                className="font-mono truncate max-w-[170px]"
                                style={{unicodeBidi: 'isolate'}}
                              >
                                {provider.baseUrl.trim().replace(/^https?:\/\//i, '')}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <span className="text-[var(--text-muted)] shrink-0">
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteProvider(provider.id)}
                      aria-label={`حذف ${displayName}`}
                      title="حذف این پروفایل API"
                      className="min-h-[34px] min-w-[34px] rounded-xl text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Provider Expanded Editor */}
                  {isExpanded && (
                    <div className="px-3 pb-3.5 pt-2 border-t border-[var(--border-subtle)] space-y-3">
                      {/* Profile Name */}
                      <div className="space-y-1">
                        <label
                          htmlFor={`prov-name-${provider.id}`}
                          className="text-[11.5px] font-bold text-[var(--text-primary)] flex items-center gap-1.5"
                        >
                          <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                          <span>نام دلخواه پروفایل</span>
                        </label>
                        <input
                          id={`prov-name-${provider.id}`}
                          type="text"
                          value={provider.name}
                          onChange={(e) =>
                            updateProvider(provider.id, (prev) => ({
                              ...prev,
                              name: e.target.value,
                            }))
                          }
                          placeholder={`مثلاً: API ${idx === 0 ? 'اول' : idx === 1 ? 'دوم' : formatDigits(idx + 1, numeralSystem)}`}
                          autoComplete="off"
                          className="w-full min-h-[40px] px-3 app-control glass-inset text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                        />
                      </div>

                      {/* Base URL */}
                      <div className="space-y-1">
                        <label
                          htmlFor={`prov-url-${provider.id}`}
                          className="text-[11.5px] font-bold text-[var(--text-primary)] flex items-center gap-1.5"
                        >
                          <Link2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                          <span>آدرس سرور (Base URL)</span>
                        </label>
                        <input
                          id={`prov-url-${provider.id}`}
                          type="url"
                          dir="ltr"
                          value={provider.baseUrl}
                          onChange={(e) =>
                            updateProvider(provider.id, (prev) => ({
                              ...prev,
                              baseUrl: e.target.value,
                            }))
                          }
                          placeholder="https://.../v1"
                          autoComplete="off"
                          spellCheck={false}
                          className="w-full min-h-[40px] px-3 app-control glass-inset text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                        />
                      </div>

                      {/* API Key */}
                      <div className="space-y-1">
                        <label
                          htmlFor={`prov-key-${provider.id}`}
                          className="text-[11.5px] font-bold text-[var(--text-primary)] flex items-center gap-1.5"
                        >
                          <KeyRound className="h-3.5 w-3.5 text-[var(--accent)]" />
                          <span>کلید اختصاصی (API Key)</span>
                        </label>
                        <div className="relative flex items-center">
                          <input
                            id={`prov-key-${provider.id}`}
                            type={showKey ? 'text' : 'password'}
                            dir="ltr"
                            value={provider.apiKey}
                            onChange={(e) =>
                              updateProvider(provider.id, (prev) => ({
                                ...prev,
                                apiKey: e.target.value,
                              }))
                            }
                            placeholder="کلید API این سرویس را وارد کن"
                            autoComplete="off"
                            spellCheck={false}
                            className="w-full min-h-[40px] pl-10 pr-3 app-control glass-inset text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setShowKeyMap((prev) => ({
                                ...prev,
                                [provider.id]: !prev[provider.id],
                              }))
                            }
                            aria-label={showKey ? 'مخفی کردن کلید API' : 'نمایش کلید API'}
                            className="absolute left-1 min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                          >
                            {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>

                      {/* Fetch Models Button + Manual Add Model */}
                      <div className="space-y-2 pt-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleFetchModels(provider)}
                            disabled={isLoadingModels || !provider.baseUrl.trim() || !isOnline}
                            className="min-h-[38px] px-3 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                          >
                            {isLoadingModels ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <ListFilter className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {isLoadingModels ? 'در حال دریافت...' : 'دریافت لیست مدل‌ها'}
                            </span>
                          </button>

                          {provider.fetchedModels.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setShowAllModelsMap((prev) => ({
                                  ...prev,
                                  [provider.id]: !showChecklist,
                                }))
                              }
                              className="min-h-[38px] px-3 app-control glass-inset border border-[var(--border-subtle)] text-[11.5px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <span>
                                {showChecklist
                                  ? 'بستن لیست کل مدل‌ها'
                                  : `انتخاب از ${formatDigits(provider.fetchedModels.length, numeralSystem)} مدل دریافت‌شده`}
                              </span>
                            </button>
                          )}
                        </div>

                        {fetchError && (
                          <div className="p-2.5 rounded-xl bg-rose-500/12 border border-rose-500/35 text-rose-700 dark:text-rose-300 text-[11px] font-bold flex items-start gap-2">
                            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                            <span>{fetchError}</span>
                          </div>
                        )}

                        {/* Manual model pin input */}
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            dir="ltr"
                            value={manualModelMap[provider.id] ?? ''}
                            onChange={(e) =>
                              setManualModelMap((prev) => ({
                                ...prev,
                                [provider.id]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddManualModel(provider);
                              }
                            }}
                            placeholder="یا نام مدل را دستی بنویس و اضافه کن..."
                            autoComplete="off"
                            spellCheck={false}
                            className="flex-1 min-h-[36px] px-2.5 app-control glass-inset text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddManualModel(provider)}
                            disabled={!(manualModelMap[provider.id] ?? '').trim()}
                            className="min-h-[36px] px-3 app-control glass-inset border border-[var(--border-strong)] hover:border-[var(--accent)] text-xs font-extrabold text-[var(--accent)] disabled:opacity-40 cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            افزودن مدل
                          </button>
                        </div>
                      </div>

                      {/* Pinned / Favorite Models of this Provider */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-extrabold text-[var(--text-secondary)] flex items-center gap-1">
                            <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                            <span>
                              مدل‌های منتخب این پروفایل ({formatDigits(provider.favoriteModels.length, numeralSystem)})
                            </span>
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)]">
                            فقط همین مدل‌ها در انتخابگر چت نمایش داده می‌شوند
                          </span>
                        </div>

                        {provider.favoriteModels.length === 0 ? (
                          <div className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)]/60 border border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                            هنوز مدلی برای این پروفایل تیک نخورده است. روی «دریافت لیست مدل‌ها» بزن یا نام مدل را دستی اضافه کن.
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {provider.favoriteModels.map((modelId) => {
                              const isCurrentActive =
                                activeConn.providerId === provider.id &&
                                activeConn.model === modelId;
                              const entryKey = makeModelEntryKey(provider.id, modelId);
                              const bRes = benchmarks[entryKey];
                              const bStyle = bRes ? getBenchmarkStatusStyle(bRes.status) : null;

                              return (
                                <div
                                  key={modelId}
                                  className={`inline-flex items-center gap-1 rounded-xl border pr-2 pl-1 py-1 text-[11px] transition-colors ${
                                    isCurrentActive
                                      ? 'btn-accent-grad border-transparent'
                                      : 'bg-[var(--bg-surface)] border-[var(--border-strong)] text-[var(--text-primary)]'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleSelectActiveModel(provider.id, modelId)}
                                    className="inline-flex items-center gap-1.5 cursor-pointer min-w-0"
                                    title="انتخاب به عنوان مدل فعال"
                                  >
                                    {isCurrentActive && <Check className="h-3 w-3 shrink-0" />}
                                    <span
                                      dir="ltr"
                                      className="font-mono font-bold truncate max-w-[180px]"
                                      style={{unicodeBidi: 'isolate'}}
                                    >
                                      {modelId}
                                    </span>
                                    {bRes && bStyle && (
                                      <span
                                        className={`h-2 w-2 rounded-full shrink-0 ${bStyle.dot}`}
                                        title={bRes.statusLabel}
                                      />
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleToggleFavoriteModel(provider, modelId)}
                                    aria-label={`حذف ${modelId} از منتخب‌ها`}
                                    className={`h-5 w-5 rounded-md flex items-center justify-center cursor-pointer transition-colors ${
                                      isCurrentActive
                                        ? 'hover:bg-white/20 text-white'
                                        : 'hover:bg-rose-500/15 text-[var(--text-muted)] hover:text-rose-500'
                                    }`}
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Searchable Checklist of Fetched Models (Tick only Favorites) */}
                      {showChecklist && provider.fetchedModels.length > 0 && (
                        <div className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)]/60 border border-[var(--border-subtle)] space-y-2">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <span className="text-[11px] font-extrabold text-[var(--text-primary)]">
                              مدل‌های دلخواه را تیک بزن ({formatDigits(provider.favoriteModels.length, numeralSystem)} از{' '}
                              {formatDigits(provider.fetchedModels.length, numeralSystem)})
                            </span>
                            {provider.fetchedModels.length > 5 && (
                              <div className="relative flex items-center">
                                <Search className="h-3.5 w-3.5 text-[var(--text-muted)] absolute right-2.5 pointer-events-none" />
                                <input
                                  type="text"
                                  dir="ltr"
                                  value={searchQuery}
                                  onChange={(e) =>
                                    setModelSearchMap((prev) => ({
                                      ...prev,
                                      [provider.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="جستجوی نام مدل..."
                                  className="h-7 pr-8 pl-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] w-full sm:w-48"
                                />
                              </div>
                            )}
                          </div>

                          <div className="max-h-48 overflow-y-auto space-y-1 pl-0.5">
                            {filteredFetched.length === 0 ? (
                              <div className="py-3 text-center text-[11px] text-[var(--text-muted)]">
                                مدلی با این نام پیدا نشد.
                              </div>
                            ) : (
                              filteredFetched.map((modelId) => {
                                const checked = provider.favoriteModels.includes(modelId);
                                return (
                                  <button
                                    key={modelId}
                                    type="button"
                                    onClick={() => handleToggleFavoriteModel(provider, modelId)}
                                    className={`w-full min-h-[34px] px-2.5 py-1.5 rounded-xl border flex items-center justify-between gap-2 text-right cursor-pointer transition-colors ${
                                      checked
                                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]/60 text-[var(--text-primary)]'
                                        : 'border-transparent bg-[var(--bg-surface)]/80 hover:border-[var(--border-strong)] text-[var(--text-secondary)]'
                                    }`}
                                  >
                                    <span
                                      dir="ltr"
                                      className="font-mono text-[11.5px] font-bold truncate flex-1 text-left"
                                      style={{unicodeBidi: 'isolate'}}
                                    >
                                      {modelId}
                                    </span>
                                    <span
                                      className={`h-4.5 w-4.5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                        checked
                                          ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                                          : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                                      }`}
                                    >
                                      {checked && <Check className="h-3 w-3" />}
                                    </span>
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. Live Model Speed & Congestion Benchmark */}
      {pinnedEntries.length > 0 && (
        <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Gauge className="h-4 w-4 text-[var(--accent)] shrink-0" />
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
                  تست سرعت و شلوغی مدل‌های منتخب
                </h3>
                <p className="text-[10.5px] text-[var(--text-muted)]">
                  اندازه‌گیری زنده پینگ شروع (TTFT)، سرعت تولید و وضعیت شلوغی سرور
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={!testingAll && !isOnline}
              onClick={() => void handleBenchmarkAll()}
              className={`min-h-[36px] px-3 app-control text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors ${
                testingAll
                  ? 'bg-rose-500/15 border border-rose-500/35 text-rose-600 dark:text-rose-400'
                  : 'btn-accent-grad'
              }`}
            >
              {testingAll ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>توقف تست</span>
                </>
              ) : (
                <>
                  <Activity className="h-3.5 w-3.5" />
                  <span>تست سرعت همه مدل‌ها</span>
                </>
              )}
            </button>
          </div>

          <div className="space-y-2">
            {pinnedEntries.map((entry) => {
              const isActive =
                activeConn.providerId === entry.providerId &&
                activeConn.model === entry.model;
              const isTesting = Boolean(testingKeys[entry.key]);
              const result = benchmarks[entry.key];
              const isFastest = fastestHealthyKey === entry.key && pinnedEntries.length > 1;
              const canTest = Boolean(entry.baseUrl && entry.apiKey && entry.model);
              const style = result ? getBenchmarkStatusStyle(result.status) : null;

              return (
                <div
                  key={entry.key}
                  className={`p-3 rounded-2xl border space-y-2 transition-colors ${
                    isActive
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]/35'
                      : 'border-[var(--border-subtle)] glass-inset'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          dir="ltr"
                          className="font-mono text-xs font-extrabold text-[var(--text-primary)] truncate max-w-[200px]"
                          style={{unicodeBidi: 'isolate'}}
                        >
                          {entry.model}
                        </span>
                        <span className="px-1.5 py-0.5 rounded-md bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] text-[10px] font-bold">
                          {entry.providerName}
                        </span>
                        {isFastest && (
                          <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold inline-flex items-center gap-0.5">
                            <Zap className="h-2.5 w-2.5" />
                            <span>سریع‌ترین</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={!canTest || isTesting || !isOnline}
                        onClick={() => void handleBenchmarkSingle(entry)}
                        title="تست سرعت زنده این مدل"
                        className="min-h-[32px] px-2.5 app-control glass-inset border border-[var(--border-strong)] hover:border-[var(--accent)] text-[11px] font-extrabold text-[var(--text-secondary)] hover:text-[var(--accent)] inline-flex items-center gap-1 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {isTesting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
                        ) : (
                          <Zap className="h-3.5 w-3.5" />
                        )}
                        <span>{isTesting ? 'در حال تست...' : 'تست'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSelectActiveModel(entry.providerId, entry.model)}
                        disabled={isActive}
                        className={`min-h-[32px] px-2.5 app-control text-[11px] font-extrabold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                          isActive
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 cursor-default'
                            : 'btn-accent-grad cursor-pointer'
                        }`}
                      >
                        {isActive ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>مدل فعال</span>
                          </>
                        ) : (
                          <span>انتخاب</span>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Benchmark 3-Metric Result Strip */}
                  {result && style && (
                    <div className="space-y-1.5 pt-1 border-t border-[var(--border-subtle)]/70">
                      <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                        <div className="px-2 py-1.5 rounded-xl bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)]">
                          <div className="text-[9.5px] text-[var(--text-muted)]">
                            شروع پاسخ (TTFT)
                          </div>
                          <div className="font-extrabold text-[var(--text-primary)] tabular-nums mt-0.5">
                            {formatLatencyFa(result.ttftMs, numeralSystem)}
                          </div>
                        </div>

                        <div className="px-2 py-1.5 rounded-xl bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)]">
                          <div className="text-[9.5px] text-[var(--text-muted)]">
                            سرعت تولید
                          </div>
                          <div className="font-extrabold text-[var(--text-primary)] tabular-nums mt-0.5 truncate">
                            {result.ok
                              ? formatSpeedFa(result.tokensPerSec, result.totalMs, numeralSystem)
                              : '—'}
                          </div>
                        </div>

                        <div className={`px-2 py-1.5 rounded-xl border ${style.badge}`}>
                          <div className="text-[9.5px] opacity-80">وضعیت سرور</div>
                          <div className="font-extrabold mt-0.5 truncate">
                            {result.statusLabel}
                          </div>
                        </div>
                      </div>

                      {!result.ok && result.errorMessage && (
                        <div className="text-[10.5px] text-rose-600 dark:text-rose-400 font-semibold leading-snug">
                          {result.errorMessage}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Max Tokens (Default 8192 for Reasoning models) */}
      <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="ai-max-tokens"
            className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5"
          >
            <Cpu className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>سقف توکن پاسخ (max_tokens)</span>
          </label>
          <span className="text-[11px] font-bold text-[var(--text-muted)] tabular-nums">
            فعلی: {formatDigits(currentMaxTokens, numeralSystem)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {MAX_TOKEN_PRESETS.map((preset) => {
            const active = currentMaxTokens === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => commitConfig({...config, maxTokens: preset})}
                className={`min-h-[34px] px-2.5 app-control text-xs font-extrabold tabular-nums cursor-pointer transition-all ${
                  active
                    ? 'btn-accent-grad'
                    : 'glass-inset text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {formatDigits(preset, numeralSystem)}
                {preset === 8192 ? ' (پیشنهادی)' : ''}
              </button>
            );
          })}

          <input
            id="ai-max-tokens"
            type="text"
            inputMode="numeric"
            dir="ltr"
            value={currentMaxTokens}
            onChange={(e) => {
              const raw = toEnglishDigits(e.target.value).replace(/\D/g, '');
              const parsed = Number(raw);
              if (!raw) {
                commitConfig({...config, maxTokens: DEFAULT_AI_MAX_TOKENS});
              } else if (Number.isFinite(parsed)) {
                commitConfig({
                  ...config,
                  maxTokens: Math.max(256, Math.min(32768, parsed)),
                });
              }
            }}
            aria-label="مقدار دلخواه max_tokens"
            className="w-24 min-h-[34px] px-2.5 app-control glass-inset text-xs font-mono font-bold text-center text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>
        <p className="text-[10.5px] text-[var(--text-muted)] leading-snug">
          برای مدل‌های استدلالی (Reasoning)، مقدار ۸۱۹۲ مانع از قطع شدن پاسخ قبل از بلوک عملیات‌ها می‌شود.
        </p>
      </div>

      {/* 4. Privacy Controls */}
      <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
        <div className="text-xs font-extrabold text-[var(--text-primary)]">
          کنترل حریم خصوصی و دسترسی مربی به داده‌ها
        </div>
        <div className="divide-y divide-[var(--border-subtle)] rounded-xl glass-inset px-3">
          {PRIVACY_ITEMS.map((item) => {
            const active = config.privacy[item.key];
            return (
              <div
                key={item.key}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] leading-snug">
                    {item.desc}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={active}
                  aria-label={item.title}
                  onClick={() => togglePrivacy(item.key)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    active ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]'
                  }`}
                >
                  <span
                    className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
                      active ? '-translate-x-5.5' : '-translate-x-1'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 5. Coach Persona */}
      <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
        <div className="text-xs font-extrabold text-[var(--text-primary)]">
          شخصیت و لحن پاسخگویی مربی
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
          {AI_PERSONA_OPTIONS.map((opt) => {
            const active = config.persona === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => commitConfig({...config, persona: opt.id as AICoachPersona})}
                className={`min-h-[44px] px-3 py-2 app-control text-right border transition-all cursor-pointer ${
                  active
                    ? 'btn-accent-grad border-transparent'
                    : 'glass-inset border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                }`}
              >
                <div className="text-xs font-extrabold whitespace-nowrap">{opt.label}</div>
                <div
                  className={`text-[10.5px] leading-snug mt-0.5 ${
                    active ? 'text-white/85' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {opt.shortDesc}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Clear All Providers Button */}
      {providers.length > 0 && (
        <div className="pt-2 border-t border-[var(--border-subtle)] flex justify-end">
          <button
            type="button"
            onClick={handleClearAllProviders}
            className="min-h-[38px] px-3 app-control glass-inset text-xs font-bold text-rose-600 dark:text-rose-400 border border-rose-500/30 hover:bg-rose-500/10 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>پاک کردن تمام پروفایل‌های API</span>
          </button>
        </div>
      )}
    </div>
  );

  if (compact) {
    return content;
  }

  return (
    <section data-tour="settings-ai-coach" className="app-card p-5">
      {content}
    </section>
  );
};
