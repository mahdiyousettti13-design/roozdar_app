import {
  ChelleItem,
  DayRecord,
  InstantHabit,
  RoutineItem,
  TaskDifficulty,
  WorkoutPlanItem,
  normalizeReflection,
} from '../types';
import {getPersianWeekdayIndex} from './jalali';
import {getActiveChellesForDate, isChelleCompletedOnDate} from './chelle';
import {getActiveWorkoutsForDate} from './workouts';

export function getActiveRoutinesForDate(dateKey: string, routines: RoutineItem[]): RoutineItem[] {
  const weekday = getPersianWeekdayIndex(dateKey);
  return routines
    .filter((r) => r.active && (r.frequency === 'daily' || r.daysOfWeek.includes(weekday)))
    .sort((a, b) => a.order - b.order);
}

export interface DayProgress {
  completed: number;
  completedWeight: number;
  total: number;
  percent: number;
}

export function computeDayProgress(
  record: DayRecord | undefined,
  routines: RoutineItem[],
  includeRoutines: boolean,
  dateKey: string,
  chelles: ChelleItem[] = [],
  workouts: WorkoutPlanItem[] = []
): DayProgress {
  const tasks = record?.tasks ?? [];
  let completed = 0;
  let completedWeight = 0;
  let total = tasks.length;

  for (const t of tasks) {
    if (t.completed) {
      completed += 1;
      completedWeight += 1;
    } else if (t.subtasks && t.subtasks.length > 0) {
      const doneSubs = t.subtasks.filter((s) => s.completed).length;
      if (doneSubs > 0) {
        completedWeight += doneSubs / t.subtasks.length;
      }
    }
  }

  if (includeRoutines) {
    const activeRoutines = getActiveRoutinesForDate(dateKey, routines);
    const comps = record?.routineCompletions ?? {};
    total += activeRoutines.length;
    const doneRoutines = activeRoutines.filter((r) => Boolean(comps[r.id])).length;
    completed += doneRoutines;
    completedWeight += doneRoutines;
  }

  if (chelles.length > 0) {
    const activeChelles = getActiveChellesForDate(dateKey, chelles);
    total += activeChelles.length;
    const doneChelles = activeChelles.filter(
      (c) => Boolean(record?.chelleCompletions?.[c.id]) || isChelleCompletedOnDate(c, dateKey)
    ).length;
    completed += doneChelles;
    completedWeight += doneChelles;
  }

  if (workouts.length > 0) {
    const activeWorkouts = getActiveWorkoutsForDate(dateKey, workouts);
    if (activeWorkouts.length > 0) {
      const wComps = record?.workoutCompletions ?? {};
      total += activeWorkouts.length;
      const doneWorkouts = activeWorkouts.filter((w) => Boolean(wComps[w.id])).length;
      completed += doneWorkouts;
      completedWeight += doneWorkouts;
    }
  }

  let percent = total === 0 ? 0 : Math.round((completedWeight / total) * 100);
  // Ensure 100% only triggers when every full task/routine/chelle is genuinely checked off
  if (total > 0 && completed < total && percent >= 100) {
    percent = 99;
  }
  return {completed, completedWeight, total, percent};
}

export function hasReflectionContent(record: DayRecord | undefined): boolean {
  if (!record?.reflection) return false;
  const r = record.reflection;
  return Boolean(
    r.mood !== null ||
      r.lesson.trim() ||
      r.strengths.trim() ||
      r.weaknesses.trim() ||
      r.notes.trim() ||
      r.voiceNoteId ||
      (r.voiceNotes && r.voiceNotes.length > 0) ||
      (r.positiveItems && r.positiveItems.length > 0) ||
      (r.negativeItems && r.negativeItems.length > 0) ||
      (r.lessonItems && r.lessonItems.length > 0) ||
      (r.gratitudeItems && r.gratitudeItems.length > 0)
  );
}

export function isRecordArchivable(record: DayRecord): boolean {
  const hasTasks = record.tasks.length > 0;
  const hasCompletedRoutine = Object.values(record.routineCompletions ?? {}).some(Boolean);
  const hasCompletedChelle = Object.values(record.chelleCompletions ?? {}).some(Boolean);
  const hasCompletedWorkout = Object.values(record.workoutCompletions ?? {}).some(Boolean);
  return (
    hasTasks ||
    hasCompletedRoutine ||
    hasCompletedChelle ||
    hasCompletedWorkout ||
    hasReflectionContent(record)
  );
}

export type DailyScoreBand = 'optimal' | 'good' | 'medium' | 'poor' | 'critical' | 'empty';

export interface ScoreThermalMeta {
  band: DailyScoreBand;
  label: string;
  color: string;
  cellBg: string;
  cellBorder: string;
  badgeBg: string;
  badgeBorder: string;
}

export function getScoreThermalMeta(score: number | null): ScoreThermalMeta {
  if (score === null) {
    return {
      band: 'empty',
      label: 'ثبت‌نشده',
      color: 'var(--text-muted)',
      cellBg: 'var(--glass-inset-bg, rgba(148, 163, 184, 0.08))',
      cellBorder: 'var(--border-subtle)',
      badgeBg: 'rgba(148, 163, 184, 0.1)',
      badgeBorder: 'rgba(148, 163, 184, 0.25)',
    };
  }
  if (score >= 80) {
    return {
      band: 'optimal',
      label: 'عالی و مطلوب',
      color: '#10b981',
      cellBg: 'rgba(16, 185, 129, 0.34)',
      cellBorder: 'rgba(16, 185, 129, 0.62)',
      badgeBg: 'rgba(16, 185, 129, 0.15)',
      badgeBorder: 'rgba(16, 185, 129, 0.42)',
    };
  }
  if (score >= 65) {
    return {
      band: 'good',
      label: 'مطلوب',
      color: '#22c55e',
      cellBg: 'rgba(34, 197, 94, 0.22)',
      cellBorder: 'rgba(34, 197, 94, 0.46)',
      badgeBg: 'rgba(34, 197, 94, 0.14)',
      badgeBorder: 'rgba(34, 197, 94, 0.36)',
    };
  }
  if (score >= 50) {
    return {
      band: 'medium',
      label: 'متوسط',
      color: '#f59e0b',
      cellBg: 'rgba(245, 158, 11, 0.24)',
      cellBorder: 'rgba(245, 158, 11, 0.48)',
      badgeBg: 'rgba(245, 158, 11, 0.14)',
      badgeBorder: 'rgba(245, 158, 11, 0.36)',
    };
  }
  if (score >= 35) {
    return {
      band: 'poor',
      label: 'نسبتاً ضعیف',
      color: '#f97316',
      cellBg: 'rgba(249, 115, 22, 0.28)',
      cellBorder: 'rgba(249, 115, 22, 0.54)',
      badgeBg: 'rgba(249, 115, 22, 0.16)',
      badgeBorder: 'rgba(249, 115, 22, 0.42)',
    };
  }
  return {
    band: 'critical',
    label: 'پایین',
    color: '#ef4444',
    cellBg: 'rgba(239, 68, 68, 0.34)',
    cellBorder: 'rgba(239, 68, 68, 0.62)',
    badgeBg: 'rgba(239, 68, 68, 0.18)',
    badgeBorder: 'rgba(239, 68, 68, 0.48)',
  };
}

export interface DailyScoreBreakdown {
  score: number | null;
  meta: ScoreThermalMeta;
  taskCompleted: number;
  taskTotal: number;
  routineCompleted: number;
  routineTotal: number;
  focusMinutes: number;
  hasReflection: boolean;
  reflectionItemsCount: number;
  habitPos: number;
  habitNeg: number;
  isLowScore: boolean;
}

const DIFFICULTY_SCORE_WEIGHT: Record<TaskDifficulty, number> = {
  easy: 0.85,
  medium: 1.0,
  hard: 1.35,
};

export function computeDayScore(
  record: DayRecord | undefined,
  routines: RoutineItem[],
  includeRoutines: boolean,
  dateKey: string,
  _habits: InstantHabit[] = []
): DailyScoreBreakdown {
  if (!record) {
    return {
      score: null,
      meta: getScoreThermalMeta(null),
      taskCompleted: 0,
      taskTotal: 0,
      routineCompleted: 0,
      routineTotal: 0,
      focusMinutes: 0,
      hasReflection: false,
      reflectionItemsCount: 0,
      habitPos: 0,
      habitNeg: 0,
      isLowScore: false,
    };
  }

  const tasks = record.tasks ?? [];
  const taskTotal = tasks.length;
  let taskCompleted = 0;
  let taskWeightedTotal = 0;
  let taskWeightedDone = 0;

  for (const t of tasks) {
    const w = DIFFICULTY_SCORE_WEIGHT[t.difficulty ?? 'medium'] ?? 1;
    taskWeightedTotal += w;
    if (t.completed) {
      taskCompleted += 1;
      taskWeightedDone += w;
    } else if (t.subtasks && t.subtasks.length > 0) {
      const doneSubs = t.subtasks.filter((s) => s.completed).length;
      if (doneSubs > 0) {
        taskWeightedDone += w * (doneSubs / t.subtasks.length);
      }
    }
  }

  const activeRoutines = getActiveRoutinesForDate(dateKey, routines);
  const routineComps = record.routineCompletions ?? {};
  const completedRoutineIds = Object.keys(routineComps).filter((id) => routineComps[id]);
  const relevantRoutineIds = new Set<string>([
    ...activeRoutines.map((r) => r.id),
    ...completedRoutineIds,
  ]);
  const routineTotal = relevantRoutineIds.size;
  let routineCompleted = 0;
  for (const rId of relevantRoutineIds) {
    if (routineComps[rId]) routineCompleted += 1;
  }

  const hasRef = hasReflectionContent(record);
  const normRef = normalizeReflection(record.reflection);
  const refStructuredCount =
    (normRef.positiveItems?.length ?? 0) +
    (normRef.negativeItems?.length ?? 0) +
    (normRef.lessonItems?.length ?? 0) +
    (normRef.gratitudeItems?.length ?? 0);
  const refTextFieldsCount = [
    normRef.lesson,
    normRef.strengths,
    normRef.weaknesses,
    normRef.notes,
  ].filter((v) => v.trim().length > 0).length;
  const reflectionItemsCount = Math.max(refStructuredCount, refTextFieldsCount);

  const focusMinutes = Math.max(0, Math.round(record.focusMinutes ?? 0));

  let habitPos = 0;
  let habitNeg = 0;
  for (const counts of Object.values(record.habitCounts ?? {})) {
    habitPos += Math.max(0, counts.pos ?? 0);
    habitNeg += Math.max(0, counts.neg ?? 0);
  }

  const hasAnySignal =
    taskTotal > 0 ||
    routineCompleted > 0 ||
    hasRef ||
    focusMinutes > 0 ||
    habitPos > 0 ||
    habitNeg > 0;

  if (!hasAnySignal) {
    const persisted =
      typeof record.dailyScore === 'number' && Number.isFinite(record.dailyScore)
        ? Math.max(0, Math.min(100, Math.round(record.dailyScore)))
        : null;
    return {
      score: persisted,
      meta: getScoreThermalMeta(persisted),
      taskCompleted: 0,
      taskTotal: 0,
      routineCompleted: 0,
      routineTotal: 0,
      focusMinutes: 0,
      hasReflection: false,
      reflectionItemsCount: 0,
      habitPos: 0,
      habitNeg: 0,
      isLowScore: persisted !== null && persisted < 55,
    };
  }

  const taskRatio = taskWeightedTotal > 0 ? Math.min(1, taskWeightedDone / taskWeightedTotal) : 0;
  const effectiveRoutineTotal = includeRoutines
    ? routineTotal
    : Math.max(routineTotal, routineCompleted);
  const routineRatio =
    effectiveRoutineTotal > 0 ? Math.min(1, routineCompleted / effectiveRoutineTotal) : 0;

  // 1. Execution points (Tasks + Routines = up to 65 pts)
  let executionScore = 0;
  if (taskTotal > 0 && effectiveRoutineTotal > 0) {
    const taskMax = includeRoutines ? 48 : 53;
    const routineMax = 65 - taskMax;
    executionScore = taskRatio * taskMax + routineRatio * routineMax;
  } else if (taskTotal > 0) {
    executionScore = taskRatio * 65;
  } else if (effectiveRoutineTotal > 0) {
    executionScore = routineRatio * 65;
  }

  // 2. Night Reflection & Mood points (up to 22 pts)
  let reflectionScore = 0;
  if (hasRef) {
    reflectionScore += 7;
    reflectionScore += Math.min(9, reflectionItemsCount * 2.25);
    if (normRef.mood !== null) {
      const moodPoints: Record<number, number> = {
        5: 6,
        4: 5,
        3: 3.5,
        2: 2,
        1: 1,
      };
      reflectionScore += moodPoints[normRef.mood] ?? 0;
    }
  }

  // 3. Focus Minutes points (up to 10 pts, saturated at 45m)
  const focusScore = Math.min(10, (focusMinutes / 45) * 10);

  // 4. Instant Habits Net Impact (+5 max bonus, -14 max penalty)
  const habitDelta = Math.min(5, habitPos * 2) - Math.min(14, habitNeg * 4);

  // If no tasks and no routines existed that day (e.g., reflection/focus/habits only day),
  // normalize active engagement so reflection+focus+habits still spans a fair 0..85 scale.
  let rawScore: number;
  if (taskTotal === 0 && routineCompleted === 0 && (hasRef || focusMinutes > 0 || habitPos > 0 || habitNeg > 0)) {
    const activeBase = reflectionScore * 2.1 + focusScore * 2.2 + 12 + habitDelta;
    rawScore = Math.min(88, activeBase);
  } else {
    rawScore = executionScore + reflectionScore + focusScore + habitDelta;
    // All planned tasks & routines finished -> slight mastery boost (+3)
    if (
      taskTotal > 0 &&
      taskCompleted === taskTotal &&
      (effectiveRoutineTotal === 0 || routineCompleted === effectiveRoutineTotal)
    ) {
      rawScore += 3;
    }
  }

  const finalScore = Math.max(0, Math.min(100, Math.round(rawScore)));
  const meta = getScoreThermalMeta(finalScore);

  return {
    score: finalScore,
    meta,
    taskCompleted,
    taskTotal,
    routineCompleted,
    routineTotal: effectiveRoutineTotal,
    focusMinutes,
    hasReflection: hasRef,
    reflectionItemsCount,
    habitPos,
    habitNeg,
    isLowScore: finalScore < 55,
  };
}
