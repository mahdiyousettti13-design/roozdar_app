import appNotificationIcon from '../assets/icons/pwa-192x192.png';
import {
  ChelleItem,
  CountdownItem,
  CustomReminderItem,
  DayRecord,
  FutureDayPlan,
  NumeralSystem,
  PermanentNotifMode,
  RoutineItem,
  WorkoutPlanItem,
  getScheduleReminders,
  resolveCountdownNotifMode,
} from '../types';
import {
  diffDateKeysInDays,
  formatDigits,
  formatNotifyLeadTime,
  formatScheduleLabel,
  getPersianWeekdayIndex,
  shiftDateKey,
  timeToMinutes,
} from './jalali';
import {getActiveRoutinesForDate} from './stats';
import {getActiveWorkoutsForDate} from './workouts';
import {
  buildChelleReminderMessage,
  computeChelleStatus,
  getActiveChellesForDate,
  getChelleDailyNotificationSlots,
  isChelleCompletedOnDate,
} from './chelle';
import {
  checkNativeNotificationPermission,
  clearNativeOngoingNotification,
  dispatchNativeImmediateNotification,
  isNativeOngoingDelivered,
  isNativePlatform,
  requestNativeNotificationPermission,
  syncNativeOngoingNotification,
} from './native';

const FIRED_KEY = 'roozdar_v2_fired_reminders';
export const PERMANENT_PHONE_NOTIF_TAG = 'roozdar-permanent-reminders';

export type NotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';
export type WebNotificationTapHandler = (payload: {targetTab?: 'today' | 'plan'}) => void;

let webTapHandler: WebNotificationTapHandler | null = null;

export function registerWebNotificationTapHandler(handler: WebNotificationTapHandler): () => void {
  webTapHandler = handler;
  return () => {
    if (webTapHandler === handler) {
      webTapHandler = null;
    }
  };
}

// 14 diverse, concise, motivating Persian notification templates
const DUE_NOW_TEMPLATES: Array<(title: string) => {heading: string; body: string}> = [
  (t) => ({
    heading: `🎯 نوبت «${t}»`,
    body: 'همین الان شروع کن.',
  }),
  (t) => ({
    heading: `⚡ وقت «${t}» رسید`,
    body: 'قدم اول رو بردار.',
  }),
  (t) => ({
    heading: `🔥 زمان «${t}»`,
    body: 'یه بلوک تمرکز تمیز بساز.',
  }),
  (t) => ({
    heading: `🧭 ساعت «${t}»`,
    body: 'شروع سر وقت یعنی نظم واقعی.',
  }),
  (t) => ({
    heading: `📌 الان وقت «${t}»`,
    body: 'فقط ۵ دقیقه اول رو شروع کن.',
  }),
  (t) => ({
    heading: `✅ شروع «${t}»`,
    body: 'بزن بریم و پرونده‌اش رو ببند.',
  }),
  (t) => ({
    heading: `⏱️ موعد «${t}»`,
    body: 'انجامش الان خیال شب‌ات رو راحت می‌کنه.',
  }),
];

const UPCOMING_TEMPLATES: Array<(title: string, minsText: string, timeStr: string) => {heading: string; body: string}> = [
  (t, m) => ({
    heading: `⏳ ${m} تا «${t}»`,
    body: 'آماده شروع باش.',
  }),
  (t, m, tm) => ({
    heading: `🎯 نزدیک «${t}»`,
    body: `${m} تا ساعت ${tm} مونده.`,
  }),
  (t, m) => ({
    heading: `⚡ یادآوری: «${t}»`,
    body: `${m} دیگه شروع میشه.`,
  }),
  (t, m, tm) => ({
    heading: `🔥 «${t}» در راه است`,
    body: `شروع در ساعت ${tm} (${m} دیگر).`,
  }),
  (t, m) => ({
    heading: `🧭 نزدیک زمان «${t}»`,
    body: `فقط ${m} تا شروع مونده.`,
  }),
  (t, m, tm) => ({
    heading: `📌 یادآوری «${t}»`,
    body: `${m} مانده به ساعت ${tm}.`,
  }),
  (t, m) => ({
    heading: `⏱️ ${m} تا «${t}»`,
    body: 'ابزارهات رو آماده کن.',
  }),
];

function formatCompactLead(minutes: number, num: NumeralSystem): string {
  if (minutes >= 60 && minutes % 60 === 0) {
    return formatDigits(`${minutes / 60} ساعت`, num);
  }
  return formatDigits(`${minutes} دقیقه`, num);
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function buildMotivationalReminder(
  taskTitle: string,
  leadMinutes: number,
  startTime: string,
  numeralSystem: NumeralSystem
): {title: string; body: string} {
  if (leadMinutes <= 0) {
    const tpl = pickRandom(DUE_NOW_TEMPLATES);
    const built = tpl(taskTitle);
    return {
      title: formatDigits(built.heading, numeralSystem),
      body: formatDigits(built.body, numeralSystem),
    };
  }
  const tpl = pickRandom(UPCOMING_TEMPLATES);
  const minsText = formatCompactLead(leadMinutes, numeralSystem);
  const built = tpl(taskTitle, minsText, formatDigits(startTime, numeralSystem));
  return {
    title: formatDigits(built.heading, numeralSystem),
    body: formatDigits(built.body, numeralSystem),
  };
}

export function getRandomTestNotification(numeralSystem: NumeralSystem): {title: string; body: string} {
  const sampleTasks = ['مطالعه عمیق', 'تکمیل کار مهم امروز', 'جلسه تمرکز'];
  const sampleTask = pickRandom(sampleTasks);
  const useUpcoming = Math.random() < 0.5;
  return buildMotivationalReminder(
    sampleTask,
    useUpcoming ? 10 : 0,
    '10:00',
    numeralSystem
  );
}

let cachedNativeNotifPerm: NotificationPermissionState = 'default';

export async function syncNativeNotificationPermissionCache(): Promise<NotificationPermissionState> {
  if (!isNativePlatform()) {
    return getNotificationPermission();
  }
  try {
    cachedNativeNotifPerm = await checkNativeNotificationPermission();
  } catch {
    // Keep existing cached value
  }
  return cachedNativeNotifPerm;
}

export function getNotificationPermission(): NotificationPermissionState {
  if (isNativePlatform()) {
    return cachedNativeNotifPerm;
  }
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (isNativePlatform()) {
    const res = await requestNativeNotificationPermission();
    cachedNativeNotifPerm = res;
    return res;
  }
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

export async function dispatchSystemNotification(title: string, body: string): Promise<boolean> {
  if (isNativePlatform()) {
    return dispatchNativeImmediateNotification(title, body);
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: appNotificationIcon,
          badge: appNotificationIcon,
          dir: 'rtl',
          lang: 'fa',
          tag: `roozdar-${Date.now()}`,
        });
        return true;
      }
    }
    const notif = new Notification(title, {
      body,
      icon: appNotificationIcon,
      dir: 'rtl',
      lang: 'fa',
    });
    notif.onclick = () => {
      try {
        window.focus();
        webTapHandler?.({targetTab: 'today'});
        notif.close();
      } catch {
        // Safe ignore
      }
    };
    return true;
  } catch {
    return false;
  }
}

// ============================================================================
// CONSOLIDATED PERMANENT PHONE NOTIFICATION (Single Persistent Notification)
// ============================================================================

export interface PhoneReminderLine {
  id: string;
  title: string;
  subtitle: string;
  badgeText: string;
  customBody?: string;
}

let activeWindowPhoneNotif: Notification | null = null;
let lastPermanentPhoneSignature = '';
let nativeOngoingPostedSignature = '';
let isClosingIntentionally = false;
let latestPhonePayload: {title: string; body: string} | null = null;

export function buildPhonePermanentEntries(
  todayKey: string,
  record: DayRecord | undefined,
  routines: RoutineItem[],
  countdowns: CountdownItem[],
  permanentNotifMode: PermanentNotifMode,
  num: NumeralSystem,
  chelles: ChelleItem[] = [],
  workouts: WorkoutPlanItem[] = [],
  customReminders: CustomReminderItem[] = []
): PhoneReminderLine[] {
  const list: PhoneReminderLine[] = [];
  const includeGlobalOnPhone =
    permanentNotifMode === 'phone' || permanentNotifMode === 'both';

  // 0. Incomplete active 40-day Chelles (always shown while uncompleted today when phone mode is on)
  if (includeGlobalOnPhone && chelles.length > 0) {
    const activeChelles = getActiveChellesForDate(todayKey, chelles);
    for (const ch of activeChelles) {
      if (!ch.notifyEnabled) continue;
      if (isChelleCompletedOnDate(ch, todayKey) || record?.chelleCompletions?.[ch.id]) continue;
      const st = computeChelleStatus(ch, todayKey);
      list.push({
        id: `chelle_${ch.id}`,
        title: `🔥 ${ch.title}`,
        subtitle: 'چله · هر ۵ ساعت یادآوری',
        badgeText: formatDigits(`روز ${st.activeDayNumber}/${ch.targetDays || 40}`, num),
      });
    }
  }

  // 1. Today's incomplete tasks with active reminders (when phone mode is active)
  if (includeGlobalOnPhone && record) {
    for (const task of record.tasks) {
      if (task.completed) continue;
      if (!task.schedule || task.schedule.mode === 'none' || !task.schedule.notifyEnabled) continue;
      const schedLabel = formatScheduleLabel(task.schedule, num);
      if (!schedLabel) continue;
      const reminders = getScheduleReminders(task.schedule);
      const leadText =
        reminders.length > 1
          ? formatDigits(`${reminders.length} یادآور`, num)
          : formatNotifyLeadTime(reminders[0] ?? 0, num);

      list.push({
        id: `task_${task.id}`,
        title: task.title,
        subtitle: schedLabel,
        badgeText: leadText,
      });
    }
  }

  // 2. Today's incomplete active routines with active reminders (when phone mode is active)
  if (includeGlobalOnPhone) {
    const activeRoutines = getActiveRoutinesForDate(todayKey, routines);
    for (const routine of activeRoutines) {
      if (record?.routineCompletions?.[routine.id]) continue;
      if (!routine.schedule || routine.schedule.mode === 'none' || !routine.schedule.notifyEnabled) continue;
      const schedLabel = formatScheduleLabel(routine.schedule, num);
      if (!schedLabel) continue;
      const reminders = getScheduleReminders(routine.schedule);
      const leadText =
        reminders.length > 1
          ? formatDigits(`${reminders.length} یادآور`, num)
          : formatNotifyLeadTime(reminders[0] ?? 0, num);

      list.push({
        id: `routine_${routine.id}`,
        title: routine.title,
        subtitle: `روتین · ${schedLabel}`,
        badgeText: leadText,
      });
    }

    // 2b. Today's incomplete active workouts with active reminders (when phone mode is active)
    if (workouts.length > 0) {
      const activeWorkouts = getActiveWorkoutsForDate(todayKey, workouts);
      for (const workout of activeWorkouts) {
        if (record?.workoutCompletions?.[workout.id]) continue;
        if (!workout.schedule || workout.schedule.mode === 'none' || !workout.schedule.notifyEnabled) continue;
        const schedLabel = formatScheduleLabel(workout.schedule, num);
        if (!schedLabel) continue;
        const reminders = getScheduleReminders(workout.schedule);
        const leadText =
          reminders.length > 1
            ? formatDigits(`${reminders.length} یادآور`, num)
            : formatNotifyLeadTime(reminders[0] ?? 0, num);

        list.push({
          id: `workout_${workout.id}`,
          title: workout.title,
          subtitle: `ورزش · ${schedLabel}`,
          badgeText: leadText,
        });
      }
    }
  }

  // 3. Countdowns / Events configured for phone ('phone' or 'both')
  const phoneCountdowns = countdowns
    .filter((c) => {
      const mode = resolveCountdownNotifMode(c, permanentNotifMode);
      return mode === 'phone' || mode === 'both';
    })
    .map((c) => ({...c, daysLeft: diffDateKeysInDays(todayKey, c.targetDateKey)}))
    .sort((a, b) => a.daysLeft - b.daysLeft);

  for (const cd of phoneCountdowns) {
    const badgeText =
      cd.daysLeft === 0
        ? 'امروز!'
        : cd.daysLeft > 0
        ? formatDigits(`${cd.daysLeft} روز مانده`, num)
        : formatDigits(`${Math.abs(cd.daysLeft)} روز گذشته`, num);

    list.push({
      id: `cd_${cd.id}`,
      title: cd.title,
      subtitle: 'یادآور رویداد',
      badgeText,
    });
  }

  // 4. Custom Reminders configured for phone ('phone' or 'both')
  for (const cr of customReminders) {
    if (!cr.active) continue;
    if (cr.permanentMode !== 'phone' && cr.permanentMode !== 'both') continue;

    let badgeText = cr.timedNotifyEnabled && cr.time ? formatDigits(cr.time, num) : 'دائمی';
    if (cr.targetDateKey) {
      const daysLeft = diffDateKeysInDays(todayKey, cr.targetDateKey);
      if (cr.activateDaysBefore !== undefined) {
        if (daysLeft < 0 || daysLeft > cr.activateDaysBefore) continue;
      }
      badgeText =
        daysLeft === 0
          ? 'امروز!'
          : daysLeft > 0
          ? formatDigits(`${daysLeft} روز مانده`, num)
          : formatDigits(`${Math.abs(daysLeft)} روز گذشته`, num);
    }

    const customMsg = cr.customText.trim();
    list.push({
      id: `cr_${cr.id}`,
      title: cr.title,
      subtitle: customMsg || 'یادآوری شخصی',
      badgeText,
      customBody: customMsg || undefined,
    });
  }

  return list;
}

interface AndroidOngoingBridge {
  showOngoing?: (title: string, body: string) => void;
  clearOngoing?: () => void;
}

function getAndroidOngoingBridge(): AndroidOngoingBridge | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {AndroidOngoingNotification?: AndroidOngoingBridge};
  return w.AndroidOngoingNotification ?? null;
}

export function hasActivePermanentPhonePayload(): boolean {
  return latestPhonePayload !== null;
}

export async function clearPermanentPhoneNotification(): Promise<void> {
  lastPermanentPhoneSignature = '';
  nativeOngoingPostedSignature = '';
  latestPhonePayload = null;
  isClosingIntentionally = true;
  try {
    getAndroidOngoingBridge()?.clearOngoing?.();
    if (isNativePlatform()) {
      await clearNativeOngoingNotification();
      return;
    }
    if (activeWindowPhoneNotif) {
      activeWindowPhoneNotif.onclose = null;
      activeWindowPhoneNotif.close();
      activeWindowPhoneNotif = null;
    }
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.getNotifications === 'function') {
        const existing = await reg.getNotifications({tag: PERMANENT_PHONE_NOTIF_TAG});
        for (const n of existing) {
          n.close();
        }
      }
    }
  } catch {
    // Ignore errors when closing notifications
  } finally {
    isClosingIntentionally = false;
  }
}

export function resetOngoingNotificationSignature(): void {
  nativeOngoingPostedSignature = '';
}

async function postConsolidatedPhoneNotification(
  title: string,
  body: string,
  forcePost: boolean,
  summaryLabel?: string
): Promise<boolean> {
  // 1. Optional custom Android WebView shell bridge if injected
  const nativeBridge = getAndroidOngoingBridge();
  if (nativeBridge && typeof nativeBridge.showOngoing === 'function') {
    try {
      nativeBridge.showOngoing(title, body);
      return true;
    } catch {
      // Fall through to Capacitor LocalNotifications
    }
  }

  // 2. Capacitor Native Android APK persistent ongoing notification
  if (isNativePlatform()) {
    const sig = `${title}||${body}`;
    if (!forcePost && nativeOngoingPostedSignature === sig) {
      // On Android 14+, ongoing notifications may be swiped away by user — restore automatically if absent
      const stillInTray = await isNativeOngoingDelivered();
      if (stillInTray) {
        return true;
      }
    }
    const ok = await syncNativeOngoingNotification(title, body, summaryLabel);
    if (ok) {
      nativeOngoingPostedSignature = sig;
    }
    return ok;
  }

  // 3. Web Browser / PWA fallback
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        if (!forcePost && typeof reg.getNotifications === 'function') {
          const existing = await reg.getNotifications({tag: PERMANENT_PHONE_NOTIF_TAG});
          if (existing.length > 0) {
            return true;
          }
        }
        await reg.showNotification(title, {
          body,
          icon: appNotificationIcon,
          badge: appNotificationIcon,
          dir: 'rtl',
          lang: 'fa',
          tag: PERMANENT_PHONE_NOTIF_TAG,
          requireInteraction: true,
          silent: true,
          data: {persistent: true, title, body},
        });
        return true;
      }
    }

    if (!forcePost && activeWindowPhoneNotif) {
      return true;
    }

    isClosingIntentionally = true;
    if (activeWindowPhoneNotif) {
      activeWindowPhoneNotif.onclose = null;
      activeWindowPhoneNotif.close();
    }
    isClosingIntentionally = false;

    const notif = new Notification(title, {
      body,
      icon: appNotificationIcon,
      badge: appNotificationIcon,
      dir: 'rtl',
      lang: 'fa',
      tag: PERMANENT_PHONE_NOTIF_TAG,
      requireInteraction: true,
      silent: true,
    });

    notif.onclick = () => {
      try {
        window.focus();
        webTapHandler?.({targetTab: 'today'});
      } catch {
        // Safe ignore
      }
    };

    // Silently restore almost immediately if the user swipes/dismisses it while permanent reminders remain active
    notif.onclose = () => {
      activeWindowPhoneNotif = null;
      if (!isClosingIntentionally && latestPhonePayload) {
        const snapshot = latestPhonePayload;
        window.setTimeout(() => {
          if (latestPhonePayload && latestPhonePayload.body === snapshot.body) {
            void postConsolidatedPhoneNotification(snapshot.title, snapshot.body, true, summaryLabel);
          }
        }, 250);
      }
    };

    activeWindowPhoneNotif = notif;
    return true;
  } catch {
    return false;
  }
}

/**
 * Synchronizes all active phone reminders into a SINGLE persistent phone notification.
 * If multiple reminders/events exist, all of them fit inside the same notification body.
 */
export async function syncPermanentPhoneNotification(
  todayKey: string,
  record: DayRecord | undefined,
  routines: RoutineItem[],
  countdowns: CountdownItem[],
  permanentNotifMode: PermanentNotifMode,
  num: NumeralSystem,
  forceRefresh = false,
  chelles: ChelleItem[] = [],
  workouts: WorkoutPlanItem[] = [],
  customReminders: CustomReminderItem[] = []
): Promise<boolean> {
  const entries = buildPhonePermanentEntries(
    todayKey,
    record,
    routines,
    countdowns,
    permanentNotifMode,
    num,
    chelles,
    workouts,
    customReminders
  );

  if (entries.length === 0) {
    await clearPermanentPhoneNotification();
    return false;
  }

  const title =
    entries.length === 1
      ? entries[0].customBody && entries[0].customBody.trim() !== entries[0].title.trim()
        ? `📌 ${entries[0].title} · ${entries[0].customBody.trim()}`
        : `📌 ${entries[0].title} (${entries[0].badgeText})`
      : formatDigits(`📌 یادآوری‌های دائمی فعال (${entries.length} مورد)`, num);

  const body =
    entries.length === 1
      ? ''
      : entries
          .map((item) =>
            item.customBody && item.customBody.trim() !== item.title.trim()
              ? `• ${item.title} · ${item.customBody.trim()}`
              : `• ${item.title} (${item.badgeText})`
          )
          .join('\n');

  const summaryLabel = formatDigits(`${entries.length} یادآوری فعال`, num);
  const signature = `${title}||${body}`;
  const signatureChanged = signature !== lastPermanentPhoneSignature;
  lastPermanentPhoneSignature = signature;
  latestPhonePayload = {title, body};

  return postConsolidatedPhoneNotification(
    title,
    body,
    forceRefresh || signatureChanged,
    summaryLabel
  );
}

function getFiredSet(dateKey: string): Set<string> {
  try {
    const raw = localStorage.getItem(FIRED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as {dateKey?: string; ids?: string[]};
    if (parsed.dateKey !== dateKey) return new Set();
    return new Set(Array.isArray(parsed.ids) ? parsed.ids : []);
  } catch {
    return new Set();
  }
}

function saveFiredSet(dateKey: string, set: Set<string>): void {
  try {
    localStorage.setItem(FIRED_KEY, JSON.stringify({dateKey, ids: Array.from(set)}));
  } catch {
    // Ignore storage quota issues
  }
}

export function clearFiredRemindersForDay(dateKey?: string, keyPrefix?: string): void {
  try {
    const raw = localStorage.getItem(FIRED_KEY);
    if (!raw) return;
    if (!dateKey && !keyPrefix) {
      localStorage.removeItem(FIRED_KEY);
      return;
    }
    const parsed = JSON.parse(raw) as {dateKey?: string; ids?: string[]};
    if (!parsed || typeof parsed.dateKey !== 'string') return;
    if (dateKey && parsed.dateKey !== dateKey) return;
    if (!keyPrefix) {
      localStorage.removeItem(FIRED_KEY);
      return;
    }
    const filtered = Array.isArray(parsed.ids)
      ? parsed.ids.filter((id) => typeof id === 'string' && !id.startsWith(keyPrefix))
      : [];
    saveFiredSet(parsed.dateKey, new Set(filtered));
  } catch {
    // Ignore storage errors
  }
}

export interface DueReminder {
  id: string;
  title: string;
  body: string;
}

/**
 * Checks today's scheduled tasks and active routines across ALL configured multiple reminders (up to 5).
 */
export function checkDueReminders(
  todayKey: string,
  todayRecord: DayRecord | undefined,
  routines: RoutineItem[],
  numeralSystem: NumeralSystem,
  dayStartHour = 0,
  chelles: ChelleItem[] = [],
  workouts: WorkoutPlanItem[] = [],
  customReminders: CustomReminderItem[] = [],
  futureDayPlans: Record<string, FutureDayPlan> = {}
): DueReminder[] {
  const safeCutoffHour = Math.max(0, Math.min(6, Math.floor(Number(dayStartHour) || 0)));
  const cutoffMin = safeCutoffHour * 60;
  const now = new Date();
  const rawNowMinutes = now.getHours() * 60 + now.getMinutes();
  const nowMinutes =
    cutoffMin > 0 && rawNowMinutes < cutoffMin ? rawNowMinutes + 1440 : rawNowMinutes;
  const fired = getFiredSet(todayKey);
  const due: DueReminder[] = [];

  const weekdayIndex = getPersianWeekdayIndex(todayKey);

  // Check tasks across all multiple reminders
  if (todayRecord) {
    for (const task of todayRecord.tasks) {
      if (task.completed) continue;
      if (!task.schedule || task.schedule.mode === 'none' || !task.schedule.notifyEnabled) continue;
      const rawStartMin = timeToMinutes(task.schedule.startTime);
      if (rawStartMin === null) continue;
      const startMin =
        cutoffMin > 0 && rawStartMin < cutoffMin ? rawStartMin + 1440 : rawStartMin;

      const leadList = getScheduleReminders(task.schedule);
      for (const leadMins of leadList) {
        const triggerMin = Math.max(0, startMin - leadMins);
        const key = `task:${task.id}:${task.schedule.startTime}:${leadMins}`;
        if (!fired.has(key) && nowMinutes >= triggerMin && nowMinutes <= triggerMin + 1) {
          fired.add(key);
          const msg = buildMotivationalReminder(
            task.title,
            leadMins,
            task.schedule.startTime,
            numeralSystem
          );
          due.push({
            id: key,
            title: msg.title,
            body: msg.body,
          });
        }
      }
    }
  }

  // Check active routines across all multiple reminders
  for (const routine of routines) {
    if (!routine.active) continue;
    const matchesDay =
      routine.frequency === 'daily' || routine.daysOfWeek.includes(weekdayIndex);
    if (!matchesDay) continue;
    if (todayRecord?.routineCompletions?.[routine.id]) continue;
    if (!routine.schedule || routine.schedule.mode === 'none' || !routine.schedule.notifyEnabled) continue;
    const rawStartMin = timeToMinutes(routine.schedule.startTime);
    if (rawStartMin === null) continue;
    const startMin =
      cutoffMin > 0 && rawStartMin < cutoffMin ? rawStartMin + 1440 : rawStartMin;

    const leadList = getScheduleReminders(routine.schedule);
    for (const leadMins of leadList) {
      const triggerMin = Math.max(0, startMin - leadMins);
      const key = `routine:${routine.id}:${routine.schedule.startTime}:${leadMins}`;
      if (!fired.has(key) && nowMinutes >= triggerMin && nowMinutes <= triggerMin + 1) {
        fired.add(key);
        const msg = buildMotivationalReminder(
          routine.title,
          leadMins,
          routine.schedule.startTime,
          numeralSystem
        );
        due.push({
          id: key,
          title: msg.title,
          body: msg.body,
        });
      }
    }
  }

  // Check active 40-day Chelles (every 5 hours, stops immediately once ticked for today)
  if (chelles.length > 0) {
    const activeChelles = getActiveChellesForDate(todayKey, chelles);
    const chelleSlots = getChelleDailyNotificationSlots(safeCutoffHour);
    for (const ch of activeChelles) {
      if (!ch.notifyEnabled) continue;
      if (isChelleCompletedOnDate(ch, todayKey) || todayRecord?.chelleCompletions?.[ch.id]) {
        continue;
      }
      for (const slot of chelleSlots) {
        const key = `chelle:${ch.id}:${todayKey}:slot_${slot.slotIndex}`;
        if (!fired.has(key) && nowMinutes >= slot.triggerMin && nowMinutes <= slot.triggerMin + 2) {
          fired.add(key);
          const msg = buildChelleReminderMessage(ch, todayKey, slot, numeralSystem);
          due.push({
            id: key,
            title: msg.title,
            body: msg.body,
          });
        }
      }
    }
  }

  // Check active scheduled workouts
  if (workouts.length > 0) {
    const activeWorkouts = getActiveWorkoutsForDate(todayKey, workouts);
    for (const workout of activeWorkouts) {
      if (todayRecord?.workoutCompletions?.[workout.id]) continue;
      if (!workout.schedule || workout.schedule.mode === 'none' || !workout.schedule.notifyEnabled) continue;
      const rawStartMin = timeToMinutes(workout.schedule.startTime);
      if (rawStartMin === null) continue;
      const startMin =
        cutoffMin > 0 && rawStartMin < cutoffMin ? rawStartMin + 1440 : rawStartMin;

      const leadList = getScheduleReminders(workout.schedule);
      for (const leadMins of leadList) {
        const triggerMin = Math.max(0, startMin - leadMins);
        const key = `workout:${workout.id}:${workout.schedule.startTime}:${leadMins}`;
        if (!fired.has(key) && nowMinutes >= triggerMin && nowMinutes <= triggerMin + 1) {
          fired.add(key);
          const msg = buildMotivationalReminder(
            `${workout.title} (ورزش)`,
            leadMins,
            workout.schedule.startTime,
            numeralSystem
          );
          due.push({
            id: key,
            title: msg.title,
            body: msg.body,
          });
        }
      }
    }
  }

  // Check custom timed reminders (daily, weekdays, once) with optional activateDaysBefore
  for (const cr of customReminders) {
    if (!cr.active || !cr.timedNotifyEnabled) continue;
    if (cr.targetDateKey && cr.activateDaysBefore !== undefined) {
      const daysLeft = diffDateKeysInDays(todayKey, cr.targetDateKey);
      if (daysLeft < 0 || daysLeft > cr.activateDaysBefore) continue;
    }

    let matchesDay = false;
    if (cr.repeatMode === 'daily') {
      matchesDay = true;
    } else if (cr.repeatMode === 'weekdays') {
      matchesDay = cr.daysOfWeek.includes(weekdayIndex);
    } else if (cr.repeatMode === 'once' || cr.repeatMode === 'none') {
      matchesDay = !cr.targetDateKey || cr.targetDateKey === todayKey;
    }
    if (!matchesDay) continue;

    const rawStartMin = timeToMinutes(cr.time);
    if (rawStartMin === null) continue;
    const startMin =
      cutoffMin > 0 && rawStartMin < cutoffMin ? rawStartMin + 1440 : rawStartMin;

    const key = `custom:${cr.id}:${todayKey}:${cr.time}`;
    if (!fired.has(key) && nowMinutes >= startMin && nowMinutes <= startMin + 1) {
      fired.add(key);
      const bodyText = cr.customText.trim() || cr.title;
      due.push({
        id: key,
        title: `⏰ ${cr.title}`,
        body: formatDigits(bodyText, numeralSystem),
      });
    }
  }

  // Check Current & Next Month FutureDayPlans (today 08:30 arrival + night-before 20:00 reminder, matching native Android)
  const todayPlan = futureDayPlans[todayKey];
  if (todayPlan && nowMinutes >= 8 * 60 + 30) {
    const pendingTasks = todayPlan.suggestedTasks.filter((t) => !t.accepted);
    if (todayPlan.note.trim() || pendingTasks.length > 0) {
      const key = `future_today:${todayKey}`;
      if (!fired.has(key)) {
        fired.add(key);
        const parts: string[] = [];
        if (todayPlan.note.trim()) parts.push(todayPlan.note.trim().slice(0, 90));
        if (pendingTasks.length > 0) {
          parts.push(
            formatDigits(
              `${pendingTasks.length} کار پیشنهادی آماده تایید در صفحه امروز است`,
              numeralSystem
            )
          );
        }
        due.push({
          id: key,
          title: '📅 یادداشت و برنامه پیشنهادی امروز',
          body: parts.join(' · '),
        });
      }
    }
  }

  const tomorrowKey = shiftDateKey(todayKey, 1);
  const tomorrowPlan = futureDayPlans[tomorrowKey];
  if (tomorrowPlan && rawNowMinutes >= 20 * 60) {
    const hasTomorrowContent =
      Boolean(tomorrowPlan.note.trim()) || tomorrowPlan.suggestedTasks.length > 0;
    if (hasTomorrowContent) {
      const key = `future_tomorrow:${tomorrowKey}`;
      if (!fired.has(key)) {
        fired.add(key);
        const parts: string[] = [];
        if (tomorrowPlan.note.trim()) parts.push(tomorrowPlan.note.trim().slice(0, 90));
        if (tomorrowPlan.suggestedTasks.length > 0) {
          parts.push(
            formatDigits(
              `${tomorrowPlan.suggestedTasks.length} کار پیشنهادی برای فردا ثبت کرده‌ای`,
              numeralSystem
            )
          );
        }
        due.push({
          id: key,
          title: '🌙 یادآوری برنامه فردا',
          body: parts.join(' · '),
        });
      }
    }
  }

  if (due.length > 0) {
    saveFiredSet(todayKey, fired);
  }
  return due;
}
