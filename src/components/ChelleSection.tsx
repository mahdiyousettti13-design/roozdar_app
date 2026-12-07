import React, {useEffect, useMemo, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Lock,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Shield,
  ShieldAlert,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  AppIconName,
  AppSettings,
  ChelleItem,
  DayRecord,
  GoalItem,
  SkillItem,
  TaskSchedule,
  createDefaultSchedule,
} from '../types';
import {formatDigits, formatScheduleLabel, formatShortPersianDate} from '../lib/jalali';
import {isChelleCompletedLocked} from '../lib/gamification';
import {
  CHELLE_COLOR_OPTIONS,
  CHELLE_DEFAULT_TARGET_DAYS,
  CHELLE_ICON_OPTIONS,
  buildChelleReminderMessage,
  computeChelleStatus,
  getChelleDailyNotificationSlots,
  getMinutesUntilLogicalDayEnd,
} from '../lib/chelle';
import {AppIcon} from '../lib/icons';
import {registerBackHandler} from '../lib/native';
import {
  dispatchSystemNotification,
  requestNotificationPermission,
} from '../lib/notifications';
import {ScheduleEditor} from './ScheduleEditor';

interface ChelleSectionProps {
  todayKey: string;
  todayRecord?: DayRecord;
  chelles: ChelleItem[];
  skills: SkillItem[];
  goals: GoalItem[];
  settings: AppSettings;
  onSaveChelle: (chelle: ChelleItem) => void;
  onDeleteChelle: (chelleId: string) => void;
  onToggleChelleToday: (chelleId: string) => void;
  onToggleChelleActive: (chelleId: string) => void;
  onRestartChelle: (chelleId: string) => void;
  onNotifyToast: (
    title: string,
    message?: string,
    type?: 'success' | 'info' | 'warning' | 'error'
  ) => void;
}

function describeArcPath(
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number
): string {
  const startRad = (startDeg * Math.PI) / 180;
  const endRad = (endDeg * Math.PI) / 180;
  const x1 = cx + radius * Math.cos(startRad);
  const y1 = cy + radius * Math.sin(startRad);
  const x2 = cx + radius * Math.cos(endRad);
  const y2 = cy + radius * Math.sin(endRad);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export interface ChelleCircularProgressProps {
  completed: number;
  target: number;
  activeDayNumber: number;
  doneToday: boolean;
  isActive: boolean;
  isCycleCompleted: boolean;
  percent: number;
  color: string;
  numeralSystem: AppSettings['numeralSystem'];
  sizeClass?: string;
}

/**
 * 40-step segmented watch-dial circular progress ring.
 * Splits 40 days into 4 crisp 10-day decade quadrants (1–10, 11–20, 21–30, 31–40)
 * so every single day and every 10-day milestone is immediately readable.
 */
export const ChelleCircularProgress: React.FC<ChelleCircularProgressProps> = ({
  completed,
  target,
  activeDayNumber,
  doneToday,
  isActive,
  isCycleCompleted,
  percent,
  color,
  numeralSystem,
  sizeClass = 'h-[126px] w-[126px]',
}) => {
  const totalSteps = Math.max(1, Math.min(60, target));
  const cx = 68;
  const cy = 68;
  const ringR = 49;
  const activeMarkerR = 55.5;
  const isStandardForty = totalSteps === 40;

  const segments = useMemo(() => {
    const out: Array<{dayNum: number; path: string; markerPath: string}> = [];
    for (let i = 0; i < totalSteps; i++) {
      let startDeg: number;
      let endDeg: number;
      if (isStandardForty) {
        const quad = Math.floor(i / 10);
        const pos = i % 10;
        // 4 exact 90° quadrants: 1.9° outer half-gap + 10×7.0° arcs + 9×1.8° inner gaps + 1.9° outer half-gap = 90.0°
        startDeg = -90 + quad * 90 + 1.9 + pos * 8.8;
        endDeg = startDeg + 7.0;
      } else {
        const span = 360 / totalSteps;
        const gap = Math.min(2.2, span * 0.25);
        startDeg = -90 + i * span + gap / 2;
        endDeg = startDeg + (span - gap);
      }
      out.push({
        dayNum: i + 1,
        path: describeArcPath(cx, cy, ringR, startDeg, endDeg),
        markerPath: describeArcPath(cx, cy, activeMarkerR, startDeg, endDeg),
      });
    }
    return out;
  }, [totalSteps, isStandardForty]);

  const milestones = isStandardForty
    ? [
        {day: 10, x: 129, y: 68, anchor: 'middle' as const},
        {day: 20, x: 68, y: 130.5, anchor: 'middle' as const},
        {day: 30, x: 7, y: 68, anchor: 'middle' as const},
        {day: 40, x: 68, y: 8.5, anchor: 'middle' as const},
      ]
    : [];

  return (
    <div
      className={`relative ${sizeClass} shrink-0 select-none`}
      role="progressbar"
      aria-valuenow={completed}
      aria-valuemin={0}
      aria-valuemax={target}
      aria-label={formatDigits(
        `پیشرفت چله: ${completed} از ${target} روز (${percent} درصد)`,
        numeralSystem
      )}
    >
      <svg viewBox="0 0 136 136" className="h-full w-full overflow-visible">
        {/* Subtle inner hairline guide circle */}
        <circle
          cx={cx}
          cy={cy}
          r={ringR - 8}
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth={1}
          opacity={0.75}
        />

        {/* 40 discrete radial step segments */}
        {segments.map(({dayNum, path, markerPath}) => {
          const isFilled = dayNum <= completed;
          const isTodayStep =
            isActive && !doneToday && !isCycleCompleted && dayNum === activeDayNumber;
          const isMilestoneEnd = isStandardForty && dayNum % 10 === 0;

          return (
            <g key={dayNum}>
              <path
                d={path}
                fill="none"
                stroke={isFilled || isTodayStep ? color : 'var(--border-strong)'}
                strokeWidth={isFilled ? (isMilestoneEnd ? 9.5 : 8.5) : isTodayStep ? 8.5 : 7.5}
                strokeLinecap="butt"
                opacity={isFilled ? 1 : isTodayStep ? 0.32 : 0.42}
                style={{transition: 'stroke 220ms ease, opacity 220ms ease, stroke-width 220ms ease'}}
              >
                <title>{formatDigits(`روز ${dayNum}`, numeralSystem)}</title>
              </path>
              {isTodayStep && (
                <path
                  d={markerPath}
                  fill="none"
                  stroke={color}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                />
              )}
            </g>
          );
        })}

        {/* 4 decade milestone labels (10, 20, 30, 40) */}
        {milestones.map((m) => {
          const reached = completed >= m.day;
          return (
            <text
              key={m.day}
              x={m.x}
              y={m.y}
              textAnchor={m.anchor}
              dominantBaseline="central"
              fontSize="8.5"
              fontWeight="800"
              fill={reached ? color : 'var(--text-muted)'}
              opacity={reached ? 1 : 0.72}
              style={{fontVariantNumeric: 'tabular-nums'}}
            >
              {formatDigits(m.day, numeralSystem)}
            </text>
          );
        })}
      </svg>

      {/* Center Readout */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none tabular-nums">
        {isCycleCompleted ? (
          <>
            <Trophy className="h-4.5 w-4.5 mb-0.5" style={{color}} />
            <span className="text-base font-black leading-none" style={{color}}>
              {formatDigits(`${target}/${target}`, numeralSystem)}
            </span>
            <span className="text-[9.5px] font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">
              تکمیل شد
            </span>
          </>
        ) : (
          <>
            <span className="text-[22px] font-black leading-none tracking-tight" style={{color}}>
              {formatDigits(completed, numeralSystem)}
            </span>
            <span className="text-[10px] font-bold text-[var(--text-muted)] mt-0.5">
              {formatDigits(`از ${target} روز`, numeralSystem)}
            </span>
            <span className="text-[9.5px] font-extrabold text-[var(--text-secondary)] mt-0.5">
              {formatDigits(`${percent}٪`, numeralSystem)}
            </span>
          </>
        )}
      </div>
    </div>
  );
};

export const ChelleSection: React.FC<ChelleSectionProps> = ({
  todayKey,
  todayRecord,
  chelles,
  skills,
  goals,
  settings,
  onSaveChelle,
  onDeleteChelle,
  onToggleChelleToday,
  onToggleChelleActive,
  onRestartChelle,
  onNotifyToast,
}) => {
  const num = settings.numeralSystem;
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState<AppIconName>('flame');
  const [color, setColor] = useState<string>('#d97706');
  const [skillId, setSkillId] = useState<string | undefined>(undefined);
  const [goalId, setGoalId] = useState<string | undefined>(undefined);
  const [notifyEnabled, setNotifyEnabled] = useState(true);
  const [schedule, setSchedule] = useState<TaskSchedule>(() =>
    createDefaultSchedule(settings.defaultNotifyMinutes)
  );
  const [showSchedule, setShowSchedule] = useState(false);

  const [confirmAction, setConfirmAction] = useState<{
    id: string;
    kind: 'delete' | 'restart';
  } | null>(null);
  const [expandedGridIds, setExpandedGridIds] = useState<Record<string, boolean>>({});

  const toggleGridExpanded = (id: string) => {
    setExpandedGridIds((prev) => ({...prev, [id]: !prev[id]}));
  };

  useEffect(() => {
    if (!formOpen) return;
    return registerBackHandler(() => {
      setFormOpen(false);
      return true;
    });
  }, [formOpen]);

  const sortedChelles = useMemo(
    () => [...chelles].sort((a, b) => Number(b.active) - Number(a.active) || a.order - b.order),
    [chelles]
  );

  const dailySlots = useMemo(
    () => getChelleDailyNotificationSlots(settings.dayStartHour),
    [settings.dayStartHour]
  );

  const minsLeftToday = getMinutesUntilLogicalDayEnd(settings.dayStartHour);
  const hoursLeftToday = Math.floor(minsLeftToday / 60);
  const remMinsToday = minsLeftToday % 60;

  const skillMap = useMemo(() => new Map(skills.map((s) => [s.id, s])), [skills]);
  const goalMap = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals]);
  const activeGoals = useMemo(() => goals.filter((g) => g.status === 'active'), [goals]);

  const openNewForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setIcon('flame');
    setColor('#d97706');
    setSkillId(undefined);
    setGoalId(undefined);
    setNotifyEnabled(true);
    setSchedule(createDefaultSchedule(settings.defaultNotifyMinutes));
    setShowSchedule(false);
    setFormOpen(true);
  };

  const openEditForm = (ch: ChelleItem) => {
    setEditingId(ch.id);
    setTitle(ch.title);
    setDescription(ch.description ?? '');
    setIcon(ch.icon);
    setColor(ch.color);
    setSkillId(ch.skillId);
    setGoalId(ch.goalId);
    setNotifyEnabled(ch.notifyEnabled !== false);
    setSchedule(ch.schedule ? {...ch.schedule} : createDefaultSchedule(settings.defaultNotifyMinutes));
    setShowSchedule(Boolean(ch.schedule && ch.schedule.mode !== 'none'));
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;

    const existing = editingId ? chelles.find((c) => c.id === editingId) : undefined;
    const savedSchedule = showSchedule && schedule.mode !== 'none' ? {...schedule} : undefined;

    if (notifyEnabled) {
      // Prompt notification permission smoothly when creating/enabling a Chelle with 5h alerts
      void requestNotificationPermission();
    }

    const next: ChelleItem = existing
      ? {
          ...existing,
          title: trimmed,
          description: description.trim() || undefined,
          icon,
          color,
          skillId,
          goalId,
          notifyEnabled,
          schedule: savedSchedule,
        }
      : {
          id: `chelle_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title: trimmed,
          description: description.trim() || undefined,
          targetDays: CHELLE_DEFAULT_TARGET_DAYS,
          startDateKey: todayKey,
          createdAt: Date.now(),
          active: true,
          icon,
          color,
          skillId,
          goalId,
          notifyEnabled,
          schedule: savedSchedule,
          completedDates: [],
          bestStreak: 0,
          completedCycles: 0,
          resetCount: 0,
          order: chelles.length,
        };

    onSaveChelle(next);
    setFormOpen(false);
  };

  const handleTestChelleAlert = async (ch: ChelleItem) => {
    const perm = await requestNotificationPermission();
    // Pick the urgent late-day slot when <7 hours left so user previews the exact escalating tone
    const slot =
      hoursLeftToday <= 2
        ? dailySlots[3]
        : hoursLeftToday <= 7
        ? dailySlots[2]
        : dailySlots[2];
    const msg = buildChelleReminderMessage(ch, todayKey, slot, num);
    const sent = perm === 'granted' ? await dispatchSystemNotification(msg.title, msg.body) : false;
    onNotifyToast(
      msg.title,
      sent ? msg.body : `${msg.body} (مجوز اعلان خاموش است)`,
      'warning'
    );
  };

  const activeCount = chelles.filter((c) => c.active).length;
  const doneTodayCount = chelles.filter(
    (c) => c.active && computeChelleStatus(c, todayKey).doneToday
  ).length;

  return (
    <div className="space-y-4">
      {/* Section Header */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h2 className="text-sm font-black text-[var(--text-primary)]">
            چله‌نشینی ۴۰ روزه ({formatDigits(chelles.length, num)})
          </h2>
          {activeCount > 0 && (
            <p className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
              {formatDigits(
                `${doneTodayCount} از ${activeCount} چله فعال امروز انجام شده · ${hoursLeftToday} ساعت و ${remMinsToday} دقیقه تا پایان روز`,
                num
              )}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => openNewForm()}
          className="min-h-[40px] px-3.5 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>چله جدید</span>
        </button>
      </div>

      {/* Rules & 5-Hour Alert Summary Line (clean hairline inset, zero heavy callout border) */}
      <div className="p-3 app-control glass-inset flex items-start gap-2.5 text-[11px] text-[var(--text-secondary)] leading-relaxed">
        <BellRing className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
        <div className="min-w-0 space-y-0.5">
          <div className="font-extrabold text-[var(--text-primary)]">
            ۲ روز محافظ خودکار + یادآوری هر ۵ ساعت
          </div>
          <p className="text-[var(--text-muted)] tabular-nums">
            هر چله در طول دوره{' '}
            <span className="font-bold text-sky-600 dark:text-sky-400">
              {formatDigits('۲ روز محافظ', num)}
            </span>{' '}
            دارد؛ اگر تا ۲ روز انجام نشود روزشمار حفظ می‌شود و از روز سوم صفر می‌گردد. ساعت‌های اعلان:{' '}
            <span className="font-bold text-[var(--text-secondary)]">
              {dailySlots.map((s) => formatDigits(s.displayTime, num)).join(' · ')}
            </span>{' '}
            (به‌محض تیک زدن متوقف می‌شود).
          </p>
        </div>
      </div>

      {/* Empty State */}
      {sortedChelles.length === 0 ? (
        <div className="py-6 px-3.5 text-center space-y-3 app-control glass-inset">
          <Flame className="mx-auto h-9 w-9 text-amber-500" />
          <p className="text-sm font-black text-[var(--text-primary)]">
            هنوز چله‌ای شروع نکرده‌اید
          </p>
          <button
            type="button"
            onClick={() => openNewForm()}
            className="min-h-[42px] px-4 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>ساخت اولین چله</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedChelles.map((ch) => {
            const st = computeChelleStatus(ch, todayKey);
            const target = ch.targetDays || CHELLE_DEFAULT_TARGET_DAYS;
            const skill = ch.skillId ? skillMap.get(ch.skillId) : undefined;
            const goal = ch.goalId ? goalMap.get(ch.goalId) : undefined;
            const schedLabel = ch.schedule ? formatScheduleLabel(ch.schedule, num) : null;
            const isEveningUrgent = ch.active && !st.doneToday && !st.isCycleCompleted && hoursLeftToday <= 6;
            const lockedToday = Boolean(
              todayRecord && st.doneToday && isChelleCompletedLocked(todayRecord, ch.id)
            );
            const isConfirming = confirmAction?.id === ch.id;

            return (
              <article
                key={ch.id}
                className={`p-3.5 app-control border space-y-3 transition-opacity ${
                  ch.active
                    ? 'glass-inset border-[var(--border-strong)]'
                    : 'glass-inset border-[var(--border-subtle)] opacity-65'
                }`}
              >
                {/* Top Row: Icon, Title, Clean Unboxed Metadata */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    {st.isCycleCompleted ? (
                      <Trophy className="h-5 w-5 shrink-0 mt-0.5" style={{color: ch.color}} />
                    ) : (
                      <AppIcon
                        name={ch.icon}
                        className="h-5 w-5 shrink-0 mt-0.5"
                        style={{color: ch.color}}
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <h3 className="text-sm font-black text-[var(--text-primary)] truncate">
                          {ch.title}
                        </h3>
                        {!ch.active && (
                          <span className="text-[10px] font-bold text-[var(--text-muted)] shrink-0">
                            · متوقف
                          </span>
                        )}
                      </div>
                      {ch.description && (
                        <p className="text-[11px] text-[var(--text-secondary)] leading-snug line-clamp-2">
                          {ch.description}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10.5px] text-[var(--text-muted)] tabular-nums pt-0.5">
                        <span>شروع {formatShortPersianDate(ch.startDateKey, num)}</span>
                        <span aria-hidden="true">·</span>
                        <span>رکورد {formatDigits(st.bestStreak, num)} روز</span>
                        {ch.resetCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>صفرشده {formatDigits(ch.resetCount, num)} بار</span>
                          </>
                        )}
                        {ch.completedCycles > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                              {formatDigits(`${ch.completedCycles} چله کامل`, num)}
                            </span>
                          </>
                        )}
                        {schedLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-0.5">
                              <Clock className="h-3 w-3" />
                              {schedLabel}
                            </span>
                          </>
                        )}
                        {skill && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span style={{color: skill.color}} className="font-bold">
                              {skill.name}
                            </span>
                          </>
                        )}
                        {goal && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span style={{color: goal.color}} className="font-bold">
                              {goal.title}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Compact 2-Day Shield Indicator */}
                  <div
                    title={formatDigits(
                      `${st.shieldsRemaining} از ${st.maxShields} روز محافظ باقی‌مانده (در روز سوم غیبت چله صفر می‌شود)`,
                      num
                    )}
                    className={`px-2 py-1 rounded-lg border inline-flex items-center gap-1 shrink-0 tabular-nums ${
                      st.shieldsRemaining === 0 && st.currentStreak > 0 && !st.isCycleCompleted
                        ? 'bg-rose-500/12 border-rose-500/30 text-rose-600 dark:text-rose-400'
                        : 'bg-sky-500/10 border-sky-500/25 text-sky-600 dark:text-sky-400'
                    }`}
                  >
                    <div className="flex items-center gap-0.5">
                      {Array.from({length: st.maxShields}, (_, idx) => {
                        const available = idx < st.shieldsRemaining;
                        return (
                          <Shield
                            key={idx}
                            className={`h-3 w-3 ${
                              available ? 'fill-current' : 'opacity-25'
                            }`}
                          />
                        );
                      })}
                    </div>
                    <span className="text-[10px] font-black leading-none whitespace-nowrap">
                      {formatDigits(`${st.shieldsRemaining}/${st.maxShields}`, num)}
                    </span>
                  </div>
                </div>

                {/* Shield Consumed / Reset / End-of-Day Urgent Notices */}
                {ch.active && st.shieldUsedYesterday && (
                  <div className="px-3 py-2 rounded-xl bg-sky-500/12 border border-sky-500/25 text-[11px] font-bold text-sky-700 dark:text-sky-300 flex items-center gap-2 tabular-nums">
                    <Shield className="h-3.5 w-3.5 shrink-0 fill-current" />
                    <span>
                      {st.shieldsRemaining === 0
                        ? formatDigits(
                            'دیروز انجام نشد و آخرین روز محافظ مصرف شد (۰ از ۲ باقی‌مانده). اگر امروز یا یک روز دیگر انجام ندهید روزشمار صفر می‌شود.',
                            num
                          )
                        : formatDigits(
                            `دیروز انجام نشد اما با روز محافظ چله حفظ شد (${st.shieldsRemaining} از ${st.maxShields} محافظ باقی‌مانده).`,
                            num
                          )}
                    </span>
                  </div>
                )}

                {ch.active &&
                  !st.shieldUsedYesterday &&
                  !st.doneToday &&
                  !st.isCycleCompleted &&
                  st.currentStreak > 0 &&
                  st.shieldsRemaining === 0 &&
                  !isEveningUrgent && (
                    <div className="px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/25 text-[11px] font-bold text-rose-600 dark:text-rose-300 flex items-center gap-2">
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        هر ۲ روز محافظ این چله مصرف شده؛ در صورت انجام ندادن یک روز دیگر، روزشمار صفر می‌شود.
                      </span>
                    </div>
                  )}

                {ch.active && st.wasBrokenByMissedDay && (
                  <div className="px-3 py-2 rounded-xl bg-rose-500/12 border border-rose-500/25 text-[11px] font-bold text-rose-600 dark:text-rose-300 flex items-center gap-2">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {formatDigits(
                        'با رسیدن به ۳ روز غیبت در طول دوره، روزشمار چله صفر شد. امروز از روز ۱ با ۲ روز محافظ جدید شروع می‌شود.',
                        num
                      )}
                    </span>
                  </div>
                )}

                {isEveningUrgent && (
                  <div className="px-3 py-2 rounded-xl bg-amber-500/14 border border-amber-500/30 text-[11px] font-bold text-amber-700 dark:text-amber-300 flex items-center gap-2 tabular-nums">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {st.currentStreak > 0 && st.shieldsRemaining > 0
                        ? formatDigits(
                            `نزدیک به پایان روز! ${hoursLeftToday} ساعت و ${remMinsToday} دقیقه فرصت دارید تا روز محافظ (${st.shieldsRemaining}/${st.maxShields}) مصرف نشود.`,
                            num
                          )
                        : formatDigits(
                            `نزدیک به پایان روز! ${hoursLeftToday} ساعت و ${remMinsToday} دقیقه فرصت دارید وگرنه روزشمار صفر می‌شود.`,
                            num
                          )}
                    </span>
                  </div>
                )}

                {st.isCycleCompleted && (
                  <div className="px-3 py-2 rounded-xl bg-emerald-500/14 border border-emerald-500/30 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5">
                      <Trophy className="h-4 w-4 shrink-0" />
                      <span>آفرین! چله ۴۰ روزه با موفقیت کامل شد.</span>
                    </span>
                    <button
                      type="button"
                      disabled={lockedToday}
                      title={
                        lockedToday
                          ? 'چله امروز پس از ثبت گزارش شبانه قفل شده و فعلاً قابل ریست نیست'
                          : undefined
                      }
                      onClick={() => onRestartChelle(ch.id)}
                      className="min-h-[30px] px-2.5 rounded-lg bg-emerald-600 text-white text-[10.5px] font-extrabold cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      شروع دور جدید
                    </button>
                  </div>
                )}

                {/* Stepped 40-Day Circular Progress + 4 Decade Stage Breakdown */}
                <div className="flex items-center gap-4 pt-0.5">
                  <ChelleCircularProgress
                    completed={st.cycleProgressDays}
                    target={target}
                    activeDayNumber={st.activeDayNumber}
                    doneToday={st.doneToday}
                    isActive={ch.active}
                    isCycleCompleted={st.isCycleCompleted}
                    percent={st.percent}
                    color={ch.color}
                    numeralSystem={num}
                  />

                  <div className="flex-1 min-w-0 space-y-2">
                    {[
                      {stage: 1, label: 'دهه اول', from: 1, to: 10},
                      {stage: 2, label: 'دهه دوم', from: 11, to: 20},
                      {stage: 3, label: 'دهه سوم', from: 21, to: 30},
                      {stage: 4, label: 'دهه چهارم', from: 31, to: target},
                    ].map(({stage, label, from, to}) => {
                      const stageLen = Math.max(1, to - from + 1);
                      const doneInStage = Math.max(
                        0,
                        Math.min(stageLen, st.cycleProgressDays - (from - 1))
                      );
                      const isStageCurrent =
                        ch.active &&
                        !st.isCycleCompleted &&
                        st.activeDayNumber >= from &&
                        st.activeDayNumber <= to;
                      const isStageComplete = doneInStage >= stageLen;

                      return (
                        <div key={stage} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[10.5px] tabular-nums">
                            <span
                              className={`font-bold truncate ${
                                isStageComplete || isStageCurrent
                                  ? 'text-[var(--text-primary)]'
                                  : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {label}
                              <span className="text-[9.5px] text-[var(--text-muted)] font-normal mr-1">
                                ({formatDigits(`${from} تا ${to}`, num)})
                              </span>
                            </span>
                            <span
                              className="font-extrabold shrink-0"
                              style={
                                isStageComplete
                                  ? {color: ch.color}
                                  : {color: 'var(--text-secondary)'}
                              }
                            >
                              {formatDigits(`${doneInStage}/${stageLen}`, num)}
                            </span>
                          </div>
                          <div className="grid grid-cols-10 gap-[2px]">
                            {Array.from({length: stageLen}, (_, idx) => {
                              const dNum = from + idx;
                              const filled = dNum <= st.cycleProgressDays;
                              const todayMark =
                                ch.active &&
                                !st.doneToday &&
                                !st.isCycleCompleted &&
                                dNum === st.activeDayNumber;
                              return (
                                <span
                                  key={dNum}
                                  className="h-1.5 rounded-[2px] transition-colors"
                                  style={{
                                    backgroundColor: filled
                                      ? ch.color
                                      : todayMark
                                      ? `${ch.color}66`
                                      : 'var(--border-strong)',
                                    opacity: filled ? 1 : todayMark ? 1 : 0.38,
                                  }}
                                />
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}

                    <div className="flex items-center justify-between pt-0.5 text-[10px] text-[var(--text-muted)] tabular-nums">
                      <span>
                        {st.isCycleCompleted
                          ? 'تمام ۴۰ مرحله کامل شده'
                          : formatDigits(`${st.daysRemaining} روز باقی‌مانده`, num)}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleGridExpanded(ch.id)}
                        className="inline-flex items-center gap-0.5 font-bold text-[var(--accent)] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        <span>
                          {expandedGridIds[ch.id] ? 'بستن جدول' : 'جدول ۴۰ روز'}
                        </span>
                        {expandedGridIds[ch.id] ? (
                          <ChevronUp className="h-3 w-3" />
                        ) : (
                          <ChevronDown className="h-3 w-3" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Optional expandable numbered 40-Day Grid (10 columns × 4 rows) */}
                {expandedGridIds[ch.id] && (
                  <div
                    className="grid grid-cols-10 gap-1 pt-1"
                    aria-label={formatDigits(
                      `شبکه پیشرفت ${st.cycleProgressDays} از ${target} روز`,
                      num
                    )}
                  >
                    {Array.from({length: Math.min(40, target)}, (_, i) => {
                      const dayNum = i + 1;
                      const isFilled = dayNum <= st.cycleProgressDays;
                      const isTodayTarget =
                        ch.active &&
                        !st.doneToday &&
                        !st.isCycleCompleted &&
                        dayNum === st.activeDayNumber;
                      return (
                        <div
                          key={dayNum}
                          title={formatDigits(`روز ${dayNum}`, num)}
                          className="h-6 rounded-md flex items-center justify-center text-[9.5px] font-extrabold tabular-nums transition-colors"
                          style={
                            isFilled
                              ? {backgroundColor: ch.color, color: '#ffffff'}
                              : isTodayTarget
                              ? {
                                  backgroundColor: `${ch.color}18`,
                                  border: `1.5px solid ${ch.color}`,
                                  color: ch.color,
                                }
                              : {
                                  backgroundColor: 'var(--bg-surface)',
                                  border: '1px solid var(--border-subtle)',
                                  color: 'var(--text-muted)',
                                }
                          }
                        >
                          {formatDigits(dayNum, num)}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Primary Today Check Button + Utility Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)]">
                  {ch.active ? (
                    <button
                      type="button"
                      onClick={() => onToggleChelleToday(ch.id)}
                      title={
                        lockedToday
                          ? 'پس از ثبت گزارش شبانه قفل شده و قابل برگشت نیست'
                          : undefined
                      }
                      className={`min-h-[40px] px-3.5 app-control text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-transform active:scale-[0.97] ${
                        st.doneToday
                          ? 'bg-emerald-500/18 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35'
                          : 'text-white'
                      }`}
                      style={st.doneToday ? undefined : {backgroundColor: ch.color}}
                    >
                      <Check className="h-4 w-4" strokeWidth={2.7} />
                      <span>
                        {st.doneToday
                          ? formatDigits(`روز ${st.cycleProgressDays} تیک خورد`, num)
                          : formatDigits(`ثبت انجام روز ${st.activeDayNumber}`, num)}
                      </span>
                      {lockedToday && (
                        <Lock className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onToggleChelleActive(ch.id)}
                      className="min-h-[40px] px-3 app-control glass-inset border border-[var(--border-strong)] text-xs font-bold text-[var(--accent)] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>فعال‌سازی مجدد</span>
                    </button>
                  )}

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onSaveChelle({
                          ...ch,
                          notifyEnabled: !ch.notifyEnabled,
                        })
                      }
                      title={
                        ch.notifyEnabled
                          ? 'اعلان ۵ ساعته فعال است (برای خاموش کردن بزنید)'
                          : 'اعلان ۵ ساعته خاموش است'
                      }
                      aria-label="تغییر وضعیت اعلان ۵ ساعته"
                      className={`h-9 w-9 app-control border flex items-center justify-center cursor-pointer transition-colors ${
                        ch.notifyEnabled
                          ? 'bg-amber-500/14 border-amber-500/30 text-amber-600 dark:text-amber-300'
                          : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      {ch.notifyEnabled ? (
                        <Bell className="h-4 w-4" />
                      ) : (
                        <BellOff className="h-4 w-4" />
                      )}
                    </button>
                    {ch.active && ch.notifyEnabled && (
                      <button
                        type="button"
                        onClick={() => void handleTestChelleAlert(ch)}
                        title="ارسال نوتیفیکیشن تستی چله"
                        aria-label="تست اعلان چله"
                        className="h-9 px-2.5 app-control border border-[var(--border-subtle)] hover:border-[var(--accent)] text-[10.5px] font-bold text-[var(--text-secondary)] cursor-pointer whitespace-nowrap"
                      >
                        تست اعلان
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditForm(ch)}
                      aria-label="ویرایش چله"
                      className="h-9 w-9 app-control border border-[var(--border-subtle)] hover:border-[var(--accent)] text-[var(--text-secondary)] flex items-center justify-center cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={lockedToday}
                      onClick={() => setConfirmAction({id: ch.id, kind: 'restart'})}
                      title={
                        lockedToday
                          ? 'چله امروز پس از ثبت گزارش شبانه قفل شده و فعلاً قابل ریست نیست'
                          : 'شروع مجدد از روز ۱'
                      }
                      aria-label="شروع مجدد چله"
                      className="h-9 w-9 app-control border border-[var(--border-subtle)] hover:border-amber-500 text-[var(--text-secondary)] flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmAction({id: ch.id, kind: 'delete'})}
                      aria-label="حذف چله"
                      className="h-9 w-9 app-control border border-[var(--border-subtle)] hover:border-rose-500 text-rose-500 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inline Confirmation Bar */}
                {isConfirming && (
                  <div className="p-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[var(--text-primary)]">
                      {confirmAction.kind === 'delete'
                        ? 'این چله حذف شود؟'
                        : 'روزشمار صفر شده و از امروز (روز ۱) دوباره شروع شود؟'}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (confirmAction.kind === 'delete') {
                            onDeleteChelle(ch.id);
                          } else {
                            onRestartChelle(ch.id);
                          }
                          setConfirmAction(null);
                        }}
                        className="min-h-[34px] px-3 rounded-lg bg-rose-500 text-white font-extrabold cursor-pointer"
                      >
                        تایید
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="min-h-[34px] px-2.5 rounded-lg glass-inset text-[var(--text-secondary)] font-bold cursor-pointer"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Chelle Modal Sheet */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {formOpen && (
              <motion.div
                initial={{opacity: 0}}
                animate={{opacity: 1}}
                exit={{opacity: 0}}
                dir="rtl"
                className="fixed inset-0 z-[74] bg-black/65 flex items-end sm:items-center justify-center p-0 sm:p-4 keyboard-safe-overlay"
                onClick={() => setFormOpen(false)}
              >
                <motion.div
                  initial={{y: '100%'}}
                  animate={{y: 0}}
                  exit={{y: '100%'}}
                  transition={{type: 'spring', damping: 32, stiffness: 320}}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl app-card-strong border-t sm:border border-[var(--border-strong)] p-5 pb-10 space-y-4 keyboard-safe-sheet"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AppIcon
                        name={icon}
                        className="h-5 w-5 shrink-0"
                        style={{color}}
                      />
                      <div>
                        <h3 className="text-base font-black text-[var(--text-primary)]">
                          {editingId ? 'ویرایش چله ۴۰ روزه' : 'شروع چله ۴۰ روزه جدید'}
                        </h3>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          هر روز خودکار با برچسب چله در برنامه شما ثبت می‌شود
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFormOpen(false)}
                      aria-label="بستن"
                      className="h-10 w-10 app-control glass-inset flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
                    <label className="block space-y-1">
                      <span className="text-xs font-extrabold text-[var(--text-primary)]">
                        عنوان کار چله *
                      </span>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="مثلاً: مطالعه ۳۰ دقیقه کتاب یا تلاوت روزانه"
                        className="w-full min-h-[44px] px-3.5 app-control glass-inset text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">
                        توضیح یا نیت چله (اختیاری)
                      </span>
                      <input
                        type="text"
                        maxLength={140}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="چرا این ۴۰ روز برایت مهم است؟"
                        className="w-full min-h-[42px] px-3.5 app-control glass-inset text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                      />
                    </label>

                    {/* Color Picker */}
                    <div className="space-y-1.5">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">رنگ</span>
                      <div className="flex flex-wrap items-center gap-2">
                        {CHELLE_COLOR_OPTIONS.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setColor(hex)}
                            aria-label={`انتخاب رنگ ${hex}`}
                            className="h-8 w-8 rounded-full flex items-center justify-center cursor-pointer transition-transform active:scale-90"
                            style={{
                              backgroundColor: hex,
                              boxShadow:
                                color === hex ? `0 0 0 2px var(--bg-surface), 0 0 0 4px ${hex}` : 'none',
                            }}
                          >
                            {color === hex && <Check className="h-4 w-4 text-white" strokeWidth={3} />}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Icon Picker */}
                    <div className="space-y-1.5">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">آیکون</span>
                      <div className="grid grid-cols-6 gap-1.5">
                        {CHELLE_ICON_OPTIONS.map((ic) => (
                          <button
                            key={ic}
                            type="button"
                            onClick={() => setIcon(ic)}
                            className={`h-10 app-control border flex items-center justify-center cursor-pointer transition-colors ${
                              icon === ic
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                                : 'glass-inset border-[var(--border-subtle)] text-[var(--text-secondary)]'
                            }`}
                          >
                            <AppIcon name={ic} className="h-4 w-4" />
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Every-5-hour Notification Toggle */}
                    <div className="p-3 app-control glass-inset flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[var(--text-primary)]">
                          یادآوری خودکار هر ۵ ساعت (توصیه‌شده)
                        </div>
                        <div className="text-[10.5px] text-[var(--text-muted)] leading-snug">
                          در ساعات {dailySlots.map((s) => formatDigits(s.displayTime, num)).join('، ')} تا زمان تیک خوردن؛ همراه با هشدار صفر شدن در پایان روز.
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={notifyEnabled}
                        onClick={() => setNotifyEnabled((v) => !v)}
                        className="relative inline-flex h-7 w-12 items-center rounded-full transition-all shrink-0 cursor-pointer"
                        style={{
                          background: notifyEnabled ? 'var(--accent-grad)' : 'var(--border-strong)',
                        }}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200 ${
                            notifyEnabled ? '-translate-x-1' : '-translate-x-6'
                          }`}
                        />
                      </button>
                    </div>

                    {/* Optional Skill & Goal Link */}
                    <div className={`grid grid-cols-1 ${skills.length > 0 ? 'sm:grid-cols-2' : ''} gap-2.5`}>
                      {skills.length > 0 && (
                        <label className="block space-y-1">
                          <span className="text-[11px] font-bold text-[var(--text-secondary)]">
                            اتصال به مهارت (اختیاری)
                          </span>
                          <select
                            value={skillId ?? ''}
                            onChange={(e) => setSkillId(e.target.value || undefined)}
                            className="w-full min-h-[40px] px-2.5 app-control glass-inset text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                          >
                            <option value="">بدون مهارت</option>
                            {skills.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      <label className="block space-y-1">
                        <span className="text-[11px] font-bold text-[var(--text-secondary)]">
                          اتصال به هدف (اختیاری)
                        </span>
                        <select
                          value={goalId ?? ''}
                          onChange={(e) => setGoalId(e.target.value || undefined)}
                          className="w-full min-h-[40px] px-2.5 app-control glass-inset text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                        >
                          <option value="">بدون هدف</option>
                          {goals
                            .filter((g) => g.status === 'active' || g.id === goalId)
                            .map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.title}
                              </option>
                            ))}
                        </select>
                      </label>
                    </div>

                    {/* Optional preferred time of day for Timeline view */}
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => setShowSchedule((v) => !v)}
                        className="text-xs font-bold text-[var(--accent)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Clock className="h-3.5 w-3.5" />
                        <span>
                          {showSchedule
                            ? 'بستن زمان پیشنهادی روزانه'
                            : 'تعیین ساعت پیشنهادی در خط زمان (اختیاری)'}
                        </span>
                      </button>
                      {showSchedule && (
                        <ScheduleEditor
                          schedule={schedule}
                          onChange={setSchedule}
                          numeralSystem={num}
                        />
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={!title.trim()}
                      className="w-full min-h-[46px] app-control btn-accent-grad text-sm font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45"
                    >
                      <Flame className="h-4.5 w-4.5" />
                      <span>{editingId ? 'ذخیره تغییرات چله' : 'شروع چله ۴۰ روزه'}</span>
                    </button>
                  </form>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
};
