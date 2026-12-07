import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AlertCircle, BarChart3, Lightbulb, Search, Target, X} from 'lucide-react';
import {
  AppSettings,
  DayRecord,
  GoalItem,
  PRIORITY_META,
  SkillItem,
  TaskPriority,
} from '../types';
import {
  formatDigits,
  formatShortPersianDate,
  getTodayDateKey,
} from '../lib/jalali';
import {
  runObstaclesAnalysisWorker,
  type MissedEntryResult,
  type ObstaclesAnalysisResult,
} from '../lib/analyticsWorker';
import {computeObstaclesAnalysisSync} from '../workers/analytics.worker';
import {VirtualWindowList} from './VirtualList';

interface ObstaclesAnalysisViewProps {
  days: Record<string, DayRecord>;
  skills: SkillItem[];
  goals: GoalItem[];
  settings: AppSettings;
  dataTour?: string;
}

type TimeRangeFilter = 'week' | 'month' | 'all';
type CategoryFilterKind = 'all' | 'priority' | 'skill' | 'goal';

export const ObstaclesAnalysisView: React.FC<ObstaclesAnalysisViewProps> = React.memo(({
  days,
  skills,
  goals,
  settings,
  dataTour,
}) => {
  const num = settings.numeralSystem;
  const [range, setRange] = useState<TimeRangeFilter>('month');
  const [catKind, setCatKind] = useState<CategoryFilterKind>('all');
  const [selectedPriority, setSelectedPriority] = useState<TaskPriority>('urgent_important');
  const [selectedSkillId, setSelectedSkillId] = useState<string>('');
  const [selectedGoalId, setSelectedGoalId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');

  const todayKey = useMemo(() => getTodayDateKey(), []);
  const skillMap = useMemo(() => new Map(skills.map((s) => [s.id, s])), [skills]);
  const goalMap = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals]);

  const [analysis, setAnalysis] = useState<ObstaclesAnalysisResult>(() =>
    computeObstaclesAnalysisSync({
      days,
      skills,
      goals,
      range: 'month',
      todayKey,
      catKind: 'all',
      selectedPriority: 'urgent_important',
      selectedSkillId: '',
      selectedGoalId: '',
      searchQuery: '',
      num,
    })
  );

  const didSkipInitialWorkerRef = useRef(false);
  const reqIdRef = useRef(0);
  useEffect(() => {
    if (!didSkipInitialWorkerRef.current) {
      didSkipInitialWorkerRef.current = true;
      return;
    }
    const myId = ++reqIdRef.current;
    let cancelled = false;
    void runObstaclesAnalysisWorker({
      days,
      skills,
      goals,
      range,
      todayKey,
      catKind,
      selectedPriority,
      selectedSkillId,
      selectedGoalId,
      searchQuery,
      num,
    }).then((res) => {
      if (!cancelled && reqIdRef.current === myId) {
        setAnalysis(res);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    days,
    skills,
    goals,
    range,
    todayKey,
    catKind,
    selectedPriority,
    selectedSkillId,
    selectedGoalId,
    searchQuery,
    num,
  ]);

  const {allMissedCount, rankedReasons, smartInsight, searchedEntries} = analysis;

  const entryKey = useCallback(
    (entry: MissedEntryResult) => `${entry.dateKey}_${entry.task.id}`,
    []
  );

  const renderMissedEntry = useCallback(
    (entry: MissedEntryResult) => {
      const sk = entry.task.skillId ? skillMap.get(entry.task.skillId) : undefined;
      const gl = entry.task.goalId ? goalMap.get(entry.task.goalId) : undefined;
      return (
        <div className="p-3 app-control glass-inset space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-1.5 min-w-0">
              <AlertCircle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
              <span className="text-xs font-extrabold text-[var(--text-primary)] break-words">
                {entry.task.title}
              </span>
            </div>
            <span className="text-[10.5px] font-bold text-[var(--text-muted)] whitespace-nowrap shrink-0 tabular-nums">
              {formatShortPersianDate(entry.dateKey, num)}
            </span>
          </div>

          {(sk || gl) && (
            <div className="flex flex-wrap items-center gap-x-2.5 text-[10.5px] font-bold">
              {gl && <span style={{color: gl.color}}>هدف: {gl.title}</span>}
              {sk && <span style={{color: sk.color}}>مهارت: {sk.name}</span>}
            </div>
          )}

          <div className="text-[11px] font-semibold text-amber-600 dark:text-amber-300 leading-relaxed">
            دلایل: {entry.reasons.join(' · ')}
          </div>
        </div>
      );
    },
    [skillMap, goalMap, num]
  );

  return (
    <div className="space-y-4">
      {/* Filters Card */}
      <section data-tour={dataTour} className="app-card p-3.5 space-y-3">
        {/* Time Range Switcher */}
        <div className="grid grid-cols-3 gap-1 p-1 app-control glass-inset">
          {(
            [
              {id: 'week', label: 'هفته اخیر'},
              {id: 'month', label: 'ماه اخیر'},
              {id: 'all', label: 'کل زمان'},
            ] as Array<{id: TimeRangeFilter; label: string}>
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={`min-h-[36px] text-xs font-bold app-control cursor-pointer transition-all ${
                range === r.id ? 'btn-accent-grad' : 'text-[var(--text-muted)]'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        {/* Category Breakdown Filter */}
        <div className="space-y-2">
          <div className="text-[11px] font-bold text-[var(--text-secondary)]">
            فیلتر و تفکیک بر اساس نوع کار
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                {id: 'all', label: 'همه کارها'},
                {id: 'priority', label: 'اولویت'},
                ...(skills.length > 0 ? [{id: 'skill' as const, label: 'مهارت'}] : []),
                ...(goals.length > 0 ? [{id: 'goal' as const, label: 'هدف'}] : []),
              ] as Array<{id: CategoryFilterKind; label: string}>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setCatKind(opt.id);
                  if (opt.id === 'skill' && !selectedSkillId && skills[0]) {
                    setSelectedSkillId(skills[0].id);
                  }
                  if (opt.id === 'goal' && !selectedGoalId && goals[0]) {
                    setSelectedGoalId(goals[0].id);
                  }
                }}
                className={`min-h-[34px] px-3 app-control text-xs font-bold cursor-pointer ${
                  catKind === opt.id
                    ? 'btn-accent-grad'
                    : 'glass-inset text-[var(--text-secondary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {catKind === 'priority' && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {(['urgent_important', 'important', 'urgent', 'normal'] as TaskPriority[]).map(
                (pk) => {
                  const meta = PRIORITY_META[pk];
                  const active = selectedPriority === pk;
                  return (
                    <button
                      key={pk}
                      type="button"
                      onClick={() => setSelectedPriority(pk)}
                      className="min-h-[32px] px-2.5 app-control text-[11px] font-bold border cursor-pointer"
                      style={{
                        backgroundColor: active ? meta.bg : 'transparent',
                        borderColor: active ? meta.color : 'var(--border-subtle)',
                        color: active ? meta.color : 'var(--text-secondary)',
                      }}
                    >
                      {meta.label}
                    </button>
                  );
                }
              )}
            </div>
          )}

          {catKind === 'skill' && skills.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {skills.map((sk) => (
                <button
                  key={sk.id}
                  type="button"
                  onClick={() => setSelectedSkillId(sk.id)}
                  className="min-h-[32px] px-2.5 app-control text-[11px] font-bold border cursor-pointer"
                  style={{
                    backgroundColor: selectedSkillId === sk.id ? `${sk.color}22` : 'transparent',
                    borderColor: selectedSkillId === sk.id ? sk.color : 'var(--border-subtle)',
                    color: selectedSkillId === sk.id ? sk.color : 'var(--text-secondary)',
                  }}
                >
                  {sk.name}
                </button>
              ))}
            </div>
          )}

          {catKind === 'goal' && goals.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {goals.map((gl) => (
                <button
                  key={gl.id}
                  type="button"
                  onClick={() => setSelectedGoalId(gl.id)}
                  className="min-h-[32px] px-2.5 app-control text-[11px] font-bold border inline-flex items-center gap-1 cursor-pointer"
                  style={{
                    backgroundColor: selectedGoalId === gl.id ? `${gl.color}22` : 'transparent',
                    borderColor: selectedGoalId === gl.id ? gl.color : 'var(--border-subtle)',
                    color: selectedGoalId === gl.id ? gl.color : 'var(--text-secondary)',
                  }}
                >
                  <Target className="h-3 w-3" />
                  <span>{gl.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <div data-tour="obstacles-analysis-body" className="space-y-4">
      {rankedReasons.length === 0 ? (
        <div className="app-card p-8 text-center space-y-3">
          <BarChart3 className="mx-auto h-9 w-9 text-[var(--accent)]" />
          <h3 className="text-base font-extrabold text-[var(--text-primary)]">
            هنوز داده‌ای برای آسیب‌شناسی ثبت نشده
          </h3>
          <p className="text-xs text-[var(--text-muted)] max-w-xs mx-auto leading-relaxed">
            در پایان روز و داخل کارت «جمع‌بندی شبانه»، دلیل انجام نشدن کارهای تیک‌نخورده را مشخص کن تا نمودار موانع و تحلیل هوشمند اینجا ساخته شود.
          </p>
        </div>
      ) : (
        <>
          {/* Smart Offline Insight Card */}
          {smartInsight && (
            <section className="app-card p-4 space-y-2.5 border border-[var(--accent)]/40">
              <div className="flex items-center gap-2 text-xs font-black text-[var(--accent)]">
                <Lightbulb className="h-4 w-4 shrink-0" />
                <span>تحلیل و پیشنهاد هوشمند آفلاین</span>
              </div>
              <p className="text-sm font-extrabold text-[var(--text-primary)] leading-relaxed">
                {smartInsight.headline}
              </p>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {smartInsight.advice}
              </p>
            </section>
          )}

          {/* Ranked Obstacles Bar Chart */}
          <section className="app-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black text-[var(--text-primary)]">
                رتبه‌بندی پرتکرارترین موانع
              </h3>
              <span className="text-xs font-bold text-[var(--text-muted)] tabular-nums">
                {formatDigits(`${allMissedCount} کار بررسی‌شده`, num)}
              </span>
            </div>

            <div className="space-y-3">
              {rankedReasons.map((item, idx) => (
                <div key={item.reason} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[var(--text-primary)] truncate">
                      {formatDigits(`${idx + 1}. `, num)}
                      {item.reason}
                    </span>
                    <span className="font-extrabold text-[var(--accent)] tabular-nums whitespace-nowrap shrink-0">
                      {formatDigits(`${item.count} بار (${item.percent}٪)`, num)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(4, item.percent)}%`,
                        background: idx === 0 ? 'var(--accent-grad)' : 'var(--accent-secondary)',
                        opacity: Math.max(0.45, 1 - idx * 0.1),
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Searchable Missed Tasks Archive */}
          <section className="app-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black text-[var(--text-primary)]">
                آرشیو کارهای انجام‌نشده و دلایل
              </h3>
              <span className="text-xs font-bold text-[var(--text-muted)] tabular-nums">
                {formatDigits(`${searchedEntries.length} مورد`, num)}
              </span>
            </div>

            <div className="relative">
              <Search className="h-4 w-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجو در عنوان کار، دلیل، هدف یا تاریخ..."
                className="w-full min-h-[42px] pr-9 pl-9 app-control glass-inset text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute left-1.5 top-1/2 -translate-y-1/2 h-8 w-8 flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <VirtualWindowList
              items={searchedEntries}
              itemKey={entryKey}
              renderItem={renderMissedEntry}
              estimateSize={92}
              gap={8}
              virtualizeThreshold={12}
            />
          </section>
        </>
      )}
      </div>
    </div>
  );
});

ObstaclesAnalysisView.displayName = 'ObstaclesAnalysisView';
