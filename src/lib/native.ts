import {Capacitor} from '@capacitor/core';
import {App as CapacitorApp} from '@capacitor/app';
import {Directory, Encoding, Filesystem} from '@capacitor/filesystem';
import {LocalNotifications} from '@capacitor/local-notifications';
import {
  AppSettings,
  BackupPayload,
  ChelleItem,
  CustomReminderItem,
  DayRecord,
  FutureDayPlan,
  GamificationState,
  NumeralSystem,
  RoutineItem,
  WorkoutPlanItem,
  getScheduleReminders,
} from '../types';
import {
  dateKeyToJalaliKey,
  diffDateKeysInDays,
  formatDigits,
  getPersianWeekdayIndex,
  pad2,
  parseDateKey,
  shiftDateKey,
  timeToMinutes,
} from './jalali';
import {buildMotivationalReminder} from './notifications';
import {
  buildChelleReminderMessage,
  getActiveChellesForDate,
  getChelleDailyNotificationSlots,
  isChelleCompletedOnDate,
} from './chelle';
import {getActiveWorkoutsForDate} from './workouts';

const AUTO_BACKUP_DATE_KEY = 'roozdar_last_auto_backup_date';
const REMINDER_CHANNEL_ID = 'roozdar_reminders';
const CHELLE_CHANNEL_ID = 'roozdar_chelle';
const ONGOING_CHANNEL_ID = 'roozdar_ongoing';
const SCHEDULED_ID_MIN = 10_000;
const SCHEDULED_ID_MAX = 89_999;
const ONGOING_NOTIFICATION_ID = 99_001;

export interface NativeNotificationTapPayload {
  kind?: string;
  dateKey?: string;
  targetTab?: 'today' | 'plan';
}

export function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isNativeAndroid(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

// ============================================================================
// MODAL BACK-BUTTON REGISTRY (For Android Hardware Back Button)
// ============================================================================

const modalCloseStack: Array<() => void> = [];

export function registerBackHandler(closeFn: () => void): () => void {
  modalCloseStack.push(closeFn);
  return () => {
    const idx = modalCloseStack.lastIndexOf(closeFn);
    if (idx >= 0) modalCloseStack.splice(idx, 1);
  };
}

export function tryConsumeBackModal(): boolean {
  if (modalCloseStack.length === 0) return false;
  const top = modalCloseStack[modalCloseStack.length - 1];
  try {
    top();
    return true;
  } catch {
    return false;
  }
}

export function setupAndroidBackButton(options: {
  isOnHomeTab: () => boolean;
  goHome: () => void;
  onFirstExitWarning: () => void;
}): () => void {
  if (!isNativePlatform()) return () => {};

  let lastBackPressAt = 0;
  let listenerHandle: {remove: () => Promise<void>} | null = null;
  let disposed = false;

  void CapacitorApp.addListener('backButton', () => {
    // 1. Close topmost open modal/sheet first
    if (tryConsumeBackModal()) {
      return;
    }

    // 2. Navigate back to main tab if on another tab
    if (!options.isOnHomeTab()) {
      options.goHome();
      return;
    }

    // 3. Double-press within 2.2 seconds to exit app
    const now = Date.now();
    if (now - lastBackPressAt < 2200) {
      void CapacitorApp.exitApp();
    } else {
      lastBackPressAt = now;
      options.onFirstExitWarning();
    }
  }).then((handle) => {
    if (disposed) {
      void handle.remove();
    } else {
      listenerHandle = handle;
    }
  });

  return () => {
    disposed = true;
    if (listenerHandle) {
      void listenerHandle.remove();
    }
  };
}

export function setupAndroidAppLifecycle(options: {
  onPause?: () => void;
  onResume?: () => void;
}): () => void {
  if (!isNativePlatform()) return () => {};

  let listenerHandle: {remove: () => Promise<void>} | null = null;
  let disposed = false;

  void CapacitorApp.addListener('appStateChange', ({isActive}) => {
    try {
      if (isActive) {
        options.onResume?.();
      } else {
        options.onPause?.();
      }
    } catch {
      // Prevent lifecycle callback errors from crashing native bridge
    }
  }).then((handle) => {
    if (disposed) {
      void handle.remove();
    } else {
      listenerHandle = handle;
    }
  });

  return () => {
    disposed = true;
    if (listenerHandle) {
      void listenerHandle.remove();
    }
  };
}

// ============================================================================
// NATIVE CAPACITOR LOCAL NOTIFICATIONS (Android Background, Ongoing & Tap Handling)
// ============================================================================

let channelsInitialized = false;

async function ensureAndroidNotificationChannels(): Promise<void> {
  if (!isNativeAndroid() || channelsInitialized) return;
  try {
    await LocalNotifications.createChannel({
      id: REMINDER_CHANNEL_ID,
      name: 'یادآورهای روزدار',
      description: 'یادآورهای زمان‌بندی‌شده کارها و روتین‌های روزانه',
      importance: 4,
      visibility: 1,
      lights: true,
      lightColor: '#2563eb',
      vibration: true,
    });
    await LocalNotifications.createChannel({
      id: CHELLE_CHANNEL_ID,
      name: 'یادآورهای چله ۴۰ روزه',
      description: 'یادآوری‌های مهم هر ۵ ساعت یک‌بار برای حفظ زنجیره چله و هشدار پایان روز',
      importance: 5,
      visibility: 1,
      lights: true,
      lightColor: '#d97706',
      vibration: true,
    });
    await LocalNotifications.createChannel({
      id: ONGOING_CHANNEL_ID,
      name: 'یادآوری دائمی فعال',
      description: 'نمایش خلاصه بی‌صدای یادآورها و رویدادهای فعال در نوار اعلان',
      importance: 2,
      visibility: 1,
      lights: false,
      vibration: false,
    });
    channelsInitialized = true;
  } catch {
    // Safe ignore if channel already exists or unsupported
  }
}

export function setupNativeNotificationListeners(options: {
  onNotificationTap?: (payload: NativeNotificationTapPayload) => void;
}): () => void {
  if (!isNativePlatform()) return () => {};

  let actionHandle: {remove: () => Promise<void>} | null = null;
  let disposed = false;

  void LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
    try {
      const extra =
        event.notification?.extra && typeof event.notification.extra === 'object'
          ? (event.notification.extra as Record<string, unknown>)
          : {};
      options.onNotificationTap?.({
        kind: typeof extra.kind === 'string' ? extra.kind : undefined,
        dateKey: typeof extra.dateKey === 'string' ? extra.dateKey : undefined,
        targetTab: extra.targetTab === 'plan' ? 'plan' : 'today',
      });
    } catch {
      // Ignore malformed notification payloads
    }
  }).then((handle) => {
    if (disposed) {
      void handle.remove();
    } else {
      actionHandle = handle;
    }
  });

  return () => {
    disposed = true;
    if (actionHandle) {
      void actionHandle.remove();
    }
  };
}

export async function requestNativeNotificationPermission(): Promise<'granted' | 'denied' | 'default'> {
  if (!isNativePlatform()) return 'default';
  try {
    await ensureAndroidNotificationChannels();
    const check = await LocalNotifications.checkPermissions();
    if (check.display === 'granted') return 'granted';
    const req = await LocalNotifications.requestPermissions();
    return req.display === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}

export async function checkNativeNotificationPermission(): Promise<'granted' | 'denied' | 'default'> {
  if (!isNativePlatform()) return 'default';
  try {
    const check = await LocalNotifications.checkPermissions();
    if (check.display === 'granted') return 'granted';
    if (check.display === 'denied') return 'denied';
    return 'default';
  } catch {
    return 'default';
  }
}

export async function checkNativeExactAlarmStatus(): Promise<'granted' | 'denied' | 'default'> {
  if (!isNativeAndroid()) return 'granted';
  try {
    const status = await LocalNotifications.checkExactNotificationSetting();
    if (status.exact_alarm === 'granted') return 'granted';
    if (status.exact_alarm === 'denied') return 'denied';
    return 'default';
  } catch {
    return 'default';
  }
}

export async function openNativeExactAlarmSettings(): Promise<'granted' | 'denied' | 'default'> {
  if (!isNativeAndroid()) return 'granted';
  try {
    const status = await LocalNotifications.changeExactNotificationSetting();
    if (status.exact_alarm === 'granted') return 'granted';
    if (status.exact_alarm === 'denied') return 'denied';
    return 'default';
  } catch {
    return 'default';
  }
}

export async function dispatchNativeImmediateNotification(
  title: string,
  body: string
): Promise<boolean> {
  if (!isNativePlatform()) return false;
  try {
    await ensureAndroidNotificationChannels();
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return false;
    // Keep immediate IDs strictly in 90_000..98_999 so ONGOING_NOTIFICATION_ID (99_001) never collides
    const id = 90_000 + Math.floor(Math.random() * 8_999);
    await LocalNotifications.schedule({
      notifications: [
        {
          id,
          title,
          body,
          largeBody: body,
          channelId: REMINDER_CHANNEL_ID,
          autoCancel: true,
          extra: {kind: 'immediate', targetTab: 'today'},
          schedule: {at: new Date(Date.now() + 300), allowWhileIdle: true},
        },
      ],
    });
    return true;
  } catch {
    return false;
  }
}

export async function syncNativeOngoingNotification(
  title: string,
  body: string,
  summaryLabel?: string
): Promise<boolean> {
  if (!isNativePlatform()) return false;
  try {
    await ensureAndroidNotificationChannels();
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return false;

    const lines = body
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 5);

    const hasBody = lines.length > 0;
    await LocalNotifications.schedule({
      notifications: [
        {
          id: ONGOING_NOTIFICATION_ID,
          title,
          body: hasBody ? lines[0] : '',
          ...(hasBody ? {largeBody: body} : {}),
          summaryText: hasBody ? summaryLabel : undefined,
          channelId: ONGOING_CHANNEL_ID,
          ongoing: true,
          autoCancel: false,
          extra: {kind: 'ongoing', targetTab: 'today'},
        },
      ],
    });
    return true;
  } catch {
    return false;
  }
}

export async function clearNativeOngoingNotification(): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await LocalNotifications.cancel({
      notifications: [{id: ONGOING_NOTIFICATION_ID}],
    });
  } catch {
    // Ignore if not pending
  }
  try {
    await LocalNotifications.removeDeliveredNotifications({
      notifications: [
        {
          id: ONGOING_NOTIFICATION_ID,
          title: '',
          body: '',
        },
      ],
    });
  } catch {
    // Ignore if not currently in shade
  }
}

export async function isNativeOngoingDelivered(): Promise<boolean> {
  if (!isNativePlatform()) return true;
  try {
    const delivered = await LocalNotifications.getDeliveredNotifications();
    return delivered.notifications.some((n) => n.id === ONGOING_NOTIFICATION_ID);
  } catch {
    return true;
  }
}

function stableHashId(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const span = SCHEDULED_ID_MAX - SCHEDULED_ID_MIN;
  return SCHEDULED_ID_MIN + (Math.abs(hash) % span);
}

/**
 * Syncs all upcoming scheduled tasks and routines directly to Android OS AlarmManager
 * via @capacitor/local-notifications so alerts fire reliably in background & lock screen.
 */
export async function syncNativeScheduledNotifications(
  todayKey: string,
  days: Record<string, DayRecord>,
  routines: RoutineItem[],
  numeralSystem: NumeralSystem,
  dayStartHour = 0,
  chelles: ChelleItem[] = [],
  workouts: WorkoutPlanItem[] = [],
  customReminders: CustomReminderItem[] = [],
  futureDayPlans: Record<string, FutureDayPlan> = {}
): Promise<void> {
  if (!isNativePlatform()) return;

  try {
    await ensureAndroidNotificationChannels();
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;

    // Cancel existing scheduled task/routine alerts before re-scheduling fresh ones
    const pending = await LocalNotifications.getPending();
    const toCancel = pending.notifications.filter(
      (n) => n.id >= SCHEDULED_ID_MIN && n.id <= SCHEDULED_ID_MAX
    );
    if (toCancel.length > 0) {
      await LocalNotifications.cancel({
        notifications: toCancel.map((n) => ({id: n.id})),
      });
    }

    const safeCutoffHour = Math.max(0, Math.min(6, Math.floor(Number(dayStartHour) || 0)));
    const cutoffMin = safeCutoffHour * 60;
    const nowMs = Date.now();
    const usedIds = new Set<number>();
    const notifications: Array<{
      id: number;
      title: string;
      body: string;
      largeBody: string;
      channelId: string;
      autoCancel: boolean;
      extra: NativeNotificationTapPayload;
      schedule: {at: Date; allowWhileIdle: boolean};
    }> = [];

    const allocId = (seed: string): number => {
      let id = stableHashId(seed);
      while (usedIds.has(id)) {
        id = id >= SCHEDULED_ID_MAX ? SCHEDULED_ID_MIN : id + 1;
      }
      usedIds.add(id);
      return id;
    };

    // Schedule today & tomorrow tasks + next 3 days routines
    const candidateDates = [
      todayKey,
      shiftDateKey(todayKey, 1),
      shiftDateKey(todayKey, 2),
    ];

    for (const dateKey of candidateDates) {
      const baseDate = parseDateKey(dateKey);
      const rec = days[dateKey];

      // 1. Tasks
      if (rec) {
        for (const task of rec.tasks) {
          if (task.completed) continue;
          if (!task.schedule || task.schedule.mode === 'none' || !task.schedule.notifyEnabled) continue;
          const rawStartMin = timeToMinutes(task.schedule.startTime);
          if (rawStartMin === null) continue;
          const startMin =
            cutoffMin > 0 && rawStartMin < cutoffMin ? rawStartMin + 1440 : rawStartMin;

          for (const leadMins of getScheduleReminders(task.schedule)) {
            const triggerMin = Math.max(0, startMin - leadMins);
            const fireDate = new Date(
              baseDate.getFullYear(),
              baseDate.getMonth(),
              baseDate.getDate() + Math.floor(triggerMin / 1440),
              Math.floor((triggerMin % 1440) / 60),
              triggerMin % 60,
              0,
              0
            );
            if (fireDate.getTime() <= nowMs + 800) continue;

            const msg = buildMotivationalReminder(
              task.title,
              leadMins,
              task.schedule.startTime,
              numeralSystem
            );
            notifications.push({
              id: allocId(`task:${dateKey}:${task.id}:${leadMins}`),
              title: msg.title,
              body: msg.body,
              largeBody: msg.body,
              channelId: REMINDER_CHANNEL_ID,
              autoCancel: true,
              extra: {kind: 'task', dateKey, targetTab: 'today'},
              schedule: {at: fireDate, allowWhileIdle: true},
            });
          }
        }
      }

      // 2. Active routines for this date
      const weekday = getPersianWeekdayIndex(dateKey);
      for (const routine of routines) {
        if (!routine.active) continue;
        if (routine.frequency === 'weekdays' && !routine.daysOfWeek.includes(weekday)) continue;
        if (rec?.routineCompletions?.[routine.id]) continue;
        if (!routine.schedule || routine.schedule.mode === 'none' || !routine.schedule.notifyEnabled) continue;
        const rawStartMin = timeToMinutes(routine.schedule.startTime);
        if (rawStartMin === null) continue;
        const startMin =
          cutoffMin > 0 && rawStartMin < cutoffMin ? rawStartMin + 1440 : rawStartMin;

        for (const leadMins of getScheduleReminders(routine.schedule)) {
          const triggerMin = Math.max(0, startMin - leadMins);
          const fireDate = new Date(
            baseDate.getFullYear(),
            baseDate.getMonth(),
            baseDate.getDate() + Math.floor(triggerMin / 1440),
            Math.floor((triggerMin % 1440) / 60),
            triggerMin % 60,
            0,
            0
          );
          if (fireDate.getTime() <= nowMs + 800) continue;

          const msg = buildMotivationalReminder(
            routine.title,
            leadMins,
            routine.schedule.startTime,
            numeralSystem
          );
          notifications.push({
            id: allocId(`routine:${dateKey}:${routine.id}:${leadMins}`),
            title: msg.title,
            body: msg.body,
            largeBody: msg.body,
            channelId: REMINDER_CHANNEL_ID,
            autoCancel: true,
            extra: {kind: 'routine', dateKey, targetTab: 'today'},
            schedule: {at: fireDate, allowWhileIdle: true},
          });
        }
      }
      // 3. Active 40-day Chelles — escalating every-5-hour alerts (auto-skipped & cancelled when completed)
      if (chelles.length > 0) {
        const activeChelles = getActiveChellesForDate(dateKey, chelles);
        const chelleSlots = getChelleDailyNotificationSlots(safeCutoffHour);
        for (const ch of activeChelles) {
          if (!ch.notifyEnabled) continue;
          if (isChelleCompletedOnDate(ch, dateKey) || rec?.chelleCompletions?.[ch.id]) continue;
          for (const slot of chelleSlots) {
            const fireDate = new Date(
              baseDate.getFullYear(),
              baseDate.getMonth(),
              baseDate.getDate() + Math.floor(slot.triggerMin / 1440),
              Math.floor((slot.triggerMin % 1440) / 60),
              slot.triggerMin % 60,
              0,
              0
            );
            if (fireDate.getTime() <= nowMs + 800) continue;

            const msg = buildChelleReminderMessage(ch, dateKey, slot, numeralSystem);
            notifications.push({
              id: allocId(`chelle:${dateKey}:${ch.id}:slot_${slot.slotIndex}`),
              title: msg.title,
              body: msg.body,
              largeBody: msg.body,
              channelId: CHELLE_CHANNEL_ID,
              autoCancel: true,
              extra: {kind: 'chelle', dateKey, targetTab: 'today'},
              schedule: {at: fireDate, allowWhileIdle: true},
            });
          }
        }
      }

      // 4. Active Workouts
      if (workouts.length > 0) {
        const activeWorkouts = getActiveWorkoutsForDate(dateKey, workouts);
        for (const workout of activeWorkouts) {
          if (rec?.workoutCompletions?.[workout.id]) continue;
          if (!workout.schedule || workout.schedule.mode === 'none' || !workout.schedule.notifyEnabled) continue;
          const rawStartMin = timeToMinutes(workout.schedule.startTime);
          if (rawStartMin === null) continue;
          const startMin =
            cutoffMin > 0 && rawStartMin < cutoffMin ? rawStartMin + 1440 : rawStartMin;

          for (const leadMins of getScheduleReminders(workout.schedule)) {
            const triggerMin = Math.max(0, startMin - leadMins);
            const fireDate = new Date(
              baseDate.getFullYear(),
              baseDate.getMonth(),
              baseDate.getDate() + Math.floor(triggerMin / 1440),
              Math.floor((triggerMin % 1440) / 60),
              triggerMin % 60,
              0,
              0
            );
            if (fireDate.getTime() <= nowMs + 800) continue;

            const msg = buildMotivationalReminder(
              `${workout.title} (ورزش)`,
              leadMins,
              workout.schedule.startTime,
              numeralSystem
            );
            notifications.push({
              id: allocId(`workout:${dateKey}:${workout.id}:${leadMins}`),
              title: msg.title,
              body: msg.body,
              largeBody: msg.body,
              channelId: REMINDER_CHANNEL_ID,
              autoCancel: true,
              extra: {kind: 'workout', dateKey, targetTab: 'today'},
              schedule: {at: fireDate, allowWhileIdle: true},
            });
          }
        }
      }

      // 5. Custom Timed Reminders
      for (const cr of customReminders) {
        if (!cr.active || !cr.timedNotifyEnabled) continue;
        if (cr.targetDateKey && cr.activateDaysBefore !== undefined) {
          const daysLeft = diffDateKeysInDays(dateKey, cr.targetDateKey);
          if (daysLeft < 0 || daysLeft > cr.activateDaysBefore) continue;
        }
        let matchesDay = false;
        if (cr.repeatMode === 'daily') matchesDay = true;
        else if (cr.repeatMode === 'weekdays') matchesDay = cr.daysOfWeek.includes(weekday);
        else if (cr.repeatMode === 'once' || cr.repeatMode === 'none') {
          matchesDay = !cr.targetDateKey || cr.targetDateKey === dateKey;
        }
        if (!matchesDay) continue;

        const rawStartMin = timeToMinutes(cr.time);
        if (rawStartMin === null) continue;
        const startMin =
          cutoffMin > 0 && rawStartMin < cutoffMin ? rawStartMin + 1440 : rawStartMin;
        const fireDate = new Date(
          baseDate.getFullYear(),
          baseDate.getMonth(),
          baseDate.getDate() + Math.floor(startMin / 1440),
          Math.floor((startMin % 1440) / 60),
          startMin % 60,
          0,
          0
        );
        if (fireDate.getTime() <= nowMs + 800) continue;

        const bodyText = formatDigits(cr.customText.trim() || cr.title, numeralSystem);
        notifications.push({
          id: allocId(`custom:${dateKey}:${cr.id}:${cr.time}`),
          title: `⏰ ${cr.title}`,
          body: bodyText,
          largeBody: bodyText,
          channelId: REMINDER_CHANNEL_ID,
          autoCancel: true,
          extra: {kind: 'custom', dateKey, targetTab: 'today'},
          schedule: {at: fireDate, allowWhileIdle: true},
        });
      }

      // 6. Future Day Plans (08:30 arrival alert + 20:00 night-before alert for next day)
      const dayPlan = futureDayPlans[dateKey];
      if (dayPlan) {
        const pendingTasks = dayPlan.suggestedTasks.filter((t) => !t.accepted);
        if (dayPlan.note.trim() || pendingTasks.length > 0) {
          const morningFire = new Date(
            baseDate.getFullYear(),
            baseDate.getMonth(),
            baseDate.getDate(),
            8,
            30,
            0,
            0
          );
          if (morningFire.getTime() > nowMs + 800) {
            const parts: string[] = [];
            if (dayPlan.note.trim()) parts.push(dayPlan.note.trim().slice(0, 90));
            if (pendingTasks.length > 0) {
              parts.push(
                formatDigits(`${pendingTasks.length} کار پیشنهادی آماده تایید است`, numeralSystem)
              );
            }
            const body = parts.join(' · ');
            notifications.push({
              id: allocId(`future_morning:${dateKey}`),
              title: '📅 یادداشت و برنامه پیشنهادی امروز',
              body,
              largeBody: body,
              channelId: REMINDER_CHANNEL_ID,
              autoCancel: true,
              extra: {kind: 'future_plan', dateKey, targetTab: 'today'},
              schedule: {at: morningFire, allowWhileIdle: true},
            });
          }
        }
      }

      const nextDateKey = shiftDateKey(dateKey, 1);
      const nextDayPlan = futureDayPlans[nextDateKey];
      if (nextDayPlan && (nextDayPlan.note.trim() || nextDayPlan.suggestedTasks.length > 0)) {
        const eveningFire = new Date(
          baseDate.getFullYear(),
          baseDate.getMonth(),
          baseDate.getDate(),
          20,
          0,
          0,
          0
        );
        if (eveningFire.getTime() > nowMs + 800) {
          const parts: string[] = [];
          if (nextDayPlan.note.trim()) parts.push(nextDayPlan.note.trim().slice(0, 90));
          if (nextDayPlan.suggestedTasks.length > 0) {
            parts.push(
              formatDigits(
                `${nextDayPlan.suggestedTasks.length} کار پیشنهادی برای فردا ثبت کرده‌ای`,
                numeralSystem
              )
            );
          }
          const body = parts.join(' · ');
          notifications.push({
            id: allocId(`future_eve:${nextDateKey}`),
            title: '🌙 یادآوری برنامه فردا',
            body,
            largeBody: body,
            channelId: REMINDER_CHANNEL_ID,
            autoCancel: true,
            extra: {kind: 'future_plan', dateKey: nextDateKey, targetTab: 'today'},
            schedule: {at: eveningFire, allowWhileIdle: true},
          });
        }
      }
    }

    if (notifications.length > 0) {
      // Android caps concurrent alarms cleanly; keep up to 54 nearest upcoming alerts
      notifications.sort((a, b) => a.schedule.at.getTime() - b.schedule.at.getTime());
      await LocalNotifications.schedule({
        notifications: notifications.slice(0, 54),
      });
    }
  } catch {
    // Graceful fallback without breaking UI
  }
}

// ============================================================================
// AUTOMATIC SILENT DAILY BACKUP (@capacitor/filesystem + Web Fallback)
// ============================================================================

export function buildBackupFilename(now = new Date()): string {
  const yyyy = now.getFullYear();
  const mm = pad2(now.getMonth() + 1);
  const dd = pad2(now.getDate());
  const hh = pad2(now.getHours());
  const min = pad2(now.getMinutes());
  const sec = pad2(now.getSeconds());
  return `roozdar-backup-${yyyy}-${mm}-${dd}_${hh}-${min}-${sec}.json`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback to textarea selection for Android WebView
  }
  try {
    if (typeof document === 'undefined') return false;
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export function hasAnyUserData(
  days: Record<string, DayRecord>,
  routines: RoutineItem[],
  gamification: GamificationState
): boolean {
  if (routines.length > 0) return true;
  if (gamification.goals.length > 0) return true;
  if (gamification.skills.length > 0) return true;
  if (gamification.habits.length > 0) return true;
  if ((gamification.chelles?.length ?? 0) > 0) return true;
  if ((gamification.workouts?.length ?? 0) > 0) return true;
  if ((gamification.mediaLists?.length ?? 0) > 0) return true;
  if ((gamification.freeNoteTopics?.length ?? 0) > 0) return true;
  if ((gamification.customReminders?.length ?? 0) > 0) return true;
  if (Object.keys(gamification.futureDayPlans ?? {}).length > 0) return true;
  if (Object.keys(gamification.monthlyReviews ?? {}).length > 0) return true;
  if (gamification.totalXp > 0 || gamification.coins > 0) return true;
  for (const rec of Object.values(days)) {
    if (rec.tasks.length > 0) return true;
    if (rec.reflection.savedAt || rec.reflection.mood !== null) return true;
  }
  return false;
}

export function getLastAutoBackupDateKey(): string | null {
  try {
    return localStorage.getItem(AUTO_BACKUP_DATE_KEY);
  } catch {
    return null;
  }
}

export function markAutoBackupDone(todayKey: string): void {
  try {
    localStorage.setItem(AUTO_BACKUP_DATE_KEY, todayKey);
  } catch {
    // Ignore
  }
}

export interface BackupSaveResult {
  ok: boolean;
  location: string;
  filename: string;
}

async function tryWriteNativeFile(
  directory: Directory,
  folderPath: string,
  filename: string,
  jsonText: string
): Promise<string | null> {
  const tryNames = [
    filename,
    filename.replace(/\.json$/i, `_${Date.now().toString(36)}.json`),
  ];
  for (const name of tryNames) {
    const relPath = folderPath ? `${folderPath}/${name}` : name;
    try {
      await Filesystem.writeFile({
        path: relPath,
        data: jsonText,
        directory,
        encoding: Encoding.UTF8,
        recursive: true,
      });
      return relPath;
    } catch {
      // Retry with unique suffix in case Android Scoped Storage denies overwriting an existing MediaStore file
    }
  }
  return null;
}

/**
 * Exports a manual backup file reliably across both Android 10-15 Scoped Storage and Web browsers.
 */
export async function exportManualBackupFile(
  payload: BackupPayload,
  customFilename?: string
): Promise<BackupSaveResult> {
  const filename = customFilename || buildBackupFilename(new Date());
  const jsonText = JSON.stringify(payload, null, 2);

  if (isNativePlatform()) {
    const docsWritten = await tryWriteNativeFile(
      Directory.Documents,
      'Roozdar-Backups',
      filename,
      jsonText
    );
    if (docsWritten) {
      const actualName = docsWritten.split('/').pop() || filename;
      return {ok: true, location: `Documents/${docsWritten}`, filename: actualName};
    }

    const dlWritten = await tryWriteNativeFile(
      Directory.ExternalStorage,
      'Download/Roozdar-Backups',
      filename,
      jsonText
    );
    if (dlWritten) {
      const actualName = dlWritten.split('/').pop() || filename;
      return {ok: true, location: dlWritten, filename: actualName};
    }

    const dataWritten = await tryWriteNativeFile(
      Directory.Data,
      'backups',
      filename,
      jsonText
    );
    if (dataWritten) {
      const actualName = dataWritten.split('/').pop() || filename;
      return {
        ok: true,
        location: `حافظه داخلی برنامه (${dataWritten})`,
        filename: actualName,
      };
    }
  }

  try {
    const blob = new Blob([jsonText], {type: 'application/json;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    return {ok: true, location: filename, filename};
  } catch {
    return {ok: false, location: '', filename};
  }
}

/**
 * Saves backup JSON silently without any confirmation dialog.
 * - Android Native: Download/Roozdar-Backups/roozdar-backup-YYYY-MM-DD_HH-mm.json
 * - Web Browser: silent automatic download roozdar-backup-YYYY-MM-DD_HH-mm.json
 */
export async function saveBackupFileSilently(
  payload: BackupPayload
): Promise<BackupSaveResult> {
  const filename = buildBackupFilename(new Date());
  return exportManualBackupFile(payload, filename);
}

export function shouldTriggerAutoDailyBackup(
  todayKey: string,
  days: Record<string, DayRecord>,
  routines: RoutineItem[],
  gamification: GamificationState,
  settings: AppSettings
): boolean {
  if (!settings.autoDailyBackup) return false;
  if (getLastAutoBackupDateKey() === todayKey) return false;
  return hasAnyUserData(days, routines, gamification);
}

export function formatAutoBackupTimestamp(ts: number | undefined, num: NumeralSystem): string | null {
  if (!ts) return null;
  const d = new Date(ts);
  const dateKey = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const jalali = dateKeyToJalaliKey(dateKey).replace(/-/g, '/');
  const timeStr = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const text = `${jalali} ساعت ${timeStr}`;
  if (num === 'fa') {
    const fa = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
    return text.replace(/\d/g, (ch) => fa[Number(ch)] ?? ch);
  }
  return text;
}
