import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Compass,
  Flame,
  Info,
  Lightbulb,
  Minus,
  Repeat,
  ShieldAlert,
  Target,
  Timer,
  TrendingDown,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  AppSettings,
  DIFFICULTY_META,
  DayRecord,
  GOAL_HORIZON_META,
  GamificationState,
  NumeralSystem,
  RESISTANCE_META,
  RoutineItem,
  getDimensionIcon,
} from '../types';
import {
  ANALYTICS_METHODOLOGY_NOTES,
  ActivityBreakdown,
  AnalyticsTimeframe,
  DimensionAnalyticsEntry,
  GoalAnalyticsEntry,
  GoalPaceStatus,
  GoalPeriodDelta,
  MissedReasonStat,
  StuckTaskExample,
  UNCATEGORIZED_DIM_ID,
  computeDimensionsAnalytics,
  formatDurationPersian,
  formatJalaliMonthTitle,
  getAvailableJalaliMonths,
} from '../lib/dimensionsAnalytics';
import {formatDigits, formatShortPersianDate} from '../lib/jalali';
import {AppIcon} from '../lib/icons';
import {registerBackHandler} from '../lib/native';
import {
  RadarMetricId,
  RealBalanceRadarSvg,
  TimeEnergyDistributionBar,
  TrendAreaBarSvg,
  TrendMetricId,
} from './DimensionsBalanceChart';

interface DimensionsGoalsAnalyticsViewProps {
  todayKey: string;
  days: Record<string, DayRecord>;
  routines: RoutineItem[];
  gamification: GamificationState;
  settings: AppSettings;
  onOpenGoalsManager?: () => void;
}

type TopMode = 'dimensions' | 'goals';
type DimSortKey = 'score' | 'time' | 'energy' | 'completion' | 'drop';
type GoalSortKey = 'score' | 'progress' | 'time' | 'energy' | 'completion' | 'drop' | 'postpone';
type GoalStatusFilter = 'active' | 'stagnant' | 'completed' | 'archived' | 'all';

type DrillState =
  | {level: 'overview'}
  | {level: 'dimension'; dimId: string}
  | {level: 'goal'; goalId: string; fromDimId: string | null};

// --- Small Inline Helper Renderers (Zero-Pill Clean Typography) ---

const DeltaText: React.FC<{
  delta: GoalPeriodDelta;
  num: NumeralSystem;
  compact?: boolean;
}> = ({delta, num, compact = false}) => {
  if (!delta.hasComparison || delta.scoreDelta === null) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[var(--text-muted)]">
        <Minus className="h-3 w-3" />
        <span>{compact ? '—' : 'بدون مقایسه'}</span>
      </span>
    );
  }
  if (delta.isNewlyActive && delta.scoreDelta > 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10.5px] font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
        <span>{compact ? 'جدید' : formatDigits(`+${delta.scoreDelta} (جدید)`, num)}</span>
      </span>
    );
  }
  if (delta.scoreDelta > 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10.5px] font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
        <span>{formatDigits(`+${delta.scoreDelta} رشد`, num)}</span>
      </span>
    );
  }
  if (delta.scoreDelta < 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10.5px] font-extrabold text-rose-500 tabular-nums">
        <ArrowDownRight className="h-3.5 w-3.5 shrink-0" />
        <span>{formatDigits(`${delta.scoreDelta} افت`, num)}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 text-[10.5px] font-bold text-[var(--text-muted)] tabular-nums">
      <Minus className="h-3 w-3" />
      <span>ثابت</span>
    </span>
  );
};

function getPaceTone(status: GoalPaceStatus): {color: string; icon: React.ReactNode} {
  switch (status) {
    case 'completed':
      return {color: 'text-emerald-600 dark:text-emerald-400', icon: <CheckCircle2 className="h-3.5 w-3.5" />};
    case 'ahead':
      return {color: 'text-emerald-600 dark:text-emerald-400', icon: <TrendingUp className="h-3.5 w-3.5" />};
    case 'on_track':
      return {color: 'text-sky-600 dark:text-sky-400', icon: <Target className="h-3.5 w-3.5" />};
    case 'behind':
      return {color: 'text-amber-600 dark:text-amber-300', icon: <AlertTriangle className="h-3.5 w-3.5" />};
    case 'overdue':
      return {color: 'text-rose-500', icon: <TrendingDown className="h-3.5 w-3.5" />};
    default:
      return {color: 'text-[var(--text-muted)]', icon: <Clock className="h-3.5 w-3.5" />};
  }
}

const ActivityMixSection: React.FC<{
  activity: ActivityBreakdown;
  accentColor: string;
  num: NumeralSystem;
}> = ({activity, accentColor, num}) => {
  const rows: Array<{label: string; value: string; sub?: string; count: number; color: string}> = [
    {
      label: 'کارهای روزانه',
      value: formatDigits(`${activity.tasksDone} از ${activity.tasksTotal}`, num),
      sub:
        activity.subtasksTotal > 0
          ? formatDigits(`زیرکار: ${activity.subtasksDone}/${activity.subtasksTotal}`, num)
          : undefined,
      count: activity.tasksDone,
      color: accentColor,
    },
    {
      label: 'روتین‌ها',
      value: formatDigits(`${activity.routinesDone} از ${activity.routinesScheduled}`, num),
      count: activity.routinesDone,
      color: '#6366f1',
    },
    {
      label: 'جلسات تمرکز',
      value: formatDurationPersian(activity.focusMinutes, num, true),
      sub:
        activity.focusSessions > 0
          ? formatDigits(`${activity.focusSessions} جلسه`, num)
          : undefined,
      count: activity.focusSessions,
      color: '#0ea5e9',
    },
    {
      label: 'چله‌های ۴۰ روزه',
      value: formatDigits(`${activity.chellesDone} روز`, num),
      count: activity.chellesDone,
      color: '#8b5cf6',
    },
    {
      label: 'برنامه ورزشی',
      value: formatDigits(`${activity.workoutsDone} جلسه`, num),
      sub:
        activity.workoutMinutes > 0
          ? formatDurationPersian(activity.workoutMinutes, num, true)
          : undefined,
      count: activity.workoutsDone,
      color: '#10b981',
    },
    {
      label: 'عادت‌های لحظه‌ای',
      value: formatDigits(`+${activity.habitsPos} / -${activity.habitsNeg}`, num),
      count: activity.habitsPos + activity.habitsNeg,
      color: activity.habitsNeg > activity.habitsPos ? '#f43f5e' : '#14b8a6',
    },
  ];

  const nonZero = rows.filter(
    (r) =>
      r.count > 0 ||
      (r.label === 'کارهای روزانه' && activity.tasksTotal > 0) ||
      (r.label === 'روتین‌ها' && activity.routinesScheduled > 0)
  );

  if (nonZero.length === 0) {
    return (
      <p className="text-xs text-[var(--text-muted)] py-2">
        در این بازه هنوز هیچ فعالیت متصلی ثبت نشده است.
      </p>
    );
  }

  return (
    <div className="divide-y divide-[var(--border-subtle)]">
      {nonZero.map((row) => (
        <div key={row.label} className="py-2 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{backgroundColor: row.color}}
            />
            <span className="font-bold text-[var(--text-primary)]">{row.label}</span>
          </div>
          <div className="flex items-center gap-1.5 text-[11.5px] tabular-nums shrink-0">
            {row.sub && <span className="text-[var(--text-muted)]">{row.sub} ·</span>}
            <span className="font-black text-[var(--text-primary)]">{row.value}</span>
          </div>
        </div>
      ))}
    </div>
  );
};

const ObstaclesBreakdownSection: React.FC<{
  missedTasksCount: number;
  missedReasons: MissedReasonStat[];
  postponedTasksCount: number;
  totalPostponeCount: number;
  carriedOverCount: number;
  highResistanceMissedCount: number;
  hardMissedCount: number;
  stuckExamples: StuckTaskExample[];
  showGoalTitle: boolean;
  num: NumeralSystem;
  onSelectGoal?: (goalId: string) => void;
}> = ({
  missedTasksCount,
  missedReasons,
  postponedTasksCount,
  totalPostponeCount,
  carriedOverCount,
  highResistanceMissedCount,
  hardMissedCount,
  stuckExamples,
  showGoalTitle,
  num,
  onSelectGoal,
}) => {
  const hasAny =
    missedTasksCount > 0 ||
    missedReasons.length > 0 ||
    postponedTasksCount > 0 ||
    carriedOverCount > 0;

  if (!hasAny) {
    return (
      <div className="py-5 text-center space-y-1">
        <CheckCircle2 className="h-7 w-7 text-emerald-500 mx-auto" />
        <p className="text-xs font-bold text-[var(--text-primary)]">
          مانع یا کار معوقی در این بازه ثبت نشده است
        </p>
        <p className="text-[11px] text-[var(--text-muted)]">
          هر وقت برای کارهای ناتمام دلیل ثبت کنی، الگوی موانع اینجا نمایش داده می‌شود.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Compact Obstacle KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
        <div className="p-2.5 rounded-xl glass-inset space-y-0.5">
          <div className="text-base font-black text-rose-500 tabular-nums">
            {formatDigits(missedTasksCount, num)}
          </div>
          <div className="text-[10px] font-bold text-[var(--text-muted)]">کار ناتمام</div>
        </div>
        <div className="p-2.5 rounded-xl glass-inset space-y-0.5">
          <div className="text-base font-black text-amber-500 tabular-nums">
            {formatDigits(postponedTasksCount, num)}
          </div>
          <div className="text-[10px] font-bold text-[var(--text-muted)]">
            {totalPostponeCount > postponedTasksCount
              ? formatDigits(`معوق (${totalPostponeCount} بار)`, num)
              : 'به‌تعویق‌افتاده'}
          </div>
        </div>
        <div className="p-2.5 rounded-xl glass-inset space-y-0.5">
          <div className="text-base font-black text-[var(--text-primary)] tabular-nums">
            {formatDigits(carriedOverCount, num)}
          </div>
          <div className="text-[10px] font-bold text-[var(--text-muted)]">انتقال از روز قبل</div>
        </div>
        <div className="p-2.5 rounded-xl glass-inset space-y-0.5">
          <div className="text-base font-black text-orange-500 tabular-nums">
            {formatDigits(highResistanceMissedCount + hardMissedCount, num)}
          </div>
          <div className="text-[10px] font-bold text-[var(--text-muted)]">سخت / مقاومت بالا</div>
        </div>
      </div>

      {/* Missed Reasons Frequency Bars */}
      {missedReasons.length > 0 ? (
        <div className="space-y-2.5">
          <div className="text-xs font-extrabold text-[var(--text-primary)]">
            دلایل انجام ندادن کارها
          </div>
          <div className="space-y-2">
            {missedReasons.slice(0, 7).map((item) => (
              <div key={item.reason} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11.5px]">
                  <span className="font-bold text-[var(--text-primary)] truncate">
                    {item.reason}
                  </span>
                  <span className="font-black text-rose-500 tabular-nums shrink-0">
                    {formatDigits(`${item.count} بار (${item.percent}٪)`, num)}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-rose-500/85"
                    style={{width: `${Math.max(4, item.percent)}%`}}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-[var(--text-muted)]">
          برای کارهای ناتمام این بخش هنوز دلیل مشخصی برچسب‌گذاری نشده است.
        </p>
      )}

      {/* Real Examples of Stuck / Unfinished Tasks */}
      {stuckExamples.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
          <div className="text-xs font-extrabold text-[var(--text-primary)]">
            نمونه کارهای ناتمام و پرتعویق ({formatDigits(stuckExamples.length, num)})
          </div>
          <div className="divide-y divide-[var(--border-subtle)] max-h-60 overflow-y-auto">
            {stuckExamples.slice(0, 10).map((ex) => {
              const metaParts: string[] = [formatShortPersianDate(ex.dateKey, num)];
              if (ex.postponeCount > 0) {
                metaParts.push(formatDigits(`${ex.postponeCount} بار تعویق`, num));
              }
              if (ex.carriedOver) metaParts.push('منتقل‌شده');
              if (ex.difficulty === 'hard') metaParts.push(DIFFICULTY_META.hard.shortLabel);
              if (ex.resistance === 'high') metaParts.push(RESISTANCE_META.high.shortLabel);

              return (
                <div key={`${ex.dateKey}-${ex.taskId}`} className="py-2 space-y-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--text-primary)] leading-snug break-words">
                      {ex.title}
                    </span>
                    {showGoalTitle && ex.goalTitle && onSelectGoal && (
                      <button
                        type="button"
                        onClick={() => onSelectGoal(ex.goalId)}
                        className="text-[10.5px] font-bold text-[var(--accent)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {ex.goalTitle}
                      </button>
                    )}
                  </div>
                  <div className="text-[10.5px] text-[var(--text-muted)] tabular-nums">
                    {metaParts.join(' · ')}
                  </div>
                  {ex.missedReasons.length > 0 && (
                    <div className="text-[10.5px] font-semibold text-rose-500">
                      دلیل: {ex.missedReasons.join('، ')}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

// --- Main Component ---

export const DimensionsGoalsAnalyticsView: React.FC<DimensionsGoalsAnalyticsViewProps> = ({
  todayKey,
  days,
  routines,
  gamification,
  settings,
  onOpenGoalsManager,
}) => {
  const num = settings.numeralSystem;
  const topRef = useRef<HTMLDivElement | null>(null);

  const [topMode, setTopMode] = useState<TopMode>('dimensions');
  const [timeframe, setTimeframe] = useState<AnalyticsTimeframe>('30d');
  const [drill, setDrill] = useState<DrillState>({level: 'overview'});
  const [showMethodInfo, setShowMethodInfo] = useState(false);

  // Overview controls
  const [radarMetric, setRadarMetric] = useState<RadarMetricId>('score');
  const [compareSubjective, setCompareSubjective] = useState(false);
  const [distMode, setDistMode] = useState<'energy' | 'time'>('energy');
  const [dimSort, setDimSort] = useState<DimSortKey>('score');

  // All-goals controls
  const [goalDimFilter, setGoalDimFilter] = useState<string>('all');
  const [goalStatusFilter, setGoalStatusFilter] = useState<GoalStatusFilter>('active');
  const [goalSort, setGoalSort] = useState<GoalSortKey>('score');

  // Drill-down trend metric
  const [trendMetric, setTrendMetric] = useState<TrendMetricId>('energy');

  // Android hardware back navigates drill-down step-by-step before leaving stats card
  useEffect(() => {
    if (drill.level === 'overview') return;
    return registerBackHandler(() => {
      setDrill((prev) => {
        if (prev.level === 'goal' && prev.fromDimId) {
          return {level: 'dimension', dimId: prev.fromDimId};
        }
        return {level: 'overview'};
      });
    });
  }, [drill.level]);

  const scrollToSectionTop = () => {
    topRef.current?.scrollIntoView({
      behavior: settings.performanceMode ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  const openDimension = (dimId: string) => {
    setDrill({level: 'dimension', dimId});
    scrollToSectionTop();
  };

  const openGoal = (goalId: string, fromDimId: string | null = null) => {
    setDrill({level: 'goal', goalId, fromDimId});
    scrollToSectionTop();
  };

  const availableMonths = useMemo(
    () =>
      getAvailableJalaliMonths(
        todayKey,
        days,
        gamification.focusSessions,
        gamification.monthlyReviews
      ),
    [todayKey, days, gamification.focusSessions, gamification.monthlyReviews]
  );

  const report = useMemo(
    () =>
      computeDimensionsAnalytics({
        todayKey,
        timeframe,
        dimensionsRaw: gamification.wheelDimensions,
        goals: gamification.goals,
        days,
        routines,
        chelles: gamification.chelles ?? [],
        workouts: gamification.workouts ?? [],
        habits: gamification.habits ?? [],
        focusSessions: gamification.focusSessions,
        monthlyReviews: gamification.monthlyReviews,
        numeralSystem: num,
      }),
    [
      todayKey,
      timeframe,
      gamification.wheelDimensions,
      gamification.goals,
      gamification.chelles,
      gamification.workouts,
      gamification.habits,
      gamification.focusSessions,
      gamification.monthlyReviews,
      days,
      routines,
      num,
    ]
  );

  // Auto-disable subjective overlay if selected month has no review
  const effectiveCompareSubjective = compareSubjective && report.hasSubjectiveComparison;

  const sortedDimensions = useMemo(() => {
    const list = [...report.dimensions];
    list.sort((a, b) => {
      if (dimSort === 'time') return b.effectiveMinutes - a.effectiveMinutes;
      if (dimSort === 'energy') return b.energyPoints - a.energyPoints;
      if (dimSort === 'completion') return b.completionRate - a.completionRate;
      if (dimSort === 'drop') {
        const da = a.delta.scoreDelta ?? 999;
        const db = b.delta.scoreDelta ?? 999;
        if (da !== db) return da - db;
        return a.score - b.score;
      }
      if (b.score !== a.score) return b.score - a.score;
      return b.energyPoints - a.energyPoints;
    });
    return list;
  }, [report.dimensions, dimSort]);

  const filteredSortedGoals = useMemo(() => {
    let list = [...report.allGoals];
    if (goalDimFilter !== 'all') {
      list = list.filter((g) => g.dimensionId === goalDimFilter);
    }
    if (goalStatusFilter === 'stagnant') {
      list = list.filter((g) => g.isStagnant);
    } else if (goalStatusFilter !== 'all') {
      list = list.filter((g) => g.goal.status === goalStatusFilter);
    }
    list.sort((a, b) => {
      if (goalSort === 'progress') return (b.progressPercent ?? -1) - (a.progressPercent ?? -1);
      if (goalSort === 'time') return b.effectiveMinutes - a.effectiveMinutes;
      if (goalSort === 'energy') return b.energyPoints - a.energyPoints;
      if (goalSort === 'completion') return b.completionRate - a.completionRate;
      if (goalSort === 'postpone') return b.totalPostponeCount - a.totalPostponeCount;
      if (goalSort === 'drop') {
        const da = a.delta.scoreDelta ?? 999;
        const db = b.delta.scoreDelta ?? 999;
        return da - db;
      }
      if (b.score !== a.score) return b.score - a.score;
      return b.energyPoints - a.energyPoints;
    });
    return list;
  }, [report.allGoals, goalDimFilter, goalStatusFilter, goalSort]);

  const activeDim: DimensionAnalyticsEntry | null = useMemo(() => {
    if (drill.level !== 'dimension') return null;
    return report.dimensions.find((d) => d.dimension.id === drill.dimId) ?? null;
  }, [drill, report.dimensions]);

  const activeGoal: GoalAnalyticsEntry | null = useMemo(() => {
    if (drill.level !== 'goal') return null;
    return report.allGoals.find((g) => g.goal.id === drill.goalId) ?? null;
  }, [drill, report.allGoals]);

  // Empty state if user has zero goals at all
  if (report.totalGoalsCount === 0) {
    return (
      <div ref={topRef} className="app-card p-7 text-center space-y-4">
        <Compass className="mx-auto h-10 w-10 text-[var(--accent)]" />
        <div className="space-y-1.5">
          <h3 className="text-base font-black text-[var(--text-primary)]">
            هنوز هدفی برای تحلیل ثبت نشده است
          </h3>
          <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto leading-relaxed">
            در بخش «مدیریت ← اهداف»، اهداف خود را زیرمجموعه ابعاد زندگی (مثل درسی، سلامت، کار و...) بساز و کارها، روتین‌ها یا جلسات تمرکزت را به آن‌ها وصل کن تا تحلیل واقعی وقت، انرژی، پیشرفت و موانع اینجا شکل بگیرد.
          </p>
        </div>
        {onOpenGoalsManager && (
          <button
            type="button"
            onClick={onOpenGoalsManager}
            className="min-h-[44px] px-5 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Target className="h-4 w-4" />
            <span>رفتن به مدیریت اهداف</span>
          </button>
        )}
      </div>
    );
  }

  // Timeframe bar shared across overview & drill-down views
  const renderTimeframeControls = () => {
    const presets: Array<{id: AnalyticsTimeframe; label: string}> = [
      {id: '7d', label: formatDigits('۷ روز', num)},
      {id: 'this_month', label: 'این ماه'},
      {id: '30d', label: formatDigits('۳۰ روز', num)},
      {id: '90d', label: formatDigits('۳ ماه', num)},
      {id: 'all', label: 'کل زمان'},
    ];
    const isMonthExplicit = timeframe.startsWith('month:');

    return (
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setTimeframe(p.id)}
            className={`min-h-[36px] px-2.5 app-control text-[11px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              timeframe === p.id
                ? 'btn-accent-grad'
                : 'glass-inset text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {p.label}
          </button>
        ))}

        {availableMonths.length > 0 && (
          <select
            value={isMonthExplicit ? timeframe.slice('month:'.length) : ''}
            onChange={(e) => {
              if (!e.target.value) setTimeframe('this_month');
              else setTimeframe(`month:${e.target.value}`);
            }}
            aria-label="انتخاب ماه شمسی"
            className={`min-h-[36px] px-2.5 app-control text-[11px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer ${
              isMonthExplicit
                ? 'bg-[var(--accent)]/18 border border-[var(--accent)] text-[var(--accent)]'
                : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            <option value="">انتخاب ماه…</option>
            {availableMonths.map((mk) => {
              const hasRev = Boolean(gamification.monthlyReviews?.[mk]);
              return (
                <option key={mk} value={mk}>
                  {formatJalaliMonthTitle(mk, num)}
                  {hasRev ? ' (دارای چرخ زندگی)' : ''}
                </option>
              );
            })}
          </select>
        )}
      </div>
    );
  };

  // ==================== LEVEL 3: GOAL DEEP-DIVE ====================
  if (drill.level === 'goal' && activeGoal) {
    const g = activeGoal.goal;
    const hMeta = GOAL_HORIZON_META[g.horizon];
    const paceTone = getPaceTone(activeGoal.paceStatus);
    const backLabel = drill.fromDimId
      ? `بازگشت به «${activeGoal.dimensionLabel}»`
      : 'بازگشت به همه اهداف';

    return (
      <div ref={topRef} className="space-y-3.5 pb-12">
        {/* Top Breadcrumb + Timeframe */}
        <section className="app-card p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() =>
                setDrill(
                  drill.fromDimId
                    ? {level: 'dimension', dimId: drill.fromDimId}
                    : {level: 'overview'}
                )
              }
              className="min-h-[36px] px-3 app-control glass-inset text-xs font-extrabold text-[var(--text-primary)] hover:border-[var(--accent)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span className="truncate max-w-[200px]">{backLabel}</span>
            </button>
            <span className="text-[11px] font-bold text-[var(--text-muted)] truncate">
              {report.window.label}
            </span>
          </div>
          {renderTimeframeControls()}
        </section>

        {/* Goal Header & Progress Card */}
        <section className="app-card p-4 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <span
                className="h-10 w-10 rounded-2xl flex items-center justify-center shrink-0"
                style={{backgroundColor: `${g.color}1e`, color: g.color}}
              >
                <AppIcon name={g.icon} className="h-5 w-5" />
              </span>
              <div className="min-w-0 space-y-0.5">
                <h3 className="text-base font-black text-[var(--text-primary)] leading-snug break-words">
                  {g.title}
                </h3>
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                  <button
                    type="button"
                    onClick={() => openDimension(activeGoal.dimensionId)}
                    className="font-extrabold hover:underline cursor-pointer"
                    style={{color: activeGoal.dimensionColor}}
                  >
                    {activeGoal.dimensionLabel}
                  </button>
                  <span aria-hidden="true">·</span>
                  <span>{hMeta.label}</span>
                  {g.targetDateKey && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        سررسید {formatShortPersianDate(g.targetDateKey, num)}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="text-left shrink-0 space-y-0.5">
              <div
                className="text-2xl font-black tabular-nums leading-none"
                style={{color: g.color}}
              >
                {formatDigits(activeGoal.score, num)}
              </div>
              <div className="text-[10px] font-bold text-[var(--text-muted)]">امتیاز از ۱۰۰</div>
            </div>
          </div>

          {/* Pace Status + Delta */}
          <div className="flex items-center justify-between gap-2 flex-wrap text-xs pt-1">
            <span className={`inline-flex items-center gap-1.5 font-extrabold ${paceTone.color}`}>
              {paceTone.icon}
              <span>{activeGoal.paceLabel}</span>
              {activeGoal.daysLeft !== null &&
                activeGoal.daysLeft >= 0 &&
                g.status === 'active' && (
                  <span className="text-[var(--text-muted)] font-semibold tabular-nums">
                    ({activeGoal.daysLeft === 0
                      ? 'امروز'
                      : formatDigits(`${activeGoal.daysLeft} روز مانده`, num)})
                  </span>
                )}
            </span>
            <DeltaText delta={activeGoal.delta} num={num} />
          </div>

          {/* Overall Goal Progress with Expected Pace Marker */}
          {activeGoal.progressPercent !== null && (
            <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[var(--text-secondary)]">
                  {formatDigits(activeGoal.progressLabel, num)}
                </span>
                <span className="font-black tabular-nums" style={{color: g.color}}>
                  {formatDigits(`${activeGoal.progressPercent}٪`, num)}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden relative">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${activeGoal.progressPercent}%`,
                    backgroundColor: g.status === 'completed' ? '#10b981' : g.color,
                  }}
                />
                {activeGoal.expectedPercent !== null &&
                  g.status === 'active' &&
                  activeGoal.expectedPercent > 0 &&
                  activeGoal.expectedPercent < 100 && (
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-[var(--text-primary)]/70"
                      style={{right: `${activeGoal.expectedPercent}%`}}
                      title={formatDigits(
                        `پیشرفت مورد انتظار تا امروز: ${activeGoal.expectedPercent}٪`,
                        num
                      )}
                    />
                  )}
              </div>
              {activeGoal.expectedPercent !== null && g.status === 'active' && (
                <div className="text-[10.5px] text-[var(--text-muted)] tabular-nums">
                  {formatDigits(
                    `خط شاخص روی نوار: پیشرفت مورد انتظار زمانی (${activeGoal.expectedPercent}٪)`,
                    num
                  )}
                </div>
              )}
            </div>
          )}

          {activeGoal.isStagnant && (
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-300 pt-1">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                {formatDigits(
                  `هدف راکد · ${activeGoal.daysSinceLastActivity} روز است هیچ تلاشی ثبت نشده`,
                  num
                )}
              </span>
            </div>
          )}
        </section>

        {/* 4 KPI Figures */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="app-card p-3.5 space-y-1">
            <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--text-muted)]">
              <Timer className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>وقت کل</span>
            </div>
            <div className="text-base font-black text-[var(--text-primary)] tabular-nums">
              {formatDurationPersian(activeGoal.effectiveMinutes, num, true)}
            </div>
            <div className="text-[10px] text-[var(--text-muted)] tabular-nums">
              {activeGoal.actualMinutes > 0 && activeGoal.scheduledMinutes > 0
                ? `${formatDurationPersian(activeGoal.actualMinutes, num, true)} واقعی · ${formatDurationPersian(activeGoal.scheduledMinutes, num, true)} بازه‌ای`
                : activeGoal.actualMinutes > 0
                ? 'تمرکز و ورزش واقعی'
                : activeGoal.scheduledMinutes > 0
                ? 'زمان‌بندی بازه‌ای'
                : 'بدون زمان ثبت‌شده'}
            </div>
          </div>

          <div className="app-card p-3.5 space-y-1">
            <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--text-muted)]">
              <Zap className="h-3.5 w-3.5 text-amber-500" />
              <span>انرژی تلاش</span>
            </div>
            <div className="text-base font-black text-[var(--text-primary)] tabular-nums">
              {formatDigits(activeGoal.energyPoints, num)}
            </div>
            <div className="text-[10px] text-[var(--text-muted)] tabular-nums">
              {activeGoal.delta.energyDeltaPercent !== null
                ? formatDigits(
                    `${activeGoal.delta.energyDeltaPercent >= 0 ? '+' : ''}${activeGoal.delta.energyDeltaPercent}٪ نسبت به قبل`,
                    num
                  )
                : formatDigits(`${activeGoal.xpEarned} XP`, num)}
            </div>
          </div>

          <div className="app-card p-3.5 space-y-1">
            <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--text-muted)]">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              <span>نرخ تکمیل</span>
            </div>
            <div className="text-base font-black text-[var(--text-primary)] tabular-nums">
              {activeGoal.hasScheduledWork
                ? formatDigits(`${activeGoal.completionRate}٪`, num)
                : '—'}
            </div>
            <div className="text-[10px] text-[var(--text-muted)] tabular-nums">
              {activeGoal.activity.subtasksTotal > 0
                ? formatDigits(
                    `زیرکار: ${activeGoal.activity.subtasksDone}/${activeGoal.activity.subtasksTotal}`,
                    num
                  )
                : formatDigits(
                    `${activeGoal.activity.tasksDone}/${activeGoal.activity.tasksTotal} کار`,
                    num
                  )}
            </div>
          </div>

          <div className="app-card p-3.5 space-y-1">
            <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--text-muted)]">
              <Flame className="h-3.5 w-3.5 text-orange-500" />
              <span>روزهای فعال</span>
            </div>
            <div className="text-base font-black text-[var(--text-primary)] tabular-nums">
              {formatDigits(`${activeGoal.activeDays} روز`, num)}
            </div>
            <div className="text-[10px] text-[var(--text-muted)] tabular-nums">
              {activeGoal.lastActivityDateKey
                ? `آخرین: ${formatShortPersianDate(activeGoal.lastActivityDateKey, num)}`
                : 'بدون تلاش'}
            </div>
          </div>
        </section>

        {/* Goal Trend Chart */}
        <section className="app-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h4 className="text-xs font-black text-[var(--text-primary)]">
              روند فعالیت در {report.window.label}
            </h4>
            <div className="flex items-center gap-1">
              {(
                [
                  {id: 'energy', label: 'انرژی'},
                  {id: 'minutes', label: 'وقت'},
                  {id: 'completed', label: 'تکمیل'},
                ] as Array<{id: TrendMetricId; label: string}>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTrendMetric(m.id)}
                  className={`min-h-[30px] px-2.5 rounded-lg text-[10.5px] font-extrabold cursor-pointer ${
                    trendMetric === m.id
                      ? 'btn-accent-grad'
                      : 'glass-inset text-[var(--text-muted)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <TrendAreaBarSvg
            buckets={activeGoal.trend}
            metric={trendMetric}
            accentColor={g.color}
            num={num}
          />
        </section>

        {/* Activity Mix */}
        <section className="app-card p-4 space-y-2">
          <h4 className="text-xs font-black text-[var(--text-primary)]">
            ترکیب فعالیت‌های این هدف
          </h4>
          <ActivityMixSection activity={activeGoal.activity} accentColor={g.color} num={num} />
        </section>

        {/* Obstacles for this exact goal */}
        <section className="app-card p-4 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-rose-500 shrink-0" />
            <h4 className="text-xs font-black text-[var(--text-primary)]">
              موانع و دلایل انجام ندادن کارهای این هدف
            </h4>
          </div>
          <ObstaclesBreakdownSection
            missedTasksCount={activeGoal.missedTasksCount}
            missedReasons={activeGoal.missedReasons}
            postponedTasksCount={activeGoal.postponedTasksCount}
            totalPostponeCount={activeGoal.totalPostponeCount}
            carriedOverCount={activeGoal.carriedOverCount}
            highResistanceMissedCount={activeGoal.highResistanceMissedCount}
            hardMissedCount={activeGoal.hardMissedCount}
            stuckExamples={activeGoal.stuckTaskExamples}
            showGoalTitle={false}
            num={num}
          />
        </section>
      </div>
    );
  }

  // ==================== LEVEL 2: DIMENSION DEEP-DIVE ====================
  if (drill.level === 'dimension' && activeDim) {
    const dim = activeDim.dimension;
    const scoreItems = [
      {label: 'نرخ تکمیل کار و روتین', weight: '۳۵٪', val: activeDim.scoreBreakdown.completion},
      {label: 'استمرار روزهای فعال', weight: '۲۵٪', val: activeDim.scoreBreakdown.consistency},
      {label: 'پیشرفت واقعی اهداف', weight: '۲۰٪', val: activeDim.scoreBreakdown.goalProgress},
      {label: 'حجم و حضور تلاش', weight: '۱۰٪', val: activeDim.scoreBreakdown.effortPresence},
      {label: 'تعادل عادت‌های مثبت/منفی', weight: '۱۰٪', val: activeDim.scoreBreakdown.habitBalance},
    ];

    return (
      <div ref={topRef} className="space-y-3.5 pb-12">
        {/* Breadcrumb + Timeframe */}
        <section className="app-card p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setDrill({level: 'overview'})}
              className="min-h-[36px] px-3 app-control glass-inset text-xs font-extrabold text-[var(--text-primary)] hover:border-[var(--accent)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>بازگشت به ابعاد</span>
            </button>
            <span className="text-[11px] font-bold text-[var(--text-muted)] truncate">
              {report.window.label}
            </span>
          </div>
          {renderTimeframeControls()}
        </section>

        {/* Dimension Header */}
        <section className="app-card p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <span
                className="h-11 w-11 rounded-2xl flex items-center justify-center shrink-0"
                style={{backgroundColor: `${dim.color}1e`, color: dim.color}}
              >
                <AppIcon name={getDimensionIcon(dim)} className="h-5.5 w-5.5" />
              </span>
              <div className="min-w-0 space-y-0.5">
                <h3 className="text-base font-black text-[var(--text-primary)] leading-snug">
                  {dim.label}
                </h3>
                <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  {formatDigits(`${activeDim.activeGoals} فعال`, num)}
                  {' · '}
                  {formatDigits(`${activeDim.completedGoals} تکمیل`, num)}
                  {activeDim.stagnantGoals > 0 && (
                    <span className="text-amber-600 dark:text-amber-300 font-bold">
                      {' · '}
                      {formatDigits(`${activeDim.stagnantGoals} راکد`, num)}
                    </span>
                  )}
                </div>
                <div className="pt-0.5">
                  <DeltaText delta={activeDim.delta} num={num} />
                  {report.window.prevLabel && activeDim.delta.hasComparison && (
                    <span className="text-[10.5px] text-[var(--text-muted)] mr-1.5">
                      نسبت به {report.window.prevLabel}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="text-left shrink-0">
              <div
                className="text-2xl font-black tabular-nums leading-none"
                style={{color: dim.color}}
              >
                {formatDigits(activeDim.score, num)}
              </div>
              <div className="text-[10px] font-bold text-[var(--text-muted)]">از ۱۰۰</div>
            </div>
          </div>

          {activeDim.subjectiveScore !== null && activeDim.subjectiveGap !== null && (
            <div className="pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[11px] flex-wrap">
              <span className="text-[var(--text-secondary)] font-bold">
                چرخ زندگی ذهنی ({report.pairedReviewLabel}):{' '}
                <strong className="text-amber-500 tabular-nums">
                  {formatDigits(`${activeDim.subjectiveScore} از ۱۰`, num)}
                </strong>
              </span>
              <span className="font-extrabold text-[var(--text-muted)] tabular-nums">
                {activeDim.subjectiveGap > 10
                  ? formatDigits(`رضایت ذهنی +${activeDim.subjectiveGap} بالاتر از تلاش ثبت‌شده`, num)
                  : activeDim.subjectiveGap < -10
                  ? formatDigits(`تلاش واقعی +${Math.abs(activeDim.subjectiveGap)} بالاتر از نمره ذهنی`, num)
                  : 'هماهنگ با تلاش واقعی'}
              </span>
            </div>
          )}
        </section>

        {/* 4 KPI Strip */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="app-card p-3.5 space-y-1">
            <div className="text-[11px] font-bold text-[var(--text-muted)]">نرخ تکمیل</div>
            <div className="text-lg font-black text-[var(--text-primary)] tabular-nums">
              {activeDim.hasScheduledWork
                ? formatDigits(`${activeDim.completionRate}٪`, num)
                : '—'}
            </div>
            <div className="text-[10px] text-[var(--text-muted)] tabular-nums">
              {activeDim.delta.completionDelta !== null
                ? formatDigits(
                    `${activeDim.delta.completionDelta >= 0 ? '+' : ''}${activeDim.delta.completionDelta}٪ تغییر`,
                    num
                  )
                : formatDigits(
                    `${activeDim.activity.tasksDone}/${activeDim.activity.tasksTotal} کار`,
                    num
                  )}
            </div>
          </div>

          <div className="app-card p-3.5 space-y-1">
            <div className="text-[11px] font-bold text-[var(--text-muted)]">وقت صرف‌شده</div>
            <div className="text-lg font-black text-[var(--text-primary)] tabular-nums">
              {formatDurationPersian(activeDim.effectiveMinutes, num, true)}
            </div>
            <div className="text-[10px] text-[var(--text-muted)] tabular-nums">
              {formatDigits(`سهم: ${activeDim.timeSharePercent}٪`, num)}
              {activeDim.actualMinutes > 0 && activeDim.scheduledMinutes > 0
                ? ` · ${formatDurationPersian(activeDim.actualMinutes, num, true)} واقعی`
                : ''}
            </div>
          </div>

          <div className="app-card p-3.5 space-y-1">
            <div className="text-[11px] font-bold text-[var(--text-muted)]">انرژی مصرفی</div>
            <div className="text-lg font-black text-[var(--text-primary)] tabular-nums">
              {formatDigits(activeDim.energyPoints, num)}
            </div>
            <div className="text-[10px] text-[var(--text-muted)] tabular-nums">
              {formatDigits(`سهم: ${activeDim.energySharePercent}٪`, num)}
              {activeDim.delta.energyDeltaPercent !== null
                ? formatDigits(
                    ` · ${activeDim.delta.energyDeltaPercent >= 0 ? '+' : ''}${activeDim.delta.energyDeltaPercent}٪`,
                    num
                  )
                : ''}
            </div>
          </div>

          <div className="app-card p-3.5 space-y-1">
            <div className="text-[11px] font-bold text-[var(--text-muted)]">روزهای فعال</div>
            <div className="text-lg font-black text-[var(--text-primary)] tabular-nums">
              {formatDigits(`${activeDim.activeDays} روز`, num)}
            </div>
            <div className="text-[10px] text-[var(--text-muted)] tabular-nums">
              {formatDigits(`از ${report.window.totalDays} روز بازه`, num)}
            </div>
          </div>
        </section>

        {/* Trend Over Time */}
        <section className="app-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h4 className="text-xs font-black text-[var(--text-primary)]">
              روند پیشرفت و پسرفت بُعد
            </h4>
            <div className="flex items-center gap-1">
              {(
                [
                  {id: 'energy', label: 'انرژی'},
                  {id: 'minutes', label: 'وقت'},
                  {id: 'completed', label: 'تکمیل'},
                ] as Array<{id: TrendMetricId; label: string}>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTrendMetric(m.id)}
                  className={`min-h-[30px] px-2.5 rounded-lg text-[10.5px] font-extrabold cursor-pointer ${
                    trendMetric === m.id
                      ? 'btn-accent-grad'
                      : 'glass-inset text-[var(--text-muted)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <TrendAreaBarSvg
            buckets={activeDim.trend}
            metric={trendMetric}
            accentColor={dim.color}
            num={num}
          />
        </section>

        {/* Goals Inside This Dimension */}
        <section className="app-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-black text-[var(--text-primary)]">
              عملکرد اهداف این بُعد ({formatDigits(activeDim.goals.length, num)})
            </h4>
            {activeDim.avgGoalProgress !== null && (
              <span className="text-[11px] font-extrabold tabular-nums" style={{color: dim.color}}>
                {formatDigits(`میانگین پیشرفت: ${activeDim.avgGoalProgress}٪`, num)}
              </span>
            )}
          </div>

          {/* Best / Weakest / Stagnant Quick Callouts */}
          {(activeDim.bestGoal || activeDim.weakestGoal || activeDim.mostStagnantGoal) && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {activeDim.bestGoal && (
                <button
                  type="button"
                  onClick={() => openGoal(activeDim.bestGoal!.goal.id, dim.id)}
                  className="p-2.5 rounded-xl glass-inset text-right space-y-0.5 hover:border-emerald-500/50 cursor-pointer"
                >
                  <div className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400">
                    <Trophy className="h-3 w-3" />
                    <span>بهترین هدف</span>
                  </div>
                  <div className="text-xs font-black text-[var(--text-primary)] truncate">
                    {activeDim.bestGoal.goal.title}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)] tabular-nums">
                    {formatDigits(`امتیاز ${activeDim.bestGoal.score}`, num)}
                  </div>
                </button>
              )}
              {activeDim.weakestGoal && (
                <button
                  type="button"
                  onClick={() => openGoal(activeDim.weakestGoal!.goal.id, dim.id)}
                  className="p-2.5 rounded-xl glass-inset text-right space-y-0.5 hover:border-rose-500/50 cursor-pointer"
                >
                  <div className="inline-flex items-center gap-1 text-[10px] font-extrabold text-rose-500">
                    <TrendingDown className="h-3 w-3" />
                    <span>نیازمند توجه بیشتر</span>
                  </div>
                  <div className="text-xs font-black text-[var(--text-primary)] truncate">
                    {activeDim.weakestGoal.goal.title}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)] tabular-nums">
                    {formatDigits(`امتیاز ${activeDim.weakestGoal.score}`, num)}
                  </div>
                </button>
              )}
              {activeDim.mostStagnantGoal && (
                <button
                  type="button"
                  onClick={() => openGoal(activeDim.mostStagnantGoal!.goal.id, dim.id)}
                  className="p-2.5 rounded-xl glass-inset text-right space-y-0.5 hover:border-amber-500/50 cursor-pointer"
                >
                  <div className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-600 dark:text-amber-300">
                    <AlertTriangle className="h-3 w-3" />
                    <span>راکدترین هدف</span>
                  </div>
                  <div className="text-xs font-black text-[var(--text-primary)] truncate">
                    {activeDim.mostStagnantGoal.goal.title}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)] tabular-nums">
                    {formatDigits(`${activeDim.mostStagnantGoal.daysSinceLastActivity} روز بی‌تحرک`, num)}
                  </div>
                </button>
              )}
            </div>
          )}

          {activeDim.goals.length === 0 ? (
            <div className="py-5 text-center space-y-2.5">
              <p className="text-xs text-[var(--text-muted)]">
                هنوز هدفی به این بُعد وصل نشده است.
              </p>
              {onOpenGoalsManager && (
                <button
                  type="button"
                  onClick={onOpenGoalsManager}
                  className="min-h-[38px] px-4 app-control glass-inset text-xs font-extrabold text-[var(--accent)] cursor-pointer"
                >
                  ساخت هدف در بخش مدیریت
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {activeDim.goals.map((ge) => (
                <button
                  key={ge.goal.id}
                  type="button"
                  onClick={() => openGoal(ge.goal.id, dim.id)}
                  className="w-full py-3 flex items-start justify-between gap-2.5 text-right cursor-pointer hover:bg-[var(--bg-surface)]/35 rounded-xl px-1.5 transition-colors"
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <AppIcon
                      name={ge.goal.icon}
                      className="h-4.5 w-4.5 shrink-0 mt-0.5"
                      style={{color: ge.goal.color}}
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-black text-[var(--text-primary)] truncate">
                          {ge.goal.title}
                        </span>
                        {ge.goal.status === 'completed' && (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                        )}
                        {ge.isStagnant && (
                          <span className="text-[10px] font-bold text-amber-600 dark:text-amber-300">
                            · راکد ({formatDigits(`${ge.daysSinceLastActivity} روز`, num)})
                          </span>
                        )}
                      </div>

                      {ge.progressPercent !== null && (
                        <div className="h-1.5 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${ge.progressPercent}%`,
                              backgroundColor:
                                ge.goal.status === 'completed' ? '#10b981' : ge.goal.color,
                            }}
                          />
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-[var(--text-muted)] tabular-nums">
                        {ge.progressPercent !== null && (
                          <span>پیشرفت {formatDigits(`${ge.progressPercent}٪`, num)}</span>
                        )}
                        {ge.hasScheduledWork && (
                          <span>تکمیل {formatDigits(`${ge.completionRate}٪`, num)}</span>
                        )}
                        <span>{formatDurationPersian(ge.effectiveMinutes, num, true)}</span>
                        <span>{formatDigits(`${ge.energyPoints} انرژی`, num)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="text-left">
                      <div
                        className="text-sm font-black tabular-nums leading-tight"
                        style={{color: ge.goal.color}}
                      >
                        {formatDigits(ge.score, num)}
                      </div>
                      <DeltaText delta={ge.delta} num={num} compact />
                    </div>
                    <ChevronLeft className="h-4 w-4 text-[var(--text-muted)]" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Dimension Obstacles */}
        <section className="app-card p-4 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-rose-500 shrink-0" />
            <h4 className="text-xs font-black text-[var(--text-primary)]">
              موانع و دلایل انجام ندادن کارها در این بُعد
            </h4>
          </div>
          <ObstaclesBreakdownSection
            missedTasksCount={activeDim.missedTasksCount}
            missedReasons={activeDim.missedReasons}
            postponedTasksCount={activeDim.postponedTasksCount}
            totalPostponeCount={activeDim.totalPostponeCount}
            carriedOverCount={activeDim.carriedOverCount}
            highResistanceMissedCount={activeDim.highResistanceMissedCount}
            hardMissedCount={activeDim.hardMissedCount}
            stuckExamples={activeDim.stuckTaskExamples}
            showGoalTitle={true}
            num={num}
            onSelectGoal={(gid) => openGoal(gid, dim.id)}
          />
        </section>

        {/* Activity Mix & Transparent Score Breakdown */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <section className="app-card p-4 space-y-2">
            <h4 className="text-xs font-black text-[var(--text-primary)]">
              ترکیب فعالیت‌های این بُعد
            </h4>
            <ActivityMixSection activity={activeDim.activity} accentColor={dim.color} num={num} />
          </section>

          <section className="app-card p-4 space-y-2.5">
            <h4 className="text-xs font-black text-[var(--text-primary)]">
              اجزای امتیاز عملکرد ({formatDigits(`${activeDim.score}/۱۰۰`, num)})
            </h4>
            <div className="space-y-2">
              {scoreItems.map((it) => (
                <div key={it.label} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-[var(--text-secondary)]">
                      {it.label}{' '}
                      <span className="text-[10px] text-[var(--text-muted)]">
                        ({formatDigits(it.weight, num)})
                      </span>
                    </span>
                    <span className="font-black text-[var(--text-primary)] tabular-nums">
                      {formatDigits(`${it.val}٪`, num)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{width: `${it.val}%`, backgroundColor: dim.color}}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    );
  }

  // ==================== LEVEL 1: OVERVIEW (DIMENSIONS / ALL GOALS) ====================
  return (
    <div ref={topRef} className="space-y-3.5 pb-12">
      {/* Top Toolbar: Dimensions vs All Goals + Timeframe + Methodology Info */}
      <section className="app-card p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl glass-inset border border-[var(--border-subtle)] flex-1">
            <button
              type="button"
              onClick={() => setTopMode('dimensions')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
                topMode === 'dimensions'
                  ? 'btn-accent-grad'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              ابعاد زندگی ({formatDigits(report.dimensions.length, num)})
            </button>
            <button
              type="button"
              onClick={() => setTopMode('goals')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
                topMode === 'goals'
                  ? 'btn-accent-grad'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              همه اهداف ({formatDigits(report.allGoals.length, num)})
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowMethodInfo((v) => !v)}
            aria-label="راهنمای نحوه محاسبه"
            title="نحوه محاسبه وقت، انرژی و امتیاز"
            className={`h-[44px] w-[44px] rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
              showMethodInfo
                ? 'bg-[var(--accent)]/18 border border-[var(--accent)] text-[var(--accent)]'
                : 'glass-inset border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Info className="h-4.5 w-4.5" />
          </button>
        </div>

        {renderTimeframeControls()}

        {showMethodInfo && (
          <div className="p-3 rounded-2xl glass-inset border border-[var(--border-subtle)] space-y-2 text-[11px] leading-relaxed">
            <div className="font-black text-[var(--text-primary)]">
              شاخص‌ها چگونه محاسبه می‌شوند؟
            </div>
            {ANALYTICS_METHODOLOGY_NOTES.map((note) => (
              <div key={note.title} className="space-y-0.5">
                <div className="font-extrabold text-[var(--accent)]">{note.title}</div>
                <p className="text-[var(--text-secondary)]">{formatDigits(note.desc, num)}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Notice when legacy uncategorized goals exist */}
      {report.uncategorizedGoalsCount > 0 && (
        <div className="app-card p-3 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0 text-[11.5px] text-[var(--text-secondary)]">
            <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
            <span className="font-bold leading-snug">
              {formatDigits(
                `${report.uncategorizedGoalsCount} هدف قدیمی بدون بُعد در دسته «دسته‌بندی‌نشده» نمایش داده می‌شود.`,
                num
              )}
            </span>
          </div>
          {onOpenGoalsManager && (
            <button
              type="button"
              onClick={onOpenGoalsManager}
              className="min-h-[34px] px-2.5 app-control glass-inset text-[11px] font-extrabold text-[var(--accent)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              تخصیص بُعد
            </button>
          )}
        </div>
      )}

      {topMode === 'dimensions' ? (
        <>
          {/* 1. Four Quick Summary Highlight Cards */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              disabled={!report.strongestDim}
              onClick={() =>
                report.strongestDim && openDimension(report.strongestDim.dimension.id)
              }
              className="app-card p-3.5 text-right space-y-1 cursor-pointer disabled:cursor-default hover:border-[var(--accent)] transition-colors"
            >
              <div className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-emerald-600 dark:text-emerald-400">
                <Trophy className="h-3.5 w-3.5 shrink-0" />
                <span>قوی‌ترین بُعد</span>
              </div>
              <div className="text-xs font-black text-[var(--text-primary)] truncate">
                {report.strongestDim ? report.strongestDim.dimension.label : '—'}
              </div>
              <div className="text-[10.5px] text-[var(--text-muted)] tabular-nums">
                {report.strongestDim
                  ? formatDigits(`امتیاز ${report.strongestDim.score} از ۱۰۰`, num)
                  : 'بدون فعالیت'}
              </div>
            </button>

            <button
              type="button"
              disabled={!report.mostNeglectedDim}
              onClick={() =>
                report.mostNeglectedDim && openDimension(report.mostNeglectedDim.dimension.id)
              }
              className="app-card p-3.5 text-right space-y-1 cursor-pointer disabled:cursor-default hover:border-[var(--accent)] transition-colors"
            >
              <div className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-amber-600 dark:text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>مغفول‌ترین بُعد</span>
              </div>
              <div className="text-xs font-black text-[var(--text-primary)] truncate">
                {report.mostNeglectedDim ? report.mostNeglectedDim.dimension.label : '—'}
              </div>
              <div className="text-[10.5px] text-[var(--text-muted)] tabular-nums">
                {report.mostNeglectedDim
                  ? formatDigits(
                      `${report.mostNeglectedDim.energyPoints} انرژی · ${report.mostNeglectedDim.activeGoals} فعال`,
                      num
                    )
                  : '—'}
              </div>
            </button>

            <button
              type="button"
              disabled={!report.mostImprovedDim}
              onClick={() =>
                report.mostImprovedDim && openDimension(report.mostImprovedDim.dimension.id)
              }
              className="app-card p-3.5 text-right space-y-1 cursor-pointer disabled:cursor-default hover:border-[var(--accent)] transition-colors"
            >
              <div className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-sky-600 dark:text-sky-400">
                <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                <span>بیشترین پیشرفت</span>
              </div>
              <div className="text-xs font-black text-[var(--text-primary)] truncate">
                {report.mostImprovedDim ? report.mostImprovedDim.dimension.label : '—'}
              </div>
              <div className="text-[10.5px] text-emerald-600 dark:text-emerald-400 font-bold tabular-nums">
                {report.mostImprovedDim && report.mostImprovedDim.delta.scoreDelta !== null
                  ? formatDigits(`+${report.mostImprovedDim.delta.scoreDelta} امتیاز`, num)
                  : report.window.prevLabel
                  ? 'رشدی ثبت نشده'
                  : 'بازه کل زمان'}
              </div>
            </button>

            <button
              type="button"
              disabled={!report.mostDeclinedDim}
              onClick={() =>
                report.mostDeclinedDim && openDimension(report.mostDeclinedDim.dimension.id)
              }
              className="app-card p-3.5 text-right space-y-1 cursor-pointer disabled:cursor-default hover:border-[var(--accent)] transition-colors"
            >
              <div className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-rose-500">
                <TrendingDown className="h-3.5 w-3.5 shrink-0" />
                <span>بیشترین افت</span>
              </div>
              <div className="text-xs font-black text-[var(--text-primary)] truncate">
                {report.mostDeclinedDim ? report.mostDeclinedDim.dimension.label : '—'}
              </div>
              <div className="text-[10.5px] text-rose-500 font-bold tabular-nums">
                {report.mostDeclinedDim && report.mostDeclinedDim.delta.scoreDelta !== null
                  ? formatDigits(`${report.mostDeclinedDim.delta.scoreDelta} امتیاز`, num)
                  : report.window.prevLabel
                  ? 'افتی ثبت نشده'
                  : 'بازه کل زمان'}
              </div>
            </button>
          </section>

          {/* 2. Hero Real Balance Radar Chart */}
          <section className="app-card p-4 space-y-3">
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <div className="space-y-0.5">
                <h3 className="text-sm font-black text-[var(--text-primary)]">
                  تعادل واقعی ابعاد زندگی
                </h3>
                <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  {report.window.label} · میانگین امتیاز ابعاد:{' '}
                  <strong className="text-[var(--accent)]">
                    {formatDigits(`${report.overallScore}/۱۰۰`, num)}
                  </strong>
                </p>
              </div>

              {report.hasSubjectiveComparison && (
                <button
                  type="button"
                  onClick={() => {
                    const next = !compareSubjective;
                    setCompareSubjective(next);
                    if (next) setRadarMetric('score');
                  }}
                  className={`min-h-[34px] px-2.5 app-control text-[10.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    effectiveCompareSubjective
                      ? 'bg-amber-500/18 border border-amber-500 text-amber-600 dark:text-amber-300'
                      : 'glass-inset text-[var(--text-secondary)]'
                  }`}
                >
                  <Compass className="h-3.5 w-3.5 shrink-0" />
                  <span>مقایسه با چرخ ذهنی</span>
                </button>
              )}
            </div>

            {/* Radar Metric Switcher */}
            <div className="grid grid-cols-4 gap-1 p-0.5 rounded-xl glass-inset border border-[var(--border-subtle)]">
              {(
                [
                  {id: 'score', label: 'امتیاز'},
                  {id: 'energy', label: 'سهم انرژی'},
                  {id: 'time', label: 'سهم وقت'},
                  {id: 'completion', label: 'تکمیل'},
                ] as Array<{id: RadarMetricId; label: string}>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setRadarMetric(m.id);
                    if (m.id !== 'score' && compareSubjective) {
                      setCompareSubjective(false);
                    }
                  }}
                  className={`min-h-[34px] px-1.5 rounded-lg text-[10.5px] font-extrabold cursor-pointer whitespace-nowrap transition-colors ${
                    radarMetric === m.id
                      ? 'btn-accent-grad'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <RealBalanceRadarSvg
              dimensions={report.dimensions}
              metric={radarMetric}
              showSubjective={effectiveCompareSubjective}
              pairedReviewLabel={report.pairedReviewLabel}
              num={num}
              onSelectDimension={openDimension}
            />
          </section>

          {/* 3. Time & Energy Distribution */}
          <section className="app-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="space-y-0.5">
                <h3 className="text-sm font-black text-[var(--text-primary)]">
                  توزیع وقت و انرژی بین ابعاد
                </h3>
                <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  {distMode === 'energy'
                    ? formatDigits(`مجموع انرژی اهداف: ${report.totalDimensionEnergy}`, num)
                    : `${formatDurationPersian(report.totalDimensionEffectiveMinutes, num, true)} کل${
                        report.totalDimensionActualMinutes > 0 &&
                        report.totalDimensionScheduledMinutes > 0
                          ? ` (${formatDurationPersian(report.totalDimensionActualMinutes, num, true)} واقعی · ${formatDurationPersian(report.totalDimensionScheduledMinutes, num, true)} بازه‌ای)`
                          : ''
                      }`}
                </p>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setDistMode('energy')}
                  className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                    distMode === 'energy'
                      ? 'btn-accent-grad'
                      : 'glass-inset text-[var(--text-muted)]'
                  }`}
                >
                  انرژی
                </button>
                <button
                  type="button"
                  onClick={() => setDistMode('time')}
                  className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                    distMode === 'time'
                      ? 'btn-accent-grad'
                      : 'glass-inset text-[var(--text-muted)]'
                  }`}
                >
                  وقت
                </button>
              </div>
            </div>

            <TimeEnergyDistributionBar
              dimensions={report.dimensions}
              mode={distMode}
              num={num}
              onSelectDimension={openDimension}
            />
          </section>

          {/* 4. Smart Offline Text Insights */}
          {report.insights.length > 0 && (
            <section className="app-card p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-black text-[var(--text-primary)]">
                <Lightbulb className="h-4 w-4 text-amber-500 shrink-0" />
                <span>خلاصه تحلیلی این بازه</span>
              </div>
              <ul className="divide-y divide-[var(--border-subtle)]">
                {report.insights.map((ins) => (
                  <li
                    key={ins.id}
                    className="py-2 first:pt-0.5 last:pb-0 flex items-start gap-2 text-xs leading-relaxed text-[var(--text-secondary)]"
                  >
                    {ins.tone === 'positive' ? (
                      <TrendingUp className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-1" />
                    ) : ins.tone === 'warning' ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-1" />
                    ) : (
                      <Info className="h-3.5 w-3.5 text-[var(--accent)] shrink-0 mt-1" />
                    )}
                    <span>{ins.text}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* 5. Ranked Dimension Cards */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 px-0.5 flex-wrap">
              <h3 className="text-sm font-black text-[var(--text-primary)]">
                بررسی جداگانه ابعاد
              </h3>
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {(
                  [
                    {id: 'score', label: 'امتیاز'},
                    {id: 'energy', label: 'انرژی'},
                    {id: 'time', label: 'وقت'},
                    {id: 'completion', label: 'تکمیل'},
                    {id: 'drop', label: 'بیشترین افت'},
                  ] as Array<{id: DimSortKey; label: string}>
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setDimSort(s.id)}
                    className={`min-h-[30px] px-2 rounded-lg text-[10.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                      dimSort === s.id
                        ? 'bg-[var(--accent)]/16 text-[var(--accent)] border border-[var(--accent)]/50'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {sortedDimensions.map((d) => (
                <button
                  key={d.dimension.id}
                  type="button"
                  onClick={() => openDimension(d.dimension.id)}
                  className="w-full app-card p-4 text-right space-y-3 hover:border-[var(--accent)] transition-colors cursor-pointer"
                >
                  {/* Header */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <span
                        className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                        style={{
                          backgroundColor: `${d.dimension.color}1e`,
                          color: d.dimension.color,
                        }}
                      >
                        <AppIcon name={getDimensionIcon(d.dimension)} className="h-4.5 w-4.5" />
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-sm font-black text-[var(--text-primary)] truncate">
                          {d.dimension.label}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                          {d.totalGoals === 0
                            ? 'بدون هدف متصل'
                            : formatDigits(
                                `${d.activeGoals} فعال · ${d.completedGoals} تکمیل${
                                  d.stagnantGoals > 0 ? ` · ${d.stagnantGoals} راکد` : ''
                                }`,
                                num
                              )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="text-left space-y-0.5">
                        <div
                          className="text-lg font-black tabular-nums leading-none"
                          style={{color: d.dimension.color}}
                        >
                          {formatDigits(d.score, num)}
                        </div>
                        <DeltaText delta={d.delta} num={num} compact />
                      </div>
                      <ChevronLeft className="h-4 w-4 text-[var(--text-muted)]" />
                    </div>
                  </div>

                  {/* Performance bar */}
                  <div className="h-1.5 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${d.score}%`,
                        backgroundColor: d.dimension.color,
                      }}
                    />
                  </div>

                  {/* 3 Tabular Metrics */}
                  <div className="grid grid-cols-3 gap-2 text-center pt-1">
                    <div>
                      <div className="text-xs font-black text-[var(--text-primary)] tabular-nums">
                        {formatDurationPersian(d.effectiveMinutes, num, true)}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)] tabular-nums">
                        وقت ({formatDigits(`${d.timeSharePercent}٪`, num)})
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-black text-[var(--text-primary)] tabular-nums">
                        {formatDigits(d.energyPoints, num)}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)] tabular-nums">
                        انرژی ({formatDigits(`${d.energySharePercent}٪`, num)})
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-black text-[var(--text-primary)] tabular-nums">
                        {d.hasScheduledWork
                          ? formatDigits(`${d.completionRate}٪`, num)
                          : '—'}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">نرخ تکمیل</div>
                    </div>
                  </div>

                  {/* Top Missed Reason if any */}
                  {d.topMissedReason && (
                    <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[var(--text-muted)] shrink-0">اصلی‌ترین مانع:</span>
                      <span className="font-bold text-rose-500 truncate">
                        {d.topMissedReason.reason}{' '}
                        <span className="tabular-nums">
                          ({formatDigits(`${d.topMissedReason.count} بار`, num)})
                        </span>
                      </span>
                    </div>
                  )}
                </button>
              ))}
            </div>
          </section>

          {/* 6. Transparency Card: Unlinked Activities */}
          {(report.unlinked.energyPoints > 0 ||
            report.unlinked.tasksTotal > 0 ||
            report.unlinked.effectiveMinutes > 0) && (
            <section className="app-card p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--text-primary)]">
                  <Repeat className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                  <span>فعالیت‌های متصل‌نشده به هیچ هدفی</span>
                </div>
                <span className="text-[11px] font-black text-[var(--text-secondary)] tabular-nums">
                  {formatDigits(`${report.unlinked.energyShareOfTotalPercent}٪ انرژی کل`, num)}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[var(--text-muted)] tabular-nums">
                <span>
                  وقت: {formatDurationPersian(report.unlinked.effectiveMinutes, num, true)} (
                  {formatDigits(`${report.unlinked.timeShareOfTotalPercent}٪`, num)})
                </span>
                <span aria-hidden="true">·</span>
                <span>انرژی: {formatDigits(report.unlinked.energyPoints, num)}</span>
                <span aria-hidden="true">·</span>
                <span>
                  کارها:{' '}
                  {formatDigits(
                    `${report.unlinked.tasksCompleted}/${report.unlinked.tasksTotal}`,
                    num
                  )}
                </span>
              </div>
              <p className="text-[10.5px] text-[var(--text-muted)] leading-relaxed">
                این فعالیت‌ها در امتیاز ابعاد محاسبه نشده‌اند تا سهم واقعی هر هدف شفاف بماند.
              </p>
            </section>
          )}
        </>
      ) : (
        /* ==================== ALL GOALS COMPARISON VIEW ==================== */
        <section className="space-y-3">
          {/* Status & Dimension Filters */}
          <div className="app-card p-3.5 space-y-2.5">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {(
                [
                  {id: 'active', label: 'فعال'},
                  {id: 'stagnant', label: 'راکد (+۷ روز)'},
                  {id: 'completed', label: 'تکمیل‌شده'},
                  {id: 'archived', label: 'بایگانی'},
                  {id: 'all', label: 'همه'},
                ] as Array<{id: GoalStatusFilter; label: string}>
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setGoalStatusFilter(st.id)}
                  className={`min-h-[34px] px-2.5 app-control text-[11px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer ${
                    goalStatusFilter === st.id
                      ? 'btn-accent-grad'
                      : 'glass-inset text-[var(--text-secondary)]'
                  }`}
                >
                  {formatDigits(st.label, num)}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={goalDimFilter}
                onChange={(e) => setGoalDimFilter(e.target.value)}
                aria-label="فیلتر بر اساس بُعد"
                className="min-h-[38px] px-2.5 app-control bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-bold text-[var(--text-primary)]"
              >
                <option value="all">همه ابعاد زندگی</option>
                {report.dimensions.map((d) => (
                  <option key={d.dimension.id} value={d.dimension.id}>
                    {d.dimension.label} ({formatDigits(d.totalGoals, num)})
                  </option>
                ))}
              </select>

              <select
                value={goalSort}
                onChange={(e) => setGoalSort(e.target.value as GoalSortKey)}
                aria-label="مرتب‌سازی اهداف"
                className="min-h-[38px] px-2.5 app-control bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-bold text-[var(--text-primary)]"
              >
                <option value="score">مرتب‌سازی: امتیاز عملکرد</option>
                <option value="progress">مرتب‌سازی: درصد پیشرفت</option>
                <option value="energy">مرتب‌سازی: انرژی تلاش</option>
                <option value="time">مرتب‌سازی: وقت صرف‌شده</option>
                <option value="completion">مرتب‌سازی: نرخ تکمیل</option>
                <option value="drop">مرتب‌سازی: بیشترین افت</option>
                <option value="postpone">مرتب‌سازی: بیشترین تعویق</option>
              </select>
            </div>
          </div>

          {filteredSortedGoals.length === 0 ? (
            <div className="app-card p-6 text-center space-y-2">
              <p className="text-xs font-bold text-[var(--text-primary)]">
                هدفی با این فیلتر پیدا نشد
              </p>
              <button
                type="button"
                onClick={() => {
                  setGoalDimFilter('all');
                  setGoalStatusFilter('all');
                }}
                className="min-h-[36px] px-4 app-control glass-inset text-xs font-bold text-[var(--accent)] cursor-pointer"
              >
                پاک کردن فیلترها
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredSortedGoals.map((ge) => {
                const paceTone = getPaceTone(ge.paceStatus);
                return (
                  <button
                    key={ge.goal.id}
                    type="button"
                    onClick={() => openGoal(ge.goal.id, null)}
                    className="w-full app-card p-4 text-right space-y-2.5 hover:border-[var(--accent)] transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <AppIcon
                          name={ge.goal.icon}
                          className="h-5 w-5 shrink-0 mt-0.5"
                          style={{color: ge.goal.color}}
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-sm font-black text-[var(--text-primary)] truncate">
                            {ge.goal.title}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                            <span
                              className="font-extrabold"
                              style={{
                                color:
                                  ge.dimensionId === UNCATEGORIZED_DIM_ID
                                    ? 'var(--text-muted)'
                                    : ge.dimensionColor,
                              }}
                            >
                              {ge.dimensionLabel}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className={`inline-flex items-center gap-1 font-bold ${paceTone.color}`}>
                              {ge.paceLabel}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="text-left">
                          <div
                            className="text-base font-black tabular-nums leading-tight"
                            style={{color: ge.goal.color}}
                          >
                            {formatDigits(ge.score, num)}
                          </div>
                          <DeltaText delta={ge.delta} num={num} compact />
                        </div>
                        <ChevronLeft className="h-4 w-4 text-[var(--text-muted)]" />
                      </div>
                    </div>

                    {ge.progressPercent !== null && (
                      <div className="h-1.5 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${ge.progressPercent}%`,
                            backgroundColor:
                              ge.goal.status === 'completed' ? '#10b981' : ge.goal.color,
                          }}
                        />
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--text-muted)] tabular-nums">
                      {ge.progressPercent !== null && (
                        <span>پیشرفت {formatDigits(`${ge.progressPercent}٪`, num)}</span>
                      )}
                      <span>{formatDurationPersian(ge.effectiveMinutes, num, true)}</span>
                      <span>{formatDigits(`${ge.energyPoints} انرژی`, num)}</span>
                      {ge.hasScheduledWork && (
                        <span>تکمیل {formatDigits(`${ge.completionRate}٪`, num)}</span>
                      )}
                      {ge.topMissedReason && (
                        <span className="text-rose-500 font-semibold truncate max-w-full">
                          مانع: {ge.topMissedReason.reason}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
