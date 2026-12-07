import React, {useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Circle,
  Clock,
  Coins,
  Flame,
  Heart,
  Lock,
  Pencil,
  Repeat,
  Search,
  Sparkles,
  Timer,
  X,
  Zap,
} from 'lucide-react';
import {
  AppSettings,
  ChelleItem,
  DayRecord,
  GoalItem,
  InstantHabit,
  MOOD_OPTIONS,
  NightReflection,
  NumeralSystem,
  RoutineItem,
  VoiceNoteAttachment,
  getReflectionVoiceNotes,
  normalizeReflection,
} from '../types';
import {
  formatDigits,
  formatFullPersianDate,
  formatScheduleLabel,
  formatShortPersianDate,
  formatWeekday,
  toEnglishDigits,
} from '../lib/jalali';
import {
  DailyScoreBreakdown,
  DayProgress,
  computeDayProgress,
  computeDayScore,
  getActiveRoutinesForDate,
} from '../lib/stats';
import {getActiveChellesForDate, isChelleCompletedOnDate} from '../lib/chelle';
import {AppIcon} from '../lib/icons';
import {registerBackHandler} from '../lib/native';
import {
  hasAnyLockedItemsInDay,
  isChelleCompletedLocked,
  isRoutineCompletedLocked,
  isSubtaskCompletedLocked,
  isTaskCompletedLocked,
} from '../lib/gamification';
import {NightReflectionCard} from './NightReflectionCard';
import {RewardInline} from './RewardBadge';
import {VoiceNoteCompactPlayButton} from './VoiceNoteControls';

export const MiniRing: React.FC<{percent: number; complete: boolean; label: string}> =
  React.memo(({percent, complete, label}) => {
    const r = 18;
    const c = 2 * Math.PI * r;
    const offset = c - (percent / 100) * c;
    return (
      <div className="relative h-12 w-12 shrink-0 flex items-center justify-center">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 44 44">
          <circle
            cx="22"
            cy="22"
            r={r}
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="4.2"
          />
          <circle
            cx="22"
            cy="22"
            r={r}
            fill="none"
            stroke={complete ? '#10b981' : 'var(--accent)'}
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
            style={{transition: 'stroke-dashoffset 400ms ease'}}
          />
        </svg>
        <span
          className="absolute text-[10px] font-black tabular-nums"
          style={{color: complete ? '#10b981' : 'var(--text-primary)'}}
        >
          {label}
        </span>
      </div>
    );
  });

MiniRing.displayName = 'MiniRing';

export interface HistorySearchMatchInfo {
  sections: string[];
  snippet?: {
    label: string;
    text: string;
  };
}

const HighlightText: React.FC<{text: string; query?: string}> = ({text, query}) => {
  const rawQ = query?.trim();
  if (!rawQ) return <>{text}</>;
  const normText = toEnglishDigits(text).toLowerCase();
  const normQuery = toEnglishDigits(rawQ).toLowerCase();
  if (!normQuery) return <>{text}</>;

  const parts: React.ReactNode[] = [];
  let cursor = 0;
  let matchIdx = normText.indexOf(normQuery, cursor);
  let keyCounter = 0;

  while (matchIdx !== -1) {
    if (matchIdx > cursor) {
      parts.push(
        <React.Fragment key={`t_${keyCounter++}`}>
          {text.slice(cursor, matchIdx)}
        </React.Fragment>
      );
    }
    const endIdx = matchIdx + normQuery.length;
    parts.push(
      <mark
        key={`m_${keyCounter++}`}
        className="bg-[var(--accent-soft)] text-[var(--accent)] rounded px-0.5 font-extrabold"
      >
        {text.slice(matchIdx, endIdx)}
      </mark>
    );
    cursor = endIdx;
    matchIdx = normText.indexOf(normQuery, cursor);
  }

  if (cursor < text.length) {
    parts.push(
      <React.Fragment key={`t_${keyCounter++}`}>{text.slice(cursor)}</React.Fragment>
    );
  }

  return parts.length > 0 ? <>{parts}</> : <>{text}</>;
};

interface HistoryDayCardProps {
  record: DayRecord;
  progress: DayProgress;
  scoreBreakdown?: DailyScoreBreakdown;
  isSelected: boolean;
  gamificationEnabled: boolean;
  num: NumeralSystem;
  eagerRender?: boolean;
  searchQuery?: string;
  matchInfo?: HistorySearchMatchInfo;
  onSelect: (dateKey: string) => void;
}

/**
 * Lazy-rendered History Card using IntersectionObserver API.
 * Cards outside the viewport render a lightweight skeleton container until they enter or approach the viewport,
 * keeping DOM node count and SVG/layout CPU overhead minimal on low-end mobile devices.
 */
export const HistoryDayCard: React.FC<HistoryDayCardProps> = React.memo(
  ({
    record,
    progress,
    scoreBreakdown,
    isSelected,
    gamificationEnabled,
    num,
    eagerRender = false,
    searchQuery,
    matchInfo,
    onSelect,
  }) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [isVisible, setIsVisible] = useState<boolean>(eagerRender);

    useEffect(() => {
      if (isVisible) return;
      const el = containerRef.current;
      if (!el || typeof IntersectionObserver === 'undefined') {
        setIsVisible(true);
        return;
      }
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              setIsVisible(true);
              observer.disconnect();
              break;
            }
          }
        },
        {rootMargin: '220px 0px'}
      );
      observer.observe(el);
      return () => observer.disconnect();
    }, [isVisible]);

    const moodObj = useMemo(
      () => MOOD_OPTIONS.find((m) => m.level === record.reflection.mood),
      [record.reflection.mood]
    );
    const weekdayLabel = useMemo(() => formatWeekday(record.dateKey), [record.dateKey]);
    const shortDateLabel = useMemo(
      () => formatShortPersianDate(record.dateKey, num),
      [record.dateKey, num]
    );

    const complete = progress.percent === 100 && progress.total > 0;
    const earnedXp = record.earnedXp ?? 0;
    const earnedCoins = record.earnedCoins ?? 0;
    const pendingCoins = record.pendingCoins ?? 0;
    const isDayLocked = hasAnyLockedItemsInDay(record);
    const focusMinutes = record.focusMinutes ?? 0;
    const hasExtraMetrics =
      focusMinutes > 0 ||
      isDayLocked ||
      (gamificationEnabled && (earnedXp > 0 || earnedCoins > 0 || pendingCoins > 0));
    const normRef = useMemo(() => normalizeReflection(record.reflection), [record.reflection]);
    const voiceNotes = useMemo(() => getReflectionVoiceNotes(normRef), [normRef]);
    const lessonText = (normRef.lessonItems?.[0] ?? normRef.lesson).trim();
    const gratitudeText = (normRef.gratitudeItems?.[0] ?? '').trim();
    const dayScore = scoreBreakdown?.score ?? record.dailyScore ?? null;
    const scoreMeta = scoreBreakdown?.meta;

    return (
      <div ref={containerRef} className="min-h-[104px] cv-auto">
        {!isVisible ? (
          <div
            aria-hidden="true"
            className="w-full h-[108px] app-card px-4 py-3.5 opacity-45"
          />
        ) : (
          <div
            role="button"
            tabIndex={0}
            onClick={() => onSelect(record.dateKey)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelect(record.dateKey);
              }
            }}
            className="w-full text-right app-card px-4 py-3.5 space-y-2.5 hover:border-[var(--accent)] active:scale-[0.99] transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
            style={
              isSelected
                ? {
                    borderColor: 'var(--accent)',
                    boxShadow: '0 0 0 1.5px var(--accent), var(--glass-shadow)',
                  }
                : undefined
            }
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <MiniRing
                  percent={progress.percent}
                  complete={complete}
                  label={formatDigits(`${progress.percent}٪`, num)}
                />
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-bold text-[var(--accent)]">
                    {weekdayLabel}
                  </div>
                  <div className="text-[15.5px] font-black text-[var(--text-primary)] truncate">
                    <HighlightText text={shortDateLabel} query={searchQuery} />
                  </div>
                  <div className="text-xs text-[var(--text-muted)] tabular-nums">
                    {progress.total > 0
                      ? formatDigits(
                          `${progress.completed} از ${progress.total} کار انجام شده`,
                          num
                        )
                      : 'فقط گزارش شبانه یا تمرکز ثبت شده'}
                  </div>
                </div>
              </div>

              <div className="shrink-0 flex items-center gap-2">
                {voiceNotes.length > 0 && (
                  <div className="flex items-center gap-1">
                    <VoiceNoteCompactPlayButton
                      voiceNoteId={voiceNotes[0].id}
                      durationSec={voiceNotes[0].durationSec}
                      numeralSystem={num}
                    />
                    {voiceNotes.length > 1 && (
                      <span
                        className="px-1.5 py-1 rounded-lg glass-inset border border-[var(--border-subtle)] text-[10px] font-black text-[var(--accent)] tabular-nums"
                        title={formatDigits(`${voiceNotes.length} یادداشت صوتی`, num)}
                      >
                        {formatDigits(`+${voiceNotes.length - 1}`, num)}
                      </span>
                    )}
                  </div>
                )}
                {dayScore !== null && scoreMeta && (
                  <div
                    className="px-2.5 py-1.5 rounded-xl border text-center min-w-[54px]"
                    style={{
                      backgroundColor: scoreMeta.badgeBg,
                      borderColor: scoreMeta.badgeBorder,
                    }}
                    title={`امتیاز عملکرد روز: ${dayScore} از ۱۰۰ (${scoreMeta.label})`}
                  >
                    <div
                      className="text-sm font-black tabular-nums leading-tight"
                      style={{color: scoreMeta.color}}
                    >
                      {formatDigits(dayScore, num)}
                    </div>
                    <div className="text-[9.5px] font-bold text-[var(--text-muted)] leading-tight">
                      امتیاز روز
                    </div>
                  </div>
                )}
                {moodObj ? (
                  <span
                    title={moodObj.label}
                    className="text-2xl leading-none shrink-0"
                  >
                    {moodObj.emoji}
                  </span>
                ) : dayScore === null ? (
                  <span className="text-xs text-[var(--text-muted)]">بدون امتیاز</span>
                ) : null}
              </div>
            </div>

            {hasExtraMetrics && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 border-t border-[var(--border-subtle)] text-[11.5px] font-bold tabular-nums">
                {gamificationEnabled && earnedXp > 0 && (
                  <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                    <Zap className="h-3.5 w-3.5 shrink-0" />
                    <RewardInline xp={earnedXp} numeralSystem={num} />
                  </span>
                )}
                {gamificationEnabled && earnedCoins > 0 && (
                  <span className="inline-flex items-center gap-1 text-amber-500">
                    <Coins className="h-3.5 w-3.5 shrink-0" />
                    <RewardInline coins={earnedCoins} numeralSystem={num} />
                  </span>
                )}
                {gamificationEnabled && pendingCoins > 0 && (
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-600 dark:text-amber-300 text-[10.5px] font-extrabold"
                    title="سکه‌های کسب‌شده در این روز هنوز تسویه نشده‌اند"
                  >
                    <Lock className="h-3 w-3 shrink-0" />
                    <span>{formatDigits(`+${pendingCoins} بلوکه‌شده`, num)}</span>
                  </span>
                )}
                {isDayLocked && (!gamificationEnabled || pendingCoins === 0) && (
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-500/12 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-[10.5px] font-extrabold"
                    title="کارهای تکمیل‌شده این روز با گزارش شبانه قفل و تسویه شده‌اند"
                  >
                    <Lock className="h-3 w-3 shrink-0" />
                    <span>تسویه‌شده</span>
                  </span>
                )}
                {focusMinutes > 0 && (
                  <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                    <Timer className="h-3.5 w-3.5 text-[var(--accent)]" />
                    {formatDigits(`${focusMinutes} دقیقه تمرکز`, num)}
                  </span>
                )}
              </div>
            )}

            {lessonText ? (
              <div className="flex items-center gap-1.5 pt-2 border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                <p className="line-clamp-1">
                  درس روز: <HighlightText text={lessonText} query={searchQuery} />
                </p>
              </div>
            ) : gratitudeText ? (
              <div className="flex items-center gap-1.5 pt-2 border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                <Heart className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                <p className="line-clamp-1">
                  شکرگزاری: <HighlightText text={gratitudeText} query={searchQuery} />
                </p>
              </div>
            ) : null}

            {matchInfo && matchInfo.sections.length > 0 && (
              <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1 text-right">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--accent)]">
                  <Search className="h-3 w-3 shrink-0" />
                  <span>پیدا شده در: {matchInfo.sections.join(' · ')}</span>
                </div>
                {matchInfo.snippet && (
                  <p className="text-[11.5px] text-[var(--text-secondary)] line-clamp-1">
                    <span className="font-bold text-[var(--text-muted)]">
                      {matchInfo.snippet.label}:{' '}
                    </span>
                    <HighlightText text={matchInfo.snippet.text} query={searchQuery} />
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }
);

HistoryDayCard.displayName = 'HistoryDayCard';

interface HistoryDetailSheetProps {
  selectedRecord?: DayRecord;
  routines: RoutineItem[];
  chelles?: ChelleItem[];
  goals?: GoalItem[];
  habits?: InstantHabit[];
  settings: AppSettings;
  todayKey?: string;
  onSettlePendingDay?: (dateKey: string) => void;
  onSaveHistoryReflection?: (dateKey: string, reflection: NightReflection) => void;
  onUpdateHistoryVoiceNotes?: (dateKey: string, voiceNotes: VoiceNoteAttachment[]) => void;
  highlightQuery?: string;
  onClose: () => void;
}

export const HistoryDetailSheet: React.FC<HistoryDetailSheetProps> = React.memo(
  ({
    selectedRecord,
    routines,
    chelles = [],
    goals = [],
    habits = [],
    settings,
    todayKey,
    onSettlePendingDay,
    onSaveHistoryReflection,
    onUpdateHistoryVoiceNotes,
    highlightQuery,
    onClose,
  }) => {
    const num = settings.numeralSystem;
    const [editingReflection, setEditingReflection] = useState(false);

    useEffect(() => {
      setEditingReflection(false);
    }, [selectedRecord?.dateKey]);

    useEffect(() => {
      if (!selectedRecord) return;
      return registerBackHandler(() => {
        if (editingReflection) {
          setEditingReflection(false);
          return true;
        }
        onClose();
        return true;
      });
    }, [selectedRecord, editingReflection, onClose]);

    const goalMap = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals]);

    if (typeof document === 'undefined') return null;

    const renderDetailContent = (rec: DayRecord) => {
      const progress = computeDayProgress(
        rec,
        routines,
        settings.includeRoutinesInProgress,
        rec.dateKey,
        chelles
      );
      const dayScoreInfo = computeDayScore(
        rec,
        routines,
        settings.includeRoutinesInProgress,
        rec.dateKey,
        habits
      );
      const activeRoutines = getActiveRoutinesForDate(rec.dateKey, routines);
      const completedRoutineIds = Object.keys(rec.routineCompletions ?? {}).filter(
        (id) => rec.routineCompletions[id]
      );
      const displayedRoutines = activeRoutines.filter(
        (r) =>
          completedRoutineIds.includes(r.id) ||
          rec.routineCompletions?.[r.id] !== undefined ||
          activeRoutines.some((ar) => ar.id === r.id)
      );
      const activeChelles = getActiveChellesForDate(rec.dateKey, chelles);
      const displayedChelles = chelles.filter(
        (c) =>
          activeChelles.some((ac) => ac.id === c.id) ||
          Boolean(rec.chelleCompletions?.[c.id]) ||
          isChelleCompletedOnDate(c, rec.dateKey)
      );

      const earnedXp = rec.earnedXp ?? 0;
      const earnedCoins = rec.earnedCoins ?? 0;
      const focusMinutes = rec.focusMinutes ?? 0;

      return (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-bold text-[var(--accent)]">جزئیات ثبت‌شده روز</div>
              <h2 className="text-xl font-black text-[var(--text-primary)]">
                {formatFullPersianDate(rec.dateKey, num)}
              </h2>
              <p className="text-xs text-[var(--text-muted)] tabular-nums">
                {progress.total > 0
                  ? formatDigits(
                      `${progress.percent}٪ تکمیل شده — ${progress.completed} از ${progress.total} کار`,
                      num
                    )
                  : 'بدون کار ثبت‌شده'}
              </p>
            </div>
            <MiniRing
              percent={progress.percent}
              complete={progress.percent === 100 && progress.total > 0}
              label={formatDigits(`${progress.percent}٪`, num)}
            />
          </div>

          {dayScoreInfo.score !== null && (
            <div
              className="p-3.5 app-control border flex items-center justify-between gap-3"
              style={{
                backgroundColor: dayScoreInfo.meta.badgeBg,
                borderColor: dayScoreInfo.meta.badgeBorder,
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Award
                  className="h-5 w-5 shrink-0"
                  style={{color: dayScoreInfo.meta.color}}
                />
                <div className="min-w-0">
                  <div className="text-xs font-black text-[var(--text-primary)]">
                    امتیاز عملکرد روز: {dayScoreInfo.meta.label}
                  </div>
                  <div className="text-[10.5px] text-[var(--text-muted)] tabular-nums">
                    بر اساس کارها، روتین‌ها، گزارش شبانه، تمرکز و عادت‌ها
                  </div>
                </div>
              </div>
              <div
                className="text-lg font-black tabular-nums shrink-0"
                style={{color: dayScoreInfo.meta.color}}
              >
                {formatDigits(`${dayScoreInfo.score} / ۱۰۰`, num)}
              </div>
            </div>
          )}

          <div
            className={`grid gap-2 ${
              settings.gamificationEnabled ? 'grid-cols-3' : 'grid-cols-1'
            }`}
          >
            {settings.gamificationEnabled && (
              <>
                <div className="p-3 app-control glass-inset text-center space-y-0.5">
                  <div className="inline-flex items-center justify-center gap-1 text-sm font-black text-[var(--accent)] tabular-nums">
                    <Zap className="h-3.5 w-3.5" />
                    <span>{formatDigits(`+${earnedXp}`, num)}</span>
                  </div>
                  <div className="text-[10.5px] font-semibold text-[var(--text-muted)]">
                    XP کسب‌شده
                  </div>
                </div>
                <div className="p-3 app-control glass-inset text-center space-y-0.5">
                  <div className="inline-flex items-center justify-center gap-1 text-sm font-black text-amber-500 tabular-nums">
                    <Coins className="h-3.5 w-3.5" />
                    <span>{formatDigits(`+${earnedCoins}`, num)}</span>
                  </div>
                  <div className="text-[10.5px] font-semibold text-[var(--text-muted)]">
                    سکه کسب‌شده
                  </div>
                </div>
              </>
            )}
            <div className="p-3 app-control glass-inset text-center space-y-0.5">
              <div className="inline-flex items-center justify-center gap-1 text-sm font-black text-[var(--text-primary)] tabular-nums">
                <Timer className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>{formatDigits(`${focusMinutes} د`, num)}</span>
              </div>
              <div className="text-[10.5px] font-semibold text-[var(--text-muted)]">
                مدت تمرکز
              </div>
            </div>
          </div>

          {settings.gamificationEnabled && (rec.pendingCoins ?? 0) > 0 && (
            <div className="p-3.5 app-control bg-amber-500/12 border border-amber-500/35 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Lock className="h-4 w-4 text-amber-500 shrink-0" />
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-black text-amber-600 dark:text-amber-300 tabular-nums">
                    {formatDigits(`${rec.pendingCoins} سکه بلوکه‌شده در این روز`, num)}
                  </div>
                  <div className="text-[10.5px] text-[var(--text-muted)] leading-snug">
                    {!todayKey || rec.dateKey < todayKey
                      ? 'با تسویه این روز، سکه‌ها به موجودی قابل خرج فروشگاه منتقل و کارهای انجام‌شده قفل می‌شوند.'
                      : 'سکه‌های امروز با ثبت گزارش شبانه آزاد و قابل خرج می‌شوند.'}
                  </div>
                </div>
              </div>
              {onSettlePendingDay && (!todayKey || rec.dateKey < todayKey) && (
                <button
                  type="button"
                  onClick={() => onSettlePendingDay(rec.dateKey)}
                  className="min-h-[36px] px-3 app-control btn-accent-grad text-[11px] font-black shrink-0 cursor-pointer"
                >
                  تسویه سکه‌ها و قفل روز
                </button>
              )}
            </div>
          )}

          <div className="app-card p-4 space-y-3">
            <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
              کارها و روتین‌های این روز
            </h3>
            {rec.tasks.length === 0 && displayedRoutines.length === 0 && displayedChelles.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                هیچ کاری در این روز ثبت نشده است.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {rec.tasks.map((task, idx) => {
                  const sched = formatScheduleLabel(task.schedule, num);
                  const goal = task.goalId ? goalMap.get(task.goalId) : undefined;
                  const taskLocked = isTaskCompletedLocked(rec, task.id);
                  return (
                    <li
                      key={task.id}
                      className="pb-2.5 border-b border-[var(--border-subtle)] last:border-b-0 last:pb-0 space-y-1.5"
                    >
                      <div className="flex items-start gap-2.5">
                        {task.completed ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
                        ) : (
                          <Circle className="h-5 w-5 text-[var(--text-muted)] shrink-0 mt-0.5" />
                        )}
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-baseline gap-1.5 flex-wrap">
                            <span className="text-xs font-black text-[var(--accent)] tabular-nums">
                              {formatDigits(`${idx + 1}.`, num)}
                            </span>
                            <span
                              className={`text-sm font-bold ${
                                task.completed
                                  ? 'line-through text-[var(--text-muted)]'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              <HighlightText text={task.title} query={highlightQuery} />
                            </span>
                            {taskLocked && (
                              <span
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500/12 border border-emerald-500/30 text-[9.5px] font-black text-emerald-600 dark:text-emerald-400"
                                title="قفل‌شده در تسویه شبانه"
                              >
                                <Lock className="h-2.5 w-2.5" />
                                <span>قفل</span>
                              </span>
                            )}
                          </div>
                          {(sched || goal) && (
                            <div className="flex flex-wrap items-center gap-2">
                              {goal && (
                                <span
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10.5px] font-bold leading-none"
                                  style={{
                                    backgroundColor: `${goal.color}18`,
                                    borderColor: `${goal.color}40`,
                                    color: goal.color,
                                  }}
                                >
                                  <AppIcon name={goal.icon} className="h-2.5 w-2.5" />
                                  <span>{goal.title}</span>
                                </span>
                              )}
                              {sched && (
                                <div className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1 tabular-nums">
                                  <Clock className="h-3 w-3 text-[var(--accent)]" />
                                  <span>{sched}</span>
                                </div>
                              )}
                            </div>
                          )}
                          {!task.completed && task.missedReasons && task.missedReasons.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1 pt-0.5">
                              <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-amber-600 dark:text-amber-300">
                                <AlertTriangle className="h-3 w-3" />
                                علت:
                              </span>
                              {task.missedReasons.map((reason) => (
                                <span
                                  key={reason}
                                  className="px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-300"
                                >
                                  <HighlightText text={reason} query={highlightQuery} />
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {task.subtasks.length > 0 && (
                        <ul className="pr-7 space-y-1">
                          {task.subtasks.map((sub) => {
                            const subLocked = isSubtaskCompletedLocked(rec, task.id, sub.id);
                            return (
                              <li
                                key={sub.id}
                                className="flex items-center gap-2 text-xs text-[var(--text-secondary)]"
                              >
                                {sub.completed ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                                ) : (
                                  <Circle className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                                )}
                                <span className={sub.completed ? 'line-through opacity-70' : ''}>
                                  <HighlightText text={sub.title} query={highlightQuery} />
                                </span>
                                {subLocked && (
                                  <Lock
                                    className="h-3 w-3 text-emerald-500 shrink-0"
                                    aria-label="زیرکار قفل‌شده"
                                  />
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </li>
                  );
                })}

                {displayedRoutines.map((routine) => {
                  const done = Boolean(rec.routineCompletions?.[routine.id]);
                  const routineLocked = isRoutineCompletedLocked(rec, routine.id);
                  return (
                    <li
                      key={routine.id}
                      className="flex items-center gap-2.5 pb-2.5 border-b border-[var(--border-subtle)] last:border-b-0 last:pb-0"
                    >
                      {done ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                      ) : (
                        <Circle className="h-5 w-5 text-[var(--text-muted)] shrink-0" />
                      )}
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <span
                          className={`text-sm font-bold truncate ${
                            done
                              ? 'line-through text-[var(--text-muted)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          <HighlightText text={routine.title} query={highlightQuery} />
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
                        {routineLocked && (
                          <Lock
                            className="h-3.5 w-3.5 text-emerald-500 shrink-0"
                            aria-label="روتین قفل‌شده"
                          />
                        )}
                      </div>
                    </li>
                  );
                })}
                {displayedChelles.map((ch) => {
                  const done =
                    Boolean(rec.chelleCompletions?.[ch.id]) ||
                    isChelleCompletedOnDate(ch, rec.dateKey);
                  const chelleLocked = isChelleCompletedLocked(rec, ch.id);
                  return (
                    <li
                      key={ch.id}
                      className="flex items-center gap-2.5 pb-2.5 border-b border-[var(--border-subtle)] last:border-b-0 last:pb-0"
                    >
                      {done ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                      ) : (
                        <Circle className="h-5 w-5 text-amber-500 shrink-0" />
                      )}
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <span
                          className={`text-sm font-bold truncate ${
                            done
                              ? 'line-through text-[var(--text-muted)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          <HighlightText text={ch.title} query={highlightQuery} />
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
                        {chelleLocked && (
                          <Lock
                            className="h-3.5 w-3.5 text-emerald-500 shrink-0"
                            aria-label="چله قفل‌شده"
                          />
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {(() => {
            const canEditReflection = Boolean(
              onSaveHistoryReflection && (!todayKey || rec.dateKey !== todayKey)
            );
            return (
              <div className="space-y-2.5">
                {canEditReflection && !editingReflection && (
                  <div className="flex items-center justify-between gap-2 px-1">
                    <span className="text-[11px] font-bold text-[var(--text-muted)]">
                      فقط گزارش شبانه روزهای گذشته قابل اصلاح است
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingReflection(true)}
                      className="min-h-[36px] px-3 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>ویرایش گزارش شبانه</span>
                    </button>
                  </div>
                )}

                <NightReflectionCard
                  reflection={rec.reflection}
                  dateKey={rec.dateKey}
                  numeralSystem={num}
                  performanceMode={settings.performanceMode}
                  readOnly={!canEditReflection || !editingReflection}
                  isHistoryEdit={canEditReflection && editingReflection}
                  onCancelEdit={() => setEditingReflection(false)}
                  onSave={
                    canEditReflection && onSaveHistoryReflection
                      ? (nextReflection) => {
                          onSaveHistoryReflection(rec.dateKey, nextReflection);
                          setEditingReflection(false);
                        }
                      : undefined
                  }
                  onUpdateVoiceNotes={
                    canEditReflection && onUpdateHistoryVoiceNotes
                      ? (nextNotes) => onUpdateHistoryVoiceNotes(rec.dateKey, nextNotes)
                      : undefined
                  }
                />
              </div>
            );
          })()}
        </div>
      );
    };

    return createPortal(
      <AnimatePresence>
        {selectedRecord && (
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            className="fixed inset-0 z-[70] bg-black/65 flex items-end justify-center"
            onClick={onClose}
          >
            <motion.div
              initial={{y: '100%'}}
              animate={{y: 0}}
              exit={{y: '100%'}}
              transition={{type: 'spring', damping: 32, stiffness: 320}}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-3xl app-card-strong border-t border-[var(--border-strong)] p-5 pb-12 space-y-4"
            >
              <div className="w-12 h-1.5 rounded-full bg-[var(--border-strong)] mx-auto" />
              <div className="flex justify-end -mt-2">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="بستن"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center app-control glass-inset text-[var(--text-secondary)] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderDetailContent(selectedRecord)}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>,
      document.body
    );
  }
);

HistoryDetailSheet.displayName = 'HistoryDetailSheet';
