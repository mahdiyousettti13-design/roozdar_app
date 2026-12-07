import {AppIconName, ChelleItem, NumeralSystem} from '../types';
import {diffDateKeysInDays, formatDigits, pad2, shiftDateKey} from './jalali';

export const CHELLE_DEFAULT_TARGET_DAYS = 40;
export const CHELLE_NOTIFY_INTERVAL_HOURS = 5;
export const CHELLE_SHIELD_DAYS = 2;

export interface ChelleStatus {
  /** Completed days in the current active cycle run (0..targetDays+). */
  currentStreak: number;
  /** Number of days shown in the current 40-day cycle (0..targetDays). */
  cycleProgressDays: number;
  /** 1-indexed active day number for today (1..targetDays). */
  activeDayNumber: number;
  /** Remaining days after today's current status to finish the 40-day vow. */
  daysRemaining: number;
  /** Completion percentage of the current 40-day cycle (0..100). */
  percent: number;
  /** Whether completed on todayKey. */
  doneToday: boolean;
  /** Whether the user already reached targetDays (40/40) in this run. */
  isCycleCompleted: boolean;
  /** True if user hit a 3rd missed day (exhausted all 2 shields) and streak dropped to 0. */
  wasBrokenByMissedDay: boolean;
  /** Date key of the 3rd missed day that broke the previous cycle run. */
  missedDateKey?: string;
  /** Highest cycle streak ever recorded for this chelle. */
  bestStreak: number;
  /** Ordered array of completed dates in the current active cycle run. */
  currentRunDates: string[];
  /** Maximum protective shield days allowed per 40-day cycle (2). */
  maxShields: number;
  /** Shield days already consumed in the current active cycle (0..2). */
  shieldsUsed: number;
  /** Remaining protective shield days in the current active cycle (0..2). */
  shieldsRemaining: number;
  /** Ordered missed dates protected by shields in the current active cycle. */
  shieldDates: string[];
  /** True when yesterday was missed and automatically saved by a shield day. */
  shieldUsedYesterday: boolean;
}

export interface ChelleNotificationSlot {
  slotIndex: 0 | 1 | 2 | 3;
  /** Minutes relative to midnight of logical day (may exceed 1440 when dayStartHour > 0). */
  triggerMin: number;
  /** Formatted 24h HH:MM time (e.g. "08:00", "13:00", "18:00", "23:00"). */
  displayTime: string;
  /** Approximate hours remaining until the logical end of the day. */
  hoursLeft: number;
  /** Urgency band for copy escalation. */
  urgency: 'morning' | 'midday' | 'evening' | 'critical';
}

export const CHELLE_COLOR_OPTIONS: string[] = [
  '#d97706',
  '#ea580c',
  '#10b981',
  '#2563eb',
  '#7c3aed',
  '#e11d48',
  '#0d9488',
  '#4f46e5',
];

export const CHELLE_ICON_OPTIONS: AppIconName[] = [
  'flame',
  'sparkles',
  'trophy',
  'target',
  'book',
  'dumbbell',
  'heart',
  'brain',
  'zap',
  'star',
  'flag',
  'globe',
];

export function getActiveChellesForDate(dateKey: string, chelles: ChelleItem[]): ChelleItem[] {
  return chelles
    .filter((c) => c.active && dateKey >= c.startDateKey)
    .sort((a, b) => a.order - b.order);
}

export function isChelleCompletedOnDate(chelle: ChelleItem, dateKey: string): boolean {
  return chelle.completedDates.includes(dateKey);
}

/**
 * Computes 40-day Chelle status as of `referenceDateKey` with 2 protective shield days per cycle.
 * Up to 2 missed days during a cycle are automatically saved by shields (progress stays preserved,
 * missed days are NOT counted as completed). On the 3rd missed day, the cycle resets strictly to 0
 * and fresh shields (2/2) are granted for the next attempt.
 */
export function computeChelleStatus(
  chelle: ChelleItem,
  referenceDateKey: string
): ChelleStatus {
  const target = Math.max(1, chelle.targetDays || CHELLE_DEFAULT_TARGET_DAYS);
  const maxShields = CHELLE_SHIELD_DAYS;
  const sortedDone = Array.from(
    new Set(
      chelle.completedDates.filter((d) => d >= chelle.startDateKey && d <= referenceDateKey)
    )
  ).sort();
  const doneSet = new Set(sortedDone);
  const doneToday = doneSet.has(referenceDateKey);
  const yesterdayKey = shiftDateKey(referenceDateKey, -1);

  let runCompletedDates: string[] = [];
  let runShieldDates: string[] = [];
  let longest = 0;
  let lastBrokenDateKey: string | undefined = undefined;

  if (sortedDone.length > 0) {
    const firstDone = sortedDone[0];
    // Cap walk to a generous window (max 1500 days) to stay instant even with old start dates
    const spanDays = Math.max(0, diffDateKeysInDays(firstDone, yesterdayKey));
    const walkStart =
      spanDays > 1500 ? shiftDateKey(yesterdayKey, -1500) : firstDone;

    let cursor = walkStart;
    while (cursor <= yesterdayKey) {
      if (doneSet.has(cursor)) {
        runCompletedDates.push(cursor);
        if (runCompletedDates.length > longest) {
          longest = runCompletedDates.length;
        }
      } else if (runCompletedDates.length > 0 && runCompletedDates.length < target) {
        if (runShieldDates.length < maxShields) {
          // Shield day protects the cycle — progress stays intact without incrementing
          runShieldDates.push(cursor);
        } else {
          // 3rd missed day in the cycle: reset counter strictly to 0 & restore shields for next run
          if (runCompletedDates.length > longest) {
            longest = runCompletedDates.length;
          }
          lastBrokenDateKey = cursor;
          runCompletedDates = [];
          runShieldDates = [];
        }
      }
      cursor = shiftDateKey(cursor, 1);
    }

    if (doneToday) {
      runCompletedDates.push(referenceDateKey);
      if (runCompletedDates.length > longest) {
        longest = runCompletedDates.length;
      }
    }
  }

  const currentStreak = runCompletedDates.length;
  const isCycleCompleted = currentStreak >= target;
  const cycleProgressDays = Math.min(target, currentStreak);
  const activeDayNumber = isCycleCompleted
    ? target
    : Math.min(target, currentStreak + (doneToday ? 0 : 1));
  const daysRemaining = Math.max(0, target - cycleProgressDays);
  const percent = Math.min(100, Math.round((cycleProgressDays / target) * 100));

  const shieldsUsed = runShieldDates.length;
  const shieldsRemaining = Math.max(0, maxShields - shieldsUsed);
  const shieldUsedYesterday =
    !doneToday &&
    currentStreak > 0 &&
    !isCycleCompleted &&
    runShieldDates.includes(yesterdayKey);

  const wasBrokenByMissedDay =
    !doneToday && currentStreak === 0 && Boolean(lastBrokenDateKey);

  return {
    currentStreak,
    cycleProgressDays,
    activeDayNumber,
    daysRemaining,
    percent,
    doneToday,
    isCycleCompleted,
    wasBrokenByMissedDay,
    missedDateKey: wasBrokenByMissedDay ? lastBrokenDateKey : undefined,
    bestStreak: Math.max(chelle.bestStreak || 0, longest, currentStreak),
    currentRunDates: runCompletedDates,
    maxShields,
    shieldsUsed,
    shieldsRemaining,
    shieldDates: runShieldDates,
    shieldUsedYesterday,
  };
}

/**
 * Reconciles missed-day reset counters once per missed gap when the day rolls over.
 * Returns null if no change is needed so state references remain stable.
 */
export function reconcileChelleResets(
  chelles: ChelleItem[],
  todayKey: string
): {nextChelles: ChelleItem[]; newlyResetTitles: string[]} | null {
  let changed = false;
  const newlyResetTitles: string[] = [];

  const nextChelles = chelles.map((c) => {
    if (!c.active) return c;
    const status = computeChelleStatus(c, todayKey);
    if (
      status.wasBrokenByMissedDay &&
      status.missedDateKey &&
      c.lastResetDateKey !== status.missedDateKey
    ) {
      // Do not count as a broken failure if the user already finished a 40-day cycle on the last completed day
      const priorDates = c.completedDates.filter((d) => d >= c.startDateKey && d < todayKey).sort();
      const lastDone = priorDates[priorDates.length - 1];
      if (lastDone && c.lastCompletedCycleDateKey === lastDone) {
        return c;
      }
      changed = true;
      newlyResetTitles.push(c.title);
      return {
        ...c,
        resetCount: (c.resetCount || 0) + 1,
        lastResetDateKey: status.missedDateKey,
        bestStreak: Math.max(c.bestStreak || 0, status.bestStreak),
      };
    }
    return c;
  });

  return changed ? {nextChelles, newlyResetTitles} : null;
}

/**
 * Generates 4 exact 5-hour daily reminder slots anchored 1 hour before logical end-of-day.
 * For default dayStartHour = 0 (day ends at 24:00): 08:00, 13:00, 18:00, 23:00.
 * For dayStartHour = 2 (day ends at 02:00): 10:00, 15:00, 20:00, 01:00.
 */
export function getChelleDailyNotificationSlots(dayStartHour = 0): ChelleNotificationSlot[] {
  const safeCutoff = Math.max(0, Math.min(6, Math.floor(Number(dayStartHour) || 0)));
  const endMin = 1440 + safeCutoff * 60;
  const offsets: Array<{
    slotIndex: 0 | 1 | 2 | 3;
    minsBeforeEnd: number;
    urgency: ChelleNotificationSlot['urgency'];
  }> = [
    {slotIndex: 0, minsBeforeEnd: 16 * 60, urgency: 'morning'},  // 08:00 (16h left)
    {slotIndex: 1, minsBeforeEnd: 11 * 60, urgency: 'midday'},   // 13:00 (+5h, 11h left)
    {slotIndex: 2, minsBeforeEnd: 6 * 60, urgency: 'evening'},   // 18:00 (+5h, 6h left)
    {slotIndex: 3, minsBeforeEnd: 1 * 60, urgency: 'critical'},  // 23:00 (+5h, 1h left)
  ];

  return offsets.map(({slotIndex, minsBeforeEnd, urgency}) => {
    const triggerMin = endMin - minsBeforeEnd;
    const wrapped = ((triggerMin % 1440) + 1440) % 1440;
    const hh = Math.floor(wrapped / 60);
    const mm = wrapped % 60;
    return {
      slotIndex,
      triggerMin,
      displayTime: `${pad2(hh)}:${pad2(mm)}`,
      hoursLeft: Math.max(1, Math.round(minsBeforeEnd / 60)),
      urgency,
    };
  });
}

/**
 * Returns remaining hours and minutes until logical end-of-day from current wall clock.
 */
export function getMinutesUntilLogicalDayEnd(dayStartHour = 0, now = new Date()): number {
  const safeCutoff = Math.max(0, Math.min(6, Math.floor(Number(dayStartHour) || 0)));
  const cutoffMin = safeCutoff * 60;
  const rawNow = now.getHours() * 60 + now.getMinutes();
  const logicalNow = cutoffMin > 0 && rawNow < cutoffMin ? rawNow + 1440 : rawNow;
  const endMin = 1440 + cutoffMin;
  return Math.max(1, endMin - logicalNow);
}

/**
 * Builds dedicated, escalating Persian notification text for a 40-day Chelle reminder.
 * As end of day approaches, warns clearly that missing today will reset the streak to 0.
 */
export function buildChelleReminderMessage(
  chelle: ChelleItem,
  dateKey: string,
  slot: ChelleNotificationSlot,
  num: NumeralSystem
): {title: string; body: string} {
  const status = computeChelleStatus(chelle, dateKey);
  const target = chelle.targetDays || CHELLE_DEFAULT_TARGET_DAYS;
  const dayNum = status.activeDayNumber;
  const streak = status.currentStreak;
  const streakPhrase = streak > 0 ? `${streak} روزه ` : '';

  const shieldsLeft = status.shieldsRemaining;

  if (slot.urgency === 'morning') {
    const title = `🔥 چله «${chelle.title}» · روز ${dayNum} از ${target}`;
    const body =
      streak > 0
        ? shieldsLeft === 0
          ? `زنجیره ${streak} روزه‌ات بدون روز محافظ فعال است! امروز حتماً تیک چله را بزن تا صفر نشود.`
          : `زنجیره ${streak} روزه‌ات فعال است (${shieldsLeft} از ${status.maxShields} محافظ باقی‌مانده). امروز هم زود تیک چله را بزن تا محافظت ذخیره بماند.`
        : `امروز روز اول چله ${target} روزه «${chelle.title}» است. همین صبح یا ظهر انجامش بده تا روزشمارت روشن شود.`;
    return {
      title: formatDigits(title, num),
      body: formatDigits(body, num),
    };
  }

  if (slot.urgency === 'midday') {
    const title = `⏳ یادآوری چله: «${chelle.title}» (روز ${dayNum}/${target})`;
    const body =
      streak > 0
        ? shieldsLeft === 0
          ? `نصف روز گذشت و هیچ روز محافظی نمانده! حدود ${slot.hoursLeft} ساعت فرصت داری تا زنجیره ${streak} روزه‌ات صفر نشود.`
          : `نصف روز گذشت و چله هنوز انجام نشده! حدود ${slot.hoursLeft} ساعت فرصت داری تا بدون مصرف روز محافظ، زنجیره ${streak} روزه‌ات را ادامه دهی.`
        : `نصف روز گذشت و تیک روز ${dayNum} چله هنوز نخورده. اجازه نده اهمال‌کاری کار را عقب بیندازد؛ ${slot.hoursLeft} ساعت تا پایان روز فرصت داری.`;
    return {
      title: formatDigits(title, num),
      body: formatDigits(body, num),
    };
  }

  if (slot.urgency === 'evening') {
    const title = `⚠️ نزدیک به آخر روز! چله «${chelle.title}»`;
    const body =
      streak > 0 && shieldsLeft > 0
        ? shieldsLeft === 1
          ? `داره به آخر روز نزدیک می‌شی (${slot.hoursLeft} ساعت مانده)! اگر امروز انجام ندی، آخرین روز محافظت مصرف می‌شه و بعد از آن با یک غیبت روزشمار صفر می‌شه.`
          : `داره به آخر روز نزدیک می‌شی (${slot.hoursLeft} ساعت مانده)! اگر امروز روز ${dayNum} را انجام ندی، یکی از ۲ روز محافظ چله مصرف می‌شه.`
        : `داره به آخر روز نزدیک می‌شی و حدود ${slot.hoursLeft} ساعت وقت مونده! هیچ روز محافظی باقی نمانده؛ اگر امروز انجام ندی روزشمار ${streakPhrase}چله صفر می‌شه!`;
    return {
      title: formatDigits(title, num),
      body: formatDigits(body, num),
    };
  }

  // Critical final slot (~1 hour left)
  const title = `🚨 آخرین فرصت چله «${chelle.title}»!`;
  const body =
    streak > 0 && shieldsLeft > 0
      ? shieldsLeft === 1
        ? `فقط حدود ${slot.hoursLeft} ساعت تا پایان روز مونده! اگر الان تیک «${chelle.title}» رو نزنی، آخرین روز محافظت می‌سوزه و دیگه محافظی نمی‌مونه!`
        : `فقط حدود ${slot.hoursLeft} ساعت تا پایان روز مونده! الان تیک «${chelle.title}» رو بزن تا روز محافظ چله بی‌دلیل مصرف نشه.`
      : `فقط حدود ${slot.hoursLeft} ساعت تا پایان روز مونده! هر ۲ روز محافظ مصرف شده؛ اگر همین الان تیک «${chelle.title}» رو نزنی، روزشمار ${streakPhrase}چله‌ات صفر می‌شه و به روز ۱ برمی‌گردی!`;
  return {
    title: formatDigits(title, num),
    body: formatDigits(body, num),
  };
}
