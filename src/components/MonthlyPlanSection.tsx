import React, {useMemo, useState} from 'react';
import {
  CalendarRange,
  Check,
  FileText,
  ListPlus,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  AppSettings,
  FutureDayPlan,
  FutureSuggestedTask,
  PRIORITY_META,
  TaskPriority,
} from '../types';
import {
  PERSIAN_MONTHS,
  PERSIAN_WEEKDAYS_SHORT,
  dateKeyToJalali,
  dateKeyToJalaliKey,
  formatDigits,
  formatFullPersianDate,
  getJalaliMonthLength,
  getPersianWeekdayIndex,
  jalaliToDateKey,
  pad2,
  shiftDateKey,
} from '../lib/jalali';

interface MonthlyPlanSectionProps {
  todayKey: string;
  futureDayPlans: Record<string, FutureDayPlan>;
  settings: AppSettings;
  onUpdateFutureDayPlans: (next: Record<string, FutureDayPlan>) => void;
  onNotifyToast: (
    title: string,
    message?: string,
    type?: 'success' | 'info' | 'warning' | 'error'
  ) => void;
}

export const MonthlyPlanSection: React.FC<MonthlyPlanSectionProps> = ({
  todayKey,
  futureDayPlans,
  settings,
  onUpdateFutureDayPlans,
  onNotifyToast,
}) => {
  const num = settings.numeralSystem;
  const todayJalali = useMemo(() => dateKeyToJalali(todayKey), [todayKey]);

  const yearOptions = useMemo(
    () => [
      {jy: todayJalali.jy, label: formatDigits(`امسال (${todayJalali.jy})`, num)},
      {jy: todayJalali.jy + 1, label: formatDigits(`سال آینده (${todayJalali.jy + 1})`, num)},
    ],
    [todayJalali.jy, num]
  );

  const [selectedYear, setSelectedYear] = useState<number>(todayJalali.jy);
  const [selectedMonth, setSelectedMonth] = useState<number>(todayJalali.jm);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>('normal');

  const tomorrowKey = useMemo(() => shiftDateKey(todayKey, 1), [todayKey]);

  // Pre-compute how many planned days exist in each Jalali YYYY-MM month
  const plannedCountByMonth = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const plan of Object.values(futureDayPlans)) {
      if (!plan.note.trim() && plan.suggestedTasks.length === 0) continue;
      const ym = plan.jalaliKey?.slice(0, 7);
      if (ym) counts[ym] = (counts[ym] ?? 0) + 1;
    }
    return counts;
  }, [futureDayPlans]);

  // Build calendar cells for selectedYear + selectedMonth (supports all 24 months across both years)
  const calendarDays = useMemo(() => {
    const len = getJalaliMonthLength(selectedYear, selectedMonth);
    const firstKey = jalaliToDateKey(selectedYear, selectedMonth, 1);
    const firstWeekday = getPersianWeekdayIndex(firstKey); // 0=شنبه .. 6=جمعه
    const cells: Array<{
      empty?: boolean;
      day?: number;
      dateKey?: string;
    }> = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push({empty: true});
    }
    for (let d = 1; d <= len; d++) {
      const dk = jalaliToDateKey(selectedYear, selectedMonth, d);
      cells.push({day: d, dateKey: dk});
    }
    return cells;
  }, [selectedYear, selectedMonth]);

  const activePlan: FutureDayPlan = futureDayPlans[selectedDateKey] ?? {
    dateKey: selectedDateKey,
    jalaliKey: dateKeyToJalaliKey(selectedDateKey),
    note: '',
    suggestedTasks: [],
    updatedAt: Date.now(),
  };

  const commitDayPlan = (nextPlan: FutureDayPlan) => {
    const hasContent =
      nextPlan.note.trim().length > 0 || nextPlan.suggestedTasks.length > 0;
    const nextMap = {...futureDayPlans};
    if (hasContent) {
      nextMap[nextPlan.dateKey] = {...nextPlan, updatedAt: Date.now()};
    } else {
      delete nextMap[nextPlan.dateKey];
    }
    onUpdateFutureDayPlans(nextMap);
  };

  const handleNoteChange = (val: string) => {
    commitDayPlan({
      ...activePlan,
      note: val,
    });
  };

  const handleAddSuggestedTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;
    const item: FutureSuggestedTask = {
      id: `fplan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: trimmed,
      priority: newTaskPriority,
      difficulty: 'medium',
    };
    commitDayPlan({
      ...activePlan,
      suggestedTasks: [...activePlan.suggestedTasks, item],
    });
    setNewTaskTitle('');
    setNewTaskPriority('normal');
    onNotifyToast('به برنامه پیشنهادی این روز اضافه شد.', undefined, 'success');
  };

  const handleRemoveSuggestedTask = (taskId: string) => {
    commitDayPlan({
      ...activePlan,
      suggestedTasks: activePlan.suggestedTasks.filter((t) => t.id !== taskId),
    });
  };

  const selectYearAndMonth = (jy: number, jm: number) => {
    setSelectedYear(jy);
    setSelectedMonth(jm);
    const isCurrentMonth = jy === todayJalali.jy && jm === todayJalali.jm;
    setSelectedDateKey(isCurrentMonth ? todayKey : jalaliToDateKey(jy, jm, 1));
  };

  const plannedDaysCount = Object.keys(futureDayPlans).length;

  return (
    <div className="space-y-3.5">
      {/* Header */}
      <div className="space-y-0.5">
        <h2 className="text-sm font-black text-[var(--text-primary)] flex items-center gap-1.5">
          <CalendarRange className="h-4 w-4 text-[var(--accent)] shrink-0" />
          <span>
            برنامه پیشنهادی ۲ ساله ({formatDigits(plannedDaysCount, num)} روز دارای یادداشت)
          </span>
        </h2>
        <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
          برای هر روز از ۱۲ ماه امسال و ۱۲ ماه سال آینده یادداشت یا کار پیشنهادی بگذارید؛ شب قبل و همان روز برای تایید به شما نمایش داده می‌شود.
        </p>
      </div>

      {/* Year Switcher: Current Year vs Next Year (24 Months total) */}
      <div className="grid grid-cols-2 gap-1.5 p-1 app-control glass-inset">
        {yearOptions.map((yr) => {
          const active = selectedYear === yr.jy;
          return (
            <button
              key={yr.jy}
              type="button"
              onClick={() => selectYearAndMonth(yr.jy, selectedMonth)}
              className={`min-h-[38px] px-2 app-control text-xs font-extrabold cursor-pointer transition-all truncate tabular-nums ${
                active
                  ? 'btn-accent-grad'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {yr.label}
            </button>
          );
        })}
      </div>

      {/* All 12 Months Picker Grid for Selected Year */}
      <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
        {PERSIAN_MONTHS.map((mName, idx) => {
          const jm = idx + 1;
          const active = selectedMonth === jm;
          const isCurrent = selectedYear === todayJalali.jy && jm === todayJalali.jm;
          const ymKey = `${selectedYear}-${pad2(jm)}`;
          const count = plannedCountByMonth[ymKey] ?? 0;

          return (
            <button
              key={ymKey}
              type="button"
              onClick={() => selectYearAndMonth(selectedYear, jm)}
              className={`relative min-h-[36px] px-1.5 app-control text-[11px] font-extrabold cursor-pointer transition-all truncate flex items-center justify-center gap-1 ${
                active
                  ? 'btn-accent-grad'
                  : isCurrent
                  ? 'bg-[var(--accent-soft)] border border-[var(--accent)]/45 text-[var(--accent)]'
                  : 'glass-inset text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span className="truncate">{mName}</span>
              {count > 0 && (
                <span
                  className={`px-1 rounded text-[9px] font-black leading-tight tabular-nums shrink-0 ${
                    active
                      ? 'bg-white/25 text-white'
                      : 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  }`}
                >
                  {formatDigits(count, num)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Interactive 7-Column Jalali Calendar Grid */}
      <div className="p-3 app-control glass-inset space-y-2">
        <div className="flex items-center justify-between px-1 pb-1 border-b border-[var(--border-subtle)] text-xs font-black text-[var(--text-primary)]">
          <span>
            {PERSIAN_MONTHS[selectedMonth - 1]} {formatDigits(selectedYear, num)}
          </span>
          <span className="text-[10.5px] font-bold text-[var(--text-muted)] tabular-nums">
            {formatDigits(`${getJalaliMonthLength(selectedYear, selectedMonth)} روز`, num)}
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {PERSIAN_WEEKDAYS_SHORT.map((wd) => (
            <span
              key={wd}
              className="text-[10.5px] font-extrabold text-[var(--text-muted)] py-1"
            >
              {wd}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {calendarDays.map((cell, idx) => {
            if (cell.empty || !cell.dateKey || !cell.day) {
              return <div key={`empty-${idx}`} className="h-10" />;
            }
            const dk = cell.dateKey;
            const isSelected = dk === selectedDateKey;
            const isToday = dk === todayKey;
            const plan = futureDayPlans[dk];
            const hasNote = Boolean(plan?.note.trim());
            const tasksCount = plan?.suggestedTasks.length ?? 0;
            const hasContent = hasNote || tasksCount > 0;

            return (
              <button
                key={dk}
                type="button"
                onClick={() => setSelectedDateKey(dk)}
                className={`relative h-10 app-control flex flex-col items-center justify-center tabular-nums cursor-pointer transition-all ${
                  isSelected
                    ? 'btn-accent-grad font-black'
                    : isToday
                    ? 'bg-[var(--accent-soft)] border border-[var(--accent)]/50 text-[var(--accent)] font-black'
                    : hasContent
                    ? 'bg-[var(--bg-surface)] border border-[var(--accent)]/35 text-[var(--text-primary)] font-extrabold'
                    : 'bg-[var(--bg-surface)]/55 text-[var(--text-secondary)] font-bold hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="text-xs leading-none">{formatDigits(cell.day, num)}</span>
                {hasContent && (
                  <span className="mt-1 flex items-center gap-0.5">
                    {tasksCount > 0 && (
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{backgroundColor: isSelected ? '#ffffff' : 'var(--accent)'}}
                      />
                    )}
                    {hasNote && (
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{backgroundColor: isSelected ? '#fde047' : '#f59e0b'}}
                      />
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Plan & Note Editor */}
      <div className="p-3.5 app-control border border-[var(--border-strong)] space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
          <div className="text-xs font-black text-[var(--text-primary)]">
            {formatFullPersianDate(selectedDateKey, num)}
          </div>
          {selectedDateKey === todayKey && (
            <span className="text-[10.5px] font-extrabold text-[var(--accent)]">امروز</span>
          )}
          {selectedDateKey === tomorrowKey && (
            <span className="text-[10.5px] font-extrabold text-amber-500">فردا</span>
          )}
        </div>

        {/* Day Note */}
        <label className="block space-y-1.5">
          <span className="text-xs font-extrabold text-[var(--text-secondary)] flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 text-amber-500 shrink-0" />
            <span>یادداشت برای این روز</span>
          </span>
          <textarea
            rows={2}
            value={activePlan.note}
            onChange={(e) => handleNoteChange(e.target.value)}
            placeholder="یادآوری، نکته، قرار یا توصیه‌ای که می‌خواهید شب قبل و همان روز ببینید..."
            className="w-full px-3 py-2 app-control glass-inset text-xs font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] resize-none"
          />
        </label>

        {/* Suggested Tasks for This Day */}
        <div className="space-y-2">
          <span className="text-xs font-extrabold text-[var(--text-secondary)] flex items-center gap-1.5">
            <ListPlus className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
            <span>
              کارهای پیشنهادی این روز ({formatDigits(activePlan.suggestedTasks.length, num)})
            </span>
          </span>

          <form onSubmit={handleAddSuggestedTask} className="space-y-1.5">
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="عنوان کار پیشنهادی برای این روز..."
                className="flex-1 min-h-[40px] px-3 app-control glass-inset text-xs font-bold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                disabled={!newTaskTitle.trim()}
                className="h-[40px] px-3 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>افزودن</span>
              </button>
            </div>

            <div className="flex items-center gap-1 overflow-x-auto">
              {(['urgent_important', 'important', 'urgent', 'normal'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setNewTaskPriority(p)}
                  className={`min-h-[28px] px-2 app-control text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                    newTaskPriority === p
                      ? 'btn-accent-grad'
                      : 'glass-inset text-[var(--text-muted)]'
                  }`}
                >
                  {PRIORITY_META[p].shortLabel}
                </button>
              ))}
            </div>
          </form>

          {activePlan.suggestedTasks.length > 0 && (
            <div className="space-y-1.5 pt-1">
              {activePlan.suggestedTasks.map((t) => {
                const pMeta = PRIORITY_META[t.priority ?? 'normal'];
                return (
                  <div
                    key={t.id}
                    className="px-2.5 py-2 app-control glass-inset flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{backgroundColor: pMeta.color}}
                      />
                      <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {t.title}
                      </span>
                      {t.accepted && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-emerald-500 shrink-0">
                          <Check className="h-3 w-3" />
                          <span>تاییدشده</span>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveSuggestedTask(t.id)}
                      aria-label="حذف پیشنهاد"
                      className="h-7 w-7 app-control flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
