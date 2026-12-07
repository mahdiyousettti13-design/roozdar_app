import React, {useEffect, useMemo, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  AlertTriangle,
  Archive,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Coins,
  Compass,
  Flame,
  FolderKanban,
  LayoutList,
  ListChecks,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
  Timer,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  AppIconName,
  AppSettings,
  ChelleItem,
  DayRecord,
  FocusSession,
  GOAL_HORIZON_META,
  GoalHorizon,
  GoalItem,
  GoalMilestone,
  GoalNumericUnit,
  GoalStatus,
  GoalTrackingMode,
  RoutineItem,
  WheelLifeDimension,
  WorkoutPlanItem,
  getDimensionIcon,
  resolveLifeDimensions,
} from '../types';
import {
  PERSIAN_MONTHS,
  dateKeyToJalali,
  dateKeyToJalaliKey,
  diffDateKeysInDays,
  formatDigits,
  formatShortPersianDate,
  getJalaliMonthLength,
  jalaliToDateKey,
  shiftDateKey,
} from '../lib/jalali';
import {APP_ICON_LIST, AppIcon, COLOR_SWATCHES} from '../lib/icons';
import {computeGoalEffortStats} from '../lib/goals';
import {UNCATEGORIZED_DIMENSION, UNCATEGORIZED_DIM_ID} from '../lib/dimensionsAnalytics';
import {registerBackHandler} from '../lib/native';
import {RewardInline} from './RewardBadge';
import {
  DimensionReassignment,
  LifeDimensionsManagerModal,
} from './LifeDimensionsManagerModal';

interface GoalsSectionProps {
  todayKey: string;
  goals: GoalItem[];
  lifeDimensions?: WheelLifeDimension[];
  days: Record<string, DayRecord>;
  routines: RoutineItem[];
  chelles?: ChelleItem[];
  workouts?: WorkoutPlanItem[];
  focusSessions: FocusSession[];
  settings: AppSettings;
  onSaveGoal: (goal: GoalItem) => void;
  onDeleteGoal: (goalId: string) => void;
  onCompleteGoal: (goalId: string) => void;
  onUpdateGoalStatus: (goalId: string, status: GoalStatus) => void;
  onToggleGoalMilestone: (goalId: string, milestoneId: string) => void;
  onUpdateLifeDimensions?: (
    nextDimensions: WheelLifeDimension[],
    reassignment?: DimensionReassignment
  ) => void;
  onOpenDimensionsAnalytics?: () => void;
  onNotifyToast?: (
    title: string,
    message?: string,
    type?: 'success' | 'info' | 'warning' | 'error'
  ) => void;
}

const HORIZON_ORDER: GoalHorizon[] = ['week', 'month', 'year', 'long_term', 'custom'];

function getSuggestedTargetDate(horizon: GoalHorizon, todayKey: string): string | undefined {
  if (horizon === 'week') return shiftDateKey(todayKey, 7);
  if (horizon === 'month') return shiftDateKey(todayKey, 30);
  if (horizon === 'year') return shiftDateKey(todayKey, 365);
  return undefined;
}

export const GoalsSection: React.FC<GoalsSectionProps> = ({
  todayKey,
  goals,
  lifeDimensions: rawLifeDimensions,
  days,
  routines,
  chelles = [],
  workouts = [],
  focusSessions,
  settings,
  onSaveGoal,
  onDeleteGoal,
  onCompleteGoal,
  onUpdateGoalStatus,
  onToggleGoalMilestone,
  onUpdateLifeDimensions,
  onOpenDimensionsAnalytics,
  onNotifyToast,
}) => {
  const num = settings.numeralSystem;
  const [statusFilter, setStatusFilter] = useState<'active' | 'completed' | 'archived' | 'all'>('active');
  const [dimensionFilter, setDimensionFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'list' | 'grouped'>('list');
  const [dimManagerOpen, setDimManagerOpen] = useState(false);
  const [quickAssignOpen, setQuickAssignOpen] = useState(false);
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);

  const dimensions = useMemo(
    () => resolveLifeDimensions(rawLifeDimensions),
    [rawLifeDimensions]
  );

  const dimensionById = useMemo(() => {
    const map = new Map<string, WheelLifeDimension>();
    for (const d of dimensions) map.set(d.id, d);
    return map;
  }, [dimensions]);

  // Create / Edit Modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dimensionId, setDimensionId] = useState<string>('');
  const [dimensionError, setDimensionError] = useState(false);
  const [horizon, setHorizon] = useState<GoalHorizon>('month');
  const [hasDueDate, setHasDueDate] = useState(false);
  const [dueYear, setDueYear] = useState(1405);
  const [dueMonth, setDueMonth] = useState(1);
  const [dueDay, setDueDay] = useState(1);
  const [trackingMode, setTrackingMode] = useState<GoalTrackingMode>('milestones');
  const [milestones, setMilestones] = useState<GoalMilestone[]>([]);
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [numericTarget, setNumericTarget] = useState('20');
  const [numericUnit, setNumericUnit] = useState<GoalNumericUnit>('tasks');
  const [icon, setIcon] = useState<AppIconName>('target');
  const [color, setColor] = useState(COLOR_SWATCHES[0]);
  const [status, setStatus] = useState<GoalStatus>('active');

  const todayJalali = useMemo(() => dateKeyToJalali(todayKey), [todayKey]);

  // Register Android back button for modals
  useEffect(() => {
    if (!editorOpen) return;
    return registerBackHandler(() => setEditorOpen(false));
  }, [editorOpen]);

  useEffect(() => {
    if (!selectedGoalId) return;
    return registerBackHandler(() => setSelectedGoalId(null));
  }, [selectedGoalId]);

  // Compute effort stats once per goal
  const statsByGoalId = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeGoalEffortStats>>();
    for (const g of goals) {
      map.set(
        g.id,
        computeGoalEffortStats(g, days, routines, focusSessions, todayKey, chelles, workouts)
      );
    }
    return map;
  }, [goals, days, routines, chelles, workouts, focusSessions, todayKey]);

  const counts = useMemo(
    () => ({
      active: goals.filter((g) => g.status === 'active').length,
      completed: goals.filter((g) => g.status === 'completed').length,
      archived: goals.filter((g) => g.status === 'archived').length,
      all: goals.length,
    }),
    [goals]
  );

  const resolveGoalDim = (goal: GoalItem): WheelLifeDimension | null => {
    if (goal.dimensionId && dimensionById.has(goal.dimensionId)) {
      return dimensionById.get(goal.dimensionId)!;
    }
    return null;
  };

  const uncategorizedGoals = useMemo(
    () => goals.filter((g) => !g.dimensionId || !dimensionById.has(g.dimensionId)),
    [goals, dimensionById]
  );

  const statusScopedGoals = useMemo(
    () =>
      goals
        .filter((g) => (statusFilter === 'all' ? true : g.status === statusFilter))
        .sort((a, b) => b.createdAt - a.createdAt),
    [goals, statusFilter]
  );

  const filteredGoals = useMemo(() => {
    if (dimensionFilter === 'all') return statusScopedGoals;
    if (dimensionFilter === UNCATEGORIZED_DIM_ID) {
      return statusScopedGoals.filter((g) => !g.dimensionId || !dimensionById.has(g.dimensionId));
    }
    return statusScopedGoals.filter((g) => g.dimensionId === dimensionFilter);
  }, [statusScopedGoals, dimensionFilter, dimensionById]);

  const dimCountsInStatus = useMemo(() => {
    const map = new Map<string, number>();
    let uncat = 0;
    for (const g of statusScopedGoals) {
      if (g.dimensionId && dimensionById.has(g.dimensionId)) {
        map.set(g.dimensionId, (map.get(g.dimensionId) ?? 0) + 1);
      } else {
        uncat += 1;
      }
    }
    map.set(UNCATEGORIZED_DIM_ID, uncat);
    return map;
  }, [statusScopedGoals, dimensionById]);

  const groupedByDimension = useMemo(() => {
    const groups: Array<{
      dim: WheelLifeDimension;
      isUncategorized: boolean;
      items: GoalItem[];
      activeCount: number;
      completedCount: number;
      avgProgress: number | null;
    }> = [];

    const pushGroup = (dim: WheelLifeDimension, isUncategorized: boolean, items: GoalItem[]) => {
      const activeCount = items.filter((g) => g.status === 'active').length;
      const completedCount = items.filter((g) => g.status === 'completed').length;
      const withProg = items
        .map((g) => statsByGoalId.get(g.id)?.progressPercent)
        .filter((p): p is number => typeof p === 'number' && Number.isFinite(p));
      const avgProgress =
        withProg.length > 0
          ? Math.round(withProg.reduce((a, b) => a + b, 0) / withProg.length)
          : null;
      groups.push({dim, isUncategorized, items, activeCount, completedCount, avgProgress});
    };

    for (const dim of dimensions) {
      if (dimensionFilter !== 'all' && dimensionFilter !== dim.id) continue;
      const items = filteredGoals.filter((g) => g.dimensionId === dim.id);
      if (items.length > 0 || dimensionFilter === dim.id) {
        pushGroup(dim, false, items);
      }
    }

    const uncatItems = filteredGoals.filter(
      (g) => !g.dimensionId || !dimensionById.has(g.dimensionId)
    );
    if (uncatItems.length > 0) {
      pushGroup(UNCATEGORIZED_DIMENSION, true, uncatItems);
    }

    return groups;
  }, [dimensions, dimensionFilter, filteredGoals, dimensionById, statsByGoalId]);

  const selectedGoal = useMemo(
    () => goals.find((g) => g.id === selectedGoalId) ?? null,
    [goals, selectedGoalId]
  );

  // Reset dimensionFilter if the selected dimension was removed
  useEffect(() => {
    if (
      dimensionFilter !== 'all' &&
      dimensionFilter !== UNCATEGORIZED_DIM_ID &&
      !dimensionById.has(dimensionFilter)
    ) {
      setDimensionFilter('all');
    }
  }, [dimensionFilter, dimensionById]);

  const openNewGoal = (presetDimensionId?: string) => {
    const chosenDim =
      (presetDimensionId && dimensionById.get(presetDimensionId)) ||
      (dimensionFilter !== 'all' && dimensionFilter !== UNCATEGORIZED_DIM_ID
        ? dimensionById.get(dimensionFilter)
        : undefined) ||
      dimensions[0];

    setEditingGoalId(null);
    setTitle('');
    setDescription('');
    setDimensionId(chosenDim?.id ?? '');
    setDimensionError(false);
    setHorizon('month');
    const suggested = shiftDateKey(todayKey, 30);
    const j = dateKeyToJalali(suggested);
    setHasDueDate(false);
    setDueYear(j.jy);
    setDueMonth(j.jm);
    setDueDay(j.jd);
    setTrackingMode('milestones');
    setMilestones([]);
    setNewMilestoneTitle('');
    setNumericTarget('20');
    setNumericUnit('tasks');
    setIcon(chosenDim ? getDimensionIcon(chosenDim) : 'target');
    setColor(chosenDim?.color ?? COLOR_SWATCHES[goals.length % COLOR_SWATCHES.length]);
    setStatus('active');
    setEditorOpen(true);
  };

  const openEditGoal = (g: GoalItem) => {
    setEditingGoalId(g.id);
    setTitle(g.title);
    setDescription(g.description ?? '');
    setDimensionId(g.dimensionId && dimensionById.has(g.dimensionId) ? g.dimensionId : '');
    setDimensionError(false);
    setHorizon(g.horizon);
    if (g.targetDateKey) {
      const j = dateKeyToJalali(g.targetDateKey);
      setHasDueDate(true);
      setDueYear(j.jy);
      setDueMonth(j.jm);
      setDueDay(j.jd);
    } else {
      setHasDueDate(false);
      setDueYear(todayJalali.jy);
      setDueMonth(todayJalali.jm);
      setDueDay(todayJalali.jd);
    }
    setTrackingMode(g.trackingMode);
    setMilestones(g.milestones.map((m) => ({...m})));
    setNewMilestoneTitle('');
    setNumericTarget(String(g.numericTarget ?? 20));
    setNumericUnit(g.numericUnit ?? 'tasks');
    setIcon(g.icon);
    setColor(g.color);
    setStatus(g.status);
    setEditorOpen(true);
  };

  const handleSelectHorizon = (h: GoalHorizon) => {
    setHorizon(h);
    if (h === 'custom') {
      setHasDueDate(true);
    } else {
      const sug = getSuggestedTargetDate(h, todayKey);
      if (sug) {
        const j = dateKeyToJalali(sug);
        setDueYear(j.jy);
        setDueMonth(j.jm);
        setDueDay(j.jd);
      }
    }
  };

  const addDraftMilestone = () => {
    const trimmed = newMilestoneTitle.trim();
    if (!trimmed) return;
    setMilestones((prev) => [
      ...prev,
      {
        id: `ms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: trimmed,
        completed: false,
      },
    ]);
    setNewMilestoneTitle('');
  };

  const handleSubmitGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;

    const existing = editingGoalId ? goals.find((g) => g.id === editingGoalId) : undefined;
    const validDimId = dimensionId && dimensionById.has(dimensionId) ? dimensionId : undefined;
    if (!existing && !validDimId) {
      setDimensionError(true);
      return;
    }

    const pendingMs = newMilestoneTitle.trim();
    const finalMilestones = pendingMs
      ? [
          ...milestones,
          {
            id: `ms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            title: pendingMs,
            completed: false,
          },
        ]
      : milestones;

    let targetDateKey: string | undefined;
    let targetJalaliKey: string | undefined;
    if (hasDueDate || horizon === 'custom') {
      targetDateKey = jalaliToDateKey(dueYear, dueMonth, dueDay);
      targetJalaliKey = dateKeyToJalaliKey(targetDateKey);
    }

    const goalPayload: GoalItem = {
      id: existing?.id ?? `goal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: trimmedTitle,
      description: description.trim() || undefined,
      dimensionId: validDimId,
      horizon,
      targetDateKey,
      targetJalaliKey,
      trackingMode,
      milestones: finalMilestones,
      numericTarget:
        trackingMode === 'numeric' ? Math.max(1, Math.round(Number(numericTarget) || 10)) : undefined,
      numericUnit: trackingMode === 'numeric' ? numericUnit : undefined,
      icon,
      color,
      status,
      createdAt: existing?.createdAt ?? Date.now(),
      completedAt: status === 'completed' ? existing?.completedAt ?? Date.now() : undefined,
      rewardClaimed: existing?.rewardClaimed,
    };

    onSaveGoal(goalPayload);
    setEditorOpen(false);
  };

  const maxDayInMonth = getJalaliMonthLength(dueYear, dueMonth);
  const yearsList = Array.from({length: 12}, (_, i) => todayJalali.jy + i);

  const formatFocusDuration = (mins: number) => {
    if (mins >= 60) {
      const h = Math.floor(mins / 60);
      const rem = mins % 60;
      return rem > 0
        ? formatDigits(`${h} ساعت و ${rem} د`, num)
        : formatDigits(`${h} ساعت`, num);
    }
    return formatDigits(`${mins} دقیقه`, num);
  };

  const renderGoalCard = (goal: GoalItem, hideDimensionMeta = false) => {
    const stats = statsByGoalId.get(goal.id)!;
    const horizonMeta = GOAL_HORIZON_META[goal.horizon];
    const dim = resolveGoalDim(goal);
    const daysLeft = goal.targetDateKey
      ? diffDateKeysInDays(todayKey, goal.targetDateKey)
      : null;

    return (
      <div
        key={goal.id}
        onClick={() => setSelectedGoalId(goal.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') setSelectedGoalId(goal.id);
        }}
        className="app-card p-4 space-y-3 hover:border-[var(--accent)] transition-colors cursor-pointer"
      >
        {/* Header Row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <AppIcon
              name={goal.icon}
              className="h-5 w-5 shrink-0 mt-0.5"
              style={{color: goal.color}}
            />
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="text-[15px] font-black text-[var(--text-primary)] leading-snug break-words">
                  {goal.title}
                </h3>
                {goal.status === 'completed' && (
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                {!hideDimensionMeta && (
                  <>
                    <span
                      className="inline-flex items-center gap-1 font-extrabold"
                      style={{color: dim ? dim.color : 'var(--text-muted)'}}
                    >
                      <AppIcon
                        name={dim ? getDimensionIcon(dim) : 'flag'}
                        className="h-3 w-3 shrink-0"
                      />
                      <span>{dim ? dim.label : 'دسته‌بندی‌نشده'}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span className="font-bold" style={{color: goal.color}}>
                  {horizonMeta.shortLabel}
                </span>
                {goal.targetDateKey && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      سررسید {formatShortPersianDate(goal.targetDateKey, num)}
                      {daysLeft !== null && goal.status === 'active'
                        ? daysLeft > 0
                          ? formatDigits(` (${daysLeft} روز مانده)`, num)
                          : daysLeft === 0
                          ? ' (امروز)'
                          : formatDigits(` (${Math.abs(daysLeft)} روز گذشته)`, num)
                        : ''}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {stats.progressPercent !== null && (
            <span
              className="text-sm font-black tabular-nums shrink-0"
              style={{color: goal.status === 'completed' ? '#10b981' : goal.color}}
            >
              {formatDigits(`${stats.progressPercent}٪`, num)}
            </span>
          )}
        </div>

        {goal.description && (
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2">
            {goal.description}
          </p>
        )}

        {/* Soft Neglect Alert (>= 7 days inactive) */}
        {stats.needsAttention && (
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-600 dark:text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              {formatDigits(
                `نیاز به توجه · ${stats.daysSinceLastActivity} روز بدون فعالیت`,
                num
              )}
            </span>
          </div>
        )}

        {/* Progress Bar (when applicable) */}
        {stats.progressPercent !== null && (
          <div className="space-y-1">
            <div className="h-2 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${stats.progressPercent}%`,
                  backgroundColor: goal.status === 'completed' ? '#10b981' : goal.color,
                }}
              />
            </div>
            <div className="text-[10.5px] font-semibold text-[var(--text-muted)] tabular-nums">
              {formatDigits(stats.progressLabel, num)}
            </div>
          </div>
        )}

        {/* Real Effort Metrics Strip */}
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--border-subtle)] text-center">
          <div className="space-y-0.5">
            <div className="text-xs font-black text-[var(--text-primary)] tabular-nums">
              {stats.totalLinkedTasks > 0
                ? formatDigits(
                    `${stats.completedLinkedTasks}/${stats.totalLinkedTasks}`,
                    num
                  )
                : formatDigits(
                    stats.completedLinkedRoutines +
                      stats.completedLinkedChelles +
                      stats.completedLinkedWorkouts,
                    num
                  )}
            </div>
            <div className="text-[10px] font-semibold text-[var(--text-muted)]">
              {stats.totalLinkedTasks > 0
                ? formatDigits(`کار (${stats.taskCompletionPercent}٪)`, num)
                : 'فعالیت متصل'}
            </div>
          </div>
          <div className="space-y-0.5">
            <div className="text-xs font-black text-[var(--text-primary)] tabular-nums">
              {formatFocusDuration(stats.focusMinutes)}
            </div>
            <div className="text-[10px] font-semibold text-[var(--text-muted)]">
              زمان تمرکز
            </div>
          </div>
          <div className="space-y-0.5">
            <div className="text-xs font-black text-[var(--text-primary)] tabular-nums">
              {formatDigits(`${stats.activeDaysCount} روز`, num)}
            </div>
            <div className="text-[10px] font-semibold text-[var(--text-muted)]">
              {stats.lastActivityDateKey
                ? `آخرین: ${formatShortPersianDate(stats.lastActivityDateKey, num)}`
                : 'بدون تلاش ثبت‌شده'}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3.5 pb-28">
      {/* Row 1: Action Bar (New Goal + Manage Dimensions + Analytics Shortcut) */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          {onUpdateLifeDimensions && (
            <button
              type="button"
              onClick={() => setDimManagerOpen(true)}
              className="min-h-[38px] px-3 app-control glass-inset text-xs font-extrabold text-[var(--text-primary)] hover:border-[var(--accent)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Compass className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>مدیریت ابعاد</span>
            </button>
          )}
          {onOpenDimensionsAnalytics && (
            <button
              type="button"
              onClick={onOpenDimensionsAnalytics}
              className="min-h-[38px] px-3 app-control glass-inset text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <BarChart3 className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>آمار ابعاد</span>
            </button>
          )}
        </div>

        <button
          type="button"
          data-tour="goals-add-btn"
          onClick={() => openNewGoal()}
          className="min-h-[38px] px-3.5 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>هدف جدید</span>
        </button>
      </div>

      {/* Row 2: Status Filter + List / Grouped Toggle */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5 min-w-0">
          {(
            [
              {id: 'active', label: `فعال (${formatDigits(counts.active, num)})`},
              {id: 'completed', label: `تکمیل‌شده (${formatDigits(counts.completed, num)})`},
              {id: 'archived', label: `بایگانی (${formatDigits(counts.archived, num)})`},
              {id: 'all', label: 'همه'},
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[36px] px-2.5 app-control text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                statusFilter === tab.id
                  ? 'btn-accent-grad'
                  : 'glass-inset text-[var(--text-secondary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div
          className="flex items-center gap-0.5 p-0.5 rounded-xl glass-inset border border-[var(--border-subtle)] shrink-0"
          role="group"
          aria-label="نحوه نمایش اهداف"
        >
          <button
            type="button"
            onClick={() => setViewMode('list')}
            aria-label="نمای لیستی"
            title="نمای لیستی"
            className={`h-8 px-2 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
              viewMode === 'list'
                ? 'btn-accent-grad'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <LayoutList className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grouped')}
            aria-label="گروه‌بندی بر اساس بُعد"
            title="گروه‌بندی بر اساس بُعد"
            className={`h-8 px-2 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
              viewMode === 'grouped'
                ? 'btn-accent-grad'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <FolderKanban className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Row 3: Dimension Filter Bar */}
      {goals.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setDimensionFilter('all')}
            className={`min-h-[34px] px-2.5 app-control text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              dimensionFilter === 'all'
                ? 'bg-[var(--accent)]/16 border border-[var(--accent)] text-[var(--accent)]'
                : 'glass-inset text-[var(--text-secondary)]'
            }`}
          >
            همه ابعاد ({formatDigits(statusScopedGoals.length, num)})
          </button>
          {dimensions.map((dim) => {
            const cnt = dimCountsInStatus.get(dim.id) ?? 0;
            const active = dimensionFilter === dim.id;
            return (
              <button
                key={dim.id}
                type="button"
                onClick={() => setDimensionFilter(dim.id)}
                className={`min-h-[34px] px-2.5 app-control text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'border text-[var(--text-primary)]'
                    : 'glass-inset text-[var(--text-secondary)]'
                }`}
                style={
                  active
                    ? {backgroundColor: `${dim.color}1e`, borderColor: dim.color, color: dim.color}
                    : undefined
                }
              >
                <AppIcon
                  name={getDimensionIcon(dim)}
                  className="h-3 w-3 shrink-0"
                  style={{color: dim.color}}
                />
                <span>{dim.label}</span>
                {cnt > 0 && (
                  <span className="tabular-nums opacity-75">
                    ({formatDigits(cnt, num)})
                  </span>
                )}
              </button>
            );
          })}
          {(dimCountsInStatus.get(UNCATEGORIZED_DIM_ID) ?? 0) > 0 && (
            <button
              type="button"
              onClick={() => setDimensionFilter(UNCATEGORIZED_DIM_ID)}
              className={`min-h-[34px] px-2.5 app-control text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                dimensionFilter === UNCATEGORIZED_DIM_ID
                  ? 'border border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                  : 'glass-inset text-[var(--text-muted)]'
              }`}
            >
              دسته‌بندی‌نشده ({formatDigits(dimCountsInStatus.get(UNCATEGORIZED_DIM_ID) ?? 0, num)})
            </button>
          )}
        </div>
      )}

      {/* Backward-Compatible Quick-Assign Banner for Legacy Uncategorized Goals */}
      {uncategorizedGoals.length > 0 && (
        <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Compass className="h-4 w-4 text-amber-500 shrink-0" />
              <span className="text-[11.5px] font-extrabold text-[var(--text-primary)] leading-snug">
                {formatDigits(
                  `${uncategorizedGoals.length} هدف هنوز به بُعد زندگی متصل نیست`,
                  num
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setQuickAssignOpen((v) => !v)}
              className="min-h-[32px] px-2.5 rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[11px] font-black whitespace-nowrap shrink-0 cursor-pointer"
            >
              {quickAssignOpen ? 'بستن' : 'تخصیص سریع'}
            </button>
          </div>

          {quickAssignOpen && (
            <div className="space-y-1.5 pt-1 border-t border-amber-500/20">
              {uncategorizedGoals.map((ug) => (
                <div
                  key={ug.id}
                  className="flex items-center justify-between gap-2 py-1"
                >
                  <span className="text-xs font-bold text-[var(--text-primary)] truncate min-w-0 flex-1">
                    {ug.title}
                  </span>
                  <select
                    value=""
                    onChange={(e) => {
                      const nextDimId = e.target.value;
                      if (!nextDimId) return;
                      onSaveGoal({...ug, dimensionId: nextDimId});
                    }}
                    aria-label={`انتخاب بُعد برای ${ug.title}`}
                    className="min-h-[34px] max-w-[165px] px-2 app-control bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[11px] font-bold text-[var(--text-primary)] shrink-0 cursor-pointer"
                  >
                    <option value="">انتخاب بُعد...</option>
                    {dimensions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Goals List or Grouped By Dimension */}
      {filteredGoals.length === 0 ? (
        <div className="app-card p-7 text-center space-y-3.5">
          <Target className="mx-auto h-9 w-9 text-[var(--accent)]" />
          <div className="space-y-1">
            <h2 className="text-base font-extrabold text-[var(--text-primary)]">
              {goals.length === 0
                ? 'هنوز هدفی تعریف نکرده‌ای'
                : 'هدفی در این فیلتر وجود ندارد'}
            </h2>
            <p className="text-xs text-[var(--text-muted)] max-w-xs mx-auto leading-relaxed">
              {goals.length === 0
                ? 'اهدافت را زیرمجموعه ابعاد زندگی بساز و کارهای روزانه‌ات را به آن‌ها وصل کن تا میزان وقت، انرژی و پیشرفت واقعی‌ات را ببینی.'
                : 'می‌توانی فیلتر وضعیت یا بُعد را تغییر دهی یا همین‌جا هدف جدید بسازی.'}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 flex-wrap">
            {dimensionFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setDimensionFilter('all')}
                className="min-h-[40px] px-4 app-control glass-inset font-bold text-xs text-[var(--text-primary)] cursor-pointer"
              >
                نمایش همه ابعاد
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                openNewGoal(
                  dimensionFilter !== 'all' && dimensionFilter !== UNCATEGORIZED_DIM_ID
                    ? dimensionFilter
                    : undefined
                )
              }
              className="min-h-[40px] px-5 app-control btn-accent-grad font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{goals.length === 0 ? 'ساخت اولین هدف' : 'هدف جدید'}</span>
            </button>
          </div>
        </div>
      ) : viewMode === 'grouped' ? (
        <div className="space-y-5">
          {groupedByDimension.map((group) => (
            <section key={group.dim.id} className="space-y-2.5">
              {/* Group Header */}
              <div className="flex items-center justify-between gap-2 px-1 pb-1.5 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${group.dim.color}1e`,
                      color: group.dim.color,
                    }}
                  >
                    <AppIcon name={getDimensionIcon(group.dim)} className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-xs font-black text-[var(--text-primary)] truncate">
                      {group.dim.label}
                    </h3>
                    <div className="text-[10.5px] text-[var(--text-muted)] tabular-nums">
                      {formatDigits(`${group.activeCount} فعال`, num)}
                      {group.completedCount > 0 &&
                        ` · ${formatDigits(`${group.completedCount} تکمیل`, num)}`}
                      {group.avgProgress !== null &&
                        ` · میانگین ${formatDigits(`${group.avgProgress}٪`, num)}`}
                    </div>
                  </div>
                </div>

                {!group.isUncategorized && (
                  <button
                    type="button"
                    onClick={() => openNewGoal(group.dim.id)}
                    aria-label={`افزودن هدف در ${group.dim.label}`}
                    className="min-h-[32px] px-2.5 app-control glass-inset text-[11px] font-bold text-[var(--text-secondary)] hover:text-[var(--accent)] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    <span>هدف</span>
                  </button>
                )}
              </div>

              {group.avgProgress !== null && (
                <div className="h-1 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${group.avgProgress}%`,
                      backgroundColor: group.dim.color,
                    }}
                  />
                </div>
              )}

              <div className="space-y-2.5">
                {group.items.map((goal) => renderGoalCard(goal, true))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="space-y-3">{filteredGoals.map((goal) => renderGoalCard(goal))}</div>
      )}

      {/* Goal Detail & Effort Dashboard Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {selectedGoal && (
              <motion.div
                initial={{opacity: 0}}
                animate={{opacity: 1}}
                exit={{opacity: 0}}
                className="fixed inset-0 z-[75] bg-black/70 flex items-end sm:items-center justify-center p-3 sm:p-4 keyboard-safe-overlay"
                onClick={() => setSelectedGoalId(null)}
              >
                {(() => {
                  const stats = statsByGoalId.get(selectedGoal.id)!;
                  const hMeta = GOAL_HORIZON_META[selectedGoal.horizon];
                  return (
                    <motion.div
                      initial={{opacity: 0, y: 24, scale: 0.96}}
                      animate={{opacity: 1, y: 0, scale: 1}}
                      exit={{opacity: 0, y: 20, scale: 0.96}}
                      transition={{duration: 0.18}}
                      onClick={(e) => e.stopPropagation()}
                      className="w-full max-w-md max-h-[90dvh] flex flex-col app-card-strong rounded-3xl overflow-hidden keyboard-safe-sheet"
                    >
                      {/* Detail Header */}
                      <div className="px-5 pt-5 pb-3 border-b border-[var(--border-subtle)] flex items-start justify-between gap-3 shrink-0">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <AppIcon
                            name={selectedGoal.icon}
                            className="h-5 w-5 shrink-0 mt-0.5"
                            style={{color: selectedGoal.color}}
                          />
                          <div className="min-w-0 space-y-0.5">
                            <h3 className="text-base font-black text-[var(--text-primary)] break-words">
                              {selectedGoal.title}
                            </h3>
                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-bold text-[var(--text-muted)]">
                              {(() => {
                                const d = resolveGoalDim(selectedGoal);
                                return (
                                  <>
                                    <span
                                      className="inline-flex items-center gap-1"
                                      style={{color: d ? d.color : 'var(--text-muted)'}}
                                    >
                                      <AppIcon
                                        name={d ? getDimensionIcon(d) : 'flag'}
                                        className="h-3 w-3 shrink-0"
                                      />
                                      <span>{d ? d.label : 'دسته‌بندی‌نشده'}</span>
                                    </span>
                                    <span aria-hidden="true">·</span>
                                  </>
                                );
                              })()}
                              <span style={{color: selectedGoal.color}}>{hMeta.label}</span>
                              {selectedGoal.targetDateKey && (
                                <span>
                                  {' '}
                                  · سررسید {formatShortPersianDate(selectedGoal.targetDateKey, num)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedGoalId(null)}
                          aria-label="بستن"
                          className="h-9 w-9 flex items-center justify-center app-control glass-inset text-[var(--text-muted)] cursor-pointer shrink-0"
                        >
                          <X className="h-5 w-5" />
                        </button>
                      </div>

                      {/* Scrollable Detail Content */}
                      <div className="overflow-y-auto px-5 py-4 space-y-4">
                        {selectedGoal.description && (
                          <p className="text-xs text-[var(--text-secondary)] leading-relaxed p-3 rounded-xl bg-[var(--bg-surface)]/75 border border-[var(--border-subtle)]">
                            {selectedGoal.description}
                          </p>
                        )}

                        {stats.needsAttention && (
                          <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-500/14 border border-amber-500/35 text-xs font-bold text-amber-600 dark:text-amber-300">
                            <AlertTriangle className="h-4 w-4 shrink-0" />
                            <span>
                              {formatDigits(
                                `نیاز به توجه: ${stats.daysSinceLastActivity} روز است هیچ تلاشی برای این هدف ثبت نشده است.`,
                                num
                              )}
                            </span>
                          </div>
                        )}

                        {/* Effort Dashboard Grid */}
                        <div className="grid grid-cols-2 gap-2">
                          <div className="p-3 rounded-xl bg-[var(--bg-surface)]/75 border border-[var(--border-subtle)] space-y-0.5">
                            <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--text-muted)]">
                              <ListChecks className="h-3.5 w-3.5 text-[var(--accent)]" />
                              <span>کارهای متصل</span>
                            </div>
                            <div className="text-base font-black text-[var(--text-primary)] tabular-nums">
                              {formatDigits(
                                `${stats.completedLinkedTasks} از ${stats.totalLinkedTasks}`,
                                num
                              )}
                            </div>
                            <div className="text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                              {stats.completedLinkedRoutines +
                                stats.completedLinkedChelles +
                                stats.completedLinkedWorkouts >
                              0
                                ? formatDigits(
                                    `${stats.taskCompletionPercent}٪ · +${
                                      stats.completedLinkedRoutines +
                                      stats.completedLinkedChelles +
                                      stats.completedLinkedWorkouts
                                    } روتین/چله/ورزش`,
                                    num
                                  )
                                : formatDigits(`${stats.taskCompletionPercent}٪ تکمیل`, num)}
                            </div>
                          </div>

                          <div className="p-3 rounded-xl bg-[var(--bg-surface)]/75 border border-[var(--border-subtle)] space-y-0.5">
                            <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--text-muted)]">
                              <Timer className="h-3.5 w-3.5 text-[var(--accent)]" />
                              <span>تمرکز ثبت‌شده</span>
                            </div>
                            <div className="text-base font-black text-[var(--text-primary)] tabular-nums">
                              {formatFocusDuration(stats.focusMinutes)}
                            </div>
                            <div className="text-[10.5px] font-semibold text-[var(--text-muted)]">
                              تایمر تمرکز عمیق
                            </div>
                          </div>

                          <div className="p-3 rounded-xl bg-[var(--bg-surface)]/75 border border-[var(--border-subtle)] space-y-0.5">
                            <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--text-muted)]">
                              <Flame className="h-3.5 w-3.5 text-orange-500" />
                              <span>روزهای فعال</span>
                            </div>
                            <div className="text-base font-black text-[var(--text-primary)] tabular-nums">
                              {formatDigits(`${stats.activeDaysCount} روز`, num)}
                            </div>
                          </div>

                          <div className="p-3 rounded-xl bg-[var(--bg-surface)]/75 border border-[var(--border-subtle)] space-y-0.5">
                            <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--text-muted)]">
                              <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" />
                              <span>آخرین تلاش</span>
                            </div>
                            <div className="text-xs font-black text-[var(--text-primary)] pt-0.5">
                              {stats.lastActivityDateKey
                                ? formatShortPersianDate(stats.lastActivityDateKey, num)
                                : 'هنوز ثبت نشده'}
                            </div>
                          </div>
                        </div>

                        {/* Interactive Milestones Checklist */}
                        {selectedGoal.milestones.length > 0 && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-xs font-extrabold text-[var(--text-primary)]">
                              <span>مراحل کلیدی (Milestones)</span>
                              <span className="tabular-nums text-[var(--accent)]">
                                {formatDigits(
                                  `${stats.milestonesDone}/${stats.milestonesTotal}`,
                                  num
                                )}
                              </span>
                            </div>
                            <div className="space-y-1.5">
                              {selectedGoal.milestones.map((ms) => (
                                <button
                                  key={ms.id}
                                  type="button"
                                  onClick={() => onToggleGoalMilestone(selectedGoal.id, ms.id)}
                                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[var(--bg-surface)]/75 border border-[var(--border-subtle)] flex items-center gap-2.5 text-right cursor-pointer hover:border-[var(--accent)] transition-colors"
                                >
                                  {ms.completed ? (
                                    <CheckCircle2 className="h-4.5 w-4.5 text-emerald-500 shrink-0" />
                                  ) : (
                                    <Circle className="h-4.5 w-4.5 text-[var(--text-muted)] shrink-0" />
                                  )}
                                  <span
                                    className={`text-xs font-bold leading-snug ${
                                      ms.completed
                                        ? 'line-through text-[var(--text-muted)]'
                                        : 'text-[var(--text-primary)]'
                                    }`}
                                  >
                                    {ms.title}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Recent Linked Tasks */}
                        {stats.linkedTaskHistory.length > 0 && (
                          <div className="space-y-2">
                            <div className="text-xs font-extrabold text-[var(--text-primary)]">
                              آخرین کارهای متصل‌شده ({formatDigits(stats.linkedTaskHistory.length, num)})
                            </div>
                            <div className="space-y-1.5 max-h-44 overflow-y-auto">
                              {stats.linkedTaskHistory.slice(0, 12).map((item) => (
                                <div
                                  key={`${item.dateKey}-${item.taskId}`}
                                  className="px-3 py-2 rounded-xl bg-[var(--bg-surface)]/65 border border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    {item.completed ? (
                                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                                    ) : (
                                      <Circle className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                                    )}
                                    <span
                                      className={`truncate font-semibold ${
                                        item.completed
                                          ? 'line-through text-[var(--text-muted)]'
                                          : 'text-[var(--text-primary)]'
                                      }`}
                                    >
                                      {item.title}
                                    </span>
                                  </div>
                                  <span className="text-[10.5px] text-[var(--text-muted)] shrink-0 tabular-nums">
                                    {formatShortPersianDate(item.dateKey, num)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Complete Goal Reward CTA */}
                        {selectedGoal.status === 'active' && (
                          <button
                            type="button"
                            onClick={() => {
                              onCompleteGoal(selectedGoal.id);
                              setSelectedGoalId(null);
                            }}
                            className="w-full min-h-[48px] px-4 rounded-xl bg-gradient-to-l from-emerald-500 to-teal-600 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer active:scale-[0.98]"
                          >
                            <Trophy className="h-4.5 w-4.5" />
                            <span>تکمیل هدف</span>
                            {settings.gamificationEnabled && !selectedGoal.rewardClaimed && (
                              <span className="text-[11px] bg-black/20 px-2 py-0.5 rounded-lg">
                                <RewardInline
                                  xp={hMeta.xpReward}
                                  coins={hMeta.coinReward}
                                  numeralSystem={num}
                                />
                              </span>
                            )}
                          </button>
                        )}

                        {/* Action Row: Edit / Archive or Restore / Delete */}
                        <div className="grid grid-cols-3 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedGoalId(null);
                              openEditGoal(selectedGoal);
                            }}
                            className="min-h-[40px] px-2 app-control glass-inset text-xs font-bold text-[var(--text-primary)] flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>ویرایش</span>
                          </button>

                          {selectedGoal.status === 'archived' || selectedGoal.status === 'completed' ? (
                            <button
                              type="button"
                              onClick={() => onUpdateGoalStatus(selectedGoal.id, 'active')}
                              className="min-h-[40px] px-2 app-control glass-inset text-xs font-bold text-[var(--accent)] flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>بازگردانی</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateGoalStatus(selectedGoal.id, 'archived');
                                setSelectedGoalId(null);
                              }}
                              className="min-h-[40px] px-2 app-control glass-inset text-xs font-bold text-[var(--text-secondary)] flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Archive className="h-3.5 w-3.5" />
                              <span>بایگانی</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              onDeleteGoal(selectedGoal.id);
                              setSelectedGoalId(null);
                            }}
                            className="min-h-[40px] px-2 app-control border border-rose-500/35 text-xs font-bold text-rose-500 hover:bg-rose-500/10 flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>حذف</span>
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })()}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Create / Edit Goal Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {editorOpen && (
              <motion.div
                initial={{opacity: 0}}
                animate={{opacity: 1}}
                exit={{opacity: 0}}
                className="fixed inset-0 z-[80] bg-black/70 flex items-end sm:items-center justify-center p-3 sm:p-4 keyboard-safe-overlay"
                onClick={() => setEditorOpen(false)}
              >
                <motion.form
                  initial={{opacity: 0, y: 24, scale: 0.96}}
                  animate={{opacity: 1, y: 0, scale: 1}}
                  exit={{opacity: 0, y: 20, scale: 0.96}}
                  transition={{duration: 0.18}}
                  onSubmit={handleSubmitGoal}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-md max-h-[90dvh] flex flex-col app-card-strong rounded-3xl overflow-hidden keyboard-safe-sheet"
                >
                  <div className="px-5 pt-4 pb-3 border-b border-[var(--border-subtle)] flex items-center justify-between shrink-0">
                    <h3 className="text-base font-black text-[var(--text-primary)]">
                      {editingGoalId ? 'ویرایش هدف' : 'تعریف هدف جدید'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditorOpen(false)}
                      className="h-9 w-9 flex items-center justify-center app-control glass-inset text-[var(--text-muted)] cursor-pointer"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="overflow-y-auto px-5 py-4 space-y-4">
                    {/* Title & Description */}
                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">
                        عنوان هدف
                      </span>
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="مثلاً: تسلط به زبان انگلیسی، کاهش ۵ کیلو وزن، پروژه پایان..."
                        className="w-full min-h-[44px] px-3.5 app-control glass-inset text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                        required
                        autoFocus
                      />
                    </label>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">
                        توضیح کوتاه یا انگیزه (اختیاری)
                      </span>
                      <textarea
                        rows={2}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="چرا رسیدن به این هدف برایت مهم است؟"
                        className="w-full p-3 app-control glass-inset text-xs text-[var(--text-primary)] resize-none focus:outline-none focus:border-[var(--accent)]"
                      />
                    </label>

                    {/* Life Dimension Selector (Required for new goals) */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--text-secondary)]">
                          بُعد زندگی{' '}
                          {!editingGoalId && <span className="text-rose-500">*</span>}
                        </span>
                        {onUpdateLifeDimensions && (
                          <button
                            type="button"
                            onClick={() => setDimManagerOpen(true)}
                            className="text-[11px] font-extrabold text-[var(--accent)] hover:underline cursor-pointer"
                          >
                            + مدیریت ابعاد
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {dimensions.map((dim) => {
                          const selected = dimensionId === dim.id;
                          return (
                            <button
                              key={dim.id}
                              type="button"
                              onClick={() => {
                                setDimensionId(dim.id);
                                setDimensionError(false);
                                if (!editingGoalId) {
                                  setColor(dim.color);
                                  setIcon(getDimensionIcon(dim));
                                }
                              }}
                              className={`min-h-[40px] px-2.5 py-1.5 app-control text-xs font-bold flex items-center gap-2 text-right cursor-pointer transition-all ${
                                selected
                                  ? 'border-2 text-[var(--text-primary)]'
                                  : 'glass-inset text-[var(--text-secondary)]'
                              }`}
                              style={
                                selected
                                  ? {
                                      backgroundColor: `${dim.color}20`,
                                      borderColor: dim.color,
                                    }
                                  : undefined
                              }
                            >
                              <AppIcon
                                name={getDimensionIcon(dim)}
                                className="h-3.5 w-3.5 shrink-0"
                                style={{color: dim.color}}
                              />
                              <span className="truncate flex-1">{dim.label}</span>
                              {selected && (
                                <Check
                                  className="h-3.5 w-3.5 shrink-0"
                                  style={{color: dim.color}}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                      {dimensionError && (
                        <p className="text-[11px] font-bold text-rose-500">
                          لطفاً یک بُعد زندگی برای این هدف انتخاب کن.
                        </p>
                      )}
                      {editingGoalId && !dimensionId && (
                        <p className="text-[10.5px] text-amber-600 dark:text-amber-300 font-semibold">
                          این هدف قدیمی فعلاً دسته‌بندی‌نشده است؛ با انتخاب یک بُعد، در تحلیل ابعاد هم محاسبه می‌شود.
                        </p>
                      )}
                    </div>

                    {/* Horizon Selector */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[var(--text-secondary)]">
                          بازه زمانی هدف
                        </span>
                        {settings.gamificationEnabled && (
                          <span className="text-[10.5px] font-extrabold text-[var(--accent)] inline-flex items-center gap-1.5">
                            <Coins className="h-3 w-3 text-amber-500 shrink-0" />
                            <RewardInline
                              prefix="پاداش:"
                              xp={GOAL_HORIZON_META[horizon].xpReward}
                              coins={GOAL_HORIZON_META[horizon].coinReward}
                              numeralSystem={num}
                            />
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {HORIZON_ORDER.map((h) => (
                          <button
                            key={h}
                            type="button"
                            onClick={() => handleSelectHorizon(h)}
                            className={`min-h-[36px] px-3 app-control text-xs font-bold cursor-pointer transition-all ${
                              horizon === h
                                ? 'btn-accent-grad'
                                : 'glass-inset text-[var(--text-secondary)]'
                            }`}
                          >
                            {GOAL_HORIZON_META[h].label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Optional Jalali Target Date */}
                    <div className="p-3 app-control glass-inset space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--text-primary)]">
                          ثبت تاریخ سررسید شمسی
                        </span>
                        <input
                          type="checkbox"
                          checked={hasDueDate || horizon === 'custom'}
                          disabled={horizon === 'custom'}
                          onChange={(e) => setHasDueDate(e.target.checked)}
                          className="h-4 w-4 accent-[var(--accent)] cursor-pointer"
                        />
                      </div>

                      {(hasDueDate || horizon === 'custom') && (
                        <div className="grid grid-cols-3 gap-2">
                          <select
                            value={dueDay}
                            onChange={(e) => setDueDay(Number(e.target.value))}
                            className="min-h-[38px] px-2 app-control bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-bold text-[var(--text-primary)]"
                          >
                            {Array.from({length: maxDayInMonth}, (_, i) => i + 1).map((d) => (
                              <option key={d} value={d}>
                                {formatDigits(d, num)}
                              </option>
                            ))}
                          </select>
                          <select
                            value={dueMonth}
                            onChange={(e) => {
                              const nextM = Number(e.target.value);
                              setDueMonth(nextM);
                              const maxD = getJalaliMonthLength(dueYear, nextM);
                              if (dueDay > maxD) setDueDay(maxD);
                            }}
                            className="min-h-[38px] px-2 app-control bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-bold text-[var(--text-primary)]"
                          >
                            {PERSIAN_MONTHS.map((mName, idx) => (
                              <option key={mName} value={idx + 1}>
                                {mName}
                              </option>
                            ))}
                          </select>
                          <select
                            value={dueYear}
                            onChange={(e) => setDueYear(Number(e.target.value))}
                            className="min-h-[38px] px-2 app-control bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-bold text-[var(--text-primary)]"
                          >
                            {yearsList.map((y) => (
                              <option key={y} value={y}>
                                {formatDigits(y, num)}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    {/* Tracking Mode */}
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">
                        شاخص پیشرفت هدف
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            {id: 'milestones', label: 'مراحل کلیدی'},
                            {id: 'numeric', label: 'هدف عددی'},
                            {id: 'open', label: 'حالت آزاد'},
                          ] as Array<{id: GoalTrackingMode; label: string}>
                        ).map((mode) => (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() => setTrackingMode(mode.id)}
                            className={`min-h-[38px] px-2 app-control text-xs font-bold cursor-pointer ${
                              trackingMode === mode.id
                                ? 'btn-accent-grad'
                                : 'glass-inset text-[var(--text-secondary)]'
                            }`}
                          >
                            {mode.label}
                          </button>
                        ))}
                      </div>

                      {trackingMode === 'milestones' && (
                        <div className="p-3 app-control glass-inset space-y-2">
                          {milestones.length > 0 && (
                            <ul className="space-y-1.5">
                              {milestones.map((m, idx) => (
                                <li
                                  key={m.id}
                                  className="flex items-center justify-between gap-2 text-xs py-1 border-b border-[var(--border-subtle)] last:border-b-0"
                                >
                                  <span className="truncate font-semibold text-[var(--text-primary)]">
                                    {formatDigits(`${idx + 1}. `, num)}
                                    {m.title}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setMilestones((prev) => prev.filter((x) => x.id !== m.id))
                                    }
                                    className="h-7 w-7 flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 cursor-pointer shrink-0"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={newMilestoneTitle}
                              onChange={(e) => setNewMilestoneTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  addDraftMilestone();
                                }
                              }}
                              placeholder="افزودن مرحله کلیدی (مثلاً: اتمام فصل اول)..."
                              className="flex-1 min-h-[38px] px-3 app-control bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)]"
                            />
                            <button
                              type="button"
                              onClick={addDraftMilestone}
                              disabled={!newMilestoneTitle.trim()}
                              className="h-[38px] px-3 app-control btn-accent-grad text-xs font-bold disabled:opacity-40 cursor-pointer shrink-0"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      )}

                      {trackingMode === 'numeric' && (
                        <div className="grid grid-cols-2 gap-2 p-3 app-control glass-inset">
                          <label className="space-y-1">
                            <span className="text-[11px] font-bold text-[var(--text-muted)]">
                              مقدار هدف
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={100000}
                              value={numericTarget}
                              onChange={(e) => setNumericTarget(e.target.value)}
                              dir="ltr"
                              className="w-full min-h-[38px] px-3 app-control bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-bold tabular-nums text-[var(--text-primary)]"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="text-[11px] font-bold text-[var(--text-muted)]">
                              واحد شمارش
                            </span>
                            <select
                              value={numericUnit}
                              onChange={(e) => setNumericUnit(e.target.value as GoalNumericUnit)}
                              className="w-full min-h-[38px] px-2 app-control bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-bold text-[var(--text-primary)]"
                            >
                              <option value="tasks">تعداد کار انجام‌شده</option>
                              <option value="focus_minutes">دقیقه تمرکز</option>
                            </select>
                          </label>
                        </div>
                      )}
                    </div>

                    {/* Status Selector (when editing) */}
                    {editingGoalId && (
                      <div className="space-y-1.5">
                        <span className="text-xs font-bold text-[var(--text-secondary)]">وضعیت هدف</span>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(
                            [
                              {id: 'active', label: 'فعال'},
                              {id: 'completed', label: 'تکمیل‌شده'},
                              {id: 'archived', label: 'بایگانی'},
                            ] as Array<{id: GoalStatus; label: string}>
                          ).map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => setStatus(st.id)}
                              className={`min-h-[36px] app-control text-xs font-bold cursor-pointer ${
                                status === st.id
                                  ? 'btn-accent-grad'
                                  : 'glass-inset text-[var(--text-secondary)]'
                              }`}
                            >
                              {st.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Color & Icon Picker */}
                    <div className="space-y-1.5">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">رنگ هدف</span>
                      <div className="flex flex-wrap gap-2">
                        {COLOR_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setColor(hex)}
                            className={`h-8 w-8 rounded-full flex items-center justify-center cursor-pointer border-2 ${
                              color === hex ? 'border-white scale-110' : 'border-transparent'
                            }`}
                            style={{backgroundColor: hex}}
                          >
                            {color === hex && <Check className="h-3.5 w-3.5 text-white" />}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">آیکون هدف</span>
                      <div className="grid grid-cols-6 gap-1.5">
                        {APP_ICON_LIST.slice(0, 18).map((ic) => (
                          <button
                            key={ic.id}
                            type="button"
                            onClick={() => setIcon(ic.id)}
                            className={`h-10 app-control flex items-center justify-center cursor-pointer ${
                              icon === ic.id
                                ? 'btn-accent-grad'
                                : 'glass-inset text-[var(--text-secondary)]'
                            }`}
                          >
                            <AppIcon name={ic.id} className="h-4.5 w-4.5" />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Sticky Submit */}
                  <div className="px-5 py-3.5 border-t border-[var(--border-subtle)] shrink-0">
                    <button
                      type="submit"
                      className="w-full min-h-[46px] app-control btn-accent-grad font-extrabold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>{editingGoalId ? 'ذخیره تغییرات هدف' : 'ثبت هدف جدید'}</span>
                    </button>
                  </div>
                </motion.form>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Life Dimensions Manager Modal */}
      {onUpdateLifeDimensions && (
        <LifeDimensionsManagerModal
          open={dimManagerOpen}
          dimensions={dimensions}
          goals={goals}
          numeralSystem={num}
          performanceMode={settings.performanceMode}
          onClose={() => setDimManagerOpen(false)}
          onSaveDimensions={onUpdateLifeDimensions}
          onNotifyToast={onNotifyToast}
        />
      )}
    </div>
  );
};
