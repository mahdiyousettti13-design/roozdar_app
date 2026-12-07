import {
  ChelleItem,
  DayRecord,
  FocusSession,
  GoalItem,
  InstantHabit,
  MentalResistance,
  MonthlyLifeReview,
  NumeralSystem,
  RoutineItem,
  TaskDifficulty,
  TaskPriority,
  TaskSchedule,
  WheelLifeDimension,
  WorkoutIntensity,
  WorkoutPlanItem,
  getDimensionIcon,
  resolveLifeDimensions,
} from '../types';
import {
  PERSIAN_MONTHS,
  dateKeyToJalali,
  dateToDateKey,
  diffDateKeysInDays,
  formatDigits,
  formatMiniPersianDate,
  getJalaliMonthKey,
  getJalaliMonthLength,
  jalaliToDateKey,
  pad2,
  shiftDateKey,
  timeToMinutes,
} from './jalali';
import {computeGoalEffortStats} from './goals';
import {getActiveRoutinesForDate} from './stats';

export const UNCATEGORIZED_DIM_ID = '__uncategorized__';

export const UNCATEGORIZED_DIMENSION: WheelLifeDimension = {
  id: UNCATEGORIZED_DIM_ID,
  label: 'دسته‌بندی‌نشده',
  color: '#64748b',
  icon: 'flag',
};

export type AnalyticsTimeframe =
  | '7d'
  | 'this_month'
  | '30d'
  | '90d'
  | 'all'
  | `month:${string}`;

export type GoalPaceStatus =
  | 'completed'
  | 'ahead'
  | 'on_track'
  | 'behind'
  | 'overdue'
  | 'no_deadline';

export interface MissedReasonStat {
  reason: string;
  count: number;
  percent: number;
}

export interface StuckTaskExample {
  dateKey: string;
  taskId: string;
  title: string;
  goalId: string;
  goalTitle: string;
  postponeCount: number;
  carriedOver: boolean;
  missedReasons: string[];
  difficulty?: TaskDifficulty;
  resistance?: MentalResistance;
}

export interface ActivityBreakdown {
  tasksDone: number;
  tasksTotal: number;
  subtasksDone: number;
  subtasksTotal: number;
  routinesDone: number;
  routinesScheduled: number;
  focusSessions: number;
  focusMinutes: number;
  chellesDone: number;
  workoutsDone: number;
  workoutMinutes: number;
  habitsPos: number;
  habitsNeg: number;
}

export interface TrendBucket {
  key: string;
  label: string;
  energy: number;
  minutes: number;
  completedCount: number;
  plannedCount: number;
  completionRate: number;
}

export interface ScoreBreakdown {
  completion: number; // 0..100
  consistency: number; // 0..100
  goalProgress: number; // 0..100
  effortPresence: number; // 0..100
  habitBalance: number; // 0..100
}

export interface GoalPeriodDelta {
  hasComparison: boolean;
  scoreDelta: number | null;
  energyDeltaPercent: number | null;
  timeDeltaPercent: number | null;
  completionDelta: number | null;
  prevEnergy: number;
  prevMinutes: number;
  prevScore: number;
  prevCompletionRate: number;
  isNewlyActive: boolean;
}

export interface GoalAnalyticsEntry {
  goal: GoalItem;
  dimensionId: string;
  dimensionLabel: string;
  dimensionColor: string;
  progressPercent: number | null;
  progressLabel: string;
  milestonesDone: number;
  milestonesTotal: number;
  daysLeft: number | null;
  expectedPercent: number | null;
  paceStatus: GoalPaceStatus;
  paceLabel: string;
  // In-window metrics
  score: number; // 0..100
  completionRate: number; // 0..100
  hasScheduledWork: boolean;
  focusMinutes: number;
  workoutMinutes: number;
  actualMinutes: number;
  scheduledMinutes: number;
  effectiveMinutes: number;
  energyPoints: number;
  xpEarned: number;
  activeDays: number;
  lastActivityDateKey: string | null;
  daysSinceLastActivity: number;
  isStagnant: boolean;
  hasAnyActivityInWindow: boolean;
  activity: ActivityBreakdown;
  // Obstacles in window
  missedTasksCount: number;
  missedReasons: MissedReasonStat[];
  topMissedReason: MissedReasonStat | null;
  postponedTasksCount: number;
  totalPostponeCount: number;
  carriedOverCount: number;
  highResistanceMissedCount: number;
  hardMissedCount: number;
  stuckTaskExamples: StuckTaskExample[];
  // Trend & Delta
  trend: TrendBucket[];
  delta: GoalPeriodDelta;
}

export interface DimensionAnalyticsEntry {
  dimension: WheelLifeDimension;
  isUncategorized: boolean;
  totalGoals: number;
  activeGoals: number;
  completedGoals: number;
  archivedGoals: number;
  stagnantGoals: number;
  avgGoalProgress: number | null;
  score: number; // 0..100
  scoreBreakdown: ScoreBreakdown;
  completionRate: number; // 0..100
  hasScheduledWork: boolean;
  focusMinutes: number;
  workoutMinutes: number;
  actualMinutes: number;
  scheduledMinutes: number;
  effectiveMinutes: number;
  timeSharePercent: number; // 0..100 among dimensions
  energyPoints: number;
  energySharePercent: number; // 0..100 among dimensions
  xpEarned: number;
  activeDays: number;
  hasAnyActivityInWindow: boolean;
  activity: ActivityBreakdown;
  // Subjective Wheel of Life comparison
  subjectiveScore: number | null; // 1..10
  subjectivePercent: number | null; // 10..100
  subjectiveGap: number | null; // subjectivePercent - score (positive = feels better than real effort)
  // Obstacles
  missedTasksCount: number;
  missedReasons: MissedReasonStat[];
  topMissedReason: MissedReasonStat | null;
  postponedTasksCount: number;
  totalPostponeCount: number;
  carriedOverCount: number;
  highResistanceMissedCount: number;
  hardMissedCount: number;
  stuckTaskExamples: StuckTaskExample[];
  // Goals & rankings inside dimension
  goals: GoalAnalyticsEntry[];
  bestGoal: GoalAnalyticsEntry | null;
  weakestGoal: GoalAnalyticsEntry | null;
  mostStagnantGoal: GoalAnalyticsEntry | null;
  // Trend & Delta
  trend: TrendBucket[];
  delta: GoalPeriodDelta;
}

export interface UnlinkedActivityStats {
  tasksTotal: number;
  tasksCompleted: number;
  routinesDone: number;
  chellesDone: number;
  workoutsDone: number;
  habitsPos: number;
  habitsNeg: number;
  focusSessions: number;
  focusMinutes: number;
  workoutMinutes: number;
  scheduledMinutes: number;
  effectiveMinutes: number;
  energyPoints: number;
  timeShareOfTotalPercent: number;
  energyShareOfTotalPercent: number;
  uncategorizedGoalsCount: number;
  uncategorizedEnergyPoints: number;
  uncategorizedEffectiveMinutes: number;
}

export interface AnalyticsInsight {
  id: string;
  tone: 'positive' | 'warning' | 'info';
  text: string;
}

export interface TimeframeWindow {
  timeframe: AnalyticsTimeframe;
  startKey: string;
  endKey: string;
  prevStartKey: string | null;
  prevEndKey: string | null;
  totalDays: number;
  label: string;
  prevLabel: string | null;
  selectedMonthKey: string | null;
}

export interface DimensionsAnalyticsReport {
  window: TimeframeWindow;
  dimensions: DimensionAnalyticsEntry[];
  allGoals: GoalAnalyticsEntry[];
  totalGoalsCount: number;
  uncategorizedGoalsCount: number;
  totalDimensionEnergy: number;
  totalDimensionEffectiveMinutes: number;
  totalDimensionActualMinutes: number;
  totalDimensionScheduledMinutes: number;
  overallCompletionRate: number;
  overallScore: number;
  // Highlights
  strongestDim: DimensionAnalyticsEntry | null;
  mostNeglectedDim: DimensionAnalyticsEntry | null;
  mostImprovedDim: DimensionAnalyticsEntry | null;
  mostDeclinedDim: DimensionAnalyticsEntry | null;
  // Subjective comparison metadata
  pairedReviewMonthKey: string | null;
  pairedReviewLabel: string | null;
  hasSubjectiveComparison: boolean;
  // Unlinked activities transparency
  unlinked: UnlinkedActivityStats;
  // Smart offline Persian insights
  insights: AnalyticsInsight[];
}

export interface ComputeDimensionsAnalyticsInput {
  todayKey: string;
  timeframe: AnalyticsTimeframe;
  dimensionsRaw?: WheelLifeDimension[];
  goals: GoalItem[];
  days: Record<string, DayRecord>;
  routines: RoutineItem[];
  chelles?: ChelleItem[];
  workouts?: WorkoutPlanItem[];
  habits?: InstantHabit[];
  focusSessions: FocusSession[];
  monthlyReviews?: Record<string, MonthlyLifeReview>;
  numeralSystem: NumeralSystem;
}

// --- Weight Constants (transparent & explainable) ---

const TASK_DIFF_BASE: Record<TaskDifficulty, number> = {
  easy: 10,
  medium: 20,
  hard: 35,
};

const ROUTINE_DIFF_BASE: Record<TaskDifficulty, number> = {
  easy: 8,
  medium: 15,
  hard: 26,
};

const HABIT_DIFF_BASE: Record<TaskDifficulty, number> = {
  easy: 5,
  medium: 9,
  hard: 14,
};

const RESISTANCE_MULT: Record<MentalResistance, number> = {
  none: 1.0,
  medium: 1.3,
  high: 1.6,
};

const PRIORITY_MULT: Record<TaskPriority, number> = {
  normal: 1.0,
  urgent: 1.05,
  important: 1.15,
  urgent_important: 1.25,
};

const WORKOUT_INTENSITY_BASE: Record<WorkoutIntensity, number> = {
  light: 18,
  moderate: 30,
  intense: 45,
};

const CHELLE_DAY_ENERGY = 22;
const FOCUS_ENERGY_PER_MIN = 0.6;

export const ANALYTICS_METHODOLOGY_NOTES = [
  {
    title: 'وقت (واقعی و زمان‌بندی‌شده)',
    desc: 'مجموع دقایق ثبت‌شده در تایمر تمرکز (پومودورو/کرنومتر) + مدت تمرین‌های ورزشی انجام‌شده. اگر کار یا روتینی بازه ساعتی (شروع تا پایان) داشته باشد، به‌صورت جداگانه نمایش داده می‌شود و در سهم کل از دوباره‌شماری کارهایی که تایمر هم داشته‌اند جلوگیری می‌شود.',
  },
  {
    title: 'انرژی (وزن تلاش واقعی)',
    desc: 'کار ساده ۱۰، متوسط ۲۰ و سخت ۳۵ امتیاز پایه دارد که در ضریب مقاومت ذهنی (تا ۱٫۶ برابر) و اولویت (تا ۱٫۲۵ برابر) ضرب می‌شود؛ بعلاوه وزن روتین، چله (۲۲)، ورزش (۱۸ تا ۴۵)، عادت مثبت و ۰٫۶ امتیاز به ازای هر دقیقه تمرکز.',
  },
  {
    title: 'امتیاز عملکرد (۰ تا ۱۰۰)',
    desc: 'ترکیب وزنی از نرخ تکمیل کارها و روتین‌ها (۳۵٪)، استمرار روزهای فعال در بازه (۲۵٪)، پیشرفت اهداف (۲۰٪)، حضور و حجم تلاش (۱۰٪) و تعادل عادت‌های مثبت و منفی (۱۰٪). اگر هدفی هنوز کاری نداشته باشد، امتیاز صفر و واقعی می‌ماند.',
  },
];

// --- Safe Math Helpers ---

function safeRound(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value);
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function safePercent(part: number, total: number): number {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total <= 0) return 0;
  return clamp(Math.round((part / total) * 100), 0, 100);
}

function computeDeltaPercent(current: number, prev: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(prev)) return null;
  if (prev <= 0 && current <= 0) return null;
  if (prev <= 0 && current > 0) return 100;
  return Math.round(((current - prev) / prev) * 100);
}

export function formatJalaliMonthTitle(monthKey: string, num: NumeralSystem): string {
  const [yStr, mStr] = monthKey.split('-');
  const jy = Number(yStr) || 1405;
  const jm = Number(mStr) || 1;
  const name = PERSIAN_MONTHS[(jm - 1 + 12) % 12] ?? '';
  return `${name} ${formatDigits(jy, num)}`;
}

export function formatDurationPersian(minutes: number, num: NumeralSystem, compact = false): string {
  const safeMins = Math.max(0, safeRound(minutes));
  if (safeMins === 0) return formatDigits('۰ د', num);
  if (safeMins >= 60) {
    const h = Math.floor(safeMins / 60);
    const rem = safeMins % 60;
    if (compact) {
      return rem > 0 ? formatDigits(`${h}س ${rem}د`, num) : formatDigits(`${h} ساعت`, num);
    }
    return rem > 0
      ? formatDigits(`${h} ساعت و ${rem} د`, num)
      : formatDigits(`${h} ساعت`, num);
  }
  return compact ? formatDigits(`${safeMins} د`, num) : formatDigits(`${safeMins} دقیقه`, num);
}

function getPreviousJalaliMonthKey(jy: number, jm: number): {jy: number; jm: number; key: string} {
  if (jm <= 1) return {jy: jy - 1, jm: 12, key: `${jy - 1}-12`};
  return {jy, jm: jm - 1, key: `${jy}-${pad2(jm - 1)}`};
}

function getScheduledRangeMinutes(schedule?: TaskSchedule): number {
  if (!schedule || schedule.mode !== 'range') return 0;
  const start = timeToMinutes(schedule.startTime);
  const end = timeToMinutes(schedule.endTime);
  if (start === null || end === null) return 0;
  const diff = end - start;
  if (diff <= 0 || diff > 720) return 0;
  return diff;
}

export function getAvailableJalaliMonths(
  todayKey: string,
  days: Record<string, DayRecord>,
  focusSessions: FocusSession[],
  monthlyReviews?: Record<string, MonthlyLifeReview>
): string[] {
  const set = new Set<string>();
  const tj = dateKeyToJalali(todayKey);
  set.add(`${tj.jy}-${pad2(tj.jm)}`);
  set.add(getPreviousJalaliMonthKey(tj.jy, tj.jm).key);

  for (const dk of Object.keys(days)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(dk) && dk <= todayKey) {
      set.add(getJalaliMonthKey(dk));
    }
  }
  for (const fs of focusSessions) {
    if (fs.dateKey && /^\d{4}-\d{2}-\d{2}$/.test(fs.dateKey) && fs.dateKey <= todayKey) {
      set.add(getJalaliMonthKey(fs.dateKey));
    }
  }
  if (monthlyReviews) {
    for (const mk of Object.keys(monthlyReviews)) {
      if (/^\d{4}-\d{2}$/.test(mk)) set.add(mk);
    }
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function resolveTimeframeWindow(
  timeframe: AnalyticsTimeframe,
  todayKey: string,
  days: Record<string, DayRecord>,
  focusSessions: FocusSession[],
  chelles: ChelleItem[],
  num: NumeralSystem
): TimeframeWindow {
  const tj = dateKeyToJalali(todayKey);

  if (timeframe === '7d') {
    const startKey = shiftDateKey(todayKey, -6);
    const prevEndKey = shiftDateKey(startKey, -1);
    const prevStartKey = shiftDateKey(prevEndKey, -6);
    return {
      timeframe,
      startKey,
      endKey: todayKey,
      prevStartKey,
      prevEndKey,
      totalDays: 7,
      label: formatDigits('۷ روز اخیر', num),
      prevLabel: formatDigits('۷ روز قبل', num),
      selectedMonthKey: null,
    };
  }

  if (timeframe === '30d') {
    const startKey = shiftDateKey(todayKey, -29);
    const prevEndKey = shiftDateKey(startKey, -1);
    const prevStartKey = shiftDateKey(prevEndKey, -29);
    return {
      timeframe,
      startKey,
      endKey: todayKey,
      prevStartKey,
      prevEndKey,
      totalDays: 30,
      label: formatDigits('۳۰ روز اخیر', num),
      prevLabel: formatDigits('۳۰ روز قبل', num),
      selectedMonthKey: null,
    };
  }

  if (timeframe === '90d') {
    const startKey = shiftDateKey(todayKey, -89);
    const prevEndKey = shiftDateKey(startKey, -1);
    const prevStartKey = shiftDateKey(prevEndKey, -89);
    return {
      timeframe,
      startKey,
      endKey: todayKey,
      prevStartKey,
      prevEndKey,
      totalDays: 90,
      label: formatDigits('۳ ماه اخیر', num),
      prevLabel: formatDigits('۳ ماه قبل', num),
      selectedMonthKey: null,
    };
  }

  if (timeframe === 'this_month') {
    const monthKey = `${tj.jy}-${pad2(tj.jm)}`;
    const startKey = jalaliToDateKey(tj.jy, tj.jm, 1);
    const prevM = getPreviousJalaliMonthKey(tj.jy, tj.jm);
    const prevLen = getJalaliMonthLength(prevM.jy, prevM.jm);
    const clampedDay = Math.min(tj.jd, prevLen);
    const prevStartKey = jalaliToDateKey(prevM.jy, prevM.jm, 1);
    const prevEndKey = jalaliToDateKey(prevM.jy, prevM.jm, clampedDay);
    return {
      timeframe,
      startKey,
      endKey: todayKey,
      prevStartKey,
      prevEndKey,
      totalDays: Math.max(1, diffDateKeysInDays(startKey, todayKey) + 1),
      label: `این ماه (${formatJalaliMonthTitle(monthKey, num)})`,
      prevLabel: `مدت مشابه ${PERSIAN_MONTHS[(prevM.jm - 1 + 12) % 12] ?? ''}`,
      selectedMonthKey: monthKey,
    };
  }

  if (timeframe.startsWith('month:')) {
    const monthKey = timeframe.slice('month:'.length);
    const [yStr, mStr] = monthKey.split('-');
    const jy = Number(yStr) || tj.jy;
    const jm = clamp(Number(mStr) || tj.jm, 1, 12);
    const len = getJalaliMonthLength(jy, jm);
    const startKey = jalaliToDateKey(jy, jm, 1);
    const rawEnd = jalaliToDateKey(jy, jm, len);
    const isCurrentMonth = jy === tj.jy && jm === tj.jm;
    const endKey = isCurrentMonth && todayKey < rawEnd ? todayKey : rawEnd;

    const prevM = getPreviousJalaliMonthKey(jy, jm);
    const prevLen = getJalaliMonthLength(prevM.jy, prevM.jm);
    const prevStartKey = jalaliToDateKey(prevM.jy, prevM.jm, 1);
    const prevEndKey = jalaliToDateKey(
      prevM.jy,
      prevM.jm,
      isCurrentMonth ? Math.min(tj.jd, prevLen) : prevLen
    );
    return {
      timeframe,
      startKey,
      endKey,
      prevStartKey,
      prevEndKey,
      totalDays: Math.max(1, diffDateKeysInDays(startKey, endKey) + 1),
      label: formatJalaliMonthTitle(monthKey, num),
      prevLabel: formatJalaliMonthTitle(prevM.key, num),
      selectedMonthKey: `${jy}-${pad2(jm)}`,
    };
  }

  // 'all'
  let earliest = todayKey;
  for (const dk of Object.keys(days)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(dk) && dk < earliest) earliest = dk;
  }
  for (const fs of focusSessions) {
    if (fs.dateKey && /^\d{4}-\d{2}-\d{2}$/.test(fs.dateKey) && fs.dateKey < earliest) {
      earliest = fs.dateKey;
    }
  }
  for (const ch of chelles) {
    for (const dk of ch.completedDates ?? []) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(dk) && dk < earliest) earliest = dk;
    }
  }
  const totalDays = Math.max(1, diffDateKeysInDays(earliest, todayKey) + 1);
  return {
    timeframe: 'all',
    startKey: earliest,
    endKey: todayKey,
    prevStartKey: null,
    prevEndKey: null,
    totalDays,
    label: 'کل زمان',
    prevLabel: null,
    selectedMonthKey: null,
  };
}

// --- Internal Accumulator ---

interface BucketRaw {
  energy: number;
  minutes: number;
  completedCount: number;
  plannedCount: number;
}

interface GoalWindowAcc {
  tasksTotal: number;
  tasksDone: number;
  weightedTasksDone: number;
  subtasksTotal: number;
  subtasksDone: number;
  routinesDone: number;
  routinesScheduled: number;
  chellesDone: number;
  workoutsDone: number;
  workoutMinutes: number;
  habitsPos: number;
  habitsNeg: number;
  focusSessions: number;
  focusMinutes: number;
  scheduledMinutes: number;
  unfocusedScheduledMinutes: number;
  energyPoints: number;
  xpEarned: number;
  activeDates: Set<string>;
  missedTasksCount: number;
  missedReasonCounts: Map<string, number>;
  postponedTasksCount: number;
  totalPostponeCount: number;
  carriedOverCount: number;
  highResistanceMissedCount: number;
  hardMissedCount: number;
  stuckExamples: StuckTaskExample[];
  dailyBuckets: Map<string, BucketRaw>;
}

function createGoalWindowAcc(): GoalWindowAcc {
  return {
    tasksTotal: 0,
    tasksDone: 0,
    weightedTasksDone: 0,
    subtasksTotal: 0,
    subtasksDone: 0,
    routinesDone: 0,
    routinesScheduled: 0,
    chellesDone: 0,
    workoutsDone: 0,
    workoutMinutes: 0,
    habitsPos: 0,
    habitsNeg: 0,
    focusSessions: 0,
    focusMinutes: 0,
    scheduledMinutes: 0,
    unfocusedScheduledMinutes: 0,
    energyPoints: 0,
    xpEarned: 0,
    activeDates: new Set<string>(),
    missedTasksCount: 0,
    missedReasonCounts: new Map<string, number>(),
    postponedTasksCount: 0,
    totalPostponeCount: 0,
    carriedOverCount: 0,
    highResistanceMissedCount: 0,
    hardMissedCount: 0,
    stuckExamples: [],
    dailyBuckets: new Map<string, BucketRaw>(),
  };
}

function touchBucket(map: Map<string, BucketRaw>, dateKey: string): BucketRaw {
  let b = map.get(dateKey);
  if (!b) {
    b = {energy: 0, minutes: 0, completedCount: 0, plannedCount: 0};
    map.set(dateKey, b);
  }
  return b;
}

interface PeriodScanResult {
  byGoal: Map<string, GoalWindowAcc>;
  unlinked: GoalWindowAcc;
}

function scanPeriod(
  startKey: string,
  endKey: string,
  todayKey: string,
  validGoalIds: Set<string>,
  goalTitleById: Map<string, string>,
  taskToGoalId: Map<string, string>,
  days: Record<string, DayRecord>,
  routines: RoutineItem[],
  chelles: ChelleItem[],
  workouts: WorkoutPlanItem[],
  habits: InstantHabit[],
  focusSessions: FocusSession[],
  collectDetails: boolean
): PeriodScanResult {
  const byGoal = new Map<string, GoalWindowAcc>();
  for (const gid of validGoalIds) {
    byGoal.set(gid, createGoalWindowAcc());
  }
  const unlinked = createGoalWindowAcc();

  const getAcc = (goalId?: string): GoalWindowAcc => {
    if (goalId && validGoalIds.has(goalId)) {
      return byGoal.get(goalId)!;
    }
    return unlinked;
  };

  // Pre-compute focus minutes per taskId inside this window to avoid double counting scheduled range minutes
  const focusMinutesByTaskDate = new Map<string, number>();
  for (const fs of focusSessions) {
    const dk = fs.dateKey;
    if (!dk || dk < startKey || dk > endKey) continue;
    const dur = Math.max(0, fs.durationMinutes || 0);
    if (fs.taskId && dur > 0) {
      const key = `${dk}::${fs.taskId}`;
      focusMinutesByTaskDate.set(key, (focusMinutesByTaskDate.get(key) ?? 0) + dur);
    }
  }

  const routineById = new Map<string, RoutineItem>();
  for (const r of routines) routineById.set(r.id, r);

  const workoutById = new Map<string, WorkoutPlanItem>();
  for (const w of workouts) workoutById.set(w.id, w);

  const habitById = new Map<string, InstantHabit>();
  for (const h of habits) habitById.set(h.id, h);

  // Deduplicated chelle dates map: chelleId -> Set<dateKey> within [startKey, endKey]
  const chelleById = new Map<string, ChelleItem>();
  const chelleDoneDates = new Map<string, Set<string>>();
  for (const ch of chelles) {
    chelleById.set(ch.id, ch);
    const set = new Set<string>();
    for (const dk of ch.completedDates ?? []) {
      if (dk >= startKey && dk <= endKey) set.add(dk);
    }
    chelleDoneDates.set(ch.id, set);
  }

  // 1. Scan DayRecords inside [startKey, endKey]
  for (const rec of Object.values(days)) {
    const dk = rec.dateKey;
    if (!dk || dk < startKey || dk > endKey) continue;

    // Tasks
    for (const t of rec.tasks ?? []) {
      const acc = getAcc(t.goalId);
      const diff: TaskDifficulty = t.difficulty ?? 'medium';
      const res: MentalResistance = t.resistance ?? 'none';
      const pri: TaskPriority = t.priority ?? 'normal';
      const fullEnergy = TASK_DIFF_BASE[diff] * RESISTANCE_MULT[res] * PRIORITY_MULT[pri];
      const rangeMins = getScheduledRangeMinutes(t.schedule);
      const subs = Array.isArray(t.subtasks) ? t.subtasks : [];
      const doneSubs = subs.filter((s) => s.completed).length;

      acc.tasksTotal += 1;
      acc.subtasksTotal += subs.length;
      acc.subtasksDone += doneSubs;

      const bucket = collectDetails ? touchBucket(acc.dailyBuckets, dk) : null;
      if (bucket) bucket.plannedCount += 1;

      if (t.completed) {
        acc.tasksDone += 1;
        acc.weightedTasksDone += 1;
        acc.energyPoints += fullEnergy;
        acc.xpEarned += Math.max(0, t.awardedXp || 0);
        acc.activeDates.add(dk);
        if (rangeMins > 0) {
          acc.scheduledMinutes += rangeMins;
          const loggedTaskFocus = focusMinutesByTaskDate.get(`${dk}::${t.id}`) ?? 0;
          const extra = Math.max(0, rangeMins - loggedTaskFocus);
          acc.unfocusedScheduledMinutes += extra;
          if (bucket) bucket.minutes += extra;
        }
        if (bucket) {
          bucket.energy += fullEnergy;
          bucket.completedCount += 1;
        }
      } else {
        if (subs.length > 0 && doneSubs > 0) {
          const ratio = doneSubs / subs.length;
          acc.weightedTasksDone += ratio;
          const partialEnergy = fullEnergy * ratio;
          acc.energyPoints += partialEnergy;
          acc.activeDates.add(dk);
          if (bucket) bucket.energy += partialEnergy;
          for (const s of subs) {
            if (s.completed) acc.xpEarned += Math.max(0, s.awardedXp || 0);
          }
        }

        // Obstacles & postponement tracking
        const reasons = Array.isArray(t.missedReasons)
          ? t.missedReasons.map((r) => r.trim()).filter(Boolean)
          : [];
        const isPastDay = dk < todayKey;
        const isMissed = isPastDay || reasons.length > 0 || Boolean(t.carriedOverToTomorrow);

        if (isMissed) {
          acc.missedTasksCount += 1;
          if (res === 'high') acc.highResistanceMissedCount += 1;
          if (diff === 'hard') acc.hardMissedCount += 1;
          for (const reason of reasons) {
            acc.missedReasonCounts.set(reason, (acc.missedReasonCounts.get(reason) ?? 0) + 1);
          }
        }

        const postponeCount = Math.max(0, Math.round(t.postponeCount ?? 0));
        const carriedOver = Boolean(t.carriedOverFrom);
        if (postponeCount > 0) {
          acc.postponedTasksCount += 1;
          acc.totalPostponeCount += postponeCount;
        }
        if (carriedOver) {
          acc.carriedOverCount += 1;
        }

        if (
          collectDetails &&
          t.goalId &&
          validGoalIds.has(t.goalId) &&
          (isMissed || postponeCount > 0 || carriedOver)
        ) {
          acc.stuckExamples.push({
            dateKey: dk,
            taskId: t.id,
            title: t.title,
            goalId: t.goalId,
            goalTitle: goalTitleById.get(t.goalId) ?? '',
            postponeCount,
            carriedOver,
            missedReasons: reasons,
            difficulty: t.difficulty,
            resistance: t.resistance,
          });
        }
      }
    }

    // Active scheduled routines for recorded days up to today
    const activeRoutinesOnDay = getActiveRoutinesForDate(dk, routines);
    const seenRoutineIds = new Set<string>();
    for (const r of activeRoutinesOnDay) {
      seenRoutineIds.add(r.id);
      const acc = getAcc(r.goalId);
      acc.routinesScheduled += 1;
      const bucket = collectDetails ? touchBucket(acc.dailyBuckets, dk) : null;
      if (bucket) bucket.plannedCount += 1;
    }

    if (rec.routineCompletions) {
      for (const [rId, done] of Object.entries(rec.routineCompletions)) {
        if (!done) continue;
        const r = routineById.get(rId);
        if (!r) continue;
        const acc = getAcc(r.goalId);
        if (!seenRoutineIds.has(rId)) {
          acc.routinesScheduled += 1;
          if (collectDetails) touchBucket(acc.dailyBuckets, dk).plannedCount += 1;
        }
        acc.routinesDone += 1;
        const diff: TaskDifficulty = r.difficulty ?? 'medium';
        const res: MentalResistance = r.resistance ?? 'none';
        const energy = ROUTINE_DIFF_BASE[diff] * RESISTANCE_MULT[res];
        const rangeMins = getScheduledRangeMinutes(r.schedule);
        acc.energyPoints += energy;
        acc.xpEarned += Math.max(0, rec.routineAwards?.[rId]?.xp || 0);
        acc.activeDates.add(dk);
        if (rangeMins > 0) {
          acc.scheduledMinutes += rangeMins;
          acc.unfocusedScheduledMinutes += rangeMins;
        }
        if (collectDetails) {
          const b = touchBucket(acc.dailyBuckets, dk);
          b.energy += energy;
          b.completedCount += 1;
          b.minutes += rangeMins;
        }
      }
    }

    // Mirror chelle completions from DayRecord into deduped map
    if (rec.chelleCompletions) {
      for (const [chId, done] of Object.entries(rec.chelleCompletions)) {
        if (!done) continue;
        if (!chelleById.has(chId)) continue;
        let set = chelleDoneDates.get(chId);
        if (!set) {
          set = new Set<string>();
          chelleDoneDates.set(chId, set);
        }
        set.add(dk);
      }
    }

    // Workouts
    if (rec.workoutCompletions) {
      for (const [wId, done] of Object.entries(rec.workoutCompletions)) {
        if (!done) continue;
        const w = workoutById.get(wId);
        if (!w) continue;
        const acc = getAcc(w.goalId);
        acc.workoutsDone += 1;
        const dur = Math.max(0, Math.round(w.durationMinutes ?? 0));
        const rangeFallback = dur > 0 ? 0 : getScheduledRangeMinutes(w.schedule);
        const energy = WORKOUT_INTENSITY_BASE[w.intensity ?? 'moderate'] + dur * 0.2;
        acc.workoutMinutes += dur;
        if (rangeFallback > 0) {
          acc.scheduledMinutes += rangeFallback;
          acc.unfocusedScheduledMinutes += rangeFallback;
        }
        acc.energyPoints += energy;
        acc.xpEarned += Math.max(0, rec.workoutAwards?.[wId]?.xp || 0);
        acc.activeDates.add(dk);
        if (collectDetails) {
          const b = touchBucket(acc.dailyBuckets, dk);
          b.energy += energy;
          b.minutes += dur + rangeFallback;
          b.completedCount += 1;
          b.plannedCount += 1;
        }
      }
    }

    // Instant Habits (+/-)
    if (rec.habitCounts) {
      for (const [hId, cnt] of Object.entries(rec.habitCounts)) {
        const h = habitById.get(hId);
        if (!h || !cnt) continue;
        const pos = Math.max(0, Math.round(cnt.pos || 0));
        const neg = Math.max(0, Math.round(cnt.neg || 0));
        if (pos === 0 && neg === 0) continue;
        const acc = getAcc(h.goalId);
        acc.habitsPos += pos;
        acc.habitsNeg += neg;
        if (pos > 0) {
          const energy = pos * HABIT_DIFF_BASE[h.difficulty ?? 'easy'];
          acc.energyPoints += energy;
          acc.activeDates.add(dk);
          if (collectDetails) {
            const b = touchBucket(acc.dailyBuckets, dk);
            b.energy += energy;
            b.completedCount += pos;
          }
        }
      }
    }
  }

  // 2. Apply deduplicated chelle completions
  for (const [chId, dateSet] of chelleDoneDates.entries()) {
    const ch = chelleById.get(chId);
    if (!ch || dateSet.size === 0) continue;
    const acc = getAcc(ch.goalId);
    for (const dk of dateSet) {
      acc.chellesDone += 1;
      acc.energyPoints += CHELLE_DAY_ENERGY;
      acc.xpEarned += Math.max(0, days[dk]?.chelleAwards?.[chId]?.xp || 0);
      acc.activeDates.add(dk);
      if (collectDetails) {
        const b = touchBucket(acc.dailyBuckets, dk);
        b.energy += CHELLE_DAY_ENERGY;
        b.completedCount += 1;
        b.plannedCount += 1;
      }
    }
  }

  // 3. Apply Focus Sessions inside [startKey, endKey]
  for (const fs of focusSessions) {
    const dk = fs.dateKey;
    if (!dk || dk < startKey || dk > endKey) continue;
    const dur = Math.max(0, Math.round(fs.durationMinutes || 0));
    if (dur <= 0) continue;
    const resolvedGoalId =
      fs.goalId && validGoalIds.has(fs.goalId)
        ? fs.goalId
        : fs.taskId
        ? taskToGoalId.get(fs.taskId)
        : undefined;
    const acc = getAcc(resolvedGoalId);
    acc.focusSessions += 1;
    acc.focusMinutes += dur;
    const focusEnergy = dur * FOCUS_ENERGY_PER_MIN;
    acc.energyPoints += focusEnergy;
    acc.xpEarned += Math.max(0, fs.xpAwarded || 0);
    acc.activeDates.add(dk);
    if (collectDetails) {
      const b = touchBucket(acc.dailyBuckets, dk);
      b.energy += focusEnergy;
      b.minutes += dur;
    }
  }

  return {byGoal, unlinked};
}

function buildTrendBuckets(
  dailyBuckets: Map<string, BucketRaw>,
  startKey: string,
  endKey: string,
  totalDays: number,
  num: NumeralSystem
): TrendBucket[] {
  const safeDays = clamp(totalDays, 1, 730);
  const useDaily = safeDays <= 31;

  if (useDaily) {
    const out: TrendBucket[] = [];
    for (let i = 0; i < safeDays; i++) {
      const dk = shiftDateKey(startKey, i);
      if (dk > endKey) break;
      const raw = dailyBuckets.get(dk);
      const energy = safeRound(raw?.energy ?? 0);
      const minutes = safeRound(raw?.minutes ?? 0);
      const completedCount = raw?.completedCount ?? 0;
      const plannedCount = raw?.plannedCount ?? 0;
      out.push({
        key: dk,
        label: formatMiniPersianDate(dk, num),
        energy,
        minutes,
        completedCount,
        plannedCount,
        completionRate: plannedCount > 0 ? safePercent(completedCount, plannedCount) : completedCount > 0 ? 100 : 0,
      });
    }
    return out;
  }

  // Group into ~7-day or dynamic buckets (max 14 buckets for clean mobile rendering)
  const bucketSpan = Math.max(7, Math.ceil(safeDays / 12));
  const out: TrendBucket[] = [];
  let cursor = startKey;
  let guard = 0;
  while (cursor <= endKey && guard < 24) {
    guard += 1;
    const rawBucketEnd = shiftDateKey(cursor, bucketSpan - 1);
    const bucketEnd = rawBucketEnd > endKey ? endKey : rawBucketEnd;
    let energy = 0;
    let minutes = 0;
    let completedCount = 0;
    let plannedCount = 0;

    let d = cursor;
    let inner = 0;
    while (d <= bucketEnd && inner <= bucketSpan + 1) {
      inner += 1;
      const raw = dailyBuckets.get(d);
      if (raw) {
        energy += raw.energy;
        minutes += raw.minutes;
        completedCount += raw.completedCount;
        plannedCount += raw.plannedCount;
      }
      d = shiftDateKey(d, 1);
    }

    out.push({
      key: `${cursor}_${bucketEnd}`,
      label: formatMiniPersianDate(cursor, num),
      energy: safeRound(energy),
      minutes: safeRound(minutes),
      completedCount,
      plannedCount,
      completionRate: plannedCount > 0 ? safePercent(completedCount, plannedCount) : completedCount > 0 ? 100 : 0,
    });
    cursor = shiftDateKey(bucketEnd, 1);
  }
  return out;
}

function mapMissedReasons(reasonCounts: Map<string, number>): MissedReasonStat[] {
  let total = 0;
  for (const c of reasonCounts.values()) total += c;
  if (total === 0) return [];
  return Array.from(reasonCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([reason, count]) => ({
      reason,
      count,
      percent: safePercent(count, total),
    }));
}

function computePerformanceScore(params: {
  completionRate: number;
  hasScheduledWork: boolean;
  activeDays: number;
  totalDays: number;
  goalProgress: number | null;
  energyPoints: number;
  energyBaseline: number;
  habitsPos: number;
  habitsNeg: number;
  hasAnyActivity: boolean;
  isCompletedGoal?: boolean;
}): {score: number; breakdown: ScoreBreakdown} {
  const {
    completionRate,
    hasScheduledWork,
    activeDays,
    totalDays,
    goalProgress,
    energyPoints,
    energyBaseline,
    habitsPos,
    habitsNeg,
    hasAnyActivity,
    isCompletedGoal,
  } = params;

  if (isCompletedGoal && !hasAnyActivity) {
    return {
      score: 100,
      breakdown: {
        completion: 100,
        consistency: 100,
        goalProgress: 100,
        effortPresence: 100,
        habitBalance: 100,
      },
    };
  }

  if (!hasAnyActivity && !hasScheduledWork && habitsNeg === 0) {
    return {
      score: 0,
      breakdown: {
        completion: 0,
        consistency: 0,
        goalProgress: goalProgress ?? 0,
        effortPresence: 0,
        habitBalance: 0,
      },
    };
  }

  const completion = hasScheduledWork
    ? clamp(Math.round(completionRate), 0, 100)
    : hasAnyActivity
    ? 80
    : 0;

  // Consistency scaled reasonably (active 60% of window days => 100 consistency)
  const targetActiveDays = Math.max(1, Math.min(totalDays, Math.ceil(totalDays * 0.6)));
  const consistency = clamp(Math.round((activeDays / targetActiveDays) * 100), 0, 100);

  const progressComponent =
    goalProgress !== null ? clamp(Math.round(goalProgress), 0, 100) : completion;

  const effortPresence =
    energyBaseline > 0
      ? clamp(Math.round((energyPoints / energyBaseline) * 100), 0, 100)
      : energyPoints > 0
      ? 100
      : 0;

  const habitTotal = habitsPos + habitsNeg;
  const habitBalance =
    habitTotal > 0 ? clamp(Math.round((habitsPos / habitTotal) * 100), 0, 100) : hasAnyActivity ? 75 : 0;

  const weighted =
    completion * 0.35 +
    consistency * 0.25 +
    progressComponent * 0.2 +
    effortPresence * 0.1 +
    habitBalance * 0.1;

  return {
    score: clamp(Math.round(weighted), 0, 100),
    breakdown: {
      completion,
      consistency,
      goalProgress: progressComponent,
      effortPresence,
      habitBalance,
    },
  };
}

function computeGoalPace(
  goal: GoalItem,
  progressPercent: number | null,
  todayKey: string,
  num: NumeralSystem
): {daysLeft: number | null; expectedPercent: number | null; paceStatus: GoalPaceStatus; paceLabel: string} {
  if (goal.status === 'completed') {
    return {
      daysLeft: goal.targetDateKey ? diffDateKeysInDays(todayKey, goal.targetDateKey) : null,
      expectedPercent: 100,
      paceStatus: 'completed',
      paceLabel: 'تکمیل‌شده',
    };
  }
  if (!goal.targetDateKey) {
    return {
      daysLeft: null,
      expectedPercent: null,
      paceStatus: 'no_deadline',
      paceLabel: 'بدون سررسید ثابت',
    };
  }

  const daysLeft = diffDateKeysInDays(todayKey, goal.targetDateKey);
  if (daysLeft < 0) {
    return {
      daysLeft,
      expectedPercent: 100,
      paceStatus: 'overdue',
      paceLabel: formatDigits(`${Math.abs(daysLeft)} روز گذشته از سررسید`, num),
    };
  }

  const startKey = dateToDateKey(new Date(goal.createdAt || Date.now()));
  const totalSpan = Math.max(1, diffDateKeysInDays(startKey, goal.targetDateKey));
  const elapsed = clamp(diffDateKeysInDays(startKey, todayKey), 0, totalSpan);
  const expectedPercent = clamp(Math.round((elapsed / totalSpan) * 100), 0, 100);

  if (progressPercent === null) {
    return {
      daysLeft,
      expectedPercent,
      paceStatus: 'on_track',
      paceLabel: daysLeft === 0 ? 'سررسید امروز' : formatDigits(`${daysLeft} روز مانده`, num),
    };
  }

  const diff = progressPercent - expectedPercent;
  if (diff >= 12) {
    return {
      daysLeft,
      expectedPercent,
      paceStatus: 'ahead',
      paceLabel: 'جلوتر از برنامه',
    };
  }
  if (diff <= -15) {
    return {
      daysLeft,
      expectedPercent,
      paceStatus: 'behind',
      paceLabel: 'نیازمند توجه و سرعت بیشتر',
    };
  }
  return {
    daysLeft,
    expectedPercent,
    paceStatus: 'on_track',
    paceLabel: 'روی ریل برنامه',
  };
}

function resolvePairedMonthlyReview(
  window: TimeframeWindow,
  todayKey: string,
  monthlyReviews?: Record<string, MonthlyLifeReview>
): {monthKey: string; review: MonthlyLifeReview} | null {
  if (!monthlyReviews) return null;
  const keys = Object.keys(monthlyReviews)
    .filter((k) => monthlyReviews[k]?.dimensions?.length > 0)
    .sort((a, b) => b.localeCompare(a));
  if (keys.length === 0) return null;

  if (window.selectedMonthKey && monthlyReviews[window.selectedMonthKey]?.dimensions?.length) {
    return {monthKey: window.selectedMonthKey, review: monthlyReviews[window.selectedMonthKey]};
  }
  // If viewing explicit month that doesn't have a review, don't pair a misleading unrelated month
  if (window.timeframe.startsWith('month:')) {
    return null;
  }

  const tj = dateKeyToJalali(todayKey);
  const curKey = `${tj.jy}-${pad2(tj.jm)}`;
  if (monthlyReviews[curKey]?.dimensions?.length) {
    return {monthKey: curKey, review: monthlyReviews[curKey]};
  }
  const prevKey = getPreviousJalaliMonthKey(tj.jy, tj.jm).key;
  if (monthlyReviews[prevKey]?.dimensions?.length) {
    return {monthKey: prevKey, review: monthlyReviews[prevKey]};
  }
  const latestKey = keys[0];
  return {monthKey: latestKey, review: monthlyReviews[latestKey]};
}

function buildOfflineInsights(params: {
  realDimensions: DimensionAnalyticsEntry[];
  unlinked: UnlinkedActivityStats;
  totalDimensionEnergy: number;
  strongestDim: DimensionAnalyticsEntry | null;
  mostNeglectedDim: DimensionAnalyticsEntry | null;
  mostDeclinedDim: DimensionAnalyticsEntry | null;
  mostImprovedDim: DimensionAnalyticsEntry | null;
  window: TimeframeWindow;
  pairedReviewLabel: string | null;
  num: NumeralSystem;
}): AnalyticsInsight[] {
  const {
    realDimensions,
    unlinked,
    totalDimensionEnergy,
    mostNeglectedDim,
    mostDeclinedDim,
    mostImprovedDim,
    window,
    pairedReviewLabel,
    num,
  } = params;

  const insights: AnalyticsInsight[] = [];

  // 1. Dominant energy dimension + its primary obstacle (if any)
  if (totalDimensionEnergy > 0) {
    const byEnergy = [...realDimensions].sort((a, b) => b.energyPoints - a.energyPoints);
    const topEnergy = byEnergy[0];
    if (topEnergy && topEnergy.energySharePercent >= 25) {
      if (topEnergy.topMissedReason) {
        insights.push({
          id: 'top_energy_obstacle',
          tone: topEnergy.completionRate >= 70 ? 'info' : 'warning',
          text: formatDigits(
            `بیشترین انرژی‌ات صرف بُعد «${topEnergy.dimension.label}» شده (${topEnergy.energySharePercent}٪)، اما اصلی‌ترین مانع کارهای ناتمام آن «${topEnergy.topMissedReason.reason}» بوده است.`,
            num
          ),
        });
      } else {
        insights.push({
          id: 'top_energy_clean',
          tone: 'positive',
          text: formatDigits(
            `بیشترین تمرکز و انرژی‌ات در ${window.label} روی بُعد «${topEnergy.dimension.label}» بوده (${topEnergy.energySharePercent}٪ از انرژی کل اهداف با نرخ تکمیل ${topEnergy.completionRate}٪).`,
            num
          ),
        });
      }
    }
  }

  // 2. Biggest decline + stagnant goals
  if (mostDeclinedDim && mostDeclinedDim.delta.scoreDelta !== null && mostDeclinedDim.delta.scoreDelta <= -10) {
    const dropText =
      mostDeclinedDim.delta.energyDeltaPercent !== null && mostDeclinedDim.delta.energyDeltaPercent <= -15
        ? `${Math.abs(mostDeclinedDim.delta.energyDeltaPercent)}٪ افت انرژی`
        : `${Math.abs(mostDeclinedDim.delta.scoreDelta)} امتیاز افت عملکرد`;
    const stagnantPart =
      mostDeclinedDim.stagnantGoals > 0
        ? ` و ${mostDeclinedDim.stagnantGoals} هدف آن بیش از ۷ روز بدون فعالیت است`
        : '';
    insights.push({
      id: 'biggest_drop',
      tone: 'warning',
      text: formatDigits(
        `بُعد «${mostDeclinedDim.dimension.label}» نسبت به ${window.prevLabel ?? 'بازه قبل'} ${dropText} داشته${stagnantPart}.`,
        num
      ),
    });
  } else if (mostNeglectedDim && mostNeglectedDim.activeGoals > 0 && mostNeglectedDim.energyPoints === 0) {
    insights.push({
      id: 'neglected_zero',
      tone: 'warning',
      text: formatDigits(
        `بُعد «${mostNeglectedDim.dimension.label}» با ${mostNeglectedDim.activeGoals} هدف فعال در ${window.label} هیچ فعالیت ثبت‌شده‌ای نداشته است.`,
        num
      ),
    });
  }

  // 3. Biggest improvement
  if (mostImprovedDim && mostImprovedDim.delta.scoreDelta !== null && mostImprovedDim.delta.scoreDelta >= 10) {
    insights.push({
      id: 'biggest_gain',
      tone: 'positive',
      text: formatDigits(
        `بیشترین رشد متعلق به بُعد «${mostImprovedDim.dimension.label}» است (+${mostImprovedDim.delta.scoreDelta} امتیاز نسبت به ${window.prevLabel ?? 'بازه قبل'}).`,
        num
      ),
    });
  }

  // 4. Subjective vs real effort gap (if wheel review paired)
  const dimsWithGap = realDimensions
    .filter((d) => d.subjectiveGap !== null && d.totalGoals > 0)
    .sort((a, b) => Math.abs(b.subjectiveGap!) - Math.abs(a.subjectiveGap!));
  if (dimsWithGap[0] && Math.abs(dimsWithGap[0].subjectiveGap!) >= 25 && insights.length < 4) {
    const d = dimsWithGap[0];
    const gap = d.subjectiveGap!;
    insights.push({
      id: 'subjective_gap',
      tone: 'info',
      text: formatDigits(
        gap > 0
          ? `در بُعد «${d.dimension.label}» رضایت ذهنی‌ات در چرخ زندگی ${pairedReviewLabel ?? ''} (${d.subjectiveScore}/۱۰) بالاتر از عملکرد ثبت‌شده فعلی (${d.score} از ۱۰۰) است.`
          : `در بُعد «${d.dimension.label}» تلاش واقعی‌ات (${d.score} از ۱۰۰) فراتر از نمره ذهنی‌ات در چرخ زندگی (${d.subjectiveScore}/۱۰) بوده؛ پیشرفتت را دست‌کم نگیر.`,
        num
      ),
    });
  }

  // 5. High unlinked activity share
  if (unlinked.energyPoints > 0 && unlinked.energyShareOfTotalPercent >= 40 && insights.length < 4) {
    insights.push({
      id: 'unlinked_share',
      tone: 'info',
      text: formatDigits(
        `${unlinked.energyShareOfTotalPercent}٪ از کل انرژی ثبت‌شده‌ات صرف فعالیت‌هایی شده که به هیچ هدفی وصل نیستند؛ با اتصال کارهای مهم به اهداف، تحلیل دقیق‌تر می‌شود.`,
        num
      ),
    });
  }

  // 6. Stagnant goals warning fallback
  const totalStagnant = realDimensions.reduce((sum, d) => sum + d.stagnantGoals, 0);
  if (insights.length < 2 && totalStagnant > 0) {
    insights.push({
      id: 'stagnant_total',
      tone: 'warning',
      text: formatDigits(
        `در حال حاضر ${totalStagnant} هدف فعال بیش از ۷ روز است که هیچ کار انجام‌شده یا تمرکزی نداشته‌اند.`,
        num
      ),
    });
  }

  return insights.slice(0, 4);
}

// --- Main Entry Point ---

export function computeDimensionsAnalytics(
  input: ComputeDimensionsAnalyticsInput
): DimensionsAnalyticsReport {
  const {
    todayKey,
    timeframe,
    dimensionsRaw,
    goals,
    days,
    routines,
    chelles = [],
    workouts = [],
    habits = [],
    focusSessions,
    monthlyReviews,
    numeralSystem: num,
  } = input;

  const baseDimensions = resolveLifeDimensions(dimensionsRaw);
  const validDimMap = new Map<string, WheelLifeDimension>();
  for (const d of baseDimensions) {
    validDimMap.set(d.id, {...d, icon: getDimensionIcon(d)});
  }

  const window = resolveTimeframeWindow(timeframe, todayKey, days, focusSessions, chelles, num);

  const validGoalIds = new Set<string>();
  const goalTitleById = new Map<string, string>();
  for (const g of goals) {
    validGoalIds.add(g.id);
    goalTitleById.set(g.id, g.title);
  }

  // Map every taskId across all recorded days to its goalId so focusSessions linked via taskId match reliably
  const taskToGoalId = new Map<string, string>();
  for (const rec of Object.values(days)) {
    for (const t of rec.tasks ?? []) {
      if (t.goalId && validGoalIds.has(t.goalId)) {
        taskToGoalId.set(t.id, t.goalId);
      }
    }
  }

  // Scan current window (with detailed daily buckets & stuck examples)
  const curScan = scanPeriod(
    window.startKey,
    window.endKey,
    todayKey,
    validGoalIds,
    goalTitleById,
    taskToGoalId,
    days,
    routines,
    chelles,
    workouts,
    habits,
    focusSessions,
    true
  );

  // Scan previous comparison window (lightweight)
  const prevScan =
    window.prevStartKey && window.prevEndKey
      ? scanPeriod(
          window.prevStartKey,
          window.prevEndKey,
          todayKey,
          validGoalIds,
          goalTitleById,
          taskToGoalId,
          days,
          routines,
          chelles,
          workouts,
          habits,
          focusSessions,
          false
        )
      : null;

  const prevTotalDays =
    window.prevStartKey && window.prevEndKey
      ? Math.max(1, diffDateKeysInDays(window.prevStartKey, window.prevEndKey) + 1)
      : window.totalDays;

  // Baseline energy for effortPresence score component
  const maxGoalEnergy = Math.max(
    60,
    ...Array.from(curScan.byGoal.values()).map((a) => a.energyPoints)
  );
  const maxPrevGoalEnergy = prevScan
    ? Math.max(60, ...Array.from(prevScan.byGoal.values()).map((a) => a.energyPoints))
    : 60;

  // Build GoalAnalyticsEntry list
  let uncategorizedGoalsCount = 0;
  let uncategorizedEnergyPoints = 0;
  let uncategorizedEffectiveMinutes = 0;

  const allGoals: GoalAnalyticsEntry[] = goals.map((goal) => {
    const dim =
      goal.dimensionId && validDimMap.has(goal.dimensionId)
        ? validDimMap.get(goal.dimensionId)!
        : UNCATEGORIZED_DIMENSION;
    if (dim.id === UNCATEGORIZED_DIM_ID) uncategorizedGoalsCount += 1;

    const lifetimeStats = computeGoalEffortStats(
      goal,
      days,
      routines,
      focusSessions,
      todayKey,
      chelles,
      workouts
    );

    const acc = curScan.byGoal.get(goal.id) ?? createGoalWindowAcc();
    const plannedCount = acc.tasksTotal + acc.routinesScheduled;
    const weightedDone = acc.weightedTasksDone + acc.routinesDone;
    const hasScheduledWork = plannedCount > 0;
    const completionRate = hasScheduledWork ? safePercent(weightedDone, plannedCount) : 0;

    const actualMinutes = safeRound(acc.focusMinutes + acc.workoutMinutes);
    const scheduledMinutes = safeRound(acc.scheduledMinutes);
    const effectiveMinutes = safeRound(actualMinutes + acc.unfocusedScheduledMinutes);
    const energyPoints = safeRound(acc.energyPoints);
    const hasAnyActivityInWindow =
      energyPoints > 0 ||
      effectiveMinutes > 0 ||
      acc.tasksDone > 0 ||
      acc.routinesDone > 0 ||
      acc.chellesDone > 0 ||
      acc.workoutsDone > 0 ||
      acc.habitsPos > 0;

    if (dim.id === UNCATEGORIZED_DIM_ID) {
      uncategorizedEnergyPoints += energyPoints;
      uncategorizedEffectiveMinutes += effectiveMinutes;
    }

    const {score} = computePerformanceScore({
      completionRate,
      hasScheduledWork,
      activeDays: acc.activeDates.size,
      totalDays: window.totalDays,
      goalProgress: lifetimeStats.progressPercent,
      energyPoints,
      energyBaseline: maxGoalEnergy,
      habitsPos: acc.habitsPos,
      habitsNeg: acc.habitsNeg,
      hasAnyActivity: hasAnyActivityInWindow,
      isCompletedGoal: goal.status === 'completed',
    });

    // Previous period delta
    let delta: GoalPeriodDelta = {
      hasComparison: false,
      scoreDelta: null,
      energyDeltaPercent: null,
      timeDeltaPercent: null,
      completionDelta: null,
      prevEnergy: 0,
      prevMinutes: 0,
      prevScore: 0,
      prevCompletionRate: 0,
      isNewlyActive: false,
    };

    if (prevScan) {
      const pAcc = prevScan.byGoal.get(goal.id) ?? createGoalWindowAcc();
      const pPlanned = pAcc.tasksTotal + pAcc.routinesScheduled;
      const pWeighted = pAcc.weightedTasksDone + pAcc.routinesDone;
      const pHasScheduled = pPlanned > 0;
      const pCompletion = pHasScheduled ? safePercent(pWeighted, pPlanned) : 0;
      const pMinutes = safeRound(
        pAcc.focusMinutes + pAcc.workoutMinutes + pAcc.unfocusedScheduledMinutes
      );
      const pEnergy = safeRound(pAcc.energyPoints);
      const pHasAny =
        pEnergy > 0 ||
        pMinutes > 0 ||
        pAcc.tasksDone > 0 ||
        pAcc.routinesDone > 0 ||
        pAcc.chellesDone > 0 ||
        pAcc.workoutsDone > 0 ||
        pAcc.habitsPos > 0;

      const {score: pScore} = computePerformanceScore({
        completionRate: pCompletion,
        hasScheduledWork: pHasScheduled,
        activeDays: pAcc.activeDates.size,
        totalDays: prevTotalDays,
        goalProgress: lifetimeStats.progressPercent,
        energyPoints: pEnergy,
        energyBaseline: maxPrevGoalEnergy,
        habitsPos: pAcc.habitsPos,
        habitsNeg: pAcc.habitsNeg,
        hasAnyActivity: pHasAny,
        isCompletedGoal: goal.status === 'completed',
      });

      const hasEither = hasAnyActivityInWindow || pHasAny || hasScheduledWork || pHasScheduled;
      delta = {
        hasComparison: hasEither,
        scoreDelta: hasEither ? score - pScore : null,
        energyDeltaPercent: computeDeltaPercent(energyPoints, pEnergy),
        timeDeltaPercent: computeDeltaPercent(effectiveMinutes, pMinutes),
        completionDelta: hasScheduledWork && pHasScheduled ? completionRate - pCompletion : null,
        prevEnergy: pEnergy,
        prevMinutes: pMinutes,
        prevScore: pScore,
        prevCompletionRate: pCompletion,
        isNewlyActive: !pHasAny && hasAnyActivityInWindow,
      };
    }

    const missedReasons = mapMissedReasons(acc.missedReasonCounts);
    const stuckTaskExamples = [...acc.stuckExamples]
      .sort((a, b) => {
        if (b.postponeCount !== a.postponeCount) return b.postponeCount - a.postponeCount;
        if (b.missedReasons.length !== a.missedReasons.length) {
          return b.missedReasons.length - a.missedReasons.length;
        }
        return b.dateKey.localeCompare(a.dateKey);
      })
      .slice(0, 16);

    const pace = computeGoalPace(goal, lifetimeStats.progressPercent, todayKey, num);

    return {
      goal,
      dimensionId: dim.id,
      dimensionLabel: dim.label,
      dimensionColor: dim.color,
      progressPercent: lifetimeStats.progressPercent,
      progressLabel: lifetimeStats.progressLabel,
      milestonesDone: lifetimeStats.milestonesDone,
      milestonesTotal: lifetimeStats.milestonesTotal,
      ...pace,
      score,
      completionRate,
      hasScheduledWork,
      focusMinutes: safeRound(acc.focusMinutes),
      workoutMinutes: safeRound(acc.workoutMinutes),
      actualMinutes,
      scheduledMinutes,
      effectiveMinutes,
      energyPoints,
      xpEarned: safeRound(acc.xpEarned),
      activeDays: acc.activeDates.size,
      lastActivityDateKey: lifetimeStats.lastActivityDateKey,
      daysSinceLastActivity: lifetimeStats.daysSinceLastActivity,
      isStagnant: lifetimeStats.needsAttention,
      hasAnyActivityInWindow,
      activity: {
        tasksDone: acc.tasksDone,
        tasksTotal: acc.tasksTotal,
        subtasksDone: acc.subtasksDone,
        subtasksTotal: acc.subtasksTotal,
        routinesDone: acc.routinesDone,
        routinesScheduled: acc.routinesScheduled,
        focusSessions: acc.focusSessions,
        focusMinutes: safeRound(acc.focusMinutes),
        chellesDone: acc.chellesDone,
        workoutsDone: acc.workoutsDone,
        workoutMinutes: safeRound(acc.workoutMinutes),
        habitsPos: acc.habitsPos,
        habitsNeg: acc.habitsNeg,
      },
      missedTasksCount: acc.missedTasksCount,
      missedReasons,
      topMissedReason: missedReasons[0] ?? null,
      postponedTasksCount: acc.postponedTasksCount,
      totalPostponeCount: acc.totalPostponeCount,
      carriedOverCount: acc.carriedOverCount,
      highResistanceMissedCount: acc.highResistanceMissedCount,
      hardMissedCount: acc.hardMissedCount,
      stuckTaskExamples,
      trend: buildTrendBuckets(acc.dailyBuckets, window.startKey, window.endKey, window.totalDays, num),
      delta,
    };
  });

  // Resolve paired monthly Wheel of Life review
  const pairedReview = resolvePairedMonthlyReview(window, todayKey, monthlyReviews);
  const reviewScoreById = new Map<string, number>();
  const reviewScoreByLabel = new Map<string, number>();
  if (pairedReview) {
    for (const rd of pairedReview.review.dimensions) {
      reviewScoreById.set(rd.id, clamp(rd.score, 1, 10));
      reviewScoreByLabel.set(rd.label.trim().toLowerCase(), clamp(rd.score, 1, 10));
    }
  }

  // Group goals by dimension
  const goalsByDimId = new Map<string, GoalAnalyticsEntry[]>();
  for (const d of baseDimensions) goalsByDimId.set(d.id, []);
  if (uncategorizedGoalsCount > 0) goalsByDimId.set(UNCATEGORIZED_DIM_ID, []);
  for (const ge of allGoals) {
    const list = goalsByDimId.get(ge.dimensionId);
    if (list) list.push(ge);
    else goalsByDimId.set(ge.dimensionId, [ge]);
  }

  const orderedDimensions: WheelLifeDimension[] = [
    ...baseDimensions,
    ...(uncategorizedGoalsCount > 0 ? [UNCATEGORIZED_DIMENSION] : []),
  ];

  // Pre-sum total dimension energy & time for share percentages
  let totalDimensionEnergy = 0;
  let totalDimensionEffectiveMinutes = 0;
  let totalDimensionActualMinutes = 0;
  let totalDimensionScheduledMinutes = 0;

  const dimRawEnergyMap = new Map<string, number>();
  const dimPrevRawEnergyMap = new Map<string, number>();

  for (const dim of orderedDimensions) {
    const dGoals = goalsByDimId.get(dim.id) ?? [];
    let dEnergy = 0;
    let dPrevEnergy = 0;
    for (const ge of dGoals) {
      dEnergy += ge.energyPoints;
      dPrevEnergy += ge.delta.prevEnergy;
      totalDimensionEnergy += ge.energyPoints;
      totalDimensionEffectiveMinutes += ge.effectiveMinutes;
      totalDimensionActualMinutes += ge.actualMinutes;
      totalDimensionScheduledMinutes += ge.scheduledMinutes;
    }
    dimRawEnergyMap.set(dim.id, dEnergy);
    dimPrevRawEnergyMap.set(dim.id, dPrevEnergy);
  }

  const maxDimEnergy = Math.max(80, ...Array.from(dimRawEnergyMap.values()));
  const maxPrevDimEnergy = Math.max(80, ...Array.from(dimPrevRawEnergyMap.values()));

  const dimensions: DimensionAnalyticsEntry[] = orderedDimensions.map((dim) => {
    const isUncategorized = dim.id === UNCATEGORIZED_DIM_ID;
    const dGoals = goalsByDimId.get(dim.id) ?? [];

    const activeGoals = dGoals.filter((g) => g.goal.status === 'active').length;
    const completedGoals = dGoals.filter((g) => g.goal.status === 'completed').length;
    const archivedGoals = dGoals.filter((g) => g.goal.status === 'archived').length;
    const stagnantGoals = dGoals.filter((g) => g.isStagnant).length;

    const goalsWithProgress = dGoals.filter((g) => g.progressPercent !== null && g.goal.status !== 'archived');
    const avgGoalProgress =
      goalsWithProgress.length > 0
        ? safeRound(
            goalsWithProgress.reduce((s, g) => s + (g.progressPercent ?? 0), 0) /
              goalsWithProgress.length
          )
        : null;

    // Combine raw accumulators for accurate unique activeDays, reasons, and daily buckets
    const activeDates = new Set<string>();
    const reasonCounts = new Map<string, number>();
    const combinedDailyBuckets = new Map<string, BucketRaw>();
    const stuckExamples: StuckTaskExample[] = [];

    let tasksTotal = 0;
    let tasksDone = 0;
    let weightedTasksDone = 0;
    let subtasksTotal = 0;
    let subtasksDone = 0;
    let routinesDone = 0;
    let routinesScheduled = 0;
    let focusSessionsCount = 0;
    let focusMinutes = 0;
    let chellesDone = 0;
    let workoutsDone = 0;
    let workoutMinutes = 0;
    let scheduledMinutes = 0;
    let unfocusedScheduledMinutes = 0;
    let habitsPos = 0;
    let habitsNeg = 0;
    let energyPoints = 0;
    let xpEarned = 0;
    let missedTasksCount = 0;
    let postponedTasksCount = 0;
    let totalPostponeCount = 0;
    let carriedOverCount = 0;
    let highResistanceMissedCount = 0;
    let hardMissedCount = 0;

    // Previous period aggregation
    const prevActiveDates = new Set<string>();
    let pTasksTotal = 0;
    let pWeightedTasksDone = 0;
    let pRoutinesDone = 0;
    let pRoutinesScheduled = 0;
    let pMinutes = 0;
    let pEnergy = 0;
    let pHabitsPos = 0;
    let pHabitsNeg = 0;
    let pOtherDone = 0;

    for (const ge of dGoals) {
      const acc = curScan.byGoal.get(ge.goal.id);
      if (acc) {
        tasksTotal += acc.tasksTotal;
        tasksDone += acc.tasksDone;
        weightedTasksDone += acc.weightedTasksDone;
        subtasksTotal += acc.subtasksTotal;
        subtasksDone += acc.subtasksDone;
        routinesDone += acc.routinesDone;
        routinesScheduled += acc.routinesScheduled;
        focusSessionsCount += acc.focusSessions;
        focusMinutes += acc.focusMinutes;
        chellesDone += acc.chellesDone;
        workoutsDone += acc.workoutsDone;
        workoutMinutes += acc.workoutMinutes;
        scheduledMinutes += acc.scheduledMinutes;
        unfocusedScheduledMinutes += acc.unfocusedScheduledMinutes;
        habitsPos += acc.habitsPos;
        habitsNeg += acc.habitsNeg;
        energyPoints += acc.energyPoints;
        xpEarned += acc.xpEarned;
        missedTasksCount += acc.missedTasksCount;
        postponedTasksCount += acc.postponedTasksCount;
        totalPostponeCount += acc.totalPostponeCount;
        carriedOverCount += acc.carriedOverCount;
        highResistanceMissedCount += acc.highResistanceMissedCount;
        hardMissedCount += acc.hardMissedCount;

        for (const dk of acc.activeDates) activeDates.add(dk);
        for (const [r, c] of acc.missedReasonCounts.entries()) {
          reasonCounts.set(r, (reasonCounts.get(r) ?? 0) + c);
        }
        for (const [dk, b] of acc.dailyBuckets.entries()) {
          const dst = touchBucket(combinedDailyBuckets, dk);
          dst.energy += b.energy;
          dst.minutes += b.minutes;
          dst.completedCount += b.completedCount;
          dst.plannedCount += b.plannedCount;
        }
        for (const ex of acc.stuckExamples) stuckExamples.push(ex);
      }

      if (prevScan) {
        const pAcc = prevScan.byGoal.get(ge.goal.id);
        if (pAcc) {
          pTasksTotal += pAcc.tasksTotal;
          pWeightedTasksDone += pAcc.weightedTasksDone;
          pRoutinesDone += pAcc.routinesDone;
          pRoutinesScheduled += pAcc.routinesScheduled;
          pMinutes += pAcc.focusMinutes + pAcc.workoutMinutes + pAcc.unfocusedScheduledMinutes;
          pEnergy += pAcc.energyPoints;
          pHabitsPos += pAcc.habitsPos;
          pHabitsNeg += pAcc.habitsNeg;
          pOtherDone += pAcc.tasksDone + pAcc.routinesDone + pAcc.chellesDone + pAcc.workoutsDone + pAcc.habitsPos;
          for (const dk of pAcc.activeDates) prevActiveDates.add(dk);
        }
      }
    }

    const planned = tasksTotal + routinesScheduled;
    const hasScheduledWork = planned > 0;
    const completionRate = hasScheduledWork
      ? safePercent(weightedTasksDone + routinesDone, planned)
      : 0;
    const actualMinutes = safeRound(focusMinutes + workoutMinutes);
    const effectiveMinutes = safeRound(actualMinutes + unfocusedScheduledMinutes);
    const roundedEnergy = safeRound(energyPoints);
    const hasAnyActivityInWindow =
      roundedEnergy > 0 ||
      effectiveMinutes > 0 ||
      tasksDone > 0 ||
      routinesDone > 0 ||
      chellesDone > 0 ||
      workoutsDone > 0 ||
      habitsPos > 0;

    const {score, breakdown} = computePerformanceScore({
      completionRate,
      hasScheduledWork,
      activeDays: activeDates.size,
      totalDays: window.totalDays,
      goalProgress: avgGoalProgress,
      energyPoints: roundedEnergy,
      energyBaseline: maxDimEnergy,
      habitsPos,
      habitsNeg,
      hasAnyActivity: hasAnyActivityInWindow,
      isCompletedGoal: dGoals.length > 0 && activeGoals === 0 && completedGoals > 0,
    });

    // Previous period delta
    let delta: GoalPeriodDelta = {
      hasComparison: false,
      scoreDelta: null,
      energyDeltaPercent: null,
      timeDeltaPercent: null,
      completionDelta: null,
      prevEnergy: 0,
      prevMinutes: 0,
      prevScore: 0,
      prevCompletionRate: 0,
      isNewlyActive: false,
    };

    if (prevScan) {
      const pPlanned = pTasksTotal + pRoutinesScheduled;
      const pHasScheduled = pPlanned > 0;
      const pCompletion = pHasScheduled
        ? safePercent(pWeightedTasksDone + pRoutinesDone, pPlanned)
        : 0;
      const pRoundedEnergy = safeRound(pEnergy);
      const pRoundedMins = safeRound(pMinutes);
      const pHasAny = pRoundedEnergy > 0 || pRoundedMins > 0 || pOtherDone > 0;

      const {score: pScore} = computePerformanceScore({
        completionRate: pCompletion,
        hasScheduledWork: pHasScheduled,
        activeDays: prevActiveDates.size,
        totalDays: prevTotalDays,
        goalProgress: avgGoalProgress,
        energyPoints: pRoundedEnergy,
        energyBaseline: maxPrevDimEnergy,
        habitsPos: pHabitsPos,
        habitsNeg: pHabitsNeg,
        hasAnyActivity: pHasAny,
        isCompletedGoal: dGoals.length > 0 && activeGoals === 0 && completedGoals > 0,
      });

      const hasEither = hasAnyActivityInWindow || pHasAny || hasScheduledWork || pHasScheduled;
      delta = {
        hasComparison: hasEither,
        scoreDelta: hasEither ? score - pScore : null,
        energyDeltaPercent: computeDeltaPercent(roundedEnergy, pRoundedEnergy),
        timeDeltaPercent: computeDeltaPercent(effectiveMinutes, pRoundedMins),
        completionDelta: hasScheduledWork && pHasScheduled ? completionRate - pCompletion : null,
        prevEnergy: pRoundedEnergy,
        prevMinutes: pRoundedMins,
        prevScore: pScore,
        prevCompletionRate: pCompletion,
        isNewlyActive: !pHasAny && hasAnyActivityInWindow,
      };
    }

    const missedReasons = mapMissedReasons(reasonCounts);
    const sortedStuck = [...stuckExamples]
      .sort((a, b) => {
        if (b.postponeCount !== a.postponeCount) return b.postponeCount - a.postponeCount;
        if (b.missedReasons.length !== a.missedReasons.length) {
          return b.missedReasons.length - a.missedReasons.length;
        }
        return b.dateKey.localeCompare(a.dateKey);
      })
      .slice(0, 20);

    // Best / weakest / most stagnant goals inside dimension (prioritize non-archived)
    const relevantGoals = dGoals.filter((g) => g.goal.status !== 'archived');
    const sortedByScoreDesc = [...relevantGoals].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.energyPoints - a.energyPoints;
    });
    const bestGoal = sortedByScoreDesc.find((g) => g.hasAnyActivityInWindow || g.goal.status === 'completed') ?? null;

    const activeRelevant = relevantGoals.filter((g) => g.goal.status === 'active');
    const weakestGoal =
      activeRelevant.length > 1 || (activeRelevant.length === 1 && bestGoal?.goal.id !== activeRelevant[0].goal.id)
        ? [...activeRelevant].sort((a, b) => {
            if (a.score !== b.score) return a.score - b.score;
            return b.daysSinceLastActivity - a.daysSinceLastActivity;
          })[0] ?? null
        : null;

    const mostStagnantGoal =
      [...activeRelevant]
        .filter((g) => g.isStagnant)
        .sort((a, b) => b.daysSinceLastActivity - a.daysSinceLastActivity)[0] ?? null;

    // Subjective Wheel score match
    const subj = isUncategorized
      ? null
      : reviewScoreById.get(dim.id) ??
        reviewScoreByLabel.get(dim.label.trim().toLowerCase()) ??
        null;
    const subjectivePercent = subj !== null ? subj * 10 : null;
    const subjectiveGap = subjectivePercent !== null ? subjectivePercent - score : null;

    return {
      dimension: dim,
      isUncategorized,
      totalGoals: dGoals.length,
      activeGoals,
      completedGoals,
      archivedGoals,
      stagnantGoals,
      avgGoalProgress,
      score,
      scoreBreakdown: breakdown,
      completionRate,
      hasScheduledWork,
      focusMinutes: safeRound(focusMinutes),
      workoutMinutes: safeRound(workoutMinutes),
      actualMinutes,
      scheduledMinutes: safeRound(scheduledMinutes),
      effectiveMinutes,
      timeSharePercent: safePercent(effectiveMinutes, totalDimensionEffectiveMinutes),
      energyPoints: roundedEnergy,
      energySharePercent: safePercent(roundedEnergy, totalDimensionEnergy),
      xpEarned: safeRound(xpEarned),
      activeDays: activeDates.size,
      hasAnyActivityInWindow,
      activity: {
        tasksDone,
        tasksTotal,
        subtasksDone,
        subtasksTotal,
        routinesDone,
        routinesScheduled,
        focusSessions: focusSessionsCount,
        focusMinutes: safeRound(focusMinutes),
        chellesDone,
        workoutsDone,
        workoutMinutes: safeRound(workoutMinutes),
        habitsPos,
        habitsNeg,
      },
      subjectiveScore: subj,
      subjectivePercent,
      subjectiveGap,
      missedTasksCount,
      missedReasons,
      topMissedReason: missedReasons[0] ?? null,
      postponedTasksCount,
      totalPostponeCount,
      carriedOverCount,
      highResistanceMissedCount,
      hardMissedCount,
      stuckTaskExamples: sortedStuck,
      goals: [...dGoals].sort((a, b) => {
        if (a.goal.status === 'active' && b.goal.status !== 'active') return -1;
        if (a.goal.status !== 'active' && b.goal.status === 'active') return 1;
        return b.score - a.score;
      }),
      bestGoal,
      weakestGoal,
      mostStagnantGoal,
      trend: buildTrendBuckets(
        combinedDailyBuckets,
        window.startKey,
        window.endKey,
        window.totalDays,
        num
      ),
      delta,
    };
  });

  // Overall stats
  let totalPlanned = 0;
  let totalWeightedDone = 0;
  for (const ge of allGoals) {
    const acc = curScan.byGoal.get(ge.goal.id);
    if (!acc) continue;
    totalPlanned += acc.tasksTotal + acc.routinesScheduled;
    totalWeightedDone += acc.weightedTasksDone + acc.routinesDone;
  }
  const overallCompletionRate = totalPlanned > 0 ? safePercent(totalWeightedDone, totalPlanned) : 0;

  const realDimensions = dimensions.filter((d) => !d.isUncategorized);
  const scoredDims = dimensions.filter((d) => d.totalGoals > 0);
  const overallScore =
    scoredDims.length > 0
      ? safeRound(scoredDims.reduce((s, d) => s + d.score, 0) / scoredDims.length)
      : 0;

  // Highlights (prefer real life dimensions if they have goals, otherwise fall back to all)
  const candidateDims = realDimensions.some((d) => d.totalGoals > 0) ? realDimensions : dimensions;
  const activeDims = candidateDims.filter((d) => d.hasAnyActivityInWindow || d.completedGoals > 0);

  const strongestDim =
    activeDims.length > 0
      ? [...activeDims].sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          return b.energyPoints - a.energyPoints;
        })[0]
      : null;

  const dimsWithGoals = candidateDims.filter((d) => d.activeGoals > 0 || d.totalGoals > 0);
  const mostNeglectedPool = dimsWithGoals.length > 0 ? dimsWithGoals : candidateDims;
  const mostNeglectedDim =
    mostNeglectedPool.length > 0
      ? [...mostNeglectedPool]
          .filter((d) => !strongestDim || mostNeglectedPool.length === 1 || d.dimension.id !== strongestDim.dimension.id)
          .sort((a, b) => {
            // Prioritize active goals with lowest energy/score
            if (a.energyPoints !== b.energyPoints) return a.energyPoints - b.energyPoints;
            if (a.score !== b.score) return a.score - b.score;
            return b.activeGoals - a.activeGoals;
          })[0] ?? null
      : null;

  const improvedCandidates = candidateDims.filter(
    (d) => d.delta.scoreDelta !== null && d.delta.scoreDelta > 0
  );
  const mostImprovedDim =
    improvedCandidates.length > 0
      ? [...improvedCandidates].sort((a, b) => (b.delta.scoreDelta ?? 0) - (a.delta.scoreDelta ?? 0))[0]
      : null;

  const declinedCandidates = candidateDims.filter(
    (d) => d.delta.scoreDelta !== null && d.delta.scoreDelta < 0
  );
  const mostDeclinedDim =
    declinedCandidates.length > 0
      ? [...declinedCandidates].sort((a, b) => (a.delta.scoreDelta ?? 0) - (b.delta.scoreDelta ?? 0))[0]
      : null;

  // Unlinked activities transparency
  const u = curScan.unlinked;
  const uEffective = safeRound(u.focusMinutes + u.workoutMinutes + u.unfocusedScheduledMinutes);
  const uEnergy = safeRound(u.energyPoints);
  const grandTotalTime = totalDimensionEffectiveMinutes + uEffective;
  const grandTotalEnergy = totalDimensionEnergy + uEnergy;

  const unlinked: UnlinkedActivityStats = {
    tasksTotal: u.tasksTotal,
    tasksCompleted: u.tasksDone,
    routinesDone: u.routinesDone,
    chellesDone: u.chellesDone,
    workoutsDone: u.workoutsDone,
    habitsPos: u.habitsPos,
    habitsNeg: u.habitsNeg,
    focusSessions: u.focusSessions,
    focusMinutes: safeRound(u.focusMinutes),
    workoutMinutes: safeRound(u.workoutMinutes),
    scheduledMinutes: safeRound(u.scheduledMinutes),
    effectiveMinutes: uEffective,
    energyPoints: uEnergy,
    timeShareOfTotalPercent: safePercent(uEffective, grandTotalTime),
    energyShareOfTotalPercent: safePercent(uEnergy, grandTotalEnergy),
    uncategorizedGoalsCount,
    uncategorizedEnergyPoints,
    uncategorizedEffectiveMinutes,
  };

  const pairedReviewLabel = pairedReview
    ? formatJalaliMonthTitle(pairedReview.monthKey, num)
    : null;
  const hasSubjectiveComparison =
    Boolean(pairedReview) && realDimensions.some((d) => d.subjectiveScore !== null);

  const insights = buildOfflineInsights({
    realDimensions: candidateDims,
    unlinked,
    totalDimensionEnergy,
    strongestDim,
    mostNeglectedDim,
    mostDeclinedDim,
    mostImprovedDim,
    window,
    pairedReviewLabel,
    num,
  });

  return {
    window,
    dimensions,
    allGoals,
    totalGoalsCount: goals.length,
    uncategorizedGoalsCount,
    totalDimensionEnergy,
    totalDimensionEffectiveMinutes,
    totalDimensionActualMinutes,
    totalDimensionScheduledMinutes,
    overallCompletionRate,
    overallScore,
    strongestDim,
    mostNeglectedDim,
    mostImprovedDim,
    mostDeclinedDim,
    pairedReviewMonthKey: pairedReview?.monthKey ?? null,
    pairedReviewLabel,
    hasSubjectiveComparison,
    unlinked,
    insights,
  };
}
