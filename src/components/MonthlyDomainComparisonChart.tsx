import React, {useId, useMemo, useState} from 'react';
import {BarChart3, Minus, TrendingDown, TrendingUp} from 'lucide-react';
import {
  ChelleItem,
  DayRecord,
  FocusSession,
  GoalItem,
  InstantHabit,
  NumeralSystem,
  RoutineItem,
  SkillItem,
} from '../types';
import {
  PERSIAN_MONTHS,
  dateKeyToJalali,
  formatDigits,
  getJalaliMonthLength,
  jalaliToDateKey,
} from '../lib/jalali';
import {getActiveRoutinesForDate} from '../lib/stats';
import {getActiveChellesForDate, isChelleCompletedOnDate} from '../lib/chelle';

type ComparisonWindow = 'mtd' | 'full';

interface DomainComparisonItem {
  id: 'health' | 'skills' | 'goals' | 'routines' | 'tasks' | 'chelle';
  label: string;
  currentPercent: number;
  previousPercent: number;
  currentDetail: string;
  previousDetail: string;
  basisNote: string;
  hasAnyData: boolean;
  color: string;
}

const HEALTH_KEYWORDS =
  /سلامت|ورزش|باشگاه|بدنساز|دویدن|پیاده|آب|خواب|تغذیه|دارو|ویتامین|مدیتیشن|یوگا|شنا|پزشک|رژیم|سالم|کشش|دوچرخه|دندان|مسواک|تنفس|health|gym|water|sleep|walk|run|sport|yoga|workout/i;

function isHealthText(text?: string): boolean {
  return Boolean(text && HEALTH_KEYWORDS.test(text));
}

function isHealthSkill(skill?: SkillItem): boolean {
  if (!skill) return false;
  return skill.icon === 'heart' || skill.icon === 'dumbbell' || isHealthText(skill.name);
}

function buildMonthDateKeys(jy: number, jm: number, maxDay: number): string[] {
  const len = getJalaliMonthLength(jy, jm);
  const limit = Math.max(1, Math.min(len, maxDay));
  const out: string[] = [];
  for (let d = 1; d <= limit; d++) {
    out.push(jalaliToDateKey(jy, jm, d));
  }
  return out;
}

interface MonthSnapshot {
  healthPct: number;
  healthDone: number;
  healthTotal: number;
  healthMoodAvg: number | null;
  skillsPct: number;
  skillsDone: number;
  skillsTotal: number;
  skillsFocusMin: number;
  goalsPct: number;
  goalsDone: number;
  goalsTotal: number;
  goalsFocusMin: number;
  routinesPct: number;
  routinesDone: number;
  routinesTotal: number;
  tasksPct: number;
  tasksDone: number;
  tasksTotal: number;
  chellePct: number;
  chelleDone: number;
  chelleTotal: number;
  activeDaysCount: number;
}

function computeMonthSnapshot(
  dateKeys: string[],
  days: Record<string, DayRecord>,
  routines: RoutineItem[],
  skills: SkillItem[],
  goals: GoalItem[],
  habits: InstantHabit[],
  focusSessions: FocusSession[],
  chelles: ChelleItem[]
): MonthSnapshot {
  const dateSet = new Set(dateKeys);
  const skillMap = new Map(skills.map((s) => [s.id, s]));
  const goalMap = new Map(goals.map((g) => [g.id, g]));
  const habitMap = new Map(habits.map((h) => [h.id, h]));

  let healthDone = 0;
  let healthTotal = 0;
  let moodSum = 0;
  let moodCount = 0;
  let healthHabitPos = 0;

  let skillsDone = 0;
  let skillsTotal = 0;
  let skillsFocusMin = 0;

  let goalsDone = 0;
  let goalsTotal = 0;
  let goalsFocusMin = 0;

  let routinesDone = 0;
  let routinesTotal = 0;

  let tasksDone = 0;
  let tasksTotal = 0;

  let chelleDone = 0;
  let chelleTotal = 0;

  let activeDaysCount = 0;

  for (const fs of focusSessions) {
    if (!dateSet.has(fs.dateKey)) continue;
    if (fs.skillId) skillsFocusMin += Math.max(0, fs.durationMinutes || 0);
    if (fs.goalId) goalsFocusMin += Math.max(0, fs.durationMinutes || 0);
  }

  for (const dk of dateKeys) {
    const rec = days[dk];
    const hasRec = Boolean(rec);
    const activeRoutines = getActiveRoutinesForDate(dk, routines);
    const activeChelles = getActiveChellesForDate(dk, chelles);

    const completedChelleOnDay = activeChelles.filter(
      (c) => Boolean(rec?.chelleCompletions?.[c.id]) || isChelleCompletedOnDate(c, dk)
    ).length;

    const hasDayActivity =
      Boolean(
        rec &&
          (rec.tasks.length > 0 ||
            Object.values(rec.routineCompletions ?? {}).some(Boolean) ||
            rec.reflection.mood !== null ||
            rec.reflection.savedAt ||
            (rec.focusMinutes ?? 0) > 0 ||
            Object.keys(rec.habitCounts ?? {}).length > 0)
      ) || completedChelleOnDay > 0;

    if (hasDayActivity) {
      activeDaysCount += 1;
    }

    // Tasks
    if (hasRec && rec) {
      for (const t of rec.tasks) {
        tasksTotal += 1;
        if (t.completed) tasksDone += 1;

        const sk = t.skillId ? skillMap.get(t.skillId) : undefined;
        const gl = t.goalId ? goalMap.get(t.goalId) : undefined;

        if (t.skillId) {
          skillsTotal += 1;
          if (t.completed) skillsDone += 1;
        }
        if (t.goalId) {
          goalsTotal += 1;
          if (t.completed) goalsDone += 1;
        }
        if (isHealthText(t.title) || isHealthSkill(sk) || (gl && isHealthText(gl.title))) {
          healthTotal += 1;
          if (t.completed) healthDone += 1;
        }
      }

      // Mood & Health Habits
      if (rec.reflection.mood !== null) {
        moodSum += rec.reflection.mood;
        moodCount += 1;
      }

      for (const [hId, counts] of Object.entries(rec.habitCounts ?? {})) {
        const hb = habitMap.get(hId);
        const pos = Math.max(0, counts.pos ?? 0);
        if (pos > 0) {
          if (hb && (isHealthText(hb.title) || isHealthSkill(hb.skillId ? skillMap.get(hb.skillId) : undefined))) {
            healthHabitPos += pos;
          }
          if (hb?.skillId) {
            skillsDone += pos;
            skillsTotal += pos;
          }
          if (hb?.goalId) {
            goalsDone += pos;
            goalsTotal += pos;
          }
        }
      }
    }

    // Routines — evaluate across days that have any record or activity so brand-new empty past months stay 0%
    if (hasDayActivity && activeRoutines.length > 0) {
      for (const r of activeRoutines) {
        const done = Boolean(rec?.routineCompletions?.[r.id]);
        routinesTotal += 1;
        if (done) routinesDone += 1;

        const sk = r.skillId ? skillMap.get(r.skillId) : undefined;
        const gl = r.goalId ? goalMap.get(r.goalId) : undefined;
        if (r.skillId) {
          skillsTotal += 1;
          if (done) skillsDone += 1;
        }
        if (r.goalId) {
          goalsTotal += 1;
          if (done) goalsDone += 1;
        }
        if (isHealthText(r.title) || isHealthSkill(sk) || (gl && isHealthText(gl.title))) {
          healthTotal += 1;
          if (done) healthDone += 1;
        }
      }
    }

    // Active 40-day Chelles
    if (activeChelles.length > 0) {
      for (const ch of activeChelles) {
        const done = Boolean(rec?.chelleCompletions?.[ch.id]) || isChelleCompletedOnDate(ch, dk);
        chelleTotal += 1;
        if (done) chelleDone += 1;

        const sk = ch.skillId ? skillMap.get(ch.skillId) : undefined;
        const gl = ch.goalId ? goalMap.get(ch.goalId) : undefined;
        if (ch.skillId) {
          skillsTotal += 1;
          if (done) skillsDone += 1;
        }
        if (ch.goalId) {
          goalsTotal += 1;
          if (done) goalsDone += 1;
        }
        if (isHealthText(ch.title) || isHealthSkill(sk) || ch.icon === 'heart' || ch.icon === 'dumbbell' || (gl && isHealthText(gl.title))) {
          healthTotal += 1;
          if (done) healthDone += 1;
        }
      }
    }
  }

  // Health score: prioritize explicit health tasks/routines/habits; blend with mood if present
  const moodAvg = moodCount > 0 ? moodSum / moodCount : null;
  const moodPct = moodAvg !== null ? Math.round((moodAvg / 5) * 100) : null;
  let healthPct = 0;
  if (healthTotal > 0 && moodPct !== null) {
    const taskRate = (healthDone / healthTotal) * 100;
    const habitBoost = Math.min(12, healthHabitPos * 2);
    healthPct = Math.min(100, Math.round(taskRate * 0.72 + moodPct * 0.28 + habitBoost));
  } else if (healthTotal > 0) {
    healthPct = Math.min(100, Math.round((healthDone / healthTotal) * 100 + Math.min(10, healthHabitPos * 2)));
  } else if (healthHabitPos > 0 && moodPct !== null) {
    healthPct = Math.min(100, Math.round(moodPct * 0.65 + Math.min(100, healthHabitPos * 10) * 0.35));
  } else if (moodPct !== null) {
    healthPct = moodPct;
  } else if (healthHabitPos > 0) {
    healthPct = Math.min(100, healthHabitPos * 12);
  }

  // Skills score: completion ratio of skill-linked items + focus minutes fallback
  let skillsPct = 0;
  if (skillsTotal > 0) {
    skillsPct = Math.min(100, Math.round((skillsDone / skillsTotal) * 100));
  } else if (skillsFocusMin > 0) {
    skillsPct = Math.min(100, Math.round((skillsFocusMin / 180) * 100));
  }

  // Goals score: completion ratio of goal-linked items + completed milestones/focus fallback
  let goalsPct = 0;
  if (goalsTotal > 0) {
    goalsPct = Math.min(100, Math.round((goalsDone / goalsTotal) * 100));
  } else if (goalsFocusMin > 0) {
    goalsPct = Math.min(100, Math.round((goalsFocusMin / 180) * 100));
  }

  const routinesPct = routinesTotal > 0 ? Math.round((routinesDone / routinesTotal) * 100) : 0;
  const tasksPct = tasksTotal > 0 ? Math.round((tasksDone / tasksTotal) * 100) : 0;
  const chellePct = chelleTotal > 0 ? Math.round((chelleDone / chelleTotal) * 100) : 0;

  return {
    healthPct,
    healthDone: healthDone + healthHabitPos,
    healthTotal: healthTotal + healthHabitPos,
    healthMoodAvg: moodAvg,
    skillsPct,
    skillsDone,
    skillsTotal,
    skillsFocusMin,
    goalsPct,
    goalsDone,
    goalsTotal,
    goalsFocusMin,
    routinesPct,
    routinesDone,
    routinesTotal,
    tasksPct,
    tasksDone,
    tasksTotal,
    chellePct,
    chelleDone,
    chelleTotal,
    activeDaysCount,
  };
}

interface MonthlyDomainComparisonChartProps {
  todayKey: string;
  days: Record<string, DayRecord>;
  routines: RoutineItem[];
  skills: SkillItem[];
  goals: GoalItem[];
  habits: InstantHabit[];
  focusSessions: FocusSession[];
  chelles?: ChelleItem[];
  numeralSystem: NumeralSystem;
}

export const MonthlyDomainComparisonChart: React.FC<MonthlyDomainComparisonChartProps> = React.memo(
  ({
    todayKey,
    days,
    routines,
    skills,
    goals,
    habits,
    focusSessions,
    chelles = [],
    numeralSystem: num,
  }) => {
    const gradId = useId();
    const [windowMode, setWindowMode] = useState<ComparisonWindow>('mtd');
    const [selectedDomainId, setSelectedDomainId] = useState<DomainComparisonItem['id'] | null>(
      null
    );

    const {currentMonthLabel, prevMonthLabel, domains, hasAnyPrevData, hasAnyCurrData, dayOfMonth} =
      useMemo(() => {
        const {jy, jm, jd} = dateKeyToJalali(todayKey);
        const prevJm = jm === 1 ? 12 : jm - 1;
        const prevJy = jm === 1 ? jy - 1 : jy;

        const currKeys = buildMonthDateKeys(jy, jm, jd);
        const prevMaxDay = windowMode === 'mtd' ? jd : getJalaliMonthLength(prevJy, prevJm);
        const prevKeys = buildMonthDateKeys(prevJy, prevJm, prevMaxDay);

        const curr = computeMonthSnapshot(
          currKeys,
          days,
          routines,
          skills,
          goals,
          habits,
          focusSessions,
          chelles
        );
        const prev = computeMonthSnapshot(
          prevKeys,
          days,
          routines,
          skills,
          goals,
          habits,
          focusSessions,
          chelles
        );

        const formatHealthDetail = (s: MonthSnapshot) => {
          if (s.healthTotal > 0) {
            return formatDigits(`${s.healthDone} از ${s.healthTotal} مورد`, num);
          }
          if (s.healthMoodAvg !== null) {
            return formatDigits(`حال ${s.healthMoodAvg.toFixed(1)} از ۵`, num);
          }
          return 'بدون ثبت';
        };

        const formatLinkedDetail = (done: number, total: number, focusMin: number) => {
          if (total > 0) return formatDigits(`${done} از ${total} مورد`, num);
          if (focusMin > 0) return formatDigits(`${focusMin} دقیقه تمرکز`, num);
          return 'بدون ثبت';
        };

        const list: DomainComparisonItem[] = [
          {
            id: 'health',
            label: 'سلامتی',
            currentPercent: curr.healthPct,
            previousPercent: prev.healthPct,
            currentDetail: formatHealthDetail(curr),
            previousDetail: formatHealthDetail(prev),
            basisNote: 'کارها و عادت‌های سلامت/ورزش + امتیاز حال شبانه',
            hasAnyData:
              curr.healthTotal > 0 ||
              prev.healthTotal > 0 ||
              curr.healthMoodAvg !== null ||
              prev.healthMoodAvg !== null,
            color: '#10b981',
          },
          {
            id: 'skills',
            label: 'مهارت‌ها',
            currentPercent: curr.skillsPct,
            previousPercent: prev.skillsPct,
            currentDetail: formatLinkedDetail(curr.skillsDone, curr.skillsTotal, curr.skillsFocusMin),
            previousDetail: formatLinkedDetail(prev.skillsDone, prev.skillsTotal, prev.skillsFocusMin),
            basisNote: 'کارها، روتین‌ها، عادت‌ها و تمرکز متصل به مهارت',
            hasAnyData:
              curr.skillsTotal > 0 ||
              prev.skillsTotal > 0 ||
              curr.skillsFocusMin > 0 ||
              prev.skillsFocusMin > 0,
            color: '#6366f1',
          },
          {
            id: 'goals',
            label: 'اهداف',
            currentPercent: curr.goalsPct,
            previousPercent: prev.goalsPct,
            currentDetail: formatLinkedDetail(curr.goalsDone, curr.goalsTotal, curr.goalsFocusMin),
            previousDetail: formatLinkedDetail(prev.goalsDone, prev.goalsTotal, prev.goalsFocusMin),
            basisNote: 'فعالیت‌ها و جلسات تمرکز متصل به اهداف شما',
            hasAnyData:
              curr.goalsTotal > 0 ||
              prev.goalsTotal > 0 ||
              curr.goalsFocusMin > 0 ||
              prev.goalsFocusMin > 0,
            color: '#f59e0b',
          },
          {
            id: 'routines',
            label: 'روتین‌ها',
            currentPercent: curr.routinesPct,
            previousPercent: prev.routinesPct,
            currentDetail:
              curr.routinesTotal > 0
                ? formatDigits(`${curr.routinesDone} از ${curr.routinesTotal} تیک`, num)
                : 'بدون ثبت',
            previousDetail:
              prev.routinesTotal > 0
                ? formatDigits(`${prev.routinesDone} از ${prev.routinesTotal} تیک`, num)
                : 'بدون ثبت',
            basisNote: 'نرخ تکمیل روتین‌های فعال در روزهای ثبت‌شده',
            hasAnyData: curr.routinesTotal > 0 || prev.routinesTotal > 0,
            color: '#0ea5e9',
          },
          {
            id: 'tasks',
            label: 'کارها',
            currentPercent: curr.tasksPct,
            previousPercent: prev.tasksPct,
            currentDetail:
              curr.tasksTotal > 0
                ? formatDigits(`${curr.tasksDone} از ${curr.tasksTotal} کار`, num)
                : 'بدون ثبت',
            previousDetail:
              prev.tasksTotal > 0
                ? formatDigits(`${prev.tasksDone} از ${prev.tasksTotal} کار`, num)
                : 'بدون ثبت',
            basisNote: 'نرخ انجام کارهای برنامه‌ریزی‌شده روزانه',
            hasAnyData: curr.tasksTotal > 0 || prev.tasksTotal > 0,
            color: '#2563eb',
          },
        ];

        if (chelles.length > 0) {
          list.push({
            id: 'chelle',
            label: 'چله',
            currentPercent: curr.chellePct,
            previousPercent: prev.chellePct,
            currentDetail:
              curr.chelleTotal > 0
                ? formatDigits(`${curr.chelleDone} از ${curr.chelleTotal} روز`, num)
                : 'بدون ثبت',
            previousDetail:
              prev.chelleTotal > 0
                ? formatDigits(`${prev.chelleDone} از ${prev.chelleTotal} روز`, num)
                : 'بدون ثبت',
            basisNote: 'پایبندی روزانه به چله‌های ۴۰ روزه فعال',
            hasAnyData: curr.chelleTotal > 0 || prev.chelleTotal > 0,
            color: '#ea580c',
          });
        }

        return {
          currentMonthLabel: PERSIAN_MONTHS[jm - 1] ?? 'این ماه',
          prevMonthLabel: PERSIAN_MONTHS[prevJm - 1] ?? 'ماه گذشته',
          domains: list,
          hasAnyCurrData: curr.activeDaysCount > 0 || curr.chelleDone > 0,
          hasAnyPrevData: prev.activeDaysCount > 0 || prev.chelleDone > 0,
          dayOfMonth: jd,
        };
      }, [todayKey, windowMode, days, routines, skills, goals, habits, focusSessions, chelles, num]);

    // SVG grouped vertical bar chart layout
    const w = 360;
    const h = 186;
    const padL = 32;
    const padR = 12;
    const padT = 22;
    const padB = 34;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const count = domains.length;
    const groupW = plotW / Math.max(1, count);
    const barW = Math.min(18, Math.max(11, Math.floor((groupW - 14) / 2)));
    const barGap = 4;
    const yTicks = [0, 25, 50, 75, 100];

    const overallCurrAvg = useMemo(() => {
      const active = domains.filter((d) => d.hasAnyData);
      if (active.length === 0) return 0;
      return Math.round(active.reduce((sum, d) => sum + d.currentPercent, 0) / active.length);
    }, [domains]);

    const overallPrevAvg = useMemo(() => {
      const active = domains.filter((d) => d.hasAnyData);
      if (active.length === 0) return 0;
      return Math.round(active.reduce((sum, d) => sum + d.previousPercent, 0) / active.length);
    }, [domains]);

    const overallDelta = overallCurrAvg - overallPrevAvg;

    return (
      <section className="app-card p-4 space-y-3.5" aria-label="مقایسه پیشرفت ماهانه حوزه‌های اصلی">
        {/* Header + Fair Window Segmented Toggle */}
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5">
              <BarChart3 className="h-4 w-4 text-[var(--accent)] shrink-0" />
              <h2 className="text-sm font-black text-[var(--text-primary)]">
                مقایسه حوزه‌های اصلی با ماه گذشته
              </h2>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
              {windowMode === 'mtd'
                ? formatDigits(
                    `${currentMonthLabel} در برابر ${prevMonthLabel} (تا روز ${dayOfMonth} هر ماه)`,
                    num
                  )
                : `${currentMonthLabel} (تا امروز) در برابر کل ${prevMonthLabel}`}
            </p>
          </div>

          <div className="flex items-center gap-1 p-0.5 app-control glass-inset shrink-0">
            <button
              type="button"
              onClick={() => setWindowMode('mtd')}
              className={`min-h-[32px] px-2.5 text-[11px] font-bold app-control cursor-pointer whitespace-nowrap transition-colors ${
                windowMode === 'mtd'
                  ? 'btn-accent-grad'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              هم‌تراز ماه
            </button>
            <button
              type="button"
              onClick={() => setWindowMode('full')}
              className={`min-h-[32px] px-2.5 text-[11px] font-bold app-control cursor-pointer whitespace-nowrap transition-colors ${
                windowMode === 'full'
                  ? 'btn-accent-grad'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              کل ماه قبل
            </button>
          </div>
        </div>

        {/* Clean Unboxed Legend + Overall Delta */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-bold">
              <span
                className="h-2.5 w-2.5 rounded-[3px] shrink-0"
                style={{background: 'var(--accent-grad)'}}
              />
              <span>{currentMonthLabel} (فعلی)</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-muted)]">
              <span
                className="h-2.5 w-2.5 rounded-[3px] shrink-0 border border-[var(--border-strong)]"
                style={{backgroundColor: 'rgba(148, 163, 184, 0.34)'}}
              />
              <span>{prevMonthLabel} (گذشته)</span>
            </span>
          </div>

          {(hasAnyCurrData || hasAnyPrevData) && (
            <div
              className={`inline-flex items-center gap-1 font-extrabold tabular-nums ${
                overallDelta > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : overallDelta < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {overallDelta > 0 ? (
                <TrendingUp className="h-3.5 w-3.5 shrink-0" />
              ) : overallDelta < 0 ? (
                <TrendingDown className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Minus className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>
                {overallDelta > 0
                  ? formatDigits(`میانگین +${overallDelta}٪ رشد`, num)
                  : overallDelta < 0
                  ? formatDigits(`میانگین ${overallDelta}٪ افت`, num)
                  : 'بدون تغییر'}
              </span>
            </div>
          )}
        </div>

        {/* Grouped Column SVG Chart */}
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${w} ${h}`}
            className="w-full min-w-[290px] h-auto select-none"
            role="img"
            aria-label={`نمودار ستونی مقایسه ${currentMonthLabel} با ${prevMonthLabel}`}
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="1" />
                <stop offset="100%" stopColor="var(--accent-secondary, var(--accent))" stopOpacity="0.72" />
              </linearGradient>
            </defs>

            {/* Horizontal grid lines */}
            {yTicks.map((tick) => {
              const y = padT + (1 - tick / 100) * plotH;
              return (
                <g key={tick}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={w - padR}
                    y2={y}
                    stroke={tick === 0 ? 'var(--border-strong)' : 'var(--border-subtle)'}
                    strokeWidth={tick === 0 ? 1.2 : 0.9}
                    strokeDasharray={tick === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={padL - 5}
                    y={y + 3}
                    textAnchor="end"
                    fill="var(--text-muted)"
                    fontSize="8.5"
                    fontWeight="700"
                    className="tabular-nums"
                  >
                    {formatDigits(`${tick}٪`, num)}
                  </text>
                </g>
              );
            })}

            {/* Grouped column pairs (RTL reading: place current month on right, previous on left within each group) */}
            {domains.map((dom, idx) => {
              const cx = padL + idx * groupW + groupW / 2;
              const prevX = cx - barW - barGap / 2;
              const currX = cx + barGap / 2;

              const prevH = Math.max(dom.previousPercent > 0 ? 4 : 2, (dom.previousPercent / 100) * plotH);
              const currH = Math.max(dom.currentPercent > 0 ? 4 : 2, (dom.currentPercent / 100) * plotH);
              const prevY = padT + plotH - prevH;
              const currY = padT + plotH - currH;
              const isSelected = selectedDomainId === dom.id;

              return (
                <g
                  key={dom.id}
                  onClick={() =>
                    setSelectedDomainId((prevId) => (prevId === dom.id ? null : dom.id))
                  }
                  className="cursor-pointer"
                >
                  {/* Subtle hover/selection zone */}
                  <rect
                    x={padL + idx * groupW + 2}
                    y={padT - 8}
                    width={groupW - 4}
                    height={plotH + 34}
                    rx={8}
                    fill={isSelected ? 'var(--accent-soft)' : 'transparent'}
                    opacity={isSelected ? 0.55 : 1}
                  />

                  {/* Previous month bar */}
                  <rect
                    x={prevX}
                    y={prevY}
                    width={barW}
                    height={prevH}
                    rx={4}
                    fill="rgba(148, 163, 184, 0.36)"
                    stroke="var(--border-strong)"
                    strokeWidth={0.8}
                    opacity={dom.previousPercent > 0 ? 1 : 0.45}
                  />
                  {dom.previousPercent > 0 && (
                    <text
                      x={prevX + barW / 2}
                      y={prevY - 4}
                      textAnchor="middle"
                      fill="var(--text-muted)"
                      fontSize="7.5"
                      fontWeight="700"
                      className="tabular-nums"
                    >
                      {formatDigits(dom.previousPercent, num)}
                    </text>
                  )}

                  {/* Current month bar */}
                  <rect
                    x={currX}
                    y={currY}
                    width={barW}
                    height={currH}
                    rx={4}
                    fill={dom.currentPercent > 0 ? `url(#${gradId})` : 'rgba(148, 163, 184, 0.18)'}
                  />
                  {dom.currentPercent > 0 && (
                    <text
                      x={currX + barW / 2}
                      y={currY - 4}
                      textAnchor="middle"
                      fill="var(--text-primary)"
                      fontSize="8"
                      fontWeight="800"
                      className="tabular-nums"
                    >
                      {formatDigits(dom.currentPercent, num)}
                    </text>
                  )}

                  {/* Category label */}
                  <text
                    x={cx}
                    y={padT + plotH + 17}
                    textAnchor="middle"
                    fill={isSelected ? 'var(--accent)' : 'var(--text-primary)'}
                    fontSize={count >= 6 ? '9' : '9.5'}
                    fontWeight={isSelected ? '900' : '700'}
                  >
                    {dom.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Honest Empty / Partial History Hint */}
        {!hasAnyCurrData && !hasAnyPrevData ? (
          <p className="text-[11px] text-[var(--text-muted)] text-center leading-relaxed pt-1">
            با ثبت کارها، روتین‌ها، مهارت‌ها، اهداف و گزارش شبانه، مقایسه پیشرفت ماهانه شما به‌صورت خودکار اینجا رسم می‌شود.
          </p>
        ) : !hasAnyPrevData ? (
          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed border-t border-[var(--border-subtle)] pt-2.5">
            برای {prevMonthLabel} هنوز سابقه‌ای ثبت نشده است؛ ستون‌های {currentMonthLabel} آماده مقایسه با ماه آینده هستند.
          </p>
        ) : null}

        {/* Clean Hairline-Separated Domain Breakdown List (No nested boxes / no pill clutter) */}
        <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
          {domains.map((dom) => {
            const diff = dom.currentPercent - dom.previousPercent;
            const isSelected = selectedDomainId === dom.id;
            return (
              <button
                key={dom.id}
                type="button"
                onClick={() =>
                  setSelectedDomainId((prevId) => (prevId === dom.id ? null : dom.id))
                }
                className={`w-full py-2.5 px-1.5 flex items-center justify-between gap-2 text-right cursor-pointer transition-colors ${
                  isSelected ? 'bg-[var(--accent-soft)]/45 rounded-lg' : 'hover:bg-black/[0.02] dark:hover:bg-white/[0.02]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--text-primary)]">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{backgroundColor: dom.color}}
                    />
                    <span>{dom.label}</span>
                    {isSelected && (
                      <span className="text-[10px] font-medium text-[var(--text-muted)] truncate">
                        · {dom.basisNote}
                      </span>
                    )}
                  </div>
                  <div className="text-[10.5px] text-[var(--text-muted)] mt-0.5 tabular-nums flex flex-wrap items-center gap-x-1.5">
                    <span>
                      {currentMonthLabel}: {dom.currentDetail}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {prevMonthLabel}: {dom.previousDetail}
                    </span>
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-2.5 tabular-nums">
                  <div className="text-left">
                    <div className="text-xs font-black text-[var(--text-primary)]">
                      {formatDigits(`${dom.currentPercent}٪`, num)}
                    </div>
                    <div className="text-[10px] font-semibold text-[var(--text-muted)]">
                      قبل: {formatDigits(`${dom.previousPercent}٪`, num)}
                    </div>
                  </div>
                  <span
                    className={`min-w-[52px] text-left text-[11px] font-extrabold inline-flex items-center justify-end gap-0.5 ${
                      !dom.hasAnyData || diff === 0
                        ? 'text-[var(--text-muted)]'
                        : diff > 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {dom.hasAnyData && diff > 0 && <TrendingUp className="h-3 w-3 shrink-0" />}
                    {dom.hasAnyData && diff < 0 && <TrendingDown className="h-3 w-3 shrink-0" />}
                    <span>
                      {!dom.hasAnyData
                        ? '—'
                        : diff > 0
                        ? formatDigits(`+${diff}٪`, num)
                        : diff < 0
                        ? formatDigits(`${diff}٪`, num)
                        : formatDigits('۰٪', num)}
                    </span>
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    );
  }
);

MonthlyDomainComparisonChart.displayName = 'MonthlyDomainComparisonChart';
