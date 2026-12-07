import {
  AppSettings,
  BackupPayload,
  BossFightState,
  CharacterClassId,
  ChelleItem,
  CoinTransaction,
  CustomReminderItem,
  DayRecord,
  DEFAULT_APP_SETTINGS,
  DEFAULT_FOCUS_CONFIG,
  DEFAULT_REWARD_CONFIG,
  DEFAULT_USER_PROFILE,
  ExportedVoiceNoteRecord,
  FreeNoteTopic,
  FutureDayPlan,
  GamificationState,
  GoalItem,
  InstantHabit,
  MediaListItem,
  MonthlyLifeReview,
  PendingAchievementReward,
  RoutineItem,
  StreakFreezeState,
  TaskItem,
  UserProfileCosmetics,
  WheelLifeDimension,
  WorkoutPlanItem,
  createDefaultBossState,
  createDefaultGamificationState,
  createDefaultSchedule,
  createDefaultStreakFreezeState,
  getScheduleReminders,
  normalizeReflection,
} from '../types';
import {dateKeyToJalaliKey, getJalaliMonthKey, getTodayDateKey} from './jalali';
import {normalizeBossProgress, resolveEquippedLevelDef} from './gamification';
import {normalizeCardCollectionState} from './cardCollectionEngine';
import {exportAllVoiceNotes} from './voiceNotesDb';
import {
  exportAIConversationsForBackup,
  exportSanitizedAIConfigForBackup,
  stripSecretsFromAIConfig,
} from './aiCoachMeta';

export const STORAGE_VERSION = 3;
const DB_NAME = 'roozdar_offline_db_v2';
const DB_VERSION = 1;
const STORE_NAME = 'kv_store';

const LS_PREFIX = 'roozdar_v2_';
const LEGACY_LS_PREFIX = 'roozdar_v1_';
const META_KEY = '_meta';
const KEYS = {
  days: 'days',
  routines: 'routines',
  settings: 'settings',
  gamification: 'gamification',
} as const;

interface StorageMeta {
  schemaVersion: number;
  updatedAt: Record<string, number>;
}

export interface PersistedState {
  days: Record<string, DayRecord>;
  routines: RoutineItem[];
  settings: AppSettings;
  gamification: GamificationState;
}

let cachedDbPromise: Promise<IDBDatabase | null> | null = null;

function openDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (cachedDbPromise) return cachedDbPromise;
  cachedDbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onclose = () => {
          cachedDbPromise = null;
        };
        db.onversionchange = () => {
          db.close();
          cachedDbPromise = null;
        };
        resolve(db);
      };
      request.onerror = () => {
        cachedDbPromise = null;
        resolve(null);
      };
    } catch {
      cachedDbPromise = null;
      resolve(null);
    }
  });
  return cachedDbPromise;
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openDB();
  if (!db) return undefined;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
}

async function idbSetWithMeta<T>(key: string, value: T, ts: number): Promise<void> {
  const db = await openDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const metaReq = store.get(META_KEY);
      metaReq.onsuccess = () => {
        const existing = metaReq.result as Partial<StorageMeta> | undefined;
        const nextMeta: StorageMeta = {
          schemaVersion: STORAGE_VERSION,
          updatedAt: {
            ...(existing?.updatedAt ?? {}),
            [key]: ts,
          },
        };
        store.put(value, key);
        store.put(nextMeta, META_KEY);
      };
      metaReq.onerror = () => {
        store.put(value, key);
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbClear(): Promise<void> {
  const db = await openDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function lsGetRaw<T>(fullKey: string): T | undefined {
  try {
    const raw = localStorage.getItem(fullKey);
    if (!raw) return undefined;
    return JSON.parse(raw) as T;
  } catch {
    return undefined;
  }
}

function lsGet<T>(key: string): T | undefined {
  const current = lsGetRaw<T>(LS_PREFIX + key);
  if (current !== undefined) return current;
  return lsGetRaw<T>(LEGACY_LS_PREFIX + key);
}

let cachedLsMeta: StorageMeta | undefined;

function lsGetMeta(): StorageMeta | undefined {
  if (cachedLsMeta !== undefined) return cachedLsMeta;
  cachedLsMeta = lsGetRaw<StorageMeta>(LS_PREFIX + META_KEY);
  return cachedLsMeta;
}

function lsSet<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    // Storage quota fallback handled by IndexedDB
    return false;
  }
}

let lastWriteTs = 0;
function nextMonotonicTs(): number {
  const now = Date.now();
  lastWriteTs = now > lastWriteTs ? now : lastWriteTs + 1;
  return lastWriteTs;
}

function writeStoreRecord(
  key: string,
  value: unknown,
  targets: {ls: boolean; idb: boolean} = {ls: true, idb: true},
  explicitTs?: number
): void {
  const ts = explicitTs ?? nextMonotonicTs();
  if (targets.ls && lsSet(key, value)) {
    const existingMeta = lsGetMeta();
    const nextMeta: StorageMeta = {
      schemaVersion: STORAGE_VERSION,
      updatedAt: {
        ...(existingMeta?.updatedAt ?? {}),
        [key]: ts,
      },
    };
    cachedLsMeta = nextMeta;
    lsSet(META_KEY, nextMeta);
  }
  if (targets.idb) {
    void idbSetWithMeta(key, value, ts);
  }
}

// --- Coalesced Non-Blocking Write Queue (Zero Main-Thread Tap Freeze) ---
const pendingWrites = new Map<string, unknown>();
let flushTimerId: number | null = null;
let flushIdleId: number | null = null;
let lifecycleHookRegistered = false;

export function flushPendingWritesNow(): void {
  if (flushTimerId !== null) {
    clearTimeout(flushTimerId);
    flushTimerId = null;
  }
  if (flushIdleId !== null && typeof cancelIdleCallback === 'function') {
    cancelIdleCallback(flushIdleId);
    flushIdleId = null;
  }
  if (pendingWrites.size === 0) return;

  const entries = Array.from(pendingWrites.entries());
  pendingWrites.clear();

  for (const [key, value] of entries) {
    writeStoreRecord(key, value);
  }
}

function registerLifecycleFlush(): void {
  if (lifecycleHookRegistered || typeof window === 'undefined') return;
  lifecycleHookRegistered = true;
  window.addEventListener('pagehide', flushPendingWritesNow);
  window.addEventListener('beforeunload', flushPendingWritesNow);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushPendingWritesNow();
    }
  });
}

function schedulePersist<T>(key: string, value: T): Promise<void> {
  registerLifecycleFlush();
  pendingWrites.set(key, value);

  if (flushTimerId !== null) {
    clearTimeout(flushTimerId);
    flushTimerId = null;
  }
  if (flushIdleId !== null && typeof cancelIdleCallback === 'function') {
    cancelIdleCallback(flushIdleId);
    flushIdleId = null;
  }

  return new Promise((resolve) => {
    const run = () => {
      flushTimerId = null;
      flushIdleId = null;
      flushPendingWritesNow();
      resolve();
    };
    flushTimerId = window.setTimeout(() => {
      flushTimerId = null;
      if (typeof requestIdleCallback === 'function') {
        flushIdleId = requestIdleCallback(run, {timeout: 900});
      } else {
        run();
      }
    }, 280);
  });
}

// --- Safe V1 -> V2 Migrations (Zero Crash on Legacy Data or Old JSON Backups) ---

export function migrateTask(raw: Partial<TaskItem>): TaskItem {
  const schedule = raw.schedule
    ? {
        ...createDefaultSchedule(),
        ...raw.schedule,
      }
    : createDefaultSchedule();
  schedule.reminders = getScheduleReminders(schedule);
  schedule.notifyBeforeMinutes = schedule.reminders[0] ?? schedule.notifyBeforeMinutes ?? 10;

  return {
    id: typeof raw.id === 'string' ? raw.id : `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: typeof raw.title === 'string' ? raw.title : '',
    completed: Boolean(raw.completed),
    completedAt: typeof raw.completedAt === 'number' ? raw.completedAt : undefined,
    subtasks: Array.isArray(raw.subtasks)
      ? raw.subtasks
          .filter((s) => s && typeof s === 'object' && typeof s.title === 'string')
          .map((s) => ({
            id: typeof s.id === 'string' ? s.id : `sub_${Math.random().toString(36).slice(2, 7)}`,
            title: s.title,
            completed: Boolean(s.completed),
            awardedXp: typeof s.awardedXp === 'number' ? s.awardedXp : undefined,
            awardedCoins: typeof s.awardedCoins === 'number' ? s.awardedCoins : undefined,
          }))
      : [],
    schedule,
    carriedOverFrom: typeof raw.carriedOverFrom === 'string' ? raw.carriedOverFrom : undefined,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
    priority:
      raw.priority === 'urgent_important' ||
      raw.priority === 'important' ||
      raw.priority === 'urgent' ||
      raw.priority === 'normal'
        ? raw.priority
        : 'normal',
    skillId: typeof raw.skillId === 'string' ? raw.skillId : undefined,
    goalId: typeof raw.goalId === 'string' && raw.goalId.trim() ? raw.goalId : undefined,
    difficulty:
      raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
        ? raw.difficulty
        : 'medium',
    resistance:
      raw.resistance === 'none' || raw.resistance === 'medium' || raw.resistance === 'high'
        ? raw.resistance
        : 'none',
    awardedXp: typeof raw.awardedXp === 'number' ? raw.awardedXp : undefined,
    awardedCoins: typeof raw.awardedCoins === 'number' ? raw.awardedCoins : undefined,
    awardedSkillId: typeof raw.awardedSkillId === 'string' ? raw.awardedSkillId : undefined,
    missedReasons: Array.isArray(raw.missedReasons)
      ? Array.from(
          new Set(
            raw.missedReasons
              .filter((r): r is string => typeof r === 'string' && r.trim().length > 0)
              .map((r) => r.trim())
          )
        )
      : undefined,
    carriedOverToTomorrow: Boolean(raw.carriedOverToTomorrow) || undefined,
    originDateKey:
      typeof raw.originDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.originDateKey)
        ? raw.originDateKey
        : undefined,
    postponeCount:
      typeof raw.postponeCount === 'number' && Number.isFinite(raw.postponeCount) && raw.postponeCount > 0
        ? Math.floor(raw.postponeCount)
        : undefined,
    bossDamageDealt:
      typeof raw.bossDamageDealt === 'number' && Number.isFinite(raw.bossDamageDealt) && raw.bossDamageDealt > 0
        ? Math.round(raw.bossDamageDealt)
        : undefined,
  };
}

export function migrateDayRecord(dateKey: string, rec?: Partial<DayRecord>): DayRecord {
  const safe = rec && typeof rec === 'object' ? rec : {};
  const tasks = Array.isArray(safe.tasks)
    ? safe.tasks
        .filter((t) => t && typeof t === 'object' && typeof t.title === 'string')
        .map((t) => migrateTask(t))
    : [];
  const reflection = normalizeReflection(
    safe.reflection && typeof safe.reflection === 'object' ? safe.reflection : undefined
  );

  const habitCounts: DayRecord['habitCounts'] = {};
  if (safe.habitCounts && typeof safe.habitCounts === 'object') {
    for (const [hId, val] of Object.entries(safe.habitCounts)) {
      if (val && typeof val === 'object') {
        const pos = typeof val.pos === 'number' && Number.isFinite(val.pos) ? Math.max(0, Math.floor(val.pos)) : 0;
        const neg = typeof val.neg === 'number' && Number.isFinite(val.neg) ? Math.max(0, Math.floor(val.neg)) : 0;
        if (pos > 0 || neg > 0) {
          habitCounts[hId] = {pos, neg};
        }
      }
    }
  }

  const habitTapLog: NonNullable<DayRecord['habitTapLog']> = {};
  if (safe.habitTapLog && typeof safe.habitTapLog === 'object') {
    for (const [hId, entries] of Object.entries(safe.habitTapLog)) {
      if (!Array.isArray(entries)) continue;
      const valid = entries.filter(
        (e) =>
          e &&
          typeof e === 'object' &&
          (e.dir === 'pos' || e.dir === 'neg') &&
          typeof e.xp === 'number' &&
          typeof e.coins === 'number'
      );
      if (valid.length > 0) {
        habitTapLog[hId] = valid;
      }
    }
  }

  return {
    dateKey,
    jalaliKey: typeof safe.jalaliKey === 'string' ? safe.jalaliKey : dateKeyToJalaliKey(dateKey),
    tasks,
    routineCompletions:
      safe.routineCompletions && typeof safe.routineCompletions === 'object'
        ? safe.routineCompletions
        : {},
    reflection,
    updatedAt: typeof safe.updatedAt === 'number' ? safe.updatedAt : Date.now(),
    routineAwards:
      safe.routineAwards && typeof safe.routineAwards === 'object' ? safe.routineAwards : {},
    reflectionAwarded:
      safe.reflectionAwarded && typeof safe.reflectionAwarded === 'object'
        ? safe.reflectionAwarded
        : undefined,
    earnedXp: typeof safe.earnedXp === 'number' ? safe.earnedXp : 0,
    earnedCoins: typeof safe.earnedCoins === 'number' ? safe.earnedCoins : 0,
    focusMinutes: typeof safe.focusMinutes === 'number' ? safe.focusMinutes : 0,
    perfectDayBonusAwarded: Boolean(safe.perfectDayBonusAwarded),
    perfectDayBossDamage:
      typeof safe.perfectDayBossDamage === 'number' && Number.isFinite(safe.perfectDayBossDamage)
        ? Math.max(0, Math.round(safe.perfectDayBossDamage))
        : undefined,
    reflectionBossDamage:
      typeof safe.reflectionBossDamage === 'number' && Number.isFinite(safe.reflectionBossDamage)
        ? Math.max(0, Math.round(safe.reflectionBossDamage))
        : undefined,
    habitCounts,
    ...(Object.keys(habitTapLog).length > 0 ? {habitTapLog} : {}),
    dailyScore:
      typeof safe.dailyScore === 'number' && Number.isFinite(safe.dailyScore)
        ? Math.max(0, Math.min(100, Math.round(safe.dailyScore)))
        : undefined,
    ...(safe.chelleCompletions && typeof safe.chelleCompletions === 'object'
      ? {chelleCompletions: safe.chelleCompletions}
      : {}),
    ...(safe.chelleAwards && typeof safe.chelleAwards === 'object'
      ? {chelleAwards: safe.chelleAwards}
      : {}),
    ...(safe.workoutCompletions && typeof safe.workoutCompletions === 'object'
      ? {workoutCompletions: safe.workoutCompletions}
      : {}),
    ...(safe.workoutAwards && typeof safe.workoutAwards === 'object'
      ? {workoutAwards: safe.workoutAwards}
      : {}),
    ...(safe.workoutExerciseCompletions && typeof safe.workoutExerciseCompletions === 'object'
      ? {workoutExerciseCompletions: safe.workoutExerciseCompletions}
      : {}),
    ...(typeof safe.pendingCoins === 'number' && Number.isFinite(safe.pendingCoins) && safe.pendingCoins > 0
      ? {pendingCoins: Math.max(0, safe.pendingCoins)}
      : {}),
    ...(typeof safe.settledCoins === 'number' && Number.isFinite(safe.settledCoins) && safe.settledCoins > 0
      ? {settledCoins: Math.max(0, safe.settledCoins)}
      : {}),
    ...(typeof safe.reflectionLockedAt === 'number' && Number.isFinite(safe.reflectionLockedAt)
      ? {reflectionLockedAt: safe.reflectionLockedAt}
      : {}),
    ...(Array.isArray(safe.lockedCompletedTaskIds)
      ? {lockedCompletedTaskIds: Array.from(new Set(safe.lockedCompletedTaskIds.filter((x): x is string => typeof x === 'string')))}
      : {}),
    ...(Array.isArray(safe.lockedCompletedSubtaskKeys)
      ? {lockedCompletedSubtaskKeys: Array.from(new Set(safe.lockedCompletedSubtaskKeys.filter((x): x is string => typeof x === 'string')))}
      : {}),
    ...(Array.isArray(safe.lockedCompletedRoutineIds)
      ? {lockedCompletedRoutineIds: Array.from(new Set(safe.lockedCompletedRoutineIds.filter((x): x is string => typeof x === 'string')))}
      : {}),
    ...(Array.isArray(safe.lockedCompletedChelleIds)
      ? {lockedCompletedChelleIds: Array.from(new Set(safe.lockedCompletedChelleIds.filter((x): x is string => typeof x === 'string')))}
      : {}),
    ...(Array.isArray(safe.lockedCompletedWorkoutIds)
      ? {lockedCompletedWorkoutIds: Array.from(new Set(safe.lockedCompletedWorkoutIds.filter((x): x is string => typeof x === 'string')))}
      : {}),
    ...(safe.lockedHabitPosCounts && typeof safe.lockedHabitPosCounts === 'object'
      ? {
          lockedHabitPosCounts: Object.fromEntries(
            Object.entries(safe.lockedHabitPosCounts)
              .filter(([k, v]) => typeof k === 'string' && typeof v === 'number' && Number.isFinite(v) && v >= 0)
              .map(([k, v]) => [k, Math.floor(v)])
          ),
        }
      : {}),
    ...(typeof safe.pendingBossDefeatCoins === 'number' &&
    Number.isFinite(safe.pendingBossDefeatCoins) &&
    safe.pendingBossDefeatCoins > 0
      ? {pendingBossDefeatCoins: Math.max(0, Math.round(safe.pendingBossDefeatCoins))}
      : {}),
    ...(safe.perfectDaySettled ? {perfectDaySettled: true} : {}),
  };
}

export function migrateDaysMap(rawDays?: Record<string, Partial<DayRecord>>): Record<string, DayRecord> {
  if (!rawDays || typeof rawDays !== 'object') return {};
  const out: Record<string, DayRecord> = {};
  for (const [dk, val] of Object.entries(rawDays)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dk)) continue;
    out[dk] = migrateDayRecord(dk, val);
  }
  return out;
}

export function migrateRoutines(rawRoutines?: Partial<RoutineItem>[]): RoutineItem[] {
  if (!Array.isArray(rawRoutines)) return [];
  return rawRoutines
    .filter((r) => r && typeof r === 'object' && typeof r.id === 'string' && typeof r.title === 'string')
    .map((r, idx) => {
      const schedule = r.schedule ? {...createDefaultSchedule(), ...r.schedule} : createDefaultSchedule();
      schedule.reminders = getScheduleReminders(schedule);
      schedule.notifyBeforeMinutes = schedule.reminders[0] ?? schedule.notifyBeforeMinutes ?? 10;
      return {
        id: r.id as string,
        title: r.title as string,
        frequency: r.frequency === 'weekdays' ? 'weekdays' : 'daily',
        daysOfWeek: Array.isArray(r.daysOfWeek) ? r.daysOfWeek : [0, 1, 2, 3, 4, 5, 6],
        schedule,
        active: r.active !== false,
        order: typeof r.order === 'number' ? r.order : idx,
        priority:
          r.priority === 'urgent_important' ||
          r.priority === 'important' ||
          r.priority === 'urgent' ||
          r.priority === 'normal'
            ? r.priority
            : 'normal',
        skillId: typeof r.skillId === 'string' ? r.skillId : undefined,
        goalId: typeof r.goalId === 'string' && r.goalId.trim() ? r.goalId : undefined,
        difficulty:
          r.difficulty === 'easy' || r.difficulty === 'medium' || r.difficulty === 'hard'
            ? r.difficulty
            : 'medium',
        resistance:
          r.resistance === 'none' || r.resistance === 'medium' || r.resistance === 'high'
            ? r.resistance
            : 'none',
      };
    });
}

export function mergeSettings(partial?: Partial<AppSettings>): AppSettings {
  const mergedFocus = {
    ...DEFAULT_FOCUS_CONFIG,
    ...(partial?.focusConfig ?? {}),
    // Anti-cheat locked balanced focus rewards
    tomatoXpReward: DEFAULT_FOCUS_CONFIG.tomatoXpReward,
    tomatoCoinReward: DEFAULT_FOCUS_CONFIG.tomatoCoinReward,
  };
  const safeAccentPreset =
    partial?.accentPreset && partial.accentPreset !== 'custom'
      ? partial.accentPreset
      : DEFAULT_APP_SETTINGS.accentPreset;
  const safePermanentNotifMode =
    partial?.permanentNotifMode === 'phone' ||
    partial?.permanentNotifMode === 'in_app' ||
    partial?.permanentNotifMode === 'both'
      ? partial.permanentNotifMode
      : DEFAULT_APP_SETTINGS.permanentNotifMode;

  const safeThemeMode =
    partial?.themeMode === 'light' ||
    partial?.themeMode === 'dark' ||
    partial?.themeMode === 'amoled' ||
    partial?.themeMode === 'system'
      ? partial.themeMode
      : DEFAULT_APP_SETTINGS.themeMode;
  const safeFontSize =
    partial?.fontSize === 'sm' ||
    partial?.fontSize === 'md' ||
    partial?.fontSize === 'lg' ||
    partial?.fontSize === 'xl'
      ? partial.fontSize
      : DEFAULT_APP_SETTINGS.fontSize;
  const safeNumeralSystem =
    partial?.numeralSystem === 'fa' || partial?.numeralSystem === 'en'
      ? partial.numeralSystem
      : DEFAULT_APP_SETTINGS.numeralSystem;

  return {
    ...DEFAULT_APP_SETTINGS,
    ...(partial ?? {}),
    themeMode: safeThemeMode,
    fontSize: safeFontSize,
    numeralSystem: safeNumeralSystem,
    accentPreset: safeAccentPreset,
    permanentNotifMode: safePermanentNotifMode,
    // Fixed UI standards & balanced anti-cheat economy
    glassmorphism: true,
    borderRadius: 'medium',
    density: 'standard',
    performanceMode: true,
    appLock: {
      ...DEFAULT_APP_SETTINGS.appLock,
      ...(partial?.appLock ?? {}),
    },
    rewardConfig: {
      ...DEFAULT_REWARD_CONFIG,
    },
    focusConfig: mergedFocus,
    autoDailyBackup:
      typeof partial?.autoDailyBackup === 'boolean'
        ? partial.autoDailyBackup
        : DEFAULT_APP_SETTINGS.autoDailyBackup,
    onboardingCompleted:
      typeof partial?.onboardingCompleted === 'boolean'
        ? partial.onboardingCompleted
        : DEFAULT_APP_SETTINGS.onboardingCompleted,
    lastAutoBackupAt:
      typeof partial?.lastAutoBackupAt === 'number' ? partial.lastAutoBackupAt : undefined,
    dayStartHour:
      typeof partial?.dayStartHour === 'number' && Number.isFinite(partial.dayStartHour)
        ? Math.max(0, Math.min(6, Math.floor(partial.dayStartHour)))
        : 0,
    weeklyOffDays: Array.isArray(partial?.weeklyOffDays)
      ? Array.from(
          new Set(
            partial.weeklyOffDays
              .filter((d): d is number => typeof d === 'number' && d >= 0 && d <= 6)
              .map((d) => Math.floor(d))
          )
        ).sort()
      : [],
    manualDateOffsetDays:
      typeof partial?.manualDateOffsetDays === 'number' &&
      Number.isFinite(partial.manualDateOffsetDays)
        ? Math.max(-3650, Math.min(3650, Math.trunc(partial.manualDateOffsetDays)))
        : 0,
    fullscreen:
      typeof partial?.fullscreen === 'boolean'
        ? partial.fullscreen
        : DEFAULT_APP_SETTINGS.fullscreen,
  };
}

const LEGACY_COSMETIC_ID_MIGRATION: Record<string, string> = {
  // Card & Banner legacy migrations
  cd_rare_wpn_czbren2_v2: 'cd_rare_wpn_czbren2',
  cd_rare_wpn_czbren2_v3: 'cd_rare_wpn_czbren2',
  bn_night_mountains: 'bn_grad_silver',
  bn_silver_shield: 'bn_grad_silver',
  bn_cyber_grid: 'bn_grad_blue',
  bn_minimal_galaxy: 'bn_grad_blue',
  bn_aurora_horizon: 'bn_grad_purple',
  bn_royal_amethyst: 'bn_img_aerospace',
  bn_golden_wave: 'bn_img_golden_shrine',
  bn_imperial_gold: 'bn_img_golden_shrine',
};

const ACTIVE_AVATAR_ID_RE =
  /^av_(amber|purple|violet|silver|navy|forest|crimson|steel|teal|emerald|green|red|orange|cyan|plum|gold|lime|blue|rust|magenta|berry|sky|olive)_/;

export function migrateProfileCosmetics(
  raw?: Partial<UserProfileCosmetics>,
  totalXp = 0
): UserProfileCosmetics {
  const baseOwned = new Set<string>(DEFAULT_USER_PROFILE.ownedIds);
  if (Array.isArray(raw?.ownedIds)) {
    for (const id of raw.ownedIds) {
      if (typeof id === 'string' && id.trim()) {
        if (id === 'ai_mint') continue;
        if (id.startsWith('av_') && !ACTIVE_AVATAR_ID_RE.test(id)) continue;
        const mapped = LEGACY_COSMETIC_ID_MIGRATION[id] ?? id;
        baseOwned.add(mapped);
      }
    }
  }
  const ownedIds = Array.from(baseOwned);
  const safeEquip = (val: unknown, fallback: string) => {
    if (typeof val !== 'string') return fallback;
    if (val === 'ai_mint') return fallback;
    if (val.startsWith('av_') && !ACTIVE_AVATAR_ID_RE.test(val)) return fallback;
    const mapped = LEGACY_COSMETIC_ID_MIGRATION[val] ?? val;
    return ownedIds.includes(mapped) ? mapped : fallback;
  };

  const resolvedTitle = resolveEquippedLevelDef(raw?.equippedTitle, totalXp);

  return {
    displayName:
      typeof raw?.displayName === 'string' && raw.displayName.trim()
        ? raw.displayName.trim().slice(0, 26)
        : DEFAULT_USER_PROFILE.displayName,
    ownedIds,
    equippedAvatar: safeEquip(raw?.equippedAvatar, DEFAULT_USER_PROFILE.equippedAvatar),
    equippedFrame: safeEquip(raw?.equippedFrame, DEFAULT_USER_PROFILE.equippedFrame),
    equippedTitle: resolvedTitle.titleId,
    equippedBanner: safeEquip(raw?.equippedBanner, DEFAULT_USER_PROFILE.equippedBanner),
    equippedEffect: safeEquip(raw?.equippedEffect, DEFAULT_USER_PROFILE.equippedEffect),
    equippedAppIcon: safeEquip(raw?.equippedAppIcon, DEFAULT_USER_PROFILE.equippedAppIcon),
  };
}

function migrateGoals(rawGoals?: Partial<GoalItem>[]): GoalItem[] {
  if (!Array.isArray(rawGoals)) return [];
  return rawGoals
    .filter((g) => g && typeof g === 'object' && typeof g.id === 'string' && typeof g.title === 'string')
    .map((g) => ({
      id: g.id as string,
      title: (g.title as string).trim(),
      description: typeof g.description === 'string' ? g.description : undefined,
      horizon:
        g.horizon === 'week' ||
        g.horizon === 'month' ||
        g.horizon === 'year' ||
        g.horizon === 'long_term' ||
        g.horizon === 'custom'
          ? g.horizon
          : 'month',
      targetDateKey: typeof g.targetDateKey === 'string' ? g.targetDateKey : undefined,
      targetJalaliKey: typeof g.targetJalaliKey === 'string' ? g.targetJalaliKey : undefined,
      trackingMode:
        g.trackingMode === 'milestones' || g.trackingMode === 'numeric' || g.trackingMode === 'open'
          ? g.trackingMode
          : 'open',
      milestones: Array.isArray(g.milestones)
        ? g.milestones
            .filter((m) => m && typeof m === 'object' && typeof m.title === 'string')
            .map((m) => ({
              id: typeof m.id === 'string' ? m.id : `ms_${Math.random().toString(36).slice(2, 7)}`,
              title: m.title.trim(),
              completed: Boolean(m.completed),
            }))
        : [],
      numericTarget:
        typeof g.numericTarget === 'number' && Number.isFinite(g.numericTarget) && g.numericTarget > 0
          ? Math.round(g.numericTarget)
          : undefined,
      numericUnit: g.numericUnit === 'focus_minutes' ? 'focus_minutes' : 'tasks',
      icon: g.icon ?? 'target',
      color: typeof g.color === 'string' && g.color.trim() ? g.color : '#2563eb',
      dimensionId:
        typeof g.dimensionId === 'string' && g.dimensionId.trim()
          ? g.dimensionId.trim()
          : undefined,
      status:
        g.status === 'active' || g.status === 'completed' || g.status === 'archived'
          ? g.status
          : 'active',
      createdAt: typeof g.createdAt === 'number' ? g.createdAt : Date.now(),
      completedAt: typeof g.completedAt === 'number' ? g.completedAt : undefined,
      rewardClaimed: Boolean(g.rewardClaimed),
    }));
}

function migrateHabits(rawHabits?: Partial<InstantHabit>[]): InstantHabit[] {
  if (!Array.isArray(rawHabits)) return [];
  return rawHabits
    .filter((h) => h && typeof h === 'object' && typeof h.id === 'string' && typeof h.title === 'string')
    .map((h) => ({
      id: h.id as string,
      title: (h.title as string).trim(),
      polarity:
        h.polarity === 'positive' || h.polarity === 'negative' || h.polarity === 'both'
          ? h.polarity
          : 'positive',
      difficulty:
        h.difficulty === 'easy' || h.difficulty === 'medium' || h.difficulty === 'hard'
          ? h.difficulty
          : 'easy',
      skillId: typeof h.skillId === 'string' && h.skillId.trim() ? h.skillId : undefined,
      goalId: typeof h.goalId === 'string' && h.goalId.trim() ? h.goalId : undefined,
      score: typeof h.score === 'number' && Number.isFinite(h.score) ? Math.max(-50, Math.min(50, h.score)) : 0,
      active: h.active !== false,
      createdAt: typeof h.createdAt === 'number' ? h.createdAt : Date.now(),
    }));
}

function migrateChelles(rawChelles?: Partial<ChelleItem>[]): ChelleItem[] {
  if (!Array.isArray(rawChelles)) return [];
  const todayFallback = getTodayDateKey();
  return rawChelles
    .filter((c) => c && typeof c === 'object' && typeof c.id === 'string' && typeof c.title === 'string')
    .map((c, idx) => {
      const completedDates = Array.isArray(c.completedDates)
        ? Array.from(
            new Set(
              c.completedDates.filter(
                (d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
              )
            )
          ).sort()
        : [];
      const startDateKey =
        typeof c.startDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.startDateKey)
          ? c.startDateKey
          : completedDates[0] ?? todayFallback;
      const schedule =
        c.schedule && typeof c.schedule === 'object'
          ? {
              ...createDefaultSchedule(),
              ...c.schedule,
              reminders: getScheduleReminders({...createDefaultSchedule(), ...c.schedule}),
            }
          : undefined;

      return {
        id: c.id as string,
        title: (c.title as string).trim(),
        description:
          typeof c.description === 'string' && c.description.trim()
            ? c.description.trim()
            : undefined,
        targetDays:
          typeof c.targetDays === 'number' && Number.isFinite(c.targetDays) && c.targetDays >= 1
            ? Math.min(365, Math.round(c.targetDays))
            : 40,
        startDateKey,
        createdAt: typeof c.createdAt === 'number' && Number.isFinite(c.createdAt) ? c.createdAt : Date.now(),
        active: c.active !== false,
        icon: c.icon ?? 'flame',
        color: typeof c.color === 'string' && c.color.trim() ? c.color : '#d97706',
        skillId: typeof c.skillId === 'string' && c.skillId.trim() ? c.skillId : undefined,
        goalId: typeof c.goalId === 'string' && c.goalId.trim() ? c.goalId : undefined,
        schedule,
        notifyEnabled: c.notifyEnabled !== false,
        completedDates,
        bestStreak:
          typeof c.bestStreak === 'number' && Number.isFinite(c.bestStreak)
            ? Math.max(0, Math.floor(c.bestStreak))
            : 0,
        completedCycles:
          typeof c.completedCycles === 'number' && Number.isFinite(c.completedCycles)
            ? Math.max(0, Math.floor(c.completedCycles))
            : 0,
        resetCount:
          typeof c.resetCount === 'number' && Number.isFinite(c.resetCount)
            ? Math.max(0, Math.floor(c.resetCount))
            : 0,
        lastResetDateKey:
          typeof c.lastResetDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.lastResetDateKey)
            ? c.lastResetDateKey
            : undefined,
        lastCompletedCycleDateKey:
          typeof c.lastCompletedCycleDateKey === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(c.lastCompletedCycleDateKey)
            ? c.lastCompletedCycleDateKey
            : undefined,
        order: typeof c.order === 'number' && Number.isFinite(c.order) ? c.order : idx,
      };
    });
}

function migrateMediaLists(raw?: Partial<MediaListItem>[]): MediaListItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m) => m && typeof m === 'object' && typeof m.id === 'string' && typeof m.title === 'string')
    .map((m) => {
      const cat =
        m.category === 'watchlist' ||
        m.category === 'listenlist' ||
        m.category === 'readlist' ||
        m.category === 'courses'
          ? m.category
          : 'watchlist';
      const status =
        m.status === 'todo' || m.status === 'in_progress' || m.status === 'done'
          ? m.status
          : 'todo';
      return {
        id: m.id as string,
        category: cat,
        title: (m.title as string).trim(),
        subType: typeof m.subType === 'string' && m.subType.trim() ? m.subType.trim() : undefined,
        creator: typeof m.creator === 'string' && m.creator.trim() ? m.creator.trim() : undefined,
        status,
        progressCurrent:
          typeof m.progressCurrent === 'number' && Number.isFinite(m.progressCurrent) && m.progressCurrent >= 0
            ? Math.floor(m.progressCurrent)
            : undefined,
        progressTotal:
          typeof m.progressTotal === 'number' && Number.isFinite(m.progressTotal) && m.progressTotal > 0
            ? Math.floor(m.progressTotal)
            : undefined,
        progressUnit:
          typeof m.progressUnit === 'string' && m.progressUnit.trim() ? m.progressUnit.trim() : undefined,
        rating:
          typeof m.rating === 'number' && Number.isFinite(m.rating)
            ? Math.max(1, Math.min(5, Math.round(m.rating)))
            : undefined,
        notes: typeof m.notes === 'string' && m.notes.trim() ? m.notes.trim() : undefined,
        createdAt: typeof m.createdAt === 'number' ? m.createdAt : Date.now(),
        updatedAt: typeof m.updatedAt === 'number' ? m.updatedAt : Date.now(),
      };
    });
}

function migrateFreeNoteTopics(raw?: Partial<FreeNoteTopic>[]): FreeNoteTopic[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((t) => t && typeof t === 'object' && typeof t.id === 'string' && typeof t.title === 'string')
    .map((t) => ({
      id: t.id as string,
      title: (t.title as string).trim(),
      color: typeof t.color === 'string' && t.color.trim() ? t.color : '#2563eb',
      description:
        typeof t.description === 'string' && t.description.trim() ? t.description.trim() : undefined,
      entries: Array.isArray(t.entries)
        ? t.entries
            .filter((e) => e && typeof e === 'object' && typeof e.id === 'string' && typeof e.title === 'string')
            .map((e) => ({
              id: e.id,
              title: e.title.trim(),
              details: typeof e.details === 'string' && e.details.trim() ? e.details.trim() : undefined,
              done: Boolean(e.done),
              createdAt: typeof e.createdAt === 'number' ? e.createdAt : Date.now(),
            }))
        : [],
      createdAt: typeof t.createdAt === 'number' ? t.createdAt : Date.now(),
      updatedAt: typeof t.updatedAt === 'number' ? t.updatedAt : Date.now(),
    }));
}

function migrateWorkouts(raw?: Partial<WorkoutPlanItem>[]): WorkoutPlanItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((w) => w && typeof w === 'object' && typeof w.id === 'string' && typeof w.title === 'string')
    .map((w, idx) => {
      const schedule = w.schedule ? {...createDefaultSchedule(), ...w.schedule} : createDefaultSchedule();
      schedule.reminders = getScheduleReminders(schedule);
      schedule.notifyBeforeMinutes = schedule.reminders[0] ?? schedule.notifyBeforeMinutes ?? 10;
      const scheduleType =
        w.scheduleType === 'weekdays' || w.scheduleType === 'interval' || w.scheduleType === 'monthly'
          ? w.scheduleType
          : 'weekdays';
      const intensity =
        w.intensity === 'light' || w.intensity === 'moderate' || w.intensity === 'intense'
          ? w.intensity
          : 'moderate';
      return {
        id: w.id as string,
        title: (w.title as string).trim(),
        category: typeof w.category === 'string' && w.category.trim() ? w.category.trim() : 'عمومی',
        intensity,
        durationMinutes:
          typeof w.durationMinutes === 'number' && Number.isFinite(w.durationMinutes) && w.durationMinutes > 0
            ? Math.round(w.durationMinutes)
            : undefined,
        scheduleType,
        daysOfWeek: Array.isArray(w.daysOfWeek)
          ? w.daysOfWeek.filter((d) => typeof d === 'number' && d >= 0 && d <= 6)
          : [0, 2, 4],
        intervalDays:
          typeof w.intervalDays === 'number' && Number.isFinite(w.intervalDays) && w.intervalDays >= 1
            ? Math.floor(w.intervalDays)
            : 14,
        anchorDateKey:
          typeof w.anchorDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w.anchorDateKey)
            ? w.anchorDateKey
            : getTodayDateKey(),
        daysOfMonth: Array.isArray(w.daysOfMonth)
          ? w.daysOfMonth.filter((d) => typeof d === 'number' && d >= 1 && d <= 31)
          : [1],
        monthsFilter: Array.isArray(w.monthsFilter)
          ? Array.from(new Set(w.monthsFilter.filter((m) => typeof m === 'number' && m >= 1 && m <= 12)))
          : [],
        exercises: Array.isArray(w.exercises)
          ? w.exercises
              .filter((ex) => ex && typeof ex === 'object' && typeof ex.id === 'string' && typeof ex.name === 'string')
              .map((ex) => ({
                id: ex.id,
                name: ex.name.trim(),
                setsReps: typeof ex.setsReps === 'string' && ex.setsReps.trim() ? ex.setsReps.trim() : undefined,
                restSec:
                  typeof ex.restSec === 'number' && Number.isFinite(ex.restSec) && ex.restSec > 0
                    ? Math.round(ex.restSec)
                    : undefined,
              }))
          : [],
        notes: typeof w.notes === 'string' && w.notes.trim() ? w.notes.trim() : undefined,
        color: typeof w.color === 'string' && w.color.trim() ? w.color : '#10b981',
        icon: w.icon ?? 'dumbbell',
        schedule,
        active: w.active !== false,
        order: typeof w.order === 'number' && Number.isFinite(w.order) ? w.order : idx,
        priority:
          w.priority === 'urgent_important' ||
          w.priority === 'important' ||
          w.priority === 'urgent' ||
          w.priority === 'normal'
            ? w.priority
            : 'important',
        difficulty:
          w.difficulty === 'easy' || w.difficulty === 'medium' || w.difficulty === 'hard'
            ? w.difficulty
            : 'medium',
        skillId: typeof w.skillId === 'string' ? w.skillId : undefined,
        goalId: typeof w.goalId === 'string' && w.goalId.trim() ? w.goalId : undefined,
        createdAt: typeof w.createdAt === 'number' ? w.createdAt : Date.now(),
      };
    });
}

function migrateFutureDayPlans(
  raw?: Record<string, Partial<FutureDayPlan>>
): Record<string, FutureDayPlan> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, FutureDayPlan> = {};
  for (const [dk, val] of Object.entries(raw)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dk) || !val || typeof val !== 'object') continue;
    const note = typeof val.note === 'string' ? val.note : '';
    const suggestedTasks = Array.isArray(val.suggestedTasks)
      ? val.suggestedTasks
          .filter((t) => t && typeof t === 'object' && typeof t.id === 'string' && typeof t.title === 'string')
          .map((t) => ({
            id: t.id,
            title: t.title.trim(),
            priority:
              t.priority === 'urgent_important' ||
              t.priority === 'important' ||
              t.priority === 'urgent' ||
              t.priority === 'normal'
                ? t.priority
                : 'normal',
            difficulty:
              t.difficulty === 'easy' || t.difficulty === 'medium' || t.difficulty === 'hard'
                ? t.difficulty
                : 'medium',
            schedule: t.schedule ? {...createDefaultSchedule(), ...t.schedule} : undefined,
            accepted: Boolean(t.accepted) || undefined,
            acceptedAt: typeof t.acceptedAt === 'number' ? t.acceptedAt : undefined,
          }))
      : [];
    if (!note.trim() && suggestedTasks.length === 0) continue;
    out[dk] = {
      dateKey: dk,
      jalaliKey: typeof val.jalaliKey === 'string' ? val.jalaliKey : dateKeyToJalaliKey(dk),
      note,
      suggestedTasks,
      updatedAt: typeof val.updatedAt === 'number' ? val.updatedAt : Date.now(),
    };
  }
  return out;
}

function migrateCustomReminders(raw?: Partial<CustomReminderItem>[]): CustomReminderItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((r) => r && typeof r === 'object' && typeof r.id === 'string' && typeof r.title === 'string')
    .map((r) => {
      const permanentMode =
        r.permanentMode === 'phone' ||
        r.permanentMode === 'in_app' ||
        r.permanentMode === 'both' ||
        r.permanentMode === 'none'
          ? r.permanentMode
          : 'none';
      const repeatMode =
        r.repeatMode === 'daily' ||
        r.repeatMode === 'weekdays' ||
        r.repeatMode === 'once' ||
        r.repeatMode === 'none'
          ? r.repeatMode
          : 'none';
      const targetDateKey =
        typeof r.targetDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.targetDateKey)
          ? r.targetDateKey
          : undefined;
      return {
        id: r.id as string,
        title: (r.title as string).trim(),
        customText: typeof r.customText === 'string' ? r.customText : '',
        active: r.active !== false,
        permanentMode,
        targetDateKey,
        targetJalaliKey:
          targetDateKey && typeof r.targetJalaliKey === 'string'
            ? r.targetJalaliKey
            : targetDateKey
            ? dateKeyToJalaliKey(targetDateKey)
            : undefined,
        activateDaysBefore:
          typeof r.activateDaysBefore === 'number' && Number.isFinite(r.activateDaysBefore) && r.activateDaysBefore >= 0
            ? Math.floor(r.activateDaysBefore)
            : undefined,
        timedNotifyEnabled: Boolean(r.timedNotifyEnabled),
        repeatMode,
        daysOfWeek: Array.isArray(r.daysOfWeek)
          ? r.daysOfWeek.filter((d) => typeof d === 'number' && d >= 0 && d <= 6)
          : [0, 1, 2, 3, 4, 5, 6],
        time: typeof r.time === 'string' && /^\d{2}:\d{2}$/.test(r.time) ? r.time : '09:00',
        createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
        updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
      };
    });
}

function migrateBossState(raw?: Partial<BossFightState>): BossFightState {
  const def = createDefaultBossState();
  if (!raw || typeof raw !== 'object') return def;
  const savedBossHp: Record<string, number> = {};
  if (raw.savedBossHp && typeof raw.savedBossHp === 'object') {
    for (const [k, v] of Object.entries(raw.savedBossHp)) {
      if (typeof k === 'string' && typeof v === 'number' && Number.isFinite(v) && v > 0) {
        savedBossHp[k] = Math.round(v);
      }
    }
  }
  const bossProgress = normalizeBossProgress(raw);
  const lockedDefeatedCounts: Record<string, number> = {};
  if (raw.lockedDefeatedCounts && typeof raw.lockedDefeatedCounts === 'object') {
    for (const [k, v] of Object.entries(raw.lockedDefeatedCounts)) {
      if (typeof k === 'string' && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        lockedDefeatedCounts[k] = Math.floor(v);
      }
    }
  } else if (raw.lockedDefeatedCounts === undefined) {
    // Pre-V11 save protection: lock already-earned defeats so old rewards cannot be rolled back
    for (const [bossId, prog] of Object.entries(bossProgress)) {
      if (prog && prog.defeatedCount > 0) {
        lockedDefeatedCounts[bossId] = prog.defeatedCount;
      }
    }
  }
  return {
    activeBossId: typeof raw.activeBossId === 'string' && raw.activeBossId.trim() ? raw.activeBossId : null,
    currentHp: typeof raw.currentHp === 'number' && Number.isFinite(raw.currentHp) ? Math.max(0, Math.round(raw.currentHp)) : 0,
    maxHp: typeof raw.maxHp === 'number' && Number.isFinite(raw.maxHp) ? Math.max(0, Math.round(raw.maxHp)) : 0,
    shield: typeof raw.shield === 'number' && Number.isFinite(raw.shield) ? Math.max(0, Math.min(100, Math.round(raw.shield))) : 100,
    maxShield: 100,
    defeatedBossIds: Array.isArray(raw.defeatedBossIds)
      ? Array.from(new Set(raw.defeatedBossIds.filter((x): x is string => typeof x === 'string')))
      : [],
    defeatedHistory: Array.isArray(raw.defeatedHistory) ? raw.defeatedHistory : [],
    totalDamageDealt:
      typeof raw.totalDamageDealt === 'number' && Number.isFinite(raw.totalDamageDealt)
        ? Math.max(0, Math.round(raw.totalDamageDealt))
        : 0,
    lastShieldCheckDateKey:
      typeof raw.lastShieldCheckDateKey === 'string' ? raw.lastShieldCheckDateKey : undefined,
    savedBossHp: Object.keys(savedBossHp).length > 0 ? savedBossHp : undefined,
    bossProgress,
    lockedDefeatedCounts,
  };
}

function migrateStreakFreeze(raw?: Partial<StreakFreezeState>): StreakFreezeState {
  const currentMonth = getJalaliMonthKey(getTodayDateKey());
  if (!raw || typeof raw !== 'object') {
    return createDefaultStreakFreezeState(currentMonth);
  }
  const monthKey = typeof raw.monthKey === 'string' && raw.monthKey ? raw.monthKey : currentMonth;
  if (monthKey !== currentMonth) {
    return createDefaultStreakFreezeState(currentMonth);
  }
  return {
    enabled: Boolean(raw.enabled),
    monthKey,
    usedDates: Array.isArray(raw.usedDates)
      ? Array.from(new Set(raw.usedDates.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))))
      : [],
    monthlyQuota: 3,
  };
}

function migrateWheelDimensions(raw?: unknown): WheelLifeDimension[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const seen = new Set<string>();
  const out: WheelLifeDimension[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<WheelLifeDimension>;
    const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : '';
    const label = typeof obj.label === 'string' && obj.label.trim() ? obj.label.trim() : '';
    if (!id || !label || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      label,
      color: typeof obj.color === 'string' && obj.color.trim() ? obj.color.trim() : '#3b82f6',
      ...(typeof obj.icon === 'string' && obj.icon.trim()
        ? {icon: obj.icon.trim() as WheelLifeDimension['icon']}
        : {}),
    });
  }
  return out;
}

function migrateMonthlyReviews(raw?: unknown): Record<string, MonthlyLifeReview> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, MonthlyLifeReview> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}$/.test(key) || !val || typeof val !== 'object') continue;
    const r = val as Partial<MonthlyLifeReview>;
    const dims = Array.isArray(r.dimensions)
      ? r.dimensions
          .filter((d): d is NonNullable<MonthlyLifeReview['dimensions']>[number] =>
            Boolean(d && typeof d === 'object' && typeof d.id === 'string' && typeof d.label === 'string')
          )
          .map((d) => ({
            id: d.id.trim(),
            label: d.label.trim(),
            color: typeof d.color === 'string' && d.color.trim() ? d.color.trim() : '#3b82f6',
            score:
              typeof d.score === 'number' && Number.isFinite(d.score)
                ? Math.max(1, Math.min(10, Math.round(d.score)))
                : 5,
          }))
          .filter((d) => d.id && d.label)
      : [];
    const cleanList = (arr: unknown) =>
      Array.isArray(arr)
        ? arr
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim())
        : [];
    out[key] = {
      monthKey: key,
      dimensions: dims,
      positiveItems: cleanList(r.positiveItems),
      negativeItems: cleanList(r.negativeItems),
      lessonItems: cleanList(r.lessonItems),
      notes: typeof r.notes === 'string' ? r.notes : '',
      voiceNoteId:
        typeof r.voiceNoteId === 'string' && r.voiceNoteId.trim() ? r.voiceNoteId.trim() : undefined,
      voiceNoteDurationSec:
        typeof r.voiceNoteDurationSec === 'number' && Number.isFinite(r.voiceNoteDurationSec)
          ? Math.max(0, Math.round(r.voiceNoteDurationSec))
          : undefined,
      voiceNoteMimeType:
        typeof r.voiceNoteMimeType === 'string' && r.voiceNoteMimeType.trim()
          ? r.voiceNoteMimeType.trim()
          : undefined,
      voiceNoteCreatedAt:
        typeof r.voiceNoteCreatedAt === 'number' && Number.isFinite(r.voiceNoteCreatedAt)
          ? r.voiceNoteCreatedAt
          : undefined,
      updatedAt:
        typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? r.updatedAt : Date.now(),
    };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function migrateGamificationState(partial?: Partial<GamificationState>): GamificationState {
  const defaults = createDefaultGamificationState();
  if (!partial || typeof partial !== 'object') return defaults;

  const safeClass: CharacterClassId =
    partial.characterClass === 'warrior' ||
    partial.characterClass === 'strategist' ||
    partial.characterClass === 'hunter' ||
    partial.characterClass === 'guardian'
      ? partial.characterClass
      : 'warrior';

  const safeTotalXp =
    typeof partial.totalXp === 'number' && Number.isFinite(partial.totalXp)
      ? Math.max(0, partial.totalXp)
      : 0;

  const safeUnlockedAchievements: Record<string, number> = {};
  if (partial.unlockedAchievements && typeof partial.unlockedAchievements === 'object') {
    for (const [k, v] of Object.entries(partial.unlockedAchievements)) {
      if (typeof k === 'string' && typeof v === 'number' && Number.isFinite(v)) {
        safeUnlockedAchievements[k] = v;
      }
    }
  }

  const migratedProfile = migrateProfileCosmetics(partial.profile, safeTotalXp);
  const cardCollection = normalizeCardCollectionState(
    partial.cardCollection,
    migratedProfile.ownedIds
  );
  const syncedOwnedIds = Array.from(
    new Set([...migratedProfile.ownedIds, ...cardCollection.collectedCardIds])
  );

  const safePendingAch: Record<string, PendingAchievementReward> = {};
  if (partial.pendingAchievementCoins && typeof partial.pendingAchievementCoins === 'object') {
    for (const [k, v] of Object.entries(partial.pendingAchievementCoins)) {
      if (
        v &&
        typeof v === 'object' &&
        typeof v.id === 'string' &&
        typeof v.dateKey === 'string' &&
        typeof v.coins === 'number' &&
        Number.isFinite(v.coins)
      ) {
        safePendingAch[k] = {
          id: v.id,
          title: typeof v.title === 'string' ? v.title : v.id,
          xp: typeof v.xp === 'number' && Number.isFinite(v.xp) ? Math.max(0, v.xp) : 0,
          coins: Math.max(0, v.coins),
          dateKey: v.dateKey,
          unlockedAt:
            typeof v.unlockedAt === 'number' && Number.isFinite(v.unlockedAt)
              ? v.unlockedAt
              : Date.now(),
        };
      }
    }
  }

  const validStatuses = new Set(['pending', 'settled', 'spendable', 'spent', 'reverted']);
  const validCategories = new Set([
    'task',
    'subtask',
    'routine',
    'workout',
    'chelle',
    'habit',
    'perfect_day',
    'boss',
    'achievement',
    'focus',
    'reflection',
    'goal',
    'cards',
    'shop',
    'lootbox',
    'settlement',
  ]);
  const safeCoinHistory: CoinTransaction[] = Array.isArray(partial.coinHistory)
    ? partial.coinHistory
        .filter(
          (tx): tx is CoinTransaction =>
            Boolean(
              tx &&
                typeof tx === 'object' &&
                typeof tx.id === 'string' &&
                typeof tx.amount === 'number' &&
                Number.isFinite(tx.amount) &&
                tx.amount !== 0 &&
                typeof tx.title === 'string'
            )
        )
        .slice(0, 300)
        .map((tx) => ({
          id: tx.id,
          amount: Math.round(tx.amount),
          status: validStatuses.has(tx.status) ? tx.status : 'spendable',
          category: validCategories.has(tx.category) ? tx.category : 'task',
          title: tx.title,
          dateKey: typeof tx.dateKey === 'string' ? tx.dateKey : getTodayDateKey(),
          timestamp:
            typeof tx.timestamp === 'number' && Number.isFinite(tx.timestamp)
              ? tx.timestamp
              : Date.now(),
        }))
    : [];

  return {
    totalXp: safeTotalXp,
    coins:
      typeof partial.coins === 'number' && Number.isFinite(partial.coins)
        ? Math.max(0, partial.coins)
        : 0,
    pendingCoins:
      typeof partial.pendingCoins === 'number' && Number.isFinite(partial.pendingCoins)
        ? Math.max(0, partial.pendingCoins)
        : 0,
    pendingAchievementCoins: safePendingAch,
    coinHistory: safeCoinHistory,
    skills: Array.isArray(partial.skills)
      ? partial.skills
          .filter((s) => s && typeof s === 'object' && typeof s.id === 'string' && typeof s.name === 'string')
          .map((s) => ({
            ...s,
            xp: typeof s.xp === 'number' && Number.isFinite(s.xp) ? Math.max(0, s.xp) : 0,
            completedCount:
              typeof s.completedCount === 'number' && Number.isFinite(s.completedCount)
                ? Math.max(0, Math.floor(s.completedCount))
                : 0,
            color: typeof s.color === 'string' && s.color.trim() ? s.color : '#2563eb',
            icon: s.icon ?? 'star',
          }))
      : [],
    goals: migrateGoals(partial.goals),
    customMissedReasons: Array.isArray(partial.customMissedReasons)
      ? Array.from(
          new Set(
            partial.customMissedReasons
              .filter((r): r is string => typeof r === 'string' && r.trim().length > 0)
              .map((r) => r.trim())
          )
        )
      : [],
    shopItems: Array.isArray(partial.shopItems)
      ? partial.shopItems
          .filter((item) => item && typeof item === 'object' && typeof item.id === 'string' && typeof item.title === 'string')
          .map((item) => ({
            ...item,
            description: typeof item.description === 'string' ? item.description : '',
            cost: typeof item.cost === 'number' && Number.isFinite(item.cost) ? Math.max(1, Math.round(item.cost)) : 10,
            icon: item.icon ?? 'gift',
            createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
          }))
      : [],
    lootBoxes: Array.isArray(partial.lootBoxes)
      ? partial.lootBoxes
          .filter((box) => box && typeof box === 'object' && typeof box.id === 'string' && typeof box.title === 'string')
          .map((box) => ({
            ...box,
            description: typeof box.description === 'string' ? box.description : '',
            cost: typeof box.cost === 'number' && Number.isFinite(box.cost) ? Math.max(1, Math.round(box.cost)) : 20,
            icon: box.icon ?? 'gift',
            prizes: Array.isArray(box.prizes) ? box.prizes.filter((p) => p && typeof p === 'object' && typeof p.title === 'string') : [],
          }))
      : [],
    purchases: Array.isArray(partial.purchases)
      ? partial.purchases.filter((p) => p && typeof p === 'object' && typeof p.id === 'string' && typeof p.itemTitle === 'string')
      : [],
    countdowns: Array.isArray(partial.countdowns)
      ? partial.countdowns.filter((c) => c && typeof c === 'object' && typeof c.id === 'string' && typeof c.title === 'string')
      : [],
    presets: Array.isArray(partial.presets)
      ? partial.presets.filter((p) => p && typeof p === 'object' && typeof p.id === 'string' && typeof p.title === 'string')
      : [],
    focusSessions: Array.isArray(partial.focusSessions)
      ? partial.focusSessions.filter((f) => f && typeof f === 'object' && typeof f.id === 'string')
      : [],
    unlockedAchievements: safeUnlockedAchievements,
    customAchievements: Array.isArray(partial.customAchievements)
      ? partial.customAchievements.filter((a) => a && typeof a === 'object' && typeof a.id === 'string' && typeof a.title === 'string')
      : [],
    highResistanceDoneCount:
      typeof partial.highResistanceDoneCount === 'number' && Number.isFinite(partial.highResistanceDoneCount)
        ? Math.max(0, partial.highResistanceDoneCount)
        : 0,
    profile: {
      ...migratedProfile,
      ownedIds: syncedOwnedIds,
    },
    habits: migrateHabits(partial.habits),
    characterClass: safeClass,
    bossState: migrateBossState(partial.bossState),
    streakFreeze: migrateStreakFreeze(partial.streakFreeze),
    perfectDayBuffDateKey:
      typeof partial.perfectDayBuffDateKey === 'string' ? partial.perfectDayBuffDateKey : undefined,
    lastRecapClosedForDateKey:
      typeof partial.lastRecapClosedForDateKey === 'string' ? partial.lastRecapClosedForDateKey : undefined,
    strategistShieldUsedWeekKey:
      typeof partial.strategistShieldUsedWeekKey === 'string'
        ? partial.strategistShieldUsedWeekKey
        : undefined,
    cardCollection,
    chelles: migrateChelles(partial.chelles),
    mediaLists: migrateMediaLists(partial.mediaLists),
    freeNoteTopics: migrateFreeNoteTopics(partial.freeNoteTopics),
    workouts: migrateWorkouts(partial.workouts),
    futureDayPlans: migrateFutureDayPlans(partial.futureDayPlans),
    customReminders: migrateCustomReminders(partial.customReminders),
    wheelDimensions: migrateWheelDimensions(partial.wheelDimensions),
    monthlyReviews: migrateMonthlyReviews(partial.monthlyReviews),
  };
}

export function recomputeTotalPendingCoinsFromDays(days: Record<string, DayRecord>): number {
  let total = 0;
  for (const rec of Object.values(days)) {
    const dayPending =
      typeof rec.pendingCoins === 'number' && Number.isFinite(rec.pendingCoins)
        ? Math.max(0, rec.pendingCoins)
        : 0;
    total += dayPending;
  }
  return Math.round(total);
}

// --- Load & Save ---

export function loadInitialStateSync(): PersistedState {
  const days = migrateDaysMap(lsGet<Record<string, Partial<DayRecord>>>(KEYS.days));
  const routines = migrateRoutines(lsGet<Partial<RoutineItem>[]>(KEYS.routines));
  const settings = mergeSettings(lsGet<Partial<AppSettings>>(KEYS.settings));
  const rawGam = migrateGamificationState(lsGet<Partial<GamificationState>>(KEYS.gamification));
  const derivedPending = recomputeTotalPendingCoinsFromDays(days);
  const gamification =
    derivedPending > 0 || rawGam.pendingCoins !== derivedPending
      ? {...rawGam, pendingCoins: derivedPending}
      : rawGam;
  return {days, routines, settings, gamification};
}

export interface LoadedDBState extends PersistedState {
  syncMatches: {
    days: boolean;
    routines: boolean;
    settings: boolean;
    gamification: boolean;
  };
}

export async function loadStateFromDB(syncSnapshot?: PersistedState): Promise<LoadedDBState> {
  const [idbDays, idbRoutines, idbSettings, idbGamification, idbMeta] = await Promise.all([
    idbGet<Record<string, Partial<DayRecord>>>(KEYS.days),
    idbGet<Partial<RoutineItem>[]>(KEYS.routines),
    idbGet<Partial<AppSettings>>(KEYS.settings),
    idbGet<Partial<GamificationState>>(KEYS.gamification),
    idbGet<StorageMeta>(META_KEY),
  ]);

  const lsMeta = lsGetMeta();

  const pickNewest = <T>(
    key: string,
    idbVal: T | undefined,
    readLsVal: () => T | undefined
  ): {
    val: T | undefined;
    source: 'idb' | 'ls' | 'none';
    healLs: boolean;
    healIdb: boolean;
    matchesSync: boolean;
    syncTs: number;
  } => {
    const idbTs = idbMeta?.updatedAt?.[key] ?? 0;
    const lsTs = lsMeta?.updatedAt?.[key] ?? 0;

    // Fast path: when both IDB and LS hold identical non-zero timestamps and initialSync already migrated LS,
    // skip redundant JSON.parse + migration + disk re-write on startup!
    if (syncSnapshot && idbVal !== undefined && idbTs > 0 && idbTs === lsTs) {
      return {
        val: undefined,
        source: 'idb',
        healLs: false,
        healIdb: false,
        matchesSync: true,
        syncTs: idbTs,
      };
    }

    const lsVal = readLsVal();
    if (lsVal !== undefined && (idbVal === undefined || lsTs > idbTs)) {
      return {
        val: lsVal,
        source: 'ls',
        healLs: lsTs === 0,
        healIdb: true,
        matchesSync: Boolean(syncSnapshot),
        syncTs: lsTs || nextMonotonicTs(),
      };
    }
    if (idbVal !== undefined) {
      const equalTimestamp = lsVal !== undefined && idbTs > 0 && idbTs === lsTs;
      return {
        val: idbVal,
        source: 'idb',
        healLs: lsVal === undefined || idbTs > lsTs,
        healIdb: false,
        matchesSync: equalTimestamp && Boolean(syncSnapshot),
        syncTs: idbTs || nextMonotonicTs(),
      };
    }
    return {
      val: undefined,
      source: 'none',
      healLs: false,
      healIdb: false,
      matchesSync: false,
      syncTs: 0,
    };
  };

  const pickedDays = pickNewest(KEYS.days, idbDays, () =>
    lsGet<Record<string, Partial<DayRecord>>>(KEYS.days)
  );
  const pickedRoutines = pickNewest(KEYS.routines, idbRoutines, () =>
    lsGet<Partial<RoutineItem>[]>(KEYS.routines)
  );
  const pickedSettings = pickNewest(KEYS.settings, idbSettings, () =>
    lsGet<Partial<AppSettings>>(KEYS.settings)
  );
  const pickedGam = pickNewest(KEYS.gamification, idbGamification, () =>
    lsGet<Partial<GamificationState>>(KEYS.gamification)
  );

  const days =
    pickedDays.matchesSync && syncSnapshot
      ? syncSnapshot.days
      : migrateDaysMap(pickedDays.val);
  const routines =
    pickedRoutines.matchesSync && syncSnapshot
      ? syncSnapshot.routines
      : migrateRoutines(pickedRoutines.val);
  const settings =
    pickedSettings.matchesSync && syncSnapshot
      ? syncSnapshot.settings
      : mergeSettings(pickedSettings.val);

  let gamification: GamificationState;
  if (pickedGam.matchesSync && pickedDays.matchesSync && syncSnapshot) {
    gamification = syncSnapshot.gamification;
  } else {
    const rawGam =
      pickedGam.matchesSync && syncSnapshot
        ? syncSnapshot.gamification
        : migrateGamificationState(pickedGam.val);
    const derivedPending = recomputeTotalPendingCoinsFromDays(days);
    gamification =
      derivedPending > 0 || rawGam.pendingCoins !== derivedPending
        ? {...rawGam, pendingCoins: derivedPending}
        : rawGam;
  }

  // Heal ONLY whichever backing store lagged behind (never re-write synchronized keys on startup)
  const healIfNeeded = (
    key: string,
    value: unknown,
    picked: {source: 'idb' | 'ls' | 'none'; healLs: boolean; healIdb: boolean; syncTs: number}
  ) => {
    if (picked.source === 'none' || (!picked.healLs && !picked.healIdb)) return;
    writeStoreRecord(
      key,
      value,
      {ls: picked.healLs, idb: picked.healIdb},
      picked.syncTs || nextMonotonicTs()
    );
  };

  healIfNeeded(KEYS.days, days, pickedDays);
  healIfNeeded(KEYS.routines, routines, pickedRoutines);
  healIfNeeded(KEYS.settings, settings, pickedSettings);
  healIfNeeded(KEYS.gamification, gamification, pickedGam);

  return {
    days,
    routines,
    settings,
    gamification,
    syncMatches: {
      days: pickedDays.matchesSync,
      routines: pickedRoutines.matchesSync,
      settings: pickedSettings.matchesSync,
      gamification: pickedGam.matchesSync && pickedDays.matchesSync,
    },
  };
}

function persistNow<T>(key: string, value: T): void {
  pendingWrites.delete(key);
  writeStoreRecord(key, value);
}

export async function saveDays(days: Record<string, DayRecord>): Promise<void> {
  await schedulePersist(KEYS.days, days);
}

export function saveDaysImmediate(days: Record<string, DayRecord>): void {
  persistNow(KEYS.days, days);
}

export async function saveRoutines(routines: RoutineItem[]): Promise<void> {
  await schedulePersist(KEYS.routines, routines);
}

export function saveRoutinesImmediate(routines: RoutineItem[]): void {
  persistNow(KEYS.routines, routines);
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await schedulePersist(KEYS.settings, settings);
}

export function saveSettingsImmediate(settings: AppSettings): void {
  persistNow(KEYS.settings, settings);
}

export async function saveGamification(gamification: GamificationState): Promise<void> {
  await schedulePersist(KEYS.gamification, gamification);
}

export function saveGamificationImmediate(gamification: GamificationState): void {
  persistNow(KEYS.gamification, gamification);
}

export async function clearAllOfflineData(): Promise<void> {
  pendingWrites.clear();
  if (flushTimerId !== null) {
    clearTimeout(flushTimerId);
    flushTimerId = null;
  }
  if (flushIdleId !== null && typeof cancelIdleCallback === 'function') {
    cancelIdleCallback(flushIdleId);
    flushIdleId = null;
  }
  try {
    const keysToRemove: string[] = [
      LS_PREFIX + META_KEY,
      'roozdar_timepicker_tick_muted',
      'roozdar_yesterday_carry_dismissed',
      'roozdar_future_plan_dismissed',
      'roozdar_spotlight_tour_completed_v1',
      'roozdar_last_auto_backup_date',
      'roozdar_widget_snapshot_v1',
      'roozdar_boot_theme_v1',
      'roozdar_focus_audio_prefs_v1',
      'roozdar_active_focus_timer_v1',
    ];
    for (const prefix of [LS_PREFIX, LEGACY_LS_PREFIX]) {
      keysToRemove.push(
        prefix + KEYS.days,
        prefix + KEYS.routines,
        prefix + KEYS.settings,
        prefix + KEYS.gamification,
        prefix + 'fired_reminders'
      );
    }
    if (typeof localStorage !== 'undefined') {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('roozdar_widget_pref_v2_')) {
          keysToRemove.push(k);
        }
      }
    }
    for (const k of Array.from(new Set(keysToRemove))) {
      localStorage.removeItem(k);
    }
  } catch {
    // Ignore
  }
  await idbClear();
}

const EXTRA_PREF_KEYS = [
  'roozdar_timepicker_tick_muted',
  'roozdar_yesterday_carry_dismissed',
  'roozdar_future_plan_dismissed',
  'roozdar_spotlight_tour_completed_v1',
];

export function exportWidgetAndExtraPreferences(): {
  widgetPreferences: Record<string, string>;
  extraPreferences: Record<string, string>;
} {
  const widgetPreferences: Record<string, string> = {};
  const extraPreferences: Record<string, string> = {};
  if (typeof localStorage === 'undefined') {
    return {widgetPreferences, extraPreferences};
  }
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (k.startsWith('roozdar_widget_pref_v2_')) {
        const val = localStorage.getItem(k);
        if (typeof val === 'string') widgetPreferences[k] = val;
      }
    }
    for (const k of EXTRA_PREF_KEYS) {
      const val = localStorage.getItem(k);
      if (typeof val === 'string') extraPreferences[k] = val;
    }
  } catch {
    // Ignore localStorage read errors
  }
  return {widgetPreferences, extraPreferences};
}

export function importWidgetAndExtraPreferences(
  widgetPreferences: Record<string, string> | undefined,
  extraPreferences: Record<string, string> | undefined,
  mode: 'replace' | 'merge'
): void {
  if (typeof localStorage === 'undefined') return;
  try {
    if (mode === 'replace') {
      const existingWidgetKeys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('roozdar_widget_pref_v2_')) existingWidgetKeys.push(k);
      }
      for (const k of existingWidgetKeys) localStorage.removeItem(k);
    }
    if (widgetPreferences && typeof widgetPreferences === 'object') {
      for (const [k, v] of Object.entries(widgetPreferences)) {
        if (k.startsWith('roozdar_widget_pref_v2_') && typeof v === 'string') {
          if (mode === 'replace' || localStorage.getItem(k) === null) {
            localStorage.setItem(k, v);
          }
        }
      }
    }
    if (extraPreferences && typeof extraPreferences === 'object') {
      for (const [k, v] of Object.entries(extraPreferences)) {
        if (EXTRA_PREF_KEYS.includes(k) && typeof v === 'string') {
          if (mode === 'replace' || localStorage.getItem(k) === null) {
            localStorage.setItem(k, v);
          }
        }
      }
    }
  } catch {
    // Ignore localStorage write errors
  }
}

// --- Full V4 Lossless Backup Export & Backward-Compatible V1/V2/V3/V4 Import ---

export function createBackupPayload(
  state: PersistedState,
  aiCoachConfig?: unknown
): BackupPayload {
  flushPendingWritesNow();
  const todayKey = getTodayDateKey();
  const jalaliDate = dateKeyToJalaliKey(todayKey);
  const safeAiConfig =
    aiCoachConfig !== undefined
      ? stripSecretsFromAIConfig(aiCoachConfig)
      : exportSanitizedAIConfigForBackup();
  const {widgetPreferences, extraPreferences} = exportWidgetAndExtraPreferences();
  const conversations = exportAIConversationsForBackup();

  const payload: BackupPayload = {
    app: 'roozdar',
    version: 4,
    exportedAt: new Date().toISOString(),
    jalaliDate,
    days: state.days,
    routines: state.routines,
    settings: state.settings,
    gamification: state.gamification,
    ...(safeAiConfig ? {aiCoachConfig: safeAiConfig} : {}),
    ...(conversations.length > 0 ? {aiCoachConversations: conversations} : {}),
    ...(Object.keys(widgetPreferences).length > 0 ? {widgetPreferences} : {}),
    ...(Object.keys(extraPreferences).length > 0 ? {extraPreferences} : {}),
  };
  return payload;
}

export async function createFullBackupPayload(
  state: PersistedState
): Promise<BackupPayload> {
  flushPendingWritesNow();
  const base = createBackupPayload(state);
  const voiceNotes = await exportAllVoiceNotes();
  if (voiceNotes.length > 0) {
    base.voiceNotes = voiceNotes;
  }
  return base;
}

export interface BackupValidationResult {
  valid: boolean;
  error?: string;
  payload?: BackupPayload;
  summary?: {
    daysCount: number;
    tasksCount: number;
    reflectionsCount: number;
    routinesCount: number;
    goalsCount: number;
    habitsCount: number;
    skillsCount: number;
    focusSessionsCount: number;
    countdownsCount: number;
    defeatedBossesCount: number;
    voiceNotesCount: number;
    voiceNotesTotalBytes: number;
    aiConversationsCount: number;
    jalaliDate?: string;
  };
}

function sanitizeVoiceNotesFromBackup(raw: unknown): ExportedVoiceNoteRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: ExportedVoiceNoteRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Partial<ExportedVoiceNoteRecord>;
    if (
      typeof r.id !== 'string' ||
      !r.id.trim() ||
      typeof r.base64Data !== 'string' ||
      !r.base64Data.trim()
    ) {
      continue;
    }
    out.push({
      id: r.id.trim(),
      dateKey: typeof r.dateKey === 'string' ? r.dateKey : '',
      mimeType: typeof r.mimeType === 'string' && r.mimeType.trim() ? r.mimeType.trim() : 'audio/webm',
      durationSec:
        typeof r.durationSec === 'number' && Number.isFinite(r.durationSec) && r.durationSec >= 0
          ? Math.max(1, Math.round(r.durationSec))
          : 1,
      sizeBytes:
        typeof r.sizeBytes === 'number' && Number.isFinite(r.sizeBytes) && r.sizeBytes > 0
          ? Math.round(r.sizeBytes)
          : Math.floor((r.base64Data.length * 3) / 4),
      createdAt:
        typeof r.createdAt === 'number' && Number.isFinite(r.createdAt) ? r.createdAt : Date.now(),
      base64Data: r.base64Data,
    });
  }
  return out;
}

export function validateBackupJson(rawText: string): BackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {valid: false, error: 'فایل انتخاب‌شده قالب JSON معتبر ندارد.'};
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {valid: false, error: 'ساختار فایل پشتیبان نامعتبر است.'};
  }

  const obj = parsed as Record<string, unknown>;
  if (typeof obj.days !== 'object' || obj.days === null || Array.isArray(obj.days)) {
    return {valid: false, error: 'بخش روزها (days) در فایل پشتیبان یافت نشد یا خراب است.'};
  }
  if (!Array.isArray(obj.routines)) {
    return {valid: false, error: 'بخش روتین‌ها (routines) در فایل پشتیبان نامعتبر است.'};
  }

  const sanitizedDays = migrateDaysMap(obj.days as Record<string, Partial<DayRecord>>);
  let tasksCount = 0;
  let reflectionsCount = 0;

  for (const rec of Object.values(sanitizedDays)) {
    tasksCount += rec.tasks.length;
    const r = rec.reflection;
    if (
      r.mood !== null ||
      r.lesson.trim() ||
      r.strengths.trim() ||
      r.weaknesses.trim() ||
      r.notes.trim() ||
      Boolean(r.voiceNoteId) ||
      (r.voiceNotes && r.voiceNotes.length > 0) ||
      (r.positiveItems && r.positiveItems.length > 0) ||
      (r.negativeItems && r.negativeItems.length > 0) ||
      (r.lessonItems && r.lessonItems.length > 0) ||
      (r.gratitudeItems && r.gratitudeItems.length > 0)
    ) {
      reflectionsCount += 1;
    }
  }

  const routines = migrateRoutines(obj.routines as Partial<RoutineItem>[]);
  const settings = mergeSettings(
    obj.settings && typeof obj.settings === 'object' ? (obj.settings as Partial<AppSettings>) : undefined
  );
  const rawGam = migrateGamificationState(
    obj.gamification && typeof obj.gamification === 'object'
      ? (obj.gamification as Partial<GamificationState>)
      : undefined
  );
  const derivedPending = recomputeTotalPendingCoinsFromDays(sanitizedDays);
  const gamification: GamificationState = {
    ...rawGam,
    pendingCoins: derivedPending > 0 ? derivedPending : rawGam.pendingCoins,
  };

  const sanitizedAiConfig = stripSecretsFromAIConfig(obj.aiCoachConfig);
  const sanitizedConversations = Array.isArray(obj.aiCoachConversations)
    ? obj.aiCoachConversations
    : undefined;
  const sanitizedVoiceNotes = sanitizeVoiceNotesFromBackup(obj.voiceNotes);
  const voiceNotesTotalBytes = sanitizedVoiceNotes.reduce((s, v) => s + v.sizeBytes, 0);

  const widgetPreferences =
    obj.widgetPreferences && typeof obj.widgetPreferences === 'object' && !Array.isArray(obj.widgetPreferences)
      ? (obj.widgetPreferences as Record<string, string>)
      : undefined;
  const extraPreferences =
    obj.extraPreferences && typeof obj.extraPreferences === 'object' && !Array.isArray(obj.extraPreferences)
      ? (obj.extraPreferences as Record<string, string>)
      : undefined;

  const payload: BackupPayload = {
    app: 'roozdar',
    version: typeof obj.version === 'number' && Number.isFinite(obj.version) ? obj.version : 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    jalaliDate: typeof obj.jalaliDate === 'string' ? obj.jalaliDate : '',
    days: sanitizedDays,
    routines,
    settings,
    gamification,
    ...(sanitizedAiConfig ? {aiCoachConfig: sanitizedAiConfig} : {}),
    ...(sanitizedConversations ? {aiCoachConversations: sanitizedConversations} : {}),
    ...(sanitizedVoiceNotes.length > 0 ? {voiceNotes: sanitizedVoiceNotes} : {}),
    ...(widgetPreferences ? {widgetPreferences} : {}),
    ...(extraPreferences ? {extraPreferences} : {}),
  };

  return {
    valid: true,
    payload,
    summary: {
      daysCount: Object.keys(sanitizedDays).length,
      tasksCount,
      reflectionsCount,
      routinesCount: routines.length,
      goalsCount: gamification.goals.length,
      habitsCount: gamification.habits.length,
      skillsCount: gamification.skills.length,
      focusSessionsCount: gamification.focusSessions.length,
      countdownsCount: gamification.countdowns.length,
      defeatedBossesCount: gamification.bossState.defeatedBossIds.length,
      voiceNotesCount: sanitizedVoiceNotes.length,
      voiceNotesTotalBytes,
      aiConversationsCount: sanitizedConversations?.length ?? 0,
      jalaliDate: payload.jalaliDate,
    },
  };
}
