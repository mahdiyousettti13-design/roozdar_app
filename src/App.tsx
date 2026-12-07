/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, MotionConfig, motion} from 'motion/react';
import {Bot, Compass, X} from 'lucide-react';
import {
  AccentPresetId,
  ActiveTab,
  AppIconName,
  AppLockConfig,
  AppSettings,
  BackupPayload,
  BOSS_CATALOG,
  BossMechanicId,
  ChelleItem,
  CountdownItem,
  DayRecord,
  DEFAULT_APP_SETTINGS,
  GOAL_HORIZON_META,
  GamificationState,
  GoalHorizon,
  GoalItem,
  GoalStatus,
  GoalTrackingMode,
  HabitPolarity,
  InAppToast,
  InstantHabit,
  MentalResistance,
  MoodLevel,
  NightReflection,
  RoutineItem,
  SPOTLIGHT_TOUR_STORAGE_KEY,
  ScheduleMode,
  ShopRewardItem,
  SingleBossProgress,
  SkillItem,
  TaskDifficulty,
  TaskItem,
  TaskPreset,
  TaskPriority,
  ToastRewardPayload,
  VoiceNoteAttachment,
  createDefaultGamificationState,
  createDefaultSchedule,
  createEmptyReflection,
  getReflectionVoiceNotes,
  normalizeReflection,
} from './types';
import {
  PERSIAN_MONTHS,
  dateKeyToJalali,
  dateKeyToJalaliKey,
  formatDigits,
  formatShortPersianDate,
  getJalaliMonthKey,
  getLogicalTodayDate,
  pad2,
  shiftDateKey,
} from './lib/jalali';
import {
  clearAllOfflineData,
  createFullBackupPayload,
  flushPendingWritesNow,
  importWidgetAndExtraPreferences,
  loadInitialStateSync,
  loadStateFromDB,
  mergeSettings,
  migrateDaysMap,
  migrateGamificationState,
  migrateRoutines,
  recomputeTotalPendingCoinsFromDays,
  saveDays,
  saveDaysImmediate,
  saveGamification,
  saveGamificationImmediate,
  saveRoutines,
  saveRoutinesImmediate,
  saveSettings,
  saveSettingsImmediate,
} from './lib/db';
import {applyThemeSettings} from './lib/theme';
import {
  beginSoundAction,
  getCurrentSoundActionSeq,
  playCelebrationSound,
  playCheckSound,
  playCoinSound,
  playLevelUpSound,
  playReminderChime,
  triggerHaptic,
} from './lib/feedback';
import {
  AUTO_ACHIEVEMENTS,
  FIXED_ECONOMY,
  advanceBossLockedFloor,
  appendCoinHistory,
  applyDamageToBossByMechanic,
  buildSettledDayLockUpdate,
  calculateBossDamage,
  calculateEnhancedTaskReward,
  calculateFocusBossDamage,
  calculateFocusDirectCoins,
  calculateHabitActionReward,
  calculateRoutineRewardWithDecay,
  calculateTaskReward,
  computeRoutineStreak,
  computeTotalPendingCoinsFromDays,
  getDayProtectionStatus,
  getHabitLockedPosFloor,
  getOverallLevelInfo,
  getSkillLevelInfo,
  healBossByMechanic,
  isChelleCompletedLocked,
  isRoutineCompletedLocked,
  isSubtaskCompletedLocked,
  isTaskCompletedLocked,
  isWorkoutCompletedLocked,
  normalizeBossProgress,
  normalizeStreakFreezeState,
  restoreHpToBossByMechanic,
  settleCoinHistoryForDay,
  undoHealBossByMechanic,
} from './lib/gamification';
import {runAchievementEvalWorker} from './lib/analyticsWorker';
import {
  checkDueReminders,
  clearFiredRemindersForDay,
  dispatchSystemNotification,
  getRandomTestNotification,
  registerWebNotificationTapHandler,
  requestNotificationPermission,
  resetOngoingNotificationSignature,
  syncNativeNotificationPermissionCache,
  syncPermanentPhoneNotification,
} from './lib/notifications';
import {
  checkNativeExactAlarmStatus,
  isNativePlatform,
  markAutoBackupDone,
  registerBackHandler,
  saveBackupFileSilently,
  setupAndroidAppLifecycle,
  setupAndroidBackButton,
  setupNativeNotificationListeners,
  shouldTriggerAutoDailyBackup,
  syncNativeScheduledNotifications,
} from './lib/native';
import {
  computeDayProgress,
  computeDayScore,
  getActiveRoutinesForDate,
  hasReflectionContent,
} from './lib/stats';
import {normalizeCardCollectionState} from './lib/cardCollectionEngine';
import {getAppIconKeyById} from './lib/cosmeticsMeta';
import {computeChelleStatus, reconcileChelleResets} from './lib/chelle';
import {clearAllVoiceNotes, importVoiceNotes} from './lib/voiceNotesDb';
import {
  type PendingNativeWidgetAction,
  type WidgetKind,
  applyNativeAppIcon,
  applyNativeFullscreen,
  drainPendingNativeWidgetActions,
  parseStandaloneWidgetParam,
  syncWidgetBridgeSnapshot,
} from './lib/widgetBridge';
import {focusTimerEngine} from './lib/focusTimerEngine';
import {AmbientBackdrop} from './components/AmbientBackdrop';
import {AmbientAudioTopBar} from './components/AmbientAudioTopBar';
import {BottomNav} from './components/BottomNav';
import {PlanPage} from './components/PlanPage';
import {PlanningCorePage, type PlanningCoreSubTab} from './components/PlanningCoreModal';
import {TodayPage} from './components/TodayPage';
import {GrowthPage} from './components/GrowthPage';
import {SettingsPage, type SettingsAccordionId} from './components/SettingsPage';
import {ToastContainer} from './components/ToastContainer';
import {PermanentRemindersNotif} from './components/PermanentRemindersNotif';
import {useVisualViewportSync} from './hooks/useVisualViewport';
import type {AIActionExecutionResult} from './components/AICoachDrawer';
import type {FocusCompletionResult, FocusTarget} from './components/FocusTimerModal';
import {
  ALLOWED_DIFFICULTIES,
  ALLOWED_HORIZONS,
  ALLOWED_ICONS,
  ALLOWED_PRIORITIES,
  ALLOWED_RESISTANCES,
  ALLOWED_TABS,
  ALLOWED_TRACKING_MODES,
  DEFAULT_AI_COACH_CONFIG,
  clearAIConfigAndHistory,
  importAIConfigFromBackup,
  importAIConversationsFromBackup,
  loadAIConfig,
  normalizeDateKey,
  normalizeTime24,
  resolveActionDateKey,
  saveAIConfig,
  type AICoachConfig,
  type AIProposedAction,
} from './lib/aiCoachMeta';

const CoinHistoryModal = lazy(() =>
  import('./components/CoinHistoryModal').then((m) => ({default: m.CoinHistoryModal}))
);
const AppLockScreen = lazy(() =>
  import('./components/AppLockScreen').then((m) => ({default: m.AppLockScreen}))
);
const AICoachDrawer = lazy(() =>
  import('./components/AICoachDrawer').then((m) => ({default: m.AICoachDrawer}))
);
const StandaloneWidgetScreen = lazy(() =>
  import('./components/WidgetsHub').then((m) => ({default: m.StandaloneWidgetScreen}))
);
const FocusTimerModal = lazy(() =>
  import('./components/FocusTimerModal').then((m) => ({default: m.FocusTimerModal}))
);
const MorningRecapModal = lazy(() =>
  import('./components/MorningRecapModal').then((m) => ({default: m.MorningRecapModal}))
);
const InteractiveSpotlightTour = lazy(() =>
  import('./components/InteractiveSpotlightTour').then((m) => ({
    default: m.InteractiveSpotlightTour,
  }))
);

const AUTO_ACHIEVEMENT_BY_ID = new Map(AUTO_ACHIEVEMENTS.map((d) => [d.id, d]));

function makeEmptyDayRecord(dateKey: string): DayRecord {
  return {
    dateKey,
    jalaliKey: dateKeyToJalaliKey(dateKey),
    tasks: [],
    routineCompletions: {},
    reflection: createEmptyReflection(),
    updatedAt: Date.now(),
    routineAwards: {},
    habitCounts: {},
    earnedXp: 0,
    earnedCoins: 0,
    focusMinutes: 0,
  };
}

export default function App() {
  useVisualViewportSync();
  const initialSync = useMemo(() => loadInitialStateSync(), []);
  const [todayKey, setTodayKey] = useState<string>(() =>
    getLogicalTodayDate(
      initialSync.settings.dayStartHour,
      initialSync.settings.manualDateOffsetDays
    )
  );
  const [days, setDays] = useState<Record<string, DayRecord>>(initialSync.days);
  const [routines, setRoutines] = useState<RoutineItem[]>(initialSync.routines);
  const [settings, setSettings] = useState<AppSettings>(initialSync.settings);
  const [gamification, setGamification] = useState<GamificationState>(initialSync.gamification);
  const [hydrated, setHydrated] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    const initialLogicalKey = getLogicalTodayDate(
      initialSync.settings.dayStartHour,
      initialSync.settings.manualDateOffsetDays
    );
    const todayRec = initialSync.days[initialLogicalKey];
    return todayRec && todayRec.tasks.length > 0 ? 'today' : 'plan';
  });
  const [visitedTabOrder, setVisitedTabOrder] = useState<ActiveTab[]>(() => [activeTab]);
  const visitedTabs = useMemo(() => new Set(visitedTabOrder), [visitedTabOrder]);

  useEffect(() => {
    setVisitedTabOrder((prev) => {
      const withoutActive = prev.filter((t) => t !== activeTab);
      const next = [...withoutActive, activeTab].slice(-4);
      if (next.length === prev.length && next.every((t, idx) => t === prev[idx])) {
        return prev;
      }
      return next;
    });
  }, [activeTab]);

  // Pre-warm remaining main tabs sequentially in background idle frames (skipped in low-RAM performance mode)
  useEffect(() => {
    if (!hydrated || settings.performanceMode) return;
    const allTabs: ActiveTab[] = settings.gamificationEnabled
      ? ['today', 'plan', 'hub', 'progress', 'growth', 'settings']
      : ['today', 'plan', 'hub', 'progress', 'settings'];
    let cancelled = false;
    let timerId: number | null = null;
    let idleId: number | null = null;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: {timeout: number}) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    const scheduleNext = (idx: number) => {
      if (cancelled || idx >= allTabs.length) return;
      const run = () => {
        if (cancelled) return;
        const tabToWarm = allTabs[idx];
        setVisitedTabOrder((prev) => {
          if (prev.includes(tabToWarm)) return prev;
          return [...prev, tabToWarm];
        });
        timerId = window.setTimeout(() => scheduleNext(idx + 1), 90);
      };
      if (typeof win.requestIdleCallback === 'function') {
        idleId = win.requestIdleCallback(run, {timeout: 300});
      } else {
        timerId = window.setTimeout(run, 140);
      }
    };

    timerId = window.setTimeout(() => scheduleNext(0), 180);
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
      if (idleId !== null && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
    };
  }, [hydrated, settings.gamificationEnabled, settings.performanceMode]);
  const [isEditingFromToday, setIsEditingFromToday] = useState(false);
  const [focusTarget, setFocusTarget] = useState<FocusTarget | null>(null);
  const [morningRecapOpen, setMorningRecapOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [aiCoachOpen, setAiCoachOpen] = useState(false);
  const [coinHistoryOpen, setCoinHistoryOpen] = useState(false);
  const [monthlyReviewPrompt, setMonthlyReviewPrompt] = useState<{
    monthKey: string;
    monthLabel: string;
    remainingDays: number;
  } | null>(null);
  const [aiConfig, setAiConfig] = useState<AICoachConfig>(() => loadAIConfig());
  const [growthForcedSubTab, setGrowthForcedSubTab] = useState<
    {tab: string; token: number} | undefined
  >(undefined);
  const [progressForcedSubTab, setProgressForcedSubTab] = useState<
    {tab: string; token: number} | undefined
  >(undefined);
  const [planForcedPanel, setPlanForcedPanel] = useState<
    {panel: string; token: number} | undefined
  >(undefined);
  const [planForcedMenu, setPlanForcedMenu] = useState<
    {subTab: PlanningCoreSubTab; token: number} | undefined
  >(undefined);
  const [settingsForcedAccordion, setSettingsForcedAccordion] = useState<
    {id: SettingsAccordionId; token: number} | undefined
  >(undefined);
  const [settingsResetToken, setSettingsResetToken] = useState(0);
  const [standaloneWidget, setStandaloneWidget] = useState<{
    kind: WidgetKind;
    instanceId: string;
    chelleId?: string;
  } | null>(() => parseStandaloneWidgetParam());
  const [nativeWidgetActionQueue, setNativeWidgetActionQueue] = useState<
    PendingNativeWidgetAction[]
  >([]);
  const onboardingCheckedRef = useRef(false);
  const autoBackupInFlightRef = useRef(false);
  const recapCheckedKeyRef = useRef<string>('');

  // Live state refs so AI Coach batch "Run All" actions, stable callbacks & background workers read fresh state cleanly
  const daysRef = useRef(days);
  daysRef.current = days;
  const routinesRef = useRef(routines);
  routinesRef.current = routines;
  const gamificationRef = useRef(gamification);
  gamificationRef.current = gamification;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const todayKeyRef = useRef(todayKey);
  todayKeyRef.current = todayKey;
  const isEditingFromTodayRef = useRef(isEditingFromToday);
  isEditingFromTodayRef.current = isEditingFromToday;

  // App Lock state
  const [isLocked, setIsLocked] = useState<boolean>(() => Boolean(initialSync.settings.appLock.enabled));
  const hiddenAtRef = useRef<number | null>(null);

  // In-app Toasts
  const [toasts, setToasts] = useState<InAppToast[]>([]);

  const pushToast = useCallback(
    (
      title: string,
      message?: string,
      type: InAppToast['type'] = 'info',
      durationMs = 4200,
      reward?: ToastRewardPayload
    ) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) =>
        [{id, title, message, reward, type, createdAt: Date.now()}, ...prev].slice(0, 3)
      );
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, durationMs);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Hydrate from IndexedDB on mount (skip state updates/re-parses when initialSync already matches IDB)
  useEffect(() => {
    let mounted = true;
    void loadStateFromDB(initialSync)
      .then((loaded) => {
        if (!mounted) return;
        const logicalKey = getLogicalTodayDate(
          loaded.settings.dayStartHour,
          loaded.settings.manualDateOffsetDays
        );
        setTodayKey((prev) => (prev === logicalKey ? prev : logicalKey));
        if (!loaded.syncMatches.days) {
          setDays(loaded.days);
        }
        if (!loaded.syncMatches.routines) {
          setRoutines(loaded.routines);
        }
        if (!loaded.syncMatches.settings) {
          setSettings(loaded.settings);
          if (loaded.settings.appLock.enabled) {
            setIsLocked(true);
          }
        }
        if (!loaded.syncMatches.gamification) {
          setGamification(loaded.gamification);
        }
        void syncNativeNotificationPermissionCache();
        setHydrated(true);
      })
      .catch(() => {
        if (mounted) setHydrated(true);
      });
    return () => {
      mounted = false;
    };
  }, [initialSync]);

  // Silently preload secondary tab & modal chunks while browser is idle for zero-spinner navigation
  useEffect(() => {
    if (!hydrated || standaloneWidget) return;
    let cancelled = false;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: {timeout: number}) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const prefetchModals = () => {
      if (cancelled) return;
      void import('./components/FocusTimerModal');
      void import('./components/MorningRecapModal');
      void import('./components/CoinHistoryModal');
      void import('./components/AICoachDrawer');
      void import('./components/InteractiveSpotlightTour');
    };
    const prefetchTabs = () => {
      if (cancelled) return;
      if (win.requestIdleCallback) {
        win.requestIdleCallback(prefetchModals, {timeout: 1800});
      } else {
        window.setTimeout(prefetchModals, 400);
      }
    };
    if (win.requestIdleCallback) {
      const idleId = win.requestIdleCallback(prefetchTabs, {timeout: 800});
      return () => {
        cancelled = true;
        win.cancelIdleCallback?.(idleId);
      };
    }
    const timerId = window.setTimeout(prefetchTabs, 160);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [hydrated, standaloneWidget]);

  // Re-evaluate logical today immediately if user changes custom dayStartHour or manual date offset
  useEffect(() => {
    if (!hydrated) return;
    const logical = getLogicalTodayDate(
      settings.dayStartHour,
      settings.manualDateOffsetDays
    );
    if (logical !== todayKey) {
      setTodayKey(logical);
    }
  }, [hydrated, settings.dayStartHour, settings.manualDateOffsetDays, todayKey]);

  // Apply edge-to-edge true Android fullscreen (including display cutout / punch-hole notch)
  useEffect(() => {
    if (!hydrated) return;
    void applyNativeFullscreen(settings.fullscreen !== false);
  }, [hydrated, settings.fullscreen]);

  const [topScrolled, setTopScrolled] = useState(false);
  useEffect(() => {
    if (settings.fullscreen === false) {
      setTopScrolled(false);
      return;
    }
    const updateScrolled = () => {
      const next = window.scrollY > 8;
      setTopScrolled((prev) => (prev === next ? prev : next));
    };
    updateScrolled();
    window.addEventListener('scroll', updateScrolled, {passive: true});
    return () => window.removeEventListener('scroll', updateScrolled);
  }, [settings.fullscreen, activeTab]);

  // Synchronize selected Android home-screen app icon alias (no-op if already active)
  useEffect(() => {
    if (!hydrated) return;
    const iconKey = getAppIconKeyById(gamification.profile.equippedAppIcon);
    void applyNativeAppIcon(iconKey || 'royal_blue');
  }, [hydrated, gamification.profile.equippedAppIcon]);

  // Auto-recharge Streak Freeze monthly quota whenever a new Persian (Jalali) month begins
  useEffect(() => {
    if (!hydrated) return;
    const curGam = gamificationRef.current;
    const currentMonthKey = getJalaliMonthKey(todayKey);
    if (curGam.streakFreeze?.monthKey !== currentMonthKey) {
      const normalized = normalizeStreakFreezeState(curGam.streakFreeze, todayKey);
      const nextGam: GamificationState = {...curGam, streakFreeze: normalized};
      gamificationRef.current = nextGam;
      setGamification(nextGam);
      void saveGamification(nextGam);
    }
  }, [hydrated, todayKey, gamification.streakFreeze?.monthKey]);

  // Strict 40-day Chelle rollover check: increment reset counter & notify if a day was missed
  useEffect(() => {
    if (!hydrated) return;
    const curGam = gamificationRef.current;
    const list = curGam.chelles ?? [];
    if (list.length === 0) return;
    const reconciled = reconcileChelleResets(list, todayKey);
    if (!reconciled) return;
    const nextGam: GamificationState = {
      ...curGam,
      chelles: reconciled.nextChelles,
    };
    gamificationRef.current = nextGam;
    setGamification(nextGam);
    saveGamificationImmediate(nextGam);
    if (reconciled.newlyResetTitles.length > 0) {
      const label =
        reconciled.newlyResetTitles.length === 1
          ? `«${reconciled.newlyResetTitles[0]}»`
          : `${formatDigits(reconciled.newlyResetTitles.length, settingsRef.current.numeralSystem)} چله`;
      pushToast(
        `روزشمار چله ${label} ریست شد`,
        'به دلیل ۳ روز غیبت، دوره از روز ۱ شروع شد.',
        'warning',
        5500
      );
    }
  }, [hydrated, todayKey, gamification.chelles, pushToast]);

  const handleExitStandaloneWidget = useCallback(() => {
    setStandaloneWidget(null);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('widget');
      url.searchParams.delete('wid');
      url.searchParams.delete('chelleId');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history errors
    }
  }, []);

  const enqueueNativeWidgetActions = useCallback(async () => {
    const actions = await drainPendingNativeWidgetActions();
    if (actions.length > 0) {
      setNativeWidgetActionQueue((prev) => [...prev, ...actions]);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void enqueueNativeWidgetActions();
  }, [hydrated, enqueueNativeWidgetActions]);

  // Keep offline widget snapshot synchronized with active theme & daily state (debounced off hot tap path)
  useEffect(() => {
    if (!hydrated || nativeWidgetActionQueue.length > 0) return;
    const t = window.setTimeout(() => {
      syncWidgetBridgeSnapshot(
        todayKey,
        days[todayKey] ?? {
          dateKey: todayKey,
          jalaliKey: dateKeyToJalaliKey(todayKey),
          tasks: [],
          routineCompletions: {},
          reflection: createEmptyReflection(),
          updatedAt: Date.now(),
        },
        days,
        routines,
        gamification,
        settings
      );
    }, 450);
    return () => window.clearTimeout(t);
  }, [hydrated, nativeWidgetActionQueue.length, todayKey, days, routines, gamification, settings]);

  // Apply theme & listen to system theme changes (only re-runs when visual theme settings change)
  useEffect(() => {
    applyThemeSettings(settingsRef.current);
    if (settings.themeMode !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applyThemeSettings(settingsRef.current);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [
    settings.themeMode,
    settings.accentPreset,
    settings.customAccentHex,
    settings.fontSize,
    settings.performanceMode,
  ]);

  const emptyTodayRecord = useMemo(() => makeEmptyDayRecord(todayKey), [todayKey]);

  const todayRecord: DayRecord = useMemo(
    () => days[todayKey] ?? emptyTodayRecord,
    [days, todayKey, emptyTodayRecord]
  );

  const yesterdayKey = useMemo(() => shiftDateKey(todayKey, -1), [todayKey]);
  const yesterdayRecord = days[yesterdayKey];

  // Auto carry-over yesterday's incomplete tasks to today when enabled (runs after Morning Recap closes)
  useEffect(() => {
    if (!hydrated || !settings.autoCarryOver || morningRecapOpen) return;
    const yesterdayRec = yesterdayRecord;
    if (!yesterdayRec) return;

    // Wait for Morning Recap if it hasn't been closed yet for yesterday
    if (gamification.lastRecapClosedForDateKey !== yesterdayKey) return;

    const incompleteYesterday = yesterdayRec.tasks.filter(
      (t) => !t.completed && !t.carriedOverToTomorrow
    );
    if (incompleteYesterday.length === 0) return;

    const todayRec = daysRef.current[todayKey] ?? makeEmptyDayRecord(todayKey);
    const existingCarryIds = new Set(todayRec.tasks.map((t) => t.id));
    const toCarry = incompleteYesterday
      .filter((t) => !existingCarryIds.has(`carry_${yesterdayKey}_${t.id}`))
      .map((t) => ({
        ...t,
        id: `carry_${yesterdayKey}_${t.id}`,
        completed: false,
        completedAt: undefined,
        awardedXp: undefined,
        awardedCoins: undefined,
        awardedSkillId: undefined,
        bossDamageDealt: undefined,
        carriedOverFrom: yesterdayRec.jalaliKey,
        originDateKey: t.originDateKey ?? yesterdayKey,
        postponeCount: (t.postponeCount ?? 0) + 1,
        subtasks: t.subtasks.map((s) => ({
          ...s,
          completed: false,
          awardedXp: undefined,
          awardedCoins: undefined,
        })),
      }));

    if (toCarry.length === 0) return;

    const nextToday: DayRecord = {
      ...todayRec,
      tasks: [...toCarry, ...todayRec.tasks],
      updatedAt: Date.now(),
    };
    const nextDays = {...daysRef.current, [todayKey]: nextToday};
    daysRef.current = nextDays;
    setDays(nextDays);
    void saveDays(nextDays);
    pushToast(
      'کارهای دیروز منتقل شدند',
      `${formatDigits(toCarry.length, settings.numeralSystem)} کار به امروز اضافه شد.`,
      'info'
    );
  }, [
    hydrated,
    settings.autoCarryOver,
    settings.numeralSystem,
    morningRecapOpen,
    gamification.lastRecapClosedForDateKey,
    todayKey,
    yesterdayKey,
    yesterdayRecord,
    todayRecord,
    pushToast,
  ]);

  // App Lock visibility auto-lock timer
  useEffect(() => {
    if (!settings.appLock.enabled) return;
    const handleVisibility = () => {
      const mins = settings.appLock.autoLockMinutes;
      if (mins === -1) return;
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
        if (mins === 0) {
          setIsLocked(true);
        }
      } else if (document.visibilityState === 'visible') {
        if (hiddenAtRef.current !== null && mins > 0) {
          const elapsedMs = Date.now() - hiddenAtRef.current;
          if (elapsedMs >= mins * 60_000) {
            setIsLocked(true);
          }
        }
        hiddenAtRef.current = null;
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [settings.appLock.enabled, settings.appLock.autoLockMinutes]);

  // Latest state snapshot ref for unified background heartbeat (avoids tearing down intervals on every tap)
  const heartbeatStateRef = useRef({
    todayKey,
    todayRecord,
    routines,
    chelles: gamification.chelles ?? [],
    workouts: gamification.workouts ?? [],
    customReminders: gamification.customReminders ?? [],
    futureDayPlans: gamification.futureDayPlans ?? {},
    countdowns: gamification.countdowns,
    settings,
  });
  heartbeatStateRef.current = {
    todayKey,
    todayRecord,
    routines,
    chelles: gamification.chelles ?? [],
    workouts: gamification.workouts ?? [],
    customReminders: gamification.customReminders ?? [],
    futureDayPlans: gamification.futureDayPlans ?? {},
    countdowns: gamification.countdowns,
    settings,
  };

  const activeTabRef = useRef<ActiveTab>(activeTab);
  activeTabRef.current = activeTab;
  const hasTodayTasksRef = useRef<boolean>(todayRecord.tasks.length > 0);
  hasTodayTasksRef.current = todayRecord.tasks.length > 0;

  // Auto-start Interactive Live Spotlight Tour after 600ms on first visit (when completion key is absent)
  useEffect(() => {
    if (!hydrated || isLocked || onboardingCheckedRef.current) return;
    onboardingCheckedRef.current = true;
    let tourDone = false;
    try {
      tourDone = localStorage.getItem(SPOTLIGHT_TOUR_STORAGE_KEY) === '1';
    } catch {
      tourDone = false;
    }
    if (tourDone) return;
    const timer = window.setTimeout(() => {
      setOnboardingOpen(true);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [hydrated, isLocked]);

  // Android hardware back button handler (modal -> home tab -> double-press exit)
  useEffect(() => {
    return setupAndroidBackButton({
      isOnHomeTab: () =>
        activeTabRef.current === 'today' ||
        (activeTabRef.current === 'plan' && !hasTodayTasksRef.current),
      goHome: () => {
        setIsEditingFromToday(false);
        setActiveTab(hasTodayTasksRef.current ? 'today' : 'plan');
      },
      onFirstExitWarning: () => {
        pushToast('برای خروج دوباره بازگشت را بزنید', undefined, 'info', 2200);
      },
    });
  }, [pushToast]);

  // Android & Web notification tap listener (navigates to Today/Plan and syncs logical date)
  useEffect(() => {
    const handleTap = (payload: {targetTab?: 'today' | 'plan'}) => {
      const snap = heartbeatStateRef.current;
      const nowKey = getLogicalTodayDate(
        snap.settings.dayStartHour,
        snap.settings.manualDateOffsetDays
      );
      if (nowKey !== snap.todayKey) {
        setTodayKey(nowKey);
      }
      setIsEditingFromToday(false);
      setActiveTab(payload.targetTab ?? 'today');
      window.scrollTo({
        top: 0,
        behavior: snap.settings.performanceMode ? 'auto' : 'smooth',
      });
    };

    const cleanupNative = setupNativeNotificationListeners({
      onNotificationTap: handleTap,
    });
    const cleanupWeb = registerWebNotificationTapHandler(handleTap);
    return () => {
      cleanupNative();
      cleanupWeb();
    };
  }, []);

  const runNotificationTick = useCallback(() => {
    const snap = heartbeatStateRef.current;

    // 1. Custom logical day-start rollover check (00:00–06:00) + manual offset
    const nowKey = getLogicalTodayDate(
      snap.settings.dayStartHour,
      snap.settings.manualDateOffsetDays
    );
    if (nowKey !== snap.todayKey) {
      setTodayKey(nowKey);
    }

    // 2. Due scheduled task/routine/chelle/workout/custom/future reminders
    const due = checkDueReminders(
      snap.todayKey,
      snap.todayRecord,
      snap.routines,
      snap.settings.numeralSystem,
      snap.settings.dayStartHour,
      snap.chelles,
      snap.workouts,
      snap.customReminders,
      snap.futureDayPlans
    );
    if (due.length > 0) {
      for (const item of due) {
        pushToast(item.title, item.body, 'reminder', 6500);
        // On native Android, OS AlarmManager already fires the scheduled tray notification;
        // only dispatch an immediate web notification when running outside Capacitor native.
        if (!isNativePlatform()) {
          void dispatchSystemNotification(item.title, item.body);
        }
      }
      playReminderChime(snap.settings.soundEnabled);
      triggerHaptic([80, 50, 80], snap.settings.hapticsEnabled);
    }

    // 3. Keep-alive permanent phone notification
    void syncPermanentPhoneNotification(
      snap.todayKey,
      snap.todayRecord,
      snap.routines,
      snap.countdowns,
      snap.settings.permanentNotifMode,
      snap.settings.numeralSystem,
      false,
      snap.chelles,
      snap.workouts,
      snap.customReminders
    );
  }, [pushToast]);

  // Android native appStateChange lifecycle (immediate disk flush on pause, logical day, due-check & alarm sync on resume)
  useEffect(() => {
    return setupAndroidAppLifecycle({
      onPause: () => {
        flushPendingWritesNow();
      },
      onResume: () => {
        const snap = heartbeatStateRef.current;
        const nowKey = getLogicalTodayDate(
          snap.settings.dayStartHour,
          snap.settings.manualDateOffsetDays
        );
        if (nowKey !== snap.todayKey) {
          setTodayKey(nowKey);
        }
        void syncNativeNotificationPermissionCache();
        void checkNativeExactAlarmStatus();
        resetOngoingNotificationSignature();
        runNotificationTick();
        void enqueueNativeWidgetActions();
        void syncNativeScheduledNotifications(
          nowKey,
          daysRef.current,
          routines,
          snap.settings.numeralSystem,
          snap.settings.dayStartHour,
          snap.chelles,
          snap.workouts,
          snap.customReminders,
          snap.futureDayPlans
        );
      },
    });
  }, [routines, runNotificationTick, enqueueNativeWidgetActions]);

  // Sync scheduled tasks, routines, workouts, custom reminders & Chelle alarms to Android native AlarmManager
  // and evaluate due reminders with light debounce so checkoff taps stay instantaneous
  useEffect(() => {
    if (!hydrated) return;
    const notifTimer = window.setTimeout(() => {
      runNotificationTick();
    }, 200);
    const nativeTimer = isNativePlatform()
      ? window.setTimeout(() => {
          void syncNativeScheduledNotifications(
            todayKey,
            daysRef.current,
            routinesRef.current,
            settingsRef.current.numeralSystem,
            settingsRef.current.dayStartHour,
            gamificationRef.current.chelles ?? [],
            gamificationRef.current.workouts ?? [],
            gamificationRef.current.customReminders ?? [],
            gamificationRef.current.futureDayPlans ?? {}
          );
        }, 450)
      : null;
    return () => {
      window.clearTimeout(notifTimer);
      if (nativeTimer !== null) window.clearTimeout(nativeTimer);
    };
  }, [
    hydrated,
    todayKey,
    days,
    routines,
    gamification.chelles,
    gamification.workouts,
    gamification.customReminders,
    gamification.futureDayPlans,
    settings.numeralSystem,
    settings.dayStartHour,
    runNotificationTick,
  ]);

  // Silent daily automatic JSON backup (once per day, never interrupts user taps)
  const runAutoDailyBackupIfNeeded = useCallback(
    async (
      curDays: Record<string, DayRecord>,
      curRoutines: RoutineItem[],
      curGam: GamificationState,
      curSettings: AppSettings
    ) => {
      if (autoBackupInFlightRef.current) return;
      if (!shouldTriggerAutoDailyBackup(todayKey, curDays, curRoutines, curGam, curSettings)) {
        return;
      }
      autoBackupInFlightRef.current = true;
      try {
        const payload = await createFullBackupPayload({
          days: curDays,
          routines: curRoutines,
          settings: curSettings,
          gamification: curGam,
        });
        const res = await saveBackupFileSilently(payload);
        if (res.ok) {
          markAutoBackupDone(todayKey);
          const stampedSettings: AppSettings = {
            ...curSettings,
            lastAutoBackupAt: Date.now(),
          };
          setSettings(stampedSettings);
          void saveSettings(stampedSettings);
        }
      } finally {
        autoBackupInFlightRef.current = false;
      }
    },
    [todayKey]
  );

  useEffect(() => {
    if (!hydrated || !settings.autoDailyBackup) return;
    const timer = window.setTimeout(() => {
      void runAutoDailyBackupIfNeeded(
        daysRef.current,
        routinesRef.current,
        gamificationRef.current,
        settingsRef.current
      );
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [hydrated, todayKey, settings.autoDailyBackup, runAutoDailyBackupIfNeeded]);

  // Permanent phone notification sync (lightly debounced so it doesn't block tap animation frames)
  useEffect(() => {
    if (!hydrated) return;
    const t = window.setTimeout(() => {
      void syncPermanentPhoneNotification(
        todayKey,
        todayRecord,
        routines,
        gamification.countdowns,
        settings.permanentNotifMode,
        settings.numeralSystem,
        false,
        gamification.chelles ?? [],
        gamification.workouts ?? [],
        gamification.customReminders ?? []
      );
    }, 120);
    return () => window.clearTimeout(t);
  }, [
    hydrated,
    todayKey,
    todayRecord,
    routines,
    gamification.chelles,
    gamification.workouts,
    gamification.customReminders,
    gamification.countdowns,
    settings.permanentNotifMode,
    settings.numeralSystem,
  ]);

  // Exact Minute-Boundary Visibility-Aware Reminder Scheduler (Zero 12s Polling Lag)
  useEffect(() => {
    if (!hydrated) return;

    let timerId: number | null = null;
    let disposed = false;

    const clearScheduledTick = () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
    };

    const scheduleNextMinuteTick = () => {
      clearScheduledTick();
      if (disposed || document.visibilityState === 'hidden') return;
      const now = new Date();
      // Fire exactly 40ms past the :00 boundary of the next minute so minute checks never lag or double-skip
      const msToNextMinute =
        60_000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 40;
      timerId = window.setTimeout(() => {
        if (disposed) return;
        runNotificationTick();
        scheduleNextMinuteTick();
      }, msToNextMinute);
    };

    runNotificationTick();
    scheduleNextMinuteTick();

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        clearScheduledTick();
      } else {
        runNotificationTick();
        scheduleNextMinuteTick();
      }
    };

    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        runNotificationTick();
        scheduleNextMinuteTick();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleResume);
    window.addEventListener('pageshow', handleResume);
    return () => {
      disposed = true;
      clearScheduledTick();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleResume);
      window.removeEventListener('pageshow', handleResume);
    };
  }, [hydrated, runNotificationTick]);

  // --- Persistence Helpers ---
  const persistDays = useCallback((nextDays: Record<string, DayRecord>) => {
    daysRef.current = nextDays;
    setDays(nextDays);
    void saveDays(nextDays);
  }, []);

  const persistGamification = useCallback((nextGam: GamificationState) => {
    gamificationRef.current = nextGam;
    setGamification(nextGam);
    void saveGamification(nextGam);
  }, []);

  // --- Asynchronous Debounced Web Worker Achievement Evaluator ---
  const achievementEvalTimerRef = useRef<number | null>(null);
  const achievementEvalSeqRef = useRef(0);
  const pendingEvalCfgRef = useRef<{
    coinMode: 'pending' | 'spendable';
    targetDateKey: string;
    checkRevert: boolean;
    actionSeq: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (achievementEvalTimerRef.current !== null) {
        window.clearTimeout(achievementEvalTimerRef.current);
      }
    };
  }, []);

  const scheduleAchievementEval = useCallback(
    (
      coinMode: 'pending' | 'spendable' = 'pending',
      targetDateKey = todayKeyRef.current,
      checkRevert = false
    ) => {
      if (!settingsRef.current.gamificationEnabled) return;
      const mySeq = ++achievementEvalSeqRef.current;
      const capturedActionSeq = getCurrentSoundActionSeq();
      const prev = pendingEvalCfgRef.current;
      pendingEvalCfgRef.current = {
        coinMode:
          coinMode === 'spendable' || prev?.coinMode === 'spendable'
            ? 'spendable'
            : 'pending',
        targetDateKey,
        checkRevert: Boolean(prev?.checkRevert || checkRevert),
        actionSeq: capturedActionSeq,
      };

      if (achievementEvalTimerRef.current !== null) {
        window.clearTimeout(achievementEvalTimerRef.current);
      }

      achievementEvalTimerRef.current = window.setTimeout(() => {
        achievementEvalTimerRef.current = null;
        const cfg = pendingEvalCfgRef.current;
        pendingEvalCfgRef.current = null;
        if (!cfg) return;

        const curSettings = settingsRef.current;
        if (!curSettings.gamificationEnabled) return;
        const curDays = daysRef.current;
        const curRoutines = routinesRef.current;
        const curGam = gamificationRef.current;
        const curTodayKey = todayKeyRef.current;

        const hasPendingAch = Boolean(
          curGam.pendingAchievementCoins &&
            Object.keys(curGam.pendingAchievementCoins).length > 0
        );

        void runAchievementEvalWorker({
          days: curDays,
          routines: curRoutines,
          includeRoutinesInProgress: curSettings.includeRoutinesInProgress,
          gamification: curGam,
          todayKey: curTodayKey,
          weeklyOffDays: curSettings.weeklyOffDays,
          checkRevert: cfg.checkRevert && hasPendingAch,
        }).then((res) => {
          if (mySeq !== achievementEvalSeqRef.current) return;
          if (res.newlyUnlockedIds.length === 0 && res.revertedIds.length === 0) return;

          const latestSettings = settingsRef.current;
          if (!latestSettings.gamificationEnabled) return;
          const latestDays = {...daysRef.current};
          const latestGam = gamificationRef.current;

          let totalXp = latestGam.totalXp;
          let coins = latestGam.coins;
          let coinHistory = latestGam.coinHistory ?? [];
          const unlockedMap = {...latestGam.unlockedAchievements};
          const pendingAchMap = {...(latestGam.pendingAchievementCoins ?? {})};
          let mutated = false;

          // 1. Rollback reverted pending achievements silently
          for (const revId of res.revertedIds) {
            const entry = pendingAchMap[revId];
            if (!entry) continue;
            mutated = true;
            delete unlockedMap[revId];
            delete pendingAchMap[revId];
            totalXp = Math.max(0, totalXp - entry.xp);
            const rec = latestDays[entry.dateKey];
            if (rec) {
              latestDays[entry.dateKey] = {
                ...rec,
                earnedCoins: Math.max(0, (rec.earnedCoins ?? 0) - entry.coins),
                pendingCoins: Math.max(0, (rec.pendingCoins ?? 0) - entry.coins),
              };
            }
            if (entry.coins > 0) {
              coinHistory = appendCoinHistory(coinHistory, {
                amount: -entry.coins,
                status: 'reverted',
                category: 'achievement',
                title: `بازگشت دستاورد: ${entry.title}`,
                dateKey: entry.dateKey,
              });
            }
          }

          // 2. Award newly unlocked achievements
          const targetRec = latestDays[cfg.targetDateKey];
          const effectiveMode: 'pending' | 'spendable' =
            cfg.coinMode === 'spendable' || Boolean(targetRec?.perfectDaySettled)
              ? 'spendable'
              : 'pending';
          const now = Date.now();
          let pendingCoinsDelta = 0;
          let anyUnlocked = false;

          for (const achId of res.newlyUnlockedIds) {
            if (unlockedMap[achId]) continue;
            const def = AUTO_ACHIEVEMENT_BY_ID.get(achId);
            if (!def) continue;
            mutated = true;
            anyUnlocked = true;
            unlockedMap[def.id] = now;
            totalXp += def.xpReward;

            if (effectiveMode === 'pending') {
              pendingCoinsDelta += def.coinReward;
              pendingAchMap[def.id] = {
                id: def.id,
                title: def.title,
                dateKey: cfg.targetDateKey,
                xp: def.xpReward,
                coins: def.coinReward,
                unlockedAt: now,
              };
              if (def.coinReward > 0) {
                coinHistory = appendCoinHistory(coinHistory, {
                  amount: def.coinReward,
                  status: 'pending',
                  category: 'achievement',
                  title: `دستاورد: ${def.title}`,
                  dateKey: cfg.targetDateKey,
                  timestamp: now,
                });
              }
            } else {
              coins += def.coinReward;
              if (def.coinReward > 0) {
                coinHistory = appendCoinHistory(coinHistory, {
                  amount: def.coinReward,
                  status: 'spendable',
                  category: 'achievement',
                  title: `دستاورد: ${def.title}`,
                  dateKey: cfg.targetDateKey,
                  timestamp: now,
                });
              }
            }

            pushToast(
              `دستاورد: ${def.title}`,
              undefined,
              'reward',
              3800,
              {
                xp: def.xpReward,
                coins: def.coinReward,
                numeralSystem: latestSettings.numeralSystem,
              }
            );
          }

          if (!mutated) return;

          if (effectiveMode === 'pending' && pendingCoinsDelta > 0) {
            const rec = latestDays[cfg.targetDateKey] ?? makeEmptyDayRecord(cfg.targetDateKey);
            latestDays[cfg.targetDateKey] = {
              ...rec,
              earnedCoins: (rec.earnedCoins ?? 0) + pendingCoinsDelta,
              pendingCoins: (rec.pendingCoins ?? 0) + pendingCoinsDelta,
            };
          }

          const prevLevelInfo = getOverallLevelInfo(latestGam.totalXp);
          const nextLevelInfo = getOverallLevelInfo(totalXp);
          let nextProfile = latestGam.profile;
          if (nextLevelInfo.level > prevLevelInfo.level) {
            nextProfile = {
              ...latestGam.profile,
              equippedTitle: nextLevelInfo.titleId,
            };
            pushToast(
              formatDigits(`ارتقا به سطح ${nextLevelInfo.level}!`, latestSettings.numeralSystem),
              `لقب: «${nextLevelInfo.title}»`,
              'reward',
              5000
            );
          }

          if (anyUnlocked) {
            playLevelUpSound(latestSettings.soundEnabled, {actionSeq: cfg.actionSeq});
          }

          const nextGam: GamificationState = {
            ...latestGam,
            totalXp,
            coins,
            profile: nextProfile,
            unlockedAchievements: unlockedMap,
            pendingAchievementCoins:
              Object.keys(pendingAchMap).length > 0 ? pendingAchMap : undefined,
            coinHistory,
            pendingCoins: computeTotalPendingCoinsFromDays(latestDays),
          };

          persistDays(latestDays);
          persistGamification(nextGam);
        });
      }, 90);
    },
    [persistDays, persistGamification, pushToast]
  );

  /**
   * Applies an exact XP/Coin delta to GamificationState (spendable vs pending) and triggers Level-Up toasts when crossed.
   */
  const applyRewardDelta = useCallback(
    (
      baseGam: GamificationState,
      deltaXp: number,
      deltaCoins: number,
      skillId?: string,
      skillCountDelta = 0,
      highResistanceDelta = 0,
      coinBucket: 'spendable' | 'pending' = 'spendable'
    ): GamificationState => {
      const curSettings = settingsRef.current;
      if (!curSettings.gamificationEnabled) return baseGam;
      const prevInfo = getOverallLevelInfo(baseGam.totalXp);
      const prevLevel = prevInfo.level;
      const nextTotalXp = Math.max(0, baseGam.totalXp + deltaXp);
      const nextCoins =
        coinBucket === 'spendable' ? Math.max(0, baseGam.coins + deltaCoins) : baseGam.coins;
      const nextPendingCoins =
        coinBucket === 'pending'
          ? Math.max(0, (baseGam.pendingCoins ?? 0) + deltaCoins)
          : baseGam.pendingCoins ?? 0;
      const nextInfo = getOverallLevelInfo(nextTotalXp);
      const nextLevel = nextInfo.level;

      let leveledSkillName: string | null = null;
      let leveledSkillNewLv = 0;

      const nextSkills = skillId
        ? baseGam.skills.map((sk) => {
            if (sk.id !== skillId) return sk;
            const prevSkLv = getSkillLevelInfo(sk.xp).level;
            const nextSkXp = Math.max(0, sk.xp + deltaXp);
            const nextSkLv = getSkillLevelInfo(nextSkXp).level;
            if (nextSkLv > prevSkLv) {
              leveledSkillName = sk.name;
              leveledSkillNewLv = nextSkLv;
            }
            return {
              ...sk,
              xp: nextSkXp,
              completedCount: Math.max(0, sk.completedCount + skillCountDelta),
            };
          })
        : baseGam.skills;

      let nextProfile = baseGam.profile;
      if (nextLevel > prevLevel) {
        nextProfile = {
          ...baseGam.profile,
          equippedTitle: nextInfo.titleId,
        };
      }

      if (nextLevel > prevLevel) {
        playLevelUpSound(curSettings.soundEnabled);
        triggerHaptic([30, 40, 60], curSettings.hapticsEnabled);
        const stageUpgraded = nextInfo.stageIndex > prevInfo.stageIndex;
        pushToast(
          stageUpgraded
            ? `🎖️ ورود به ${nextInfo.stage.label}`
            : formatDigits(`سطح ${nextLevel} مبارک!`, curSettings.numeralSystem),
          formatDigits(`لقب: «${nextInfo.title}»`, curSettings.numeralSystem),
          'reward',
          5000
        );
      } else if (leveledSkillName) {
        playLevelUpSound(curSettings.soundEnabled);
        pushToast(
          `ارتقای «${leveledSkillName}»`,
          formatDigits(`سطح ${leveledSkillNewLv}`, curSettings.numeralSystem),
          'reward',
          4200
        );
      }

      return {
        ...baseGam,
        totalXp: nextTotalXp,
        coins: nextCoins,
        pendingCoins: nextPendingCoins,
        skills: nextSkills,
        profile: nextProfile,
        highResistanceDoneCount: Math.max(
          0,
          baseGam.highResistanceDoneCount + highResistanceDelta
        ),
      };
    },
    [pushToast]
  );

  /**
   * Deals damage to the specific boss bound to `mechanicId` (supports multi-level overkill rollover).
   * Revertible sources send boss defeat coins into `pendingCoins` until Night Reflection lock.
   */
  const applyParallelBossDamage = useCallback(
    (
      baseGam: GamificationState,
      mechanicId: BossMechanicId,
      damage: number,
      dateKey = todayKeyRef.current,
      options?: {isRevertibleSource?: boolean}
    ): {nextGam: GamificationState; pendingDefeatCoinsAdded: number} => {
      const curSettings = settingsRef.current;
      if (!curSettings.gamificationEnabled || damage <= 0) {
        return {nextGam: baseGam, pendingDefeatCoinsAdded: 0};
      }
      const isRevertible =
        options?.isRevertibleSource ??
        (mechanicId !== 'focus' && mechanicId !== 'reflection');
      const res = applyDamageToBossByMechanic(baseGam.bossState, mechanicId, damage, dateKey);
      let nextGam: GamificationState = {...baseGam, bossState: res.nextBossState};
      let pendingDefeatCoinsAdded = 0;
      if (res.defeats.length > 0) {
        for (const def of res.defeats) {
          if (isRevertible) {
            nextGam = applyRewardDelta(nextGam, def.xpReward, def.coinReward, undefined, 0, 0, 'pending');
            pendingDefeatCoinsAdded += def.coinReward;
          } else {
            nextGam = applyRewardDelta(nextGam, def.xpReward, def.coinReward, undefined, 0, 0, 'spendable');
            nextGam = {
              ...nextGam,
              bossState: advanceBossLockedFloor(nextGam.bossState, [mechanicId]),
            };
          }
          if (def.coinReward > 0) {
            nextGam = {
              ...nextGam,
              coinHistory: appendCoinHistory(nextGam.coinHistory, {
                amount: def.coinReward,
                status: isRevertible ? 'pending' : 'spendable',
                category: 'boss',
                title: `شکست باس: ${def.bossDef.title} (سطح ${def.defeatedLevel})`,
                dateKey,
              }),
            };
          }
          pushToast(
            `⚔️ شکست «${def.bossDef.title}»`,
            undefined,
            'reward',
            4200,
            {
              xp: def.xpReward,
              coins: def.coinReward,
              numeralSystem: curSettings.numeralSystem,
            }
          );
        }
        playCelebrationSound(curSettings.soundEnabled);
        triggerHaptic([35, 45, 70], curSettings.hapticsEnabled);
      }
      return {nextGam, pendingDefeatCoinsAdded};
    },
    [applyRewardDelta, pushToast]
  );

  /**
   * Restores HP to the boss bound to `mechanicId` and deterministically rolls back unlocked defeats across level boundaries.
   */
  const restoreParallelBossHp = useCallback(
    (
      baseGam: GamificationState,
      mechanicId: BossMechanicId,
      amount: number,
      totalPendingDefeatCoinsInDays = 0,
      dateKey = todayKeyRef.current
    ): {nextGam: GamificationState; revertedDefeatCoins: number} => {
      const curSettings = settingsRef.current;
      if (!curSettings.gamificationEnabled || amount <= 0) {
        return {nextGam: baseGam, revertedDefeatCoins: 0};
      }
      // Protect pre-V11 legacy boss defeats (whose coins were already spendable in V10)
      const overrideFloor =
        totalPendingDefeatCoinsInDays <= 0
          ? normalizeBossProgress(baseGam.bossState)[
              BOSS_CATALOG.find((b) => b.mechanicId === mechanicId)?.id ?? ''
            ]?.defeatedCount ?? 0
          : undefined;

      const res = restoreHpToBossByMechanic(baseGam.bossState, mechanicId, amount, overrideFloor);
      let nextGam: GamificationState = {...baseGam, bossState: res.nextBossState};
      let revertedDefeatCoins = 0;
      let revertedDefeatXp = 0;
      for (const rev of res.revertedDefeats) {
        revertedDefeatXp += rev.xpReward;
        revertedDefeatCoins += rev.coinReward;
      }
      if (revertedDefeatXp > 0 || revertedDefeatCoins > 0) {
        nextGam = applyRewardDelta(
          nextGam,
          -revertedDefeatXp,
          -revertedDefeatCoins,
          undefined,
          0,
          0,
          'pending'
        );
        if (revertedDefeatCoins > 0) {
          nextGam = {
            ...nextGam,
            coinHistory: appendCoinHistory(nextGam.coinHistory, {
              amount: -revertedDefeatCoins,
              status: 'reverted',
              category: 'boss',
              title: `بازگشت شکست باس: ${res.bossDef.title}`,
              dateKey,
            }),
          };
        }
        // Silent boss defeat rollback on untick (no toast notification)
      }
      return {nextGam, revertedDefeatCoins};
    },
    [applyRewardDelta]
  );

  /**
   * Stamps lastShieldCheckDateKey after yesterday wrap-up while keeping boss progress untouched.
   */
  const evaluateYesterdayBossShield = useCallback(
    (
      yesterdayKey: string,
      _curDays: Record<string, DayRecord>,
      baseGam: GamificationState
    ): GamificationState => {
      const boss = baseGam.bossState;
      if (boss?.lastShieldCheckDateKey === yesterdayKey) {
        return baseGam;
      }
      return {
        ...baseGam,
        bossState: {...boss, lastShieldCheckDateKey: yesterdayKey},
      };
    },
    []
  );

  // Morning Cron Recap & End-of-Day Boss Shield Check when a new logical day begins
  useEffect(() => {
    if (!hydrated || isLocked) return;
    const yesterdayKey = shiftDateKey(todayKey, -1);
    if (recapCheckedKeyRef.current === yesterdayKey) return;
    if (gamification.lastRecapClosedForDateKey === yesterdayKey) {
      recapCheckedKeyRef.current = yesterdayKey;
      return;
    }

    const yesterdayRec = days[yesterdayKey];
    const hasYesterdayRecord = Boolean(yesterdayRec);
    const hasUnfinishedTasks = Boolean(
      yesterdayRec?.tasks.some((t) => !t.completed && !t.carriedOverToTomorrow)
    );
    const activeYesterdayRoutines = getActiveRoutinesForDate(yesterdayKey, routines);
    const hasUnfinishedRoutines =
      hasYesterdayRecord &&
      activeYesterdayRoutines.some((r) => !yesterdayRec?.routineCompletions?.[r.id]);

    recapCheckedKeyRef.current = yesterdayKey;

    if (hasYesterdayRecord && (hasUnfinishedTasks || hasUnfinishedRoutines)) {
      setMorningRecapOpen(true);
    } else {
      // No recap needed: run silent shield check & mark yesterday evaluated
      let nextGam = evaluateYesterdayBossShield(yesterdayKey, days, gamification);
      nextGam = {...nextGam, lastRecapClosedForDateKey: yesterdayKey};
      setGamification(nextGam);
      void saveGamification(nextGam);
    }
  }, [hydrated, isLocked, todayKey, days, routines, gamification, evaluateYesterdayBossShield]);

  // First 3 days of every Jalali month: remind user once per app-open day if previous month's Wheel Review isn't saved yet
  useEffect(() => {
    if (!hydrated || isLocked || onboardingOpen || morningRecapOpen || standaloneWidget) return;
    const todayJalali = dateKeyToJalali(todayKey);
    if (todayJalali.jd > 3) {
      setMonthlyReviewPrompt(null);
      return;
    }
    const prevJy = todayJalali.jm <= 1 ? todayJalali.jy - 1 : todayJalali.jy;
    const prevJm = todayJalali.jm <= 1 ? 12 : todayJalali.jm - 1;
    const prevMonthKey = `${prevJy}-${pad2(prevJm)}`;
    if (gamification.monthlyReviews?.[prevMonthKey]) {
      setMonthlyReviewPrompt(null);
      return;
    }
    const PROMPT_STORAGE_KEY = 'roozdar_monthly_review_prompt_date';
    try {
      if (localStorage.getItem(PROMPT_STORAGE_KEY) === todayKey) {
        return;
      }
      localStorage.setItem(PROMPT_STORAGE_KEY, todayKey);
    } catch {
      // Ignore storage errors
    }
    const prevMonthName = PERSIAN_MONTHS[(prevJm - 1 + 12) % 12] ?? '';
    setMonthlyReviewPrompt({
      monthKey: prevMonthKey,
      monthLabel: `${prevMonthName} ${formatDigits(prevJy, settings.numeralSystem)}`,
      remainingDays: 4 - todayJalali.jd,
    });
  }, [
    hydrated,
    isLocked,
    onboardingOpen,
    morningRecapOpen,
    standaloneWidget,
    todayKey,
    gamification.monthlyReviews,
    settings.numeralSystem,
  ]);

  useEffect(() => {
    if (!monthlyReviewPrompt) return;
    return registerBackHandler(() => setMonthlyReviewPrompt(null));
  }, [monthlyReviewPrompt]);

  /**
   * Reconciles 100% Perfect Day reward + Titan boss damage when reaching 100% or losing 100%.
   */
  const reconcilePerfectDayState = useCallback(
    (
      record: DayRecord,
      gam: GamificationState,
      targetDateKey = todayKeyRef.current,
      allDaysContext: Record<string, DayRecord> = daysRef.current
    ): {nextRecord: DayRecord; nextGam: GamificationState; awardedNow: boolean} => {
      const curSettings = settingsRef.current;
      const prog = computeDayProgress(
        record,
        routinesRef.current,
        curSettings.includeRoutinesInProgress,
        targetDateKey,
        gam.chelles ?? [],
        gam.workouts ?? []
      );
      const qualifies = prog.percent === 100 && prog.total >= FIXED_ECONOMY.perfectDayMinTasks;

      if (qualifies && !record.perfectDayBonusAwarded) {
        const bonusXp = curSettings.gamificationEnabled ? FIXED_ECONOMY.perfectDayBonusXp : 0;
        const bonusCoins = curSettings.gamificationEnabled ? FIXED_ECONOMY.perfectDayBonusCoins : 0;
        let nextGam = applyRewardDelta(gam, bonusXp, bonusCoins, undefined, 0, 0, 'pending');
        nextGam = {
          ...nextGam,
          perfectDayBuffDateKey: shiftDateKey(targetDateKey, 1),
          coinHistory:
            bonusCoins > 0
              ? appendCoinHistory(nextGam.coinHistory, {
                  amount: bonusCoins,
                  status: 'pending',
                  category: 'perfect_day',
                  title: 'جایزه تکمیل ۱۰۰٪ روز',
                  dateKey: targetDateKey,
                })
              : nextGam.coinHistory,
        };
        const bossRes = applyParallelBossDamage(
          nextGam,
          'perfect_day',
          FIXED_ECONOMY.perfectDayBossDamage,
          targetDateKey,
          {isRevertibleSource: true}
        );
        nextGam = bossRes.nextGam;

        const nextRecord: DayRecord = {
          ...record,
          perfectDayBonusAwarded: true,
          perfectDayBossDamage: FIXED_ECONOMY.perfectDayBossDamage,
          earnedXp: (record.earnedXp ?? 0) + bonusXp,
          earnedCoins: (record.earnedCoins ?? 0) + bonusCoins + bossRes.pendingDefeatCoinsAdded,
          pendingCoins: (record.pendingCoins ?? 0) + bonusCoins + bossRes.pendingDefeatCoinsAdded,
          pendingBossDefeatCoins:
            (record.pendingBossDefeatCoins ?? 0) + bossRes.pendingDefeatCoinsAdded,
        };
        return {nextRecord, nextGam, awardedNow: true};
      }

      if (!qualifies && record.perfectDayBonusAwarded) {
        // Once settled via Night Reflection, the 100% day bonus stays locked even if post-reflection tasks are added
        if (record.perfectDaySettled) {
          return {nextRecord: record, nextGam: gam, awardedNow: false};
        }
        const restoreDmg =
          record.perfectDayBossDamage ?? FIXED_ECONOMY.perfectDayBossDamage;
        const tomorrowKey = shiftDateKey(targetDateKey, 1);
        const totalPendingDefeats = Object.entries(allDaysContext).reduce(
          (sum, [dk, d]) =>
            sum + (dk === targetDateKey ? record.pendingBossDefeatCoins ?? 0 : d.pendingBossDefeatCoins ?? 0),
          0
        );
        let nextGam = applyRewardDelta(
          gam,
          -FIXED_ECONOMY.perfectDayBonusXp,
          -FIXED_ECONOMY.perfectDayBonusCoins,
          undefined,
          0,
          0,
          'pending'
        );
        if (nextGam.perfectDayBuffDateKey === tomorrowKey) {
          nextGam = {...nextGam, perfectDayBuffDateKey: undefined};
        }
        if (curSettings.gamificationEnabled) {
          nextGam = {
            ...nextGam,
            coinHistory: appendCoinHistory(nextGam.coinHistory, {
              amount: -FIXED_ECONOMY.perfectDayBonusCoins,
              status: 'reverted',
              category: 'perfect_day',
              title: 'بازگشت جایزه ۱۰۰٪ روز',
              dateKey: targetDateKey,
            }),
          };
        }
        const bossRestore = restoreParallelBossHp(
          nextGam,
          'perfect_day',
          restoreDmg,
          totalPendingDefeats,
          targetDateKey
        );
        nextGam = bossRestore.nextGam;
        const nextRecord: DayRecord = {
          ...record,
          perfectDayBonusAwarded: false,
          perfectDayBossDamage: undefined,
          earnedXp: Math.max(0, (record.earnedXp ?? 0) - FIXED_ECONOMY.perfectDayBonusXp),
          earnedCoins: Math.max(0, (record.earnedCoins ?? 0) - FIXED_ECONOMY.perfectDayBonusCoins),
          pendingCoins: Math.max(
            0,
            (record.pendingCoins ?? 0) -
              FIXED_ECONOMY.perfectDayBonusCoins -
              bossRestore.revertedDefeatCoins
          ),
          pendingBossDefeatCoins: Math.max(
            0,
            (record.pendingBossDefeatCoins ?? 0) - bossRestore.revertedDefeatCoins
          ),
        };
        return {nextRecord, nextGam, awardedNow: false};
      }

      return {nextRecord: record, nextGam: gam, awardedNow: false};
    },
    [applyRewardDelta, applyParallelBossDamage, restoreParallelBossHp]
  );

  // --- Mutations ---
  const handleSavePlan = useCallback(
    (editedTasks: TaskItem[], targetDateKey?: string) => {
      beginSoundAction();
      const curTodayKey = todayKeyRef.current;
      const curDays = daysRef.current;
      const curGam = gamificationRef.current;
      const curSettings = settingsRef.current;
      const saveKey = targetDateKey ?? curTodayKey;
      const baseRecord = curDays[saveKey] ?? makeEmptyDayRecord(saveKey);
      const existingById = new Map(baseRecord.tasks.map((t) => [t.id, t]));
      let lockedGuardTriggered = false;

      const mergedTasks: TaskItem[] = editedTasks.map((t) => {
        const prev = existingById.get(t.id);
        if (!prev) {
          return {
            ...t,
            originDateKey: t.originDateKey ?? saveKey,
            postponeCount: t.postponeCount ?? 0,
          };
        }
        const taskLocked = isTaskCompletedLocked(baseRecord, prev.id);
        const prevSubMap = new Map(prev.subtasks.map((s) => [s.id, s]));
        const editedSubIds = new Set(t.subtasks.map((s) => s.id));

        const nextSubtasks = t.subtasks.map((s) => {
          const ps = prevSubMap.get(s.id);
          if (!ps) return s;
          const subLocked = taskLocked || isSubtaskCompletedLocked(baseRecord, prev.id, ps.id);
          return {
            ...s,
            title: subLocked ? ps.title : s.title,
            completed: ps.completed,
            awardedXp: ps.awardedXp,
            awardedCoins: ps.awardedCoins,
          };
        });
        for (const ps of prev.subtasks) {
          if (
            !editedSubIds.has(ps.id) &&
            (taskLocked || isSubtaskCompletedLocked(baseRecord, prev.id, ps.id))
          ) {
            lockedGuardTriggered = true;
            nextSubtasks.push(ps);
          }
        }

        return {
          ...t,
          title: taskLocked ? prev.title : t.title,
          difficulty: taskLocked ? prev.difficulty : t.difficulty,
          resistance: taskLocked ? prev.resistance : t.resistance,
          skillId: taskLocked ? prev.skillId : t.skillId,
          completed: prev.completed,
          completedAt: prev.completedAt,
          awardedXp: prev.awardedXp,
          awardedCoins: prev.awardedCoins,
          awardedSkillId: prev.awardedSkillId,
          bossDamageDealt: prev.bossDamageDealt,
          missedReasons: prev.missedReasons,
          carriedOverToTomorrow: prev.carriedOverToTomorrow,
          carriedOverFrom: prev.carriedOverFrom,
          originDateKey: prev.originDateKey ?? saveKey,
          postponeCount: prev.postponeCount ?? 0,
          subtasks: nextSubtasks,
        };
      });

      const editedTaskIds = new Set(mergedTasks.map((t) => t.id));
      let rollbackXp = 0;
      let rollbackCoins = 0;
      let rollbackBossHp = 0;
      let rollbackHighRes = 0;
      const rollbackSkillDelta = new Map<string, {xp: number; count: number}>();

      const addSkillRollback = (skillId: string | undefined, xp: number, countDelta: number) => {
        if (!skillId || (xp === 0 && countDelta === 0)) return;
        const prevEntry = rollbackSkillDelta.get(skillId) ?? {xp: 0, count: 0};
        rollbackSkillDelta.set(skillId, {
          xp: prevEntry.xp + xp,
          count: prevEntry.count + countDelta,
        });
      };

      const charClass = curGam.characterClass ?? 'warrior';
      for (const prev of baseRecord.tasks) {
        const prevHasLockedSub = prev.subtasks.some((s) =>
          isSubtaskCompletedLocked(baseRecord, prev.id, s.id)
        );
        if (!editedTaskIds.has(prev.id)) {
          if (isTaskCompletedLocked(baseRecord, prev.id) || prevHasLockedSub) {
            lockedGuardTriggered = true;
            mergedTasks.push(prev);
            continue;
          }
          const subXp = prev.subtasks.reduce((sum, s) => sum + (s.awardedXp ?? 0), 0);
          const subCoins = prev.subtasks.reduce((sum, s) => sum + (s.awardedCoins ?? 0), 0);
          const totalXp = (prev.awardedXp ?? 0) + subXp;
          const totalCoins = (prev.awardedCoins ?? 0) + subCoins;
          rollbackXp += totalXp;
          rollbackCoins += totalCoins;
          if (prev.completed) {
            addSkillRollback(prev.awardedSkillId ?? prev.skillId, totalXp, -1);
            if (prev.resistance === 'high' && totalXp > 0) rollbackHighRes += 1;
            rollbackBossHp +=
              prev.bossDamageDealt ??
              calculateBossDamage(prev.difficulty ?? 'medium', false, charClass, 'task');
          } else if (subXp > 0) {
            addSkillRollback(prev.awardedSkillId ?? prev.skillId, subXp, 0);
          }
        } else {
          const matchedNext = mergedTasks.find((nt) => nt.id === prev.id);
          if (matchedNext && !prev.completed) {
            const nextSubIds = new Set(matchedNext.subtasks.map((s) => s.id));
            for (const ps of prev.subtasks) {
              if (!nextSubIds.has(ps.id) && (ps.awardedXp || ps.awardedCoins)) {
                rollbackXp += ps.awardedXp ?? 0;
                rollbackCoins += ps.awardedCoins ?? 0;
                addSkillRollback(prev.awardedSkillId ?? prev.skillId, ps.awardedXp ?? 0, 0);
              }
            }
          }
        }
      }

      let nextGam = curGam;
      let revertedDefeatCoins = 0;
      if (rollbackXp > 0 || rollbackCoins > 0 || rollbackBossHp > 0 || rollbackHighRes > 0) {
        nextGam = applyRewardDelta(
          nextGam,
          -rollbackXp,
          -rollbackCoins,
          undefined,
          0,
          -rollbackHighRes,
          'pending'
        );
        if (rollbackCoins > 0) {
          nextGam = {
            ...nextGam,
            coinHistory: appendCoinHistory(nextGam.coinHistory, {
              amount: -rollbackCoins,
              status: 'reverted',
              category: 'task',
              title: 'بازگشت سکه از حذف کار انجام‌شده',
              dateKey: saveKey,
            }),
          };
        }
        if (rollbackSkillDelta.size > 0 && curSettings.gamificationEnabled) {
          nextGam = {
            ...nextGam,
            skills: nextGam.skills.map((sk) => {
              const d = rollbackSkillDelta.get(sk.id);
              if (!d) return sk;
              return {
                ...sk,
                xp: Math.max(0, sk.xp - d.xp),
                completedCount: Math.max(0, sk.completedCount + d.count),
              };
            }),
          };
        }
        if (rollbackBossHp > 0) {
          const totalPendingDefeats = Object.values(curDays).reduce(
            (s, d) => s + (d.pendingBossDefeatCoins ?? 0),
            0
          );
          const restored = restoreParallelBossHp(
            nextGam,
            'tasks',
            rollbackBossHp,
            totalPendingDefeats,
            saveKey
          );
          nextGam = restored.nextGam;
          revertedDefeatCoins = restored.revertedDefeatCoins;
        }
      }

      let nextRecord: DayRecord = {
        ...baseRecord,
        tasks: mergedTasks,
        earnedXp: Math.max(0, (baseRecord.earnedXp ?? 0) - rollbackXp),
        earnedCoins: Math.max(0, (baseRecord.earnedCoins ?? 0) - rollbackCoins),
        pendingCoins: Math.max(0, (baseRecord.pendingCoins ?? 0) - rollbackCoins - revertedDefeatCoins),
        pendingBossDefeatCoins: Math.max(
          0,
          (baseRecord.pendingBossDefeatCoins ?? 0) - revertedDefeatCoins
        ),
        updatedAt: Date.now(),
      };

      if (saveKey === curTodayKey) {
        const perf = reconcilePerfectDayState(nextRecord, nextGam, curTodayKey, curDays);
        nextRecord = perf.nextRecord;
        nextGam = perf.nextGam;
      }

      const nextDays = {...curDays, [saveKey]: nextRecord};
      nextGam = {
        ...nextGam,
        pendingCoins: computeTotalPendingCoinsFromDays(nextDays),
      };

      daysRef.current = nextDays;
      gamificationRef.current = nextGam;
      setDays(nextDays);
      setGamification(nextGam);
      saveDaysImmediate(nextDays);
      saveGamificationImmediate(nextGam);
      if (rollbackXp > 0 || rollbackCoins > 0) {
        scheduleAchievementEval('pending', saveKey, true);
      }
      clearFiredRemindersForDay(saveKey, 'task:');
      const wasEditing = isEditingFromTodayRef.current;
      setIsEditingFromToday(false);
      if (saveKey === curTodayKey) {
        setActiveTab('today');
      }
      triggerHaptic(18, curSettings.hapticsEnabled);
      if (lockedGuardTriggered) {
        pushToast(
          'موارد قفل‌شده حفظ شدند',
          'کارهای قفل‌شده قابل حذف نیستند.',
          'warning',
          3800
        );
      } else {
        pushToast(
          saveKey !== curTodayKey
            ? 'برنامه فردا ذخیره شد'
            : wasEditing
            ? 'تغییرات ذخیره شد'
            : 'برنامه امروز آماده است',
          saveKey !== curTodayKey
            ? `${formatShortPersianDate(saveKey, curSettings.numeralSystem)}`
            : 'کارها را یکی‌یکی تیک بزنید.',
          'success'
        );
      }

      const hasAnyReminder = mergedTasks.some(
        (t) => t.schedule.mode !== 'none' && t.schedule.notifyEnabled
      );
      if (
        hasAnyReminder &&
        (isNativePlatform() ||
          (typeof Notification !== 'undefined' && Notification.permission === 'default'))
      ) {
        void requestNotificationPermission();
      }
    },
    [
      applyRewardDelta,
      restoreParallelBossHp,
      reconcilePerfectDayState,
      scheduleAchievementEval,
      pushToast,
    ]
  );

  const handleToggleTask = useCallback(
    (taskId: string) => {
      const curTodayKey = todayKeyRef.current;
      const curDays = daysRef.current;
      const curGam = gamificationRef.current;
      const curSettings = settingsRef.current;
      const rec = curDays[curTodayKey] ?? makeEmptyDayRecord(curTodayKey);
      const target = rec.tasks.find((t) => t.id === taskId);
      if (!target) return;

      const toggledTo = !target.completed;
      if (!toggledTo && isTaskCompletedLocked(rec, taskId)) {
        pushToast('قفل شبانه فعال است', 'پس از گزارش شبانه قفل شده است.', 'warning', 3200);
        return;
      }
      beginSoundAction();

      const num = curSettings.numeralSystem;
      const perfectDayBuffActive = curGam.perfectDayBuffDateKey === curTodayKey;
      const charClass = curGam.characterClass ?? 'warrior';

      let deltaXp = 0;
      let deltaCoins = 0;
      let targetSkillId: string | undefined = target.skillId;
      let highResDelta = 0;
      let isCrit = false;
      let bossDmgToDeal = 0;
      let bossHpToRestore = 0;

      const subAwardedXp = target.subtasks.reduce((sum, s) => sum + (s.awardedXp ?? 0), 0);
      const subAwardedCoins = target.subtasks.reduce((sum, s) => sum + (s.awardedCoins ?? 0), 0);

      if (toggledTo) {
        if (curSettings.gamificationEnabled) {
          const calc = calculateEnhancedTaskReward(target, curTodayKey, {
            characterClass: charClass,
            isPerfectDayBuff: perfectDayBuffActive,
            allowCrit: true,
          });
          deltaXp = Math.max(0, calc.xp - subAwardedXp);
          deltaCoins = Math.max(0, calc.coins - subAwardedCoins);
          isCrit = calc.isCrit;
          if (target.resistance === 'high') highResDelta = 1;
          bossDmgToDeal = calculateBossDamage(target.difficulty ?? 'medium', isCrit, charClass, 'task');
        }
        targetSkillId = target.skillId;
      } else {
        deltaXp = -((target.awardedXp ?? 0) + subAwardedXp);
        deltaCoins = -((target.awardedCoins ?? 0) + subAwardedCoins);
        targetSkillId = target.awardedSkillId ?? target.skillId;
        if (target.resistance === 'high' && ((target.awardedXp ?? 0) > 0 || subAwardedXp > 0)) {
          highResDelta = -1;
        }
        bossHpToRestore =
          target.bossDamageDealt ??
          calculateBossDamage(target.difficulty ?? 'medium', false, charClass, 'task');
      }

      const nextTasks = rec.tasks.map((t) => {
        if (t.id !== taskId) return t;
        return {
          ...t,
          completed: toggledTo,
          completedAt: toggledTo ? Date.now() : undefined,
          awardedXp: toggledTo && deltaXp > 0 ? deltaXp : undefined,
          awardedCoins: toggledTo && deltaCoins > 0 ? deltaCoins : undefined,
          awardedSkillId: toggledTo ? targetSkillId : undefined,
          bossDamageDealt: toggledTo && bossDmgToDeal > 0 ? bossDmgToDeal : undefined,
          subtasks: t.subtasks.map((s) =>
            toggledTo
              ? {...s, completed: true}
              : {...s, completed: false, awardedXp: undefined, awardedCoins: undefined}
          ),
        };
      });

      let nextGam = applyRewardDelta(
        curGam,
        deltaXp,
        deltaCoins,
        targetSkillId,
        toggledTo ? 1 : -1,
        highResDelta,
        'pending'
      );
      if (deltaCoins !== 0 && curSettings.gamificationEnabled) {
        nextGam = {
          ...nextGam,
          coinHistory: appendCoinHistory(nextGam.coinHistory, {
            amount: deltaCoins,
            status: deltaCoins > 0 ? 'pending' : 'reverted',
            category: 'task',
            title: deltaCoins > 0 ? target.title : `بازگشت تیک: ${target.title}`,
            dateKey: curTodayKey,
          }),
        };
      }
      let bossPendingAdded = 0;
      let bossPendingReverted = 0;
      if (bossDmgToDeal > 0) {
        const bRes = applyParallelBossDamage(nextGam, 'tasks', bossDmgToDeal, curTodayKey, {
          isRevertibleSource: true,
        });
        nextGam = bRes.nextGam;
        bossPendingAdded = bRes.pendingDefeatCoinsAdded;
      } else if (bossHpToRestore > 0) {
        const totalPendingDefeats = Object.values(curDays).reduce(
          (s, d) => s + (d.pendingBossDefeatCoins ?? 0),
          0
        );
        const bRes = restoreParallelBossHp(nextGam, 'tasks', bossHpToRestore, totalPendingDefeats, curTodayKey);
        nextGam = bRes.nextGam;
        bossPendingReverted = bRes.revertedDefeatCoins;
      }

      const baseRecord: DayRecord = {
        ...rec,
        tasks: nextTasks,
        earnedXp: Math.max(0, (rec.earnedXp ?? 0) + deltaXp),
        earnedCoins: Math.max(0, (rec.earnedCoins ?? 0) + deltaCoins + bossPendingAdded),
        pendingCoins: Math.max(
          0,
          (rec.pendingCoins ?? 0) + deltaCoins + bossPendingAdded - bossPendingReverted
        ),
        pendingBossDefeatCoins: Math.max(
          0,
          (rec.pendingBossDefeatCoins ?? 0) + bossPendingAdded - bossPendingReverted
        ),
        updatedAt: Date.now(),
      };

      const perfectReconciled = reconcilePerfectDayState(baseRecord, nextGam, curTodayKey, curDays);
      const nextRecord = perfectReconciled.nextRecord;
      nextGam = perfectReconciled.nextGam;
      const perfectBonusAwardedNow = perfectReconciled.awardedNow;

      const nextDays = {...curDays, [curTodayKey]: nextRecord};
      nextGam = {...nextGam, pendingCoins: computeTotalPendingCoinsFromDays(nextDays)};
      persistDays(nextDays);
      persistGamification(nextGam);
      scheduleAchievementEval('pending', curTodayKey, !toggledTo);

      playCheckSound(toggledTo, curSettings.soundEnabled);
      triggerHaptic(isCrit ? [22, 30, 28] : toggledTo ? 15 : 8, curSettings.hapticsEnabled);

      if (perfectBonusAwardedNow && curSettings.gamificationEnabled) {
        playCelebrationSound(curSettings.soundEnabled);
        triggerHaptic([30, 40, 60], curSettings.hapticsEnabled);
        pushToast(
          '🏆 جایزه ۱۰۰٪ روز!',
          'پاداش اتمام روز + ضربه به تایتان',
          'reward',
          4800,
          {
            xp: FIXED_ECONOMY.perfectDayBonusXp,
            coins: FIXED_ECONOMY.perfectDayBonusCoins,
            numeralSystem: num,
            placement: 'message',
          }
        );
      } else if (curSettings.gamificationEnabled && (deltaXp !== 0 || deltaCoins !== 0)) {
        if (toggledTo) {
          pushToast(
            isCrit ? '⚡ ضربه بحرانی!' : 'کار انجام شد',
            undefined,
            'reward',
            isCrit ? 3200 : 2400,
            {
              xp: deltaXp,
              coins: deltaCoins,
              numeralSystem: num,
            }
          );
        }
      }
    },
    [
      persistDays,
      persistGamification,
      applyRewardDelta,
      applyParallelBossDamage,
      restoreParallelBossHp,
      reconcilePerfectDayState,
      scheduleAchievementEval,
      pushToast,
    ]
  );

  const handleToggleSubtask = useCallback(
    (taskId: string, subtaskId: string) => {
      beginSoundAction();
      const curTodayKey = todayKeyRef.current;
      const curDays = daysRef.current;
      const curGam = gamificationRef.current;
      const curSettings = settingsRef.current;
      const rec = curDays[curTodayKey] ?? makeEmptyDayRecord(curTodayKey);
      const parentTask = rec.tasks.find((t) => t.id === taskId);
      if (!parentTask) return;
      const targetSub = parentTask.subtasks.find((s) => s.id === subtaskId);
      if (!targetSub) return;

      const toggledTo = !targetSub.completed;
      if (
        !toggledTo &&
        (isSubtaskCompletedLocked(rec, taskId, subtaskId) ||
          (parentTask.completed && isTaskCompletedLocked(rec, taskId)))
      ) {
        pushToast('قفل شبانه فعال است', 'این مرحله قفل شده است.', 'warning', 3200);
        return;
      }

      const num = curSettings.numeralSystem;
      const charClass = curGam.characterClass ?? 'warrior';
      const perfectDayBuffActive = curGam.perfectDayBuffDateKey === curTodayKey;

      let deltaXp = 0;
      let deltaCoins = 0;
      let skillCountDelta = 0;
      let highResDelta = 0;
      let bossDmgToDeal = 0;
      let bossHpToRestore = 0;
      let parentAutoCompleted = false;
      let isCrit = false;

      const updatedSubtasksDraft = parentTask.subtasks.map((s) =>
        s.id === subtaskId ? {...s, completed: toggledTo} : s
      );
      const allSubsNowDone =
        updatedSubtasksDraft.length > 0 && updatedSubtasksDraft.every((s) => s.completed);

      let nextParentCompleted = parentTask.completed;
      let nextParentCompletedAt = parentTask.completedAt;
      let nextParentAwardedXp = parentTask.awardedXp;
      let nextParentAwardedCoins = parentTask.awardedCoins;
      let nextParentAwardedSkillId = parentTask.awardedSkillId;
      let nextParentBossDamage = parentTask.bossDamageDealt;

      let subAwardDeltaXp = 0;
      let subAwardDeltaCoins = 0;

      if (toggledTo) {
        if (!parentTask.completed) {
          if (curSettings.gamificationEnabled) {
            const subCount = Math.max(1, parentTask.subtasks.length);
            const base = calculateTaskReward(
              parentTask.difficulty ?? 'medium',
              parentTask.resistance ?? 'none'
            );
            const alreadySubXp = parentTask.subtasks.reduce((s, x) => s + (x.awardedXp ?? 0), 0);
            const alreadySubCoins = parentTask.subtasks.reduce(
              (s, x) => s + (x.awardedCoins ?? 0),
              0
            );
            subAwardDeltaXp = Math.min(
              Math.max(0, base.xp - alreadySubXp),
              Math.max(1, Math.round(base.xp / subCount))
            );
            subAwardDeltaCoins = Math.min(
              Math.max(0, base.coins - alreadySubCoins),
              Math.max(1, Math.round(base.coins / subCount))
            );
            deltaXp += subAwardDeltaXp;
            deltaCoins += subAwardDeltaCoins;

            if (allSubsNowDone) {
              parentAutoCompleted = true;
              const calc = calculateEnhancedTaskReward(parentTask, curTodayKey, {
                characterClass: charClass,
                isPerfectDayBuff: perfectDayBuffActive,
                allowCrit: true,
              });
              isCrit = calc.isCrit;
              const totalSubXpAfter = alreadySubXp + subAwardDeltaXp;
              const totalSubCoinsAfter = alreadySubCoins + subAwardDeltaCoins;
              const remXp = Math.max(0, calc.xp - totalSubXpAfter);
              const remCoins = Math.max(0, calc.coins - totalSubCoinsAfter);

              deltaXp += remXp;
              deltaCoins += remCoins;
              skillCountDelta = 1;
              if (parentTask.resistance === 'high') highResDelta = 1;
              bossDmgToDeal = calculateBossDamage(
                parentTask.difficulty ?? 'medium',
                isCrit,
                charClass,
                'task'
              );

              nextParentCompleted = true;
              nextParentCompletedAt = Date.now();
              nextParentAwardedXp = remXp;
              nextParentAwardedCoins = remCoins;
              nextParentAwardedSkillId = parentTask.skillId;
              nextParentBossDamage = bossDmgToDeal;
            }
          } else if (allSubsNowDone) {
            parentAutoCompleted = true;
            nextParentCompleted = true;
            nextParentCompletedAt = Date.now();
          }
        }
      } else {
        subAwardDeltaXp = -(targetSub.awardedXp ?? 0);
        subAwardDeltaCoins = -(targetSub.awardedCoins ?? 0);
        deltaXp += subAwardDeltaXp;
        deltaCoins += subAwardDeltaCoins;

        if (parentTask.completed) {
          deltaXp -= parentTask.awardedXp ?? 0;
          deltaCoins -= parentTask.awardedCoins ?? 0;
          skillCountDelta = -1;
          if (
            parentTask.resistance === 'high' &&
            ((parentTask.awardedXp ?? 0) > 0 || (targetSub.awardedXp ?? 0) > 0)
          ) {
            highResDelta = -1;
          }
          bossHpToRestore =
            parentTask.bossDamageDealt ??
            calculateBossDamage(parentTask.difficulty ?? 'medium', false, charClass, 'task');

          nextParentCompleted = false;
          nextParentCompletedAt = undefined;
          nextParentAwardedXp = undefined;
          nextParentAwardedCoins = undefined;
          nextParentAwardedSkillId = undefined;
          nextParentBossDamage = undefined;
        }
      }

      const nextTasks = rec.tasks.map((t) => {
        if (t.id !== taskId) return t;
        return {
          ...t,
          completed: nextParentCompleted,
          completedAt: nextParentCompletedAt,
          awardedXp: nextParentAwardedXp,
          awardedCoins: nextParentAwardedCoins,
          awardedSkillId: nextParentAwardedSkillId,
          bossDamageDealt: nextParentBossDamage,
          subtasks: t.subtasks.map((s) => {
            if (s.id !== subtaskId) return s;
            return {
              ...s,
              completed: toggledTo,
              awardedXp: toggledTo
                ? !parentTask.completed && subAwardDeltaXp > 0
                  ? subAwardDeltaXp
                  : s.awardedXp
                : undefined,
              awardedCoins: toggledTo
                ? !parentTask.completed && subAwardDeltaCoins > 0
                  ? subAwardDeltaCoins
                  : s.awardedCoins
                : undefined,
            };
          }),
        };
      });

      let nextGam = applyRewardDelta(
        curGam,
        deltaXp,
        deltaCoins,
        parentTask.awardedSkillId ?? parentTask.skillId,
        skillCountDelta,
        highResDelta,
        'pending'
      );
      if (deltaCoins !== 0 && curSettings.gamificationEnabled) {
        nextGam = {
          ...nextGam,
          coinHistory: appendCoinHistory(nextGam.coinHistory, {
            amount: deltaCoins,
            status: deltaCoins > 0 ? 'pending' : 'reverted',
            category: 'subtask',
            title:
              deltaCoins > 0
                ? `${parentTask.title} · ${targetSub.title}`
                : `بازگشت مرحله: ${parentTask.title}`,
            dateKey: curTodayKey,
          }),
        };
      }
      let bossPendingAdded = 0;
      let bossPendingReverted = 0;
      if (bossDmgToDeal > 0) {
        const bRes = applyParallelBossDamage(nextGam, 'tasks', bossDmgToDeal, curTodayKey, {
          isRevertibleSource: true,
        });
        nextGam = bRes.nextGam;
        bossPendingAdded = bRes.pendingDefeatCoinsAdded;
      } else if (bossHpToRestore > 0) {
        const totalPendingDefeats = Object.values(curDays).reduce(
          (s, d) => s + (d.pendingBossDefeatCoins ?? 0),
          0
        );
        const bRes = restoreParallelBossHp(nextGam, 'tasks', bossHpToRestore, totalPendingDefeats, curTodayKey);
        nextGam = bRes.nextGam;
        bossPendingReverted = bRes.revertedDefeatCoins;
      }

      const baseRecord: DayRecord = {
        ...rec,
        tasks: nextTasks,
        earnedXp: Math.max(0, (rec.earnedXp ?? 0) + deltaXp),
        earnedCoins: Math.max(0, (rec.earnedCoins ?? 0) + deltaCoins + bossPendingAdded),
        pendingCoins: Math.max(
          0,
          (rec.pendingCoins ?? 0) + deltaCoins + bossPendingAdded - bossPendingReverted
        ),
        pendingBossDefeatCoins: Math.max(
          0,
          (rec.pendingBossDefeatCoins ?? 0) + bossPendingAdded - bossPendingReverted
        ),
        updatedAt: Date.now(),
      };

      const perfectReconciled = reconcilePerfectDayState(baseRecord, nextGam, curTodayKey, curDays);
      const nextRecord = perfectReconciled.nextRecord;
      nextGam = perfectReconciled.nextGam;
      const perfectBonusAwardedNow = perfectReconciled.awardedNow;

      const nextDays = {...curDays, [curTodayKey]: nextRecord};
      nextGam = {...nextGam, pendingCoins: computeTotalPendingCoinsFromDays(nextDays)};
      persistDays(nextDays);
      persistGamification(nextGam);
      if (parentAutoCompleted) {
        scheduleAchievementEval('pending', curTodayKey, false);
      } else if (!toggledTo) {
        scheduleAchievementEval('pending', curTodayKey, true);
      }

      playCheckSound(toggledTo, curSettings.soundEnabled);
      triggerHaptic(isCrit ? [22, 30, 28] : 10, curSettings.hapticsEnabled);

      if (perfectBonusAwardedNow && curSettings.gamificationEnabled) {
        playCelebrationSound(curSettings.soundEnabled);
        triggerHaptic([30, 40, 60], curSettings.hapticsEnabled);
        pushToast(
          '🏆 جایزه ۱۰۰٪ روز!',
          'پاداش اتمام روز + ضربه به تایتان',
          'reward',
          4800,
          {
            xp: FIXED_ECONOMY.perfectDayBonusXp,
            coins: FIXED_ECONOMY.perfectDayBonusCoins,
            numeralSystem: num,
            placement: 'message',
          }
        );
      } else if (parentAutoCompleted && curSettings.gamificationEnabled) {
        pushToast(
          isCrit ? '⚡ ضربه بحرانی!' : 'کار کامل شد',
          undefined,
          'reward',
          2400,
          {
            xp: deltaXp,
            coins: deltaCoins,
            numeralSystem: num,
          }
        );
      }
    },
    [
      persistDays,
      persistGamification,
      applyRewardDelta,
      applyParallelBossDamage,
      restoreParallelBossHp,
      reconcilePerfectDayState,
      scheduleAchievementEval,
      pushToast,
    ]
  );

  const handleToggleRoutine = useCallback(
    (routineId: string) => {
      const curTodayKey = todayKeyRef.current;
      const curDays = daysRef.current;
      const curGam = gamificationRef.current;
      const curSettings = settingsRef.current;
      const curRoutines = routinesRef.current;
      const rec = curDays[curTodayKey] ?? makeEmptyDayRecord(curTodayKey);
      const routine = curRoutines.find((r) => r.id === routineId);
      const prevVal = Boolean(rec.routineCompletions?.[routineId]);
      const nextVal = !prevVal;
      if (!nextVal && isRoutineCompletedLocked(rec, routineId)) {
        pushToast('قفل شبانه فعال است', 'این روتین قفل شده است.', 'warning', 3200);
        return;
      }
      beginSoundAction();

      const num = curSettings.numeralSystem;
      const charClass = curGam.characterClass ?? 'warrior';
      const perfectDayBuffActive = curGam.perfectDayBuffDateKey === curTodayKey;
      const freezeDates = normalizeStreakFreezeState(curGam.streakFreeze, curTodayKey).usedDates;

      const prevAward = rec.routineAwards?.[routineId];
      let deltaXp = 0;
      let deltaCoins = 0;
      let skillId: string | undefined = routine?.skillId;
      let highResDelta = 0;
      let bossDmgToDeal = 0;
      let bossHpToRestore = 0;

      const nextRoutineAwards = {...(rec.routineAwards ?? {})};

      if (nextVal) {
        if (curSettings.gamificationEnabled) {
          if (routine) {
            const streak = computeRoutineStreak(
              routine,
              curDays,
              curTodayKey,
              curSettings.weeklyOffDays,
              freezeDates
            );
            const calc = calculateRoutineRewardWithDecay(routine, streak, {
              characterClass: charClass,
              isPerfectDayBuff: perfectDayBuffActive,
            });
            deltaXp = calc.xp;
            deltaCoins = calc.coins;
          } else {
            deltaXp = 20;
            deltaCoins = 10;
          }
          bossDmgToDeal = calculateBossDamage(
            routine?.difficulty ?? 'easy',
            false,
            charClass,
            'routine'
          );
          nextRoutineAwards[routineId] = {
            xp: deltaXp,
            coins: deltaCoins,
            skillId,
            bossDamage: bossDmgToDeal,
          };
          if (routine?.resistance === 'high') highResDelta = 1;
        }
      } else {
        deltaXp = -(prevAward?.xp ?? 0);
        deltaCoins = -(prevAward?.coins ?? 0);
        skillId = prevAward?.skillId ?? routine?.skillId;
        bossHpToRestore =
          prevAward?.bossDamage ??
          calculateBossDamage(routine?.difficulty ?? 'easy', false, charClass, 'routine');
        delete nextRoutineAwards[routineId];
        if (routine?.resistance === 'high' && (prevAward?.xp ?? 0) > 0) highResDelta = -1;
      }

      let nextGam = applyRewardDelta(
        curGam,
        deltaXp,
        deltaCoins,
        skillId,
        nextVal ? 1 : -1,
        highResDelta,
        'pending'
      );
      if (deltaCoins !== 0 && curSettings.gamificationEnabled) {
        nextGam = {
          ...nextGam,
          coinHistory: appendCoinHistory(nextGam.coinHistory, {
            amount: deltaCoins,
            status: deltaCoins > 0 ? 'pending' : 'reverted',
            category: 'routine',
            title:
              deltaCoins > 0
                ? `روتین: ${routine?.title ?? ''}`
                : `بازگشت روتین: ${routine?.title ?? ''}`,
            dateKey: curTodayKey,
          }),
        };
      }
      let bossPendingAdded = 0;
      let bossPendingReverted = 0;
      if (bossDmgToDeal > 0) {
        const bRes = applyParallelBossDamage(nextGam, 'routines', bossDmgToDeal, curTodayKey, {
          isRevertibleSource: true,
        });
        nextGam = bRes.nextGam;
        bossPendingAdded = bRes.pendingDefeatCoinsAdded;
      } else if (bossHpToRestore > 0) {
        const totalPendingDefeats = Object.values(curDays).reduce(
          (s, d) => s + (d.pendingBossDefeatCoins ?? 0),
          0
        );
        const bRes = restoreParallelBossHp(nextGam, 'routines', bossHpToRestore, totalPendingDefeats, curTodayKey);
        nextGam = bRes.nextGam;
        bossPendingReverted = bRes.revertedDefeatCoins;
      }

      const baseRecord: DayRecord = {
        ...rec,
        routineCompletions: {
          ...rec.routineCompletions,
          [routineId]: nextVal,
        },
        routineAwards: nextRoutineAwards,
        earnedXp: Math.max(0, (rec.earnedXp ?? 0) + deltaXp),
        earnedCoins: Math.max(0, (rec.earnedCoins ?? 0) + deltaCoins + bossPendingAdded),
        pendingCoins: Math.max(
          0,
          (rec.pendingCoins ?? 0) + deltaCoins + bossPendingAdded - bossPendingReverted
        ),
        pendingBossDefeatCoins: Math.max(
          0,
          (rec.pendingBossDefeatCoins ?? 0) + bossPendingAdded - bossPendingReverted
        ),
        updatedAt: Date.now(),
      };

      const perfectReconciled = reconcilePerfectDayState(baseRecord, nextGam, curTodayKey, curDays);
      const nextRecord = perfectReconciled.nextRecord;
      nextGam = perfectReconciled.nextGam;
      const perfectBonusAwardedNow = perfectReconciled.awardedNow;

      const nextDays = {...curDays, [curTodayKey]: nextRecord};
      nextGam = {...nextGam, pendingCoins: computeTotalPendingCoinsFromDays(nextDays)};
      persistDays(nextDays);
      persistGamification(nextGam);
      scheduleAchievementEval('pending', curTodayKey, !nextVal);

      playCheckSound(nextVal, curSettings.soundEnabled);
      triggerHaptic(nextVal ? 15 : 8, curSettings.hapticsEnabled);

      if (perfectBonusAwardedNow && curSettings.gamificationEnabled) {
        playCelebrationSound(curSettings.soundEnabled);
        triggerHaptic([30, 40, 60], curSettings.hapticsEnabled);
        pushToast(
          '🏆 جایزه ۱۰۰٪ روز!',
          'پاداش اتمام روز + ضربه به تایتان',
          'reward',
          4800,
          {
            xp: FIXED_ECONOMY.perfectDayBonusXp,
            coins: FIXED_ECONOMY.perfectDayBonusCoins,
            numeralSystem: num,
            placement: 'message',
          }
        );
      } else if (curSettings.gamificationEnabled && (deltaXp !== 0 || deltaCoins !== 0) && nextVal) {
        pushToast(
          'روتین انجام شد',
          undefined,
          'reward',
          2400,
          {
            xp: deltaXp,
            coins: deltaCoins,
            numeralSystem: num,
          }
        );
      }
    },
    [
      persistDays,
      persistGamification,
      applyRewardDelta,
      applyParallelBossDamage,
      restoreParallelBossHp,
      reconcilePerfectDayState,
      scheduleAchievementEval,
      pushToast,
    ]
  );

  const handleToggleWorkout = useCallback(
    (workoutId: string) => {
      const curTodayKey = todayKeyRef.current;
      const curDays = daysRef.current;
      const curGam = gamificationRef.current;
      const curSettings = settingsRef.current;
      const rec = curDays[curTodayKey] ?? makeEmptyDayRecord(curTodayKey);
      const workout = (curGam.workouts ?? []).find((w) => w.id === workoutId);
      const prevVal = Boolean(rec.workoutCompletions?.[workoutId]);
      const nextVal = !prevVal;
      if (!nextVal && isWorkoutCompletedLocked(rec, workoutId)) {
        pushToast('قفل شبانه فعال است', 'این تمرین قفل شده است.', 'warning', 3200);
        return;
      }
      beginSoundAction();

      const num = curSettings.numeralSystem;
      const charClass = curGam.characterClass ?? 'warrior';

      const prevAward = rec.workoutAwards?.[workoutId];
      let deltaXp = 0;
      let deltaCoins = 0;
      const skillId = workout?.skillId ?? prevAward?.skillId;
      let bossDmgToDeal = 0;
      let bossHpToRestore = 0;

      const nextWorkoutAwards = {...(rec.workoutAwards ?? {})};

      if (nextVal) {
        if (curSettings.gamificationEnabled) {
          const diff = workout?.difficulty ?? 'medium';
          const calc = calculateTaskReward(diff, 'none', curSettings.rewardConfig);
          deltaXp = calc.xp;
          deltaCoins = calc.coins;
          bossDmgToDeal = calculateBossDamage(diff, false, charClass, 'routine');
          nextWorkoutAwards[workoutId] = {
            xp: deltaXp,
            coins: deltaCoins,
            skillId,
            bossDamage: bossDmgToDeal,
          };
        }
      } else {
        deltaXp = -(prevAward?.xp ?? 0);
        deltaCoins = -(prevAward?.coins ?? 0);
        bossHpToRestore =
          prevAward?.bossDamage ??
          calculateBossDamage(workout?.difficulty ?? 'medium', false, charClass, 'routine');
        delete nextWorkoutAwards[workoutId];
      }

      const nextCompletions = {...(rec.workoutCompletions ?? {})};
      if (nextVal) nextCompletions[workoutId] = true;
      else delete nextCompletions[workoutId];

      let nextGam = applyRewardDelta(
        curGam,
        deltaXp,
        deltaCoins,
        skillId,
        nextVal ? 1 : -1,
        0,
        'pending'
      );
      if (deltaCoins !== 0 && curSettings.gamificationEnabled) {
        nextGam = {
          ...nextGam,
          coinHistory: appendCoinHistory(nextGam.coinHistory, {
            amount: deltaCoins,
            status: deltaCoins > 0 ? 'pending' : 'reverted',
            category: 'workout',
            title:
              deltaCoins > 0
                ? `ورزش: ${workout?.title ?? ''}`
                : `بازگشت ورزش: ${workout?.title ?? ''}`,
            dateKey: curTodayKey,
          }),
        };
      }
      let bossPendingAdded = 0;
      let bossPendingReverted = 0;
      if (bossDmgToDeal > 0) {
        const bRes = applyParallelBossDamage(nextGam, 'routines', bossDmgToDeal, curTodayKey, {
          isRevertibleSource: true,
        });
        nextGam = bRes.nextGam;
        bossPendingAdded = bRes.pendingDefeatCoinsAdded;
      } else if (bossHpToRestore > 0) {
        const totalPendingDefeats = Object.values(curDays).reduce(
          (s, d) => s + (d.pendingBossDefeatCoins ?? 0),
          0
        );
        const bRes = restoreParallelBossHp(nextGam, 'routines', bossHpToRestore, totalPendingDefeats, curTodayKey);
        nextGam = bRes.nextGam;
        bossPendingReverted = bRes.revertedDefeatCoins;
      }

      const baseRecord: DayRecord = {
        ...rec,
        workoutCompletions: nextCompletions,
        workoutAwards: nextWorkoutAwards,
        earnedXp: Math.max(0, (rec.earnedXp ?? 0) + deltaXp),
        earnedCoins: Math.max(0, (rec.earnedCoins ?? 0) + deltaCoins + bossPendingAdded),
        pendingCoins: Math.max(
          0,
          (rec.pendingCoins ?? 0) + deltaCoins + bossPendingAdded - bossPendingReverted
        ),
        pendingBossDefeatCoins: Math.max(
          0,
          (rec.pendingBossDefeatCoins ?? 0) + bossPendingAdded - bossPendingReverted
        ),
        updatedAt: Date.now(),
      };

      const perfectReconciled = reconcilePerfectDayState(baseRecord, nextGam, curTodayKey, curDays);
      const nextRecord = perfectReconciled.nextRecord;
      nextGam = perfectReconciled.nextGam;
      const perfectBonusAwardedNow = perfectReconciled.awardedNow;

      const nextDays = {...curDays, [curTodayKey]: nextRecord};
      nextGam = {...nextGam, pendingCoins: computeTotalPendingCoinsFromDays(nextDays)};
      persistDays(nextDays);
      persistGamification(nextGam);
      scheduleAchievementEval('pending', curTodayKey, !nextVal);

      playCheckSound(nextVal, curSettings.soundEnabled);
      triggerHaptic(nextVal ? 15 : 8, curSettings.hapticsEnabled);

      if (perfectBonusAwardedNow && curSettings.gamificationEnabled) {
        playCelebrationSound(curSettings.soundEnabled);
        triggerHaptic([30, 40, 60], curSettings.hapticsEnabled);
        pushToast(
          '🏆 جایزه ۱۰۰٪ روز!',
          'پاداش اتمام روز + ضربه به تایتان',
          'reward',
          4800,
          {
            xp: FIXED_ECONOMY.perfectDayBonusXp,
            coins: FIXED_ECONOMY.perfectDayBonusCoins,
            numeralSystem: num,
            placement: 'message',
          }
        );
      } else if (curSettings.gamificationEnabled && (deltaXp !== 0 || deltaCoins !== 0) && nextVal) {
        pushToast(
          'ورزش انجام شد',
          undefined,
          'reward',
          2400,
          {
            xp: deltaXp,
            coins: deltaCoins,
            numeralSystem: num,
          }
        );
      }
    },
    [
      applyRewardDelta,
      applyParallelBossDamage,
      restoreParallelBossHp,
      reconcilePerfectDayState,
      scheduleAchievementEval,
      persistDays,
      persistGamification,
      pushToast,
    ]
  );

  const handleToggleWorkoutExercise = useCallback(
    (workoutId: string, exerciseId: string) => {
      beginSoundAction();
      const curTodayKey = todayKeyRef.current;
      const curDays = daysRef.current;
      const curSettings = settingsRef.current;
      const rec = curDays[curTodayKey] ?? makeEmptyDayRecord(curTodayKey);
      const currentList = rec.workoutExerciseCompletions?.[workoutId] ?? [];
      const exists = currentList.includes(exerciseId);
      const nextList = exists
        ? currentList.filter((id) => id !== exerciseId)
        : [...currentList, exerciseId];
      const nextRecord: DayRecord = {
        ...rec,
        workoutExerciseCompletions: {
          ...(rec.workoutExerciseCompletions ?? {}),
          [workoutId]: nextList,
        },
        updatedAt: Date.now(),
      };
      const nextDays = {...curDays, [curTodayKey]: nextRecord};
      persistDays(nextDays);
      playCheckSound(!exists, curSettings.soundEnabled);
      triggerHaptic(8, curSettings.hapticsEnabled);
    },
    [persistDays]
  );

  const handleAcceptFuturePlanTasks = useCallback(
    (dateKey: string, taskIds: string[]) => {
      const plan = gamification.futureDayPlans?.[dateKey];
      if (!plan || taskIds.length === 0) return;

      const chosenSet = new Set(taskIds);
      const toAdd = plan.suggestedTasks.filter((t) => chosenSet.has(t.id) && !t.accepted);
      if (toAdd.length === 0) return;

      const existingRecord = days[dateKey] ?? makeEmptyDayRecord(dateKey);
      const addedTasks: TaskItem[] = toAdd.map((st, idx) => ({
        id: `task_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        title: st.title,
        completed: false,
        subtasks: [],
        schedule: st.schedule ?? createDefaultSchedule(settings.defaultNotifyMinutes),
        createdAt: Date.now(),
        priority: st.priority ?? 'normal',
        difficulty: st.difficulty ?? 'medium',
        originDateKey: dateKey,
      }));

      const nextRecord: DayRecord = {
        ...existingRecord,
        tasks: [...existingRecord.tasks, ...addedTasks],
        updatedAt: Date.now(),
      };
      const nextDays = {...days, [dateKey]: nextRecord};
      persistDays(nextDays);

      const nextPlanTasks = plan.suggestedTasks.map((t) =>
        chosenSet.has(t.id) ? {...t, accepted: true, acceptedAt: Date.now()} : t
      );
      const nextGam: GamificationState = {
        ...gamification,
        futureDayPlans: {
          ...(gamification.futureDayPlans ?? {}),
          [dateKey]: {
            ...plan,
            suggestedTasks: nextPlanTasks,
            updatedAt: Date.now(),
          },
        },
      };
      persistGamification(nextGam);
      triggerHaptic([12, 24], settings.hapticsEnabled);
      pushToast(
        formatDigits(`${addedTasks.length} کار پیشنهادی به برنامه اضافه شد`, settings.numeralSystem),
        undefined,
        'success'
      );
    },
    [
      gamification,
      days,
      settings.defaultNotifyMinutes,
      settings.hapticsEnabled,
      settings.numeralSystem,
      persistDays,
      persistGamification,
      pushToast,
    ]
  );

  const handleSaveReflection = useCallback(
    (reflection: NightReflection) => {
      beginSoundAction();
      const curTodayKey = todayKeyRef.current;
      const curDays = daysRef.current;
      const curGam = gamificationRef.current;
      const curSettings = settingsRef.current;
      const curRoutines = routinesRef.current;
      const rec = curDays[curTodayKey] ?? makeEmptyDayRecord(curTodayKey);

      const hasContent = hasReflectionContent({...rec, reflection});
      const alreadyAwarded = Boolean(rec.reflectionAwarded);
      const shouldAward = hasContent && !alreadyAwarded && curSettings.gamificationEnabled;

      const xp = shouldAward ? FIXED_ECONOMY.reflectionXp : 0;
      const coins = shouldAward ? FIXED_ECONOMY.reflectionCoins : 0;

      const totalItems =
        (reflection.positiveItems?.length ?? 0) +
        (reflection.negativeItems?.length ?? 0) +
        (reflection.lessonItems?.length ?? 0) +
        (reflection.gratitudeItems?.length ?? 0);
      const targetBossDmg = curSettings.gamificationEnabled
        ? totalItems * FIXED_ECONOMY.reflectionPerItemBossDamage
        : rec.reflectionBossDamage ?? 0;
      const prevBossDmg = rec.reflectionBossDamage ?? 0;
      const deltaBossDmg = curSettings.gamificationEnabled ? targetBossDmg - prevBossDmg : 0;

      const releasedPending = curSettings.gamificationEnabled
        ? Math.max(0, Math.round(rec.pendingCoins ?? 0))
        : 0;
      const lockUpdate = buildSettledDayLockUpdate(rec);

      const draftRecord: DayRecord = {
        ...rec,
        ...lockUpdate,
        reflection,
        reflectionAwarded: shouldAward ? {xp, coins} : rec.reflectionAwarded,
        reflectionBossDamage: targetBossDmg,
        earnedXp: (rec.earnedXp ?? 0) + xp,
        earnedCoins: (rec.earnedCoins ?? 0) + coins,
        updatedAt: Date.now(),
      };
      const scoreInfo = computeDayScore(
        draftRecord,
        curRoutines,
        curSettings.includeRoutinesInProgress,
        curTodayKey,
        curGam.habits
      );
      const nextRecord: DayRecord = {
        ...draftRecord,
        dailyScore: scoreInfo.score ?? undefined,
      };
      const nextDays = {...curDays, [curTodayKey]: nextRecord};

      let nextGam: GamificationState = curGam;
      const hadPendingLedgerForToday = (nextGam.coinHistory ?? []).some(
        (tx) => tx.status === 'pending' && tx.dateKey === curTodayKey
      );
      if (releasedPending > 0) {
        nextGam = {
          ...nextGam,
          coins: Math.max(0, nextGam.coins + releasedPending),
          coinHistory: hadPendingLedgerForToday
            ? settleCoinHistoryForDay(nextGam.coinHistory, curTodayKey)
            : appendCoinHistory(settleCoinHistoryForDay(nextGam.coinHistory, curTodayKey), {
                amount: releasedPending,
                status: 'settled',
                category: 'settlement',
                title: 'تسویه سکه‌های بلوکه‌شده روز',
                dateKey: curTodayKey,
              }),
        };
      }
      if (nextGam.pendingAchievementCoins) {
        const remainingPendingAch = Object.fromEntries(
          Object.entries(nextGam.pendingAchievementCoins).filter(
            ([, entry]) => entry.dateKey !== curTodayKey
          )
        );
        nextGam = {
          ...nextGam,
          pendingAchievementCoins:
            Object.keys(remainingPendingAch).length > 0 ? remainingPendingAch : undefined,
        };
      }
      if (shouldAward) {
        nextGam = applyRewardDelta(nextGam, xp, coins, undefined, 0, 0, 'spendable');
        if (coins > 0) {
          nextGam = {
            ...nextGam,
            coinHistory: appendCoinHistory(nextGam.coinHistory, {
              amount: coins,
              status: 'spendable',
              category: 'reflection',
              title: 'پاداش گزارش شبانه',
              dateKey: curTodayKey,
            }),
          };
        }
      }
      if (deltaBossDmg > 0) {
        const bRes = applyParallelBossDamage(nextGam, 'reflection', deltaBossDmg, curTodayKey, {
          isRevertibleSource: false,
        });
        nextGam = bRes.nextGam;
      } else if (deltaBossDmg < 0) {
        const bRes = restoreParallelBossHp(nextGam, 'reflection', -deltaBossDmg, 0, curTodayKey);
        nextGam = bRes.nextGam;
      }
      nextGam = {
        ...nextGam,
        bossState: advanceBossLockedFloor(nextGam.bossState, [
          'tasks',
          'routines',
          'habits',
          'perfect_day',
          'reflection',
        ]),
      };
      nextGam = {
        ...nextGam,
        pendingCoins: computeTotalPendingCoinsFromDays(nextDays),
      };

      daysRef.current = nextDays;
      gamificationRef.current = nextGam;
      setDays(nextDays);
      setGamification(nextGam);
      saveDaysImmediate(nextDays);
      saveGamificationImmediate(nextGam);
      scheduleAchievementEval('spendable', curTodayKey, false);
      triggerHaptic(20, curSettings.hapticsEnabled);
      if (releasedPending > 0 && curSettings.gamificationEnabled) {
        playCoinSound(curSettings.soundEnabled);
      }
      if ((shouldAward || releasedPending > 0) && curSettings.gamificationEnabled) {
        pushToast(
          'گزارش شبانه ثبت شد',
          undefined,
          'reward',
          3800,
          shouldAward
            ? {
                xp,
                coins: coins + releasedPending,
                numeralSystem: curSettings.numeralSystem,
              }
            : {
                coins: releasedPending,
                numeralSystem: curSettings.numeralSystem,
              }
        );
      } else {
        pushToast('گزارش شبانه ذخیره شد', undefined, 'success');
      }

      void runAutoDailyBackupIfNeeded(nextDays, curRoutines, nextGam, curSettings);
    },
    [
      applyRewardDelta,
      applyParallelBossDamage,
      restoreParallelBossHp,
      scheduleAchievementEval,
      runAutoDailyBackupIfNeeded,
      pushToast,
    ]
  );

  const handleSettlePendingDay = useCallback(
    (targetDateKey: string) => {
      const rec = daysRef.current[targetDateKey];
      if (!rec) return;
      beginSoundAction();
      const releasedPending = Math.max(0, Math.round(rec.pendingCoins ?? 0));
      const lockUpdate = buildSettledDayLockUpdate(rec);
      const nextRec: DayRecord = {
        ...rec,
        ...lockUpdate,
        updatedAt: Date.now(),
      };
      const nextDays = {...daysRef.current, [targetDateKey]: nextRec};
      const hadPendingLedger = (gamificationRef.current.coinHistory ?? []).some(
        (tx) => tx.status === 'pending' && tx.dateKey === targetDateKey
      );
      const remainingPendingAch = gamificationRef.current.pendingAchievementCoins
        ? Object.fromEntries(
            Object.entries(gamificationRef.current.pendingAchievementCoins).filter(
              ([, entry]) => entry.dateKey !== targetDateKey
            )
          )
        : {};
      let nextGam: GamificationState = {
        ...gamificationRef.current,
        coins: Math.max(
          0,
          gamificationRef.current.coins + (settings.gamificationEnabled ? releasedPending : 0)
        ),
        pendingAchievementCoins:
          Object.keys(remainingPendingAch).length > 0 ? remainingPendingAch : undefined,
        coinHistory:
          releasedPending > 0 && settings.gamificationEnabled
            ? hadPendingLedger
              ? settleCoinHistoryForDay(gamificationRef.current.coinHistory, targetDateKey)
              : appendCoinHistory(
                  settleCoinHistoryForDay(gamificationRef.current.coinHistory, targetDateKey),
                  {
                    amount: releasedPending,
                    status: 'settled',
                    category: 'settlement',
                    title: 'تسویه سکه‌های بلوکه‌شده روز',
                    dateKey: targetDateKey,
                  }
                )
            : gamificationRef.current.coinHistory,
        bossState: advanceBossLockedFloor(gamificationRef.current.bossState, [
          'tasks',
          'routines',
          'habits',
          'perfect_day',
          'reflection',
        ]),
      };
      nextGam = {
        ...nextGam,
        pendingCoins: computeTotalPendingCoinsFromDays(nextDays),
      };
      daysRef.current = nextDays;
      gamificationRef.current = nextGam;
      setDays(nextDays);
      setGamification(nextGam);
      saveDaysImmediate(nextDays);
      saveGamificationImmediate(nextGam);
      if (releasedPending > 0 && settings.gamificationEnabled) {
        playCoinSound(settings.soundEnabled);
        triggerHaptic([14, 24], settings.hapticsEnabled);
        pushToast(
          'تسویه سکه‌های روز انجام شد',
          undefined,
          'reward',
          3200,
          {coins: releasedPending, numeralSystem: settings.numeralSystem}
        );
      } else {
        pushToast('روز قفل و تسویه شد', undefined, 'info', 2600);
      }
    },
    [settings.gamificationEnabled, settings.soundEnabled, settings.hapticsEnabled, settings.numeralSystem, pushToast]
  );

  // Persist voice notes inside today's NightReflection immediately without overwriting typed drafts or triggering bullet validation
  const handleUpdateVoiceNotes = useCallback(
    (voiceNotes: VoiceNoteAttachment[]) => {
      const baseRef = normalizeReflection(todayRecord.reflection);
      const prevCount = getReflectionVoiceNotes(baseRef).length;
      const primary = voiceNotes[0];
      const nextReflection: NightReflection = {
        ...baseRef,
        voiceNotes: voiceNotes.length > 0 ? voiceNotes : undefined,
        voiceNoteId: primary?.id,
        voiceNoteDurationSec: primary?.durationSec,
        voiceNoteMimeType: primary?.mimeType,
        voiceNoteCreatedAt: primary?.createdAt,
        savedAt: voiceNotes.length > 0 ? baseRef.savedAt ?? Date.now() : baseRef.savedAt,
      };

      const nextRecord: DayRecord = {
        ...todayRecord,
        reflection: nextReflection,
        updatedAt: Date.now(),
      };
      const nextDays = {...days, [todayKey]: nextRecord};
      daysRef.current = nextDays;
      setDays(nextDays);
      saveDaysImmediate(nextDays);
      triggerHaptic(14, settings.hapticsEnabled);
      pushToast(
        voiceNotes.length > prevCount
          ? 'یادداشت صوتی ذخیره شد'
          : voiceNotes.length < prevCount
          ? 'یادداشت صوتی حذف شد'
          : 'یادداشت‌های صوتی ذخیره شد',
        undefined,
        voiceNotes.length >= prevCount ? 'success' : 'info'
      );
    },
    [todayRecord, days, todayKey, settings.hapticsEnabled, pushToast]
  );

  // History past-day editing: strictly ONLY edits Night Reflection + voice notes (tasks, routines, chelles & settled economy remain locked)
  const handleSaveHistoryReflection = useCallback(
    (targetDateKey: string, reflection: NightReflection) => {
      const existingRec = daysRef.current[targetDateKey] ?? days[targetDateKey];
      if (!existingRec) return;

      const normalizedRef = normalizeReflection({
        ...reflection,
        savedAt: existingRec.reflection?.savedAt ?? reflection.savedAt ?? Date.now(),
      });
      const draftRecord: DayRecord = {
        ...existingRec,
        reflection: normalizedRef,
        updatedAt: Date.now(),
      };
      const scoreInfo = computeDayScore(
        draftRecord,
        routines,
        settings.includeRoutinesInProgress,
        targetDateKey,
        gamification.habits
      );
      const nextRecord: DayRecord = {
        ...draftRecord,
        dailyScore: scoreInfo.score ?? existingRec.dailyScore,
      };
      const nextDays = {...daysRef.current, [targetDateKey]: nextRecord};
      daysRef.current = nextDays;
      setDays(nextDays);
      saveDaysImmediate(nextDays);
      triggerHaptic(14, settings.hapticsEnabled);
      pushToast('گزارش شبانه تاریخچه ذخیره شد', undefined, 'success', 2600);
    },
    [
      days,
      routines,
      settings.includeRoutinesInProgress,
      settings.hapticsEnabled,
      gamification.habits,
      pushToast,
    ]
  );

  const handleUpdateHistoryVoiceNotes = useCallback(
    (targetDateKey: string, voiceNotes: VoiceNoteAttachment[]) => {
      const existingRec = daysRef.current[targetDateKey] ?? days[targetDateKey];
      if (!existingRec) return;

      const baseRef = normalizeReflection(existingRec.reflection);
      const prevCount = getReflectionVoiceNotes(baseRef).length;
      const primary = voiceNotes[0];
      const nextReflection: NightReflection = {
        ...baseRef,
        voiceNotes: voiceNotes.length > 0 ? voiceNotes : undefined,
        voiceNoteId: primary?.id,
        voiceNoteDurationSec: primary?.durationSec,
        voiceNoteMimeType: primary?.mimeType,
        voiceNoteCreatedAt: primary?.createdAt,
        savedAt: voiceNotes.length > 0 ? baseRef.savedAt ?? Date.now() : baseRef.savedAt,
      };

      const nextRecord: DayRecord = {
        ...existingRec,
        reflection: nextReflection,
        updatedAt: Date.now(),
      };
      const nextDays = {...daysRef.current, [targetDateKey]: nextRecord};
      daysRef.current = nextDays;
      setDays(nextDays);
      saveDaysImmediate(nextDays);
      triggerHaptic(14, settings.hapticsEnabled);
      pushToast(
        voiceNotes.length > prevCount
          ? 'یادداشت صوتی ذخیره شد'
          : voiceNotes.length < prevCount
          ? 'یادداشت صوتی حذف شد'
          : 'یادداشت‌های صوتی ذخیره شد',
        undefined,
        voiceNotes.length >= prevCount ? 'success' : 'info'
      );
    },
    [days, settings.hapticsEnabled, pushToast]
  );

  // --- 40-Day Strict Chelle (چله) Handlers ---
  const handleSaveChelle = useCallback(
    (chelle: ChelleItem) => {
      const existingList = gamification.chelles ?? [];
      const exists = existingList.some((c) => c.id === chelle.id);
      const nextList = exists
        ? existingList.map((c) => (c.id === chelle.id ? chelle : c))
        : [...existingList, {...chelle, order: existingList.length}];
      const nextGam: GamificationState = {...gamification, chelles: nextList};
      gamificationRef.current = nextGam;
      setGamification(nextGam);
      saveGamificationImmediate(nextGam);
      triggerHaptic(16, settings.hapticsEnabled);
      pushToast(
        exists ? 'چله ویرایش شد' : 'چله آغاز شد',
        `«${chelle.title}»`,
        'success'
      );
      if (
        chelle.notifyEnabled !== false &&
        (isNativePlatform() ||
          (typeof Notification !== 'undefined' && Notification.permission === 'default'))
      ) {
        void requestNotificationPermission();
      }
    },
    [gamification, settings.hapticsEnabled, pushToast]
  );

  const handleDeleteChelle = useCallback(
    (chelleId: string) => {
      const existingList = gamification.chelles ?? [];
      const target = existingList.find((c) => c.id === chelleId);
      const nextList = existingList
        .filter((c) => c.id !== chelleId)
        .map((c, idx) => ({...c, order: idx}));
      const nextGam: GamificationState = {...gamification, chelles: nextList};
      gamificationRef.current = nextGam;
      setGamification(nextGam);
      saveGamificationImmediate(nextGam);
      triggerHaptic(14, settings.hapticsEnabled);
      pushToast('چله حذف شد', target ? `«${target.title}»` : undefined, 'info');
    },
    [gamification, settings.hapticsEnabled, pushToast]
  );

  const handleToggleChelleActive = useCallback(
    (chelleId: string) => {
      const existingList = gamification.chelles ?? [];
      const target = existingList.find((c) => c.id === chelleId);
      if (!target) return;
      const nextActive = !target.active;
      const nextList = existingList.map((c) =>
        c.id === chelleId ? {...c, active: nextActive} : c
      );
      const nextGam: GamificationState = {...gamification, chelles: nextList};
      gamificationRef.current = nextGam;
      setGamification(nextGam);
      saveGamificationImmediate(nextGam);
      triggerHaptic(12, settings.hapticsEnabled);
      pushToast(
        nextActive ? 'چله فعال شد' : 'چله متوقف شد',
        `«${target.title}»`,
        'info'
      );
    },
    [gamification, settings.hapticsEnabled, pushToast]
  );

  const handleRestartChelle = useCallback(
    (chelleId: string) => {
      const curTodayKey = todayKeyRef.current;
      const curDays = daysRef.current;
      const curGam = gamificationRef.current;
      const curSettings = settingsRef.current;
      const rec = curDays[curTodayKey] ?? makeEmptyDayRecord(curTodayKey);
      const existingList = curGam.chelles ?? [];
      const target = existingList.find((c) => c.id === chelleId);
      if (!target) return;

      if (isChelleCompletedLocked(rec, chelleId)) {
        pushToast('قفل شبانه فعال است', 'این چله قفل شده است.', 'warning', 3200);
        return;
      }

      const prevAward = rec.chelleAwards?.[chelleId];
      const rollbackXp = prevAward?.xp ?? 0;
      const rollbackCoins = prevAward?.coins ?? 0;

      const nextList = existingList.map((c) =>
        c.id === chelleId
          ? {
              ...c,
              active: true,
              startDateKey: curTodayKey,
              completedDates: c.completedDates.filter((d) => d < curTodayKey),
              completedCycles:
                c.lastCompletedCycleDateKey === curTodayKey
                  ? Math.max(0, (c.completedCycles || 0) - 1)
                  : c.completedCycles,
              lastCompletedCycleDateKey: undefined,
            }
          : c
      );
      let nextGam: GamificationState = {...curGam, chelles: nextList};
      if (rollbackXp > 0 || rollbackCoins > 0) {
        nextGam = applyRewardDelta(
          nextGam,
          -rollbackXp,
          -rollbackCoins,
          target.skillId,
          target.skillId ? -1 : 0,
          0,
          'pending'
        );
        if (rollbackCoins > 0 && curSettings.gamificationEnabled) {
          nextGam = {
            ...nextGam,
            coinHistory: appendCoinHistory(nextGam.coinHistory, {
              amount: -rollbackCoins,
              status: 'reverted',
              category: 'chelle',
              title: `بازگشت چله: ${target.title}`,
              dateKey: curTodayKey,
            }),
          };
        }
      }

      if (rec.chelleCompletions?.[chelleId] || prevAward) {
        const nextCompletions = {...rec.chelleCompletions};
        delete nextCompletions[chelleId];
        const nextAwards = rec.chelleAwards ? {...rec.chelleAwards} : undefined;
        if (nextAwards) delete nextAwards[chelleId];
        const baseRecord: DayRecord = {
          ...rec,
          chelleCompletions: nextCompletions,
          chelleAwards: nextAwards,
          earnedXp: Math.max(0, (rec.earnedXp ?? 0) - rollbackXp),
          earnedCoins: Math.max(0, (rec.earnedCoins ?? 0) - rollbackCoins),
          pendingCoins: Math.max(0, (rec.pendingCoins ?? 0) - rollbackCoins),
          updatedAt: Date.now(),
        };
        const perf = reconcilePerfectDayState(baseRecord, nextGam, curTodayKey, curDays);
        nextGam = perf.nextGam;
        const nextDays = {...curDays, [curTodayKey]: perf.nextRecord};
        nextGam = {...nextGam, pendingCoins: computeTotalPendingCoinsFromDays(nextDays)};
        daysRef.current = nextDays;
        setDays(nextDays);
        saveDaysImmediate(nextDays);
      } else {
        nextGam = {...nextGam, pendingCoins: computeTotalPendingCoinsFromDays(curDays)};
      }

      gamificationRef.current = nextGam;
      setGamification(nextGam);
      saveGamificationImmediate(nextGam);
      scheduleAchievementEval('pending', curTodayKey, true);

      triggerHaptic(18, curSettings.hapticsEnabled);
      pushToast(
        'دور جدید چله آغاز شد',
        `«${target.title}» از روز ۱ شروع شد.`,
        'success'
      );
    },
    [
      applyRewardDelta,
      reconcilePerfectDayState,
      scheduleAchievementEval,
      pushToast,
    ]
  );

  const handleToggleChelleToday = useCallback(
    (chelleId: string) => {
      beginSoundAction();
      const curTodayKey = todayKeyRef.current;
      const curDays = daysRef.current;
      const curGam = gamificationRef.current;
      const curSettings = settingsRef.current;
      const rec = curDays[curTodayKey] ?? makeEmptyDayRecord(curTodayKey);
      const existingList = curGam.chelles ?? [];
      const target = existingList.find((c) => c.id === chelleId);
      if (!target) return;

      const num = curSettings.numeralSystem;
      const wasDone =
        target.completedDates.includes(curTodayKey) ||
        Boolean(rec.chelleCompletions?.[chelleId]);
      const nextDone = !wasDone;

      if (!nextDone && isChelleCompletedLocked(rec, chelleId)) {
        pushToast('قفل شبانه فعال است', 'این چله قفل شده است.', 'warning', 3200);
        return;
      }

      const targetDays = target.targetDays || 40;
      const nextDates = nextDone
        ? Array.from(new Set([...target.completedDates, curTodayKey])).sort()
        : target.completedDates.filter((d) => d !== curTodayKey);

      const provisional: ChelleItem = {...target, completedDates: nextDates};
      const newStatus = computeChelleStatus(provisional, curTodayKey);

      let completedCycles = target.completedCycles || 0;
      let lastCompletedCycleDateKey = target.lastCompletedCycleDateKey;
      let justCompletedCycle = false;

      if (nextDone && newStatus.currentStreak >= targetDays && lastCompletedCycleDateKey !== curTodayKey) {
        completedCycles += 1;
        lastCompletedCycleDateKey = curTodayKey;
        justCompletedCycle = true;
      } else if (!nextDone && lastCompletedCycleDateKey === curTodayKey) {
        completedCycles = Math.max(0, completedCycles - 1);
        lastCompletedCycleDateKey = undefined;
      }

      const updatedChelle: ChelleItem = {
        ...provisional,
        bestStreak: Math.max(target.bestStreak || 0, newStatus.bestStreak),
        completedCycles,
        lastCompletedCycleDateKey,
      };

      const nextChelles = existingList.map((c) => (c.id === chelleId ? updatedChelle : c));

      const prevAward = rec.chelleAwards?.[chelleId];
      let deltaXp = 0;
      let deltaCoins = 0;
      const nextAwards = {...(rec.chelleAwards ?? {})};

      if (nextDone) {
        if (curSettings.gamificationEnabled) {
          const xp = 20 + (justCompletedCycle ? 150 : 0);
          const coins = 10 + (justCompletedCycle ? 80 : 0);
          deltaXp = xp;
          deltaCoins = coins;
          nextAwards[chelleId] = {xp, coins};
        }
      } else if (prevAward) {
        deltaXp = -prevAward.xp;
        deltaCoins = -prevAward.coins;
        delete nextAwards[chelleId];
      }

      const nextCompletions = {...(rec.chelleCompletions ?? {})};
      if (nextDone) {
        nextCompletions[chelleId] = true;
      } else {
        delete nextCompletions[chelleId];
      }

      const baseRecord: DayRecord = {
        ...rec,
        chelleCompletions: nextCompletions,
        chelleAwards: nextAwards,
        earnedXp: Math.max(0, (rec.earnedXp ?? 0) + deltaXp),
        earnedCoins: Math.max(0, (rec.earnedCoins ?? 0) + deltaCoins),
        pendingCoins: Math.max(0, (rec.pendingCoins ?? 0) + deltaCoins),
        updatedAt: Date.now(),
      };

      let nextGam: GamificationState = {...curGam, chelles: nextChelles};
      if (deltaXp !== 0 || deltaCoins !== 0) {
        nextGam = applyRewardDelta(
          nextGam,
          deltaXp,
          deltaCoins,
          target.skillId,
          target.skillId ? (nextDone ? 1 : -1) : 0,
          0,
          'pending'
        );
        if (deltaCoins !== 0 && curSettings.gamificationEnabled) {
          nextGam = {
            ...nextGam,
            coinHistory: appendCoinHistory(nextGam.coinHistory, {
              amount: deltaCoins,
              status: deltaCoins > 0 ? 'pending' : 'reverted',
              category: 'chelle',
              title: deltaCoins > 0 ? `چله: ${target.title}` : `بازگشت چله: ${target.title}`,
              dateKey: curTodayKey,
            }),
          };
        }
      }

      const perf = reconcilePerfectDayState(baseRecord, nextGam, curTodayKey, curDays);
      const finalRecord = perf.nextRecord;
      nextGam = perf.nextGam;

      const nextDays = {...curDays, [curTodayKey]: finalRecord};
      nextGam = {...nextGam, pendingCoins: computeTotalPendingCoinsFromDays(nextDays)};

      daysRef.current = nextDays;
      gamificationRef.current = nextGam;
      setDays(nextDays);
      setGamification(nextGam);
      saveDaysImmediate(nextDays);
      saveGamificationImmediate(nextGam);
      scheduleAchievementEval('pending', curTodayKey, !nextDone);

      if (nextDone) {
        if (justCompletedCycle) {
          playCelebrationSound(curSettings.soundEnabled);
          triggerHaptic([40, 40, 80], curSettings.hapticsEnabled);
          pushToast(
            'چله کامل شد!',
            undefined,
            curSettings.gamificationEnabled ? 'reward' : 'success',
            4200,
            curSettings.gamificationEnabled
              ? {xp: deltaXp, coins: deltaCoins, numeralSystem: num}
              : undefined
          );
        } else {
          playCheckSound(true, curSettings.soundEnabled);
          triggerHaptic(18, curSettings.hapticsEnabled);
          pushToast(
            formatDigits(`چله ثبت شد (${newStatus.cycleProgressDays}/${targetDays})`, num),
            undefined,
            curSettings.gamificationEnabled ? 'reward' : 'success',
            2800,
            curSettings.gamificationEnabled
              ? {xp: deltaXp, coins: deltaCoins, numeralSystem: num}
              : undefined
          );
        }
      } else {
        playCheckSound(false, curSettings.soundEnabled);
        triggerHaptic(10, curSettings.hapticsEnabled);
      }
    },
    [
      applyRewardDelta,
      reconcilePerfectDayState,
      scheduleAchievementEval,
      pushToast,
    ]
  );

  const handleCompleteFocusSession = useCallback(
    (result: FocusCompletionResult) => {
      beginSoundAction();
      const curTodayKey = todayKeyRef.current;
      const curDays = daysRef.current;
      const curGam = gamificationRef.current;
      const curSettings = settingsRef.current;
      const rec = curDays[curTodayKey] ?? makeEmptyDayRecord(curTodayKey);
      const num = curSettings.numeralSystem;
      const xpAwarded = 0;
      const coinsAwarded = curSettings.gamificationEnabled
        ? calculateFocusDirectCoins(result.durationMinutes)
        : 0;
      const focusBossDmg = calculateFocusBossDamage(result.durationMinutes);

      const session = {
        id: `focus_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        dateKey: curTodayKey,
        taskId: result.taskId,
        taskTitle: result.taskTitle,
        mode: result.mode,
        durationMinutes: result.durationMinutes,
        earnedTomato: false,
        rewardChoice: 'coins' as const,
        skillId: result.skillId,
        goalId: result.goalId,
        xpAwarded,
        coinsAwarded,
        completedAt: Date.now(),
      };

      const nextRecord: DayRecord = {
        ...rec,
        focusMinutes: (rec.focusMinutes ?? 0) + result.durationMinutes,
        earnedCoins: (rec.earnedCoins ?? 0) + coinsAwarded,
        updatedAt: Date.now(),
      };
      const nextDays = {...curDays, [curTodayKey]: nextRecord};
      persistDays(nextDays);

      let nextGam: GamificationState = {
        ...curGam,
        focusSessions: [session, ...curGam.focusSessions].slice(0, 300),
      };
      nextGam = applyRewardDelta(nextGam, 0, coinsAwarded, result.skillId, 0, 0, 'spendable');
      if (coinsAwarded > 0 && curSettings.gamificationEnabled) {
        nextGam = {
          ...nextGam,
          coinHistory: appendCoinHistory(nextGam.coinHistory, {
            amount: coinsAwarded,
            status: 'spendable',
            category: 'focus',
            title: `تمرکز: ${result.taskTitle}`,
            dateKey: curTodayKey,
          }),
        };
      }
      const focusBossRes = applyParallelBossDamage(nextGam, 'focus', focusBossDmg, curTodayKey, {
        isRevertibleSource: false,
      });
      nextGam = focusBossRes.nextGam;
      persistGamification(nextGam);
      scheduleAchievementEval('spendable', curTodayKey, false);

      if (coinsAwarded > 0) {
        playCoinSound(curSettings.soundEnabled);
      }

      if (curSettings.gamificationEnabled && coinsAwarded > 0) {
        pushToast(
          '⏱️ تمرکز ثبت شد',
          undefined,
          'reward',
          3200,
          {
            coins: coinsAwarded,
            numeralSystem: num,
          }
        );
      } else {
        pushToast('جلسه تمرکز ثبت شد', undefined, 'success');
      }
    },
    [
      persistDays,
      persistGamification,
      applyRewardDelta,
      applyParallelBossDamage,
      scheduleAchievementEval,
      pushToast,
    ]
  );

  const handleClaimCustomAchievement = useCallback(
    (achId: string) => {
      const target = gamification.customAchievements.find((a) => a.id === achId);
      if (!target || target.unlocked) return;
      beginSoundAction();

      const updatedCustom = gamification.customAchievements.map((a) =>
        a.id === achId ? {...a, unlocked: true, unlockedAt: Date.now()} : a
      );
      let nextGam: GamificationState = {
        ...gamification,
        customAchievements: updatedCustom,
      };
      nextGam = applyRewardDelta(nextGam, target.xpReward, target.coinReward);
      if (target.coinReward > 0 && settings.gamificationEnabled) {
        nextGam = {
          ...nextGam,
          coinHistory: appendCoinHistory(nextGam.coinHistory, {
            amount: target.coinReward,
            status: 'spendable',
            category: 'achievement',
            title: `دستاورد شخصی: ${target.title}`,
            dateKey: todayKey,
          }),
        };
      }
      persistGamification(nextGam);
      playCelebrationSound(settings.soundEnabled);
      triggerHaptic([30, 40, 60], settings.hapticsEnabled);
      pushToast(
        `دستاورد شخصی تکمیل شد: ${target.title}`,
        'دریافت شد!',
        'reward',
        4800,
        {
          xp: target.xpReward,
          coins: target.coinReward,
          numeralSystem: settings.numeralSystem,
          placement: 'message',
        }
      );
    },
    [
      gamification,
      applyRewardDelta,
      persistGamification,
      settings.soundEnabled,
      settings.hapticsEnabled,
      settings.numeralSystem,
      settings.gamificationEnabled,
      todayKey,
      pushToast,
    ]
  );

  const handleCelebrateComplete = useCallback(() => {
    playCelebrationSound(settings.soundEnabled);
    triggerHaptic([25, 40, 35], settings.hapticsEnabled);
  }, [settings.soundEnabled, settings.hapticsEnabled]);

  const handleUpdateSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    void saveSettings(next);
  }, []);

  const handleTourNavigate = useCallback((tab: ActiveTab, subTab?: string) => {
    const token = Date.now() + Math.random();
    const isHubSubTab =
      subTab === 'goals' ||
      subTab === 'skills' ||
      subTab === 'routines' ||
      subTab === 'workouts' ||
      subTab === 'monthly_plan' ||
      subTab === 'chelle' ||
      subTab === 'habits' ||
      subTab === 'presets' ||
      subTab === 'events' ||
      subTab === 'watchlist' ||
      subTab === 'listenlist' ||
      subTab === 'readlist' ||
      subTab === 'courses' ||
      subTab === 'freenotes';
    if ((tab === 'hub' || tab === 'plan' || tab === 'settings') && isHubSubTab) {
      setActiveTab('hub');
      setPlanForcedMenu({subTab, token});
      return;
    }

    if (tab === 'plan') {
      setActiveTab('plan');
      setPlanForcedPanel({panel: subTab || 'daily', token});
      return;
    }

    const isProgressSubTab =
      subTab === 'boss' ||
      subTab === 'stats' ||
      subTab === 'stats_dimensions_goals' ||
      subTab === 'stats_heatmap' ||
      subTab === 'stats_wheel_review' ||
      subTab === 'stats_domain_comparison' ||
      subTab === 'stats_skills' ||
      subTab === 'stats_completion_chart' ||
      subTab === 'stats_mood_chart' ||
      subTab === 'stats_focus_chart' ||
      subTab === 'history' ||
      subTab === 'archive' ||
      subTab === 'obstacles';
    const isRewardsSubTab =
      subTab === 'profile' ||
      subTab === 'profile_ranks' ||
      subTab === 'achievements' ||
      subTab === 'shop' ||
      subTab === 'shop_crates' ||
      subTab === 'shop_avatar' ||
      subTab === 'shop_frame' ||
      subTab === 'shop_theme' ||
      subTab === 'shop_banner' ||
      subTab === 'shop_effect' ||
      subTab === 'shop_custom';

    if ((tab === 'growth' || tab === 'progress') && isProgressSubTab) {
      setActiveTab('progress');
      setProgressForcedSubTab({
        tab: subTab === 'archive' ? 'history' : subTab,
        token,
      });
      return;
    }
    if ((tab === 'growth' || tab === 'progress') && isRewardsSubTab) {
      setActiveTab('growth');
      setGrowthForcedSubTab({
        tab: subTab,
        token,
      });
      return;
    }
    setActiveTab(tab);
    if (tab === 'settings' && subTab) {
      if (subTab === 'index') {
        setSettingsForcedAccordion(undefined);
        setSettingsResetToken((t) => t + 1);
      } else if (subTab === 'notifications') {
        setSettingsForcedAccordion({id: 'reminders', token});
      } else if (subTab === 'schedule') {
        setSettingsForcedAccordion({id: 'schedule_reminders', token});
      } else if (subTab === 'gamification') {
        setSettingsForcedAccordion({id: 'gamification_rewards', token});
      } else if (subTab === 'ai') {
        setSettingsForcedAccordion({id: 'ai_coach', token});
      } else if (subTab === 'appearance') {
        setSettingsForcedAccordion({id: 'appearance_performance', token});
      } else if (subTab === 'backup') {
        setSettingsForcedAccordion({id: 'data_backup', token});
      }
    }
  }, []);

  const handleFinishOnboarding = useCallback(
    (completed: boolean) => {
      setOnboardingOpen(false);
      try {
        localStorage.setItem(SPOTLIGHT_TOUR_STORAGE_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      if (!settings.onboardingCompleted) {
        handleUpdateSettings({...settings, onboardingCompleted: true});
      }
      if (completed) {
        setActiveTab('today');
        window.scrollTo({top: 0, behavior: settings.performanceMode ? 'auto' : 'smooth'});
      }
    },
    [settings, handleUpdateSettings]
  );

  // --- Multi-Horizon Goals Handlers ---
  const handleSaveGoal = useCallback(
    (goal: GoalItem) => {
      const exists = gamification.goals.some((g) => g.id === goal.id);
      const nextGoals = exists
        ? gamification.goals.map((g) => (g.id === goal.id ? goal : g))
        : [goal, ...gamification.goals];
      persistGamification({...gamification, goals: nextGoals});
      triggerHaptic(14, settings.hapticsEnabled);
      pushToast(
        exists ? 'هدف به‌روزرسانی شد' : 'هدف جدید ساخته شد',
        `«${goal.title}» در لیست اهداف ذخیره شد.`,
        'success'
      );
    },
    [gamification, persistGamification, settings.hapticsEnabled, pushToast]
  );

  const handleDeleteGoal = useCallback(
    (goalId: string) => {
      const target = gamification.goals.find((g) => g.id === goalId);
      const nextGoals = gamification.goals.filter((g) => g.id !== goalId);
      persistGamification({...gamification, goals: nextGoals});
      pushToast(
        'هدف حذف شد',
        target ? `«${target.title}» از لیست اهداف پاک شد.` : undefined,
        'info'
      );
    },
    [gamification, persistGamification, pushToast]
  );

  const handleToggleGoalMilestone = useCallback(
    (goalId: string, milestoneId: string) => {
      let toggledTo = false;
      const nextGoals = gamification.goals.map((g) => {
        if (g.id !== goalId) return g;
        return {
          ...g,
          milestones: g.milestones.map((m) => {
            if (m.id !== milestoneId) return m;
            toggledTo = !m.completed;
            return {...m, completed: toggledTo};
          }),
        };
      });
      persistGamification({...gamification, goals: nextGoals});
      playCheckSound(toggledTo, settings.soundEnabled);
      triggerHaptic(10, settings.hapticsEnabled);
    },
    [gamification, persistGamification, settings.soundEnabled, settings.hapticsEnabled]
  );

  const handleUpdateGoalStatus = useCallback(
    (goalId: string, status: GoalStatus) => {
      const nextGoals = gamification.goals.map((g) =>
        g.id === goalId
          ? {
              ...g,
              status,
              completedAt: status === 'completed' ? g.completedAt ?? Date.now() : g.completedAt,
            }
          : g
      );
      persistGamification({...gamification, goals: nextGoals});
      pushToast(
        status === 'archived'
          ? 'هدف بایگانی شد'
          : status === 'active'
          ? 'هدف دوباره فعال شد'
          : 'وضعیت هدف تغییر کرد',
        undefined,
        'info'
      );
    },
    [gamification, persistGamification, pushToast]
  );

  const handleCompleteGoal = useCallback(
    (goalId: string) => {
      const target = gamification.goals.find((g) => g.id === goalId);
      if (!target) return;

      const meta = GOAL_HORIZON_META[target.horizon];
      const shouldReward = !target.rewardClaimed;
      const nextGoals = gamification.goals.map((g) =>
        g.id === goalId
          ? {
              ...g,
              status: 'completed' as GoalStatus,
              completedAt: Date.now(),
              rewardClaimed: true,
            }
          : g
      );

      let nextGam: GamificationState = {...gamification, goals: nextGoals};
      if (shouldReward) {
        nextGam = applyRewardDelta(nextGam, meta.xpReward, meta.coinReward);
        if (meta.coinReward > 0 && settings.gamificationEnabled) {
          nextGam = {
            ...nextGam,
            coinHistory: appendCoinHistory(nextGam.coinHistory, {
              amount: meta.coinReward,
              status: 'spendable',
              category: 'goal',
              title: `تکمیل هدف: ${target.title}`,
              dateKey: todayKey,
            }),
          };
        }
      }
      persistGamification(nextGam);
      playCelebrationSound(settings.soundEnabled);
      triggerHaptic([30, 40, 60], settings.hapticsEnabled);

      if (shouldReward && settings.gamificationEnabled) {
        pushToast(
          `🎯 تبریک! هدف «${target.title}» تکمیل شد`,
          `پاداش ویژه ${meta.label}`,
          'reward',
          5600,
          {
            xp: meta.xpReward,
            coins: meta.coinReward,
            numeralSystem: settings.numeralSystem,
            placement: 'message',
          }
        );
      } else {
        pushToast(`هدف «${target.title}» تکمیل شد`, 'خسته نباشی قهرمان!', 'success');
      }
    },
    [
      gamification,
      applyRewardDelta,
      persistGamification,
      settings.soundEnabled,
      settings.hapticsEnabled,
      settings.gamificationEnabled,
      settings.numeralSystem,
      todayKey,
      pushToast,
    ]
  );

  // --- Uncompleted Task Diagnosis & Carry-Over Handlers ---
  const handleUpdateTaskReasons = useCallback(
    (taskId: string, reasons: string[]) => {
      const nextTasks = todayRecord.tasks.map((t) =>
        t.id === taskId ? {...t, missedReasons: reasons} : t
      );
      const nextRecord: DayRecord = {
        ...todayRecord,
        tasks: nextTasks,
        updatedAt: Date.now(),
      };
      persistDays({...days, [todayKey]: nextRecord});
    },
    [todayRecord, days, todayKey, persistDays]
  );

  const handleAddCustomMissedReason = useCallback(
    (reason: string) => {
      const clean = reason.trim();
      if (!clean) return;
      if (gamification.customMissedReasons.includes(clean)) return;
      persistGamification({
        ...gamification,
        customMissedReasons: [...gamification.customMissedReasons, clean],
      });
    },
    [gamification, persistGamification]
  );

  const handleCarryTaskToTomorrow = useCallback(
    (taskId: string) => {
      const target = todayRecord.tasks.find((t) => t.id === taskId);
      if (!target || target.carriedOverToTomorrow) return;

      const tomorrowKey = shiftDateKey(todayKey, 1);
      const tomorrowRec = days[tomorrowKey] ?? makeEmptyDayRecord(tomorrowKey);
      const carriedId = `carry_${todayKey}_${target.id}`;
      const alreadyExists = tomorrowRec.tasks.some((t) => t.id === carriedId);

      const clonedTask: TaskItem = {
        ...target,
        id: carriedId,
        completed: false,
        completedAt: undefined,
        awardedXp: undefined,
        awardedCoins: undefined,
        awardedSkillId: undefined,
        bossDamageDealt: undefined,
        missedReasons: undefined,
        carriedOverToTomorrow: undefined,
        carriedOverFrom: todayRecord.jalaliKey,
        originDateKey: target.originDateKey ?? todayKey,
        postponeCount: (target.postponeCount ?? 0) + 1,
        subtasks: target.subtasks.map((s) => ({
          ...s,
          completed: false,
          awardedXp: undefined,
          awardedCoins: undefined,
        })),
      };

      const nextToday: DayRecord = {
        ...todayRecord,
        tasks: todayRecord.tasks.map((t) =>
          t.id === taskId ? {...t, carriedOverToTomorrow: true} : t
        ),
        updatedAt: Date.now(),
      };

      const nextTomorrow: DayRecord = {
        ...tomorrowRec,
        tasks: alreadyExists ? tomorrowRec.tasks : [clonedTask, ...tomorrowRec.tasks],
        updatedAt: Date.now(),
      };

      persistDays({
        ...days,
        [todayKey]: nextToday,
        [tomorrowKey]: nextTomorrow,
      });
      triggerHaptic(14, settings.hapticsEnabled);
      pushToast(
        'کار به فردا منتقل شد',
        `«${target.title}» در برنامه فردا قرار گرفت.`,
        'success'
      );
    },
    [todayRecord, todayKey, days, persistDays, settings.hapticsEnabled, pushToast]
  );

  // --- Instant Bipolar Habits Handlers ---
  const handleSaveHabit = useCallback(
    (habit: InstantHabit) => {
      const exists = gamification.habits.some((h) => h.id === habit.id);
      const nextHabits = exists
        ? gamification.habits.map((h) => (h.id === habit.id ? habit : h))
        : [...gamification.habits, habit];
      persistGamification({...gamification, habits: nextHabits});
      triggerHaptic(14, settings.hapticsEnabled);
      pushToast(
        exists ? 'عادت لحظه‌ای ویرایش شد' : 'عادت لحظه‌ای جدید ساخته شد',
        `«${habit.title}» ذخیره شد.`,
        'success'
      );
    },
    [gamification, persistGamification, settings.hapticsEnabled, pushToast]
  );

  const handleDeleteHabit = useCallback(
    (habitId: string) => {
      const target = gamification.habits.find((h) => h.id === habitId);
      const nextHabits = gamification.habits.filter((h) => h.id !== habitId);
      persistGamification({...gamification, habits: nextHabits});
      pushToast(
        'عادت لحظه‌ای حذف شد',
        target ? `«${target.title}» پاک شد.` : undefined,
        'info'
      );
    },
    [gamification, persistGamification, pushToast]
  );

  const handleTriggerHabit = useCallback(
    (habitId: string, direction: 'pos' | 'neg') => {
      const curGam = gamificationRef.current;
      const curDays = daysRef.current;
      const curSettings = settingsRef.current;
      const curTodayKey = todayKeyRef.current;
      const curTodayRecord = curDays[curTodayKey] ?? makeEmptyDayRecord(curTodayKey);

      const habit = curGam.habits.find((h) => h.id === habitId);
      if (!habit) return;
      beginSoundAction();
      const num = curSettings.numeralSystem;
      const charClass = curGam.characterClass ?? 'warrior';
      const perfectDayBuffActive = curGam.perfectDayBuffDateKey === curTodayKey;

      const rawCalc = calculateHabitActionReward(habit, direction, {
        characterClass: charClass,
        isPerfectDayBuff: perfectDayBuffActive,
      });
      const awardedXp = curSettings.gamificationEnabled && direction === 'pos' ? rawCalc.xp : 0;
      const awardedCoins = curSettings.gamificationEnabled && direction === 'pos' ? rawCalc.coins : 0;
      const dealtBossDmg =
        curSettings.gamificationEnabled && direction === 'pos' ? rawCalc.bossDamage : 0;
      const dealtBossHeal =
        curSettings.gamificationEnabled && direction === 'neg' ? rawCalc.bossHeal : 0;

      const prevCounts = curTodayRecord.habitCounts?.[habitId] ?? {pos: 0, neg: 0};
      const nextCounts = {
        pos: prevCounts.pos + (direction === 'pos' ? 1 : 0),
        neg: prevCounts.neg + (direction === 'neg' ? 1 : 0),
      };
      const prevTapLog = curTodayRecord.habitTapLog?.[habitId] ?? [];
      const nextTapLog = [
        ...prevTapLog,
        {
          dir: direction,
          xp: awardedXp,
          coins: awardedCoins,
          bossDamage: dealtBossDmg,
          shieldPenalty: dealtBossHeal,
          skillId: habit.skillId,
        },
      ].slice(-60);

      const nextHabits = curGam.habits.map((h) =>
        h.id === habitId
          ? {
              ...h,
              score: Math.max(-50, Math.min(50, (h.score ?? 0) + (direction === 'pos' ? 1 : -1))),
            }
          : h
      );

      let nextGam: GamificationState = {...curGam, habits: nextHabits};

      if (direction === 'pos') {
        nextGam = applyRewardDelta(nextGam, awardedXp, awardedCoins, habit.skillId, 1, 0, 'pending');
        if (awardedCoins > 0 && curSettings.gamificationEnabled) {
          nextGam = {
            ...nextGam,
            coinHistory: appendCoinHistory(nextGam.coinHistory, {
              amount: awardedCoins,
              status: 'pending',
              category: 'habit',
              title: `عادت مثبت: ${habit.title}`,
              dateKey: curTodayKey,
            }),
          };
        }
        let bossPendingAdded = 0;
        if (dealtBossDmg > 0) {
          const bRes = applyParallelBossDamage(nextGam, 'habits', dealtBossDmg, curTodayKey, {
            isRevertibleSource: true,
          });
          nextGam = bRes.nextGam;
          bossPendingAdded = bRes.pendingDefeatCoinsAdded;
        }
        const nextRecord: DayRecord = {
          ...curTodayRecord,
          habitCounts: {
            ...(curTodayRecord.habitCounts ?? {}),
            [habitId]: nextCounts,
          },
          habitTapLog: {
            ...(curTodayRecord.habitTapLog ?? {}),
            [habitId]: nextTapLog,
          },
          earnedXp: (curTodayRecord.earnedXp ?? 0) + awardedXp,
          earnedCoins: (curTodayRecord.earnedCoins ?? 0) + awardedCoins + bossPendingAdded,
          pendingCoins: (curTodayRecord.pendingCoins ?? 0) + awardedCoins + bossPendingAdded,
          pendingBossDefeatCoins:
            (curTodayRecord.pendingBossDefeatCoins ?? 0) + bossPendingAdded,
          updatedAt: Date.now(),
        };
        const nextDays = {...curDays, [curTodayKey]: nextRecord};
        nextGam = {...nextGam, pendingCoins: computeTotalPendingCoinsFromDays(nextDays)};
        persistDays(nextDays);
        persistGamification(nextGam);
        scheduleAchievementEval('pending', curTodayKey, false);
        playCheckSound(true, curSettings.soundEnabled);
        triggerHaptic(rawCalc.isCrit ? [22, 30, 28] : 14, curSettings.hapticsEnabled);

        if (curSettings.gamificationEnabled) {
          pushToast(
            rawCalc.isCrit ? '⚡ ضربه بحرانی!' : 'عادت مثبت ثبت شد',
            undefined,
            'reward',
            rawCalc.isCrit ? 3200 : 2200,
            {
              xp: awardedXp,
              coins: awardedCoins,
              numeralSystem: num,
            }
          );
        } else {
          pushToast('عادت مثبت ثبت شد', undefined, 'success', 2000);
        }
      } else {
        const nextRecord: DayRecord = {
          ...curTodayRecord,
          habitCounts: {
            ...(curTodayRecord.habitCounts ?? {}),
            [habitId]: nextCounts,
          },
          habitTapLog: {
            ...(curTodayRecord.habitTapLog ?? {}),
            [habitId]: nextTapLog,
          },
          updatedAt: Date.now(),
        };
        const nextDays = {...curDays, [curTodayKey]: nextRecord};
        persistDays(nextDays);

        // Negative tap: heals Fatigue Giant directly (never breaks streak or deducts coins)
        if (curSettings.gamificationEnabled && dealtBossHeal > 0) {
          const healRes = healBossByMechanic(nextGam.bossState, 'habits', dealtBossHeal);
          nextGam = {...nextGam, bossState: healRes.nextBossState};
        }
        persistGamification(nextGam);
        triggerHaptic(12, curSettings.hapticsEnabled);
        pushToast('عادت منفی ثبت شد', undefined, 'info', 2200);
      }
    },
    [
      persistDays,
      persistGamification,
      applyRewardDelta,
      applyParallelBossDamage,
      scheduleAchievementEval,
      pushToast,
    ]
  );

  // Apply queued Android home-screen widget actions one-by-one against fresh React state
  useEffect(() => {
    if (!hydrated || nativeWidgetActionQueue.length === 0) return;
    const [nextAction, ...rest] = nativeWidgetActionQueue;
    setNativeWidgetActionQueue(rest);
    if (!nextAction || nextAction.dateKey !== todayKey) return;
    if (nextAction.type === 'toggle_task') {
      if (isTaskCompletedLocked(todayRecord, nextAction.id)) return;
      handleToggleTask(nextAction.id);
    } else if (nextAction.type === 'toggle_subtask' && nextAction.subtaskId) {
      const parentTask = todayRecord.tasks.find((t) => t.id === nextAction.id);
      const targetSub = parentTask?.subtasks.find((s) => s.id === nextAction.subtaskId);
      if (
        !parentTask ||
        !targetSub ||
        (targetSub.completed &&
          (isSubtaskCompletedLocked(todayRecord, nextAction.id, nextAction.subtaskId) ||
            (parentTask.completed && isTaskCompletedLocked(todayRecord, nextAction.id))))
      ) {
        return;
      }
      handleToggleSubtask(nextAction.id, nextAction.subtaskId);
    } else if (nextAction.type === 'toggle_routine') {
      if (isRoutineCompletedLocked(todayRecord, nextAction.id)) return;
      handleToggleRoutine(nextAction.id);
    } else if (nextAction.type === 'toggle_chelle') {
      if (isChelleCompletedLocked(todayRecord, nextAction.id)) return;
      handleToggleChelleToday(nextAction.id);
    } else if (nextAction.type === 'trigger_habit') {
      handleTriggerHabit(nextAction.id, nextAction.direction === 'neg' ? 'neg' : 'pos');
    }
  }, [
    hydrated,
    nativeWidgetActionQueue,
    todayKey,
    todayRecord,
    handleToggleTask,
    handleToggleSubtask,
    handleToggleRoutine,
    handleToggleChelleToday,
    handleTriggerHabit,
  ]);

  const handleUndoHabit = useCallback(
    (habitId: string, requestedDir?: 'pos' | 'neg') => {
      const curGam = gamificationRef.current;
      const curDays = daysRef.current;
      const curSettings = settingsRef.current;
      const curTodayKey = todayKeyRef.current;
      const curTodayRecord = curDays[curTodayKey] ?? makeEmptyDayRecord(curTodayKey);

      const habit = curGam.habits.find((h) => h.id === habitId);
      if (!habit) return;
      const prevCounts = curTodayRecord.habitCounts?.[habitId] ?? {pos: 0, neg: 0};
      const prevLog = [...(curTodayRecord.habitTapLog?.[habitId] ?? [])];
      const posFloor = getHabitLockedPosFloor(curTodayRecord, habitId);

      let targetDir: 'pos' | 'neg' | null = requestedDir ?? null;
      if (targetDir) {
        if (prevCounts[targetDir] <= 0) return;
        if (targetDir === 'pos' && prevCounts.pos <= posFloor) {
          pushToast('قفل شبانه فعال است', 'عادت‌های قبل گزارش قفل شده‌اند.', 'warning', 3200);
          return;
        }
      } else {
        for (let i = prevLog.length - 1; i >= 0; i--) {
          const dir = prevLog[i].dir;
          if (prevCounts[dir] > 0 && (dir === 'neg' || prevCounts.pos > posFloor)) {
            targetDir = dir;
            break;
          }
        }
        if (!targetDir) {
          if (prevCounts.pos > posFloor) targetDir = 'pos';
          else if (prevCounts.neg > 0) targetDir = 'neg';
          else {
            if (prevCounts.pos > 0 && prevCounts.pos <= posFloor) {
              pushToast('قفل شبانه فعال است', 'عادت‌های قبل گزارش قفل شده‌اند.', 'warning', 3200);
            }
            return;
          }
        }
      }

      // Pop the latest matching tap log entry if available
      let matchedEntry:
        | {
            dir: 'pos' | 'neg';
            xp: number;
            coins: number;
            bossDamage: number;
            shieldPenalty: number;
            skillId?: string;
          }
        | undefined;
      for (let i = prevLog.length - 1; i >= 0; i--) {
        if (prevLog[i].dir === targetDir) {
          matchedEntry = prevLog[i];
          prevLog.splice(i, 1);
          break;
        }
      }

      const fallbackXp =
        targetDir === 'pos'
          ? habit.difficulty === 'hard'
            ? 16
            : habit.difficulty === 'medium'
            ? 10
            : 6
          : 0;
      const fallbackCoins =
        targetDir === 'pos'
          ? habit.difficulty === 'hard'
            ? 10
            : habit.difficulty === 'medium'
            ? 6
            : 3
          : 0;
      const fallbackBossDmg =
        targetDir === 'pos'
          ? habit.difficulty === 'hard'
            ? 40
            : habit.difficulty === 'medium'
            ? 25
            : 15
          : 0;
      const fallbackHeal =
        targetDir === 'neg'
          ? habit.difficulty === 'hard'
            ? 40
            : habit.difficulty === 'medium'
            ? 25
            : 15
          : 0;

      const revXp = matchedEntry ? matchedEntry.xp : fallbackXp;
      const revCoins = matchedEntry ? matchedEntry.coins : fallbackCoins;
      const revBossDmg = matchedEntry ? matchedEntry.bossDamage : fallbackBossDmg;
      const revHeal = matchedEntry ? matchedEntry.shieldPenalty : fallbackHeal;
      const revSkillId = matchedEntry ? matchedEntry.skillId : habit.skillId;

      const nextCounts = {
        pos: Math.max(posFloor, prevCounts.pos - (targetDir === 'pos' ? 1 : 0)),
        neg: Math.max(0, prevCounts.neg - (targetDir === 'neg' ? 1 : 0)),
      };

      const nextHabits = curGam.habits.map((h) =>
        h.id === habitId
          ? {
              ...h,
              score: Math.max(
                -50,
                Math.min(50, (h.score ?? 0) + (targetDir === 'pos' ? -1 : 1))
              ),
            }
          : h
      );

      let nextGam: GamificationState = {...curGam, habits: nextHabits};

      if (targetDir === 'pos') {
        nextGam = applyRewardDelta(nextGam, -revXp, -revCoins, revSkillId, -1, 0, 'pending');
        if (revCoins > 0 && curSettings.gamificationEnabled) {
          nextGam = {
            ...nextGam,
            coinHistory: appendCoinHistory(nextGam.coinHistory, {
              amount: -revCoins,
              status: 'reverted',
              category: 'habit',
              title: `بازگشت عادت: ${habit.title}`,
              dateKey: curTodayKey,
            }),
          };
        }
        let bossPendingReverted = 0;
        if (revBossDmg > 0) {
          const totalPendingDefeats = Object.values(curDays).reduce(
            (s, d) => s + (d.pendingBossDefeatCoins ?? 0),
            0
          );
          const bRes = restoreParallelBossHp(nextGam, 'habits', revBossDmg, totalPendingDefeats, curTodayKey);
          nextGam = bRes.nextGam;
          bossPendingReverted = bRes.revertedDefeatCoins;
        }
        const nextRecord: DayRecord = {
          ...curTodayRecord,
          habitCounts: {
            ...(curTodayRecord.habitCounts ?? {}),
            [habitId]: nextCounts,
          },
          habitTapLog: {
            ...(curTodayRecord.habitTapLog ?? {}),
            [habitId]: prevLog,
          },
          earnedXp: Math.max(0, (curTodayRecord.earnedXp ?? 0) - revXp),
          earnedCoins: Math.max(0, (curTodayRecord.earnedCoins ?? 0) - revCoins),
          pendingCoins: Math.max(
            0,
            (curTodayRecord.pendingCoins ?? 0) - revCoins - bossPendingReverted
          ),
          pendingBossDefeatCoins: Math.max(
            0,
            (curTodayRecord.pendingBossDefeatCoins ?? 0) - bossPendingReverted
          ),
          updatedAt: Date.now(),
        };
        const nextDays = {...curDays, [curTodayKey]: nextRecord};
        nextGam = {...nextGam, pendingCoins: computeTotalPendingCoinsFromDays(nextDays)};
        persistDays(nextDays);
        persistGamification(nextGam);
        scheduleAchievementEval('pending', curTodayKey, true);
        triggerHaptic(10, curSettings.hapticsEnabled);
      } else {
        const nextRecord: DayRecord = {
          ...curTodayRecord,
          habitCounts: {
            ...(curTodayRecord.habitCounts ?? {}),
            [habitId]: nextCounts,
          },
          habitTapLog: {
            ...(curTodayRecord.habitTapLog ?? {}),
            [habitId]: prevLog,
          },
          updatedAt: Date.now(),
        };
        persistDays({...curDays, [curTodayKey]: nextRecord});
        if (curSettings.gamificationEnabled && revHeal > 0) {
          const undoRes = undoHealBossByMechanic(nextGam.bossState, 'habits', revHeal);
          nextGam = {...nextGam, bossState: undoRes.nextBossState};
        }
        persistGamification(nextGam);
        triggerHaptic(10, curSettings.hapticsEnabled);
      }
    },
    [
      persistDays,
      persistGamification,
      applyRewardDelta,
      restoreParallelBossHp,
      scheduleAchievementEval,
      pushToast,
    ]
  );

  // --- Quota Streak Freeze Toggle ---
  const handleToggleStreakFreeze = useCallback(
    (enabled: boolean) => {
      const normalized = normalizeStreakFreezeState(gamification.streakFreeze, todayKey);
      const num = settings.numeralSystem;

      if (enabled) {
        const alreadyUsedToday = normalized.usedDates.includes(todayKey);
        if (!alreadyUsedToday && normalized.usedDates.length >= normalized.monthlyQuota) {
          pushToast(
            'سهمیه فریز تمام شد',
            formatDigits(`حداکثر ${normalized.monthlyQuota} روز در ماه مجاز است.`, num),
            'info',
            3400
          );
          return;
        }
        const nextUsed = alreadyUsedToday
          ? normalized.usedDates
          : [...normalized.usedDates, todayKey];
        const remaining = Math.max(0, normalized.monthlyQuota - nextUsed.length);
        persistGamification({
          ...gamification,
          streakFreeze: {
            ...normalized,
            enabled: true,
            usedDates: nextUsed,
          },
        });
        triggerHaptic(14, settings.hapticsEnabled);
        pushToast(
          '🧊 فریز امروز فعال شد',
          formatDigits(`${remaining} سهمیه دیگر در این ماه باقی مانده.`, num),
          'success',
          3600
        );
      } else {
        const nextUsed = normalized.usedDates.filter((d) => d !== todayKey);
        persistGamification({
          ...gamification,
          streakFreeze: {
            ...normalized,
            enabled: false,
            usedDates: nextUsed,
          },
        });
        pushToast('فریز امروز غیرفعال شد', 'سهمیه به ماه برگشت.', 'info', 2600);
      }
    },
    [gamification, todayKey, settings.numeralSystem, settings.hapticsEnabled, persistGamification, pushToast]
  );

  // --- Morning Cron Recap Handlers (Yesterday Retroactive Check-Off & Carry-Over) ---
  const handleToggleYesterdayTask = useCallback(
    (taskId: string) => {
      const curDays = daysRef.current;
      const curGam = gamificationRef.current;
      const curSettings = settingsRef.current;
      const yesterdayKey = shiftDateKey(todayKeyRef.current, -1);
      const yRec = curDays[yesterdayKey];
      if (!yRec) return;
      const target = yRec.tasks.find((t) => t.id === taskId);
      if (!target) return;

      const toggledTo = !target.completed;
      if (!toggledTo && isTaskCompletedLocked(yRec, taskId)) {
        pushToast('قفل شبانه فعال است', 'این کار دیروز قفل شده است.', 'warning', 3200);
        return;
      }
      beginSoundAction();

      const charClass = curGam.characterClass ?? 'warrior';
      let deltaXp = 0;
      let deltaCoins = 0;
      let skillId = target.skillId;
      let highResDelta = 0;
      let bossDmgToDeal = 0;
      let bossHpToRestore = 0;

      const subXp = target.subtasks.reduce((s, x) => s + (x.awardedXp ?? 0), 0);
      const subCoins = target.subtasks.reduce((s, x) => s + (x.awardedCoins ?? 0), 0);

      if (toggledTo) {
        if (curSettings.gamificationEnabled) {
          const calc = calculateEnhancedTaskReward(target, yesterdayKey, {
            characterClass: charClass,
            isPerfectDayBuff: false,
            allowCrit: false,
          });
          deltaXp = Math.max(0, calc.xp - subXp);
          deltaCoins = Math.max(0, calc.coins - subCoins);
          if (target.resistance === 'high') highResDelta = 1;
          bossDmgToDeal = calculateBossDamage(target.difficulty ?? 'medium', false, charClass, 'task');
        }
      } else {
        deltaXp = -((target.awardedXp ?? 0) + subXp);
        deltaCoins = -((target.awardedCoins ?? 0) + subCoins);
        skillId = target.awardedSkillId ?? target.skillId;
        if (target.resistance === 'high' && ((target.awardedXp ?? 0) > 0 || subXp > 0)) {
          highResDelta = -1;
        }
        bossHpToRestore =
          target.bossDamageDealt ??
          calculateBossDamage(target.difficulty ?? 'medium', false, charClass, 'task');
      }

      let nextGam = applyRewardDelta(
        curGam,
        deltaXp,
        deltaCoins,
        skillId,
        toggledTo ? 1 : -1,
        highResDelta,
        'pending'
      );
      if (deltaCoins !== 0 && curSettings.gamificationEnabled) {
        nextGam = {
          ...nextGam,
          coinHistory: appendCoinHistory(nextGam.coinHistory, {
            amount: deltaCoins,
            status: deltaCoins > 0 ? 'pending' : 'reverted',
            category: 'task',
            title: deltaCoins > 0 ? target.title : `بازگشت تیک: ${target.title}`,
            dateKey: yesterdayKey,
          }),
        };
      }
      let bossPendingAdded = 0;
      let bossPendingReverted = 0;
      if (bossDmgToDeal > 0) {
        const bRes = applyParallelBossDamage(nextGam, 'tasks', bossDmgToDeal, yesterdayKey, {
          isRevertibleSource: true,
        });
        nextGam = bRes.nextGam;
        bossPendingAdded = bRes.pendingDefeatCoinsAdded;
      } else if (bossHpToRestore > 0) {
        const totalPendingDefeats = Object.values(curDays).reduce(
          (s, d) => s + (d.pendingBossDefeatCoins ?? 0),
          0
        );
        const bRes = restoreParallelBossHp(nextGam, 'tasks', bossHpToRestore, totalPendingDefeats, yesterdayKey);
        nextGam = bRes.nextGam;
        bossPendingReverted = bRes.revertedDefeatCoins;
      }

      const baseYRec: DayRecord = {
        ...yRec,
        tasks: yRec.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                completed: toggledTo,
                completedAt: toggledTo ? Date.now() : undefined,
                awardedXp: toggledTo && deltaXp > 0 ? deltaXp : undefined,
                awardedCoins: toggledTo && deltaCoins > 0 ? deltaCoins : undefined,
                awardedSkillId: toggledTo ? skillId : undefined,
                bossDamageDealt: toggledTo && bossDmgToDeal > 0 ? bossDmgToDeal : undefined,
                subtasks: t.subtasks.map((s) =>
                  toggledTo
                    ? {...s, completed: true}
                    : {...s, completed: false, awardedXp: undefined, awardedCoins: undefined}
                ),
              }
            : t
        ),
        earnedXp: Math.max(0, (yRec.earnedXp ?? 0) + deltaXp),
        earnedCoins: Math.max(0, (yRec.earnedCoins ?? 0) + deltaCoins + bossPendingAdded),
        pendingCoins: Math.max(
          0,
          (yRec.pendingCoins ?? 0) + deltaCoins + bossPendingAdded - bossPendingReverted
        ),
        pendingBossDefeatCoins: Math.max(
          0,
          (yRec.pendingBossDefeatCoins ?? 0) + bossPendingAdded - bossPendingReverted
        ),
        updatedAt: Date.now(),
      };

      const perf = reconcilePerfectDayState(baseYRec, nextGam, yesterdayKey, curDays);
      nextGam = perf.nextGam;
      const nextDays = {...curDays, [yesterdayKey]: perf.nextRecord};
      nextGam = {...nextGam, pendingCoins: computeTotalPendingCoinsFromDays(nextDays)};
      persistDays(nextDays);
      persistGamification(nextGam);
      scheduleAchievementEval('pending', yesterdayKey, !toggledTo);
      playCheckSound(toggledTo, curSettings.soundEnabled);
      triggerHaptic(12, curSettings.hapticsEnabled);
    },
    [
      persistDays,
      applyRewardDelta,
      applyParallelBossDamage,
      restoreParallelBossHp,
      reconcilePerfectDayState,
      scheduleAchievementEval,
      persistGamification,
      pushToast,
    ]
  );

  const handleToggleYesterdayRoutine = useCallback(
    (routineId: string) => {
      const curDays = daysRef.current;
      const curGam = gamificationRef.current;
      const curSettings = settingsRef.current;
      const curRoutines = routinesRef.current;
      const yesterdayKey = shiftDateKey(todayKeyRef.current, -1);
      const yRec = curDays[yesterdayKey];
      if (!yRec) return;
      const routine = curRoutines.find((r) => r.id === routineId);
      const prevVal = Boolean(yRec.routineCompletions?.[routineId]);
      const nextVal = !prevVal;
      if (!nextVal && isRoutineCompletedLocked(yRec, routineId)) {
        pushToast('قفل شبانه فعال است', 'این روتین دیروز قفل شده است.', 'warning', 3200);
        return;
      }
      beginSoundAction();

      const prevAward = yRec.routineAwards?.[routineId];
      const nextAwards = {...(yRec.routineAwards ?? {})};

      let deltaXp = 0;
      let deltaCoins = 0;
      let skillId = routine?.skillId;
      let highResDelta = 0;
      let bossDmgToDeal = 0;
      let bossHpToRestore = 0;
      const charClass = curGam.characterClass ?? 'warrior';
      const freezeDates = normalizeStreakFreezeState(curGam.streakFreeze, yesterdayKey).usedDates;

      if (nextVal) {
        if (curSettings.gamificationEnabled) {
          if (routine) {
            const streak = computeRoutineStreak(
              routine,
              curDays,
              yesterdayKey,
              curSettings.weeklyOffDays,
              freezeDates
            );
            const calc = calculateRoutineRewardWithDecay(routine, streak, {
              characterClass: charClass,
              isPerfectDayBuff: false,
            });
            deltaXp = calc.xp;
            deltaCoins = calc.coins;
          } else {
            deltaXp = 20;
            deltaCoins = 10;
          }
          bossDmgToDeal = calculateBossDamage(
            routine?.difficulty ?? 'easy',
            false,
            charClass,
            'routine'
          );
          nextAwards[routineId] = {xp: deltaXp, coins: deltaCoins, skillId, bossDamage: bossDmgToDeal};
          if (routine?.resistance === 'high') highResDelta = 1;
        }
      } else {
        deltaXp = -(prevAward?.xp ?? 0);
        deltaCoins = -(prevAward?.coins ?? 0);
        skillId = prevAward?.skillId ?? routine?.skillId;
        bossHpToRestore =
          prevAward?.bossDamage ??
          calculateBossDamage(routine?.difficulty ?? 'easy', false, charClass, 'routine');
        delete nextAwards[routineId];
        if (routine?.resistance === 'high' && (prevAward?.xp ?? 0) > 0) highResDelta = -1;
      }

      let nextGam = applyRewardDelta(
        curGam,
        deltaXp,
        deltaCoins,
        skillId,
        nextVal ? 1 : -1,
        highResDelta,
        'pending'
      );
      if (deltaCoins !== 0 && curSettings.gamificationEnabled) {
        nextGam = {
          ...nextGam,
          coinHistory: appendCoinHistory(nextGam.coinHistory, {
            amount: deltaCoins,
            status: deltaCoins > 0 ? 'pending' : 'reverted',
            category: 'routine',
            title:
              deltaCoins > 0
                ? `روتین: ${routine?.title ?? ''}`
                : `بازگشت روتین: ${routine?.title ?? ''}`,
            dateKey: yesterdayKey,
          }),
        };
      }
      let bossPendingAdded = 0;
      let bossPendingReverted = 0;
      if (bossDmgToDeal > 0) {
        const bRes = applyParallelBossDamage(nextGam, 'routines', bossDmgToDeal, yesterdayKey, {
          isRevertibleSource: true,
        });
        nextGam = bRes.nextGam;
        bossPendingAdded = bRes.pendingDefeatCoinsAdded;
      } else if (bossHpToRestore > 0) {
        const totalPendingDefeats = Object.values(curDays).reduce(
          (s, d) => s + (d.pendingBossDefeatCoins ?? 0),
          0
        );
        const bRes = restoreParallelBossHp(nextGam, 'routines', bossHpToRestore, totalPendingDefeats, yesterdayKey);
        nextGam = bRes.nextGam;
        bossPendingReverted = bRes.revertedDefeatCoins;
      }

      const baseYRec: DayRecord = {
        ...yRec,
        routineCompletions: {
          ...yRec.routineCompletions,
          [routineId]: nextVal,
        },
        routineAwards: nextAwards,
        earnedXp: Math.max(0, (yRec.earnedXp ?? 0) + deltaXp),
        earnedCoins: Math.max(0, (yRec.earnedCoins ?? 0) + deltaCoins + bossPendingAdded),
        pendingCoins: Math.max(
          0,
          (yRec.pendingCoins ?? 0) + deltaCoins + bossPendingAdded - bossPendingReverted
        ),
        pendingBossDefeatCoins: Math.max(
          0,
          (yRec.pendingBossDefeatCoins ?? 0) + bossPendingAdded - bossPendingReverted
        ),
        updatedAt: Date.now(),
      };
      const perf = reconcilePerfectDayState(baseYRec, nextGam, yesterdayKey, curDays);
      nextGam = perf.nextGam;
      const nextDays = {...curDays, [yesterdayKey]: perf.nextRecord};
      nextGam = {...nextGam, pendingCoins: computeTotalPendingCoinsFromDays(nextDays)};
      persistDays(nextDays);
      persistGamification(nextGam);
      scheduleAchievementEval('pending', yesterdayKey, !nextVal);
      playCheckSound(nextVal, curSettings.soundEnabled);
      triggerHaptic(12, curSettings.hapticsEnabled);
    },
    [
      persistDays,
      applyRewardDelta,
      applyParallelBossDamage,
      restoreParallelBossHp,
      reconcilePerfectDayState,
      scheduleAchievementEval,
      persistGamification,
      pushToast,
    ]
  );

  const handleCarryYesterdayTaskToToday = useCallback(
    (taskId: string) => {
      const yesterdayKey = shiftDateKey(todayKey, -1);
      const yRec = days[yesterdayKey];
      if (!yRec) return;
      const target = yRec.tasks.find((t) => t.id === taskId);
      if (!target || target.completed || target.carriedOverToTomorrow) return;

      const tRec = days[todayKey] ?? makeEmptyDayRecord(todayKey);
      const carriedId = `carry_${yesterdayKey}_${target.id}`;
      const alreadyExists = tRec.tasks.some((t) => t.id === carriedId);

      const cloned: TaskItem = {
        ...target,
        id: carriedId,
        completed: false,
        completedAt: undefined,
        awardedXp: undefined,
        awardedCoins: undefined,
        awardedSkillId: undefined,
        bossDamageDealt: undefined,
        missedReasons: undefined,
        carriedOverToTomorrow: undefined,
        carriedOverFrom: yRec.jalaliKey,
        originDateKey: target.originDateKey ?? yesterdayKey,
        postponeCount: (target.postponeCount ?? 0) + 1,
        subtasks: target.subtasks.map((s) => ({
          ...s,
          completed: false,
          awardedXp: undefined,
          awardedCoins: undefined,
        })),
      };

      const nextYRec: DayRecord = {
        ...yRec,
        tasks: yRec.tasks.map((t) =>
          t.id === taskId ? {...t, carriedOverToTomorrow: true} : t
        ),
        updatedAt: Date.now(),
      };
      const nextTRec: DayRecord = {
        ...tRec,
        tasks: alreadyExists ? tRec.tasks : [cloned, ...tRec.tasks],
        updatedAt: Date.now(),
      };
      persistDays({...days, [yesterdayKey]: nextYRec, [todayKey]: nextTRec});
      triggerHaptic(12, settings.hapticsEnabled);
      pushToast('به امروز منتقل شد', `«${target.title}» در برنامه امروز قرار گرفت.`, 'success', 2400);
    },
    [todayKey, days, persistDays, settings.hapticsEnabled, pushToast]
  );

  const handleCarryAllYesterdayIncompleteToToday = useCallback(() => {
    const yesterdayKey = shiftDateKey(todayKey, -1);
    const yRec = days[yesterdayKey];
    if (!yRec) return;
    const pending = yRec.tasks.filter((t) => !t.completed && !t.carriedOverToTomorrow);
    if (pending.length === 0) return;

    const tRec = days[todayKey] ?? makeEmptyDayRecord(todayKey);
    const existingIds = new Set(tRec.tasks.map((t) => t.id));
    const clonedList: TaskItem[] = pending
      .filter((t) => !existingIds.has(`carry_${yesterdayKey}_${t.id}`))
      .map((t) => ({
        ...t,
        id: `carry_${yesterdayKey}_${t.id}`,
        completed: false,
        completedAt: undefined,
        awardedXp: undefined,
        awardedCoins: undefined,
        awardedSkillId: undefined,
        bossDamageDealt: undefined,
        missedReasons: undefined,
        carriedOverToTomorrow: undefined,
        carriedOverFrom: yRec.jalaliKey,
        originDateKey: t.originDateKey ?? yesterdayKey,
        postponeCount: (t.postponeCount ?? 0) + 1,
        subtasks: t.subtasks.map((s) => ({
          ...s,
          completed: false,
          awardedXp: undefined,
          awardedCoins: undefined,
        })),
      }));

    const nextYRec: DayRecord = {
      ...yRec,
      tasks: yRec.tasks.map((t) =>
        !t.completed && !t.carriedOverToTomorrow ? {...t, carriedOverToTomorrow: true} : t
      ),
      updatedAt: Date.now(),
    };
    const nextTRec: DayRecord = {
      ...tRec,
      tasks: [...clonedList, ...tRec.tasks],
      updatedAt: Date.now(),
    };
    persistDays({...days, [yesterdayKey]: nextYRec, [todayKey]: nextTRec});
    triggerHaptic(16, settings.hapticsEnabled);
    pushToast(
      'همه کارهای باقیمانده منتقل شدند',
      formatDigits(`${clonedList.length} کار به لیست امروز اضافه شد.`, settings.numeralSystem),
      'success',
      3000
    );
  }, [todayKey, days, persistDays, settings.hapticsEnabled, settings.numeralSystem, pushToast]);

  const handleFinishMorningRecap = useCallback(() => {
    const yesterdayKey = shiftDateKey(todayKey, -1);
    setMorningRecapOpen(false);
    if ((daysRef.current[yesterdayKey]?.pendingCoins ?? 0) > 0) {
      handleSettlePendingDay(yesterdayKey);
    }
    let nextGam = evaluateYesterdayBossShield(yesterdayKey, daysRef.current, gamificationRef.current);
    nextGam = {
      ...nextGam,
      lastRecapClosedForDateKey: yesterdayKey,
    };
    persistGamification(nextGam);
    triggerHaptic(14, settings.hapticsEnabled);
  }, [todayKey, handleSettlePendingDay, evaluateYesterdayBossShield, persistGamification, settings.hapticsEnabled]);

  const handleUpdateRoutines = useCallback((next: RoutineItem[]) => {
    setRoutines(next);
    void saveRoutines(next);
  }, []);

  const handleExportBackup = useCallback(async (): Promise<BackupPayload> => {
    await flushPendingWritesNow();
    return createFullBackupPayload({
      days: daysRef.current,
      routines: routinesRef.current,
      settings,
      gamification: gamificationRef.current,
    });
  }, [settings]);

  const handleManualBackupNow = useCallback(async () => {
    const payload = await handleExportBackup();
    const res = await saveBackupFileSilently(payload);
    if (res.ok) {
      markAutoBackupDone(todayKey);
      const stamped: AppSettings = {...settings, lastAutoBackupAt: Date.now()};
      setSettings(stamped);
      saveSettingsImmediate(stamped);
      pushToast('پشتیبان ذخیره شد', res.location, 'success', 4000);
    } else {
      pushToast('ذخیره ناموفق بود', 'از «خروجی فایل JSON» استفاده کنید.', 'error');
    }
  }, [handleExportBackup, settings, todayKey, pushToast]);

  const handleImportBackup = useCallback(
    (payload: BackupPayload, mode: 'replace' | 'merge') => {
      const incomingDays = migrateDaysMap(payload.days ?? {});
      const incomingRoutines = migrateRoutines(payload.routines ?? []);
      const incomingGam = migrateGamificationState(payload.gamification);
      if (payload.aiCoachConfig && typeof payload.aiCoachConfig === 'object') {
        importAIConfigFromBackup(payload.aiCoachConfig);
        setAiConfig(loadAIConfig());
      }
      if (Array.isArray(payload.aiCoachConversations) && payload.aiCoachConversations.length > 0) {
        importAIConversationsFromBackup(payload.aiCoachConversations, mode);
      }
      if (payload.widgetPreferences || payload.extraPreferences) {
        importWidgetAndExtraPreferences(payload.widgetPreferences, payload.extraPreferences, mode);
      }
      if (Array.isArray(payload.voiceNotes)) {
        if (mode === 'replace') {
          void importVoiceNotes(payload.voiceNotes, 'replace');
        } else if (payload.voiceNotes.length > 0) {
          void importVoiceNotes(payload.voiceNotes, 'merge');
        }
      }

      if (mode === 'replace') {
        const nextSettings = mergeSettings(payload.settings);
        const reconciledGam: GamificationState = {
          ...incomingGam,
          pendingCoins: recomputeTotalPendingCoinsFromDays(incomingDays),
        };
        const nextLogicalKey = getLogicalTodayDate(
          nextSettings.dayStartHour,
          nextSettings.manualDateOffsetDays
        );
        daysRef.current = incomingDays;
        routinesRef.current = incomingRoutines;
        gamificationRef.current = reconciledGam;
        setDays(incomingDays);
        setRoutines(incomingRoutines);
        setSettings(nextSettings);
        setGamification(reconciledGam);
        setTodayKey(nextLogicalKey);
        saveDaysImmediate(incomingDays);
        saveRoutinesImmediate(incomingRoutines);
        saveSettingsImmediate(nextSettings);
        saveGamificationImmediate(reconciledGam);
        clearFiredRemindersForDay();
        resetOngoingNotificationSignature();

        const todayRec = incomingDays[nextLogicalKey] ?? makeEmptyDayRecord(nextLogicalKey);
        void syncNativeScheduledNotifications(
          nextLogicalKey,
          incomingDays,
          incomingRoutines,
          nextSettings.numeralSystem,
          nextSettings.dayStartHour,
          reconciledGam.chelles ?? [],
          reconciledGam.workouts ?? [],
          reconciledGam.customReminders ?? [],
          reconciledGam.futureDayPlans ?? {}
        );
        void syncPermanentPhoneNotification(
          nextLogicalKey,
          todayRec,
          incomingRoutines,
          reconciledGam.countdowns,
          nextSettings.permanentNotifMode,
          nextSettings.numeralSystem,
          true,
          reconciledGam.chelles ?? [],
          reconciledGam.workouts ?? [],
          reconciledGam.customReminders ?? []
        );
        void syncWidgetBridgeSnapshot(
          nextLogicalKey,
          todayRec,
          incomingDays,
          incomingRoutines,
          reconciledGam,
          nextSettings
        );
        pushToast('بازگردانی کامل انجام شد', 'تمام اطلاعات با فایل پشتیبان جایگزین شدند.', 'success');
      } else {
        const mergedDays: Record<string, DayRecord> = {...days};
        for (const [k, incoming] of Object.entries(incomingDays)) {
          const cur = mergedDays[k];
          if (!cur) {
            mergedDays[k] = incoming;
          } else {
            const existingTaskIds = new Set(cur.tasks.map((t) => t.id));
            const extraTasks = incoming.tasks.filter((t) => !existingTaskIds.has(t.id));
            const mergedTapLog: NonNullable<DayRecord['habitTapLog']> = {
              ...(incoming.habitTapLog ?? {}),
            };
            for (const [hId, logArr] of Object.entries(cur.habitTapLog ?? {})) {
              const incArr = mergedTapLog[hId] ?? [];
              mergedTapLog[hId] = cur.updatedAt >= incoming.updatedAt ? logArr : incArr;
            }
            const mergedHabitCounts: NonNullable<DayRecord['habitCounts']> = {
              ...(incoming.habitCounts ?? {}),
            };
            for (const [hId, cnt] of Object.entries(cur.habitCounts ?? {})) {
              const incCnt = mergedHabitCounts[hId];
              mergedHabitCounts[hId] = incCnt
                ? {
                    pos: Math.max(cnt.pos, incCnt.pos),
                    neg: Math.max(cnt.neg, incCnt.neg),
                  }
                : cnt;
            }
            const mergedHabitFloor: Record<string, number> = {
              ...(incoming.lockedHabitPosCounts ?? {}),
            };
            for (const [hId, fl] of Object.entries(cur.lockedHabitPosCounts ?? {})) {
              mergedHabitFloor[hId] = Math.max(mergedHabitFloor[hId] ?? 0, fl);
            }
            const mergedWorkoutEx: Record<string, string[]> = {
              ...(incoming.workoutExerciseCompletions ?? {}),
            };
            for (const [wId, exIds] of Object.entries(cur.workoutExerciseCompletions ?? {})) {
              mergedWorkoutEx[wId] = Array.from(new Set([...(mergedWorkoutEx[wId] ?? []), ...exIds]));
            }
            const mergedRef = (() => {
              const curNotes = getReflectionVoiceNotes(cur.reflection);
              const incNotes = getReflectionVoiceNotes(incoming.reflection);
              const noteMap = new Map<string, VoiceNoteAttachment>();
              for (const vn of [...curNotes, ...incNotes]) {
                if (vn.id && !noteMap.has(vn.id)) noteMap.set(vn.id, vn);
              }
              const mergedNotes = Array.from(noteMap.values());
              const baseRef = !cur.reflection.savedAt
                ? incoming.reflection
                : !incoming.reflection.savedAt
                ? cur.reflection
                : cur.reflection;
              if (mergedNotes.length === 0) return baseRef;
              const primary = mergedNotes[0];
              return normalizeReflection({
                ...baseRef,
                voiceNotes: mergedNotes,
                voiceNoteId: primary.id,
                voiceNoteDurationSec: primary.durationSec,
                voiceNoteMimeType: primary.mimeType,
                voiceNoteCreatedAt: primary.createdAt,
              });
            })();
            const curPending = cur.pendingCoins ?? 0;
            const incPending = incoming.pendingCoins ?? 0;
            const pickedPending = Math.max(curPending, incPending);

            mergedDays[k] = {
              ...cur,
              tasks: [...cur.tasks, ...extraTasks],
              routineCompletions: {
                ...incoming.routineCompletions,
                ...cur.routineCompletions,
              },
              routineAwards: {
                ...(incoming.routineAwards ?? {}),
                ...(cur.routineAwards ?? {}),
              },
              chelleCompletions: {
                ...(incoming.chelleCompletions ?? {}),
                ...(cur.chelleCompletions ?? {}),
              },
              chelleAwards: {
                ...(incoming.chelleAwards ?? {}),
                ...(cur.chelleAwards ?? {}),
              },
              workoutCompletions: {
                ...(incoming.workoutCompletions ?? {}),
                ...(cur.workoutCompletions ?? {}),
              },
              workoutAwards: {
                ...(incoming.workoutAwards ?? {}),
                ...(cur.workoutAwards ?? {}),
              },
              workoutExerciseCompletions:
                Object.keys(mergedWorkoutEx).length > 0 ? mergedWorkoutEx : undefined,
              habitCounts: mergedHabitCounts,
              habitTapLog: Object.keys(mergedTapLog).length > 0 ? mergedTapLog : undefined,
              reflection: mergedRef,
              reflectionAwarded: cur.reflectionAwarded ?? incoming.reflectionAwarded,
              reflectionBossDamage:
                cur.reflectionBossDamage !== undefined || incoming.reflectionBossDamage !== undefined
                  ? Math.max(cur.reflectionBossDamage ?? 0, incoming.reflectionBossDamage ?? 0)
                  : undefined,
              earnedXp: Math.max(cur.earnedXp ?? 0, incoming.earnedXp ?? 0),
              earnedCoins: Math.max(cur.earnedCoins ?? 0, incoming.earnedCoins ?? 0),
              pendingCoins: pickedPending > 0 ? pickedPending : undefined,
              settledCoins:
                (cur.settledCoins ?? 0) + (incoming.settledCoins ?? 0) > 0
                  ? Math.max(cur.settledCoins ?? 0, incoming.settledCoins ?? 0)
                  : undefined,
              pendingBossDefeatCoins:
                Math.max(cur.pendingBossDefeatCoins ?? 0, incoming.pendingBossDefeatCoins ?? 0) ||
                undefined,
              focusMinutes: Math.max(cur.focusMinutes ?? 0, incoming.focusMinutes ?? 0),
              dailyScore: cur.dailyScore ?? incoming.dailyScore,
              perfectDayBonusAwarded: Boolean(
                cur.perfectDayBonusAwarded || incoming.perfectDayBonusAwarded
              ),
              perfectDaySettled: Boolean(cur.perfectDaySettled || incoming.perfectDaySettled),
              perfectDayBossDamage:
                cur.perfectDayBossDamage ?? incoming.perfectDayBossDamage,
              reflectionLockedAt:
                cur.reflectionLockedAt && incoming.reflectionLockedAt
                  ? Math.max(cur.reflectionLockedAt, incoming.reflectionLockedAt)
                  : cur.reflectionLockedAt ?? incoming.reflectionLockedAt,
              lockedCompletedTaskIds: Array.from(
                new Set([
                  ...(cur.lockedCompletedTaskIds ?? []),
                  ...(incoming.lockedCompletedTaskIds ?? []),
                ])
              ),
              lockedCompletedSubtaskKeys: Array.from(
                new Set([
                  ...(cur.lockedCompletedSubtaskKeys ?? []),
                  ...(incoming.lockedCompletedSubtaskKeys ?? []),
                ])
              ),
              lockedCompletedRoutineIds: Array.from(
                new Set([
                  ...(cur.lockedCompletedRoutineIds ?? []),
                  ...(incoming.lockedCompletedRoutineIds ?? []),
                ])
              ),
              lockedCompletedChelleIds: Array.from(
                new Set([
                  ...(cur.lockedCompletedChelleIds ?? []),
                  ...(incoming.lockedCompletedChelleIds ?? []),
                ])
              ),
              lockedCompletedWorkoutIds: Array.from(
                new Set([
                  ...(cur.lockedCompletedWorkoutIds ?? []),
                  ...(incoming.lockedCompletedWorkoutIds ?? []),
                ])
              ),
              lockedHabitPosCounts:
                Object.keys(mergedHabitFloor).length > 0 ? mergedHabitFloor : undefined,
              updatedAt: Math.max(cur.updatedAt, incoming.updatedAt),
            };
          }
        }
        const existingRoutineIds = new Set(routines.map((r) => r.id));
        const mergedRoutines = [
          ...routines,
          ...incomingRoutines.filter((r) => !existingRoutineIds.has(r.id)),
        ].map((r, i) => ({...r, order: i}));

        const mergedSavedBossHp: Record<string, number> = {
          ...(incomingGam.bossState.savedBossHp ?? {}),
        };
        for (const [bId, hp] of Object.entries(gamification.bossState.savedBossHp ?? {})) {
          if (typeof hp === 'number' && Number.isFinite(hp) && hp > 0) {
            mergedSavedBossHp[bId] =
              typeof mergedSavedBossHp[bId] === 'number'
                ? Math.min(mergedSavedBossHp[bId], hp)
                : hp;
          }
        }
        const mergedDefeatedBossIds = Array.from(
          new Set([
            ...gamification.bossState.defeatedBossIds,
            ...incomingGam.bossState.defeatedBossIds,
          ])
        );
        for (const defId of mergedDefeatedBossIds) {
          delete mergedSavedBossHp[defId];
        }

        const mergedLockedDefeatedCounts: Record<string, number> = {
          ...(incomingGam.bossState.lockedDefeatedCounts ?? {}),
        };
        for (const [bId, cnt] of Object.entries(gamification.bossState.lockedDefeatedCounts ?? {})) {
          mergedLockedDefeatedCounts[bId] = Math.max(mergedLockedDefeatedCounts[bId] ?? 0, cnt);
        }

        const mergedGam: GamificationState = payload.gamification
          ? {
              totalXp: Math.max(gamification.totalXp, incomingGam.totalXp),
              coins: Math.max(gamification.coins, incomingGam.coins),
              pendingCoins: recomputeTotalPendingCoinsFromDays(mergedDays),
              skills: [
                ...gamification.skills,
                ...incomingGam.skills.filter(
                  (s) => !gamification.skills.some((ex) => ex.id === s.id)
                ),
              ],
              shopItems: [
                ...gamification.shopItems,
                ...incomingGam.shopItems.filter(
                  (s) => !gamification.shopItems.some((ex) => ex.id === s.id)
                ),
              ],
              lootBoxes: [
                ...gamification.lootBoxes,
                ...incomingGam.lootBoxes.filter(
                  (b) => !gamification.lootBoxes.some((ex) => ex.id === b.id)
                ),
              ],
              purchases: [
                ...gamification.purchases,
                ...incomingGam.purchases.filter(
                  (p) => !gamification.purchases.some((ex) => ex.id === p.id)
                ),
              ].sort((a, b) => b.purchasedAt - a.purchasedAt),
              countdowns: [
                ...gamification.countdowns,
                ...incomingGam.countdowns.filter(
                  (c) => !gamification.countdowns.some((ex) => ex.id === c.id)
                ),
              ],
              customReminders: [
                ...(gamification.customReminders ?? []),
                ...(incomingGam.customReminders ?? []).filter(
                  (r) => !(gamification.customReminders ?? []).some((ex) => ex.id === r.id)
                ),
              ],
              futureDayPlans: {
                ...(incomingGam.futureDayPlans ?? {}),
                ...(gamification.futureDayPlans ?? {}),
              },
              mediaLists: [
                ...(gamification.mediaLists ?? []),
                ...(incomingGam.mediaLists ?? []).filter(
                  (m) => !(gamification.mediaLists ?? []).some((ex) => ex.id === m.id)
                ),
              ].sort((a, b) => b.updatedAt - a.updatedAt),
              freeNoteTopics: [
                ...(gamification.freeNoteTopics ?? []),
                ...(incomingGam.freeNoteTopics ?? []).filter(
                  (n) => !(gamification.freeNoteTopics ?? []).some((ex) => ex.id === n.id)
                ),
              ].sort((a, b) => b.updatedAt - a.updatedAt),
              wheelDimensions: [
                ...(gamification.wheelDimensions ?? []),
                ...(incomingGam.wheelDimensions ?? []).filter(
                  (w) => !(gamification.wheelDimensions ?? []).some((ex) => ex.id === w.id)
                ),
              ],
              monthlyReviews: {
                ...(incomingGam.monthlyReviews ?? {}),
                ...(gamification.monthlyReviews ?? {}),
              },
              presets: [
                ...gamification.presets,
                ...incomingGam.presets.filter(
                  (p) => !gamification.presets.some((ex) => ex.id === p.id)
                ),
              ],
              focusSessions: [
                ...gamification.focusSessions,
                ...incomingGam.focusSessions.filter(
                  (f) => !gamification.focusSessions.some((ex) => ex.id === f.id)
                ),
              ].sort((a, b) => b.completedAt - a.completedAt),
              unlockedAchievements: {
                ...incomingGam.unlockedAchievements,
                ...gamification.unlockedAchievements,
              },
              pendingAchievementCoins: (() => {
                const merged = {
                  ...(incomingGam.pendingAchievementCoins ?? {}),
                  ...(gamification.pendingAchievementCoins ?? {}),
                };
                return Object.keys(merged).length > 0 ? merged : undefined;
              })(),
              coinHistory: [
                ...(gamification.coinHistory ?? []),
                ...(incomingGam.coinHistory ?? []).filter(
                  (tx) => !(gamification.coinHistory ?? []).some((ex) => ex.id === tx.id)
                ),
              ]
                .sort((a, b) => b.timestamp - a.timestamp)
                .slice(0, 500),
              customAchievements: [
                ...gamification.customAchievements,
                ...incomingGam.customAchievements.filter(
                  (a) => !gamification.customAchievements.some((ex) => ex.id === a.id)
                ),
              ],
              goals: [
                ...gamification.goals,
                ...incomingGam.goals.filter(
                  (g) => !gamification.goals.some((ex) => ex.id === g.id)
                ),
              ],
              habits: [
                ...gamification.habits,
                ...incomingGam.habits.filter(
                  (h) => !gamification.habits.some((ex) => ex.id === h.id)
                ),
              ],
              workouts: [
                ...(gamification.workouts ?? []),
                ...(incomingGam.workouts ?? []).filter(
                  (w) => !(gamification.workouts ?? []).some((ex) => ex.id === w.id)
                ),
              ].map((w, idx) => ({...w, order: idx})),
              customMissedReasons: Array.from(
                new Set([
                  ...gamification.customMissedReasons,
                  ...incomingGam.customMissedReasons,
                ])
              ),
              highResistanceDoneCount: Math.max(
                gamification.highResistanceDoneCount,
                incomingGam.highResistanceDoneCount
              ),
              characterClass: gamification.characterClass || incomingGam.characterClass,
              bossState: {
                ...(gamification.bossState.activeBossId
                  ? gamification.bossState
                  : incomingGam.bossState),
                defeatedBossIds: mergedDefeatedBossIds,
                lockedDefeatedCounts:
                  Object.keys(mergedLockedDefeatedCounts).length > 0
                    ? mergedLockedDefeatedCounts
                    : undefined,
                defeatedHistory: [
                  ...gamification.bossState.defeatedHistory,
                  ...incomingGam.bossState.defeatedHistory.filter(
                    (d) => !gamification.bossState.defeatedHistory.some((ex) => ex.id === d.id)
                  ),
                ].sort((a, b) => b.defeatedAt - a.defeatedAt),
                totalDamageDealt: Math.max(
                  gamification.bossState.totalDamageDealt,
                  incomingGam.bossState.totalDamageDealt
                ),
                savedBossHp:
                  Object.keys(mergedSavedBossHp).length > 0 ? mergedSavedBossHp : undefined,
                bossProgress: (() => {
                  const curP = normalizeBossProgress(gamification.bossState);
                  const incP = normalizeBossProgress(incomingGam.bossState);
                  const out: Record<string, SingleBossProgress> = {};
                  for (const b of BOSS_CATALOG) {
                    const c = curP[b.id];
                    const n = incP[b.id];
                    const chosen =
                      n.level > c.level
                        ? n
                        : c.level > n.level
                        ? c
                        : n.currentHp < c.currentHp
                        ? n
                        : c;
                    out[b.id] = {
                      ...chosen,
                      defeatedCount: Math.max(c.defeatedCount, n.defeatedCount),
                      totalDamageDealt: Math.max(c.totalDamageDealt, n.totalDamageDealt),
                    };
                  }
                  return out;
                })(),
              },
              streakFreeze: {
                ...gamification.streakFreeze,
                usedDates: Array.from(
                  new Set([
                    ...gamification.streakFreeze.usedDates,
                    ...incomingGam.streakFreeze.usedDates,
                  ])
                ),
              },
              perfectDayBuffDateKey:
                gamification.perfectDayBuffDateKey ?? incomingGam.perfectDayBuffDateKey,
              lastRecapClosedForDateKey:
                gamification.lastRecapClosedForDateKey ?? incomingGam.lastRecapClosedForDateKey,
              profile: {
                ...gamification.profile,
                ownedIds: Array.from(
                  new Set([
                    ...gamification.profile.ownedIds,
                    ...incomingGam.profile.ownedIds,
                  ])
                ),
              },
              cardCollection: (() => {
                const curCC = normalizeCardCollectionState(
                  gamification.cardCollection,
                  gamification.profile.ownedIds
                );
                const incCC = normalizeCardCollectionState(
                  incomingGam.cardCollection,
                  incomingGam.profile.ownedIds
                );
                const mergedCardIds = Array.from(
                  new Set([
                    ...curCC.collectedCardIds,
                    ...incCC.collectedCardIds,
                    ...gamification.profile.ownedIds,
                    ...incomingGam.profile.ownedIds,
                  ])
                );
                const mergedHistory = [
                  ...curCC.drawHistory,
                  ...incCC.drawHistory.filter(
                    (h) => !curCC.drawHistory.some((ex) => ex.id === h.id)
                  ),
                ]
                  .sort((a, b) => b.drawnAt - a.drawnAt)
                  .slice(0, 120);
                return normalizeCardCollectionState(
                  {
                    collectedCardIds: mergedCardIds,
                    drawTickets: 0,
                    stardust: 0,
                    pityCounter: Math.max(curCC.pityCounter, incCC.pityCounter),
                    claimedSetBonusIds: Array.from(
                      new Set([...curCC.claimedSetBonusIds, ...incCC.claimedSetBonusIds])
                    ),
                    claimedMilestoneIds: Array.from(
                      new Set([
                        ...(curCC.claimedMilestoneIds ?? []),
                        ...(incCC.claimedMilestoneIds ?? []),
                      ])
                    ),
                    drawHistory: mergedHistory,
                    idempotencyKeys: Array.from(
                      new Set([...curCC.idempotencyKeys, ...incCC.idempotencyKeys])
                    ).slice(0, 60),
                    config:
                      incCC.config.updatedAt > curCC.config.updatedAt
                        ? incCC.config
                        : curCC.config,
                  },
                  mergedCardIds
                );
              })(),
              chelles: (() => {
                const curList = gamification.chelles ?? [];
                const incList = incomingGam.chelles ?? [];
                const byId = new Map<string, ChelleItem>();
                for (const c of curList) byId.set(c.id, c);
                for (const c of incList) {
                  const ex = byId.get(c.id);
                  if (!ex) {
                    byId.set(c.id, c);
                  } else {
                    byId.set(c.id, {
                      ...ex,
                      completedDates: Array.from(
                        new Set([...ex.completedDates, ...c.completedDates])
                      ).sort(),
                      bestStreak: Math.max(ex.bestStreak || 0, c.bestStreak || 0),
                      completedCycles: Math.max(ex.completedCycles || 0, c.completedCycles || 0),
                    });
                  }
                }
                return Array.from(byId.values()).map((c, idx) => ({...c, order: idx}));
              })(),
            }
          : {
              ...gamification,
              pendingCoins: recomputeTotalPendingCoinsFromDays(mergedDays),
            };

        daysRef.current = mergedDays;
        routinesRef.current = mergedRoutines;
        gamificationRef.current = mergedGam;
        setDays(mergedDays);
        setRoutines(mergedRoutines);
        setGamification(mergedGam);
        saveDaysImmediate(mergedDays);
        saveRoutinesImmediate(mergedRoutines);
        saveGamificationImmediate(mergedGam);
        clearFiredRemindersForDay();
        resetOngoingNotificationSignature();

        const todayRec = mergedDays[todayKey] ?? makeEmptyDayRecord(todayKey);
        void syncNativeScheduledNotifications(
          todayKey,
          mergedDays,
          mergedRoutines,
          settings.numeralSystem,
          settings.dayStartHour,
          mergedGam.chelles ?? [],
          mergedGam.workouts ?? [],
          mergedGam.customReminders ?? [],
          mergedGam.futureDayPlans ?? {}
        );
        void syncPermanentPhoneNotification(
          todayKey,
          todayRec,
          mergedRoutines,
          mergedGam.countdowns,
          settings.permanentNotifMode,
          settings.numeralSystem,
          true,
          mergedGam.chelles ?? [],
          mergedGam.workouts ?? [],
          mergedGam.customReminders ?? []
        );
        void syncWidgetBridgeSnapshot(
          todayKey,
          todayRec,
          mergedDays,
          mergedRoutines,
          mergedGam,
          settings
        );
        pushToast('ادغام انجام شد', 'تمام داده‌ها و یادداشت‌ها ادغام شدند.', 'success');
      }
    },
    [days, routines, gamification, todayKey, settings, pushToast]
  );

  const handleClearAllData = useCallback(() => {
    void clearAllOfflineData();
    void clearAllVoiceNotes();
    clearAIConfigAndHistory();
    clearFiredRemindersForDay();
    resetOngoingNotificationSignature();
    const freshGam = createDefaultGamificationState();
    const freshKey = getLogicalTodayDate(
      DEFAULT_APP_SETTINGS.dayStartHour,
      DEFAULT_APP_SETTINGS.manualDateOffsetDays
    );
    daysRef.current = {};
    routinesRef.current = [];
    gamificationRef.current = freshGam;
    setDays({});
    setRoutines([]);
    setSettings(DEFAULT_APP_SETTINGS);
    setGamification(freshGam);
    setTodayKey(freshKey);
    setAiConfig({...DEFAULT_AI_COACH_CONFIG, privacy: {...DEFAULT_AI_COACH_CONFIG.privacy}});
    setAiCoachOpen(false);
    setIsLocked(false);
    setActiveTab('plan');
    pushToast('داده‌ها پاکسازی شدند', 'برنامه به حالت اولیه بازگشت.', 'info');
  }, [pushToast]);

  const handleUpdateAIConfig = useCallback((next: AICoachConfig) => {
    setAiConfig(next);
    saveAIConfig(next);
  }, []);

  // --- Comprehensive AI Coach Action Engine (100% Atomic, Immediate localStorage Flush & Notification Sync) ---
  const handleExecuteAIAction = useCallback(
    (action: AIProposedAction): AIActionExecutionResult => {
      try {
        beginSoundAction();
        const p =
          action.payload && typeof action.payload === 'object' && !Array.isArray(action.payload)
            ? action.payload
            : {};
        const curDays = daysRef.current;
        const curRoutines = routinesRef.current;
        const curGam = gamificationRef.current;
        const num = settings.numeralSystem;

        const syncNotificationsNow = (
          nextDays: Record<string, DayRecord>,
          nextRoutines: RoutineItem[],
          nextGam: GamificationState
        ) => {
          const nextTodayRec = nextDays[todayKey] ?? makeEmptyDayRecord(todayKey);
          void syncPermanentPhoneNotification(
            todayKey,
            nextTodayRec,
            nextRoutines,
            nextGam.countdowns,
            settings.permanentNotifMode,
            settings.numeralSystem,
            false,
            nextGam.chelles ?? [],
            nextGam.workouts ?? [],
            nextGam.customReminders ?? []
          );
          void syncNativeScheduledNotifications(
            todayKey,
            nextDays,
            nextRoutines,
            settings.numeralSystem,
            settings.dayStartHour,
            nextGam.chelles ?? [],
            nextGam.workouts ?? [],
            nextGam.customReminders ?? [],
            nextGam.futureDayPlans ?? {}
          );
        };

        const commitDays = (next: Record<string, DayRecord>) => {
          daysRef.current = next;
          setDays(next);
          saveDaysImmediate(next);
          syncNotificationsNow(next, routinesRef.current, gamificationRef.current);
        };
        const commitGam = (next: GamificationState) => {
          gamificationRef.current = next;
          setGamification(next);
          saveGamificationImmediate(next);
          syncNotificationsNow(daysRef.current, routinesRef.current, next);
        };
        const commitRoutines = (next: RoutineItem[]) => {
          routinesRef.current = next;
          setRoutines(next);
          saveRoutinesImmediate(next);
          syncNotificationsNow(daysRef.current, next, gamificationRef.current);
        };

        const pickString = (obj: Record<string, unknown>, keys: string[]): string => {
          for (const k of keys) {
            const val = obj[k];
            if (typeof val === 'string' && val.trim().length > 0) {
              return val.trim();
            }
          }
          return '';
        };

        const extractStringList = (raw: unknown, maxLen = 20): string[] => {
          if (!Array.isArray(raw)) return [];
          const out: string[] = [];
          for (const item of raw) {
            if (typeof item === 'string' && item.trim()) {
              out.push(item.trim());
            } else if (item && typeof item === 'object') {
              const rec = item as Record<string, unknown>;
              const txt = pickString(rec, ['title', 'name', 'text', 'label']);
              if (txt) out.push(txt);
            }
            if (out.length >= maxLen) break;
          }
          return out;
        };

        const normalizePriority = (raw: unknown): TaskPriority | undefined => {
          if (typeof raw !== 'string') return undefined;
          const v = raw.trim().toLowerCase();
          if (ALLOWED_PRIORITIES.includes(v as TaskPriority)) return v as TaskPriority;
          if (v === 'high' || v === 'critical' || v === 'urgent-important' || v.includes('فوری و مهم')) {
            return 'urgent_important';
          }
          if (v === 'medium' || v === 'مهم') return 'important';
          if (v === 'فوری') return 'urgent';
          if (v === 'low' || v === 'عادی' || v === 'معمولی') return 'normal';
          return undefined;
        };

        const normalizeDifficulty = (raw: unknown): TaskDifficulty | undefined => {
          if (typeof raw !== 'string') return undefined;
          const v = raw.trim().toLowerCase();
          if (ALLOWED_DIFFICULTIES.includes(v as TaskDifficulty)) return v as TaskDifficulty;
          if (v === 'آسان' || v === 'ساده' || v === 'low') return 'easy';
          if (v === 'سخت' || v === 'دشوار' || v === 'high') return 'hard';
          if (v === 'متوسط' || v === 'normal') return 'medium';
          return undefined;
        };

        const normalizeResistance = (raw: unknown): MentalResistance | undefined => {
          if (typeof raw !== 'string') return undefined;
          const v = raw.trim().toLowerCase();
          if (ALLOWED_RESISTANCES.includes(v as MentalResistance)) return v as MentalResistance;
          if (v === 'ندارد' || v === 'کم' || v === 'low') return 'none';
          if (v === 'متوسط') return 'medium';
          if (v === 'زیاد' || v === 'بالا') return 'high';
          return undefined;
        };

        const resolveSkillId = (payloadObj: Record<string, unknown>): string | undefined => {
          const raw = pickString(payloadObj, ['skillId', 'skill_id', 'skill', 'skillName']);
          if (!raw) return undefined;
          const byId = curGam.skills.find((s) => s.id === raw);
          if (byId) return byId.id;
          const lower = raw.toLowerCase();
          const byName = curGam.skills.find((s) => s.name.trim().toLowerCase() === lower);
          return byName?.id;
        };

        const resolveGoalId = (payloadObj: Record<string, unknown>): string | undefined => {
          const raw = pickString(payloadObj, ['goalId', 'goal_id', 'goal', 'goalTitle']);
          if (!raw) return undefined;
          const byId = curGam.goals.find((g) => g.id === raw);
          if (byId) return byId.id;
          const lower = raw.toLowerCase();
          const byTitle = curGam.goals.find((g) => g.title.trim().toLowerCase() === lower);
          return byTitle?.id;
        };

        const buildSafeSchedule = (payloadObj: Record<string, unknown>) => {
          const base = createDefaultSchedule(settings.defaultNotifyMinutes);
          const nested =
            payloadObj.schedule &&
            typeof payloadObj.schedule === 'object' &&
            !Array.isArray(payloadObj.schedule)
              ? (payloadObj.schedule as Record<string, unknown>)
              : {};

          const startTime = normalizeTime24(
            payloadObj.startTime ??
              payloadObj.start_time ??
              payloadObj.time ??
              nested.startTime ??
              nested.start_time
          );
          const endTime = normalizeTime24(
            payloadObj.endTime ?? payloadObj.end_time ?? nested.endTime ?? nested.end_time
          );
          const rawMode =
            payloadObj.scheduleMode ?? payloadObj.schedule_mode ?? nested.mode ?? nested.scheduleMode;

          let mode: ScheduleMode = 'none';
          if (rawMode === 'range' && startTime) {
            mode = 'range';
          } else if (rawMode === 'exact' && startTime) {
            mode = 'exact';
          } else if (startTime && endTime) {
            mode = 'range';
          } else if (startTime) {
            mode = 'exact';
          }

          return {
            ...base,
            mode,
            startTime: startTime ?? base.startTime,
            endTime: endTime ?? base.endTime,
          };
        };

        const findTaskLocation = (taskIdOrTitle: string, preferredDateKey?: string) => {
          const target = taskIdOrTitle.trim();
          if (!target) return null;
          if (preferredDateKey && curDays[preferredDateKey]) {
            const byId = curDays[preferredDateKey].tasks.find((t) => t.id === target);
            if (byId) return {dateKey: preferredDateKey, task: byId};
          }
          for (const [dk, rec] of Object.entries(curDays)) {
            const byId = rec.tasks.find((t) => t.id === target);
            if (byId) return {dateKey: dk, task: byId};
          }
          // Fallback: match by exact/trimmed title if LLM passed title instead of ID
          const lower = target.toLowerCase();
          if (preferredDateKey && curDays[preferredDateKey]) {
            const byTitle = curDays[preferredDateKey].tasks.find(
              (t) => t.title.trim().toLowerCase() === lower
            );
            if (byTitle) return {dateKey: preferredDateKey, task: byTitle};
          }
          for (const [dk, rec] of Object.entries(curDays)) {
            const byTitle = rec.tasks.find((t) => t.title.trim().toLowerCase() === lower);
            if (byTitle) return {dateKey: dk, task: byTitle};
          }
          return null;
        };

        switch (action.type) {
          case 'add_task': {
            const title = pickString(p, ['title', 'name', 'task', 'text']);
            if (!title) return {ok: false, note: 'عنوان کار مشخص نشده است.'};

            const targetDateKey = resolveActionDateKey(p, todayKey);
            const tomorrowKey = shiftDateKey(todayKey, 1);
            const rec = curDays[targetDateKey] ?? makeEmptyDayRecord(targetDateKey);
            const priority: TaskPriority = normalizePriority(p.priority) ?? 'normal';
            const difficulty: TaskDifficulty = normalizeDifficulty(p.difficulty) ?? 'medium';
            const resistance: MentalResistance = normalizeResistance(p.resistance) ?? 'none';

            const subtaskTitles = extractStringList(
              p.subtasks ?? p.subTasks ?? p.steps ?? p.checklist,
              15
            );
            const subtasks = subtaskTitles.map((s, idx) => ({
              id: `sub_ai_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
              title: s,
              completed: false,
            }));

            const newTask: TaskItem = {
              id: `task_ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              title,
              completed: false,
              subtasks,
              schedule: buildSafeSchedule(p),
              createdAt: Date.now(),
              originDateKey: targetDateKey,
              postponeCount: 0,
              priority,
              difficulty,
              resistance,
              skillId: resolveSkillId(p),
              goalId: resolveGoalId(p),
            };

            const nextRec: DayRecord = {
              ...rec,
              tasks: [...rec.tasks, newTask],
              updatedAt: Date.now(),
            };
            const nextDays = {...curDays, [targetDateKey]: nextRec};
            commitDays(nextDays);

            const inserted = daysRef.current[targetDateKey]?.tasks.some((t) => t.id === newTask.id);
            if (!inserted) {
              return {ok: false, note: 'خطا در ثبت کار در حافظه برنامه.'};
            }

            triggerHaptic(14, settings.hapticsEnabled);
            const dayLabel =
              targetDateKey === todayKey
                ? 'امروز'
                : targetDateKey === tomorrowKey
                ? 'فردا (تب برنامه‌ریزی > برنامه فردا)'
                : formatShortPersianDate(targetDateKey, num);
            pushToast('کار جدید اضافه شد', `«${title}» در ${dayLabel} ثبت شد.`, 'success', 3200);
            return {ok: true, note: `در ${dayLabel} ثبت شد.`};
          }

          case 'update_task': {
            const taskIdOrTitle = pickString(p, ['taskId', 'task_id', 'id', 'originalTitle', 'title']);
            if (!taskIdOrTitle) return {ok: false, note: 'شناسه کار (taskId) مشخص نشده است.'};
            const prefKey =
              p.dateKey || p.date || p.day ? resolveActionDateKey(p, todayKey) : undefined;
            const loc = findTaskLocation(taskIdOrTitle, prefKey);
            if (!loc) return {ok: false, note: 'کار موردنظر پیدا نشد.'};

            const rec = curDays[loc.dateKey];
            const isTaskLocked = isTaskCompletedLocked(rec, loc.task.id);
            const hasSchedulePatch = Boolean(
              p.startTime ||
                p.start_time ||
                p.time ||
                p.endTime ||
                p.end_time ||
                p.scheduleMode ||
                p.schedule_mode ||
                p.schedule
            );
            const extraSubs = extractStringList(p.addSubtasks ?? p.subtasks ?? p.steps, 15).map(
              (s, idx) => ({
                id: `sub_ai_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
                title: s,
                completed: false,
              })
            );

            const nextTasks = rec.tasks.map((t) => {
              if (t.id !== loc.task.id) return t;
              const nextSchedule = hasSchedulePatch
                ? buildSafeSchedule({
                    startTime: p.startTime ?? p.start_time ?? p.time ?? t.schedule.startTime,
                    endTime: p.endTime ?? p.end_time ?? t.schedule.endTime,
                    scheduleMode: p.scheduleMode ?? p.schedule_mode ?? t.schedule.mode,
                    schedule: p.schedule,
                  })
                : t.schedule;

              const newTitle = pickString(p, ['title', 'name']);
              const nextPriority = normalizePriority(p.priority);
              const nextDifficulty = normalizeDifficulty(p.difficulty);
              const nextResistance = normalizeResistance(p.resistance);
              const hasSkillPatch =
                p.skillId !== undefined || p.skill_id !== undefined || p.skill !== undefined;
              const hasGoalPatch =
                p.goalId !== undefined || p.goal_id !== undefined || p.goal !== undefined;

              return {
                ...t,
                title: isTaskLocked ? t.title : newTitle || t.title,
                schedule: nextSchedule,
                priority: nextPriority ?? t.priority,
                difficulty: isTaskLocked ? t.difficulty : nextDifficulty ?? t.difficulty,
                resistance: isTaskLocked ? t.resistance : nextResistance ?? t.resistance,
                skillId: isTaskLocked ? t.skillId : hasSkillPatch ? resolveSkillId(p) : t.skillId,
                goalId: hasGoalPatch ? resolveGoalId(p) : t.goalId,
                subtasks:
                  extraSubs.length > 0 && !isTaskLocked
                    ? [...t.subtasks, ...extraSubs]
                    : t.subtasks,
              };
            });

            if (hasSchedulePatch) {
              clearFiredRemindersForDay(loc.dateKey, 'task:');
            }
            commitDays({
              ...curDays,
              [loc.dateKey]: {...rec, tasks: nextTasks, updatedAt: Date.now()},
            });
            triggerHaptic(12, settings.hapticsEnabled);
            return {
              ok: true,
              note: isTaskLocked
                ? `فقط اولویت و زمان‌بندی «${loc.task.title}» تغییر کرد (کار پس از گزارش شبانه قفل است).`
                : `کار «${loc.task.title}» ویرایش شد.`,
            };
          }

          case 'delete_task': {
            const taskIdOrTitle = pickString(p, ['taskId', 'task_id', 'id', 'title']);
            if (!taskIdOrTitle) return {ok: false, note: 'شناسه کار مشخص نشده است.'};
            const prefKey =
              p.dateKey || p.date || p.day ? resolveActionDateKey(p, todayKey) : undefined;
            const loc = findTaskLocation(taskIdOrTitle, prefKey);
            if (!loc) return {ok: false, note: 'کار موردنظر پیدا نشد.'};
            const rec = curDays[loc.dateKey];
            const prev = loc.task;
            const hasLockedSub = prev.subtasks.some((s) =>
              isSubtaskCompletedLocked(rec, prev.id, s.id)
            );
            if (isTaskCompletedLocked(rec, prev.id) || hasLockedSub) {
              return {
                ok: false,
                note: 'این کار یا مراحل آن پس از گزارش شبانه قفل شده و قابل حذف نیست.',
              };
            }

            const charClass = curGam.characterClass ?? 'warrior';
            const subXp = prev.subtasks.reduce((sum, s) => sum + (s.awardedXp ?? 0), 0);
            const subCoins = prev.subtasks.reduce((sum, s) => sum + (s.awardedCoins ?? 0), 0);
            const rbXp = (prev.awardedXp ?? 0) + subXp;
            const rbCoins = (prev.awardedCoins ?? 0) + subCoins;
            const rbSkillId = prev.awardedSkillId ?? prev.skillId;
            const rbHighRes =
              prev.completed && prev.resistance === 'high' && rbXp > 0 ? -1 : 0;
            const rbBossHp = prev.completed
              ? prev.bossDamageDealt ??
                calculateBossDamage(prev.difficulty ?? 'medium', false, charClass, 'task')
              : 0;

            let nextGam = curGam;
            let bossPendingReverted = 0;
            if (rbXp > 0 || rbCoins > 0 || prev.completed) {
              nextGam = applyRewardDelta(
                nextGam,
                -rbXp,
                -rbCoins,
                rbSkillId,
                prev.completed ? -1 : 0,
                rbHighRes,
                'pending'
              );
              if (rbCoins > 0 && settings.gamificationEnabled) {
                nextGam = {
                  ...nextGam,
                  coinHistory: appendCoinHistory(nextGam.coinHistory, {
                    amount: -rbCoins,
                    status: 'reverted',
                    category: 'task',
                    title: `حذف کار: ${prev.title}`,
                    dateKey: loc.dateKey,
                  }),
                };
              }
            }
            if (rbBossHp > 0) {
              const totalPendingDefeats = Object.values(curDays).reduce(
                (s, d) => s + (d.pendingBossDefeatCoins ?? 0),
                0
              );
              const bRes = restoreParallelBossHp(nextGam, 'tasks', rbBossHp, totalPendingDefeats, loc.dateKey);
              nextGam = bRes.nextGam;
              bossPendingReverted = bRes.revertedDefeatCoins;
            }

            let nextRec: DayRecord = {
              ...rec,
              tasks: rec.tasks.filter((t) => t.id !== prev.id),
              earnedXp: Math.max(0, (rec.earnedXp ?? 0) - rbXp),
              earnedCoins: Math.max(0, (rec.earnedCoins ?? 0) - rbCoins),
              pendingCoins: Math.max(0, (rec.pendingCoins ?? 0) - rbCoins - bossPendingReverted),
              pendingBossDefeatCoins: Math.max(
                0,
                (rec.pendingBossDefeatCoins ?? 0) - bossPendingReverted
              ),
              updatedAt: Date.now(),
            };

            if (loc.dateKey === todayKey) {
              const perf = reconcilePerfectDayState(nextRec, nextGam, todayKey, curDays);
              nextRec = perf.nextRecord;
              nextGam = perf.nextGam;
            }

            const nextDays = {...curDays, [loc.dateKey]: nextRec};
            nextGam = {...nextGam, pendingCoins: computeTotalPendingCoinsFromDays(nextDays)};
            clearFiredRemindersForDay(loc.dateKey, 'task:');
            commitDays(nextDays);
            commitGam(nextGam);
            if (rbXp > 0 || rbCoins > 0) {
              scheduleAchievementEval('pending', loc.dateKey, true);
            }
            triggerHaptic(10, settings.hapticsEnabled);
            return {ok: true, note: `کار «${prev.title}» حذف شد.`};
          }

          case 'toggle_task': {
            const taskIdOrTitle = pickString(p, ['taskId', 'task_id', 'id', 'title']);
            if (!taskIdOrTitle) return {ok: false, note: 'شناسه کار مشخص نشده است.'};
            const prefKey =
              p.dateKey || p.date || p.day ? resolveActionDateKey(p, todayKey) : todayKey;
            const loc = findTaskLocation(taskIdOrTitle, prefKey);
            if (!loc) return {ok: false, note: 'کار موردنظر پیدا نشد.'};

            const rec = curDays[loc.dateKey];
            const target = loc.task;
            const toggledTo = !target.completed;
            if (!toggledTo && isTaskCompletedLocked(rec, target.id)) {
              return {
                ok: false,
                note: 'این کار پس از ثبت گزارش شبانه قفل شده و تیک آن قابل برداشتن نیست.',
              };
            }

            const charClass = curGam.characterClass ?? 'warrior';
            const canAwardRewards = loc.dateKey <= todayKey && settings.gamificationEnabled;
            const perfectDayBuffActive =
              loc.dateKey === todayKey && curGam.perfectDayBuffDateKey === todayKey;

            let deltaXp = 0;
            let deltaCoins = 0;
            let targetSkillId: string | undefined = target.skillId;
            let highResDelta = 0;
            let bossDmgToDeal = 0;
            let bossHpToRestore = 0;

            const subAwardedXp = target.subtasks.reduce((s, x) => s + (x.awardedXp ?? 0), 0);
            const subAwardedCoins = target.subtasks.reduce((s, x) => s + (x.awardedCoins ?? 0), 0);

            if (toggledTo) {
              if (canAwardRewards) {
                const calc = calculateEnhancedTaskReward(target, loc.dateKey, {
                  characterClass: charClass,
                  isPerfectDayBuff: perfectDayBuffActive,
                  allowCrit: loc.dateKey === todayKey,
                });
                deltaXp = Math.max(0, calc.xp - subAwardedXp);
                deltaCoins = Math.max(0, calc.coins - subAwardedCoins);
                targetSkillId = target.skillId;
                if (target.resistance === 'high') highResDelta = 1;
                bossDmgToDeal = calculateBossDamage(
                  target.difficulty ?? 'medium',
                  calc.isCrit,
                  charClass,
                  'task'
                );
              }
            } else {
              deltaXp = -((target.awardedXp ?? 0) + subAwardedXp);
              deltaCoins = -((target.awardedCoins ?? 0) + subAwardedCoins);
              targetSkillId = target.awardedSkillId ?? target.skillId;
              if (target.resistance === 'high' && ((target.awardedXp ?? 0) > 0 || subAwardedXp > 0)) {
                highResDelta = -1;
              }
              if ((target.bossDamageDealt ?? 0) > 0) {
                bossHpToRestore = target.bossDamageDealt!;
              }
            }

            const nextTasks = rec.tasks.map((t) =>
              t.id === target.id
                ? {
                    ...t,
                    completed: toggledTo,
                    completedAt: toggledTo ? Date.now() : undefined,
                    awardedXp: toggledTo && deltaXp > 0 ? deltaXp : undefined,
                    awardedCoins: toggledTo && deltaCoins > 0 ? deltaCoins : undefined,
                    awardedSkillId: toggledTo ? targetSkillId : undefined,
                    bossDamageDealt: toggledTo && bossDmgToDeal > 0 ? bossDmgToDeal : undefined,
                    subtasks: t.subtasks.map((s) =>
                      toggledTo
                        ? {...s, completed: true}
                        : {...s, completed: false, awardedXp: undefined, awardedCoins: undefined}
                    ),
                  }
                : t
            );

            let nextGam = curGam;
            let bossPendingAdded = 0;
            let bossPendingReverted = 0;
            if (loc.dateKey <= todayKey) {
              nextGam = applyRewardDelta(
                curGam,
                deltaXp,
                deltaCoins,
                targetSkillId,
                toggledTo ? 1 : -1,
                highResDelta,
                'pending'
              );
              if (deltaCoins !== 0 && settings.gamificationEnabled) {
                nextGam = {
                  ...nextGam,
                  coinHistory: appendCoinHistory(nextGam.coinHistory, {
                    amount: deltaCoins,
                    status: deltaCoins > 0 ? 'pending' : 'reverted',
                    category: 'task',
                    title: deltaCoins > 0 ? target.title : `بازگشت تیک: ${target.title}`,
                    dateKey: loc.dateKey,
                  }),
                };
              }
              if (bossDmgToDeal > 0) {
                const bRes = applyParallelBossDamage(nextGam, 'tasks', bossDmgToDeal, loc.dateKey, {
                  isRevertibleSource: true,
                });
                nextGam = bRes.nextGam;
                bossPendingAdded = bRes.pendingDefeatCoinsAdded;
              } else if (bossHpToRestore > 0) {
                const totalPendingDefeats = Object.values(curDays).reduce(
                  (s, d) => s + (d.pendingBossDefeatCoins ?? 0),
                  0
                );
                const bRes = restoreParallelBossHp(
                  nextGam,
                  'tasks',
                  bossHpToRestore,
                  totalPendingDefeats,
                  loc.dateKey
                );
                nextGam = bRes.nextGam;
                bossPendingReverted = bRes.revertedDefeatCoins;
              }
            }

            const baseRecord: DayRecord = {
              ...rec,
              tasks: nextTasks,
              earnedXp: Math.max(0, (rec.earnedXp ?? 0) + deltaXp),
              earnedCoins: Math.max(0, (rec.earnedCoins ?? 0) + deltaCoins + bossPendingAdded),
              pendingCoins: Math.max(
                0,
                (rec.pendingCoins ?? 0) + deltaCoins + bossPendingAdded - bossPendingReverted
              ),
              pendingBossDefeatCoins: Math.max(
                0,
                (rec.pendingBossDefeatCoins ?? 0) + bossPendingAdded - bossPendingReverted
              ),
              updatedAt: Date.now(),
            };

            if (loc.dateKey <= todayKey) {
              const perf = reconcilePerfectDayState(baseRecord, nextGam, loc.dateKey, curDays);
              const nextDays = {...curDays, [loc.dateKey]: perf.nextRecord};
              nextGam = perf.nextGam;
              nextGam = {...nextGam, pendingCoins: computeTotalPendingCoinsFromDays(nextDays)};
              commitDays(nextDays);
              commitGam(nextGam);
              scheduleAchievementEval('pending', loc.dateKey, !toggledTo);
            } else {
              commitDays({...curDays, [loc.dateKey]: baseRecord});
            }

            playCheckSound(toggledTo, settings.soundEnabled);
            triggerHaptic(toggledTo ? 15 : 8, settings.hapticsEnabled);
            return {
              ok: true,
              note: toggledTo
                ? `کار «${target.title}» تیک خورد.`
                : `تیک کار «${target.title}» برداشته شد.`,
            };
          }

          case 'carry_task_to_tomorrow': {
            const taskIdOrTitle = pickString(p, ['taskId', 'task_id', 'id', 'title']);
            if (!taskIdOrTitle) return {ok: false, note: 'شناسه کار مشخص نشده است.'};
            const fromKey =
              p.fromDateKey || p.dateKey || p.date
                ? resolveActionDateKey({dateKey: p.fromDateKey ?? p.dateKey ?? p.date}, todayKey)
                : todayKey;
            const loc = findTaskLocation(taskIdOrTitle, fromKey);
            if (!loc) return {ok: false, note: 'کار موردنظر پیدا نشد.'};

            const sourceRec = curDays[loc.dateKey];
            const tomorrowKey = shiftDateKey(todayKey, 1);
            const tomorrowRec = curDays[tomorrowKey] ?? makeEmptyDayRecord(tomorrowKey);
            const carriedId = `carry_${loc.dateKey}_${loc.task.id}`;
            const alreadyExists = tomorrowRec.tasks.some((t) => t.id === carriedId);

            const cloned: TaskItem = {
              ...loc.task,
              id: carriedId,
              completed: false,
              completedAt: undefined,
              awardedXp: undefined,
              awardedCoins: undefined,
              awardedSkillId: undefined,
              bossDamageDealt: undefined,
              missedReasons: undefined,
              carriedOverToTomorrow: undefined,
              carriedOverFrom: sourceRec.jalaliKey,
              originDateKey: loc.task.originDateKey ?? loc.dateKey,
              postponeCount: (loc.task.postponeCount ?? 0) + 1,
              subtasks: loc.task.subtasks.map((s) => ({
                ...s,
                completed: false,
                awardedXp: undefined,
                awardedCoins: undefined,
              })),
            };

            const nextSource: DayRecord = {
              ...sourceRec,
              tasks: sourceRec.tasks.map((t) =>
                t.id === loc.task.id ? {...t, carriedOverToTomorrow: true} : t
              ),
              updatedAt: Date.now(),
            };
            const nextTomorrow: DayRecord = {
              ...tomorrowRec,
              tasks: alreadyExists ? tomorrowRec.tasks : [cloned, ...tomorrowRec.tasks],
              updatedAt: Date.now(),
            };
            commitDays({
              ...curDays,
              [loc.dateKey]: nextSource,
              [tomorrowKey]: nextTomorrow,
            });
            triggerHaptic(14, settings.hapticsEnabled);
            return {ok: true, note: 'به برنامه فردا منتقل شد (تب برنامه‌ریزی > برنامه فردا).'};
          }

          case 'add_missed_reason': {
            const taskIdOrTitle = pickString(p, ['taskId', 'task_id', 'id', 'title']);
            const reasons = extractStringList(
              p.reasons ?? (typeof p.reason === 'string' ? [p.reason] : []),
              10
            );
            if (!taskIdOrTitle || reasons.length === 0) {
              return {ok: false, note: 'شناسه کار یا دلیل انجام نشدن معتبر نیست.'};
            }
            const prefKey =
              p.dateKey || p.date ? resolveActionDateKey(p, todayKey) : todayKey;
            const loc = findTaskLocation(taskIdOrTitle, prefKey);
            if (!loc) return {ok: false, note: 'کار موردنظر پیدا نشد.'};
            const rec = curDays[loc.dateKey];
            commitDays({
              ...curDays,
              [loc.dateKey]: {
                ...rec,
                tasks: rec.tasks.map((t) =>
                  t.id === loc.task.id
                    ? {
                        ...t,
                        missedReasons: Array.from(new Set([...(t.missedReasons ?? []), ...reasons])),
                      }
                    : t
                ),
                updatedAt: Date.now(),
              },
            });
            return {ok: true, note: 'دلیل انجام نشدن ثبت شد.'};
          }

          case 'add_goal': {
            const title = pickString(p, ['title', 'name']);
            if (!title) return {ok: false, note: 'عنوان هدف مشخص نشده است.'};
            const horizon: GoalHorizon = ALLOWED_HORIZONS.includes(p.horizon as GoalHorizon)
              ? (p.horizon as GoalHorizon)
              : 'month';
            const milestoneTitles = extractStringList(p.milestones ?? p.steps, 20);
            const numericTargetRaw =
              typeof p.numericTarget === 'number' && Number.isFinite(p.numericTarget)
                ? p.numericTarget
                : undefined;
            const trackingMode: GoalTrackingMode = ALLOWED_TRACKING_MODES.includes(
              p.trackingMode as GoalTrackingMode
            )
              ? (p.trackingMode as GoalTrackingMode)
              : milestoneTitles.length > 0
              ? 'milestones'
              : numericTargetRaw && numericTargetRaw > 0
              ? 'numeric'
              : 'open';
            const milestones = milestoneTitles.map((m, idx) => ({
              id: `ms_ai_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
              title: m,
              completed: false,
            }));
            const targetDateKey =
              normalizeDateKey(p.targetDateKey ?? p.targetDate ?? p.deadline ?? p.date, todayKey) ??
              undefined;
            const icon: AppIconName = ALLOWED_ICONS.includes(p.icon as AppIconName)
              ? (p.icon as AppIconName)
              : 'target';
            const color =
              typeof p.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(p.color.trim())
                ? p.color.trim()
                : '#2563eb';

            const newGoal: GoalItem = {
              id: `goal_ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              title,
              description: typeof p.description === 'string' ? p.description.trim() : undefined,
              horizon,
              targetDateKey,
              targetJalaliKey: targetDateKey ? dateKeyToJalaliKey(targetDateKey) : undefined,
              trackingMode,
              milestones,
              numericTarget:
                trackingMode === 'numeric' && numericTargetRaw
                  ? Math.max(1, Math.round(numericTargetRaw))
                  : undefined,
              numericUnit:
                trackingMode === 'numeric'
                  ? p.numericUnit === 'focus_minutes'
                    ? 'focus_minutes'
                    : 'tasks'
                  : undefined,
              icon,
              color,
              status: 'active',
              createdAt: Date.now(),
            };
            commitGam({...curGam, goals: [newGoal, ...curGam.goals]});
            triggerHaptic(14, settings.hapticsEnabled);
            pushToast('هدف جدید ثبت شد', `«${title}» در بخش اهداف اضافه شد.`, 'success', 3200);
            return {ok: true, note: `هدف «${title}» در تب برنامه‌ریزی > اهداف ثبت شد.`};
          }

          case 'update_goal': {
            const goalId = resolveGoalId(p);
            if (!goalId) return {ok: false, note: 'هدف موردنظر پیدا نشد.'};
            const extraMs = extractStringList(p.addMilestones ?? p.milestones ?? p.steps, 20).map(
              (m, idx) => ({
                id: `ms_ai_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
                title: m,
                completed: false,
              })
            );
            const nextGoals = curGam.goals.map((g) => {
              if (g.id !== goalId) return g;
              const nextStatus: GoalStatus =
                p.status === 'active' || p.status === 'completed' || p.status === 'archived'
                  ? p.status
                  : g.status;
              const nextTitle = pickString(p, ['title', 'name']);
              return {
                ...g,
                title: nextTitle || g.title,
                status: nextStatus,
                milestones: extraMs.length > 0 ? [...g.milestones, ...extraMs] : g.milestones,
                trackingMode:
                  extraMs.length > 0 && g.trackingMode === 'open' ? 'milestones' : g.trackingMode,
              };
            });
            commitGam({...curGam, goals: nextGoals});
            return {ok: true, note: 'هدف به‌روزرسانی شد.'};
          }

          case 'toggle_goal_milestone': {
            const goalId = resolveGoalId(p);
            const msIdOrTitle = pickString(p, ['milestoneId', 'milestone_id', 'milestone', 'title']);
            if (!goalId || !msIdOrTitle) {
              return {ok: false, note: 'شناسه هدف یا مرحله کلیدی معتبر نیست.'};
            }
            const goal = curGam.goals.find((g) => g.id === goalId);
            if (!goal) return {ok: false, note: 'هدف موردنظر پیدا نشد.'};
            const msTarget =
              goal.milestones.find((m) => m.id === msIdOrTitle) ??
              goal.milestones.find(
                (m) => m.title.trim().toLowerCase() === msIdOrTitle.toLowerCase()
              );
            if (!msTarget) return {ok: false, note: 'مرحله کلیدی موردنظر پیدا نشد.'};

            const nextGoals = curGam.goals.map((g) => {
              if (g.id !== goalId) return g;
              return {
                ...g,
                milestones: g.milestones.map((m) =>
                  m.id === msTarget.id ? {...m, completed: !m.completed} : m
                ),
              };
            });
            commitGam({...curGam, goals: nextGoals});
            playCheckSound(!msTarget.completed, settings.soundEnabled);
            triggerHaptic(12, settings.hapticsEnabled);
            return {ok: true, note: `مرحله «${msTarget.title}» به‌روزرسانی شد.`};
          }

          case 'complete_goal': {
            const goalId = resolveGoalId(p);
            if (!goalId) return {ok: false, note: 'هدف موردنظر پیدا نشد.'};
            const target = curGam.goals.find((g) => g.id === goalId);
            if (!target) return {ok: false, note: 'هدف موردنظر پیدا نشد.'};

            const meta = GOAL_HORIZON_META[target.horizon];
            const shouldReward = !target.rewardClaimed;
            const nextGoals = curGam.goals.map((g) =>
              g.id === goalId
                ? {
                    ...g,
                    status: 'completed' as GoalStatus,
                    completedAt: Date.now(),
                    rewardClaimed: true,
                  }
                : g
            );
            let nextGam: GamificationState = {...curGam, goals: nextGoals};
            if (shouldReward) {
              nextGam = applyRewardDelta(nextGam, meta.xpReward, meta.coinReward);
              if (meta.coinReward > 0 && settings.gamificationEnabled) {
                nextGam = {
                  ...nextGam,
                  coinHistory: appendCoinHistory(nextGam.coinHistory, {
                    amount: meta.coinReward,
                    status: 'spendable',
                    category: 'goal',
                    title: `تکمیل هدف: ${target.title}`,
                    dateKey: todayKey,
                  }),
                };
              }
            }
            commitGam(nextGam);
            playCelebrationSound(settings.soundEnabled);
            triggerHaptic([30, 40, 60], settings.hapticsEnabled);
            return {ok: true, note: `هدف «${target.title}» تکمیل شد.`};
          }

          case 'add_routine': {
            const title = pickString(p, ['title', 'name']);
            if (!title) return {ok: false, note: 'عنوان روتین مشخص نشده است.'};
            const frequency = p.frequency === 'weekdays' ? 'weekdays' : 'daily';
            const rawDays = p.daysOfWeek ?? p.days;
            const daysOfWeek =
              frequency === 'weekdays' && Array.isArray(rawDays)
                ? Array.from(
                    new Set(
                      rawDays.filter(
                        (d): d is number =>
                          typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6
                      )
                    )
                  )
                : [0, 1, 2, 3, 4, 5, 6];

            const newRoutine: RoutineItem = {
              id: `rt_ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              title,
              frequency,
              daysOfWeek: daysOfWeek.length > 0 ? daysOfWeek : [0, 1, 2, 3, 4, 5, 6],
              schedule: buildSafeSchedule(p),
              active: true,
              order: curRoutines.length,
              priority: normalizePriority(p.priority) ?? 'normal',
              difficulty: normalizeDifficulty(p.difficulty) ?? 'medium',
              resistance: normalizeResistance(p.resistance) ?? 'none',
              skillId: resolveSkillId(p),
              goalId: resolveGoalId(p),
            };
            commitRoutines([...curRoutines, newRoutine]);
            triggerHaptic(14, settings.hapticsEnabled);
            pushToast('روتین جدید ساخته شد', `«${title}» به روتین‌ها اضافه شد.`, 'success', 3200);
            return {ok: true, note: `روتین «${title}» اضافه شد.`};
          }

          case 'toggle_routine': {
            const rIdOrTitle = pickString(p, ['routineId', 'routine_id', 'id', 'title']);
            if (!rIdOrTitle) return {ok: false, note: 'شناسه روتین مشخص نشده است.'};
            const routine =
              curRoutines.find((r) => r.id === rIdOrTitle) ??
              curRoutines.find((r) => r.title.trim().toLowerCase() === rIdOrTitle.toLowerCase());
            if (!routine) return {ok: false, note: 'روتین موردنظر پیدا نشد.'};

            const rec = curDays[todayKey] ?? makeEmptyDayRecord(todayKey);
            const prevVal = Boolean(rec.routineCompletions?.[routine.id]);
            const nextVal = !prevVal;
            if (!nextVal && isRoutineCompletedLocked(rec, routine.id)) {
              return {
                ok: false,
                note: 'این روتین پس از ثبت گزارش شبانه قفل شده و تیک آن قابل برداشتن نیست.',
              };
            }

            const prevAward = rec.routineAwards?.[routine.id];
            const charClass = curGam.characterClass ?? 'warrior';
            const perfectDayBuffActive = curGam.perfectDayBuffDateKey === todayKey;
            const freezeDates = normalizeStreakFreezeState(curGam.streakFreeze, todayKey).usedDates;

            let deltaXp = 0;
            let deltaCoins = 0;
            let skillId: string | undefined = routine.skillId;
            let highResDelta = 0;
            let bossDmgToDeal = 0;
            let bossHpToRestore = 0;
            const nextRoutineAwards = {...(rec.routineAwards ?? {})};

            if (nextVal) {
              if (settings.gamificationEnabled) {
                const streak = computeRoutineStreak(
                  routine,
                  curDays,
                  todayKey,
                  settings.weeklyOffDays,
                  freezeDates
                );
                const calc = calculateRoutineRewardWithDecay(routine, streak, {
                  characterClass: charClass,
                  isPerfectDayBuff: perfectDayBuffActive,
                });
                deltaXp = calc.xp;
                deltaCoins = calc.coins;
                bossDmgToDeal = calculateBossDamage(
                  routine.difficulty ?? 'easy',
                  false,
                  charClass,
                  'routine'
                );
                nextRoutineAwards[routine.id] = {
                  xp: deltaXp,
                  coins: deltaCoins,
                  skillId,
                  bossDamage: bossDmgToDeal,
                };
                if (routine.resistance === 'high') highResDelta = 1;
              }
            } else {
              deltaXp = -(prevAward?.xp ?? 0);
              deltaCoins = -(prevAward?.coins ?? 0);
              skillId = prevAward?.skillId ?? routine.skillId;
              bossHpToRestore =
                prevAward?.bossDamage ??
                calculateBossDamage(routine.difficulty ?? 'easy', false, charClass, 'routine');
              delete nextRoutineAwards[routine.id];
              if (routine.resistance === 'high' && (prevAward?.xp ?? 0) > 0) highResDelta = -1;
            }

            let nextGam = applyRewardDelta(
              curGam,
              deltaXp,
              deltaCoins,
              skillId,
              nextVal ? 1 : -1,
              highResDelta,
              'pending'
            );
            if (deltaCoins !== 0 && settings.gamificationEnabled) {
              nextGam = {
                ...nextGam,
                coinHistory: appendCoinHistory(nextGam.coinHistory, {
                  amount: deltaCoins,
                  status: deltaCoins > 0 ? 'pending' : 'reverted',
                  category: 'routine',
                  title:
                    deltaCoins > 0
                      ? `روتین: ${routine.title}`
                      : `بازگشت روتین: ${routine.title}`,
                  dateKey: todayKey,
                }),
              };
            }
            let bossPendingAdded = 0;
            let bossPendingReverted = 0;
            if (bossDmgToDeal > 0) {
              const bRes = applyParallelBossDamage(nextGam, 'routines', bossDmgToDeal, todayKey, {
                isRevertibleSource: true,
              });
              nextGam = bRes.nextGam;
              bossPendingAdded = bRes.pendingDefeatCoinsAdded;
            } else if (bossHpToRestore > 0) {
              const totalPendingDefeats = Object.values(curDays).reduce(
                (s, d) => s + (d.pendingBossDefeatCoins ?? 0),
                0
              );
              const bRes = restoreParallelBossHp(
                nextGam,
                'routines',
                bossHpToRestore,
                totalPendingDefeats,
                todayKey
              );
              nextGam = bRes.nextGam;
              bossPendingReverted = bRes.revertedDefeatCoins;
            }

            const baseRecord: DayRecord = {
              ...rec,
              routineCompletions: {
                ...rec.routineCompletions,
                [routine.id]: nextVal,
              },
              routineAwards: nextRoutineAwards,
              earnedXp: Math.max(0, (rec.earnedXp ?? 0) + deltaXp),
              earnedCoins: Math.max(0, (rec.earnedCoins ?? 0) + deltaCoins + bossPendingAdded),
              pendingCoins: Math.max(
                0,
                (rec.pendingCoins ?? 0) + deltaCoins + bossPendingAdded - bossPendingReverted
              ),
              pendingBossDefeatCoins: Math.max(
                0,
                (rec.pendingBossDefeatCoins ?? 0) + bossPendingAdded - bossPendingReverted
              ),
              updatedAt: Date.now(),
            };

            const perf = reconcilePerfectDayState(baseRecord, nextGam, todayKey, curDays);
            const nextDays = {...curDays, [todayKey]: perf.nextRecord};
            nextGam = perf.nextGam;
            nextGam = {...nextGam, pendingCoins: computeTotalPendingCoinsFromDays(nextDays)};
            commitDays(nextDays);
            commitGam(nextGam);
            scheduleAchievementEval('pending', todayKey, !nextVal);
            playCheckSound(nextVal, settings.soundEnabled);
            triggerHaptic(nextVal ? 15 : 8, settings.hapticsEnabled);
            return {ok: true, note: `وضعیت روتین «${routine.title}» به‌روزرسانی شد.`};
          }

          case 'add_skill': {
            const name = pickString(p, ['name', 'title']);
            if (!name) return {ok: false, note: 'نام مهارت مشخص نشده است.'};
            if (curGam.skills.some((s) => s.name.trim().toLowerCase() === name.toLowerCase())) {
              return {ok: true, note: `مهارت «${name}» از قبل وجود دارد.`};
            }
            const icon: AppIconName = ALLOWED_ICONS.includes(p.icon as AppIconName)
              ? (p.icon as AppIconName)
              : 'sparkles';
            const color =
              typeof p.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(p.color.trim())
                ? p.color.trim()
                : '#3b82f6';
            const newSkill: SkillItem = {
              id: `sk_ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              name,
              icon,
              color,
              xp: 0,
              completedCount: 0,
            };
            commitGam({...curGam, skills: [...curGam.skills, newSkill]});
            pushToast('مهارت جدید ساخته شد', `«${name}» به لیست مهارت‌ها اضافه شد.`, 'success', 3000);
            return {ok: true, note: `مهارت «${name}» ساخته شد.`};
          }

          case 'add_countdown': {
            const title = pickString(p, ['title', 'name']);
            const targetDateKey =
              normalizeDateKey(p.targetDateKey ?? p.targetDate ?? p.date ?? p.dateKey, todayKey) ??
              '';
            if (!title || !targetDateKey) {
              return {ok: false, note: 'عنوان یا تاریخ رویداد معتبر نیست.'};
            }
            const icon: AppIconName = ALLOWED_ICONS.includes(p.icon as AppIconName)
              ? (p.icon as AppIconName)
              : 'calendar';
            const color =
              typeof p.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(p.color.trim())
                ? p.color.trim()
                : '#2563eb';
            const newCd: CountdownItem = {
              id: `cd_ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              title,
              targetDateKey,
              targetJalaliKey: dateKeyToJalaliKey(targetDateKey),
              icon,
              color,
              showOnToday: true,
            };
            commitGam({...curGam, countdowns: [newCd, ...curGam.countdowns]});
            return {ok: true, note: `شمارش معکوس «${title}» ثبت شد.`};
          }

          case 'add_preset': {
            const title = pickString(p, ['title', 'name']);
            if (!title) return {ok: false, note: 'عنوان قالب مشخص نشده است.'};
            const newPreset: TaskPreset = {
              id: `pr_ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              title,
              priority: normalizePriority(p.priority) ?? 'normal',
              difficulty: normalizeDifficulty(p.difficulty) ?? 'medium',
              resistance: normalizeResistance(p.resistance) ?? 'none',
              skillId: resolveSkillId(p),
              goalId: resolveGoalId(p),
              schedule: buildSafeSchedule(p),
              subtasks: extractStringList(p.subtasks ?? p.subTasks ?? p.steps, 15),
            };
            commitGam({...curGam, presets: [newPreset, ...curGam.presets]});
            return {ok: true, note: `قالب آماده «${title}» ذخیره شد.`};
          }

          case 'update_night_reflection': {
            const targetDateKey = resolveActionDateKey(p, todayKey);
            const rec = curDays[targetDateKey] ?? makeEmptyDayRecord(targetDateKey);
            const curRef = normalizeReflection(rec.reflection);
            const positiveItems = [
              ...(curRef.positiveItems ?? []),
              ...extractStringList(p.addPositiveItems ?? p.positiveItems ?? p.strengths, 12),
            ];
            const negativeItems = [
              ...(curRef.negativeItems ?? []),
              ...extractStringList(p.addNegativeItems ?? p.negativeItems ?? p.weaknesses, 12),
            ];
            const lessonItems = [
              ...(curRef.lessonItems ?? []),
              ...extractStringList(p.addLessonItems ?? p.lessonItems ?? p.lessons, 12),
            ];
            const gratitudeItems = [
              ...(curRef.gratitudeItems ?? []),
              ...extractStringList(p.addGratitudeItems ?? p.gratitudeItems ?? p.gratitude, 12),
            ];
            const mood: MoodLevel | null =
              p.mood === 1 || p.mood === 2 || p.mood === 3 || p.mood === 4 || p.mood === 5
                ? p.mood
                : curRef.mood;
            const extraNote = pickString(p, ['notes', 'note', 'summary']);
            const notes = extraNote
              ? curRef.notes.trim()
                ? `${curRef.notes.trim()}\n${extraNote}`
                : extraNote
              : curRef.notes;

            const nextRef: NightReflection = {
              ...curRef,
              mood,
              positiveItems,
              negativeItems,
              lessonItems,
              gratitudeItems,
              strengths: positiveItems.join('\n'),
              weaknesses: negativeItems.join('\n'),
              lesson: lessonItems.join('\n'),
              notes,
              savedAt: Date.now(),
            };

            const isStrictComplete =
              positiveItems.length >= 2 &&
              negativeItems.length >= 2 &&
              lessonItems.length >= 2 &&
              gratitudeItems.length >= 3;
            const shouldSettleAndAward = targetDateKey === todayKey && isStrictComplete;
            const shouldAward =
              shouldSettleAndAward && !Boolean(rec.reflectionAwarded) && settings.gamificationEnabled;
            const xp = shouldAward ? FIXED_ECONOMY.reflectionXp : 0;
            const coins = shouldAward ? FIXED_ECONOMY.reflectionCoins : 0;

            const refItemsCount =
              positiveItems.length +
              negativeItems.length +
              lessonItems.length +
              gratitudeItems.length;
            const targetRefBossDmg =
              shouldSettleAndAward && settings.gamificationEnabled
                ? refItemsCount * FIXED_ECONOMY.reflectionPerItemBossDamage
                : rec.reflectionBossDamage ?? 0;
            const deltaRefBossDmg =
              shouldSettleAndAward && settings.gamificationEnabled
                ? targetRefBossDmg - (rec.reflectionBossDamage ?? 0)
                : 0;

            const releasedPending =
              shouldSettleAndAward && settings.gamificationEnabled
                ? Math.max(0, Math.round(rec.pendingCoins ?? 0))
                : 0;
            const lockUpdate = shouldSettleAndAward ? buildSettledDayLockUpdate(rec) : {};

            const nextRecord: DayRecord = {
              ...rec,
              ...lockUpdate,
              reflection: nextRef,
              reflectionAwarded: shouldAward ? {xp, coins} : rec.reflectionAwarded,
              reflectionBossDamage: targetRefBossDmg,
              earnedXp: (rec.earnedXp ?? 0) + xp,
              earnedCoins: (rec.earnedCoins ?? 0) + coins,
              updatedAt: Date.now(),
            };
            const nextDays = {...curDays, [targetDateKey]: nextRecord};
            commitDays(nextDays);

            if (shouldSettleAndAward || releasedPending > 0 || deltaRefBossDmg !== 0) {
              let nextGam: GamificationState = curGam;
              const hadPendingForTarget = (nextGam.coinHistory ?? []).some(
                (tx) => tx.status === 'pending' && tx.dateKey === targetDateKey
              );
              if (releasedPending > 0) {
                nextGam = {
                  ...nextGam,
                  coins: Math.max(0, nextGam.coins + releasedPending),
                  coinHistory: hadPendingForTarget
                    ? settleCoinHistoryForDay(nextGam.coinHistory, targetDateKey)
                    : appendCoinHistory(
                        settleCoinHistoryForDay(nextGam.coinHistory, targetDateKey),
                        {
                          amount: releasedPending,
                          status: 'settled',
                          category: 'settlement',
                          title: 'تسویه سکه‌های بلوکه‌شده روز',
                          dateKey: targetDateKey,
                        }
                      ),
                };
              }
              if (shouldSettleAndAward && nextGam.pendingAchievementCoins) {
                const remAch = Object.fromEntries(
                  Object.entries(nextGam.pendingAchievementCoins).filter(
                    ([, entry]) => entry.dateKey !== targetDateKey
                  )
                );
                nextGam = {
                  ...nextGam,
                  pendingAchievementCoins: Object.keys(remAch).length > 0 ? remAch : undefined,
                };
              }
              if (shouldAward) {
                nextGam = applyRewardDelta(nextGam, xp, coins, undefined, 0, 0, 'spendable');
                if (coins > 0) {
                  nextGam = {
                    ...nextGam,
                    coinHistory: appendCoinHistory(nextGam.coinHistory, {
                      amount: coins,
                      status: 'spendable',
                      category: 'reflection',
                      title: 'پاداش گزارش شبانه',
                      dateKey: targetDateKey,
                    }),
                  };
                }
              }
              if (deltaRefBossDmg > 0) {
                const bRes = applyParallelBossDamage(
                  nextGam,
                  'reflection',
                  deltaRefBossDmg,
                  todayKey,
                  {isRevertibleSource: false}
                );
                nextGam = bRes.nextGam;
              } else if (deltaRefBossDmg < 0) {
                const bRes = restoreParallelBossHp(nextGam, 'reflection', -deltaRefBossDmg, 0, todayKey);
                nextGam = bRes.nextGam;
              }
              if (shouldSettleAndAward) {
                nextGam = {
                  ...nextGam,
                  bossState: advanceBossLockedFloor(nextGam.bossState, [
                    'tasks',
                    'routines',
                    'habits',
                    'perfect_day',
                    'reflection',
                  ]),
                };
              }
              nextGam = {
                ...nextGam,
                pendingCoins: computeTotalPendingCoinsFromDays(nextDays),
              };
              commitGam(nextGam);
              scheduleAchievementEval('spendable', targetDateKey, false);
            }
            triggerHaptic(18, settings.hapticsEnabled);
            pushToast(
              shouldSettleAndAward ? 'گزارش شبانه ثبت شد' : 'پیش‌نویس شبانه ذخیره شد',
              shouldSettleAndAward
                ? 'کارها قفل و سکه‌ها آزاد شدند.'
                : 'برای ثبت نهایی، حداقل‌ها را کامل کنید.',
              'success',
              3200
            );
            return {
              ok: true,
              note: shouldSettleAndAward
                ? 'در جمع‌بندی شبانه ثبت شد، کارها قفل و سکه‌ها تسویه شدند.'
                : 'موارد ثبت شدند؛ پس از تکمیل حداقل‌های گزارش شبانه، قفل و تسویه انجام می‌شود.',
            };
          }

          case 'add_habit': {
            const title = pickString(p, ['title', 'name']);
            if (!title) return {ok: false, note: 'عنوان عادت لحظه‌ای مشخص نشده است.'};
            const rawPol = typeof p.polarity === 'string' ? p.polarity.trim().toLowerCase() : '';
            const polarity: HabitPolarity =
              rawPol === 'negative' || rawPol === 'neg' || rawPol === 'منفی'
                ? 'negative'
                : rawPol === 'bipolar' || rawPol === 'both' || rawPol === 'دوقطبی'
                ? 'both'
                : 'positive';
            const difficulty: TaskDifficulty = normalizeDifficulty(p.difficulty) ?? 'medium';
            const newHabit: InstantHabit = {
              id: `hab_ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              title,
              polarity,
              difficulty,
              skillId: resolveSkillId(p),
              goalId: resolveGoalId(p),
              score: 0,
              active: true,
              createdAt: Date.now(),
            };
            commitGam({...curGam, habits: [...curGam.habits, newHabit]});
            triggerHaptic(14, settings.hapticsEnabled);
            pushToast('عادت لحظه‌ای جدید ساخته شد', `«${title}» اضافه شد.`, 'success', 3000);
            return {ok: true, note: `عادت لحظه‌ای «${title}» ثبت شد.`};
          }

          case 'add_custom_reward': {
            const title = pickString(p, ['title', 'name']);
            if (!title) return {ok: false, note: 'عنوان پاداش مشخص نشده است.'};
            const rawCost =
              typeof p.cost === 'number' && Number.isFinite(p.cost)
                ? p.cost
                : typeof p.price === 'number' && Number.isFinite(p.price)
                ? p.price
                : 35;
            const cost = Math.max(5, Math.min(5000, Math.round(rawCost)));
            const icon: AppIconName = ALLOWED_ICONS.includes(p.icon as AppIconName)
              ? (p.icon as AppIconName)
              : 'gift';
            const newItem: ShopRewardItem = {
              id: `rw_ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              title,
              description:
                typeof p.description === 'string' && p.description.trim()
                  ? p.description.trim()
                  : 'پاداش شخصی پیشنهادی مربی هوشمند',
              cost,
              icon,
              createdAt: Date.now(),
            };
            commitGam({...curGam, shopItems: [newItem, ...curGam.shopItems]});
            triggerHaptic(14, settings.hapticsEnabled);
            pushToast('پاداش جدید اضافه شد', `«${title}» در فروشگاه پاداش‌ها ثبت شد.`, 'success', 3000);
            return {ok: true, note: `پاداش «${title}» به فروشگاه اضافه شد.`};
          }

          case 'start_focus': {
            const title = pickString(p, ['title', 'name']) || 'جلسه تمرکز عمیق';
            setAiCoachOpen(false);
            setFocusTarget({
              title,
              taskId: typeof p.taskId === 'string' ? p.taskId : undefined,
              skillId: resolveSkillId(p),
              goalId: resolveGoalId(p),
            });
            return {ok: true, note: `تایمر تمرکز روی «${title}» باز شد.`};
          }

          case 'navigate': {
            if (p.tab === 'history') {
              const targetSub = p.subTab === 'obstacles' ? 'obstacles' : 'history';
              handleTourNavigate('progress', targetSub);
              return {ok: true, note: 'به بخش تاریخچه منتقل شدی.'};
            }
            const tab = ALLOWED_TABS.includes(p.tab as ActiveTab) ? (p.tab as ActiveTab) : 'today';
            const subTab = typeof p.subTab === 'string' ? p.subTab : undefined;
            handleTourNavigate(tab, subTab);
            return {ok: true, note: 'به بخش موردنظر منتقل شدی.'};
          }

          default:
            return {ok: false, note: 'نوع عملیات پشتیبانی نمی‌شود.'};
        }
      } catch (err) {
        return {
          ok: false,
          note:
            err instanceof Error
              ? `خطا در اجرای عملیات: ${err.message}`
              : 'خطای غیرمنتظره هنگام اجرای عملیات رخ داد.',
        };
      }
    },
    [
      todayKey,
      settings.defaultNotifyMinutes,
      settings.gamificationEnabled,
      settings.weeklyOffDays,
      settings.hapticsEnabled,
      settings.soundEnabled,
      settings.numeralSystem,
      settings.permanentNotifMode,
      applyRewardDelta,
      applyParallelBossDamage,
      restoreParallelBossHp,
      reconcilePerfectDayState,
      scheduleAchievementEval,
      handleTourNavigate,
      pushToast,
    ]
  );

  const handleTestNotification = useCallback(async () => {
    const sample = getRandomTestNotification(settings.numeralSystem);
    const perm = await requestNotificationPermission();
    let systemSent = false;
    if (perm === 'granted') {
      systemSent = await dispatchSystemNotification(sample.title, sample.body);
    }
    playReminderChime(settings.soundEnabled);
    triggerHaptic([40, 40, 40], settings.hapticsEnabled);
    pushToast(
      sample.title,
      systemSent ? sample.body : `${sample.body} (اعلان درون‌برنامه‌ای)`,
      'reminder',
      4500
    );
  }, [settings.numeralSystem, settings.soundEnabled, settings.hapticsEnabled, pushToast]);

  const handleResetLockFromLockScreen = useCallback(
    (newLock: AppLockConfig) => {
      handleUpdateSettings({...settings, appLock: newLock});
    },
    [settings, handleUpdateSettings]
  );

  const handleEditPlanFromToday = useCallback(() => {
    setIsEditingFromToday(true);
    setActiveTab('plan');
  }, []);

  const handleOpenGrowthFromToday = useCallback(() => {
    setActiveTab(settings.gamificationEnabled ? 'growth' : 'progress');
    window.scrollTo({
      top: 0,
      behavior: settings.performanceMode ? 'auto' : 'smooth',
    });
  }, [settings.gamificationEnabled, settings.performanceMode]);

  const handleEquipPrestigeTheme = useCallback(
    (presetId: AccentPresetId) => {
      handleUpdateSettings({...settings, accentPreset: presetId});
    },
    [settings, handleUpdateSettings]
  );

  const handleNotifyToast = useCallback(
    (title: string, msg?: string, type?: InAppToast['type']) => {
      pushToast(title, msg, type ?? 'info');
    },
    [pushToast]
  );

  const handleLockNow = useCallback(() => {
    setIsLocked(true);
  }, []);

  const handleOpenHubSubTab = useCallback(
    (subTab: PlanningCoreSubTab) => {
      setIsEditingFromToday(false);
      setPlanForcedMenu({subTab, token: Date.now()});
      setActiveTab('hub');
      window.scrollTo({
        top: 0,
        behavior: settings.performanceMode ? 'auto' : 'smooth',
      });
    },
    [settings.performanceMode]
  );

  const handleTabChange = useCallback((tab: ActiveTab) => {
    if (tab !== 'plan') setIsEditingFromToday(false);
    if (tab === 'settings' && activeTabRef.current === 'settings') {
      setSettingsResetToken((t) => t + 1);
    }
    setActiveTab(tab);
    window.scrollTo({
      top: 0,
      behavior: 'auto',
    });
  }, []);

  const handleOpenAICoach = useCallback(() => setAiCoachOpen(true), []);
  const handleCloseAICoach = useCallback(() => setAiCoachOpen(false), []);
  const handleCloseFocusModal = useCallback(() => setFocusTarget(null), []);
  const handleOpenAmbientFocusRoom = useCallback(() => {
    setFocusTarget(focusTimerEngine.getState().target ?? {title: 'جلسه تمرکز عمیق'});
  }, []);
  const handleOpenCoinsHistory = useCallback(() => setCoinHistoryOpen(true), []);
  const handleCloseCoinsHistory = useCallback(() => setCoinHistoryOpen(false), []);
  const handleOpenShopFromCoinModal = useCallback(() => {
    setCoinHistoryOpen(false);
    const gamOn = settingsRef.current.gamificationEnabled;
    setActiveTab(gamOn ? 'growth' : 'progress');
    if (gamOn) {
      setGrowthForcedSubTab({tab: 'shop', token: Date.now()});
    }
  }, []);
  const handleStartPlanningFromChild = useCallback(() => setActiveTab('plan'), []);
  const handleOpenGoalsManagerFromChild = useCallback(() => {
    setActiveTab('hub');
    setPlanForcedMenu({subTab: 'goals', token: Date.now()});
  }, []);
  const handleOpenDimensionsAnalyticsFromChild = useCallback(() => {
    setActiveTab('progress');
    setProgressForcedSubTab({tab: 'stats_dimensions_goals', token: Date.now()});
  }, []);
  const handleOpenOnboarding = useCallback(() => setOnboardingOpen(true), []);

  const visibleTabs = useMemo<ActiveTab[]>(
    () =>
      settings.gamificationEnabled
        ? ['plan', 'today', 'growth', 'progress', 'hub', 'settings']
        : ['plan', 'today', 'progress', 'hub', 'settings'],
    [settings.gamificationEnabled]
  );

  const swipeStartRef = useRef<{x: number; y: number; time: number} | null>(null);

  const handleMainTouchStart = useCallback(
    (e: React.TouchEvent<HTMLElement>) => {
      if (
        isLocked ||
        onboardingOpen ||
        Boolean(focusTarget) ||
        aiCoachOpen ||
        morningRecapOpen ||
        coinHistoryOpen ||
        e.touches.length !== 1
      ) {
        swipeStartRef.current = null;
        return;
      }
      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl?.closest(
          'input, textarea, select, [contenteditable="true"], [role="slider"], [data-no-swipe="true"]'
        )
      ) {
        swipeStartRef.current = null;
        return;
      }
      // Do not hijack horizontal scroll strips (e.g. horizontal chips, calendars, sliders)
      let cur: HTMLElement | null = targetEl;
      const rootEl = e.currentTarget;
      while (cur && cur !== rootEl) {
        if (cur.scrollWidth > cur.clientWidth + 6) {
          const ov = window.getComputedStyle(cur).overflowX;
          if (ov === 'auto' || ov === 'scroll') {
            swipeStartRef.current = null;
            return;
          }
        }
        cur = cur.parentElement;
      }
      const t = e.touches[0];
      swipeStartRef.current = {x: t.clientX, y: t.clientY, time: Date.now()};
    },
    [isLocked, onboardingOpen, focusTarget, aiCoachOpen, morningRecapOpen, coinHistoryOpen]
  );

  const handleMainTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLElement>) => {
      const start = swipeStartRef.current;
      swipeStartRef.current = null;
      if (!start || e.changedTouches.length !== 1) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;
      const dt = Date.now() - start.time;
      if (dt > 600 || Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.45) {
        return;
      }
      const curIdx = visibleTabs.indexOf(activeTab);
      if (curIdx === -1) return;
      // In RTL BottomNav: index 0 ('plan') sits on the right; index N-1 ('settings') sits on the left.
      // Swiping finger right (dx > 0) moves left to the next tab (curIdx + 1); swiping left moves right (curIdx - 1).
      const nextIdx = dx > 0 ? curIdx + 1 : curIdx - 1;
      if (nextIdx < 0 || nextIdx >= visibleTabs.length) return;
      triggerHaptic(8, settings.hapticsEnabled);
      handleTabChange(visibleTabs[nextIdx]);
    },
    [visibleTabs, activeTab, handleTabChange, settings.hapticsEnabled]
  );

  const yesterdayIncompleteCount = useMemo(() => {
    if (!yesterdayRecord) return 0;
    const existingIds = new Set(todayRecord.tasks.map((t) => t.id));
    return yesterdayRecord.tasks.filter(
      (t) =>
        !t.completed &&
        !t.carriedOverToTomorrow &&
        !existingIds.has(`carry_${yesterdayKey}_${t.id}`)
    ).length;
  }, [yesterdayRecord, todayRecord.tasks, yesterdayKey]);

  const selectableFocusTasks = useMemo<FocusTarget[]>(() => {
    const goalLookup = new Map(gamification.goals.map((g) => [g.id, g]));
    return todayRecord.tasks
      .filter((t) => !t.completed)
      .map((t) => {
        const g = t.goalId ? goalLookup.get(t.goalId) : undefined;
        return {
          taskId: t.id,
          title: t.title,
          skillId: t.skillId,
          goalId: t.goalId,
          goalTitle: g?.title,
          goalColor: g?.color,
        };
      });
  }, [todayRecord.tasks, gamification.goals]);

  const normalizedFreeze = useMemo(
    () => normalizeStreakFreezeState(gamification.streakFreeze, todayKey),
    [gamification.streakFreeze, todayKey]
  );
  const perfectDayBuffActive = gamification.perfectDayBuffDateKey === todayKey;
  const dayProtection = useMemo(
    () => getDayProtectionStatus(todayKey, settings.weeklyOffDays, normalizedFreeze),
    [todayKey, settings.weeklyOffDays, normalizedFreeze]
  );

  return (
    <MotionConfig
      reducedMotion={settings.performanceMode ? 'always' : 'user'}
      transition={settings.performanceMode ? {duration: 0} : undefined}
    >
      <div className="relative min-h-dvh text-[var(--text-primary)] overflow-x-clip">
        {/* Clean Dynamic Glassmorphic Aurora Backdrop */}
        <AmbientBackdrop performanceMode={settings.performanceMode} />

        {/* Subtle theme-harmonious status bar scrim when scrolled in fullscreen mode */}
        {settings.fullscreen !== false && (
          <div
            aria-hidden="true"
            className={`fullscreen-statusbar-scrim fixed top-0 inset-x-0 z-40 pointer-events-none transition-opacity duration-150 ${
              topScrolled ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}

        {/* Offline App Lock Screen */}
        {isLocked && settings.appLock.enabled && (
          <Suspense fallback={<div className="fixed inset-0 z-[200] bg-[var(--bg-canvas)]" />}>
            <AppLockScreen
              lockConfig={settings.appLock}
              numeralSystem={settings.numeralSystem}
              onUnlock={() => setIsLocked(false)}
              onResetLock={handleResetLockFromLockScreen}
            />
          </Suspense>
        )}

        {/* In-App Notifications, Rewards & Reminder Toast Stack */}
        <ToastContainer
          toasts={toasts}
          performanceMode={settings.performanceMode}
          onDismiss={dismissToast}
        />

        {/* Dedicated distraction-free Standalone Widget Mode (?widget=...) */}
        {standaloneWidget ? (
          <Suspense fallback={null}>
            <StandaloneWidgetScreen
              mode={standaloneWidget}
              todayKey={todayKey}
              todayRecord={todayRecord}
              days={days}
              routines={routines}
              gamification={gamification}
              settings={settings}
              onToggleTask={handleToggleTask}
              onToggleSubtask={handleToggleSubtask}
              onToggleRoutine={handleToggleRoutine}
              onToggleChelle={handleToggleChelleToday}
              onTriggerHabit={handleTriggerHabit}
              onExitStandalone={handleExitStandaloneWidget}
              onNavigateSection={(target) => {
                if (target === 'today' || target === 'plan') {
                  setActiveTab(target);
                } else {
                  handleOpenHubSubTab(target);
                }
              }}
            />
          </Suspense>
        ) : (
          <>

        {/* Interactive Live Spotlight / Coach Marks Tour */}
        {onboardingOpen && (
          <Suspense fallback={null}>
            <InteractiveSpotlightTour
              open={onboardingOpen}
              gamificationEnabled={settings.gamificationEnabled}
              numeralSystem={settings.numeralSystem}
              performanceMode={settings.performanceMode}
              onNavigate={handleTourNavigate}
              onFinish={handleFinishOnboarding}
            />
          </Suspense>
        )}

        {/* Morning Cron Recap Modal (Retroactive Check-Off for Yesterday) */}
        {morningRecapOpen && !isLocked && !onboardingOpen && (
          <Suspense fallback={null}>
            <MorningRecapModal
              open={true}
              yesterdayKey={yesterdayKey}
              yesterdayRecord={yesterdayRecord}
              routines={routines}
              num={settings.numeralSystem}
              onToggleYesterdayTask={handleToggleYesterdayTask}
              onCarryYesterdayTaskToToday={handleCarryYesterdayTaskToToday}
              onCarryAllIncompleteToToday={handleCarryAllYesterdayIncompleteToToday}
              onToggleYesterdayRoutine={handleToggleYesterdayRoutine}
              onSettleYesterdayPending={() => handleSettlePendingDay(yesterdayKey)}
              onStartNewDay={handleFinishMorningRecap}
            />
          </Suspense>
        )}

        {/* 3-Day Monthly Wheel of Life Review Reminder Modal (Days 1-3 of each Jalali month until completed) */}
        <AnimatePresence>
          {monthlyReviewPrompt && !isLocked && !onboardingOpen && !morningRecapOpen && (
            <motion.div
              initial={settings.performanceMode ? false : {opacity: 0}}
              animate={{opacity: 1}}
              exit={settings.performanceMode ? {opacity: 0, transition: {duration: 0}} : {opacity: 0}}
              transition={settings.performanceMode ? {duration: 0} : undefined}
              className={`fixed inset-0 z-[72] flex items-end sm:items-center justify-center p-4 keyboard-safe-overlay ${
                settings.performanceMode ? 'bg-black/75' : 'bg-black/65 backdrop-blur-sm'
              }`}
              onClick={() => setMonthlyReviewPrompt(null)}
            >
              <motion.div
                initial={settings.performanceMode ? false : {opacity: 0, y: 24, scale: 0.96}}
                animate={{opacity: 1, y: 0, scale: 1}}
                exit={
                  settings.performanceMode
                    ? {opacity: 0, transition: {duration: 0}}
                    : {opacity: 0, y: 20, scale: 0.96}
                }
                transition={
                  settings.performanceMode
                    ? {duration: 0}
                    : {type: 'spring', stiffness: 380, damping: 30}
                }
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md app-card-strong rounded-3xl p-5 space-y-4 keyboard-safe-sheet border border-[var(--border-strong)]"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="h-10 w-10 rounded-2xl btn-accent-grad flex items-center justify-center shrink-0">
                      <Compass className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <h3 className="text-base font-black text-[var(--text-primary)] leading-snug">
                        ارزیابی ماه گذشته ({monthlyReviewPrompt.monthLabel})
                      </h3>
                      <p className="text-[11px] font-bold text-amber-500 tabular-nums">
                        {formatDigits(
                          `${monthlyReviewPrompt.remainingDays} روز از مهلت ۳ روزه باقی مانده`,
                          settings.numeralSystem
                        )}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMonthlyReviewPrompt(null)}
                    aria-label="بستن یادآور ارزیابی ماهانه"
                    className="h-8 w-8 app-control flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                  وقت جمع‌بندی و امتیازدهی به ابعاد چرخ زندگی در ماه {monthlyReviewPrompt.monthLabel} است. با ثبت این ارزیابی، تصویر دقیقی از رشد ماهانه‌ات ثبت می‌شود.
                </p>

                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMonthlyReviewPrompt(null);
                      setActiveTab('progress');
                      setProgressForcedSubTab({
                        tab: 'stats_wheel_review',
                        token: Date.now() + Math.random(),
                      });
                      window.scrollTo({
                        top: 0,
                        behavior: settings.performanceMode ? 'auto' : 'smooth',
                      });
                    }}
                    className="flex-1 min-h-[44px] px-4 app-control btn-accent-grad text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Compass className="h-4 w-4 shrink-0" />
                    <span>ورود به صفحه ارزیابی ماه گذشته</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMonthlyReviewPrompt(null)}
                    className="sm:w-auto min-h-[42px] px-4 app-control glass-inset text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    بعداً یادآوری کن
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* BYOK OpenAI-Compatible AI Coach & Agent Drawer */}
        {aiCoachOpen && (
          <Suspense fallback={null}>
            <AICoachDrawer
              open={true}
              onClose={handleCloseAICoach}
              config={aiConfig}
              onUpdateConfig={handleUpdateAIConfig}
              todayKey={todayKey}
              days={days}
              routines={routines}
              gamification={gamification}
              settings={settings}
              onExecuteAction={handleExecuteAIAction}
            />
          </Suspense>
        )}

        {/* Advanced Focus Timer Modal */}
        {focusTarget && (
          <Suspense fallback={null}>
            <FocusTimerModal
              target={focusTarget}
              selectableTasks={selectableFocusTasks}
              settings={settings}
              skills={gamification.skills}
              onClose={handleCloseFocusModal}
              onCompleteSession={handleCompleteFocusSession}
            />
          </Suspense>
        )}

        {/* Coin Transaction Ledger Popup */}
        {coinHistoryOpen && (
          <Suspense fallback={null}>
            <CoinHistoryModal
              open={true}
              coins={gamification.coins}
              pendingCoins={gamification.pendingCoins ?? 0}
              transactions={gamification.coinHistory ?? []}
              numeralSystem={settings.numeralSystem}
              onClose={handleCloseCoinsHistory}
              onOpenShop={handleOpenShopFromCoinModal}
            />
          </Suspense>
        )}

        {/* Main Mobile-First Page Content Container — keep-alive visited tabs for instant zero-lag switching */}
        <main
          className="relative z-10 max-w-lg mx-auto px-4 pt-safe min-h-[75dvh]"
          onTouchStart={handleMainTouchStart}
          onTouchEnd={handleMainTouchEnd}
        >
          {/* Consolidated Permanent Non-Dismissible & Non-Swipeable Reminders Notification */}
          <PermanentRemindersNotif
            todayKey={todayKey}
            record={todayRecord}
            routines={routines}
            workouts={gamification.workouts ?? []}
            countdowns={gamification.countdowns}
            customReminders={gamification.customReminders ?? []}
            permanentNotifMode={settings.permanentNotifMode}
            numeralSystem={settings.numeralSystem}
          />

          {/* Persistent Focus Ambient Audio Player Bar */}
          <AmbientAudioTopBar onOpenFocusRoom={handleOpenAmbientFocusRoom} />
          {(activeTab === 'plan' || visitedTabs.has('plan')) && (
            <div className={activeTab === 'plan' ? '' : 'hidden'} aria-hidden={activeTab !== 'plan'}>
              <PlanPage
                isActive={activeTab === 'plan'}
                todayKey={todayKey}
                initialTasks={todayRecord.tasks}
                isEditingExisting={isEditingFromToday || todayRecord.tasks.length > 0}
                settings={settings}
                skills={gamification.skills}
                goals={gamification.goals}
                routines={routines}
                chelles={gamification.chelles ?? []}
                workouts={gamification.workouts ?? []}
                futureDayPlans={gamification.futureDayPlans ?? {}}
                days={days}
                presets={gamification.presets}
                forcedTourPanel={planForcedPanel}
                onSavePlan={handleSavePlan}
                onAcceptFuturePlanTasks={handleAcceptFuturePlanTasks}
                onOpenHubSubTab={handleOpenHubSubTab}
                onNotifyToast={handleNotifyToast}
              />
            </div>
          )}

          {(activeTab === 'today' || visitedTabs.has('today')) && (
            <div className={activeTab === 'today' ? '' : 'hidden'} aria-hidden={activeTab !== 'today'}>
              <TodayPage
                isActive={activeTab === 'today'}
                todayKey={todayKey}
                record={todayRecord}
                days={days}
                routines={routines}
                chelles={gamification.chelles ?? []}
                workouts={gamification.workouts ?? []}
                futureDayPlans={gamification.futureDayPlans ?? {}}
                settings={settings}
                skills={gamification.skills}
                goals={gamification.goals}
                habits={gamification.habits}
                characterClass={gamification.characterClass ?? 'warrior'}
                perfectDayBuffActive={perfectDayBuffActive}
                dayProtection={dayProtection}
                freezeDates={normalizedFreeze.usedDates}
                customMissedReasons={gamification.customMissedReasons}
                countdowns={gamification.countdowns}
                totalXp={gamification.totalXp}
                coins={gamification.coins}
                pendingCoins={gamification.pendingCoins ?? 0}
                todayPendingCoins={todayRecord.pendingCoins ?? 0}
                equippedEffect={gamification.profile.equippedEffect}
                onEditPlan={handleEditPlanFromToday}
                onOpenGrowth={handleOpenGrowthFromToday}
                onOpenCoinsHistory={handleOpenCoinsHistory}
                onStartFocus={setFocusTarget}
                onToggleTask={handleToggleTask}
                onToggleSubtask={handleToggleSubtask}
                onToggleRoutine={handleToggleRoutine}
                onToggleChelle={handleToggleChelleToday}
                onToggleWorkout={handleToggleWorkout}
                onToggleWorkoutExercise={handleToggleWorkoutExercise}
                onAcceptFuturePlanTasks={handleAcceptFuturePlanTasks}
                onTriggerHabit={handleTriggerHabit}
                onUndoHabit={handleUndoHabit}
                onSaveReflection={handleSaveReflection}
                onUpdateVoiceNotes={handleUpdateVoiceNotes}
                onUpdateTaskReasons={handleUpdateTaskReasons}
                onAddCustomMissedReason={handleAddCustomMissedReason}
                onCarryTaskToTomorrow={handleCarryTaskToTomorrow}
                onCelebrateComplete={handleCelebrateComplete}
                yesterdayIncompleteCount={yesterdayIncompleteCount}
                onMoveYesterdayTasksToToday={handleCarryAllYesterdayIncompleteToToday}
              />
            </div>
          )}

          {(activeTab === 'growth' || visitedTabs.has('growth')) && settings.gamificationEnabled && (
            <div className={activeTab === 'growth' ? '' : 'hidden'} aria-hidden={activeTab !== 'growth'}>
              <GrowthPage
                isActive={activeTab === 'growth'}
                section="rewards"
                todayKey={todayKey}
                days={days}
                routines={routines}
                settings={settings}
                gamification={gamification}
                forcedSubTab={growthForcedSubTab}
                onUpdateGamification={persistGamification}
                onEquipPrestigeTheme={handleEquipPrestigeTheme}
                onClaimCustomAchievement={handleClaimCustomAchievement}
                onOpenCoinsHistory={handleOpenCoinsHistory}
                onStartPlanning={handleStartPlanningFromChild}
                onNotifyToast={handleNotifyToast}
              />
            </div>
          )}

          {(activeTab === 'progress' || visitedTabs.has('progress')) && (
            <div className={activeTab === 'progress' ? '' : 'hidden'} aria-hidden={activeTab !== 'progress'}>
              <GrowthPage
                isActive={activeTab === 'progress'}
                section="progress"
                todayKey={todayKey}
                days={days}
                routines={routines}
                settings={settings}
                gamification={gamification}
                forcedSubTab={progressForcedSubTab}
                onUpdateGamification={persistGamification}
                onEquipPrestigeTheme={handleEquipPrestigeTheme}
                onClaimCustomAchievement={handleClaimCustomAchievement}
                onOpenCoinsHistory={handleOpenCoinsHistory}
                onSettlePendingDay={handleSettlePendingDay}
                onSaveHistoryReflection={handleSaveHistoryReflection}
                onUpdateHistoryVoiceNotes={handleUpdateHistoryVoiceNotes}
                onStartPlanning={handleStartPlanningFromChild}
                onOpenGoalsManager={handleOpenGoalsManagerFromChild}
                onNotifyToast={handleNotifyToast}
              />
            </div>
          )}

          {(activeTab === 'hub' || visitedTabs.has('hub')) && (
            <div className={activeTab === 'hub' ? '' : 'hidden'} aria-hidden={activeTab !== 'hub'}>
              <PlanningCorePage
                isActive={activeTab === 'hub'}
                forcedSubTab={planForcedMenu}
                todayKey={todayKey}
                days={days}
                focusSessions={gamification.focusSessions}
                settings={settings}
                routines={routines}
                gamification={gamification}
                onUpdateSettings={handleUpdateSettings}
                onUpdateRoutines={handleUpdateRoutines}
                onUpdateGamification={persistGamification}
                onSaveHabit={handleSaveHabit}
                onDeleteHabit={handleDeleteHabit}
                onSaveChelle={handleSaveChelle}
                onDeleteChelle={handleDeleteChelle}
                onToggleChelleToday={handleToggleChelleToday}
                onToggleChelleActive={handleToggleChelleActive}
                onRestartChelle={handleRestartChelle}
                onSaveGoal={handleSaveGoal}
                onDeleteGoal={handleDeleteGoal}
                onCompleteGoal={handleCompleteGoal}
                onUpdateGoalStatus={handleUpdateGoalStatus}
                onToggleGoalMilestone={handleToggleGoalMilestone}
                onOpenDimensionsAnalytics={handleOpenDimensionsAnalyticsFromChild}
                onNotifyToast={handleNotifyToast}
              />
            </div>
          )}

          {(activeTab === 'settings' || visitedTabs.has('settings')) && (
            <div className={activeTab === 'settings' ? '' : 'hidden'} aria-hidden={activeTab !== 'settings'}>
              <SettingsPage
                isActive={activeTab === 'settings'}
                todayKey={todayKey}
                days={days}
                focusSessions={gamification.focusSessions}
                settings={settings}
                routines={routines}
                gamification={gamification}
                onUpdateSettings={handleUpdateSettings}
                onUpdateGamification={persistGamification}
                onToggleStreakFreeze={handleToggleStreakFreeze}
                onExportBackup={handleExportBackup}
                onImportBackup={handleImportBackup}
                onManualBackupNow={handleManualBackupNow}
                onOpenOnboarding={handleOpenOnboarding}
                onClearAllData={handleClearAllData}
                onTestNotification={handleTestNotification}
                onLockNow={handleLockNow}
                onNotifyToast={handleNotifyToast}
                aiConfig={aiConfig}
                onUpdateAIConfig={handleUpdateAIConfig}
                onOpenAICoach={handleOpenAICoach}
                forcedAccordion={settingsForcedAccordion}
                resetToken={settingsResetToken}
              />
            </div>
          )}
        </main>

        {/* Compact Floating AI Coach Trigger (Hidden while virtual keyboard is open) */}
        {!isLocked && !onboardingOpen && !focusTarget && !aiCoachOpen && !morningRecapOpen && (
          <div
            className={`fixed left-3.5 sm:left-5 z-35 pointer-events-none hide-on-keyboard transition-[opacity,transform] duration-150 ${
              activeTab === 'plan' ? 'bottom-[9.2rem]' : 'bottom-[5.4rem]'
            }`}
          >
            <button
              type="button"
              onClick={handleOpenAICoach}
              aria-label="باز کردن مربی هوشمند"
              title="مربی هوشمند"
              className="pointer-events-auto h-12 w-12 rounded-2xl btn-accent-grad flex items-center justify-center cursor-pointer active:scale-95 transition-transform duration-100"
            >
              <Bot className="h-5.5 w-5.5" />
            </button>
          </div>
        )}

        {/* Floating Icon-Only Glassmorphic Bottom Navigation Dock */}
        <BottomNav
          activeTab={activeTab}
          gamificationEnabled={settings.gamificationEnabled}
          performanceMode={settings.performanceMode}
          onChange={handleTabChange}
        />
          </>
        )}
      </div>
    </MotionConfig>
  );
}
