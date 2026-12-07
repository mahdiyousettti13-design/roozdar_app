import React, {useMemo} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  AlertCircle,
  Award,
  ChevronDown,
  Clock,
  Flame,
  Lock,
  Repeat,
  Timer,
} from 'lucide-react';
import {
  ChelleItem,
  GoalItem,
  NumeralSystem,
  PRIORITY_META,
  RoutineItem,
  SkillItem,
  TaskItem,
  TaskPriority,
  WorkoutExerciseItem,
  WorkoutPlanItem,
} from '../types';
import {
  formatDigits,
  formatScheduleLabel,
} from '../lib/jalali';
import {
  RoutineDecayInfo,
  getTaskDelayInfo,
} from '../lib/gamification';
import {ChelleStatus} from '../lib/chelle';
import {WORKOUT_INTENSITY_META} from '../lib/workouts';
import {AppIcon} from '../lib/icons';
import {DailyScoreBreakdown} from '../lib/stats';
import {FocusTarget} from './FocusTimerModal';

const CELEBRATION_PARTICLES = [
  {x: -72, y: -56, rot: -45, color: 'var(--accent)', size: 7, delay: 0},
  {x: -38, y: -74, rot: 30, color: '#10b981', size: 6, delay: 0.04},
  {x: 6, y: -78, rot: -15, color: '#f59e0b', size: 8, delay: 0.08},
  {x: 46, y: -68, rot: 45, color: 'var(--accent-secondary)', size: 7, delay: 0.03},
  {x: 74, y: -42, rot: 70, color: '#34d399', size: 7, delay: 0.06},
  {x: -60, y: -16, rot: -65, color: 'var(--accent-tertiary)', size: 6, delay: 0.1},
  {x: 64, y: -10, rot: 55, color: '#fbbf24', size: 6, delay: 0.09},
];

function getEffectParticleColor(effectId: string | undefined, fallback: string, index: number): string {
  if (effectId === 'ef_golden_spark') {
    return ['#facc15', '#f59e0b', '#fef08a', '#eab308'][index % 4];
  }
  if (effectId === 'ef_neon_pulse') {
    return ['#22d3ee', '#ec4899', '#a855f7', '#38bdf8'][index % 4];
  }
  if (effectId === 'ef_star_shower') {
    return ['#fde047', '#c4b5fd', '#7dd3fc', '#ffffff'][index % 4];
  }
  return fallback;
}

export const PRIORITY_QUADRANTS: TaskPriority[] = [
  'urgent_important',
  'important',
  'urgent',
  'normal',
];

export interface UnifiedTodayItem {
  kind: 'task' | 'routine' | 'chelle' | 'workout';
  id: string;
  title: string;
  completed: boolean;
  priority: TaskPriority;
  skillId?: string;
  goalId?: string;
  schedule: RoutineItem['schedule'];
  resistance?: 'none' | 'medium' | 'high';
  rowNumber: number;
  chelleColor?: string;
  chelleDayLabel?: string;
  workoutColor?: string;
  workoutExercises?: WorkoutExerciseItem[];
  locked?: boolean;
}

export interface ScheduledTodayItem extends UnifiedTodayItem {
  startMin: number;
  endMin: number;
  hasConflict: boolean;
}

export interface TimelineComputedData {
  unscheduled: UnifiedTodayItem[];
  scheduled: ScheduledTodayItem[];
  hours: number[];
}

export const AnimatedCheckBadge: React.FC<{
  checked: boolean;
  size?: 'md' | 'sm';
  priorityColor?: string;
  effectId?: string;
}> = React.memo(({checked, size = 'md', priorityColor, effectId}) => {
  const boxClass = size === 'md' ? 'h-6 w-6 rounded-full' : 'h-5 w-5 rounded-full';
  const svgSize = size === 'md' ? 13 : 10;

  const checkedStyle = useMemo(() => {
    if (effectId === 'ef_golden_spark') {
      return {
        background: 'linear-gradient(135deg, #facc15 0%, #d97706 100%)',
        borderColor: 'transparent',
        boxShadow: '0 0 14px -1px rgba(250, 204, 21, 0.72)',
      };
    }
    if (effectId === 'ef_neon_pulse') {
      return {
        background: 'linear-gradient(135deg, #ec4899 0%, #06b6d4 100%)',
        borderColor: 'transparent',
        boxShadow: '0 0 14px -1px rgba(6, 182, 212, 0.72)',
      };
    }
    if (effectId === 'ef_star_shower') {
      return {
        background: 'linear-gradient(135deg, #8b5cf6 0%, #38bdf8 100%)',
        borderColor: 'transparent',
        boxShadow: '0 0 14px -1px rgba(139, 92, 246, 0.72)',
      };
    }
    return {
      background: 'var(--accent-grad)',
      borderColor: 'transparent',
      boxShadow: '0 4px 12px -2px var(--accent-glow)',
    };
  }, [effectId]);

  return (
    <span
      className={`relative ${boxClass} flex items-center justify-center border-2 transition-transform duration-150 active:scale-90 shrink-0`}
      style={
        checked
          ? checkedStyle
          : {
              backgroundColor: 'var(--bg-glass-control)',
              borderColor: priorityColor || 'var(--border-strong)',
            }
      }
    >
      {checked && (
        <svg
          width={svgSize}
          height={svgSize}
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M3.2 8.4L6.5 11.7L12.8 4.8"
            stroke="var(--accent-contrast)"
            strokeWidth={2.7}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </span>
  );
});

AnimatedCheckBadge.displayName = 'AnimatedCheckBadge';

interface TodayProgressHeroCardProps {
  completed: number;
  total: number;
  percent: number;
  focusMinutes: number;
  showCelebration: boolean;
  equippedEffect?: string;
  num: NumeralSystem;
  liveScore?: DailyScoreBreakdown;
  performanceMode?: boolean;
}

function getProgressColorStops(percent: number) {
  const clamped = Math.max(0, Math.min(100, percent));
  // Smooth hue progression: 0 (red) -> 38 (amber) -> 78 (lime) -> 145 (emerald green)
  const hue = Math.round((clamped / 100) * 145);
  const leadHue = Math.min(155, hue + 12);
  const lightness = clamped >= 70 ? 41 : clamped >= 35 ? 45 : 49;
  const start = `hsl(${hue}, 82%, ${lightness}%)`;
  const end = `hsl(${leadHue}, 82%, ${Math.max(36, lightness - 3)}%)`;
  return {
    clamped,
    start,
    end,
    gradient: `linear-gradient(90deg, ${start} 0%, ${end} 100%)`,
    glow: `hsla(${hue}, 82%, 48%, 0.28)`,
  };
}

export const TodayProgressHeroCard: React.FC<TodayProgressHeroCardProps> = React.memo(
  ({
    completed,
    total,
    percent,
    focusMinutes,
    showCelebration,
    equippedEffect,
    num,
    liveScore,
    performanceMode = false,
  }) => {
    const progressTone = getProgressColorStops(percent);
    const barInnerText =
      total === 0
        ? 'برنامه‌ای ثبت نشده'
        : formatDigits(`${completed} کار از ${total} کار`, num);
    const percentLabel = formatDigits(`${progressTone.clamped}٪`, num);
    const combinedAriaLabel = `${barInnerText} | ${percentLabel}`;

    return (
      <section
        data-tour="today-progress-hero"
        aria-label="درصد پیشرفت امروز"
        className="relative overflow-hidden app-card"
      >
        {!performanceMode && (
          <AnimatePresence>
            {showCelebration && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-1/2 z-30"
              >
                {CELEBRATION_PARTICLES.map((p, i) => (
                  <motion.span
                    key={i}
                    initial={{opacity: 1, x: 0, y: 0, scale: 0.4, rotate: 0}}
                    animate={{
                      opacity: [1, 1, 0],
                      x: p.x,
                      y: p.y,
                      scale: [0.4, 1.2, 0.5],
                      rotate: p.rot,
                    }}
                    exit={{opacity: 0}}
                    transition={{duration: 0.9, delay: p.delay, ease: [0.16, 1, 0.3, 1]}}
                    className={`absolute ${
                      equippedEffect === 'ef_star_shower' || equippedEffect === 'ef_golden_spark'
                        ? 'rounded-full'
                        : 'rounded-sm'
                    }`}
                    style={{
                      width: p.size,
                      height: p.size,
                      backgroundColor: getEffectParticleColor(equippedEffect, p.color, i),
                    }}
                  />
                ))}
              </div>
            )}
          </AnimatePresence>
        )}

        {/* Full-Width Upper Half Progress Bar (No Inner Box, Left-to-Right Red->Green Fill) */}
        <div
          dir="ltr"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressTone.clamped}
          aria-label={combinedAriaLabel}
          className="relative z-10 h-[52px] w-full overflow-hidden select-none"
        >
          {/* Left-to-Right Edge-to-Edge Fill */}
          <div
            className="absolute inset-y-0 left-0 transition-[width] duration-150 ease-out"
            style={{
              width: `${progressTone.clamped}%`,
              background: progressTone.gradient,
            }}
          />

          {/* Base Layer (Unfilled Track) */}
          <div className="relative z-10 h-full w-full">
            {focusMinutes > 0 && (
              <span
                dir="rtl"
                className="absolute top-1.5 right-3 inline-flex items-center gap-1 text-[10px] font-bold tabular-nums leading-none text-[var(--text-muted)]"
              >
                <Timer className="h-2.5 w-2.5 text-[var(--accent)]" />
                <span>{formatDigits(`${focusMinutes}د تمرکز`, num)}</span>
              </span>
            )}

            <div
              dir="rtl"
              className={`h-full w-full flex items-center justify-center gap-2 px-3 text-[13px] font-black tabular-nums ${
                focusMinutes > 0 ? 'pt-2' : ''
              }`}
            >
              <span className="text-[var(--text-primary)]">{barInnerText}</span>
              <span className="text-[var(--text-muted)] font-bold opacity-60">|</span>
              <span
                style={{
                  color: total === 0 ? 'var(--text-muted)' : progressTone.start,
                }}
              >
                {percentLabel}
              </span>
            </div>
          </div>

          {/* White Clipped Layer (Strictly Over Filled Portion from Left) */}
          {progressTone.clamped > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 text-white transition-[clip-path] duration-300 ease-out"
              style={{
                clipPath: `inset(0 ${100 - progressTone.clamped}% 0 0)`,
                textShadow: '0 1px 2px rgba(0, 0, 0, 0.35)',
              }}
            >
              {focusMinutes > 0 && (
                <span
                  dir="rtl"
                  className="absolute top-1.5 right-3 inline-flex items-center gap-1 text-[10px] font-bold tabular-nums leading-none text-white/95"
                >
                  <Timer className="h-2.5 w-2.5 text-white" />
                  <span>{formatDigits(`${focusMinutes}د تمرکز`, num)}</span>
                </span>
              )}

              <div
                dir="rtl"
                className={`h-full w-full flex items-center justify-center gap-2 px-3 text-[13px] font-black tabular-nums text-white ${
                  focusMinutes > 0 ? 'pt-2' : ''
                }`}
              >
                <span>{barInnerText}</span>
                <span className="opacity-70 font-bold">|</span>
                <span>{percentLabel}</span>
              </div>
            </div>
          )}
        </div>

        {liveScore && (
          <div
            data-tour="today-score-bar"
            className="relative z-10 px-3.5 py-2.5 border-t border-[var(--border-subtle)] space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Award
                  className="h-3.5 w-3.5 shrink-0"
                  style={{
                    color: liveScore.score !== null ? liveScore.meta.color : 'var(--accent)',
                  }}
                />
                <span className="text-[11px] font-extrabold text-[var(--text-secondary)]">
                  امتیاز فعلی امروز
                </span>
                {liveScore.score !== null && (
                  <span
                    className="text-[10.5px] font-black"
                    style={{color: liveScore.meta.color}}
                  >
                    · {liveScore.meta.label}
                  </span>
                )}
              </div>
              <div
                className="text-xs font-black tabular-nums shrink-0"
                style={{
                  color:
                    liveScore.score !== null ? liveScore.meta.color : 'var(--text-muted)',
                }}
              >
                {liveScore.score !== null
                  ? formatDigits(`${liveScore.score} از ۱۰۰`, num)
                  : formatDigits('۰ از ۱۰۰', num)}
              </div>
            </div>

            <div
              dir="ltr"
              className="relative h-2 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden"
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${liveScore.score ?? 0}%`,
                  backgroundColor:
                    liveScore.score !== null ? liveScore.meta.color : 'var(--accent)',
                }}
              />
              {/* 65-point green threshold marker */}
              <div
                aria-hidden="true"
                title={formatDigits('حد سبز: ۶۵', num)}
                className="absolute top-0 bottom-0 w-0.5 bg-emerald-500/80"
                style={{left: '65%'}}
              />
            </div>
          </div>
        )}
      </section>
    );
  }
);

TodayProgressHeroCard.displayName = 'TodayProgressHeroCard';

interface TodayTaskRowProps {
  task: TaskItem;
  todayKey: string;
  index: number;
  isExpanded: boolean;
  skill?: SkillItem;
  goal?: GoalItem;
  gamificationEnabled: boolean;
  equippedEffect?: string;
  num: NumeralSystem;
  onToggleTask: (taskId: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onToggleExpand: (taskId: string) => void;
  onStartFocus: (target: FocusTarget) => void;
  locked?: boolean;
  lockedSubtaskIds?: string[];
}

export const TodayTaskRow: React.FC<TodayTaskRowProps> = React.memo(
  ({
    task,
    todayKey,
    index,
    isExpanded,
    skill,
    goal,
    gamificationEnabled,
    equippedEffect,
    num,
    onToggleTask,
    onToggleSubtask,
    onToggleExpand,
    onStartFocus,
    locked = false,
    lockedSubtaskIds = [],
  }) => {
    const hasSubtasks = task.subtasks.length > 0;
    const doneSubtasks = useMemo(
      () => task.subtasks.filter((s) => s.completed).length,
      [task.subtasks]
    );
    const scheduleLabel = useMemo(
      () => formatScheduleLabel(task.schedule, num),
      [task.schedule, num]
    );
    const delayInfo = useMemo(
      () => getTaskDelayInfo(task, todayKey),
      [task, todayKey]
    );

    const priority = task.priority ?? 'normal';
    const pColor = priority !== 'normal' ? PRIORITY_META[priority].color : undefined;
    const showDelayBadge = !task.completed && delayInfo.stage !== 'normal';
    const isTaskLocked = task.completed && locked;
    const hasMeta = Boolean(
      isTaskLocked ||
        scheduleLabel ||
        task.carriedOverFrom ||
        showDelayBadge ||
        goal ||
        (gamificationEnabled && (skill || task.resistance === 'high'))
    );

    return (
      <div
        className={`app-card px-3.5 py-2.5 hover:border-[var(--border-strong)] transition-opacity ${
          task.completed ? 'opacity-68' : 'opacity-100'
        }`}
        style={
          showDelayBadge && (delayInfo.stage === 'monster' || delayInfo.stage === 'stale')
            ? {borderColor: `${delayInfo.color}55`}
            : undefined
        }
      >
        <div className="flex items-center gap-2.5 min-h-[40px]">
          <button
            type="button"
            onClick={() => onToggleTask(task.id)}
            aria-label={task.completed ? `لغو انجام ${task.title}` : `تکمیل ${task.title}`}
            className="h-9 w-9 -mr-1.5 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <AnimatedCheckBadge
              checked={task.completed}
              size="md"
              priorityColor={pColor}
              effectId={equippedEffect}
            />
          </button>

          <button
            type="button"
            onClick={() => onToggleTask(task.id)}
            className="flex-1 min-w-0 text-right cursor-pointer py-0.5"
          >
            <div className="flex items-center gap-2">
              <span
                className="h-5 w-5 rounded-full flex items-center justify-center text-[11px] font-extrabold tabular-nums leading-none shrink-0"
                style={{
                  background: pColor ? pColor : 'var(--accent-grad)',
                  color: '#ffffff',
                }}
              >
                <span className="translate-y-[0.5px]">{formatDigits(index + 1, num)}</span>
              </span>
              <span
                className={`text-[15.5px] font-bold leading-snug break-words transition-all ${
                  task.completed
                    ? 'line-through text-[var(--text-muted)]'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                {task.title}
              </span>
            </div>

            {hasMeta && (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 pr-7 text-[11.5px] text-[var(--text-muted)]">
                {goal && (
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10.5px] font-bold leading-none"
                    style={{
                      backgroundColor: `${goal.color}18`,
                      borderColor: `${goal.color}40`,
                      color: goal.color,
                    }}
                  >
                    <AppIcon name={goal.icon} className="h-2.5 w-2.5 shrink-0" />
                    <span className="truncate max-w-[130px]">{goal.title}</span>
                  </span>
                )}
                {gamificationEnabled && skill && (
                  <span
                    className="inline-flex items-center gap-1 font-bold"
                    style={{color: skill.color}}
                  >
                    <AppIcon name={skill.icon} className="h-3 w-3" />
                    {skill.name}
                  </span>
                )}
                {gamificationEnabled && task.resistance === 'high' && (
                  <span className="inline-flex items-center gap-0.5 font-bold text-amber-500">
                    <Flame className="h-3 w-3" />
                    شجاعت
                  </span>
                )}
                {scheduleLabel && (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-[var(--accent)]" />
                    {scheduleLabel}
                  </span>
                )}
                {showDelayBadge && (
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-black leading-none"
                    style={{
                      backgroundColor: delayInfo.bg,
                      borderColor: `${delayInfo.color}50`,
                      color: delayInfo.color,
                    }}
                  >
                    <Flame className="h-2.5 w-2.5 shrink-0" />
                    <span>{formatDigits(delayInfo.shortLabel, num)}</span>
                  </span>
                )}
                {task.carriedOverFrom && !showDelayBadge && (
                  <span className="font-semibold text-[var(--accent)]">
                    منتقل‌شده از دیروز
                  </span>
                )}
                {isTaskLocked && (
                  <span
                    title="پس از ثبت گزارش شبانه قفل شده است"
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-500/12 border border-amber-500/25 text-amber-600 dark:text-amber-300 text-[10px] font-black leading-none"
                  >
                    <Lock className="h-2.5 w-2.5 shrink-0" />
                    <span>قفل شبانه</span>
                  </span>
                )}
              </div>
            )}
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() =>
                onStartFocus({
                  taskId: task.id,
                  title: task.title,
                  skillId: task.skillId,
                  goalId: task.goalId,
                  goalTitle: goal?.title,
                  goalColor: goal?.color,
                })
              }
              aria-label={`شروع تمرکز برای ${task.title}`}
              title="شروع تمرکز"
              className="h-9 w-9 flex items-center justify-center app-control glass-inset text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer transition-colors"
            >
              <Timer className="h-4 w-4" />
            </button>

            {hasSubtasks && (
              <button
                type="button"
                onClick={() => onToggleExpand(task.id)}
                aria-label="نمایش یا بستن زیرمجموعه‌ها"
                className="h-9 px-2 app-control glass-inset inline-flex items-center gap-1 text-xs font-bold text-[var(--text-secondary)] cursor-pointer shrink-0 tabular-nums"
              >
                <span>{formatDigits(`${doneSubtasks}/${task.subtasks.length}`, num)}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    isExpanded ? 'rotate-180' : ''
                  }`}
                />
              </button>
            )}
          </div>
        </div>

        {hasSubtasks && isExpanded && (
          <div className="pt-2 mt-2 border-t border-[var(--border-subtle)] space-y-1 pr-2">
            {task.subtasks.map((sub) => {
              const subLocked =
                sub.completed && Boolean(locked || lockedSubtaskIds.includes(sub.id));
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => onToggleSubtask(task.id, sub.id)}
                  className="w-full min-h-[38px] px-2 py-1 app-control flex items-center justify-between gap-2.5 text-right hover:bg-[var(--bg-glass-control)] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <AnimatedCheckBadge
                      checked={sub.completed}
                      size="sm"
                      effectId={equippedEffect}
                    />
                    <span
                      className={`text-[14px] leading-snug font-medium ${
                        sub.completed
                          ? 'line-through text-[var(--text-muted)]'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {sub.title}
                    </span>
                  </span>
                  {subLocked && (
                    <Lock
                      className="h-3 w-3 text-amber-500 shrink-0"
                      aria-label="قفل شبانه"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }
);

TodayTaskRow.displayName = 'TodayTaskRow';

interface TodayRoutineRowProps {
  routine: RoutineItem;
  rowNumber: number;
  completed: boolean;
  skill?: SkillItem;
  goal?: GoalItem;
  decayInfo?: RoutineDecayInfo;
  gamificationEnabled: boolean;
  equippedEffect?: string;
  num: NumeralSystem;
  onToggleRoutine: (routineId: string) => void;
  onStartFocus: (target: FocusTarget) => void;
  locked?: boolean;
}

export const TodayRoutineRow: React.FC<TodayRoutineRowProps> = React.memo(
  ({
    routine,
    rowNumber,
    completed,
    skill,
    goal,
    decayInfo,
    gamificationEnabled,
    equippedEffect,
    num,
    onToggleRoutine,
    onStartFocus,
    locked = false,
  }) => {
    const scheduleLabel = useMemo(
      () => formatScheduleLabel(routine.schedule, num),
      [routine.schedule, num]
    );
    const priority = routine.priority ?? 'normal';
    const pColor = priority !== 'normal' ? PRIORITY_META[priority].color : undefined;
    const streak = decayInfo?.streak ?? 0;
    const routineTint = streak >= 5 && decayInfo ? decayInfo.tierColor : 'var(--accent)';

    return (
      <div
        className={`app-card px-3.5 py-2.5 hover:border-[var(--border-strong)] transition-opacity ${
          completed ? 'opacity-68' : 'opacity-100'
        }`}
      >
        <div className="flex items-center gap-2.5 min-h-[40px]">
          <button
            type="button"
            onClick={() => onToggleRoutine(routine.id)}
            aria-label={
              completed ? `لغو انجام روتین ${routine.title}` : `تکمیل روتین ${routine.title}`
            }
            className="h-9 w-9 -mr-1.5 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <AnimatedCheckBadge
              checked={completed}
              size="md"
              priorityColor={pColor}
              effectId={equippedEffect}
            />
          </button>

          <button
            type="button"
            onClick={() => onToggleRoutine(routine.id)}
            className="flex-1 min-w-0 text-right cursor-pointer py-0.5"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="h-5 w-5 rounded-full flex items-center justify-center text-[11px] font-extrabold tabular-nums leading-none shrink-0"
                style={{
                  background: pColor ? pColor : routineTint,
                  color: '#ffffff',
                }}
              >
                <span className="translate-y-[0.5px]">{formatDigits(rowNumber, num)}</span>
              </span>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 flex-1 min-w-0">
                <span
                  className={`text-[15.5px] font-bold leading-snug break-words min-w-0 ${
                    completed
                      ? 'line-through text-[var(--text-muted)]'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {routine.title}
                </span>
                <span
                  className="text-[var(--border-strong)] text-xs font-normal leading-none select-none shrink-0"
                  aria-hidden="true"
                >
                  |
                </span>
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-[10px] font-black leading-none whitespace-nowrap shrink-0">
                  روتین
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 pr-7 text-[11.5px] text-[var(--text-muted)]">
              {streak > 0 && (
                <span
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-black leading-none tabular-nums"
                  style={{
                    backgroundColor: `${routineTint}1a`,
                    color: routineTint,
                  }}
                >
                  <Flame className="h-2.5 w-2.5 shrink-0" />
                  <span>{formatDigits(`${streak} روز`, num)}</span>
                  {gamificationEnabled && decayInfo && decayInfo.coinBonusPercent > 0 && (
                    <span className="opacity-85">
                      {formatDigits(` · +${decayInfo.coinBonusPercent}٪ سکه`, num)}
                    </span>
                  )}
                </span>
              )}
              {goal && (
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10.5px] font-bold leading-none"
                  style={{
                    backgroundColor: `${goal.color}18`,
                    borderColor: `${goal.color}40`,
                    color: goal.color,
                  }}
                >
                  <AppIcon name={goal.icon} className="h-2.5 w-2.5 shrink-0" />
                  <span className="truncate max-w-[130px]">{goal.title}</span>
                </span>
              )}
              {gamificationEnabled && skill && (
                <span
                  className="inline-flex items-center gap-1 font-bold"
                  style={{color: skill.color}}
                >
                  <AppIcon name={skill.icon} className="h-3 w-3" />
                  {skill.name}
                </span>
              )}
              {scheduleLabel && (
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-[var(--accent)]" />
                  {scheduleLabel}
                </span>
              )}
              {completed && locked && (
                <span
                  title="پس از ثبت گزارش شبانه قفل شده است"
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-500/12 border border-amber-500/25 text-amber-600 dark:text-amber-300 text-[10px] font-black leading-none"
                >
                  <Lock className="h-2.5 w-2.5 shrink-0" />
                  <span>قفل شبانه</span>
                </span>
              )}
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              onStartFocus({
                title: routine.title,
                skillId: routine.skillId,
                goalId: routine.goalId,
                goalTitle: goal?.title,
                goalColor: goal?.color,
              })
            }
            aria-label={`شروع تمرکز برای ${routine.title}`}
            className="h-9 w-9 flex items-center justify-center app-control glass-inset text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer shrink-0 transition-colors"
          >
            <Timer className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }
);

TodayRoutineRow.displayName = 'TodayRoutineRow';

interface TodayChelleRowProps {
  chelle: ChelleItem;
  status: ChelleStatus;
  rowNumber: number;
  hoursLeftToday: number;
  skill?: SkillItem;
  goal?: GoalItem;
  gamificationEnabled: boolean;
  equippedEffect?: string;
  num: NumeralSystem;
  onToggleChelle: (chelleId: string) => void;
  onStartFocus: (target: FocusTarget) => void;
  locked?: boolean;
}

export const TodayChelleRow: React.FC<TodayChelleRowProps> = React.memo(
  ({
    chelle,
    status,
    rowNumber,
    hoursLeftToday,
    skill,
    goal,
    gamificationEnabled,
    equippedEffect,
    num,
    onToggleChelle,
    onStartFocus,
    locked = false,
  }) => {
    const completed = status.doneToday;
    const target = chelle.targetDays || 40;
    const tint = chelle.color || '#d97706';
    const scheduleLabel = useMemo(
      () => (chelle.schedule ? formatScheduleLabel(chelle.schedule, num) : null),
      [chelle.schedule, num]
    );
    const showEndOfDayWarning = !completed && !status.isCycleCompleted && hoursLeftToday <= 6;

    return (
      <div
        className={`app-card px-3.5 py-2.5 border transition-opacity ${
          completed ? 'opacity-70' : 'opacity-100'
        }`}
        style={{
          borderColor: completed ? 'var(--border-subtle)' : `${tint}55`,
          background: completed
            ? undefined
            : `linear-gradient(155deg, ${tint}0f 0%, var(--bg-glass) 58%)`,
        }}
      >
        <div className="flex items-center gap-2.5 min-h-[42px]">
          <button
            type="button"
            onClick={() => onToggleChelle(chelle.id)}
            aria-label={
              completed ? `لغو تیک چله ${chelle.title}` : `ثبت انجام چله ${chelle.title}`
            }
            className="h-10 w-10 -mr-1.5 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <AnimatedCheckBadge
              checked={completed}
              size="md"
              priorityColor={tint}
              effectId={equippedEffect}
            />
          </button>

          <button
            type="button"
            onClick={() => onToggleChelle(chelle.id)}
            className="flex-1 min-w-0 text-right cursor-pointer py-0.5"
          >
            <div className="flex items-center gap-2">
              <span
                className="h-5 w-5 rounded-full flex items-center justify-center text-[11px] font-extrabold tabular-nums leading-none shrink-0"
                style={{backgroundColor: tint, color: '#ffffff'}}
              >
                <span className="translate-y-[0.5px]">{formatDigits(rowNumber, num)}</span>
              </span>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 flex-1 min-w-0">
                <span
                  className={`text-[15.5px] font-bold leading-snug break-words min-w-0 ${
                    completed
                      ? 'line-through text-[var(--text-muted)]'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {chelle.title}
                </span>
                <span
                  className="text-[var(--border-strong)] text-xs font-normal leading-none select-none shrink-0"
                  aria-hidden="true"
                >
                  |
                </span>
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-[10px] font-black leading-none whitespace-nowrap shrink-0">
                  چله
                </span>
                <span
                  className="text-[11px] font-extrabold tabular-nums leading-none whitespace-nowrap shrink-0"
                  style={{color: completed ? '#10b981' : tint}}
                >
                  {status.isCycleCompleted
                    ? formatDigits(`${target}/${target} کامل شد`, num)
                    : completed
                    ? formatDigits(`روز ${status.cycleProgressDays} از ${target}`, num)
                    : formatDigits(`روز ${status.activeDayNumber} از ${target}`, num)}
                </span>
              </div>
            </div>

            {((status.wasBrokenByMissedDay && !completed) ||
              (status.shieldUsedYesterday && !completed) ||
              (!completed && status.currentStreak > 0 && !status.isCycleCompleted && status.shieldsRemaining === 0) ||
              showEndOfDayWarning ||
              (completed && locked) ||
              goal ||
              (gamificationEnabled && skill) ||
              scheduleLabel) && (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 pr-7 text-[11.5px] text-[var(--text-muted)] tabular-nums">
                {status.shieldUsedYesterday && !completed && (
                  <span className="text-[10.5px] font-bold text-sky-600 dark:text-sky-400">
                    {formatDigits(
                      `دیروز با محافظ حفظ شد (${status.shieldsRemaining}/${status.maxShields})`,
                      num
                    )}
                  </span>
                )}
                {!status.shieldUsedYesterday &&
                  !completed &&
                  status.currentStreak > 0 &&
                  !status.isCycleCompleted &&
                  status.shieldsRemaining === 0 && (
                    <span className="text-[10.5px] font-bold text-rose-500">
                      {formatDigits('محافظ تمام شده (۰/۲)', num)}
                    </span>
                  )}
                {status.wasBrokenByMissedDay && !completed && (
                  <span className="text-[10.5px] font-bold text-rose-500">
                    {formatDigits('۳ روز غیبت · شروع مجدد از ۱', num)}
                  </span>
                )}
                {showEndOfDayWarning && (
                  <span className="text-[10.5px] font-bold text-amber-600 dark:text-amber-300">
                    {status.currentStreak > 0 && status.shieldsRemaining > 0
                      ? formatDigits(
                          `${Math.max(1, hoursLeftToday)} ساعت تا مصرف محافظ`,
                          num
                        )
                      : formatDigits(
                          `${Math.max(1, hoursLeftToday)} ساعت تا صفر شدن`,
                          num
                        )}
                  </span>
                )}
                {goal && (
                  <span
                    className="inline-flex items-center gap-1 text-[10.5px] font-bold"
                    style={{color: goal.color}}
                  >
                    <AppIcon name={goal.icon} className="h-2.5 w-2.5 shrink-0" />
                    <span className="truncate max-w-[120px]">{goal.title}</span>
                  </span>
                )}
                {gamificationEnabled && skill && (
                  <span
                    className="inline-flex items-center gap-1 font-bold"
                    style={{color: skill.color}}
                  >
                    <AppIcon name={skill.icon} className="h-3 w-3" />
                    {skill.name}
                  </span>
                )}
                {scheduleLabel && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[var(--accent)]" />
                    {scheduleLabel}
                  </span>
                )}
                {completed && locked && (
                  <span
                    title="پس از ثبت گزارش شبانه قفل شده است"
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-500/12 border border-amber-500/25 text-amber-600 dark:text-amber-300 text-[10px] font-black leading-none"
                  >
                    <Lock className="h-2.5 w-2.5 shrink-0" />
                    <span>قفل شبانه</span>
                  </span>
                )}
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              onStartFocus({
                title: chelle.title,
                skillId: chelle.skillId,
                goalId: chelle.goalId,
                goalTitle: goal?.title,
                goalColor: goal?.color,
              })
            }
            aria-label={`شروع تمرکز برای چله ${chelle.title}`}
            className="h-9 w-9 flex items-center justify-center app-control glass-inset text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer shrink-0 transition-colors"
          >
            <Timer className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }
);

TodayChelleRow.displayName = 'TodayChelleRow';

interface TodayWorkoutRowProps {
  workout: WorkoutPlanItem;
  rowNumber: number;
  completed: boolean;
  completedExerciseIds: string[];
  isExpanded: boolean;
  skill?: SkillItem;
  goal?: GoalItem;
  gamificationEnabled: boolean;
  equippedEffect?: string;
  num: NumeralSystem;
  onToggleWorkout: (workoutId: string) => void;
  onToggleExercise: (workoutId: string, exerciseId: string) => void;
  onToggleExpand: (workoutId: string) => void;
  onStartFocus: (target: FocusTarget) => void;
  locked?: boolean;
}

export const TodayWorkoutRow: React.FC<TodayWorkoutRowProps> = React.memo(
  ({
    workout,
    rowNumber,
    completed,
    completedExerciseIds,
    isExpanded,
    skill,
    goal,
    gamificationEnabled,
    equippedEffect,
    num,
    onToggleWorkout,
    onToggleExercise,
    onToggleExpand,
    onStartFocus,
    locked = false,
  }) => {
    const scheduleLabel = useMemo(
      () => formatScheduleLabel(workout.schedule, num),
      [workout.schedule, num]
    );
    const hasExercises = workout.exercises.length > 0;
    const doneExercises = workout.exercises.filter((ex) =>
      completedExerciseIds.includes(ex.id)
    ).length;
    const tint = workout.color || '#10b981';
    const intensityMeta = WORKOUT_INTENSITY_META[workout.intensity];

    return (
      <div
        className={`app-card px-3.5 py-2.5 border transition-opacity ${
          completed ? 'opacity-68' : 'opacity-100'
        }`}
        style={{
          borderColor: completed ? 'var(--border-subtle)' : `${tint}44`,
        }}
      >
        <div className="flex items-center gap-2.5 min-h-[42px]">
          <button
            type="button"
            onClick={() => onToggleWorkout(workout.id)}
            aria-label={
              completed ? `لغو انجام ورزش ${workout.title}` : `تکمیل ورزش ${workout.title}`
            }
            className="h-9 w-9 -mr-1.5 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <AnimatedCheckBadge
              checked={completed}
              size="md"
              priorityColor={tint}
              effectId={equippedEffect}
            />
          </button>

          <button
            type="button"
            onClick={() => onToggleWorkout(workout.id)}
            className="flex-1 min-w-0 text-right cursor-pointer py-0.5"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="h-5 w-5 rounded-full flex items-center justify-center text-[11px] font-extrabold tabular-nums leading-none shrink-0"
                style={{
                  backgroundColor: tint,
                  color: '#ffffff',
                }}
              >
                <span className="translate-y-[0.5px]">{formatDigits(rowNumber, num)}</span>
              </span>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 flex-1 min-w-0">
                <span
                  className={`text-[15.5px] font-bold leading-snug break-words min-w-0 ${
                    completed
                      ? 'line-through text-[var(--text-muted)]'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {workout.title}
                </span>
                <span
                  className="text-[var(--border-strong)] text-xs font-normal leading-none select-none shrink-0"
                  aria-hidden="true"
                >
                  |
                </span>
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-[10px] font-black leading-none whitespace-nowrap shrink-0">
                  ورزش
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 pr-7 text-[11.5px] text-[var(--text-muted)] tabular-nums">
              <span className="font-bold text-[var(--text-secondary)]">
                {workout.category}
              </span>
              <span className="font-bold" style={{color: intensityMeta.color}}>
                · {intensityMeta.label}
              </span>
              {workout.durationMinutes ? (
                <span>{formatDigits(`· ${workout.durationMinutes} دقیقه`, num)}</span>
              ) : null}
              {goal && (
                <span
                  className="inline-flex items-center gap-1 text-[10.5px] font-bold"
                  style={{color: goal.color}}
                >
                  <AppIcon name={goal.icon} className="h-2.5 w-2.5 shrink-0" />
                  <span className="truncate max-w-[120px]">{goal.title}</span>
                </span>
              )}
              {gamificationEnabled && skill && (
                <span
                  className="inline-flex items-center gap-1 font-bold"
                  style={{color: skill.color}}
                >
                  <AppIcon name={skill.icon} className="h-3 w-3" />
                  {skill.name}
                </span>
              )}
              {scheduleLabel && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-[var(--accent)]" />
                  {scheduleLabel}
                </span>
              )}
              {completed && locked && (
                <span
                  title="پس از ثبت گزارش شبانه قفل شده است"
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-500/12 border border-amber-500/25 text-amber-600 dark:text-amber-300 text-[10px] font-black leading-none"
                >
                  <Lock className="h-2.5 w-2.5 shrink-0" />
                  <span>قفل شبانه</span>
                </span>
              )}
            </div>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() =>
                onStartFocus({
                  title: workout.title,
                  skillId: workout.skillId,
                  goalId: workout.goalId,
                  goalTitle: goal?.title,
                  goalColor: goal?.color,
                })
              }
              aria-label={`شروع تمرکز برای ورزش ${workout.title}`}
              className="h-9 w-9 flex items-center justify-center app-control glass-inset text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer transition-colors"
            >
              <Timer className="h-4 w-4" />
            </button>

            {hasExercises && (
              <button
                type="button"
                onClick={() => onToggleExpand(workout.id)}
                aria-label="نمایش یا بستن حرکات تمرین"
                className="h-9 px-2 app-control glass-inset inline-flex items-center gap-1 text-xs font-bold text-[var(--text-secondary)] cursor-pointer shrink-0 tabular-nums"
              >
                <span>{formatDigits(`${doneExercises}/${workout.exercises.length}`, num)}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    isExpanded ? 'rotate-180' : ''
                  }`}
                />
              </button>
            )}
          </div>
        </div>

        {hasExercises && isExpanded && (
          <div className="pt-2 mt-2 border-t border-[var(--border-subtle)] space-y-1 pr-2">
            {workout.exercises.map((ex) => {
              const exDone = completedExerciseIds.includes(ex.id);
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => onToggleExercise(workout.id, ex.id)}
                  className="w-full min-h-[38px] px-2 py-1 app-control flex items-center justify-between gap-2.5 text-right hover:bg-[var(--bg-glass-control)] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AnimatedCheckBadge
                      checked={exDone}
                      size="sm"
                      priorityColor={tint}
                      effectId={equippedEffect}
                    />
                    <span
                      className={`text-[13.5px] leading-snug font-medium truncate ${
                        exDone
                          ? 'line-through text-[var(--text-muted)]'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {ex.name}
                    </span>
                  </div>
                  {ex.setsReps && (
                    <span className="text-[11px] font-bold text-[var(--text-muted)] tabular-nums shrink-0">
                      {formatDigits(ex.setsReps, num)}
                    </span>
                  )}
                  {locked && exDone && (
                    <Lock
                      className="h-3 w-3 text-amber-500 shrink-0"
                      aria-label="قفل شبانه"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }
);

TodayWorkoutRow.displayName = 'TodayWorkoutRow';

interface TodayTimelineViewProps {
  timelineData: TimelineComputedData;
  skillMap: Map<string, SkillItem>;
  goalMap: Map<string, GoalItem>;
  gamificationEnabled: boolean;
  equippedEffect?: string;
  num: NumeralSystem;
  onToggleItem: (item: UnifiedTodayItem) => void;
  onStartFocus: (target: FocusTarget) => void;
}

export const TodayTimelineView: React.FC<TodayTimelineViewProps> = React.memo(
  ({
    timelineData,
    skillMap,
    goalMap,
    gamificationEnabled,
    equippedEffect,
    num,
    onToggleItem,
    onStartFocus,
  }) => {
    const hasConflict = useMemo(
      () => timelineData.scheduled.some((s) => s.hasConflict),
      [timelineData.scheduled]
    );

    return (
      <div className="space-y-3">
        {timelineData.unscheduled.length > 0 && (
          <div className="app-card p-3.5 space-y-2">
            <div className="text-xs font-extrabold text-[var(--text-secondary)]">
              کارهای بدون ساعت مشخص ({formatDigits(timelineData.unscheduled.length, num)})
            </div>
            <div className="space-y-1.5">
              {timelineData.unscheduled.map((item) => {
                const pColor =
                  item.priority !== 'normal' ? PRIORITY_META[item.priority].color : undefined;
                const goal = item.goalId ? goalMap.get(item.goalId) : undefined;
                return (
                  <div
                    key={`${item.kind}-${item.id}`}
                    className="flex items-center gap-2.5 py-1.5 border-b border-[var(--border-subtle)] last:border-b-0"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleItem(item)}
                      className="h-8 w-8 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <AnimatedCheckBadge
                        checked={item.completed}
                        size="sm"
                        priorityColor={pColor}
                        effectId={equippedEffect}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleItem(item)}
                      className="flex-1 min-w-0 text-right cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`text-sm font-bold truncate ${
                            item.completed
                              ? 'line-through text-[var(--text-muted)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {item.title}
                        </span>
                        {(item.kind === 'routine' ||
                          item.kind === 'chelle' ||
                          item.kind === 'workout') && (
                          <>
                            <span
                              className="text-[var(--border-strong)] text-xs font-normal leading-none select-none shrink-0"
                              aria-hidden="true"
                            >
                              |
                            </span>
                            <span
                              className={`inline-flex items-center px-1.5 py-0.5 rounded-md border text-[10px] font-black leading-none whitespace-nowrap shrink-0 ${
                                item.kind === 'routine'
                                  ? 'bg-rose-500/15 border-rose-500/30 text-rose-600 dark:text-rose-400'
                                  : item.kind === 'workout'
                                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {item.kind === 'routine'
                                ? 'روتین'
                                : item.kind === 'workout'
                                ? 'ورزش'
                                : 'چله'}
                            </span>
                            {item.kind === 'chelle' && item.chelleDayLabel && (
                              <span
                                className="text-[10px] font-extrabold tabular-nums leading-none whitespace-nowrap shrink-0"
                                style={{
                                  color: item.completed ? '#10b981' : item.chelleColor ?? '#d97706',
                                }}
                              >
                                {item.chelleDayLabel}
                              </span>
                            )}
                          </>
                        )}
                        {item.completed && item.locked && (
                          <Lock
                            className="h-3 w-3 text-amber-500 shrink-0"
                            aria-label="قفل شبانه"
                          />
                        )}
                      </div>
                      {goal && (
                        <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                          <span
                            className="inline-flex items-center gap-1 text-[10px] font-bold"
                            style={{color: goal.color}}
                          >
                            <AppIcon name={goal.icon} className="h-2.5 w-2.5" />
                            {goal.title}
                          </span>
                        </div>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onStartFocus({
                          taskId: item.kind === 'task' ? item.id : undefined,
                          title: item.title,
                          skillId: item.skillId,
                          goalId: item.goalId,
                          goalTitle: goal?.title,
                          goalColor: goal?.color,
                        })
                      }
                      aria-label="شروع تمرکز"
                      className="h-8 w-8 app-control glass-inset flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer shrink-0"
                    >
                      <Timer className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="app-card p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-extrabold text-[var(--text-primary)]">
              خط زمان ساعتی امروز
            </span>
            {hasConflict && (
              <span className="inline-flex items-center gap-1 font-bold text-rose-500">
                <AlertCircle className="h-3.5 w-3.5" />
                تداخل زمانی شناسایی شد
              </span>
            )}
          </div>

          {timelineData.scheduled.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-6 text-center">
              هیچ کاری با ساعت مشخص برای امروز ثبت نشده است. از بخش «برنامه‌ریزی» ساعت کارها را تعیین کنید.
            </p>
          ) : (
            <div className="space-y-1">
              {timelineData.hours.map((hour) => {
                const slotStart = hour * 60;
                const slotEnd = (hour + 1) * 60;
                const itemsInHour = timelineData.scheduled.filter(
                  (s) => s.startMin >= slotStart && s.startMin < slotEnd
                );
                const continuing = timelineData.scheduled.some(
                  (s) => s.startMin < slotStart && s.endMin > slotStart
                );
                const isLateNightSlot = hour >= 24;
                const displayHour = isLateNightSlot ? hour - 24 : hour;
                const hourLabel = formatDigits(`${String(displayHour).padStart(2, '0')}:00`, num);

                return (
                  <div
                    key={hour}
                    className={`flex items-start gap-2.5 min-h-[34px] ${
                      isLateNightSlot ? 'bg-indigo-500/[0.06] rounded-lg px-1.5' : ''
                    }`}
                  >
                    <div className="w-11 pt-1 shrink-0 text-left">
                      <span
                        className={`block text-[11px] font-bold tabular-nums ${
                          isLateNightSlot
                            ? 'text-indigo-600 dark:text-indigo-300'
                            : 'text-[var(--text-muted)]'
                        }`}
                        dir="ltr"
                      >
                        {hourLabel}
                      </span>
                      {isLateNightSlot && (
                        <span className="block text-[9px] font-extrabold text-indigo-500 dark:text-indigo-300/90 leading-tight">
                          بامداد
                        </span>
                      )}
                    </div>
                    <div
                      className={`flex-1 min-w-0 border-t pt-1.5 pb-1 space-y-1.5 ${
                        isLateNightSlot
                          ? 'border-indigo-500/30'
                          : 'border-[var(--border-subtle)]'
                      }`}
                    >
                      {itemsInHour.length > 0 ? (
                        itemsInHour.map((item) => {
                          const pMeta = PRIORITY_META[item.priority];
                          const schedText = formatScheduleLabel(item.schedule, num);
                          const skill = item.skillId ? skillMap.get(item.skillId) : undefined;
                          const goal = item.goalId ? goalMap.get(item.goalId) : undefined;
                          return (
                            <div
                              key={`${item.kind}-${item.id}`}
                              className="p-2.5 app-control glass-inset border flex items-center gap-2.5"
                              style={{
                                borderColor: item.hasConflict
                                  ? '#ef4444'
                                  : isLateNightSlot
                                  ? 'rgba(99, 102, 241, 0.45)'
                                  : item.priority !== 'normal'
                                  ? `${pMeta.color}66`
                                  : 'var(--border-strong)',
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => onToggleItem(item)}
                                className="h-8 w-8 flex items-center justify-center shrink-0 cursor-pointer"
                              >
                                <AnimatedCheckBadge
                                  checked={item.completed}
                                  size="sm"
                                  priorityColor={
                                    item.priority !== 'normal' ? pMeta.color : undefined
                                  }
                                  effectId={equippedEffect}
                                />
                              </button>
                              <div
                                onClick={() => onToggleItem(item)}
                                className="flex-1 min-w-0 cursor-pointer space-y-0.5"
                              >
                                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                                  <span
                                    className={`text-sm font-bold leading-snug break-words min-w-0 ${
                                      item.completed
                                        ? 'line-through text-[var(--text-muted)]'
                                        : 'text-[var(--text-primary)]'
                                    }`}
                                  >
                                    {item.title}
                                  </span>
                                  {(item.kind === 'routine' ||
                                    item.kind === 'chelle' ||
                                    item.kind === 'workout') && (
                                    <>
                                      <span
                                        className="text-[var(--border-strong)] text-xs font-normal leading-none select-none shrink-0"
                                        aria-hidden="true"
                                      >
                                        |
                                      </span>
                                      <span
                                        className={`inline-flex items-center px-1.5 py-0.5 rounded-md border text-[10px] font-black leading-none whitespace-nowrap shrink-0 ${
                                          item.kind === 'routine'
                                            ? 'bg-rose-500/15 border-rose-500/30 text-rose-600 dark:text-rose-400'
                                            : item.kind === 'workout'
                                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                                            : 'bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-400'
                                        }`}
                                      >
                                        {item.kind === 'routine'
                                          ? 'روتین'
                                          : item.kind === 'workout'
                                          ? 'ورزش'
                                          : 'چله'}
                                      </span>
                                      {item.kind === 'chelle' && item.chelleDayLabel && (
                                        <span
                                          className="text-[10.5px] font-extrabold tabular-nums leading-none whitespace-nowrap shrink-0"
                                          style={{
                                            color: item.completed
                                              ? '#10b981'
                                              : item.chelleColor ?? '#d97706',
                                          }}
                                        >
                                          {item.chelleDayLabel}
                                        </span>
                                      )}
                                    </>
                                  )}
                                  {item.completed && item.locked && (
                                    <Lock
                                      className="h-3 w-3 text-amber-500 shrink-0"
                                      aria-label="قفل شبانه"
                                    />
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--text-muted)] tabular-nums">
                                  <span
                                    className={`font-bold ${
                                      isLateNightSlot
                                        ? 'text-indigo-600 dark:text-indigo-300'
                                        : 'text-[var(--accent)]'
                                    }`}
                                  >
                                    {schedText}
                                  </span>
                                  {isLateNightSlot && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-[9.5px] font-extrabold">
                                      بامداد فردا
                                    </span>
                                  )}
                                  {item.hasConflict && (
                                    <span className="text-rose-500 font-extrabold">
                                      تداخل زمانی
                                    </span>
                                  )}
                                  {goal && (
                                    <span
                                      className="inline-flex items-center gap-0.5 font-bold"
                                      style={{color: goal.color}}
                                    >
                                      <AppIcon name={goal.icon} className="h-2.5 w-2.5" />
                                      {goal.title}
                                    </span>
                                  )}
                                  {gamificationEnabled && skill && (
                                    <span style={{color: skill.color}} className="font-bold">
                                      {skill.name}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  onStartFocus({
                                    taskId: item.kind === 'task' ? item.id : undefined,
                                    title: item.title,
                                    skillId: item.skillId,
                                    goalId: item.goalId,
                                    goalTitle: goal?.title,
                                    goalColor: goal?.color,
                                  })
                                }
                                aria-label="شروع تمرکز"
                                className="h-8 w-8 app-control glass-inset flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer shrink-0"
                              >
                                <Timer className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          );
                        })
                      ) : continuing ? (
                        <div
                          className={`text-[10.5px] opacity-75 font-semibold ${
                            isLateNightSlot
                              ? 'text-indigo-600 dark:text-indigo-300'
                              : 'text-[var(--accent)]'
                          }`}
                        >
                          ادامه کار قبلی...
                        </div>
                      ) : (
                        <div className="text-[10px] text-[var(--text-muted)] opacity-45">
                          {isLateNightSlot ? 'بامداد آزاد' : 'وقت آزاد'}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }
);

TodayTimelineView.displayName = 'TodayTimelineView';

interface TodayMatrixViewProps {
  unifiedItems: UnifiedTodayItem[];
  skillMap: Map<string, SkillItem>;
  goalMap: Map<string, GoalItem>;
  gamificationEnabled: boolean;
  equippedEffect?: string;
  num: NumeralSystem;
  onToggleItem: (item: UnifiedTodayItem) => void;
  onStartFocus: (target: FocusTarget) => void;
}

export const TodayMatrixView: React.FC<TodayMatrixViewProps> = React.memo(
  ({
    unifiedItems,
    skillMap,
    goalMap,
    gamificationEnabled,
    equippedEffect,
    num,
    onToggleItem,
    onStartFocus,
  }) => {
    const quadrantGroups = useMemo(() => {
      const grouped: Record<TaskPriority, UnifiedTodayItem[]> = {
        urgent_important: [],
        important: [],
        urgent: [],
        normal: [],
      };
      for (const item of unifiedItems) {
        grouped[item.priority].push(item);
      }
      return grouped;
    }, [unifiedItems]);

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {PRIORITY_QUADRANTS.map((quadKey) => {
          const meta = PRIORITY_META[quadKey];
          const qItems = quadrantGroups[quadKey];
          return (
            <div
              key={quadKey}
              className="app-card p-3.5 space-y-2.5 border"
              style={{borderColor: `${meta.color}44`}}
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{backgroundColor: meta.color}}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-black truncate" style={{color: meta.color}}>
                      {meta.label}
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)] truncate">
                      {meta.desc}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-black tabular-nums text-[var(--text-muted)]">
                  {formatDigits(qItems.length, num)}
                </span>
              </div>

              {qItems.length === 0 ? (
                <p className="text-[11px] text-[var(--text-muted)] py-3 text-center opacity-70">
                  موردی در این خانه نیست
                </p>
              ) : (
                <div className="space-y-1.5">
                  {qItems.map((item) => {
                    const skill = item.skillId ? skillMap.get(item.skillId) : undefined;
                    const goal = item.goalId ? goalMap.get(item.goalId) : undefined;
                    return (
                      <div
                        key={`${item.kind}-${item.id}`}
                        className="flex items-center gap-2 py-1 border-b border-[var(--border-subtle)] last:border-b-0"
                      >
                        <button
                          type="button"
                          onClick={() => onToggleItem(item)}
                          className="h-8 w-8 -mr-1 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <AnimatedCheckBadge
                            checked={item.completed}
                            size="sm"
                            priorityColor={meta.color}
                            effectId={equippedEffect}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleItem(item)}
                          className="flex-1 min-w-0 text-right cursor-pointer"
                        >
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                            <span
                              className={`text-xs font-bold leading-snug break-words min-w-0 ${
                                item.completed
                                  ? 'line-through text-[var(--text-muted)]'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {item.title}
                            </span>
                            {(item.kind === 'routine' ||
                              item.kind === 'chelle' ||
                              item.kind === 'workout') && (
                              <>
                                <span
                                  className="text-[var(--border-strong)] text-[11px] font-normal leading-none select-none shrink-0"
                                  aria-hidden="true"
                                >
                                  |
                                </span>
                                <span
                                  className={`inline-flex items-center px-1.5 py-0.5 rounded-md border text-[10px] font-black leading-none whitespace-nowrap shrink-0 ${
                                    item.kind === 'routine'
                                      ? 'bg-rose-500/15 border-rose-500/30 text-rose-600 dark:text-rose-400'
                                      : item.kind === 'workout'
                                      ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                                      : 'bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-400'
                                  }`}
                                >
                                  {item.kind === 'routine'
                                    ? 'روتین'
                                    : item.kind === 'workout'
                                    ? 'ورزش'
                                    : 'چله'}
                                </span>
                                {item.kind === 'chelle' && item.chelleDayLabel && (
                                  <span
                                    className="text-[10px] font-extrabold tabular-nums leading-none whitespace-nowrap shrink-0"
                                    style={{
                                      color: item.completed
                                        ? '#10b981'
                                        : item.chelleColor ?? '#d97706',
                                    }}
                                  >
                                    {item.chelleDayLabel}
                                  </span>
                                )}
                              </>
                            )}
                            {item.completed && item.locked && (
                              <Lock
                                className="h-3 w-3 text-amber-500 shrink-0"
                                aria-label="قفل شبانه"
                              />
                            )}
                          </div>
                          {(goal || (gamificationEnabled && skill)) && (
                            <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[10px] font-bold">
                              {goal && (
                                <span
                                  className="inline-flex items-center gap-0.5"
                                  style={{color: goal.color}}
                                >
                                  <AppIcon name={goal.icon} className="h-2.5 w-2.5" />
                                  {goal.title}
                                </span>
                              )}
                              {gamificationEnabled && skill && (
                                <span style={{color: skill.color}}>{skill.name}</span>
                              )}
                            </div>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onStartFocus({
                              taskId: item.kind === 'task' ? item.id : undefined,
                              title: item.title,
                              skillId: item.skillId,
                              goalId: item.goalId,
                              goalTitle: goal?.title,
                              goalColor: goal?.color,
                            })
                          }
                          aria-label="شروع تمرکز"
                          className="h-7 w-7 app-control glass-inset flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer shrink-0"
                        >
                          <Timer className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }
);

TodayMatrixView.displayName = 'TodayMatrixView';
