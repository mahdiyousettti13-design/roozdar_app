import React, {useId, useMemo, useState} from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Flame,
  Sparkles,
  Timer,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  DayRecord,
  InstantHabit,
  MOOD_OPTIONS,
  NumeralSystem,
  RoutineItem,
  SkillItem,
} from '../types';
import {
  PERSIAN_MONTHS,
  PERSIAN_WEEKDAYS_SHORT,
  dateKeyToJalali,
  formatDigits,
  formatFullPersianDate,
  formatMiniPersianDate,
  getJalaliMonthLength,
  getPersianWeekdayIndex,
  jalaliToDateKey,
} from '../lib/jalali';
import {
  CompletionSeriesPoint,
  FocusSeriesPoint,
  MoodSeriesPoint,
  getSkillLevelInfo,
} from '../lib/gamification';
import {DailyScoreBreakdown, computeDayScore} from '../lib/stats';

/* 1. SVG Radar / Spider Chart for Personal Skills */
export const SkillsRadarChart: React.FC<{
  skills: SkillItem[];
  numeralSystem: NumeralSystem;
  onAddSkill?: () => void;
}> = ({skills, numeralSystem, onAddSkill}) => {
  const gradId = useId();
  if (skills.length < 3) {
    return (
      <div className="py-6 text-center space-y-2.5">
        <p className="text-xs text-[var(--text-muted)]">
          برای نمایش نمودار عنکبوتی حداقل ۳ مهارت فعال لازم است.
        </p>
        {onAddSkill && (
          <button
            type="button"
            onClick={onAddSkill}
            className="h-8 px-3.5 app-control glass-inset border border-[var(--border-strong)] text-xs font-bold text-[var(--accent)] cursor-pointer hover:border-[var(--accent)] transition-colors"
          >
            افزودن مهارت جدید
          </button>
        )}
      </div>
    );
  }

  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 88;
  const levels = [0.25, 0.5, 0.75, 1];
  const n = skills.length;

  // Normalize skill strength cleanly starting from Level 0 (0 XP => score 0)
  const scores = skills.map((s) => {
    const info = getSkillLevelInfo(s.xp);
    const val = info.level + info.percent / 100;
    return Number.isFinite(val) ? Math.max(0, val) : 0;
  });
  const maxScore = Math.max(1.5, ...scores);

  const angleFor = (idx: number) => -Math.PI / 2 + (idx * 2 * Math.PI) / n;

  const polygonPoints = scores
    .map((sc, i) => {
      // Keep minimum visual radius at 16% so polygon is always legible even at level 0
      const ratio = maxScore > 0 ? sc / maxScore : 0;
      const norm = Math.max(0.16, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
      const r = norm * maxR;
      const a = angleFor(i);
      return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="w-full flex items-center justify-center">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full max-w-[290px] h-auto overflow-visible"
        role="img"
        aria-label="نمودار راداری مهارت‌ها"
      >
        <defs>
          <radialGradient id={gradId} cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.46" />
            <stop offset="100%" stopColor="var(--accent-secondary)" stopOpacity="0.16" />
          </radialGradient>
        </defs>

        {/* Concentric spider webs */}
        {levels.map((lv) => {
          const pts = skills
            .map((_, i) => {
              const a = angleFor(i);
              const r = lv * maxR;
              return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
            })
            .join(' ');
          return (
            <polygon
              key={lv}
              points={pts}
              fill="none"
              stroke="var(--border-strong)"
              strokeOpacity={lv === 1 ? 0.65 : 0.35}
              strokeWidth={lv === 1 ? 1.2 : 0.9}
              strokeDasharray={lv === 1 ? undefined : '3 3'}
            />
          );
        })}

        {/* Radial spokes */}
        {skills.map((sk, i) => {
          const a = angleFor(i);
          const x2 = cx + maxR * Math.cos(a);
          const y2 = cy + maxR * Math.sin(a);
          return (
            <line
              key={sk.id}
              x1={cx}
              y1={cy}
              x2={x2}
              y2={y2}
              stroke="var(--border-subtle)"
              strokeWidth="1"
            />
          );
        })}

        {/* Filled skill balance polygon */}
        <polygon
          points={polygonPoints}
          fill={`url(#${gradId})`}
          stroke="var(--accent)"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />

        {/* Vertices & Persian Labels */}
        {skills.map((sk, i) => {
          const a = angleFor(i);
          const norm = Math.max(0.16, Math.min(1, scores[i] / maxScore));
          const vx = cx + norm * maxR * Math.cos(a);
          const vy = cy + norm * maxR * Math.sin(a);

          const labelR = maxR + 24;
          const lx = cx + labelR * Math.cos(a);
          const ly = cy + labelR * Math.sin(a);
          const lv = getSkillLevelInfo(sk.xp).level;

          return (
            <g key={sk.id}>
              <circle
                cx={vx}
                cy={vy}
                r="4.2"
                fill={sk.color}
                stroke="var(--bg-surface)"
                strokeWidth="1.6"
              />
              <text
                x={lx}
                y={ly - 3}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="var(--text-primary)"
                fontSize="10"
                fontWeight="700"
              >
                {sk.name.length > 13 ? `${sk.name.slice(0, 12)}…` : sk.name}
              </text>
              <text
                x={lx}
                y={ly + 9}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={sk.color}
                fontSize="9"
                fontWeight="800"
              >
                {formatDigits(`سطح ${lv}`, numeralSystem)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

/* 2. SVG Area + Line Chart for Daily Completion % (7d or 30d) */
export const CompletionTrendChart: React.FC<{
  data: CompletionSeriesPoint[];
  numeralSystem: NumeralSystem;
}> = ({data, numeralSystem}) => {
  const areaGradId = useId();
  if (data.length === 0 || !data.some((d) => d.hasData)) {
    return (
      <div className="py-6 text-center text-xs text-[var(--text-muted)] leading-relaxed">
        هنوز داده‌ای برای نمایش روند انجام کارها ثبت نشده است. با ثبت و تکمیل کارهای روزانه، نمودار پیشرفت اینجا رسم می‌شود.
      </div>
    );
  }
  const w = 320;
  const h = 136;
  const padL = 28;
  const padR = 10;
  const padT = 14;
  const padB = 24;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const coords = data.map((d, idx) => {
    const x =
      data.length > 1 ? padL + (idx / (data.length - 1)) * plotW : padL + plotW / 2;
    const y = padT + (1 - d.percent / 100) * plotH;
    return {x, y, ...d};
  });

  const linePath = coords
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const labelStep = data.length > 10 ? 6 : 1;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto overflow-visible">
      <defs>
        <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.38" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* Horizontal gridlines: 0%, 50%, 100% */}
      {[0, 50, 100].map((val) => {
        const y = padT + (1 - val / 100) * plotH;
        return (
          <g key={val}>
            <line
              x1={padL}
              y1={y}
              x2={w - padR}
              y2={y}
              stroke="var(--border-subtle)"
              strokeDasharray={val === 0 ? undefined : '3 3'}
              strokeWidth="1"
            />
            <text
              x={padL - 5}
              y={y + 3}
              textAnchor="end"
              fill="var(--text-muted)"
              fontSize="8.5"
              fontWeight="700"
            >
              {formatDigits(`${val}٪`, numeralSystem)}
            </text>
          </g>
        );
      })}

      {/* Area & Line */}
      {areaPath && <path d={areaPath} fill={`url(#${areaGradId})`} />}
      {linePath && (
        <path
          d={linePath}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* Points & X-axis labels */}
      {coords.map((pt, idx) => {
        const showLabel = idx % labelStep === 0 || idx === coords.length - 1;
        return (
          <g key={pt.dateKey}>
            {(data.length <= 10 || pt.hasData) && (
              <circle
                cx={pt.x}
                cy={pt.y}
                r={data.length <= 10 ? 3.5 : 2.3}
                fill={pt.hasData ? 'var(--accent)' : 'var(--bg-surface)'}
                stroke="var(--accent)"
                strokeWidth="1.5"
              />
            )}
            {showLabel && (
              <text
                x={pt.x}
                y={h - 6}
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize="8"
                fontWeight="700"
              >
                {pt.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};

/* 3. SVG Mood Trend Chart from Night Reflections */
export const MoodTrendChart: React.FC<{
  data: MoodSeriesPoint[];
}> = ({data}) => {
  const w = 320;
  const h = 132;
  const padL = 24;
  const padR = 14;
  const padT = 18;
  const padB = 24;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const validPoints = data
    .map((d, idx) => {
      const x =
        data.length > 1 ? padL + (idx / (data.length - 1)) * plotW : padL + plotW / 2;
      const y = d.mood ? padT + (1 - (d.mood - 1) / 4) * plotH : null;
      return {x, y, ...d};
    });

  const connected = validPoints.filter((p) => p.y !== null) as Array<
    MoodSeriesPoint & {x: number; y: number}
  >;

  if (connected.length === 0) {
    return (
      <div className="py-6 text-center text-xs text-[var(--text-muted)]">
        هنوز امتیازی در بخش جمع‌بندی شبانه ثبت نشده است.
      </div>
    );
  }

  const linePath = connected
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto overflow-visible">
      {/* Y-axis mood guide lines */}
      {[1, 3, 5].map((lv) => {
        const y = padT + (1 - (lv - 1) / 4) * plotH;
        const opt = MOOD_OPTIONS.find((m) => m.level === lv);
        return (
          <g key={lv}>
            <line
              x1={padL}
              y1={y}
              x2={w - padR}
              y2={y}
              stroke="var(--border-subtle)"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <text x={padL - 6} y={y + 4} textAnchor="end" fontSize="11">
              {opt?.emoji}
            </text>
          </g>
        );
      })}

      {/* Smooth mood line */}
      {connected.length > 1 && (
        <path
          d={linePath}
          fill="none"
          stroke="var(--accent-secondary)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* Emoji Markers */}
      {validPoints.map((pt, idx) => {
        const opt = pt.mood ? MOOD_OPTIONS.find((m) => m.level === pt.mood) : null;
        const showLabel = idx % 2 === 0 || idx === validPoints.length - 1;
        return (
          <g key={pt.dateKey}>
            {pt.y !== null && opt && (
              <g>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="10"
                  fill="var(--bg-surface)"
                  stroke="var(--accent)"
                  strokeOpacity="0.45"
                  strokeWidth="1.2"
                />
                <text x={pt.x} y={pt.y + 4} textAnchor="middle" fontSize="11">
                  {opt.emoji}
                </text>
              </g>
            )}
            {showLabel && (
              <text
                x={pt.x}
                y={h - 5}
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize="8"
                fontWeight="700"
              >
                {pt.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};

/* 4. SVG Weekly Focus Minutes Bar Chart */
export const FocusBarChart: React.FC<{
  data: FocusSeriesPoint[];
  numeralSystem: NumeralSystem;
}> = ({data, numeralSystem}) => {
  const barGradId = useId();
  if (data.length === 0 || !data.some((d) => d.minutes > 0)) {
    return (
      <div className="py-6 text-center text-xs text-[var(--text-muted)] leading-relaxed">
        هنوز جلسه تمرکزی در هفته اخیر ثبت نشده است. از صفحه امروز تایمر تمرکز را شروع کن.
      </div>
    );
  }
  const w = 320;
  const h = 132;
  const padL = 12;
  const padR = 12;
  const padT = 20;
  const padB = 24;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const maxMin = Math.max(30, ...data.map((d) => d.minutes));
  const slotW = plotW / Math.max(1, data.length);
  const barW = Math.min(26, slotW * 0.56);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto overflow-visible">
      <defs>
        <linearGradient id={barGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" />
          <stop offset="100%" stopColor="var(--accent-secondary)" stopOpacity="0.65" />
        </linearGradient>
      </defs>

      <line
        x1={padL}
        y1={padT + plotH}
        x2={w - padR}
        y2={padT + plotH}
        stroke="var(--border-subtle)"
        strokeWidth="1"
      />

      {data.map((d, idx) => {
        const cx = padL + idx * slotW + slotW / 2;
        const barH = d.minutes > 0 ? Math.max(6, (d.minutes / maxMin) * plotH) : 4;
        const y = padT + plotH - barH;
        return (
          <g key={d.dateKey}>
            <rect
              x={cx - barW / 2}
              y={y}
              width={barW}
              height={barH}
              rx={6}
              fill={d.minutes > 0 ? `url(#${barGradId})` : 'var(--border-subtle)'}
              opacity={d.minutes > 0 ? 1 : 0.45}
            />
            {d.minutes > 0 && (
              <text
                x={cx}
                y={y - 5}
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="8.5"
                fontWeight="800"
              >
                {formatDigits(d.minutes, numeralSystem)}
              </text>
            )}
            <text
              x={cx}
              y={h - 6}
              textAnchor="middle"
              fill="var(--text-muted)"
              fontSize="8"
              fontWeight="700"
            >
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

/* 5. Jalali Monthly Thermal Score Heatmap Calendar */
interface MonthCellItem {
  jd: number;
  dateKey: string;
  isFuture: boolean;
  isToday: boolean;
  breakdown: DailyScoreBreakdown;
}

export const MonthlyScoreHeatmap: React.FC<{
  todayKey: string;
  days: Record<string, DayRecord>;
  routines: RoutineItem[];
  includeRoutines: boolean;
  habits?: InstantHabit[];
  numeralSystem: NumeralSystem;
  onInspectDay?: (dateKey: string) => void;
}> = ({todayKey, days, routines, includeRoutines, habits = [], numeralSystem, onInspectDay}) => {
  const todayJalali = useMemo(() => dateKeyToJalali(todayKey), [todayKey]);
  const [viewYear, setViewYear] = useState<number>(todayJalali.jy);
  const [viewMonth, setViewMonth] = useState<number>(todayJalali.jm);
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(todayKey);

  const isCurrentMonth =
    viewYear === todayJalali.jy && viewMonth === todayJalali.jm;

  const goPrevMonth = () => {
    setSelectedDateKey(null);
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    setSelectedDateKey(null);
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToCurrentMonth = () => {
    setViewYear(todayJalali.jy);
    setViewMonth(todayJalali.jm);
    setSelectedDateKey(todayKey);
  };

  const {cells, leadingBlanks, monthStats, lowScoreDays} = useMemo(() => {
    const monthLen = getJalaliMonthLength(viewYear, viewMonth);
    const firstDateKey = jalaliToDateKey(viewYear, viewMonth, 1);
    const blanks = getPersianWeekdayIndex(firstDateKey);

    const list: MonthCellItem[] = [];
    let scoredSum = 0;
    let scoredCount = 0;
    let optimalCount = 0;
    let mediumCount = 0;
    let lowCount = 0;
    const lowDays: MonthCellItem[] = [];

    for (let jd = 1; jd <= monthLen; jd++) {
      const dk = jalaliToDateKey(viewYear, viewMonth, jd);
      const isFuture = dk > todayKey;
      const isToday = dk === todayKey;
      const rec = days[dk];
      const breakdown = computeDayScore(rec, routines, includeRoutines, dk, habits);

      if (breakdown.score !== null) {
        scoredSum += breakdown.score;
        scoredCount += 1;
        if (breakdown.score >= 65) {
          optimalCount += 1;
        } else if (breakdown.score >= 55) {
          mediumCount += 1;
        } else {
          lowCount += 1;
          lowDays.push({jd, dateKey: dk, isFuture, isToday, breakdown});
        }
      }

      list.push({
        jd,
        dateKey: dk,
        isFuture,
        isToday,
        breakdown,
      });
    }

    const prevYear = viewMonth === 1 ? viewYear - 1 : viewYear;
    const prevMonth = viewMonth === 1 ? 12 : viewMonth - 1;
    const prevMonthLen = getJalaliMonthLength(prevYear, prevMonth);
    let prevScoredSum = 0;
    let prevScoredCount = 0;
    for (let jd = 1; jd <= prevMonthLen; jd++) {
      const dk = jalaliToDateKey(prevYear, prevMonth, jd);
      if (dk > todayKey) continue;
      const bd = computeDayScore(days[dk], routines, includeRoutines, dk, habits);
      if (bd.score !== null) {
        prevScoredSum += bd.score;
        prevScoredCount += 1;
      }
    }
    const prevMonthAvg =
      prevScoredCount > 0 ? Math.round(prevScoredSum / prevScoredCount) : null;

    lowDays.sort((a, b) => (a.breakdown.score ?? 0) - (b.breakdown.score ?? 0));

    return {
      cells: list,
      leadingBlanks: blanks,
      monthStats: {
        avgScore: scoredCount > 0 ? Math.round(scoredSum / scoredCount) : null,
        prevMonthAvg,
        scoredCount,
        optimalCount,
        mediumCount,
        lowCount,
      },
      lowScoreDays: lowDays,
    };
  }, [viewYear, viewMonth, todayKey, days, routines, includeRoutines, habits]);

  const activeCell = useMemo(() => {
    if (!selectedDateKey) return null;
    return cells.find((c) => c.dateKey === selectedDateKey) ?? null;
  }, [cells, selectedDateKey]);

  const monthName = PERSIAN_MONTHS[viewMonth - 1] ?? '';

  return (
    <div className="space-y-3.5">
      {/* Header & Month Navigation */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <CalendarDays className="h-5 w-5 shrink-0 text-[var(--accent)]" />
          <div className="min-w-0">
            <h2 className="text-sm font-black text-[var(--text-primary)] truncate">
              تقویم حرارتی امتیاز روزانه
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              سبز: عملکرد مطلوب · نارنجی/قرمز: روزهای ضعیف‌تر
            </p>
          </div>
        </div>

        {!isCurrentMonth && (
          <button
            type="button"
            onClick={goToCurrentMonth}
            className="min-h-[32px] px-2.5 app-control glass-inset text-[11px] font-bold text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer shrink-0"
          >
            ماه جاری
          </button>
        )}
      </div>

      {/* Month Switcher */}
      <div className="flex items-center justify-between gap-2 p-1.5 app-control glass-inset">
        <button
          type="button"
          onClick={goPrevMonth}
          aria-label="ماه قبل"
          className="min-h-[38px] min-w-[38px] flex items-center justify-center app-control hover:bg-black/5 dark:hover:bg-white/5 text-[var(--text-primary)] cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        <div className="text-sm font-black text-[var(--text-primary)] tabular-nums">
          {formatDigits(`${monthName} ${viewYear}`, numeralSystem)}
        </div>

        <button
          type="button"
          onClick={goNextMonth}
          aria-label="ماه بعد"
          className="min-h-[38px] min-w-[38px] flex items-center justify-center app-control hover:bg-black/5 dark:hover:bg-white/5 text-[var(--text-primary)] cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      {/* Monthly KPI Summary Strip */}
      <div className="grid grid-cols-3 gap-2">
        <div className="p-2.5 app-control glass-inset text-center space-y-0.5">
          <div className="text-base font-black text-[var(--text-primary)] tabular-nums">
            {monthStats.avgScore !== null
              ? formatDigits(`${monthStats.avgScore}٪`, numeralSystem)
              : '—'}
          </div>
          <div className="text-[10px] font-bold text-[var(--text-muted)]">
            میانگین امتیاز ماه
          </div>
          {monthStats.avgScore !== null && monthStats.prevMonthAvg !== null && (() => {
            const delta = monthStats.avgScore - monthStats.prevMonthAvg;
            if (delta > 0) {
              return (
                <div className="inline-flex items-center justify-center gap-0.5 text-[9.5px] font-extrabold text-emerald-500 tabular-nums pt-0.5">
                  <TrendingUp className="h-3 w-3 shrink-0" />
                  <span>{formatDigits(`+${delta} نسبت به ماه قبل`, numeralSystem)}</span>
                </div>
              );
            }
            if (delta < 0) {
              return (
                <div className="inline-flex items-center justify-center gap-0.5 text-[9.5px] font-extrabold text-rose-500 tabular-nums pt-0.5">
                  <TrendingDown className="h-3 w-3 shrink-0" />
                  <span>{formatDigits(`${Math.abs(delta)}- نسبت به ماه قبل`, numeralSystem)}</span>
                </div>
              );
            }
            return (
              <div className="text-[9.5px] font-bold text-[var(--text-muted)] pt-0.5">
                برابر با ماه قبل
              </div>
            );
          })()}
        </div>
        <div className="p-2.5 app-control glass-inset text-center space-y-0.5">
          <div className="text-base font-black text-emerald-500 tabular-nums">
            {formatDigits(monthStats.optimalCount, numeralSystem)}
          </div>
          <div className="text-[10px] font-bold text-[var(--text-muted)]">
            روز مطلوب (سبز)
          </div>
        </div>
        <div className="p-2.5 app-control glass-inset text-center space-y-0.5">
          <div
            className={`text-base font-black tabular-nums ${
              monthStats.lowCount > 0 ? 'text-rose-500' : 'text-[var(--text-muted)]'
            }`}
          >
            {formatDigits(monthStats.lowCount, numeralSystem)}
          </div>
          <div className="text-[10px] font-bold text-[var(--text-muted)]">
            روز امتیاز پایین
          </div>
        </div>
      </div>

      {/* 7-Column Jalali Heatmap Grid */}
      <div className="space-y-1.5">
        <div className="grid grid-cols-7 gap-1 text-center">
          {PERSIAN_WEEKDAYS_SHORT.map((wd) => (
            <div
              key={wd}
              className="py-1 text-[10.5px] font-extrabold text-[var(--text-muted)]"
            >
              {wd}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({length: leadingBlanks}).map((_, idx) => (
            <div key={`blank_${idx}`} aria-hidden="true" className="min-h-[44px]" />
          ))}

          {cells.map((cell) => {
            const {score, meta} = cell.breakdown;
            const isSelected = selectedDateKey === cell.dateKey;
            const hasScore = score !== null;

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => setSelectedDateKey(cell.dateKey)}
                title={
                  hasScore
                    ? `${formatMiniPersianDate(cell.dateKey, numeralSystem)} — امتیاز ${score} از ۱۰۰ (${meta.label})`
                    : formatMiniPersianDate(cell.dateKey, numeralSystem)
                }
                className={`min-h-[44px] rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer select-none ${
                  cell.isFuture && !hasScore ? 'opacity-45' : 'hover:scale-[1.03]'
                }`}
                style={{
                  backgroundColor: meta.cellBg,
                  borderColor: isSelected
                    ? 'var(--accent)'
                    : cell.isToday && !hasScore
                    ? 'var(--accent)'
                    : meta.cellBorder,
                  boxShadow: isSelected
                    ? '0 0 0 1.5px var(--accent)'
                    : cell.isToday
                    ? 'inset 0 0 0 1px var(--accent)'
                    : undefined,
                }}
              >
                <span className="text-[11px] font-black tabular-nums leading-none text-[var(--text-primary)]">
                  {formatDigits(cell.jd, numeralSystem)}
                </span>
                <span
                  className="text-[9.5px] font-extrabold tabular-nums leading-tight mt-0.5"
                  style={{color: hasScore ? meta.color : 'var(--text-muted)'}}
                >
                  {hasScore ? formatDigits(score, numeralSystem) : cell.isToday ? 'امروز' : '·'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Thermal Gradient Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px] font-bold text-[var(--text-muted)]">
        <div className="flex items-center gap-1.5">
          <span>کم / قرمز</span>
          <span className="h-3 w-3 rounded bg-red-500/45 border border-red-500/70" />
          <span className="h-3 w-3 rounded bg-orange-500/40 border border-orange-500/65" />
          <span className="h-3 w-3 rounded bg-amber-500/35 border border-amber-500/60" />
          <span className="h-3 w-3 rounded bg-green-500/35 border border-green-500/60" />
          <span className="h-3 w-3 rounded bg-emerald-500/45 border border-emerald-500/70" />
          <span>مطلوب / سبز</span>
        </div>
        <span>حد مطلوب: {formatDigits('۶۵ تا ۱۰۰', numeralSystem)}</span>
      </div>

      {/* Selected Day Detailed Score Breakdown */}
      {activeCell && (
        <div
          className="p-3.5 app-control border space-y-2.5"
          style={{
            backgroundColor: activeCell.breakdown.meta.badgeBg,
            borderColor: activeCell.breakdown.meta.badgeBorder,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-black text-[var(--text-primary)] truncate">
                {formatFullPersianDate(activeCell.dateKey, numeralSystem)}
              </div>
              <div className="text-[11px] font-bold" style={{color: activeCell.breakdown.meta.color}}>
                وضعیت: {activeCell.breakdown.meta.label}
              </div>
            </div>
            <div
              className="text-lg font-black tabular-nums shrink-0"
              style={{color: activeCell.breakdown.meta.color}}
            >
              {activeCell.breakdown.score !== null
                ? formatDigits(`${activeCell.breakdown.score} / ۱۰۰`, numeralSystem)
                : 'ثبت‌نشده'}
            </div>
          </div>

          {activeCell.breakdown.score !== null ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10.5px] font-bold tabular-nums">
              <div className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)]/75 flex items-center justify-between gap-1">
                <span className="text-[var(--text-muted)]">کارها</span>
                <span className="text-[var(--text-primary)]">
                  {formatDigits(
                    `${activeCell.breakdown.taskCompleted}/${activeCell.breakdown.taskTotal}`,
                    numeralSystem
                  )}
                </span>
              </div>
              <div className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)]/75 flex items-center justify-between gap-1">
                <span className="text-[var(--text-muted)]">روتین‌ها</span>
                <span className="text-[var(--text-primary)]">
                  {formatDigits(
                    `${activeCell.breakdown.routineCompleted}/${activeCell.breakdown.routineTotal}`,
                    numeralSystem
                  )}
                </span>
              </div>
              <div className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)]/75 flex items-center justify-between gap-1">
                <span className="text-[var(--text-muted)] inline-flex items-center gap-1">
                  <Timer className="h-3 w-3 text-[var(--accent)]" />
                  تمرکز
                </span>
                <span className="text-[var(--text-primary)]">
                  {formatDigits(`${activeCell.breakdown.focusMinutes} د`, numeralSystem)}
                </span>
              </div>
              <div className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)]/75 flex items-center justify-between gap-1">
                <span className="text-[var(--text-muted)] inline-flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-[var(--accent)]" />
                  شب
                </span>
                <span className="text-[var(--text-primary)]">
                  {activeCell.breakdown.hasReflection ? 'ثبت شد' : 'ندارد'}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-[var(--text-muted)]">
              برای این تاریخ فعالیت یا گزارش شبانه‌ای ثبت نشده است.
            </p>
          )}

          {onInspectDay && (Boolean(days[activeCell.dateKey]) || activeCell.breakdown.score !== null) && (
            <button
              type="button"
              onClick={() => onInspectDay(activeCell.dateKey)}
              className="w-full min-h-[38px] px-3 app-control glass-inset border border-[var(--border-strong)] hover:border-[var(--accent)] text-xs font-extrabold text-[var(--text-primary)] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Eye className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
              <span>مشاهده جزئیات کامل روز</span>
            </button>
          )}
        </div>
      )}

      {/* Low-Score Days List for Selected Month */}
      <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-black text-[var(--text-primary)]">
            {lowScoreDays.length > 0 ? (
              <AlertTriangle className="h-4 w-4 text-rose-500 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
            )}
            <span>روزهای با امتیاز پایین در {monthName}</span>
          </div>
          <span className="text-[10.5px] font-bold text-[var(--text-muted)] tabular-nums">
            {formatDigits(`امتیاز زیر ۵۵`, numeralSystem)}
          </span>
        </div>

        {monthStats.scoredCount === 0 ? (
          <div className="p-3 app-control glass-inset text-[11.5px] text-[var(--text-muted)] text-center">
            هنوز امتیازی برای روزهای {monthName} ثبت نشده است.
          </div>
        ) : lowScoreDays.length === 0 ? (
          <div className="p-3 app-control glass-inset border border-emerald-500/30 flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400">
            <Flame className="h-4 w-4 shrink-0" />
            <span>عالیه! در {monthName} هیچ روزی با امتیاز پایین نداشتی.</span>
          </div>
        ) : (
          <div className="space-y-1.5">
            {lowScoreDays.map((item) => {
              const bd = item.breakdown;
              const hints: string[] = [];
              if (bd.taskTotal > 0) {
                hints.push(`${bd.taskCompleted} از ${bd.taskTotal} کار`);
              }
              if (!bd.hasReflection) {
                hints.push('بدون گزارش شب');
              }
              if (bd.habitNeg > 0) {
                hints.push(`${bd.habitNeg} عادت منفی`);
              }
              if (bd.focusMinutes === 0) {
                hints.push('بدون تمرکز');
              }
              const isSelected = selectedDateKey === item.dateKey;
              return (
                <button
                  key={item.dateKey}
                  type="button"
                  onClick={() => setSelectedDateKey(item.dateKey)}
                  className="w-full p-2.5 app-control border flex items-center justify-between gap-2.5 text-right transition-all cursor-pointer hover:border-[var(--accent)]"
                  style={{
                    backgroundColor: bd.meta.badgeBg,
                    borderColor: isSelected ? 'var(--accent)' : bd.meta.badgeBorder,
                  }}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-black text-[var(--text-primary)] truncate">
                      {formatFullPersianDate(item.dateKey, numeralSystem)}
                    </div>
                    {hints.length > 0 && (
                      <div className="text-[10.5px] text-[var(--text-muted)] truncate tabular-nums">
                        {formatDigits(hints.join(' · '), numeralSystem)}
                      </div>
                    )}
                  </div>
                  <div className="shrink-0 text-left tabular-nums">
                    <div className="text-sm font-black" style={{color: bd.meta.color}}>
                      {formatDigits(`${bd.score}`, numeralSystem)}
                    </div>
                    <div className="text-[9.5px] font-bold text-[var(--text-muted)]">
                      از {formatDigits(100, numeralSystem)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
