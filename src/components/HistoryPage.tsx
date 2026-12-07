import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Calendar, Plus, Search, X} from 'lucide-react';
import {
  AppSettings,
  ChelleItem,
  DayRecord,
  GoalItem,
  InstantHabit,
  MOOD_OPTIONS,
  NightReflection,
  RoutineItem,
  VoiceNoteAttachment,
  getReflectionVoiceNotes,
} from '../types';
import {
  formatDigits,
  formatFullPersianDate,
  formatShortPersianDate,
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
import {runHistoryIndexWorker, type HistoryIndexResult} from '../lib/analyticsWorker';
import {computeHistoryIndexSync} from '../workers/analytics.worker';
import {
  HistoryDayCard,
  HistoryDetailSheet,
  HistorySearchMatchInfo,
} from './HistoryDayCard';
import {VirtualWindowList} from './VirtualList';

interface HistoryPageProps {
  days: Record<string, DayRecord>;
  routines: RoutineItem[];
  chelles?: ChelleItem[];
  goals: GoalItem[];
  habits?: InstantHabit[];
  settings: AppSettings;
  todayKey?: string;
  onSettlePendingDay?: (dateKey: string) => void;
  onSaveHistoryReflection?: (dateKey: string, reflection: NightReflection) => void;
  onUpdateHistoryVoiceNotes?: (dateKey: string, voiceNotes: VoiceNoteAttachment[]) => void;
  embedded?: boolean;
  onStartPlanning?: () => void;
}

export const HistoryPage: React.FC<HistoryPageProps> = React.memo(
  ({
    days,
    routines,
    chelles = [],
    goals,
    habits = [],
    settings,
    todayKey,
    onSettlePendingDay,
    onSaveHistoryReflection,
    onUpdateHistoryVoiceNotes,
    embedded = false,
    onStartPlanning,
  }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
    const num = settings.numeralSystem;

    const [indexResult, setIndexResult] = useState<HistoryIndexResult>(() =>
      computeHistoryIndexSync({
        days,
        routines,
        chelles,
        goals,
        habits,
        includeRoutinesInProgress: settings.includeRoutinesInProgress,
        searchQuery: '',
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
      void runHistoryIndexWorker({
        days,
        routines,
        chelles,
        goals,
        habits,
        includeRoutinesInProgress: settings.includeRoutinesInProgress,
        searchQuery,
      }).then((res) => {
        if (!cancelled && reqIdRef.current === myId) {
          setIndexResult(res);
        }
      });
      return () => {
        cancelled = true;
      };
    }, [
      days,
      routines,
      chelles,
      goals,
      habits,
      settings.includeRoutinesInProgress,
      searchQuery,
    ]);

    const progressByDateKey = useMemo(
      () => new Map<string, DayProgress>(indexResult.progressEntries),
      [indexResult.progressEntries]
    );
    const scoreByDateKey = useMemo(
      () => new Map<string, DailyScoreBreakdown>(indexResult.scoreEntries),
      [indexResult.scoreEntries]
    );
    const matchInfoByDateKey = useMemo(
      () => new Map<string, HistorySearchMatchInfo>(indexResult.matchInfoEntries),
      [indexResult.matchInfoEntries]
    );

    const filteredDays = useMemo(() => {
      const list: DayRecord[] = [];
      for (const dk of indexResult.filteredDateKeys) {
        const rec = days[dk];
        if (rec) list.push(rec);
      }
      return list;
    }, [indexResult.filteredDateKeys, days]);

    const overviewStats = indexResult.overviewStats;
    const archivableCount = indexResult.archivableDateKeys.length;

    const handleSelectDate = useCallback((dateKey: string) => {
      setSelectedDateKey(dateKey);
    }, []);

    const handleCloseSheet = useCallback(() => {
      setSelectedDateKey(null);
    }, []);

    const getDayKey = useCallback((rec: DayRecord) => rec.dateKey, []);

    const renderDayCard = useCallback(
      (rec: DayRecord, idx: number) => {
        const progress =
          progressByDateKey.get(rec.dateKey) ?? {
            completed: 0,
            completedWeight: 0,
            total: 0,
            percent: 0,
          };
        const scoreBreakdown = scoreByDateKey.get(rec.dateKey);
        const matchInfo = matchInfoByDateKey.get(rec.dateKey);
        return (
          <HistoryDayCard
            record={rec}
            progress={progress}
            scoreBreakdown={scoreBreakdown}
            isSelected={selectedDateKey === rec.dateKey}
            gamificationEnabled={settings.gamificationEnabled}
            num={num}
            eagerRender={idx < 10 || indexResult.filteredDateKeys.length > 10}
            searchQuery={searchQuery}
            matchInfo={matchInfo}
            onSelect={handleSelectDate}
          />
        );
      },
      [
        progressByDateKey,
        scoreByDateKey,
        matchInfoByDateKey,
        selectedDateKey,
        settings.gamificationEnabled,
        num,
        searchQuery,
        handleSelectDate,
      ]
    );

    const selectedRecord = selectedDateKey ? days[selectedDateKey] : undefined;

    return (
      <div className={`space-y-4 ${embedded ? '' : 'pb-28'}`}>
        {/* Graphic Glass Overview Stats Strip */}
        <section data-tour="history-archive-section" className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
          <div className="app-card p-3.5 sm:p-4 text-center space-y-1">
            <div className="text-xl sm:text-2xl font-black tabular-nums text-[var(--accent)]">
              {formatDigits(overviewStats.daysCount, num)}
            </div>
            <div className="text-[11px] sm:text-xs font-semibold text-[var(--text-muted)]">
              روز ثبت‌شده
            </div>
          </div>
          <div className="app-card p-3.5 sm:p-4 text-center space-y-1">
            <div className="text-xl sm:text-2xl font-black tabular-nums text-[var(--text-primary)]">
              {formatDigits(`${overviewStats.avgPercent}٪`, num)}
            </div>
            <div className="text-[11px] sm:text-xs font-semibold text-[var(--text-muted)]">
              میانگین پیشرفت
            </div>
          </div>
          <div className="app-card p-3.5 sm:p-4 text-center space-y-1">
            <div className="text-xl sm:text-2xl font-black tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatDigits(overviewStats.totalDone, num)}
            </div>
            <div className="text-[11px] sm:text-xs font-semibold text-[var(--text-muted)]">
              کار تکمیل‌شده
            </div>
          </div>
        </section>

        {/* Full-Content Search Bar */}
        <section data-tour="history-search-bar" className="app-card p-3.5 sm:p-4">
          <div className="relative">
            <Search className="h-4 w-4 text-[var(--text-muted)] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو در همه محتویات روز (کارها، روتین‌ها، گزارش شبانه، عادت‌ها، تاریخ...)"
              className="w-full min-h-[44px] pr-10 pl-9 app-control glass-inset text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="پاک کردن جستجو"
                className="absolute left-1.5 top-1/2 -translate-y-1/2 min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </section>

        {/* Virtualized Single-Column Mobile List */}
        <div data-tour="history-days-list" className="space-y-2.5">
          {filteredDays.length === 0 ? (
            <div className="app-card p-8 text-center space-y-3">
              <Calendar className="mx-auto h-9 w-9 text-[var(--accent)]" />
              <h2 className="text-base font-extrabold text-[var(--text-primary)]">
                {archivableCount === 0
                  ? 'هنوز روزی در تاریخچه ثبت نشده'
                  : 'موردی با این جستجو پیدا نشد'}
              </h2>
              <p className="text-xs text-[var(--text-muted)] max-w-xs mx-auto leading-relaxed">
                {archivableCount === 0
                  ? 'به محض اینکه برای روزت برنامه‌ریزی کنی یا گزارش شبانه بنویسی، آرشیو روزها اینجا شکل می‌گیرد.'
                  : 'عبارت جستجو را تغییر بده یا پاک کن تا همه روزها دوباره نمایش داده شوند.'}
              </p>
              {archivableCount === 0 && onStartPlanning && (
                <button
                  type="button"
                  onClick={onStartPlanning}
                  className="min-h-[42px] px-5 app-control btn-accent-grad font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>افزودن اولین کار</span>
                </button>
              )}
            </div>
          ) : (
            <VirtualWindowList
              items={filteredDays}
              itemKey={getDayKey}
              renderItem={renderDayCard}
              estimateSize={126}
              gap={10}
              virtualizeThreshold={10}
            />
          )}
        </div>

        {/* Modular Frosted Glass Bottom Sheet Detail View */}
        <HistoryDetailSheet
          selectedRecord={selectedRecord}
          routines={routines}
          chelles={chelles}
          goals={goals}
          habits={habits}
          settings={settings}
          todayKey={todayKey}
          onSettlePendingDay={onSettlePendingDay}
          onSaveHistoryReflection={onSaveHistoryReflection}
          onUpdateHistoryVoiceNotes={onUpdateHistoryVoiceNotes}
          highlightQuery={searchQuery}
          onClose={handleCloseSheet}
        />
      </div>
    );
  }
);

HistoryPage.displayName = 'HistoryPage';
