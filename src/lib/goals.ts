import {
  ChelleItem,
  DayRecord,
  FocusSession,
  GoalItem,
  RoutineItem,
  WorkoutPlanItem,
} from '../types';
import {
  dateToDateKey,
  diffDateKeysInDays,
  getTodayDateKey,
} from './jalali';

export interface GoalEffortStats {
  totalLinkedTasks: number;
  completedLinkedTasks: number;
  completedLinkedRoutines: number;
  completedLinkedChelles: number;
  completedLinkedWorkouts: number;
  taskCompletionPercent: number;
  focusMinutes: number;
  activeDaysCount: number;
  lastActivityDateKey: string | null;
  daysSinceLastActivity: number;
  needsAttention: boolean;
  progressPercent: number | null; // null in 'open' mode if no fixed target
  progressLabel: string;
  milestonesDone: number;
  milestonesTotal: number;
  linkedTaskHistory: Array<{
    dateKey: string;
    taskId: string;
    title: string;
    completed: boolean;
  }>;
}

export function computeGoalEffortStats(
  goal: GoalItem,
  days: Record<string, DayRecord>,
  routines: RoutineItem[],
  focusSessions: FocusSession[],
  todayKey = getTodayDateKey(),
  chelles: ChelleItem[] = [],
  workouts: WorkoutPlanItem[] = []
): GoalEffortStats {
  const linkedRoutineIds = new Set(
    routines.filter((r) => r.goalId === goal.id).map((r) => r.id)
  );
  const linkedChelles = chelles.filter((c) => c.goalId === goal.id);
  const linkedChelleDateSets = new Map<string, Set<string>>();
  for (const ch of linkedChelles) {
    const set = new Set<string>(ch.completedDates ?? []);
    linkedChelleDateSets.set(ch.id, set);
  }
  const linkedWorkoutIds = new Set(
    workouts.filter((w) => w.goalId === goal.id).map((w) => w.id)
  );
  const linkedTaskIds = new Set<string>();
  const activeDates = new Set<string>();

  let totalLinkedTasks = 0;
  let completedLinkedTasks = 0;
  let weightedLinkedTasks = 0;
  let completedLinkedRoutines = 0;
  let completedLinkedWorkouts = 0;
  const linkedTaskHistory: GoalEffortStats['linkedTaskHistory'] = [];

  for (const rec of Object.values(days)) {
    for (const t of rec.tasks) {
      if (t.goalId === goal.id) {
        linkedTaskIds.add(t.id);
        totalLinkedTasks += 1;
        if (t.completed) {
          completedLinkedTasks += 1;
          weightedLinkedTasks += 1;
          activeDates.add(rec.dateKey);
        } else if (t.subtasks && t.subtasks.length > 0) {
          const doneSubs = t.subtasks.filter((s) => s.completed).length;
          if (doneSubs > 0) {
            weightedLinkedTasks += doneSubs / t.subtasks.length;
            activeDates.add(rec.dateKey);
          }
        }
        linkedTaskHistory.push({
          dateKey: rec.dateKey,
          taskId: t.id,
          title: t.title,
          completed: t.completed,
        });
      }
    }

    if (linkedRoutineIds.size > 0 && rec.routineCompletions) {
      for (const rId of linkedRoutineIds) {
        if (rec.routineCompletions[rId]) {
          completedLinkedRoutines += 1;
          activeDates.add(rec.dateKey);
        }
      }
    }

    if (linkedChelleDateSets.size > 0 && rec.chelleCompletions) {
      for (const [chId, dateSet] of linkedChelleDateSets.entries()) {
        if (rec.chelleCompletions[chId]) {
          dateSet.add(rec.dateKey);
        }
      }
    }

    if (linkedWorkoutIds.size > 0 && rec.workoutCompletions) {
      for (const wId of linkedWorkoutIds) {
        if (rec.workoutCompletions[wId]) {
          completedLinkedWorkouts += 1;
          activeDates.add(rec.dateKey);
        }
      }
    }
  }

  let completedLinkedChelles = 0;
  for (const dateSet of linkedChelleDateSets.values()) {
    completedLinkedChelles += dateSet.size;
    for (const dk of dateSet) {
      activeDates.add(dk);
    }
  }

  let focusMinutes = 0;
  for (const s of focusSessions) {
    if (s.goalId === goal.id || (s.taskId && linkedTaskIds.has(s.taskId))) {
      focusMinutes += s.durationMinutes || 0;
      if (s.durationMinutes > 0 && s.dateKey) {
        activeDates.add(s.dateKey);
      }
    }
  }

  linkedTaskHistory.sort((a, b) => b.dateKey.localeCompare(a.dateKey));

  const sortedActiveDates = Array.from(activeDates).sort();
  const lastActivityDateKey =
    sortedActiveDates.length > 0 ? sortedActiveDates[sortedActiveDates.length - 1] : null;

  const referenceDateKey =
    lastActivityDateKey ?? dateToDateKey(new Date(goal.createdAt || Date.now()));
  const daysSinceLastActivity = Math.max(0, diffDateKeysInDays(referenceDateKey, todayKey));
  const needsAttention = goal.status === 'active' && daysSinceLastActivity >= 7;

  let taskCompletionPercent =
    totalLinkedTasks > 0 ? Math.round((weightedLinkedTasks / totalLinkedTasks) * 100) : 0;
  if (totalLinkedTasks > 0 && completedLinkedTasks < totalLinkedTasks && taskCompletionPercent >= 100) {
    taskCompletionPercent = 99;
  }

  const milestonesTotal = goal.milestones.length;
  const milestonesDone = goal.milestones.filter((m) => m.completed).length;

  let progressPercent: number | null = null;
  let progressLabel = 'حالت آزاد · آمار تلاش واقعی';

  if (goal.trackingMode === 'milestones') {
    progressPercent =
      milestonesTotal > 0 ? Math.round((milestonesDone / milestonesTotal) * 100) : 0;
    progressLabel = `${milestonesDone} از ${milestonesTotal} مرحله کلیدی`;
  } else if (goal.trackingMode === 'numeric') {
    const target = Math.max(1, goal.numericTarget || 1);
    const current =
      goal.numericUnit === 'focus_minutes'
        ? focusMinutes
        : completedLinkedTasks +
          completedLinkedRoutines +
          completedLinkedChelles +
          completedLinkedWorkouts;
    progressPercent = Math.min(100, Math.round((current / target) * 100));
    progressLabel =
      goal.numericUnit === 'focus_minutes'
        ? `${current} از ${target} دقیقه تمرکز`
        : `${current} از ${target} کار انجام‌شده`;
  } else {
    progressPercent = totalLinkedTasks > 0 ? taskCompletionPercent : null;
    progressLabel =
      totalLinkedTasks > 0
        ? `${completedLinkedTasks} از ${totalLinkedTasks} کار متصل انجام‌شده`
        : 'بدون سقف ثابت (پیگیری تلاش واقعی)';
  }

  return {
    totalLinkedTasks,
    completedLinkedTasks,
    completedLinkedRoutines,
    completedLinkedChelles,
    completedLinkedWorkouts,
    taskCompletionPercent,
    focusMinutes,
    activeDaysCount: activeDates.size,
    lastActivityDateKey,
    daysSinceLastActivity,
    needsAttention,
    progressPercent,
    progressLabel,
    milestonesDone,
    milestonesTotal,
    linkedTaskHistory,
  };
}
