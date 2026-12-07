import React, {useMemo, useState} from 'react';
import {
  ArrowUpRight,
  CalendarClock,
  Check,
  Clock,
  Coins,
  Flame,
  Lock,
  Minus,
  Plus,
  Settings,
  Shield,
  Sparkles,
  Target,
  X,
  Zap,
} from 'lucide-react';
import {
  AppSettings,
  DayRecord,
  GOAL_HORIZON_META,
  GamificationState,
  RoutineItem,
} from '../types';
import {
  diffDateKeysInDays,
  formatDigits,
  formatShortPersianDate,
} from '../lib/jalali';
import {computeDayProgress, getActiveRoutinesForDate} from '../lib/stats';
import {
  computeChelleStatus,
  getActiveChellesForDate,
  getMinutesUntilLogicalDayEnd,
} from '../lib/chelle';
import {
  getOverallLevelInfo,
  getSkillLevelInfo,
  isChelleCompletedLocked,
  isRoutineCompletedLocked,
  isSubtaskCompletedLocked,
  isTaskCompletedLocked,
} from '../lib/gamification';
import {computeGoalEffortStats} from '../lib/goals';
import {AppIcon} from '../lib/icons';
import {ChelleCircularProgress} from './ChelleSection';
import {
  type SingleWidgetSettings,
  WIDGET_CATALOG_META,
  type WidgetKind,
  type WidgetSizePreset,
  type WidgetSurfaceStyle,
  loadSingleWidgetSettings,
  saveSingleWidgetSettings,
} from '../lib/widgetBridge';

export type WidgetNavTarget =
  | 'today'
  | 'plan'
  | 'chelle'
  | 'skills'
  | 'goals'
  | 'habits'
  | 'events'
  | 'routines';

export interface WidgetRuntimeProps {
  todayKey: string;
  todayRecord: DayRecord;
  days: Record<string, DayRecord>;
  routines: RoutineItem[];
  gamification: GamificationState;
  settings: AppSettings;
  onToggleTask: (taskId: string) => void;
  onToggleSubtask?: (taskId: string, subtaskId: string) => void;
  onToggleRoutine: (routineId: string) => void;
  onToggleChelle: (chelleId: string) => void;
  onTriggerHabit: (habitId: string, direction: 'pos' | 'neg') => void;
  onNavigateSection?: (target: WidgetNavTarget) => void;
}

const SURFACE_OPTIONS: Array<{id: WidgetSurfaceStyle; label: string}> = [
  {id: 'theme', label: 'تم برنامه'},
  {id: 'glass', label: 'شیشه‌ای'},
  {id: 'accent', label: 'رنگی تاکیدی'},
  {id: 'contrast', label: 'تیره یکدست'},
];

const SIZE_OPTIONS: Array<{id: WidgetSizePreset; label: string}> = [
  {id: 'compact', label: 'فشرده'},
  {id: 'expanded', label: 'بزرگ'},
];

function getWidgetSurfaceStyles(
  surface: WidgetSurfaceStyle,
  opacityPercent: number
): {
  className: string;
  style?: React.CSSProperties;
  isForcedDark: boolean;
} {
  const alpha = Math.max(65, Math.min(100, Math.round(opacityPercent)));
  if (surface === 'glass') {
    const topAlpha = Math.max(48, Math.round(alpha * 0.76));
    const botAlpha = Math.max(38, Math.round(alpha * 0.6));
    return {
      className:
        'rounded-[24px] border backdrop-blur-xl shadow-[0_14px_34px_-14px_rgba(0,0,0,0.45)] overflow-hidden',
      style: {
        background: `linear-gradient(155deg, color-mix(in srgb, var(--bg-card) ${topAlpha}%, transparent) 0%, color-mix(in srgb, var(--bg-surface) ${botAlpha}%, transparent) 100%)`,
        borderColor: 'color-mix(in srgb, var(--text-primary) 16%, transparent)',
      },
      isForcedDark: false,
    };
  }
  if (surface === 'accent') {
    return {
      className:
        'rounded-[24px] border shadow-[0_14px_34px_-14px_var(--accent-glow)] overflow-hidden',
      style: {
        background: `radial-gradient(130% 100% at 100% 0%, color-mix(in srgb, var(--accent) 24%, color-mix(in srgb, var(--bg-card) ${alpha}%, transparent)) 0%, color-mix(in srgb, var(--bg-card) ${alpha}%, transparent) 72%)`,
        borderColor: 'color-mix(in srgb, var(--accent) 36%, var(--border-subtle))',
      },
      isForcedDark: false,
    };
  }
  if (surface === 'contrast') {
    return {
      className:
        'rounded-[24px] border border-white/12 text-slate-100 shadow-[0_18px_38px_-14px_rgba(0,0,0,0.72)] overflow-hidden',
      style: {
        backgroundColor: `rgba(10, 16, 30, ${(alpha / 100).toFixed(2)})`,
      },
      isForcedDark: true,
    };
  }
  return {
    className:
      'rounded-[24px] border border-[var(--border-strong)] shadow-[0_12px_28px_-14px_rgba(0,0,0,0.32)] overflow-hidden',
    style: {
      backgroundColor: `color-mix(in srgb, var(--bg-card) ${alpha}%, transparent)`,
    },
    isForcedDark: false,
  };
}

interface MiniRingProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
}

const MiniRing: React.FC<MiniRingProps> = ({
  percent,
  size = 42,
  strokeWidth = 4.5,
  color = 'var(--accent)',
  trackColor = 'var(--border-strong)',
}) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - clamped / 100);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 shrink-0">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={trackColor}
        strokeWidth={strokeWidth}
        opacity={0.35}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeDasharray={c}
        strokeDashoffset={offset}
        strokeLinecap="round"
        style={{transition: 'stroke-dashoffset 280ms ease'}}
      />
    </svg>
  );
};

interface SingleWidgetCardProps extends WidgetRuntimeProps {
  kind: WidgetKind;
  widgetConfig: SingleWidgetSettings;
  onUpdateWidgetConfig: (next: SingleWidgetSettings) => void;
}

export const WidgetCardView: React.FC<SingleWidgetCardProps> = ({
  kind,
  widgetConfig,
  onUpdateWidgetConfig,
  todayKey,
  todayRecord,
  days,
  routines,
  gamification,
  settings,
  onToggleTask,
  onToggleSubtask,
  onToggleRoutine,
  onToggleChelle,
  onTriggerHabit,
  onNavigateSection,
}) => {
  const num = settings.numeralSystem;
  const [configOpen, setConfigOpen] = useState(false);

  const chelles = gamification.chelles ?? [];
  const activeChelles = useMemo(
    () => getActiveChellesForDate(todayKey, chelles),
    [todayKey, chelles]
  );
  const activeRoutines = useMemo(
    () => getActiveRoutinesForDate(todayKey, routines),
    [todayKey, routines]
  );
  const dayProgress = useMemo(
    () =>
      computeDayProgress(
        todayRecord,
        routines,
        settings.includeRoutinesInProgress,
        todayKey,
        chelles
      ),
    [todayRecord, routines, settings.includeRoutinesInProgress, todayKey, chelles]
  );

  const surf = getWidgetSurfaceStyles(widgetConfig.surface, widgetConfig.opacityPercent);
  const primaryText = surf.isForcedDark ? 'text-slate-100' : 'text-[var(--text-primary)]';
  const secondaryText = surf.isForcedDark ? 'text-slate-300' : 'text-[var(--text-secondary)]';
  const mutedText = surf.isForcedDark ? 'text-slate-400' : 'text-[var(--text-muted)]';
  const dividerClass = surf.isForcedDark ? 'divide-white/10' : 'divide-[var(--border-subtle)]/75';
  const insetRowClass = surf.isForcedDark
    ? 'bg-white/[0.05] border-white/10'
    : 'bg-[var(--bg-surface)]/75 border-[var(--border-subtle)]';
  const trackColor = surf.isForcedDark ? 'rgba(255,255,255,0.22)' : 'var(--border-strong)';

  const renderHeaderActions = (target: WidgetNavTarget, label?: string) => (
    <div className="flex items-center gap-1 shrink-0">
      <button
        type="button"
        onClick={() => setConfigOpen((v) => !v)}
        title="تنظیمات این ویجت"
        aria-label="تنظیمات این ویجت"
        className={`h-7 w-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
          configOpen
            ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
            : surf.isForcedDark
            ? 'text-slate-400 hover:text-white hover:bg-white/10'
            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
        }`}
      >
        {configOpen ? <X className="h-3.5 w-3.5" /> : <Settings className="h-3.5 w-3.5" />}
      </button>
      {label && onNavigateSection && (
        <button
          type="button"
          onClick={() => onNavigateSection(target)}
          className="text-[10.5px] font-extrabold text-[var(--accent)] inline-flex items-center gap-0.5 hover:underline whitespace-nowrap cursor-pointer"
        >
          <span>{label}</span>
          <ArrowUpRight className="h-3 w-3" />
        </button>
      )}
    </div>
  );

  const countChoices =
    kind === 'today_tasks'
      ? [4, 6, 8, 12]
      : kind === 'countdowns'
      ? [2, 3, 4, 5]
      : [2, 3, 4, 6];

  const showMaxItemsControl =
    kind === 'today_tasks' ||
    kind === 'skills_progress' ||
    kind === 'goals_progress' ||
    kind === 'instant_habits' ||
    kind === 'countdowns';

  const renderInlineSettings = () => {
    if (!configOpen) return null;
    const panelClass = surf.isForcedDark
      ? 'bg-white/[0.06] border-white/12'
      : 'bg-[var(--bg-surface)]/90 border-[var(--border-strong)]';
    const currentMax = widgetConfig.maxItems ?? WIDGET_CATALOG_META[kind].defaultMaxItems;

    return (
      <div className={`rounded-2xl border p-3 space-y-3 text-right ${panelClass}`}>
        <div className="flex items-center justify-between gap-2">
          <span className={`text-[11px] font-black ${primaryText}`}>
            تنظیمات ویجت «{WIDGET_CATALOG_META[kind].shortTitle}»
          </span>
          <span className={`text-[9.5px] ${mutedText}`}>مستقل از سایر ویجت‌ها</span>
        </div>

        {/* Surface style */}
        <div className="space-y-1.5">
          <div className={`text-[10px] font-bold ${secondaryText}`}>ظاهر پس‌زمینه</div>
          <div className="grid grid-cols-2 gap-1.5">
            {SURFACE_OPTIONS.map((opt) => {
              const active = widgetConfig.surface === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateWidgetConfig({...widgetConfig, surface: opt.id})}
                  className={`h-7 px-2 rounded-lg border text-[10px] font-extrabold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                      : surf.isForcedDark
                      ? 'border-white/15 text-slate-300 hover:bg-white/10'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-card)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Opacity slider */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-bold tabular-nums">
            <span className={secondaryText}>شفافیت ویجت</span>
            <span className={primaryText}>
              {formatDigits(`${widgetConfig.opacityPercent}٪`, num)}
            </span>
          </div>
          <input
            type="range"
            min={65}
            max={100}
            step={5}
            value={widgetConfig.opacityPercent}
            onChange={(e) =>
              onUpdateWidgetConfig({
                ...widgetConfig,
                opacityPercent: Number(e.target.value),
              })
            }
            className="w-full accent-[var(--accent)] cursor-pointer"
          />
        </div>

        {/* Size preset for ring/summary widgets */}
        {(kind === 'chelle_ring' || kind === 'daily_summary') && (
          <div className="space-y-1.5">
            <div className={`text-[10px] font-bold ${secondaryText}`}>چیدمان ویجت</div>
            <div className="grid grid-cols-2 gap-1.5">
              {SIZE_OPTIONS.map((opt) => {
                const active = widgetConfig.size === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateWidgetConfig({...widgetConfig, size: opt.id})}
                    className={`h-7 px-2 rounded-lg border text-[10px] font-extrabold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                        : surf.isForcedDark
                        ? 'border-white/15 text-slate-300'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Today Tasks pending filter */}
        {kind === 'today_tasks' && (
          <button
            type="button"
            onClick={() =>
              onUpdateWidgetConfig({
                ...widgetConfig,
                onlyPendingTasks: !widgetConfig.onlyPendingTasks,
              })
            }
            className={`w-full min-h-[34px] px-2.5 rounded-xl border flex items-center justify-between gap-2 text-[10.5px] font-bold cursor-pointer ${
              surf.isForcedDark
                ? 'border-white/15 text-slate-200'
                : 'border-[var(--border-subtle)] text-[var(--text-primary)]'
            }`}
          >
            <span>فقط نمایش کارهای باقی‌مانده</span>
            <span
              className={`h-4 w-7 rounded-full p-0.5 flex items-center transition-colors ${
                widgetConfig.onlyPendingTasks ? 'bg-[var(--accent)] justify-start' : 'bg-slate-500/40 justify-end'
              }`}
            >
              <span className="h-3 w-3 rounded-full bg-white block" />
            </span>
          </button>
        )}

        {/* Max items selector */}
        {showMaxItemsControl && (
          <div className="space-y-1.5">
            <div className={`text-[10px] font-bold ${secondaryText}`}>حداکثر تعداد ردیف</div>
            <div className="grid grid-cols-4 gap-1.5 tabular-nums">
              {countChoices.map((n) => {
                const active = currentMax === n;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onUpdateWidgetConfig({...widgetConfig, maxItems: n})}
                    className={`h-7 rounded-lg border text-[10.5px] font-black cursor-pointer ${
                      active
                        ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                        : surf.isForcedDark
                        ? 'border-white/15 text-slate-300'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {formatDigits(n, num)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Chelle selector */}
        {kind === 'chelle_ring' && activeChelles.length > 0 && (
          <div className="space-y-1.5">
            <div className={`text-[10px] font-bold ${secondaryText}`}>چله نمایش‌داده‌شده</div>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {activeChelles.map((ch) => {
                const active =
                  widgetConfig.selectedChelleId === ch.id ||
                  (!widgetConfig.selectedChelleId && activeChelles[0]?.id === ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() =>
                      onUpdateWidgetConfig({...widgetConfig, selectedChelleId: ch.id})
                    }
                    className={`w-full min-h-[32px] px-2.5 rounded-lg border flex items-center justify-between gap-2 text-[10.5px] font-bold cursor-pointer ${
                      active
                        ? 'bg-[var(--accent-soft)] border-[var(--accent)]/45 text-[var(--accent)]'
                        : surf.isForcedDark
                        ? 'border-white/12 text-slate-300'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <span className="truncate">{ch.title}</span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setConfigOpen(false)}
          className="w-full h-8 rounded-xl bg-[var(--accent)] text-white text-[11px] font-black cursor-pointer active:scale-[0.98] transition-transform"
        >
          بستن و ذخیره
        </button>
      </div>
    );
  };

  // 1. TODAY INTERACTIVE TASKS WIDGET
  if (kind === 'today_tasks') {
    const unified = [
      ...activeChelles.map((ch) => {
        const st = computeChelleStatus(ch, todayKey);
        const done = st.doneToday || Boolean(todayRecord.chelleCompletions?.[ch.id]);
        const target = ch.targetDays || 40;
        return {
          key: `ch_${ch.id}`,
          id: ch.id,
          kind: 'chelle' as const,
          title: ch.title,
          completed: done,
          locked: done && isChelleCompletedLocked(todayRecord, ch.id),
          color: ch.color,
          meta: formatDigits(`روز ${done ? st.cycleProgressDays : st.activeDayNumber} از ${target}`, num),
          subtasks: [] as Array<{id: string; title: string; completed: boolean; locked: boolean}>,
          onToggle: () => onToggleChelle(ch.id),
        };
      }),
      ...activeRoutines.map((rt) => {
        const completed = Boolean(todayRecord.routineCompletions[rt.id]);
        return {
          key: `rt_${rt.id}`,
          id: rt.id,
          kind: 'routine' as const,
          title: rt.title,
          completed,
          locked: completed && isRoutineCompletedLocked(todayRecord, rt.id),
          color: '#e11d48',
          meta: undefined,
          subtasks: [] as Array<{id: string; title: string; completed: boolean; locked: boolean}>,
          onToggle: () => onToggleRoutine(rt.id),
        };
      }),
      ...todayRecord.tasks.map((t) => {
        const taskLocked = t.completed && isTaskCompletedLocked(todayRecord, t.id);
        const subTotal = t.subtasks.length;
        const subDone = subTotal > 0 ? t.subtasks.filter((s) => s.completed).length : 0;
        return {
          key: `tk_${t.id}`,
          id: t.id,
          kind: 'task' as const,
          title: t.title,
          completed: t.completed,
          locked: taskLocked,
          color: 'var(--accent)',
          meta: subTotal > 0 ? formatDigits(`${subDone}/${subTotal}`, num) : undefined,
          subtasks: t.subtasks.map((s) => ({
            id: s.id,
            title: s.title,
            completed: s.completed,
            locked:
              s.completed &&
              (taskLocked || isSubtaskCompletedLocked(todayRecord, t.id, s.id)),
          })),
          onToggle: () => onToggleTask(t.id),
        };
      }),
    ];

    const sorted = [...unified].sort((a, b) => Number(a.completed) - Number(b.completed));
    const filtered = widgetConfig.onlyPendingTasks
      ? sorted.filter((i) => !i.completed)
      : sorted;
    const limit = widgetConfig.maxItems ?? WIDGET_CATALOG_META.today_tasks.defaultMaxItems;
    const visible = filtered.slice(0, limit);
    const hiddenCount = Math.max(0, filtered.length - visible.length);

    return (
      <article className={`${surf.className} p-3.5 space-y-2.5`} style={surf.style}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative h-9 w-9 flex items-center justify-center shrink-0">
              <MiniRing
                percent={dayProgress.percent}
                size={36}
                strokeWidth={3.5}
                trackColor={trackColor}
              />
              <span
                className={`absolute text-[9px] font-black tabular-nums leading-none ${primaryText}`}
              >
                {formatDigits(`${dayProgress.percent}٪`, num)}
              </span>
            </div>
            <div className="min-w-0">
              <div className={`text-xs font-black truncate ${primaryText}`}>کارهای امروز</div>
              <div className={`text-[10px] tabular-nums truncate ${mutedText}`}>
                {formatShortPersianDate(todayKey, num)} ·{' '}
                {formatDigits(`${dayProgress.completed}/${dayProgress.total} انجام‌شده`, num)}
              </div>
            </div>
          </div>
          {renderHeaderActions('today', 'امروز')}
        </div>

        {renderInlineSettings()}

        {unified.length === 0 ? (
          <div className={`py-4 text-center space-y-1.5 border rounded-2xl ${insetRowClass}`}>
            <p className={`text-xs font-bold ${secondaryText}`}>برنامه‌ای برای امروز ثبت نشده</p>
            {onNavigateSection && (
              <button
                type="button"
                onClick={() => onNavigateSection('plan')}
                className="text-[11px] font-extrabold text-[var(--accent)] hover:underline cursor-pointer"
              >
                + افزودن کار در برنامه‌ریزی
              </button>
            )}
          </div>
        ) : visible.length === 0 ? (
          <div className="py-4 text-center rounded-2xl bg-emerald-500/12 border border-emerald-500/25">
            <p className="text-xs font-black text-emerald-500">
              همه کارهای امروز با موفقیت تیک خوردند!
            </p>
          </div>
        ) : (
          <div className={`divide-y ${dividerClass}`}>
            {visible.map((item) => {
              const visibleSubtasks =
                item.subtasks.length > 0
                  ? widgetConfig.onlyPendingTasks
                    ? item.subtasks.filter((s) => !s.completed)
                    : item.subtasks
                  : [];
              return (
                <div key={item.key} className="py-1">
                  <button
                    type="button"
                    onClick={item.onToggle}
                    className="w-full min-h-[34px] py-1 flex items-center justify-between gap-2 text-right cursor-pointer group active:scale-[0.99] transition-transform"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 transition-all ${
                          item.completed
                            ? 'bg-emerald-500 border-emerald-500 text-white'
                            : surf.isForcedDark
                            ? 'border-white/25 group-hover:border-[var(--accent)]'
                            : 'border-[var(--border-strong)] group-hover:border-[var(--accent)]'
                        }`}
                      >
                        {item.completed && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      </span>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`text-xs font-bold truncate ${
                            item.completed ? `line-through ${mutedText}` : primaryText
                          }`}
                        >
                          {item.title}
                        </span>
                        {item.kind !== 'task' && (
                          <>
                            <span
                              className={`text-[11px] leading-none select-none shrink-0 ${mutedText}`}
                              aria-hidden="true"
                            >
                              |
                            </span>
                            <span
                              className={`inline-flex items-center px-1.5 py-0.5 rounded-md border text-[9.5px] font-black leading-none whitespace-nowrap shrink-0 ${
                                item.kind === 'routine'
                                  ? 'bg-rose-500/15 border-rose-500/30 text-rose-500'
                                  : 'bg-amber-500/15 border-amber-500/30 text-amber-500'
                              }`}
                            >
                              {item.kind === 'routine' ? 'روتین' : 'چله'}
                            </span>
                          </>
                        )}
                        {item.meta && (
                          <span
                            className="text-[9.5px] font-extrabold tabular-nums whitespace-nowrap shrink-0"
                            style={{color: item.completed ? '#10b981' : item.color}}
                          >
                            {item.meta}
                          </span>
                        )}
                        {item.completed && item.locked && (
                          <Lock
                            className="h-3 w-3 text-amber-500 shrink-0"
                            aria-label="قفل شبانه"
                          />
                        )}
                      </div>
                    </div>
                  </button>

                  {visibleSubtasks.length > 0 && (
                    <div className="ps-7 pb-1 space-y-0.5">
                      {visibleSubtasks.map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => onToggleSubtask?.(item.id, sub.id)}
                          className="w-full min-h-[28px] py-0.5 flex items-center gap-2 text-right cursor-pointer group active:scale-[0.99] transition-transform"
                        >
                          <span
                            className={`h-4 w-4 rounded-[5px] border flex items-center justify-center shrink-0 transition-all ${
                              sub.completed
                                ? 'bg-emerald-500 border-emerald-500 text-white'
                                : surf.isForcedDark
                                ? 'border-white/25 group-hover:border-[var(--accent)]'
                                : 'border-[var(--border-strong)] group-hover:border-[var(--accent)]'
                            }`}
                          >
                            {sub.completed && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                          </span>
                          <span
                            className={`text-[11px] font-semibold truncate ${
                              sub.completed ? `line-through ${mutedText}` : secondaryText
                            }`}
                          >
                            {sub.title}
                          </span>
                          {sub.completed && sub.locked && (
                            <Lock
                              className="h-2.5 w-2.5 text-amber-500 shrink-0"
                              aria-label="قفل شبانه"
                            />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {hiddenCount > 0 && (
          <div className="flex items-center justify-between pt-0.5 text-[10.5px] tabular-nums">
            <span className={mutedText}>
              {formatDigits(`+${hiddenCount} مورد دیگر در لیست امروز`, num)}
            </span>
            {onNavigateSection && (
              <button
                type="button"
                onClick={() => onNavigateSection('today')}
                className="font-extrabold text-[var(--accent)] hover:underline cursor-pointer"
              >
                مشاهده همه
              </button>
            )}
          </div>
        )}
      </article>
    );
  }

  // 2. 40-DAY CHELLE RING WIDGET
  if (kind === 'chelle_ring') {
    const selectedIdx = Math.max(
      0,
      activeChelles.findIndex((c) => c.id === widgetConfig.selectedChelleId)
    );
    const active = activeChelles[selectedIdx];
    const isExpanded = widgetConfig.size === 'expanded';

    if (!active) {
      return (
        <article
          className={`${surf.className} p-3.5 flex flex-col justify-between gap-2.5 min-h-[146px]`}
          style={surf.style}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5">
              <Flame className="h-4 w-4 text-amber-500" />
              <span className={`text-xs font-black ${primaryText}`}>چله ۴۰ روزه</span>
            </div>
            {renderHeaderActions('chelle', 'ساخت')}
          </div>
          {renderInlineSettings()}
          <div className="text-center py-2">
            <p className={`text-[11px] font-bold ${mutedText}`}>چله فعالی ثبت نشده</p>
          </div>
        </article>
      );
    }

    const st = computeChelleStatus(active, todayKey);
    const target = active.targetDays || 40;
    const doneToday = st.doneToday || Boolean(todayRecord.chelleCompletions?.[active.id]);
    const chelleLockedToday = doneToday && isChelleCompletedLocked(todayRecord, active.id);

    if (!isExpanded) {
      return (
        <article
          className={`${surf.className} p-3 flex flex-col items-center justify-between gap-2`}
          style={surf.style}
        >
          <div className="w-full flex items-center justify-between gap-1">
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-500 text-[9px] font-black leading-none shrink-0">
              چله
            </span>
            <div className="flex items-center gap-1">
              <div className="flex items-center gap-0.5 text-sky-500">
                {Array.from({length: st.maxShields}, (_, i) => (
                  <Shield
                    key={i}
                    className={`h-2.5 w-2.5 ${i < st.shieldsRemaining ? 'fill-current' : 'opacity-25'}`}
                  />
                ))}
              </div>
              {renderHeaderActions('chelle')}
            </div>
          </div>

          {configOpen ? (
            <div className="w-full">{renderInlineSettings()}</div>
          ) : (
            <>
              <ChelleCircularProgress
                completed={st.cycleProgressDays}
                target={target}
                activeDayNumber={st.activeDayNumber}
                doneToday={doneToday}
                isActive={active.active}
                isCycleCompleted={st.isCycleCompleted}
                percent={st.percent}
                color={active.color}
                numeralSystem={num}
                sizeClass="h-[104px] w-[104px]"
              />
              <div className="w-full text-center space-y-1.5">
                <div className={`text-xs font-black truncate ${primaryText}`}>{active.title}</div>
                <button
                  type="button"
                  onClick={() => onToggleChelle(active.id)}
                  className={`w-full min-h-[32px] px-2 rounded-xl text-[10.5px] font-black inline-flex items-center justify-center gap-1 cursor-pointer active:scale-95 transition-transform ${
                    doneToday
                      ? 'bg-emerald-500/18 text-emerald-500 border border-emerald-500/30'
                      : 'text-white'
                  }`}
                  style={doneToday ? undefined : {backgroundColor: active.color}}
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  <span>
                    {doneToday ? 'انجام شد' : formatDigits(`تیک روز ${st.activeDayNumber}`, num)}
                  </span>
                  {chelleLockedToday && <Lock className="h-3 w-3 text-amber-500 shrink-0" />}
                </button>
              </div>
            </>
          )}
        </article>
      );
    }

    return (
      <article className={`${surf.className} p-3.5 space-y-2.5`} style={surf.style}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-500 text-[9.5px] font-black leading-none shrink-0">
              چله
            </span>
            <span className={`text-xs font-black truncate ${primaryText}`}>{active.title}</span>
          </div>
          {renderHeaderActions('chelle', 'جزئیات')}
        </div>

        {renderInlineSettings()}

        <div className="flex items-center gap-3.5">
          <ChelleCircularProgress
            completed={st.cycleProgressDays}
            target={target}
            activeDayNumber={st.activeDayNumber}
            doneToday={doneToday}
            isActive={active.active}
            isCycleCompleted={st.isCycleCompleted}
            percent={st.percent}
            color={active.color}
            numeralSystem={num}
            sizeClass="h-[104px] w-[104px]"
          />

          <div className="flex-1 min-w-0 space-y-2 tabular-nums">
            <div className="space-y-0.5">
              <div className={`text-xs font-black ${primaryText}`}>
                {st.isCycleCompleted
                  ? 'چله با موفقیت تکمیل شد!'
                  : formatDigits(
                      `روز ${doneToday ? st.cycleProgressDays : st.activeDayNumber} از ${target}`,
                      num
                    )}
              </div>
              <div className={`text-[10.5px] ${mutedText}`}>
                {formatDigits(`${st.daysRemaining} روز باقی‌مانده · رکورد ${st.bestStreak}`, num)}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <div
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${
                  st.shieldsRemaining === 0 && st.currentStreak > 0 && !st.isCycleCompleted
                    ? 'bg-rose-500/12 border-rose-500/30 text-rose-500'
                    : 'bg-sky-500/12 border-sky-500/25 text-sky-500'
                }`}
              >
                {Array.from({length: st.maxShields}, (_, i) => (
                  <Shield
                    key={i}
                    className={`h-2.5 w-2.5 ${i < st.shieldsRemaining ? 'fill-current' : 'opacity-25'}`}
                  />
                ))}
                <span>{formatDigits(`${st.shieldsRemaining}/${st.maxShields} محافظ`, num)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onToggleChelle(active.id)}
              className={`min-h-[34px] px-3 rounded-xl text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform ${
                doneToday
                  ? 'bg-emerald-500/18 text-emerald-500 border border-emerald-500/35'
                  : 'text-white'
              }`}
              style={doneToday ? undefined : {backgroundColor: active.color}}
            >
              <Check className="h-3.5 w-3.5" strokeWidth={3} />
              <span>
                {doneToday
                  ? formatDigits(`روز ${st.cycleProgressDays} تیک خورد`, num)
                  : formatDigits(`ثبت انجام روز ${st.activeDayNumber}`, num)}
              </span>
              {chelleLockedToday && <Lock className="h-3 w-3 text-amber-500 shrink-0" />}
            </button>
          </div>
        </div>
      </article>
    );
  }

  // 3. DAILY SUMMARY RING WIDGET
  if (kind === 'daily_summary') {
    const levelInfo = getOverallLevelInfo(gamification.totalXp);
    const minsLeft = getMinutesUntilLogicalDayEnd(settings.dayStartHour);
    const hrsLeft = Math.floor(minsLeft / 60);
    const focusMinsToday = todayRecord.focusMinutes ?? 0;

    if (widgetConfig.size === 'expanded') {
      return (
        <article className={`${surf.className} p-3.5 space-y-2.5 tabular-nums`} style={surf.style}>
          <div className="flex items-center justify-between gap-2">
            <span className={`text-xs font-black ${primaryText}`}>خلاصه امروز</span>
            {renderHeaderActions('today', 'امروز')}
          </div>
          {renderInlineSettings()}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative h-12 w-12 flex items-center justify-center shrink-0">
                <MiniRing
                  percent={dayProgress.percent}
                  size={48}
                  strokeWidth={4.5}
                  trackColor={trackColor}
                />
                <span className={`absolute text-[11px] font-black ${primaryText}`}>
                  {formatDigits(`${dayProgress.percent}٪`, num)}
                </span>
              </div>
              <div className="min-w-0">
                <div className={`text-xs font-black truncate ${primaryText}`}>
                  {formatShortPersianDate(todayKey, num)}
                </div>
                <div className={`text-[10.5px] ${mutedText}`}>
                  {formatDigits(`${dayProgress.completed} از ${dayProgress.total} انجام‌شده`, num)}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0 text-left">
              {settings.gamificationEnabled ? (
                <div>
                  <div className={`text-xs font-black ${primaryText}`}>
                    {formatDigits(`سطح ${levelInfo.level}`, num)}
                  </div>
                  <div
                    title={
                      (gamification.pendingCoins ?? 0) > 0
                        ? formatDigits(`${gamification.pendingCoins} سکه بلوکه‌شده تا گزارش شبانه`, num)
                        : undefined
                    }
                    className="text-[10px] font-bold text-amber-500 inline-flex items-center gap-1"
                  >
                    <Coins className="h-2.5 w-2.5" />
                    <span>{formatDigits(gamification.coins, num)}</span>
                    {(gamification.pendingCoins ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-[9px] text-amber-500/85">
                        <Lock className="h-2.5 w-2.5" />
                        {formatDigits(gamification.pendingCoins ?? 0, num)}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div>
                  <div className={`text-xs font-black ${primaryText}`}>
                    {formatDigits(`${focusMinsToday} دقیقه`, num)}
                  </div>
                  <div className={`text-[10px] ${mutedText}`}>تمرکز امروز</div>
                </div>
              )}
              <div className={`text-[10px] font-bold inline-flex items-center gap-0.5 ${mutedText}`}>
                <Clock className="h-3 w-3" />
                {formatDigits(`${hrsLeft} س`, num)}
              </div>
            </div>
          </div>
        </article>
      );
    }

    return (
      <article
        className={`${surf.className} p-3 flex flex-col items-center justify-between gap-2 tabular-nums`}
        style={surf.style}
      >
        <div className="w-full flex items-center justify-between gap-1">
          <span className={`text-[10.5px] font-black truncate ${primaryText}`}>خلاصه روز</span>
          <div className="flex items-center gap-1">
            <span className={`text-[9.5px] font-bold inline-flex items-center gap-0.5 ${mutedText}`}>
              <Clock className="h-2.5 w-2.5" />
              {formatDigits(`${hrsLeft} س`, num)}
            </span>
            {renderHeaderActions('today')}
          </div>
        </div>

        {configOpen ? (
          <div className="w-full">{renderInlineSettings()}</div>
        ) : (
          <>
            <div className="relative h-[92px] w-[92px] flex items-center justify-center my-0.5">
              <MiniRing
                percent={dayProgress.percent}
                size={88}
                strokeWidth={7}
                trackColor={trackColor}
              />
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`text-lg font-black leading-none ${primaryText}`}>
                  {formatDigits(`${dayProgress.percent}٪`, num)}
                </span>
                <span className={`text-[9.5px] font-bold mt-0.5 ${mutedText}`}>
                  {formatDigits(`${dayProgress.completed}/${dayProgress.total}`, num)}
                </span>
              </div>
            </div>

            <div className="w-full flex items-center justify-between text-[10px] pt-1 border-t border-current/10">
              {settings.gamificationEnabled ? (
                <>
                  <span className={`font-extrabold ${secondaryText}`}>
                    {formatDigits(`سطح ${levelInfo.level}`, num)}
                  </span>
                  <span
                    title={
                      (gamification.pendingCoins ?? 0) > 0
                        ? formatDigits(`${gamification.pendingCoins} سکه بلوکه‌شده`, num)
                        : undefined
                    }
                    className="font-extrabold text-amber-500 inline-flex items-center gap-1"
                  >
                    <Coins className="h-2.5 w-2.5" />
                    <span>{formatDigits(gamification.coins, num)}</span>
                    {(gamification.pendingCoins ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-[9px] text-amber-500/85">
                        <Lock className="h-2.5 w-2.5" />
                        {formatDigits(gamification.pendingCoins ?? 0, num)}
                      </span>
                    )}
                  </span>
                </>
              ) : (
                <>
                  <span className={mutedText}>تمرکز</span>
                  <span className={`font-extrabold ${secondaryText}`}>
                    {formatDigits(`${focusMinsToday} دقیقه`, num)}
                  </span>
                </>
              )}
            </div>
          </>
        )}
      </article>
    );
  }

  // 4. SKILLS PROGRESS WIDGET
  if (kind === 'skills_progress') {
    const limit = widgetConfig.maxItems ?? WIDGET_CATALOG_META.skills_progress.defaultMaxItems;
    const topSkills = [...gamification.skills].sort((a, b) => b.xp - a.xp).slice(0, limit);

    return (
      <article className={`${surf.className} p-3.5 space-y-2.5`} style={surf.style}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
            <span className={`text-xs font-black truncate ${primaryText}`}>پیشرفت مهارت‌ها</span>
          </div>
          {renderHeaderActions('skills', 'همه')}
        </div>

        {renderInlineSettings()}

        {topSkills.length === 0 ? (
          <p className={`text-[11px] text-center py-3 ${mutedText}`}>
            هنوز مهارتی ثبت نشده است.
          </p>
        ) : (
          <div className="space-y-2.5 tabular-nums">
            {topSkills.map((sk) => {
              const info = getSkillLevelInfo(sk.xp);
              return (
                <div key={sk.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="h-5 w-5 rounded-md flex items-center justify-center shrink-0"
                        style={{backgroundColor: `${sk.color}22`, color: sk.color}}
                      >
                        <AppIcon name={sk.icon} className="h-3 w-3" />
                      </span>
                      <span className={`font-bold truncate ${primaryText}`}>{sk.name}</span>
                    </div>
                    <span className={`text-[10px] font-extrabold shrink-0 ${secondaryText}`}>
                      {formatDigits(`سطح ${info.level} · ${info.percent}٪`, num)}
                    </span>
                  </div>
                  <div
                    className="h-1.5 rounded-full overflow-hidden"
                    style={{
                      backgroundColor: surf.isForcedDark
                        ? 'rgba(255,255,255,0.1)'
                        : 'var(--border-subtle)',
                    }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(4, info.percent)}%`,
                        backgroundColor: sk.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </article>
    );
  }

  // 5. GOALS PROGRESS WIDGET
  if (kind === 'goals_progress') {
    const limit = widgetConfig.maxItems ?? WIDGET_CATALOG_META.goals_progress.defaultMaxItems;
    const activeGoals = gamification.goals.filter((g) => g.status === 'active').slice(0, limit);

    return (
      <article className={`${surf.className} p-3.5 space-y-2.5`} style={surf.style}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Target className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
            <span className={`text-xs font-black truncate ${primaryText}`}>پیشرفت اهداف فعال</span>
          </div>
          {renderHeaderActions('goals', 'همه')}
        </div>

        {renderInlineSettings()}

        {activeGoals.length === 0 ? (
          <p className={`text-[11px] text-center py-3 ${mutedText}`}>هدف فعالی ثبت نشده است.</p>
        ) : (
          <div className="space-y-2.5 tabular-nums">
            {activeGoals.map((g) => {
              const eff = computeGoalEffortStats(
                g,
                days,
                routines,
                gamification.focusSessions,
                todayKey,
                gamification.chelles ?? [],
                gamification.workouts ?? []
              );
              const pct = eff.progressPercent ?? eff.taskCompletionPercent;
              const horizonLabel = GOAL_HORIZON_META[g.horizon]?.label;
              return (
                <div key={g.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="h-5 w-5 rounded-md flex items-center justify-center shrink-0"
                        style={{backgroundColor: `${g.color}22`, color: g.color}}
                      >
                        <AppIcon name={g.icon} className="h-3 w-3" />
                      </span>
                      <span className={`font-bold truncate ${primaryText}`}>{g.title}</span>
                      {horizonLabel && (
                        <span className={`text-[9.5px] shrink-0 ${mutedText}`}>
                          · {horizonLabel}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-black shrink-0" style={{color: g.color}}>
                      {formatDigits(
                        eff.milestonesTotal > 0
                          ? `${eff.milestonesDone}/${eff.milestonesTotal} · ${pct}٪`
                          : `${pct}٪`,
                        num
                      )}
                    </span>
                  </div>
                  <div
                    className="h-1.5 rounded-full overflow-hidden"
                    style={{
                      backgroundColor: surf.isForcedDark
                        ? 'rgba(255,255,255,0.1)'
                        : 'var(--border-subtle)',
                    }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(pct > 0 ? 5 : 0, Math.min(100, pct))}%`,
                        backgroundColor: g.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </article>
    );
  }

  // 6. INSTANT HABITS QUICK-TAP WIDGET
  if (kind === 'instant_habits') {
    const limit = widgetConfig.maxItems ?? WIDGET_CATALOG_META.instant_habits.defaultMaxItems;
    const activeHabits = gamification.habits.filter((h) => h.active).slice(0, limit);

    return (
      <article className={`${surf.className} p-3.5 space-y-2.5`} style={surf.style}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Zap className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            <span className={`text-xs font-black truncate ${primaryText}`}>ثبت سریع عادت‌ها</span>
          </div>
          {renderHeaderActions('habits', 'مدیریت')}
        </div>

        {renderInlineSettings()}

        {activeHabits.length === 0 ? (
          <p className={`text-[11px] text-center py-3 ${mutedText}`}>
            عادت لحظه‌ای فعالی تعریف نشده است.
          </p>
        ) : (
          <div className={`divide-y ${dividerClass} tabular-nums`}>
            {activeHabits.map((h) => {
              const cnt = todayRecord.habitCounts?.[h.id] ?? {pos: 0, neg: 0};
              const showPos = h.polarity === 'positive' || h.polarity === 'both';
              const showNeg = h.polarity === 'negative' || h.polarity === 'both';
              return (
                <div
                  key={h.id}
                  className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className={`text-xs font-bold truncate ${primaryText}`}>{h.title}</div>
                    <div className={`text-[9.5px] ${mutedText}`}>
                      {formatDigits(
                        showPos && showNeg
                          ? `امروز: +${cnt.pos} / -${cnt.neg}`
                          : showPos
                          ? `امروز: ${cnt.pos} بار`
                          : `امروز: ${cnt.neg} بار`,
                        num
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {showPos && (
                      <button
                        type="button"
                        onClick={() => onTriggerHabit(h.id, 'pos')}
                        aria-label={`ثبت مثبت ${h.title}`}
                        className="h-8 w-8 rounded-xl bg-emerald-500/18 border border-emerald-500/35 text-emerald-500 flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
                      >
                        <Plus className="h-4 w-4" strokeWidth={2.7} />
                      </button>
                    )}
                    {showNeg && (
                      <button
                        type="button"
                        onClick={() => onTriggerHabit(h.id, 'neg')}
                        aria-label={`ثبت منفی ${h.title}`}
                        className="h-8 w-8 rounded-xl bg-rose-500/16 border border-rose-500/30 text-rose-500 flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
                      >
                        <Minus className="h-4 w-4" strokeWidth={2.7} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </article>
    );
  }

  // 7. COUNTDOWNS WIDGET
  const limit = widgetConfig.maxItems ?? WIDGET_CATALOG_META.countdowns.defaultMaxItems;
  const upcoming = [...gamification.countdowns]
    .map((cd) => ({
      ...cd,
      daysLeft: diffDateKeysInDays(todayKey, cd.targetDateKey),
    }))
    .filter((cd) => cd.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, limit);

  return (
    <article className={`${surf.className} p-3.5 space-y-2.5`} style={surf.style}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <CalendarClock className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
          <span className={`text-xs font-black truncate ${primaryText}`}>رویدادهای پیش‌رو</span>
        </div>
        {renderHeaderActions('events', 'همه')}
      </div>

      {renderInlineSettings()}

      {upcoming.length === 0 ? (
        <p className={`text-[11px] text-center py-2.5 ${mutedText}`}>
          رویداد آینده‌ای ثبت نشده است.
        </p>
      ) : (
        <div className={`divide-y ${dividerClass} tabular-nums`}>
          {upcoming.map((cd) => (
            <div
              key={cd.id}
              className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{backgroundColor: cd.color}}
                />
                <span className={`text-xs font-bold truncate ${primaryText}`}>{cd.title}</span>
              </div>
              <span
                className="text-[10.5px] font-black whitespace-nowrap shrink-0"
                style={{color: cd.color}}
              >
                {cd.daysLeft === 0
                  ? 'امروز!'
                  : cd.daysLeft === 1
                  ? 'فردا'
                  : formatDigits(`${cd.daysLeft} روز`, num)}
              </span>
            </div>
          ))}
        </div>
      )}
    </article>
  );
};

interface StandaloneWidgetScreenProps extends WidgetRuntimeProps {
  mode: {kind: WidgetKind; instanceId: string; chelleId?: string};
  onExitStandalone: () => void;
}

export const StandaloneWidgetScreen: React.FC<StandaloneWidgetScreenProps> = ({
  mode,
  onExitStandalone,
  onNavigateSection,
  ...runtime
}) => {
  const [widgetConfig, setWidgetConfig] = useState<SingleWidgetSettings>(() => {
    const loaded = loadSingleWidgetSettings(mode.kind, mode.instanceId);
    if (mode.chelleId && mode.kind === 'chelle_ring' && !loaded.selectedChelleId) {
      return {...loaded, selectedChelleId: mode.chelleId};
    }
    return loaded;
  });

  const handleUpdate = (next: SingleWidgetSettings) => {
    setWidgetConfig(next);
    saveSingleWidgetSettings(mode.kind, next, mode.instanceId);
  };

  const isCompactSquare =
    (mode.kind === 'chelle_ring' || mode.kind === 'daily_summary') &&
    widgetConfig.size === 'compact';

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center p-4 bg-[var(--bg-canvas)]">
      <div className={`w-full ${isCompactSquare ? 'max-w-[230px]' : 'max-w-md'} space-y-3`}>
        <WidgetCardView
          {...runtime}
          kind={mode.kind}
          widgetConfig={widgetConfig}
          onUpdateWidgetConfig={handleUpdate}
          onNavigateSection={(target) => {
            onExitStandalone();
            onNavigateSection?.(target);
          }}
        />
        <div className="flex justify-center">
          <button
            type="button"
            onClick={onExitStandalone}
            className="text-[11px] font-bold text-[var(--text-muted)] hover:text-[var(--accent)] inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <span>باز کردن برنامه روزدار</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
