import {
  ChelleItem,
  DayRecord,
  GamificationState,
  GoalItem,
  InstantHabit,
  MOOD_OPTIONS,
  NumeralSystem,
  PRIORITY_META,
  RoutineItem,
  SkillItem,
  TaskItem,
  TaskPriority,
  getReflectionVoiceNotes,
} from '../types';
import {
  formatDigits,
  formatFullPersianDate,
  formatShortPersianDate,
  shiftDateKey,
  toEnglishDigits,
} from '../lib/jalali';
import {
  DailyScoreBreakdown,
  DayProgress,
  computeDayProgress,
  computeDayScore,
  getActiveRoutinesForDate,
  isRecordArchivable,
} from '../lib/stats';
import {
  AchievementMetricsSnapshot,
  CompletionSeriesPoint,
  FocusSeriesPoint,
  MoodSeriesPoint,
  StreakSummary,
  buildAchievementMetrics,
  buildCompletionSeries,
  buildFocusSeries,
  buildMoodSeries,
  computeStreaksAndSummary,
  evaluateNewlyUnlockedAchievements,
  findRevertedPendingAchievements,
} from '../lib/gamification';

export interface HistorySearchMatchInfo {
  sections: string[];
  snippet?: {label: string; text: string};
}

export interface GrowthAnalyticsPayload {
  days: Record<string, DayRecord>;
  routines: RoutineItem[];
  includeRoutinesInProgress: boolean;
  weeklyOffDays: number[];
  gamification: GamificationState;
  todayKey: string;
  completionRange: 7 | 30;
  num: NumeralSystem;
  needSummary: boolean;
  needMetrics: boolean;
  needSeries: boolean;
}

export interface GrowthAnalyticsResult {
  summary: StreakSummary | null;
  achievementMetrics: AchievementMetricsSnapshot | null;
  completionSeries: CompletionSeriesPoint[] | null;
  moodSeries: MoodSeriesPoint[] | null;
  focusSeries: FocusSeriesPoint[] | null;
}

export interface HistoryIndexPayload {
  days: Record<string, DayRecord>;
  routines: RoutineItem[];
  chelles: ChelleItem[];
  goals: GoalItem[];
  habits: InstantHabit[];
  includeRoutinesInProgress: boolean;
  searchQuery: string;
}

export interface HistoryIndexResult {
  archivableDateKeys: string[];
  progressEntries: Array<[string, DayProgress]>;
  scoreEntries: Array<[string, DailyScoreBreakdown]>;
  overviewStats: {daysCount: number; avgPercent: number; totalDone: number};
  filteredDateKeys: string[];
  matchInfoEntries: Array<[string, HistorySearchMatchInfo]>;
}

export interface ObstaclesAnalysisPayload {
  days: Record<string, DayRecord>;
  skills: SkillItem[];
  goals: GoalItem[];
  range: 'week' | 'month' | 'all';
  todayKey: string;
  catKind: 'all' | 'priority' | 'skill' | 'goal';
  selectedPriority: TaskPriority;
  selectedSkillId: string;
  selectedGoalId: string;
  searchQuery: string;
  num: NumeralSystem;
}

export interface MissedEntryResult {
  dateKey: string;
  task: TaskItem;
  reasons: string[];
}

export interface ObstaclesAnalysisResult {
  allMissedCount: number;
  rankedReasons: Array<{reason: string; count: number; percent: number}>;
  smartInsight: {headline: string; advice: string} | null;
  searchedEntries: MissedEntryResult[];
}

export interface AchievementEvalPayload {
  days: Record<string, DayRecord>;
  routines: RoutineItem[];
  includeRoutinesInProgress: boolean;
  gamification: GamificationState;
  todayKey: string;
  weeklyOffDays: number[];
  checkRevert: boolean;
}

export interface AchievementEvalResult {
  newlyUnlockedIds: string[];
  revertedIds: string[];
}

function getPracticalAdviceForReason(reason: string): string {
  if (reason.includes('حواس')) {
    return 'پیشنهاد کاربردی: قبل از شروع کارهای مهم، گوشی را در اتاق دیگر بگذار و از تایمر پومودورو ۲۵ دقیقه‌ای برنامه استفاده کن.';
  }
  if (reason.includes('وقت') || reason.includes('بیش‌ازحد')) {
    return 'پیشنهاد کاربردی: روزانه حداکثر ۳ کار اصلی (فوری و مهم) انتخاب کن و زمان انجام هر کار را ۳۰٪ واقع‌بینانه‌تر در نظر بگیر.';
  }
  if (reason.includes('اهمال') || reason.includes('بی‌حوصلگی')) {
    return 'پیشنهاد کاربردی: کار را به یک زیرمجموعه ۵ دقیقه‌ای بسیار ساده بشکن و مقاومت ذهنی آن را «زیاد» ثبت کن تا پاداش شجاعت بگیری.';
  }
  if (reason.includes('خستگی') || reason.includes('انرژی')) {
    return 'پیشنهاد کاربردی: کارهای سنگین‌تر را به ساعات پرانرژی صبح منتقل کن و بین بلوک‌های کاری استراحت کوتاه واقعی قرار بده.';
  }
  if (reason.includes('سختی') || reason.includes('مبهم')) {
    return 'پیشنهاد کاربردی: شب قبل، اولین قدم کوچک و شفاف هر کار سخت را به عنوان «زیرمجموعه» بنویس تا صبح بدون ابهام شروع کنی.';
  }
  if (reason.includes('پیش‌بینی‌نشده') || reason.includes('بیرونی')) {
    return 'پیشنهاد کاربردی: هر روز یک بازه ۴۵ تا ۶۰ دقیقه‌ای «ضربه‎‌گیر» خالی بگذار تا اتفاقات غیرمنتظره کل برنامه‌ات را به هم نزند.';
  }
  if (reason.includes('اولویت')) {
    return 'پیشنهاد کاربردی: هنگام برنامه‌ریزی صبح، از نمای «ماتریس اولویت» استفاده کن تا کارهای کم‌اهمیت وقت کارهای کلیدی را نگیرند.';
  }
  return 'پیشنهاد کاربردی: با شناخت دقیق این الگو، فردا یک راهکار پیشگیرانه ساده قبل از ساعت شروع این نوع کارها قرار بده.';
}

export function computeGrowthAnalyticsSync(
  p: GrowthAnalyticsPayload
): GrowthAnalyticsResult {
  let summary: StreakSummary | null = null;
  if (p.needSummary || p.needMetrics) {
    summary = computeStreaksAndSummary(
      p.days,
      p.routines,
      p.includeRoutinesInProgress,
      p.gamification,
      p.todayKey,
      {weeklyOffDays: p.weeklyOffDays}
    );
  }
  const achievementMetrics = p.needMetrics
    ? buildAchievementMetrics(
        p.days,
        p.routines,
        p.includeRoutinesInProgress,
        p.gamification,
        p.todayKey,
        p.weeklyOffDays,
        summary ?? undefined
      )
    : null;

  const completionSeries = p.needSeries
    ? buildCompletionSeries(
        p.days,
        p.routines,
        p.includeRoutinesInProgress,
        p.completionRange,
        p.num,
        p.todayKey
      )
    : null;
  const moodSeries = p.needSeries ? buildMoodSeries(p.days, 10, p.num, p.todayKey) : null;
  const focusSeries = p.needSeries
    ? buildFocusSeries(p.days, p.gamification, p.num, p.todayKey)
    : null;

  return {
    summary,
    achievementMetrics,
    completionSeries,
    moodSeries,
    focusSeries,
  };
}

export function computeHistoryIndexSync(p: HistoryIndexPayload): HistoryIndexResult {
  const goalMap = new Map(p.goals.map((g) => [g.id, g.title]));
  const routineMap = new Map(p.routines.map((r) => [r.id, r.title]));
  const habitMap = new Map(p.habits.map((h) => [h.id, h.title]));

  const archivableDays = Object.values(p.days)
    .filter(
      (rec) =>
        isRecordArchivable(rec) ||
        (rec.focusMinutes ?? 0) > 0 ||
        (rec.earnedXp ?? 0) > 0 ||
        Object.keys(rec.habitCounts ?? {}).length > 0
    )
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey));

  const progressEntries: Array<[string, DayProgress]> = [];
  const scoreEntries: Array<[string, DailyScoreBreakdown]> = [];

  let totalPercent = 0;
  let daysWithTasks = 0;
  let totalDone = 0;

  for (const rec of archivableDays) {
    const prog = computeDayProgress(
      rec,
      p.routines,
      p.includeRoutinesInProgress,
      rec.dateKey,
      p.chelles
    );
    const score = computeDayScore(
      rec,
      p.routines,
      p.includeRoutinesInProgress,
      rec.dateKey,
      p.habits
    );
    progressEntries.push([rec.dateKey, prog]);
    scoreEntries.push([rec.dateKey, score]);
    totalDone += prog.completed;
    if (prog.total > 0) {
      totalPercent += prog.percent;
      daysWithTasks += 1;
    }
  }

  const overviewStats = {
    daysCount: archivableDays.length,
    avgPercent: daysWithTasks > 0 ? Math.round(totalPercent / daysWithTasks) : 0,
    totalDone,
  };

  const archivableDateKeys = archivableDays.map((r) => r.dateKey);
  const rawQ = p.searchQuery.trim().toLowerCase();
  const matchInfoEntries: Array<[string, HistorySearchMatchInfo]> = [];

  if (!rawQ) {
    return {
      archivableDateKeys,
      progressEntries,
      scoreEntries,
      overviewStats,
      filteredDateKeys: archivableDateKeys,
      matchInfoEntries,
    };
  }

  const qEn = toEnglishDigits(rawQ);
  const matches = (val?: string | null) => {
    if (!val) return false;
    const low = val.toLowerCase();
    return low.includes(rawQ) || toEnglishDigits(low).includes(qEn);
  };

  const filteredDateKeys: string[] = [];
  for (const rec of archivableDays) {
    const sections: string[] = [];
    let snippet: {label: string; text: string} | undefined;

    const inDate =
      matches(formatFullPersianDate(rec.dateKey, 'fa')) ||
      matches(formatFullPersianDate(rec.dateKey, 'en')) ||
      matches(formatShortPersianDate(rec.dateKey, 'fa')) ||
      matches(rec.jalaliKey) ||
      matches(rec.dateKey);
    if (inDate) {
      sections.push('تاریخ');
    }

    let inTasks = false;
    for (const t of rec.tasks) {
      const gTitle = t.goalId ? goalMap.get(t.goalId) : undefined;
      const matchingSub = t.subtasks.find((s) => matches(s.title));
      const matchingReason = (t.missedReasons ?? []).find((mr) => matches(mr));
      if (matches(t.title) || matches(gTitle) || matchingSub || matchingReason) {
        inTasks = true;
        if (!snippet) {
          if (matches(t.title)) {
            snippet = {label: 'کار', text: t.title};
          } else if (matchingSub) {
            snippet = {label: 'زیرکار', text: matchingSub.title};
          } else if (matchingReason) {
            snippet = {label: 'علت انجام‌نشدن', text: matchingReason};
          } else if (gTitle) {
            snippet = {label: 'هدف کار', text: `${t.title} (${gTitle})`};
          }
        }
        break;
      }
    }
    if (inTasks) {
      sections.push('کارها');
    }

    const activeRoutines = getActiveRoutinesForDate(rec.dateKey, p.routines);
    const loggedRoutineIds = Object.keys(rec.routineCompletions ?? {});
    const matchedRoutineTitle =
      activeRoutines.find((rt) => matches(rt.title))?.title ??
      loggedRoutineIds.map((id) => routineMap.get(id)).find((title) => matches(title));
    if (matchedRoutineTitle) {
      sections.push('روتین‌ها');
      if (!snippet) snippet = {label: 'روتین', text: matchedRoutineTitle};
    }

    const matchedHabitTitle = Object.keys(rec.habitCounts ?? {})
      .map((hId) => habitMap.get(hId))
      .find((title) => matches(title));
    if (matchedHabitTitle) {
      sections.push('عادت‌ها');
      if (!snippet) snippet = {label: 'عادت', text: matchedHabitTitle};
    }

    const r = rec.reflection;
    const moodLabel =
      r.mood !== null ? MOOD_OPTIONS.find((m) => m.level === r.mood)?.label : undefined;
    const reflectionCandidates: Array<{label: string; text?: string}> = [
      {label: 'درس روز', text: r.lesson},
      ...(r.lessonItems ?? []).map((x) => ({label: 'درس روز', text: x})),
      ...(r.positiveItems ?? []).map((x) => ({label: 'نکات مثبت', text: x})),
      ...(r.negativeItems ?? []).map((x) => ({label: 'نکات منفی', text: x})),
      ...(r.gratitudeItems ?? []).map((x) => ({label: 'شکرگزاری', text: x})),
      {label: 'نقاط قوت', text: r.strengths},
      {label: 'نقاط ضعف', text: r.weaknesses},
      {label: 'یادداشت شبانه', text: r.notes},
      {label: 'حالت روحی', text: moodLabel},
    ];
    const matchedRef = reflectionCandidates.find((c) => matches(c.text));
    if (matchedRef && matchedRef.text) {
      sections.push('گزارش شبانه');
      if (!snippet) snippet = {label: matchedRef.label, text: matchedRef.text};
    }

    if (
      getReflectionVoiceNotes(r).length > 0 &&
      (matches('صوت') || matches('صوتی') || matches('ویس') || matches('یادداشت صوتی'))
    ) {
      if (!sections.includes('گزارش شبانه')) sections.push('گزارش شبانه');
      if (!snippet) snippet = {label: 'یادداشت صوتی', text: 'دارای ضبط صوتی شبانه'};
    }

    const matchedChelle = p.chelles.find(
      (ch) =>
        (ch.completedDates.includes(rec.dateKey) ||
          Boolean(rec.chelleCompletions?.[ch.id])) &&
        (matches(ch.title) || matches('چله'))
    );
    if (matchedChelle) {
      sections.push('چله');
      if (!snippet) snippet = {label: 'چله', text: matchedChelle.title};
    }

    if (sections.length > 0) {
      filteredDateKeys.push(rec.dateKey);
      matchInfoEntries.push([rec.dateKey, {sections, snippet}]);
    }
  }

  return {
    archivableDateKeys,
    progressEntries,
    scoreEntries,
    overviewStats,
    filteredDateKeys,
    matchInfoEntries,
  };
}

export function computeObstaclesAnalysisSync(
  p: ObstaclesAnalysisPayload
): ObstaclesAnalysisResult {
  const skillMap = new Map(p.skills.map((s) => [s.id, s]));
  const goalMap = new Map(p.goals.map((g) => [g.id, g]));

  const minDateKey =
    p.range === 'week'
      ? shiftDateKey(p.todayKey, -6)
      : p.range === 'month'
      ? shiftDateKey(p.todayKey, -29)
      : '';

  const allMissedEntries: MissedEntryResult[] = [];
  for (const rec of Object.values(p.days)) {
    if (minDateKey && rec.dateKey < minDateKey) continue;
    for (const task of rec.tasks) {
      if (task.completed) continue;
      const reasons = task.missedReasons ?? [];
      if (reasons.length === 0) continue;

      if (p.catKind === 'priority' && (task.priority ?? 'normal') !== p.selectedPriority) {
        continue;
      }
      if (p.catKind === 'skill' && p.selectedSkillId && task.skillId !== p.selectedSkillId) {
        continue;
      }
      if (p.catKind === 'goal' && p.selectedGoalId && task.goalId !== p.selectedGoalId) {
        continue;
      }

      allMissedEntries.push({dateKey: rec.dateKey, task, reasons});
    }
  }
  allMissedEntries.sort((a, b) => b.dateKey.localeCompare(a.dateKey));

  const counts = new Map<string, number>();
  let totalMentions = 0;
  for (const entry of allMissedEntries) {
    for (const reason of entry.reasons) {
      counts.set(reason, (counts.get(reason) ?? 0) + 1);
      totalMentions += 1;
    }
  }
  const rankedReasons = Array.from(counts.entries())
    .map(([reason, count]) => ({
      reason,
      count,
      percent: totalMentions > 0 ? Math.round((count / totalMentions) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  let smartInsight: {headline: string; advice: string} | null = null;
  if (rankedReasons.length > 0) {
    const top = rankedReasons[0];
    const impactBuckets = new Map<string, number>();
    for (const entry of allMissedEntries) {
      if (!entry.reasons.includes(top.reason)) continue;
      if (entry.task.goalId && goalMap.has(entry.task.goalId)) {
        const key = `هدف «${goalMap.get(entry.task.goalId)!.title}»`;
        impactBuckets.set(key, (impactBuckets.get(key) ?? 0) + 1);
      } else if (entry.task.skillId && skillMap.has(entry.task.skillId)) {
        const key = `مهارت «${skillMap.get(entry.task.skillId)!.name}»`;
        impactBuckets.set(key, (impactBuckets.get(key) ?? 0) + 1);
      } else {
        const pLabel = PRIORITY_META[entry.task.priority ?? 'normal'].label;
        const key = `کارهای «${pLabel}»`;
        impactBuckets.set(key, (impactBuckets.get(key) ?? 0) + 1);
      }
    }

    let hardestHit: string | null = null;
    let maxHits = 0;
    for (const [label, c] of impactBuckets.entries()) {
      if (c > maxHits) {
        maxHits = c;
        hardestHit = label;
      }
    }

    const rangeLabel =
      p.range === 'week' ? 'این هفته' : p.range === 'month' ? 'این ماه' : 'کل دوره';

    const headline = hardestHit
      ? formatDigits(
          `بیشترین مانع تو در ${rangeLabel} «${top.reason}» با ${top.percent}٪ سهم بوده و بیشترین آسیب را به ${hardestHit} زده است.`,
          p.num
        )
      : formatDigits(
          `بیشترین مانع تو در ${rangeLabel} «${top.reason}» با ${top.percent}٪ سهم (${top.count} بار تکرار) بوده است.`,
          p.num
        );

    smartInsight = {
      headline,
      advice: getPracticalAdviceForReason(top.reason),
    };
  }

  const q = p.searchQuery.trim().toLowerCase();
  const searchedEntries = !q
    ? allMissedEntries
    : allMissedEntries.filter((entry) => {
        const skName = entry.task.skillId ? skillMap.get(entry.task.skillId)?.name ?? '' : '';
        const glName = entry.task.goalId ? goalMap.get(entry.task.goalId)?.title ?? '' : '';
        return (
          entry.task.title.toLowerCase().includes(q) ||
          entry.reasons.some((r) => r.toLowerCase().includes(q)) ||
          skName.toLowerCase().includes(q) ||
          glName.toLowerCase().includes(q) ||
          formatShortPersianDate(entry.dateKey, 'fa').includes(q)
        );
      });

  return {
    allMissedCount: allMissedEntries.length,
    rankedReasons,
    smartInsight,
    searchedEntries,
  };
}

export function computeAchievementEvalSync(
  p: AchievementEvalPayload
): AchievementEvalResult {
  const revertedIds = p.checkRevert
    ? findRevertedPendingAchievements(
        p.days,
        p.routines,
        p.includeRoutinesInProgress,
        p.gamification,
        p.todayKey,
        p.weeklyOffDays
      ).map((e) => e.id)
    : [];

  const newlyUnlockedIds = evaluateNewlyUnlockedAchievements(
    p.days,
    p.routines,
    p.includeRoutinesInProgress,
    p.gamification,
    p.todayKey,
    p.weeklyOffDays
  ).map((d) => d.id);

  return {newlyUnlockedIds, revertedIds};
}

export type WorkerRequest =
  | {id: number; type: 'GROWTH_ANALYTICS'; payload: GrowthAnalyticsPayload}
  | {id: number; type: 'HISTORY_INDEX'; payload: HistoryIndexPayload}
  | {id: number; type: 'OBSTACLES_ANALYSIS'; payload: ObstaclesAnalysisPayload}
  | {id: number; type: 'EVALUATE_ACHIEVEMENTS'; payload: AchievementEvalPayload};

export type WorkerResponse =
  | {id: number; ok: true; result: unknown}
  | {id: number; ok: false; error: string};

interface WorkerScopeLike {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (msg: WorkerResponse) => void;
}

const ctx: WorkerScopeLike | null =
  typeof self !== 'undefined' && typeof window === 'undefined'
    ? (self as unknown as WorkerScopeLike)
    : null;

if (ctx) {
  ctx.onmessage = (event: MessageEvent<WorkerRequest>) => {
    const req = event.data;
    try {
      let result: unknown;
      switch (req.type) {
        case 'GROWTH_ANALYTICS':
          result = computeGrowthAnalyticsSync(req.payload);
          break;
        case 'HISTORY_INDEX':
          result = computeHistoryIndexSync(req.payload);
          break;
        case 'OBSTACLES_ANALYSIS':
          result = computeObstaclesAnalysisSync(req.payload);
          break;
        case 'EVALUATE_ACHIEVEMENTS':
          result = computeAchievementEvalSync(req.payload);
          break;
      }
      ctx.postMessage({id: req.id, ok: true, result} satisfies WorkerResponse);
    } catch (err) {
      ctx.postMessage({
        id: req.id,
        ok: false,
        error: err instanceof Error ? err.message : 'Worker execution failed',
      } satisfies WorkerResponse);
    }
  };
}
