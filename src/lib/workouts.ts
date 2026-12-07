import {
  AppIconName,
  NumeralSystem,
  WorkoutIntensity,
  WorkoutPlanItem,
} from '../types';
import {
  PERSIAN_MONTHS,
  PERSIAN_WEEKDAYS_SHORT,
  dateKeyToJalali,
  diffDateKeysInDays,
  formatDigits,
  getPersianWeekdayIndex,
} from './jalali';

export const WORKOUT_CATEGORY_OPTIONS: string[] = [
  'قدرتی و بدنسازی',
  'هوازی و دویدن',
  'کششی و انعطاف',
  'تمرین خانگی',
  'یوگا و مدیتیشن بدنی',
  'ورزش توپی / تیمی',
  'رزمی',
  'شنا',
  'ترکیبی',
];

export const WORKOUT_INTENSITY_META: Record<
  WorkoutIntensity,
  {label: string; color: string}
> = {
  light: {label: 'سبک', color: '#10b981'},
  moderate: {label: 'متوسط', color: '#f59e0b'},
  intense: {label: 'پرفشار', color: '#ef4444'},
};

export const WORKOUT_ICON_OPTIONS: AppIconName[] = [
  'dumbbell',
  'flame',
  'heart',
  'zap',
  'trophy',
  'target',
  'star',
  'sparkles',
];

export const WORKOUT_COLOR_OPTIONS: string[] = [
  '#10b981',
  '#0ea5e9',
  '#f97316',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#eab308',
];

/**
 * Checks whether a workout program is scheduled to run on the specified Gregorian dateKey.
 */
export function isWorkoutActiveOnDate(
  workout: WorkoutPlanItem,
  dateKey: string
): boolean {
  if (!workout.active) return false;
  const jalali = dateKeyToJalali(dateKey);

  // Per-month plan filtering: empty monthsFilter means active across all 12 months
  if (
    Array.isArray(workout.monthsFilter) &&
    workout.monthsFilter.length > 0 &&
    !workout.monthsFilter.includes(jalali.jm)
  ) {
    return false;
  }

  if (workout.scheduleType === 'weekdays') {
    const weekday = getPersianWeekdayIndex(dateKey);
    return workout.daysOfWeek.includes(weekday);
  }

  if (workout.scheduleType === 'interval') {
    const interval = Math.max(1, Math.floor(workout.intervalDays ?? 14));
    const anchor = workout.anchorDateKey || dateKey;
    const diff = diffDateKeysInDays(anchor, dateKey);
    return diff >= 0 && diff % interval === 0;
  }

  if (workout.scheduleType === 'monthly') {
    const days = workout.daysOfMonth ?? [];
    return days.includes(jalali.jd);
  }

  return false;
}

export function getActiveWorkoutsForDate(
  dateKey: string,
  workouts: WorkoutPlanItem[]
): WorkoutPlanItem[] {
  return workouts
    .filter((w) => isWorkoutActiveOnDate(w, dateKey))
    .sort((a, b) => a.order - b.order);
}

export function formatWorkoutScheduleSummary(
  w: WorkoutPlanItem,
  num: NumeralSystem
): string {
  let freqPart = '';
  if (w.scheduleType === 'weekdays') {
    if (w.daysOfWeek.length === 7) {
      freqPart = 'هر روز';
    } else if (w.daysOfWeek.length === 0) {
      freqPart = 'بدون روز انتخاب‌شده';
    } else {
      freqPart = w.daysOfWeek
        .slice()
        .sort((a, b) => a - b)
        .map((d) => PERSIAN_WEEKDAYS_SHORT[d] ?? '')
        .filter(Boolean)
        .join(' · ');
    }
  } else if (w.scheduleType === 'interval') {
    const n = Math.max(1, Math.floor(w.intervalDays ?? 14));
    if (n === 14) freqPart = 'هر ۲ هفته یک‌بار';
    else if (n === 7) freqPart = 'هفتگی (هر ۷ روز)';
    else freqPart = formatDigits(`هر ${n} روز یک‌بار`, num);
  } else {
    const days = (w.daysOfMonth ?? []).slice().sort((a, b) => a - b);
    freqPart =
      days.length > 0
        ? formatDigits(`روزهای ${days.join('، ')} هر ماه`, num)
        : 'ماهانه';
  }

  if (Array.isArray(w.monthsFilter) && w.monthsFilter.length > 0 && w.monthsFilter.length < 12) {
    const mLabels = w.monthsFilter
      .slice()
      .sort((a, b) => a - b)
      .map((m) => PERSIAN_MONTHS[m - 1] ?? '')
      .filter(Boolean)
      .join('، ');
    return `${freqPart} (${mLabels})`;
  }

  return freqPart;
}
