import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeftRight,
  Calendar,
  CalendarPlus,
  Check,
  Clock,
  Coins,
  LayoutGrid,
  List,
  Lock,
  PencilLine,
  ShieldCheck,
  Sparkles,
  Timer,
  Trophy,
  X,
} from 'lucide-react';
import {
  AppSettings,
  CharacterClassId,
  ChelleItem,
  CountdownItem,
  DayRecord,
  FutureDayPlan,
  GoalItem,
  InstantHabit,
  NightReflection,
  RoutineItem,
  SkillItem,
  TodayViewMode,
  VoiceNoteAttachment,
  WorkoutPlanItem,
  createDefaultSchedule,
} from '../types';
import {
  formatDigits,
  formatFullPersianDate,
  shiftDateKey,
  timeToMinutes,
} from '../lib/jalali';
import {computeDayProgress, computeDayScore, getActiveRoutinesForDate} from '../lib/stats';
import {getActiveWorkoutsForDate} from '../lib/workouts';
import {
  computeChelleStatus,
  getActiveChellesForDate,
  getMinutesUntilLogicalDayEnd,
} from '../lib/chelle';
import {
  calculateRoutineRewardWithDecay,
  computeRoutineStreak,
  getOverallLevelInfo,
  isChelleCompletedLocked,
  isRoutineCompletedLocked,
  isSubtaskCompletedLocked,
  isTaskCompletedLocked,
  isWorkoutCompletedLocked,
} from '../lib/gamification';
import {NightReflectionCard} from './NightReflectionCard';
import {FocusTarget} from './FocusTimerModal';
import {InstantHabitsTodayCard} from './InstantHabitsCard';
import {
  ScheduledTodayItem,
  TimelineComputedData,
  TodayChelleRow,
  TodayMatrixView,
  TodayProgressHeroCard,
  TodayRoutineRow,
  TodayTaskRow,
  TodayTimelineView,
  TodayWorkoutRow,
  UnifiedTodayItem,
} from './TodaySubComponents';
import {VirtualWindowList} from './VirtualList';

interface TodayPageProps {
  isActive?: boolean;
  todayKey: string;
  record: DayRecord;
  days: Record<string, DayRecord>;
  routines: RoutineItem[];
  chelles?: ChelleItem[];
  workouts?: WorkoutPlanItem[];
  futureDayPlans?: Record<string, FutureDayPlan>;
  habits: InstantHabit[];
  settings: AppSettings;
  skills: SkillItem[];
  goals: GoalItem[];
  customMissedReasons: string[];
  countdowns: CountdownItem[];
  totalXp: number;
  coins: number;
  pendingCoins?: number;
  todayPendingCoins?: number;
  equippedEffect?: string;
  characterClass: CharacterClassId;
  perfectDayBuffActive: boolean;
  dayProtection: {isProtected: boolean; reason: 'off_day' | 'freeze' | null};
  freezeDates: string[];
  onEditPlan: () => void;
  onOpenGrowth: () => void;
  onOpenCoinsHistory?: () => void;
  onStartFocus: (target: FocusTarget) => void;
  onToggleTask: (taskId: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onToggleRoutine: (routineId: string) => void;
  onToggleChelle?: (chelleId: string) => void;
  onToggleWorkout?: (workoutId: string) => void;
  onToggleWorkoutExercise?: (workoutId: string, exerciseId: string) => void;
  onAcceptFuturePlanTasks?: (dateKey: string, taskIds: string[]) => void;
  onDismissFuturePlanDay?: (dateKey: string) => void;
  onTriggerHabit: (habitId: string, direction: 'pos' | 'neg') => void;
  onUndoHabit: (habitId: string, direction?: 'pos' | 'neg') => void;
  onSaveReflection: (reflection: NightReflection) => void;
  onUpdateVoiceNotes?: (voiceNotes: VoiceNoteAttachment[]) => void;
  onUpdateTaskReasons: (taskId: string, reasons: string[]) => void;
  onAddCustomMissedReason: (reason: string) => void;
  onCarryTaskToTomorrow: (taskId: string) => void;
  onCelebrateComplete: () => void;
  yesterdayIncompleteCount?: number;
  onMoveYesterdayTasksToToday?: () => void;
}

const VIEW_TABS: Array<{
  id: TodayViewMode;
  label: string;
  icon: React.FC<{className?: string}>;
}> = [
  {id: 'list', label: 'نمای لیست', icon: List},
  {id: 'timeline', label: 'خط زمان', icon: Clock},
  {id: 'matrix', label: 'ماتریس اولویت', icon: LayoutGrid},
];

export const TodayPage: React.FC<TodayPageProps> = React.memo(
  ({
    isActive: _isActive = true,
    todayKey,
    record,
    days,
    routines,
    chelles = [],
    workouts = [],
    futureDayPlans = {},
    habits,
    settings,
    skills,
    goals,
    customMissedReasons,
    countdowns,
    totalXp,
    coins,
    pendingCoins = 0,
    todayPendingCoins = 0,
    equippedEffect,
    characterClass,
    perfectDayBuffActive,
    dayProtection,
    freezeDates,
    onEditPlan,
    onOpenGrowth,
    onOpenCoinsHistory,
    onStartFocus,
    onToggleTask,
    onToggleSubtask,
    onToggleRoutine,
    onToggleChelle,
    onToggleWorkout,
    onToggleWorkoutExercise,
    onAcceptFuturePlanTasks,
    onDismissFuturePlanDay,
    onTriggerHabit,
    onUndoHabit,
    onSaveReflection,
    onUpdateVoiceNotes,
    onUpdateTaskReasons,
    onAddCustomMissedReason,
    onCarryTaskToTomorrow,
    onCelebrateComplete,
    yesterdayIncompleteCount = 0,
    onMoveYesterdayTasksToToday,
  }) => {
    const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>({});
    const [expandedWorkouts, setExpandedWorkouts] = useState<Record<string, boolean>>({});
    const [showCelebration, setShowCelebration] = useState(false);
    const [viewMode, setViewMode] = useState<TodayViewMode>('list');
    const [selectedFutureTaskIds, setSelectedFutureTaskIds] = useState<Record<string, boolean>>({});
    const [futureNoteDismissedKey, setFutureNoteDismissedKey] = useState<string | null>(() => {
      try {
        return localStorage.getItem('roozdar_future_plan_dismissed');
      } catch {
        return null;
      }
    });
    const [carryDismissedDateKey, setCarryDismissedDateKey] = useState<string | null>(() => {
      try {
        return localStorage.getItem('roozdar_yesterday_carry_dismissed');
      } catch {
        return null;
      }
    });

    const num = settings.numeralSystem;
    const tomorrowKey = useMemo(() => shiftDateKey(todayKey, 1), [todayKey]);

    const activeRoutines = useMemo(
      () => getActiveRoutinesForDate(todayKey, routines),
      [todayKey, routines]
    );

    const activeChelles = useMemo(
      () => getActiveChellesForDate(todayKey, chelles),
      [todayKey, chelles]
    );

    const activeWorkouts = useMemo(
      () => getActiveWorkoutsForDate(todayKey, workouts),
      [todayKey, workouts]
    );

    const todayFuturePlan = futureDayPlans[todayKey];
    const pendingFutureTasks = useMemo(
      () => (todayFuturePlan?.suggestedTasks ?? []).filter((t) => !t.accepted),
      [todayFuturePlan]
    );

    useEffect(() => {
      if (pendingFutureTasks.length === 0) return;
      setSelectedFutureTaskIds((prev) => {
        const next = {...prev};
        for (const t of pendingFutureTasks) {
          if (next[t.id] === undefined) next[t.id] = true;
        }
        return next;
      });
    }, [pendingFutureTasks]);

    const chelleStatusMap = useMemo(() => {
      const map = new Map<string, ReturnType<typeof computeChelleStatus>>();
      for (const ch of activeChelles) {
        map.set(ch.id, computeChelleStatus(ch, todayKey));
      }
      return map;
    }, [activeChelles, todayKey]);

    const hoursLeftToday = Math.floor(getMinutesUntilLogicalDayEnd(settings.dayStartHour) / 60);

    const progress = useMemo(
      () =>
        computeDayProgress(
          record,
          routines,
          settings.includeRoutinesInProgress,
          todayKey,
          chelles,
          workouts
        ),
      [record, routines, chelles, workouts, settings.includeRoutinesInProgress, todayKey]
    );

    const liveScore = useMemo(
      () =>
        computeDayScore(
          record,
          routines,
          settings.includeRoutinesInProgress,
          todayKey,
          habits
        ),
      [record, routines, settings.includeRoutinesInProgress, todayKey, habits]
    );

    const levelInfo = useMemo(() => getOverallLevelInfo(totalXp), [totalXp]);
    const skillMap = useMemo(() => new Map(skills.map((s) => [s.id, s])), [skills]);
    const goalMap = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals]);
    const fullDate = useMemo(() => formatFullPersianDate(todayKey, num), [todayKey, num]);
    const incompleteTasks = useMemo(
      () => record.tasks.filter((t) => !t.completed),
      [record.tasks]
    );

    const routineDecayMap = useMemo(() => {
      const map = new Map<string, ReturnType<typeof calculateRoutineRewardWithDecay>>();
      for (const r of activeRoutines) {
        const streak = computeRoutineStreak(
          r,
          days,
          todayKey,
          settings.weeklyOffDays,
          freezeDates
        );
        map.set(
          r.id,
          calculateRoutineRewardWithDecay(r, streak, {
            characterClass,
            isPerfectDayBuff: perfectDayBuffActive,
          })
        );
      }
      return map;
    }, [
      activeRoutines,
      days,
      todayKey,
      settings.weeklyOffDays,
      freezeDates,
      characterClass,
      perfectDayBuffActive,
    ]);

    const unifiedItems: UnifiedTodayItem[] = useMemo(() => {
      const taskItems: UnifiedTodayItem[] = record.tasks.map((t, idx) => ({
        kind: 'task',
        id: t.id,
        title: t.title,
        completed: t.completed,
        locked: t.completed && isTaskCompletedLocked(record, t.id),
        priority: t.priority ?? 'normal',
        skillId: t.skillId,
        goalId: t.goalId,
        schedule: t.schedule,
        resistance: t.resistance,
        rowNumber: idx + 1,
      }));
      const routineItems: UnifiedTodayItem[] = activeRoutines.map((r, rIdx) => {
        const completed = Boolean(record.routineCompletions?.[r.id]);
        return {
          kind: 'routine',
          id: r.id,
          title: r.title,
          completed,
          locked: completed && isRoutineCompletedLocked(record, r.id),
          priority: r.priority ?? 'normal',
          skillId: r.skillId,
          goalId: r.goalId,
          schedule: r.schedule,
          resistance: r.resistance,
          rowNumber: record.tasks.length + rIdx + 1,
        };
      });
      const chelleItems: UnifiedTodayItem[] = activeChelles.map((ch, cIdx) => {
        const st = chelleStatusMap.get(ch.id) ?? computeChelleStatus(ch, todayKey);
        const target = ch.targetDays || 40;
        return {
          kind: 'chelle',
          id: ch.id,
          title: ch.title,
          completed: st.doneToday,
          locked: st.doneToday && isChelleCompletedLocked(record, ch.id),
          priority: 'important',
          skillId: ch.skillId,
          goalId: ch.goalId,
          schedule: ch.schedule ?? createDefaultSchedule(),
          rowNumber: record.tasks.length + activeRoutines.length + cIdx + 1,
          chelleColor: ch.color,
          chelleDayLabel: formatDigits(
            `${st.doneToday ? st.cycleProgressDays : st.activeDayNumber}/${target}`,
            num
          ),
        };
      });
      const workoutItems: UnifiedTodayItem[] = activeWorkouts.map((w, wIdx) => {
        const completed = Boolean(record.workoutCompletions?.[w.id]);
        return {
          kind: 'workout',
          id: w.id,
          title: w.title,
          completed,
          locked: completed && isWorkoutCompletedLocked(record, w.id),
          priority: w.priority ?? 'normal',
          skillId: w.skillId,
          goalId: w.goalId,
          schedule: w.schedule,
          rowNumber:
            activeChelles.length + record.tasks.length + activeRoutines.length + wIdx + 1,
          workoutColor: w.color,
          workoutExercises: w.exercises,
        };
      });
      return [...chelleItems, ...taskItems, ...routineItems, ...workoutItems];
    }, [
      record,
      activeRoutines,
      activeChelles,
      activeWorkouts,
      chelleStatusMap,
      todayKey,
      num,
    ]);

    // Timeline / Agenda computation — only recalculated when unifiedItems or dayStartHour change
    const timelineData: TimelineComputedData = useMemo(() => {
      const dayStartHour = Math.max(
        0,
        Math.min(6, Math.floor(Number(settings.dayStartHour) || 0))
      );
      const cutoffMin = dayStartHour * 60;
      const unscheduled: UnifiedTodayItem[] = [];
      const scheduled: ScheduledTodayItem[] = [];

      for (const item of unifiedItems) {
        if (item.schedule.mode === 'none') {
          unscheduled.push(item);
          continue;
        }
        const rawStartMin = timeToMinutes(item.schedule.startTime);
        if (rawStartMin === null) {
          unscheduled.push(item);
          continue;
        }
        const startMin =
          cutoffMin > 0 && rawStartMin < cutoffMin ? rawStartMin + 1440 : rawStartMin;
        const parsedEnd =
          item.schedule.mode === 'range' ? timeToMinutes(item.schedule.endTime) : null;
        let endMin: number;
        if (parsedEnd !== null) {
          let candidateEnd =
            cutoffMin > 0 && parsedEnd < cutoffMin ? parsedEnd + 1440 : parsedEnd;
          if (candidateEnd <= startMin && parsedEnd + 1440 > startMin) {
            candidateEnd = parsedEnd + 1440;
          }
          endMin =
            candidateEnd > startMin
              ? candidateEnd
              : Math.min(1440 + cutoffMin, startMin + 45);
        } else {
          endMin = Math.min(1440 + cutoffMin, startMin + 45);
        }

        scheduled.push({...item, startMin, endMin, hasConflict: false});
      }

      scheduled.sort((a, b) => a.startMin - b.startMin);

      for (let i = 0; i < scheduled.length; i++) {
        for (let j = i + 1; j < scheduled.length; j++) {
          if (scheduled[j].startMin < scheduled[i].endMin) {
            scheduled[i].hasConflict = true;
            scheduled[j].hasConflict = true;
          }
        }
      }

      const defaultMinHour = Math.max(dayStartHour, 7);
      const minHour =
        scheduled.length > 0
          ? Math.min(defaultMinHour, Math.floor(scheduled[0].startMin / 60))
          : defaultMinHour;
      const maxScheduledEndHour =
        scheduled.length > 0
          ? Math.floor((Math.max(...scheduled.map((s) => s.endMin)) - 1) / 60)
          : 22;
      const defaultMaxHour = dayStartHour > 0 ? 23 + dayStartHour : 22;
      const maxHour = Math.max(defaultMaxHour, Math.min(29, maxScheduledEndHour));

      const hours: number[] = [];
      for (let h = minHour; h <= maxHour; h++) hours.push(h);

      return {unscheduled, scheduled, hours};
    }, [unifiedItems, settings.dayStartHour]);

    const prevPercentRef = useRef<number>(progress.percent);

    useEffect(() => {
      if (progress.total === 0 || progress.percent < 100) {
        setShowCelebration(false);
        prevPercentRef.current = progress.percent;
        return;
      }
      if (progress.percent === 100 && prevPercentRef.current < 100) {
        setShowCelebration(true);
        onCelebrateComplete();
        const timer = setTimeout(() => setShowCelebration(false), 4200);
        prevPercentRef.current = progress.percent;
        return () => clearTimeout(timer);
      }
      prevPercentRef.current = progress.percent;
    }, [progress.percent, progress.total, onCelebrateComplete]);

    const toggleExpand = useCallback((taskId: string) => {
      setExpandedTasks((prev) => ({...prev, [taskId]: !prev[taskId]}));
    }, []);

    const toggleWorkoutExpand = useCallback((workoutId: string) => {
      setExpandedWorkouts((prev) => ({...prev, [workoutId]: !prev[workoutId]}));
    }, []);

    const handleToggleItem = useCallback(
      (item: UnifiedTodayItem) => {
        if (item.kind === 'task') onToggleTask(item.id);
        else if (item.kind === 'chelle') onToggleChelle?.(item.id);
        else if (item.kind === 'workout') onToggleWorkout?.(item.id);
        else onToggleRoutine(item.id);
      },
      [onToggleTask, onToggleRoutine, onToggleChelle, onToggleWorkout]
    );

    const handleToggleChelleRow = useCallback(
      (id: string) => {
        onToggleChelle?.(id);
      },
      [onToggleChelle]
    );

    const handleToggleWorkoutRow = useCallback(
      (id: string) => {
        onToggleWorkout?.(id);
      },
      [onToggleWorkout]
    );

    const handleToggleWorkoutExRow = useCallback(
      (workoutId: string, exerciseId: string) => {
        onToggleWorkoutExercise?.(workoutId, exerciseId);
      },
      [onToggleWorkoutExercise]
    );

    const getTaskKey = useCallback((task: DayRecord['tasks'][number]) => task.id, []);

    const renderTaskRow = useCallback(
      (task: DayRecord['tasks'][number], idx: number) => {
        const hasSubtasks = task.subtasks.length > 0;
        const isExpanded = expandedTasks[task.id] ?? hasSubtasks;
        const skill = task.skillId ? skillMap.get(task.skillId) : undefined;
        const goal = task.goalId ? goalMap.get(task.goalId) : undefined;
        return (
          <TodayTaskRow
            task={task}
            todayKey={todayKey}
            index={activeChelles.length + idx}
            isExpanded={isExpanded}
            skill={skill}
            goal={goal}
            gamificationEnabled={settings.gamificationEnabled}
            equippedEffect={equippedEffect}
            num={num}
            onToggleTask={onToggleTask}
            onToggleSubtask={onToggleSubtask}
            onToggleExpand={toggleExpand}
            onStartFocus={onStartFocus}
            locked={isTaskCompletedLocked(record, task.id)}
            lockedSubtaskIds={task.subtasks
              .filter((s) => isSubtaskCompletedLocked(record, task.id, s.id))
              .map((s) => s.id)}
          />
        );
      },
      [
        expandedTasks,
        skillMap,
        goalMap,
        todayKey,
        activeChelles.length,
        settings.gamificationEnabled,
        equippedEffect,
        num,
        onToggleTask,
        onToggleSubtask,
        toggleExpand,
        onStartFocus,
        record,
      ]
    );

    const hasAnyItems =
      record.tasks.length > 0 ||
      activeRoutines.length > 0 ||
      activeChelles.length > 0 ||
      activeWorkouts.length > 0;

    return (
      <div className="space-y-3.5 pb-28">
        {/* Compact Horizontal Mobile Header + Level & Coins (when Gamification is ON) */}
        <header className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h1
              data-tour="today-header-date"
              className="text-lg sm:text-xl font-black text-[var(--text-primary)] tracking-tight truncate"
            >
              {fullDate}
            </h1>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-tour="today-focus-btn"
                onClick={() =>
                  onStartFocus({
                    title: 'جلسه تمرکز عمیق',
                  })
                }
                className="h-9 px-2.5 app-control font-bold text-xs flex items-center gap-1 whitespace-nowrap cursor-pointer text-white bg-slate-800 hover:bg-slate-700 dark:bg-slate-700/90 dark:hover:bg-slate-600 border border-slate-700/60 shadow-sm transition-transform active:scale-95"
              >
                <Timer className="h-3.5 w-3.5 text-white shrink-0" />
                <span className="text-white">تمرکز</span>
              </button>

              <button
                type="button"
                data-tour="today-edit-btn"
                onClick={onEditPlan}
                className="h-9 px-3 app-control btn-accent-grad font-bold text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer !text-white"
              >
                <PencilLine className="h-3.5 w-3.5 text-white shrink-0" />
                <span className="text-white">ویرایش</span>
              </button>
            </div>
          </div>

          {settings.gamificationEnabled && (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                data-tour="today-gamification-bar"
                onClick={onOpenGrowth}
                className="flex-1 app-card px-3 py-2 flex items-center justify-between gap-2 cursor-pointer hover:border-[var(--accent)] transition-colors"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <Trophy className="h-4 w-4 text-[var(--accent)] shrink-0" />
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--text-primary)] whitespace-nowrap min-w-0">
                    <span className="tabular-nums">
                      {formatDigits(`سطح ${levelInfo.level}`, num)}
                    </span>
                    <span className="text-[var(--text-muted)] font-semibold">·</span>
                    <span className="text-[11px] font-black text-[var(--accent)] truncate">
                      {levelInfo.title}
                    </span>
                  </div>
                </div>
                <div className="w-16 h-1.5 rounded-full bg-[var(--border-subtle)] overflow-hidden shrink-0">
                  <div
                    className="h-full rounded-full"
                    style={{width: `${levelInfo.percent}%`, background: 'var(--accent-grad)'}}
                  />
                </div>
              </button>

              <button
                type="button"
                data-tour="today-coins-badge"
                onClick={onOpenCoinsHistory ?? onOpenGrowth}
                title={
                  pendingCoins > 0
                    ? formatDigits(
                        `${coins} سکه قابل خرج · ${pendingCoins} سکه بلوکه‌شده تا ثبت گزارش شبانه`,
                        num
                      )
                    : 'مشاهده تاریخچه سکه‌ها'
                }
                className="app-card px-3 py-2 flex items-center gap-1.5 shrink-0 cursor-pointer hover:border-amber-500/50 transition-colors"
              >
                <Coins className="h-4 w-4 text-amber-500 shrink-0" />
                <span className="text-xs font-black tabular-nums text-[var(--text-primary)]">
                  {formatDigits(coins, num)}
                </span>
                <span className="text-[10.5px] font-bold text-[var(--text-muted)]">سکه</span>
                {pendingCoins > 0 && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-[10px] font-black text-amber-600 dark:text-amber-300 tabular-nums">
                    <Lock className="h-2.5 w-2.5 shrink-0" />
                    {formatDigits(pendingCoins, num)}
                  </span>
                )}
              </button>
            </div>
          )}
          {/* Active Status Badges: Perfect Day Buff & Rest Mode / Weekly Off-Day */}
          {(perfectDayBuffActive || dayProtection.isProtected) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {settings.gamificationEnabled && perfectDayBuffActive && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-500/35 text-[11px] font-extrabold text-amber-600 dark:text-amber-300">
                  <Sparkles className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                  <span>باف روز بی‌نقص فعال ({formatDigits('+۲۰٪', num)} XP و سکه)</span>
                </div>
              )}
              {dayProtection.isProtected && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-sky-500/15 border border-sky-500/35 text-[11px] font-extrabold text-sky-600 dark:text-sky-300">
                  <ShieldCheck className="h-3.5 w-3.5 text-sky-500 shrink-0" />
                  <span>
                    {dayProtection.reason === 'off_day'
                      ? 'روز تعطیل هفتگی · استریک و سپر باس محافظت‌شده'
                      : 'حالت استراحت (فریز) فعال · استریک و سپر باس امن است'}
                  </span>
                </div>
              )}
            </div>
          )}
        </header>

        {/* Gentle Yesterday Incomplete Tasks Carry-Over Prompt */}
        {yesterdayIncompleteCount > 0 &&
          carryDismissedDateKey !== todayKey &&
          onMoveYesterdayTasksToToday && (
            <div className="app-card px-3.5 py-2.5 border border-[var(--accent)]/35 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <ArrowLeftRight className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                <p className="text-xs font-bold text-[var(--text-primary)] leading-snug">
                  {formatDigits(
                    `${yesterdayIncompleteCount} کار ناتمام از دیروز داری؛ به امروز منتقل شوند؟`,
                    num
                  )}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onMoveYesterdayTasksToToday();
                    setCarryDismissedDateKey(todayKey);
                    try {
                      localStorage.setItem('roozdar_yesterday_carry_dismissed', todayKey);
                    } catch {
                      // ignore storage quota errors
                    }
                  }}
                  className="min-h-[32px] px-2.5 app-control btn-accent-grad text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
                >
                  انتقال به امروز
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCarryDismissedDateKey(todayKey);
                    try {
                      localStorage.setItem('roozdar_yesterday_carry_dismissed', todayKey);
                    } catch {
                      // ignore storage quota errors
                    }
                  }}
                  aria-label="بستن پیشنهاد"
                  className="h-8 w-8 rounded-lg glass-inset flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

        {/* Today's Monthly Note & Suggested Plan Confirmation Prompt */}
        {todayFuturePlan &&
          (todayFuturePlan.note.trim() || pendingFutureTasks.length > 0) &&
          futureNoteDismissedKey !== todayKey && (
            <div className="app-card p-3.5 border border-sky-500/40 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Calendar className="h-4 w-4 text-sky-500 shrink-0" />
                  <h3 className="text-xs sm:text-sm font-black text-[var(--text-primary)] truncate">
                    یادداشت و برنامه پیشنهادی از قبل ثبت‌شده برای امروز
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onDismissFuturePlanDay?.(todayKey);
                    setFutureNoteDismissedKey(todayKey);
                    try {
                      localStorage.setItem('roozdar_future_plan_dismissed', todayKey);
                    } catch {
                      // ignore
                    }
                  }}
                  aria-label="بستن اعلان برنامه پیشنهادی"
                  className="h-7 w-7 rounded-lg glass-inset flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {todayFuturePlan.note.trim() && (
                <div className="p-2.5 rounded-xl glass-inset text-xs text-[var(--text-secondary)] leading-relaxed whitespace-pre-wrap">
                  {todayFuturePlan.note}
                </div>
              )}

              {pendingFutureTasks.length > 0 && onAcceptFuturePlanTasks && (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-[var(--text-muted)]">
                    کارهای پیشنهادی را انتخاب و تایید کن تا به لیست امروز اضافه شوند:
                  </div>
                  <div className="space-y-1">
                    {pendingFutureTasks.map((st) => {
                      const checked = selectedFutureTaskIds[st.id] ?? true;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() =>
                            setSelectedFutureTaskIds((prev) => ({
                              ...prev,
                              [st.id]: !checked,
                            }))
                          }
                          className="w-full min-h-[38px] px-2.5 py-1.5 app-control glass-inset flex items-center gap-2.5 text-right cursor-pointer"
                        >
                          <span
                            className={`h-4.5 w-4.5 rounded-md border flex items-center justify-center shrink-0 ${
                              checked
                                ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                                : 'border-[var(--border-strong)]'
                            }`}
                          >
                            {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                          </span>
                          <span className="text-xs font-bold text-[var(--text-primary)] flex-1 truncate">
                            {st.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const chosen = pendingFutureTasks
                          .filter((t) => selectedFutureTaskIds[t.id] ?? true)
                          .map((t) => t.id);
                        if (chosen.length > 0) {
                          onAcceptFuturePlanTasks(todayKey, chosen);
                        }
                      }}
                      className="min-h-[38px] px-4 app-control btn-accent-grad !text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5 text-white" />
                      <span>تایید و افزودن به برنامه امروز</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

        {/* Memoized Progress Ring Hero Card */}
        <TodayProgressHeroCard
          completed={progress.completed}
          total={progress.total}
          percent={progress.percent}
          focusMinutes={record.focusMinutes ?? 0}
          showCelebration={showCelebration}
          equippedEffect={equippedEffect}
          num={num}
          liveScore={liveScore}
          performanceMode={settings.performanceMode}
        />

        {/* Compact Collapsible Instant Bipolar Habits Card (+/-) */}
        <InstantHabitsTodayCard
          habits={habits}
          habitCounts={record.habitCounts}
          lockedHabitPosCounts={record.lockedHabitPosCounts}
          skills={skills}
          goals={goals}
          gamificationEnabled={settings.gamificationEnabled}
          num={num}
          onTriggerHabit={onTriggerHabit}
          onUndoHabit={onUndoHabit}
        />

        {/* 3-Mode View Switcher (List / Timeline / Eisenhower Matrix) */}
        {hasAnyItems && (
          <div data-tour="today-view-switcher" className="app-card p-1 grid grid-cols-3 gap-1">
            {VIEW_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewMode(tab.id)}
                  className={`min-h-[38px] px-2 app-control text-xs font-bold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                    active
                      ? 'btn-accent-grad'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Today's Tasks & Routines Area */}
        <section
          data-tour="today-tasks-list"
          aria-label="لیست کارها و روتین‌های امروز"
          className="space-y-2.5"
        >
          {!hasAnyItems ? (
            <div className="app-card p-7 text-center space-y-3.5">
              <CalendarPlus className="mx-auto h-9 w-9 text-[var(--accent)]" />
              <div className="space-y-1">
                <h2 className="text-base font-extrabold text-[var(--text-primary)]">
                  لیست امروز هنوز خالی است
                </h2>
                <p className="text-xs text-[var(--text-muted)] max-w-xs mx-auto leading-relaxed">
                  روزت را با نوشتن مهم‌ترین کارها شروع کن یا کارهای تکراری را در بخش روتین‌ها تعریف کن.
                </p>
              </div>
              <button
                type="button"
                onClick={onEditPlan}
                className="min-h-[44px] px-5 app-control btn-accent-grad font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <CalendarPlus className="h-4 w-4" />
                <span>افزودن اولین کار امروز</span>
              </button>
            </div>
          ) : viewMode === 'list' ? (
              <div className="grid grid-cols-1 gap-2">
              {activeChelles.map((chelle, cIdx) => {
                const status = chelleStatusMap.get(chelle.id) ?? computeChelleStatus(chelle, todayKey);
                const rowNumber = cIdx + 1;
                const skill = chelle.skillId ? skillMap.get(chelle.skillId) : undefined;
                const goal = chelle.goalId ? goalMap.get(chelle.goalId) : undefined;
                return (
                  <TodayChelleRow
                    key={chelle.id}
                    chelle={chelle}
                    status={status}
                    rowNumber={rowNumber}
                    hoursLeftToday={hoursLeftToday}
                    skill={skill}
                    goal={goal}
                    gamificationEnabled={settings.gamificationEnabled}
                    equippedEffect={equippedEffect}
                    num={num}
                    onToggleChelle={handleToggleChelleRow}
                    onStartFocus={onStartFocus}
                    locked={isChelleCompletedLocked(record, chelle.id)}
                  />
                );
              })}

              <VirtualWindowList
                items={record.tasks}
                itemKey={getTaskKey}
                renderItem={renderTaskRow}
                estimateSize={104}
                gap={8}
                virtualizeThreshold={14}
              />

              {activeRoutines.map((routine, rIdx) => {
                const completed = Boolean(record.routineCompletions?.[routine.id]);
                const rowNumber = activeChelles.length + record.tasks.length + rIdx + 1;
                const skill = routine.skillId ? skillMap.get(routine.skillId) : undefined;
                const goal = routine.goalId ? goalMap.get(routine.goalId) : undefined;
                const decayInfo = routineDecayMap.get(routine.id);
                return (
                  <TodayRoutineRow
                    key={routine.id}
                    routine={routine}
                    rowNumber={rowNumber}
                    completed={completed}
                    skill={skill}
                    goal={goal}
                    decayInfo={decayInfo}
                    gamificationEnabled={settings.gamificationEnabled}
                    equippedEffect={equippedEffect}
                    num={num}
                    onToggleRoutine={onToggleRoutine}
                    onStartFocus={onStartFocus}
                    locked={isRoutineCompletedLocked(record, routine.id)}
                  />
                );
              })}

              {activeWorkouts.map((workout, wIdx) => {
                const completed = Boolean(record.workoutCompletions?.[workout.id]);
                const completedExerciseIds = record.workoutExerciseCompletions?.[workout.id] ?? [];
                const rowNumber =
                  activeChelles.length + record.tasks.length + activeRoutines.length + wIdx + 1;
                const skill = workout.skillId ? skillMap.get(workout.skillId) : undefined;
                const goal = workout.goalId ? goalMap.get(workout.goalId) : undefined;
                const isExpanded =
                  expandedWorkouts[workout.id] ?? workout.exercises.length > 0;
                return (
                  <TodayWorkoutRow
                    key={workout.id}
                    workout={workout}
                    rowNumber={rowNumber}
                    completed={completed}
                    completedExerciseIds={completedExerciseIds}
                    isExpanded={isExpanded}
                    skill={skill}
                    goal={goal}
                    gamificationEnabled={settings.gamificationEnabled}
                    equippedEffect={equippedEffect}
                    num={num}
                    onToggleWorkout={handleToggleWorkoutRow}
                    onToggleExercise={handleToggleWorkoutExRow}
                    onToggleExpand={toggleWorkoutExpand}
                    onStartFocus={onStartFocus}
                    locked={isWorkoutCompletedLocked(record, workout.id)}
                  />
                );
              })}
            </div>
          ) : viewMode === 'timeline' ? (
            <TodayTimelineView
              timelineData={timelineData}
              skillMap={skillMap}
              goalMap={goalMap}
              gamificationEnabled={settings.gamificationEnabled}
              equippedEffect={equippedEffect}
              num={num}
              onToggleItem={handleToggleItem}
              onStartFocus={onStartFocus}
            />
          ) : (
            <TodayMatrixView
              unifiedItems={unifiedItems}
              skillMap={skillMap}
              goalMap={goalMap}
              gamificationEnabled={settings.gamificationEnabled}
              equippedEffect={equippedEffect}
              num={num}
              onToggleItem={handleToggleItem}
              onStartFocus={onStartFocus}
            />
          )}
        </section>

        {/* Dedicated Night Reflection Card */}
        <NightReflectionCard
          dataTour="today-night-reflection"
          reflection={record.reflection}
          dateKey={todayKey}
          numeralSystem={num}
          onSave={onSaveReflection}
          onUpdateVoiceNotes={onUpdateVoiceNotes}
          incompleteTasks={incompleteTasks}
          customMissedReasons={customMissedReasons}
          onUpdateTaskReasons={onUpdateTaskReasons}
          onAddCustomMissedReason={onAddCustomMissedReason}
          onCarryTaskToTomorrow={onCarryTaskToTomorrow}
          tomorrowFuturePlan={futureDayPlans[tomorrowKey]}
          tomorrowDateKey={tomorrowKey}
          todayPendingCoins={todayPendingCoins}
          gamificationEnabled={settings.gamificationEnabled}
          performanceMode={settings.performanceMode}
        />
      </div>
    );
  }
);

TodayPage.displayName = 'TodayPage';
