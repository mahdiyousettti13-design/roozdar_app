import {Capacitor, registerPlugin} from '@capacitor/core';
import {
  AppSettings,
  DayRecord,
  GOAL_HORIZON_META,
  GamificationState,
  RoutineItem,
} from '../types';
import {computeDayProgress, getActiveRoutinesForDate} from './stats';
import {
  computeChelleStatus,
  getActiveChellesForDate,
  getMinutesUntilLogicalDayEnd,
} from './chelle';
import {
  getOverallLevelInfo,
  getSkillLevelInfo,
  isChelleCompletedLocked,
  isRoutineCompletedLocked,
  isSubtaskCompletedLocked,
  isTaskCompletedLocked,
} from './gamification';
import {computeGoalEffortStats} from './goals';
import {diffDateKeysInDays, formatShortPersianDate} from './jalali';

export type WidgetKind =
  | 'today_tasks'
  | 'chelle_ring'
  | 'daily_summary'
  | 'skills_progress'
  | 'goals_progress'
  | 'instant_habits'
  | 'countdowns';

export type WidgetSurfaceStyle = 'theme' | 'glass' | 'accent' | 'contrast';
export type WidgetSizePreset = 'compact' | 'expanded';

/**
 * Per-widget independent configuration stored by unique instance key (never coupled globally).
 */
export interface SingleWidgetSettings {
  surface: WidgetSurfaceStyle;
  opacityPercent: number; // 65..100
  size: WidgetSizePreset;
  onlyPendingTasks?: boolean;
  selectedChelleId?: string;
  maxItems?: number;
}

export interface PendingNativeWidgetAction {
  type: 'toggle_task' | 'toggle_subtask' | 'toggle_routine' | 'toggle_chelle' | 'trigger_habit';
  id: string;
  subtaskId?: string;
  dateKey: string;
  direction?: 'pos' | 'neg';
  timestamp: number;
}

interface RoozdarWidgetsPluginInterface {
  syncSnapshot(options: {json: string}): Promise<void>;
  drainPendingActions(): Promise<{actionsJson: string}>;
  refreshAllWidgets(): Promise<void>;
  setFullscreen(options: {enabled: boolean; bgHex?: string; isLightBg?: boolean}): Promise<void>;
  syncSystemBars(options: {fullscreen: boolean; bgHex?: string; isLightBg?: boolean}): Promise<void>;
  getActiveAppIcon(): Promise<{activeIcon: string}>;
  setAppIcon(options: {iconKey: string}): Promise<{changed: boolean; activeIcon: string}>;
}

const RoozdarWidgetsNative = registerPlugin<RoozdarWidgetsPluginInterface>(
  'RoozdarWidgets'
);

export const WIDGET_SNAPSHOT_STORAGE_KEY = 'roozdar_widget_snapshot_v1';
const SINGLE_WIDGET_PREF_PREFIX = 'roozdar_widget_pref_v2_';

export const WIDGET_CATALOG_META: Record<
  WidgetKind,
  {
    title: string;
    shortTitle: string;
    subtitle: string;
    defaultMaxItems: number;
  }
> = {
  today_tasks: {
    title: 'کارهای امروز',
    shortTitle: 'کارهای امروز',
    subtitle: 'نمایش خلاصه کارها، روتین‌ها و چله‌های امروز با تیک مستقیم',
    defaultMaxItems: 6,
  },
  chelle_ring: {
    title: 'چله ۴۰ روزه',
    shortTitle: 'چله ۴۰ روزه',
    subtitle: 'حلقه مرحله‌بندی ۴۰ روزه، محافظ‌ها و تیک سریع امروز',
    defaultMaxItems: 1,
  },
  daily_summary: {
    title: 'خلاصه روز',
    shortTitle: 'خلاصه روز',
    subtitle: 'درصد انجام کارهای امروز، سطح و زمان باقی‌مانده',
    defaultMaxItems: 1,
  },
  skills_progress: {
    title: 'پیشرفت مهارت‌ها',
    shortTitle: 'مهارت‌ها',
    subtitle: 'سطح و نوار پیشرفت XP مهارت‌های برتر',
    defaultMaxItems: 4,
  },
  goals_progress: {
    title: 'پیشرفت اهداف',
    shortTitle: 'اهداف',
    subtitle: 'درصد پیشرفت و مراحل انجام‌شده اهداف فعال',
    defaultMaxItems: 4,
  },
  instant_habits: {
    title: 'عادت‌های لحظه‌ای',
    shortTitle: 'عادت‌ها',
    subtitle: 'ثبت سریع عادت‌های مثبت و منفی با یک لمس',
    defaultMaxItems: 4,
  },
  countdowns: {
    title: 'شمارش معکوس رویدادها',
    shortTitle: 'رویدادها',
    subtitle: 'روزهای باقی‌مانده تا تاریخ‌های مهم',
    defaultMaxItems: 3,
  },
};

const VALID_KINDS = new Set<WidgetKind>(Object.keys(WIDGET_CATALOG_META) as WidgetKind[]);

export function getDefaultSingleWidgetSettings(kind: WidgetKind): SingleWidgetSettings {
  return {
    surface: 'theme',
    opacityPercent: 100,
    size: 'expanded',
    onlyPendingTasks: false,
    maxItems: WIDGET_CATALOG_META[kind].defaultMaxItems,
  };
}

export function loadSingleWidgetSettings(
  kind: WidgetKind,
  instanceId = 'default'
): SingleWidgetSettings {
  const def = getDefaultSingleWidgetSettings(kind);
  try {
    const raw = localStorage.getItem(`${SINGLE_WIDGET_PREF_PREFIX}${kind}_${instanceId}`);
    if (!raw) return def;
    const p = JSON.parse(raw) as Partial<SingleWidgetSettings>;
    return {
      surface:
        p.surface === 'glass' || p.surface === 'accent' || p.surface === 'contrast'
          ? p.surface
          : 'theme',
      opacityPercent:
        typeof p.opacityPercent === 'number' && Number.isFinite(p.opacityPercent)
          ? Math.max(65, Math.min(100, Math.round(p.opacityPercent)))
          : 100,
      size: p.size === 'compact' ? 'compact' : 'expanded',
      onlyPendingTasks: Boolean(p.onlyPendingTasks),
      selectedChelleId:
        typeof p.selectedChelleId === 'string' ? p.selectedChelleId : undefined,
      maxItems:
        typeof p.maxItems === 'number' && Number.isFinite(p.maxItems)
          ? Math.max(2, Math.min(12, Math.round(p.maxItems)))
          : def.maxItems,
    };
  } catch {
    return def;
  }
}

export function saveSingleWidgetSettings(
  kind: WidgetKind,
  next: SingleWidgetSettings,
  instanceId = 'default'
): void {
  try {
    localStorage.setItem(
      `${SINGLE_WIDGET_PREF_PREFIX}${kind}_${instanceId}`,
      JSON.stringify(next)
    );
  } catch {
    // Ignore storage errors
  }
}

export function parseStandaloneWidgetParam(): {
  kind: WidgetKind;
  instanceId: string;
  chelleId?: string;
} | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('widget');
    if (!raw || !VALID_KINDS.has(raw as WidgetKind)) return null;
    return {
      kind: raw as WidgetKind,
      instanceId: params.get('wid') || 'default',
      chelleId: params.get('chelleId') || undefined,
    };
  } catch {
    return null;
  }
}

function cssColorToHex(raw: string, fallback: string): string {
  const v = raw.trim();
  if (!v) return fallback;
  if (/^#[0-9a-fA-F]{6}$/.test(v)) return v;
  if (/^#[0-9a-fA-F]{3}$/.test(v)) {
    return `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`;
  }
  const m = v.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (m) {
    const hex = (n: string) =>
      Math.max(0, Math.min(255, Number(n) || 0))
        .toString(16)
        .padStart(2, '0');
    return `#${hex(m[1])}${hex(m[2])}${hex(m[3])}`;
  }
  return fallback;
}

export interface NativeWidgetSnapshot {
  version: 2;
  updatedAt: number;
  todayKey: string;
  dateLabel: string;
  hoursLeftToday: number;
  gamificationEnabled: boolean;
  theme: {
    mode: AppSettings['themeMode'];
    accentPreset: AppSettings['accentPreset'];
    accentColor: string;
    bgCanvas: string;
    bgCard: string;
    bgSurface: string;
    borderColor: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    isDark: boolean;
    numeralSystem: AppSettings['numeralSystem'];
  };
  progress: {
    done: number;
    total: number;
    percent: number;
    level: number;
    totalXp: number;
    coins: number;
    pendingCoins: number;
    focusMinutes: number;
  };
  todayItems: Array<{
    id: string;
    kind: 'task' | 'routine' | 'chelle';
    title: string;
    completed: boolean;
    locked?: boolean;
    badge?: string;
    meta?: string;
    color?: string;
    subtasks?: Array<{
      id: string;
      title: string;
      completed: boolean;
      locked?: boolean;
    }>;
  }>;
  chelles: Array<{
    id: string;
    title: string;
    color: string;
    completedDays: number;
    activeDayNumber: number;
    daysRemaining: number;
    targetDays: number;
    bestStreak: number;
    percent: number;
    doneToday: boolean;
    lockedToday?: boolean;
    isCycleCompleted: boolean;
    shieldsRemaining: number;
    maxShields: number;
  }>;
  skills: Array<{
    id: string;
    name: string;
    color: string;
    level: number;
    percent: number;
    xp: number;
  }>;
  goals: Array<{
    id: string;
    title: string;
    color: string;
    horizonLabel: string;
    percent: number;
    milestonesDone: number;
    milestonesTotal: number;
    label: string;
  }>;
  habits: Array<{
    id: string;
    title: string;
    polarity: 'positive' | 'negative' | 'both';
    posCount: number;
    negCount: number;
    score: number;
  }>;
  countdowns: Array<{
    id: string;
    title: string;
    color: string;
    daysLeft: number;
    targetJalaliKey: string;
  }>;
}

function isAndroidNative(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

interface CachedWidgetThemeColors {
  key: string;
  accentColor: string;
  bgCanvas: string;
  bgCard: string;
  bgSurface: string;
  borderColor: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
}

let cachedWidgetThemeColors: CachedWidgetThemeColors | null = null;

function resolveWidgetThemeColors(settings: AppSettings, isDark: boolean): CachedWidgetThemeColors {
  const key = `${settings.themeMode}:${settings.accentPreset}:${settings.customAccentHex ?? ''}:${isDark ? '1' : '0'}`;
  if (cachedWidgetThemeColors && cachedWidgetThemeColors.key === key) {
    return cachedWidgetThemeColors;
  }

  let accentColor = '#2563eb';
  let bgCanvas = isDark ? '#050b16' : '#f1f5f9';
  let bgCard = isDark ? '#0f172a' : '#ffffff';
  let bgSurface = isDark ? '#1e293b' : '#f8fafc';
  let borderColor = isDark ? '#334155' : '#cbd5e1';
  let textPrimary = isDark ? '#f8fafc' : '#0f172a';
  let textSecondary = isDark ? '#cbd5e1' : '#334155';
  let textMuted = isDark ? '#94a3b8' : '#64748b';

  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    const inline = root.style;
    const readVar = (name: string, cs: CSSStyleDeclaration | null): string =>
      inline.getPropertyValue(name) || (cs ? cs.getPropertyValue(name) : '');
    const needsComputed = !inline.getPropertyValue('--accent') || !inline.getPropertyValue('--bg-canvas');
    const cs = needsComputed ? getComputedStyle(root) : null;

    accentColor = cssColorToHex(readVar('--accent', cs), accentColor);
    bgCanvas = cssColorToHex(readVar('--bg-canvas', cs), bgCanvas);
    bgCard = cssColorToHex(readVar('--bg-card', cs) || readVar('--bg-surface', cs), bgCard);
    bgSurface = cssColorToHex(readVar('--bg-surface', cs), bgSurface);
    borderColor = cssColorToHex(readVar('--border-strong', cs), borderColor);
    textPrimary = cssColorToHex(readVar('--text-primary', cs), textPrimary);
    textSecondary = cssColorToHex(readVar('--text-secondary', cs), textSecondary);
    textMuted = cssColorToHex(readVar('--text-muted', cs), textMuted);
  }

  cachedWidgetThemeColors = {
    key,
    accentColor,
    bgCanvas,
    bgCard,
    bgSurface,
    borderColor,
    textPrimary,
    textSecondary,
    textMuted,
  };
  return cachedWidgetThemeColors;
}

/**
 * Writes the live, theme-matched snapshot to localStorage AND forwards it to the
 * native Android RoozdarWidgets Capacitor plugin so all placed independent
 * home-screen AppWidgets update immediately with exact theme colors and data.
 */
export function syncWidgetBridgeSnapshot(
  todayKey: string,
  todayRecord: DayRecord,
  days: Record<string, DayRecord>,
  routines: RoutineItem[],
  gamification: GamificationState,
  settings: AppSettings
): NativeWidgetSnapshot {
  const num = settings.numeralSystem;
  const chelles = gamification.chelles ?? [];
  const activeChelles = getActiveChellesForDate(todayKey, chelles);
  const activeRoutines = getActiveRoutinesForDate(todayKey, routines);
  const progress = computeDayProgress(
    todayRecord,
    routines,
    settings.includeRoutinesInProgress,
    todayKey,
    chelles
  );
  const levelInfo = getOverallLevelInfo(gamification.totalXp);
  const minsLeft = getMinutesUntilLogicalDayEnd(settings.dayStartHour);
  const hoursLeftToday = Math.max(0, Math.floor(minsLeft / 60));

  const isDark =
    typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : true;

  const {
    accentColor,
    bgCanvas,
    bgCard,
    bgSurface,
    borderColor,
    textPrimary,
    textSecondary,
    textMuted,
  } = resolveWidgetThemeColors(settings, isDark);

  const todayItems: NativeWidgetSnapshot['todayItems'] = [
    ...activeChelles.map((ch) => {
      const st = computeChelleStatus(ch, todayKey);
      const target = ch.targetDays || 40;
      const completed = st.doneToday || Boolean(todayRecord.chelleCompletions?.[ch.id]);
      const locked = completed && isChelleCompletedLocked(todayRecord, ch.id);
      return {
        id: ch.id,
        kind: 'chelle' as const,
        title: ch.title,
        completed,
        locked,
        badge: 'چله',
        meta: `روز ${completed ? st.cycleProgressDays : st.activeDayNumber} از ${target}`,
        color: ch.color || '#d97706',
      };
    }),
    ...activeRoutines.map((rt) => {
      const completed = Boolean(todayRecord.routineCompletions[rt.id]);
      return {
        id: rt.id,
        kind: 'routine' as const,
        title: rt.title,
        completed,
        locked: completed && isRoutineCompletedLocked(todayRecord, rt.id),
        badge: 'روتین',
        color: '#e11d48',
      };
    }),
    ...todayRecord.tasks.map((t) => {
      const taskLocked = t.completed && isTaskCompletedLocked(todayRecord, t.id);
      return {
        id: t.id,
        kind: 'task' as const,
        title: t.title,
        completed: t.completed,
        locked: taskLocked,
        color: accentColor,
        subtasks:
          t.subtasks.length > 0
            ? t.subtasks.map((s) => ({
                id: s.id,
                title: s.title,
                completed: s.completed,
                locked:
                  s.completed &&
                  (taskLocked || isSubtaskCompletedLocked(todayRecord, t.id, s.id)),
              }))
            : undefined,
      };
    }),
  ];

  const snapshot: NativeWidgetSnapshot = {
    version: 2,
    updatedAt: Date.now(),
    todayKey,
    dateLabel: formatShortPersianDate(todayKey, num),
    hoursLeftToday,
    gamificationEnabled: settings.gamificationEnabled,
    theme: {
      mode: settings.themeMode,
      accentPreset: settings.accentPreset,
      accentColor,
      bgCanvas,
      bgCard,
      bgSurface,
      borderColor,
      textPrimary,
      textSecondary,
      textMuted,
      isDark,
      numeralSystem: num,
    },
    progress: {
      done: progress.completed,
      total: progress.total,
      percent: progress.percent,
      level: levelInfo.level,
      totalXp: gamification.totalXp,
      coins: gamification.coins,
      pendingCoins: gamification.pendingCoins ?? 0,
      focusMinutes: todayRecord.focusMinutes ?? 0,
    },
    todayItems,
    chelles: activeChelles.map((ch) => {
      const st = computeChelleStatus(ch, todayKey);
      const doneToday = st.doneToday || Boolean(todayRecord.chelleCompletions?.[ch.id]);
      return {
        id: ch.id,
        title: ch.title,
        color: ch.color || '#d97706',
        completedDays: st.cycleProgressDays,
        activeDayNumber: st.activeDayNumber,
        daysRemaining: st.daysRemaining,
        targetDays: ch.targetDays || 40,
        bestStreak: st.bestStreak,
        percent: st.percent,
        doneToday,
        lockedToday: doneToday && isChelleCompletedLocked(todayRecord, ch.id),
        isCycleCompleted: st.isCycleCompleted,
        shieldsRemaining: st.shieldsRemaining,
        maxShields: st.maxShields,
      };
    }),
    skills: [...gamification.skills]
      .sort((a, b) => b.xp - a.xp)
      .slice(0, 12)
      .map((sk) => {
        const info = getSkillLevelInfo(sk.xp);
        return {
          id: sk.id,
          name: sk.name,
          color: sk.color || accentColor,
          level: info.level,
          percent: info.percent,
          xp: sk.xp,
        };
      }),
    goals: gamification.goals
      .filter((g) => g.status === 'active')
      .slice(0, 12)
      .map((g) => {
        const eff = computeGoalEffortStats(
          g,
          days,
          routines,
          gamification.focusSessions,
          todayKey,
          gamification.chelles ?? [],
          gamification.workouts ?? []
        );
        return {
          id: g.id,
          title: g.title,
          color: g.color || accentColor,
          horizonLabel: GOAL_HORIZON_META[g.horizon]?.label ?? '',
          percent: eff.progressPercent ?? eff.taskCompletionPercent,
          milestonesDone: eff.milestonesDone,
          milestonesTotal: eff.milestonesTotal,
          label: eff.progressLabel,
        };
      }),
    habits: gamification.habits
      .filter((h) => h.active)
      .slice(0, 12)
      .map((h) => {
        const cnt = todayRecord.habitCounts?.[h.id] ?? {pos: 0, neg: 0};
        return {
          id: h.id,
          title: h.title,
          polarity: h.polarity,
          posCount: cnt.pos,
          negCount: cnt.neg,
          score: h.score,
        };
      }),
    countdowns: [...gamification.countdowns]
      .map((cd) => ({
        id: cd.id,
        title: cd.title,
        color: cd.color || accentColor,
        daysLeft: diffDateKeysInDays(todayKey, cd.targetDateKey),
        targetJalaliKey: cd.targetJalaliKey,
      }))
      .filter((cd) => cd.daysLeft >= 0)
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 10),
  };

  const json = JSON.stringify(snapshot);
  try {
    localStorage.setItem(WIDGET_SNAPSHOT_STORAGE_KEY, json);
  } catch {
    // Ignore storage quota errors
  }

  if (isAndroidNative()) {
    void RoozdarWidgetsNative.syncSnapshot({json}).catch(() => {
      // Plugin not installed yet in Android shell; ignore safely
    });
  }

  return snapshot;
}

/**
 * Drains interactive actions performed directly on Android home-screen widgets
 * (checking off tasks/routines/chelles or tapping habits while the app was closed).
 */
export async function drainPendingNativeWidgetActions(): Promise<
  PendingNativeWidgetAction[]
> {
  if (!isAndroidNative()) return [];
  try {
    const res = await RoozdarWidgetsNative.drainPendingActions();
    if (!res?.actionsJson) return [];
    const parsed = JSON.parse(res.actionsJson);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (a): a is PendingNativeWidgetAction =>
        a &&
        typeof a === 'object' &&
        (a.type === 'toggle_task' ||
          (a.type === 'toggle_subtask' && typeof a.subtaskId === 'string') ||
          a.type === 'toggle_routine' ||
          a.type === 'toggle_chelle' ||
          a.type === 'trigger_habit') &&
        typeof a.id === 'string' &&
        typeof a.dateKey === 'string'
    );
  } catch {
    return [];
  }
}

let lastSystemBarConfig: {bgHex?: string; isLightBg?: boolean} = {};

export async function syncNativeSystemBars(
  fullscreen: boolean,
  bgHex?: string,
  isLightBg?: boolean
): Promise<void> {
  if (bgHex) {
    lastSystemBarConfig = {bgHex, isLightBg};
  }
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.classList.toggle('app-fullscreen', fullscreen);
    if (!fullscreen) {
      root.style.setProperty('--native-safe-top', '0px');
      root.style.setProperty('--native-safe-bottom', '0px');
    } else {
      root.style.removeProperty('--native-safe-top');
      root.style.removeProperty('--native-safe-bottom');
    }
  }
  if (!isAndroidNative()) return;
  try {
    await RoozdarWidgetsNative.syncSystemBars({
      fullscreen,
      bgHex: bgHex ?? lastSystemBarConfig.bgHex,
      isLightBg: isLightBg ?? lastSystemBarConfig.isLightBg,
    });
  } catch {
    // Ignore when native plugin is not yet synced
  }
}

export async function applyNativeFullscreen(enabled: boolean): Promise<void> {
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.classList.toggle('app-fullscreen', enabled);
    if (!enabled) {
      root.style.setProperty('--native-safe-top', '0px');
      root.style.setProperty('--native-safe-bottom', '0px');
    } else {
      root.style.removeProperty('--native-safe-top');
      root.style.removeProperty('--native-safe-bottom');
    }
  }
  if (!isAndroidNative()) return;
  try {
    await RoozdarWidgetsNative.setFullscreen({
      enabled,
      bgHex: lastSystemBarConfig.bgHex,
      isLightBg: lastSystemBarConfig.isLightBg,
    });
  } catch {
    // Ignore when native plugin is not yet synced
  }
}

export async function applyNativeAppIcon(
  iconKey: string
): Promise<{changed: boolean; activeIcon?: string}> {
  if (!isAndroidNative()) return {changed: false};
  try {
    return await RoozdarWidgetsNative.setAppIcon({iconKey});
  } catch {
    // Ignore when native plugin is not yet synced
    return {changed: false};
  }
}

