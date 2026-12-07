import {NumeralSystem, TaskSchedule} from '../types';

export const PERSIAN_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

// 0 = Saturday (شنبه) ... 6 = Friday (جمعه)
export const PERSIAN_WEEKDAYS = [
  'شنبه',
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنجشنبه',
  'جمعه',
] as const;

export const PERSIAN_WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] as const;

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function toEnglishDigits(input: string | number): string {
  return String(input)
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

export function formatDigits(input: string | number, system: NumeralSystem): string {
  return system === 'fa' ? toPersianDigits(input) : toEnglishDigits(input);
}

/**
 * Exact Gregorian to Jalali (Shamsi) conversion algorithm.
 */
export function gregorianToJalali(gy: number, gm: number, gd: number): {jy: number; jm: number; jd: number} {
  const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    355666 +
    365 * gy +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400) +
    gd +
    g_d_m[gm - 1];
  let jy = -1595 + 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return {jy, jm, jd};
}

/**
 * Exact Jalali (Shamsi) to Gregorian conversion algorithm.
 */
export function jalaliToGregorian(jy: number, jm: number, jd: number): {gy: number; gm: number; gd: number} {
  const jyAdj = jy + 1595;
  let days =
    -355668 +
    365 * jyAdj +
    Math.floor(jyAdj / 33) * 8 +
    Math.floor(((jyAdj % 33) + 3) / 4) +
    jd +
    (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);

  let gy = 400 * Math.floor(days / 146097);
  days %= 146097;
  if (days > 36524) {
    gy += 100 * Math.floor(--days / 36524);
    days %= 36524;
    if (days >= 365) days++;
  }
  gy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    gy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let gd = days + 1;
  const sal_a = [
    0,
    31,
    (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  let gm = 1;
  while (gm <= 12 && gd > sal_a[gm]) {
    gd -= sal_a[gm];
    gm++;
  }
  return {gy, gm, gd};
}

export function isJalaliLeapYear(jy: number): boolean {
  const {gy, gm, gd} = jalaliToGregorian(jy, 12, 30);
  const back = gregorianToJalali(gy, gm, gd);
  return back.jy === jy && back.jm === 12 && back.jd === 30;
}

export function getJalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeapYear(jy) ? 30 : 29;
}

export function jalaliToDateKey(jy: number, jm: number, jd: number): string {
  const maxDay = getJalaliMonthLength(jy, jm);
  const clampedJd = Math.max(1, Math.min(maxDay, jd));
  const {gy, gm, gd} = jalaliToGregorian(jy, jm, clampedJd);
  return `${gy}-${pad2(gm)}-${pad2(gd)}`;
}

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function dateToDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayDateKey(): string {
  return dateToDateKey(new Date());
}

/**
 * Computes the logical "today" dateKey respecting a custom dayStartHour (0..6)
 * and optional manualDateOffsetDays (0 = automatic system clock date).
 * If current local hour < dayStartHour, the date remains yesterday so late-night work
 * never breaks night reflections or daily streaks.
 */
export function getLogicalTodayDate(dayStartHour = 0, manualDateOffsetDays = 0): string {
  const safeHour = Math.max(0, Math.min(6, Math.floor(Number(dayStartHour) || 0)));
  const safeOffset = Number.isFinite(manualDateOffsetDays)
    ? Math.max(-3650, Math.min(3650, Math.trunc(manualDateOffsetDays)))
    : 0;
  const now = new Date();
  if (safeHour > 0 && now.getHours() < safeHour) {
    now.setDate(now.getDate() - 1);
  }
  if (safeOffset !== 0) {
    now.setDate(now.getDate() + safeOffset);
  }
  return dateToDateKey(now);
}

export function getLogicalYesterdayDate(dayStartHour = 0, manualDateOffsetDays = 0): string {
  return shiftDateKey(getLogicalTodayDate(dayStartHour, manualDateOffsetDays), -1);
}

export function getYesterdayDateKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dateToDateKey(d);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + deltaDays);
  return dateToDateKey(d);
}

/**
 * Signed integer difference in days: targetDateKey - fromDateKey.
 */
export function diffDateKeysInDays(fromDateKey: string, targetDateKey: string): number {
  const a = parseDateKey(fromDateKey);
  const b = parseDateKey(targetDateKey);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function dateKeyToJalali(dateKey: string): {jy: number; jm: number; jd: number} {
  const [y, m, d] = dateKey.split('-').map(Number);
  return gregorianToJalali(y, m, d);
}

export function dateKeyToJalaliKey(dateKey: string): string {
  const {jy, jm, jd} = dateKeyToJalali(dateKey);
  return `${jy}-${pad2(jm)}-${pad2(jd)}`;
}

/**
 * Returns Jalali month key "YYYY-MM" (used for monthly Streak Freeze quota recharge).
 */
export function getJalaliMonthKey(dateKey: string): string {
  const {jy, jm} = dateKeyToJalali(dateKey);
  return `${jy}-${pad2(jm)}`;
}

/**
 * Returns 0 for شنبه (Saturday) through 6 for جمعه (Friday).
 */
export function getPersianWeekdayIndex(dateKey: string): number {
  const jsDay = parseDateKey(dateKey).getDay(); // 0=Sun..6=Sat
  return (jsDay + 1) % 7;
}

/**
 * Returns the Saturday dateKey of the Persian week containing dateKey.
 */
export function getPersianWeekKey(dateKey: string): string {
  const offset = getPersianWeekdayIndex(dateKey);
  return shiftDateKey(dateKey, -offset);
}

/**
 * Formats dateKey like "شنبه، ۷ آذر ۱۴۰۵"
 */
export function formatFullPersianDate(dateKey: string, numeralSystem: NumeralSystem = 'fa'): string {
  const weekday = PERSIAN_WEEKDAYS[getPersianWeekdayIndex(dateKey)];
  const {jy, jm, jd} = dateKeyToJalali(dateKey);
  const monthName = PERSIAN_MONTHS[jm - 1] ?? '';
  const text = `${weekday}، ${jd} ${monthName} ${jy}`;
  return formatDigits(text, numeralSystem);
}

/**
 * Formats compact Persian date like "۷ آذر ۱۴۰۵"
 */
export function formatShortPersianDate(dateKey: string, numeralSystem: NumeralSystem = 'fa'): string {
  const {jy, jm, jd} = dateKeyToJalali(dateKey);
  const monthName = PERSIAN_MONTHS[jm - 1] ?? '';
  return formatDigits(`${jd} ${monthName} ${jy}`, numeralSystem);
}

/**
 * Formats mini Persian date like "۷ آذر"
 */
export function formatMiniPersianDate(dateKey: string, numeralSystem: NumeralSystem = 'fa'): string {
  const {jm, jd} = dateKeyToJalali(dateKey);
  const monthName = PERSIAN_MONTHS[jm - 1] ?? '';
  return formatDigits(`${jd} ${monthName}`, numeralSystem);
}

/**
 * Formats day of week alone
 */
export function formatWeekday(dateKey: string): string {
  return PERSIAN_WEEKDAYS[getPersianWeekdayIndex(dateKey)];
}

/**
 * Formats task time schedule into readable Persian string.
 */
export function formatScheduleLabel(schedule: TaskSchedule, numeralSystem: NumeralSystem): string | null {
  if (schedule.mode === 'none' || !schedule.startTime) return null;
  if (schedule.mode === 'exact') {
    return formatDigits(`ساعت ${schedule.startTime}`, numeralSystem);
  }
  const end = schedule.endTime || schedule.startTime;
  return formatDigits(`${schedule.startTime} تا ${end}`, numeralSystem);
}

export function formatNotifyLeadTime(minutes: number, numeralSystem: NumeralSystem): string {
  if (minutes === 0) return 'سر وقت';
  if (minutes === 60) return formatDigits('۱ ساعت قبل', numeralSystem);
  if (minutes % 60 === 0 && minutes > 60) {
    return formatDigits(`${minutes / 60} ساعت قبل`, numeralSystem);
  }
  return formatDigits(`${minutes} دقیقه قبل`, numeralSystem);
}

/**
 * Converts "HH:MM" into minutes since midnight.
 */
export function timeToMinutes(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}
