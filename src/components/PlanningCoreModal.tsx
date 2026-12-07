import React, {useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  BookmarkPlus,
  CalendarClock,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  Film,
  Flame,
  GraduationCap,
  Headphones,
  NotebookPen,
  Pencil,
  Plus,
  Repeat,
  Sparkles,
  Target,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  AppSettings,
  ChelleItem,
  DIFFICULTY_META,
  DayRecord,
  FocusSession,
  GamificationState,
  GoalItem,
  GoalStatus,
  InstantHabit,
  MentalResistance,
  PRIORITY_META,
  RESISTANCE_META,
  RoutineFrequency,
  RoutineItem,
  TaskDifficulty,
  TaskPriority,
  TaskSchedule,
  WheelLifeDimension,
  createDefaultSchedule,
} from '../types';
import {
  PERSIAN_WEEKDAYS,
  PERSIAN_WEEKDAYS_SHORT,
  formatDigits,
  formatScheduleLabel,
} from '../lib/jalali';
import {AppIcon} from '../lib/icons';
import {registerBackHandler} from '../lib/native';
import {GoalsSection} from './GoalsSection';
import {DimensionReassignment} from './LifeDimensionsManagerModal';
import {SettingsGamificationSection} from './SettingsGamificationSection';
import {InstantHabitsManager} from './InstantHabitsCard';
import {CountdownsManager} from './CountdownsManager';
import {ScheduleEditor} from './ScheduleEditor';
import {ChelleSection} from './ChelleSection';
import {MediaListsSection} from './MediaListsSection';
import {FreeNotesSection} from './FreeNotesSection';
import {WorkoutPlannerSection} from './WorkoutPlannerSection';
import {MonthlyPlanSection} from './MonthlyPlanSection';

export type PlanningCoreSubTab =
  | 'goals'
  | 'skills'
  | 'routines'
  | 'chelle'
  | 'habits'
  | 'presets'
  | 'events'
  | 'workouts'
  | 'monthly_plan'
  | 'watchlist'
  | 'listenlist'
  | 'readlist'
  | 'courses'
  | 'freenotes';

export interface PlanningCorePageProps {
  isActive?: boolean;
  initialSubTab?: PlanningCoreSubTab;
  forcedSubTab?: {subTab: PlanningCoreSubTab; token: number};
  todayKey: string;
  days: Record<string, DayRecord>;
  focusSessions: FocusSession[];
  settings: AppSettings;
  routines: RoutineItem[];
  gamification: GamificationState;
  onUpdateSettings: (next: AppSettings) => void;
  onUpdateRoutines: (next: RoutineItem[]) => void;
  onUpdateGamification: (next: GamificationState) => void;
  onSaveHabit: (habit: InstantHabit) => void;
  onDeleteHabit: (habitId: string) => void;
  onSaveChelle: (chelle: ChelleItem) => void;
  onDeleteChelle: (chelleId: string) => void;
  onToggleChelleToday: (chelleId: string) => void;
  onToggleChelleActive: (chelleId: string) => void;
  onRestartChelle: (chelleId: string) => void;
  onSaveGoal: (goal: GoalItem) => void;
  onDeleteGoal: (goalId: string) => void;
  onCompleteGoal: (goalId: string) => void;
  onUpdateGoalStatus: (goalId: string, status: GoalStatus) => void;
  onToggleGoalMilestone: (goalId: string, milestoneId: string) => void;
  onOpenDimensionsAnalytics?: () => void;
  onNotifyToast: (
    title: string,
    message?: string,
    type?: 'success' | 'info' | 'warning' | 'error'
  ) => void;
}

export const PlanningCorePage: React.FC<PlanningCorePageProps> = React.memo(({
  isActive = true,
  initialSubTab = 'goals',
  forcedSubTab,
  todayKey,
  days,
  focusSessions,
  settings,
  routines,
  gamification,
  onUpdateSettings,
  onUpdateRoutines,
  onUpdateGamification,
  onSaveHabit,
  onDeleteHabit,
  onSaveChelle,
  onDeleteChelle,
  onToggleChelleToday,
  onToggleChelleActive,
  onRestartChelle,
  onSaveGoal,
  onDeleteGoal,
  onCompleteGoal,
  onUpdateGoalStatus,
  onToggleGoalMilestone,
  onOpenDimensionsAnalytics,
  onNotifyToast,
}) => {
  const num = settings.numeralSystem;

  const handleUpdateLifeDimensions = useCallback(
    (nextDimensions: WheelLifeDimension[], reassignment?: DimensionReassignment) => {
      const nextGoals = reassignment
        ? gamification.goals.map((g) =>
            g.dimensionId === reassignment.fromId
              ? {...g, dimensionId: reassignment.toId}
              : g
          )
        : gamification.goals;
      onUpdateGamification({
        ...gamification,
        wheelDimensions: nextDimensions,
        goals: nextGoals,
      });
    },
    [gamification, onUpdateGamification]
  );
  const [coreSubTab, setCoreSubTab] = useState<PlanningCoreSubTab>(initialSubTab);
  const tabsScrollRef = useRef<HTMLDivElement | null>(null);
  const tabBtnRefs = useRef<Partial<Record<PlanningCoreSubTab, HTMLButtonElement | null>>>({});
  const [scrollCues, setScrollCues] = useState<{
    left: boolean;
    right: boolean;
  }>({left: false, right: false});

  const updateScrollCues = useCallback(() => {
    const container = tabsScrollRef.current;
    if (!container) return;
    const cRect = container.getBoundingClientRect();
    const firstEl = tabBtnRefs.current.goals;
    const lastEl = tabBtnRefs.current.freenotes;
    const firstRect = firstEl?.getBoundingClientRect();
    const lastRect = lastEl?.getBoundingClientRect();
    const hasRight = firstRect ? firstRect.right > cRect.right + 4 : false;
    const hasLeft = lastRect ? lastRect.left < cRect.left - 4 : false;
    setScrollCues({left: hasLeft, right: hasRight});
  }, []);

  useEffect(() => {
    if (!isActive) return;
    const frame = window.requestAnimationFrame(updateScrollCues);
    window.addEventListener('resize', updateScrollCues);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', updateScrollCues);
    };
  }, [isActive, updateScrollCues]);

  useEffect(() => {
    if (!isActive) return;
    const activeBtn = tabBtnRefs.current[coreSubTab];
    if (activeBtn) {
      activeBtn.scrollIntoView({
        behavior: settings.performanceMode ? 'auto' : 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
    const t = window.setTimeout(updateScrollCues, settings.performanceMode ? 0 : 220);
    return () => window.clearTimeout(t);
  }, [isActive, coreSubTab, settings.performanceMode, updateScrollCues]);

  const scrollTabsBy = (deltaX: number) => {
    const container = tabsScrollRef.current;
    if (!container) return;
    container.scrollBy({
      left: deltaX,
      behavior: settings.performanceMode ? 'auto' : 'smooth',
    });
  };

  // Routine Create / Edit Modal state
  const [editingRoutineId, setEditingRoutineId] = useState<string | null>(null);
  const [routineFormOpen, setRoutineFormOpen] = useState(false);
  const [rTitle, setRTitle] = useState('');
  const [rFreq, setRFreq] = useState<RoutineFrequency>('daily');
  const [rDays, setRDays] = useState<number[]>([0, 1, 2, 3, 4]);
  const [rSchedule, setRSchedule] = useState<TaskSchedule>(() =>
    createDefaultSchedule(settings.defaultNotifyMinutes)
  );
  const [rPriority, setRPriority] = useState<TaskPriority>('normal');
  const [rSkillId, setRSkillId] = useState<string | undefined>(undefined);
  const [rGoalId, setRGoalId] = useState<string | undefined>(undefined);
  const [rDifficulty, setRDifficulty] = useState<TaskDifficulty>('medium');
  const [rResistance, setRResistance] = useState<MentalResistance>('none');

  useEffect(() => {
    if (forcedSubTab) {
      setCoreSubTab(forcedSubTab.subTab);
    }
  }, [forcedSubTab?.token, forcedSubTab?.subTab]);

  useEffect(() => {
    if (!isActive || !routineFormOpen) return;
    return registerBackHandler(() => {
      setRoutineFormOpen(false);
      return true;
    });
  }, [isActive, routineFormOpen]);

  const sortedRoutines = [...routines].sort((a, b) => a.order - b.order);

  const openNewRoutine = () => {
    setEditingRoutineId(null);
    setRTitle('');
    setRFreq('daily');
    setRDays([0, 1, 2, 3, 4]);
    setRSchedule(createDefaultSchedule(settings.defaultNotifyMinutes));
    setRPriority('normal');
    setRSkillId(undefined);
    setRGoalId(undefined);
    setRDifficulty('medium');
    setRResistance('none');
    setRoutineFormOpen(true);
  };

  const openEditRoutine = (r: RoutineItem) => {
    setEditingRoutineId(r.id);
    setRTitle(r.title);
    setRFreq(r.frequency);
    setRDays(r.daysOfWeek.length > 0 ? r.daysOfWeek : [0, 1, 2, 3, 4]);
    setRSchedule({...r.schedule});
    setRPriority(r.priority ?? 'normal');
    setRSkillId(r.skillId);
    setRGoalId(r.goalId);
    setRDifficulty(r.difficulty ?? 'medium');
    setRResistance(r.resistance ?? 'none');
    setRoutineFormOpen(true);
  };

  const saveRoutine = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = rTitle.trim();
    if (!trimmed) return;
    if (rFreq === 'weekdays' && rDays.length === 0) {
      onNotifyToast('حداقل یک روز هفته را انتخاب کنید.', undefined, 'warning');
      return;
    }

    if (editingRoutineId) {
      onUpdateRoutines(
        routines.map((r) =>
          r.id === editingRoutineId
            ? {
                ...r,
                title: trimmed,
                frequency: rFreq,
                daysOfWeek: rFreq === 'daily' ? [0, 1, 2, 3, 4, 5, 6] : [...rDays].sort(),
                schedule: {...rSchedule},
                priority: rPriority,
                skillId: rSkillId,
                goalId: rGoalId,
                difficulty: rDifficulty,
                resistance: rResistance,
              }
            : r
        )
      );
      onNotifyToast('روتین با موفقیت ویرایش شد.', undefined, 'success');
    } else {
      const next: RoutineItem = {
        id: `routine_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: trimmed,
        frequency: rFreq,
        daysOfWeek: rFreq === 'daily' ? [0, 1, 2, 3, 4, 5, 6] : [...rDays].sort(),
        schedule: {...rSchedule},
        active: true,
        order: routines.length,
        priority: rPriority,
        skillId: rSkillId,
        goalId: rGoalId,
        difficulty: rDifficulty,
        resistance: rResistance,
      };
      onUpdateRoutines([...routines, next]);
      onNotifyToast('روتین جدید اضافه شد.', undefined, 'success');
    }
    setRoutineFormOpen(false);
  };

  const moveRoutine = (index: number, dir: -1 | 1) => {
    const sorted = [...routines].sort((a, b) => a.order - b.order);
    const target = index + dir;
    if (target < 0 || target >= sorted.length) return;
    const [moved] = sorted.splice(index, 1);
    sorted.splice(target, 0, moved);
    onUpdateRoutines(sorted.map((r, i) => ({...r, order: i})));
  };

  const deleteRoutine = (id: string) => {
    onUpdateRoutines(routines.filter((r) => r.id !== id).map((r, i) => ({...r, order: i})));
    onNotifyToast('روتین حذف شد.', undefined, 'info');
  };

  const CORE_TABS: Array<{
    id: PlanningCoreSubTab;
    label: string;
    icon: React.FC<{className?: string}>;
  }> = [
    {id: 'goals', label: 'اهداف', icon: Target},
    {id: 'skills', label: 'مهارت‌ها', icon: Sparkles},
    {id: 'routines', label: 'روتین‌ها', icon: Repeat},
    {id: 'chelle', label: 'چله', icon: Flame},
    {id: 'habits', label: 'عادت‌ها', icon: Zap},
    {id: 'presets', label: 'قالب‌ها', icon: BookmarkPlus},
    {id: 'events', label: 'رویدادها', icon: CalendarClock},
    {id: 'workouts', label: 'برنامه ورزشی', icon: Dumbbell},
    {id: 'monthly_plan', label: 'برنامه ماهانه', icon: CalendarRange},
    {id: 'watchlist', label: 'دیدنی‌ها', icon: Film},
    {id: 'listenlist', label: 'شنیدنی‌ها', icon: Headphones},
    {id: 'readlist', label: 'خواندنی‌ها', icon: BookOpen},
    {id: 'courses', label: 'دوره‌ها', icon: GraduationCap},
    {id: 'freenotes', label: 'یادداشت آزاد', icon: NotebookPen},
  ];

  return (
    <div data-tour="settings-goals" className="space-y-3 pb-28">
      {/* Single-Row Horizontally Scrollable Management Tabs Strip with Creative Edge Scroll Cues */}
      <div data-tour="hub-tabs-strip" className="relative app-card p-1 overflow-hidden">
        <div
          ref={tabsScrollRef}
          onScroll={updateScrollCues}
          className="flex items-center gap-1 overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden px-0.5"
        >
          {CORE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = coreSubTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabBtnRefs.current[tab.id] = el;
                }}
                type="button"
                onClick={() => setCoreSubTab(tab.id)}
                className={`min-h-[38px] px-3 app-control text-[11.5px] font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  active
                    ? 'btn-accent-grad'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right Edge Scroll Cue (in RTL: scrolled past first tabs) */}
        {scrollCues.right && (
          <button
            type="button"
            onClick={() => scrollTabsBy(150)}
            aria-label="اسکرول به راست برای تب‌های قبلی"
            className="absolute inset-y-0 right-0 z-10 w-11 flex items-center justify-start pr-1.5 cursor-pointer"
            style={{
              background:
                'linear-gradient(270deg, var(--bg-surface) 42%, transparent 100%)',
            }}
          >
            <motion.span
              animate={{x: [0, 3, 0]}}
              transition={{repeat: Infinity, duration: 1.8, ease: 'easeInOut'}}
              className="inline-flex items-center text-[var(--accent)]"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={2.6} />
            </motion.span>
          </button>
        )}

        {/* Left Edge Scroll Cue (in RTL: more tabs available to the left) */}
        {scrollCues.left && (
          <button
            type="button"
            onClick={() => scrollTabsBy(-150)}
            aria-label="اسکرول به چپ برای تب‌های بیشتر"
            className="absolute inset-y-0 left-0 z-10 w-12 flex items-center justify-end pl-1.5 cursor-pointer"
            style={{
              background:
                'linear-gradient(90deg, var(--bg-surface) 45%, transparent 100%)',
            }}
          >
            <motion.span
              animate={{x: [0, -3, 0]}}
              transition={{repeat: Infinity, duration: 1.8, ease: 'easeInOut'}}
              className="inline-flex items-center text-[var(--accent)]"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={2.6} />
            </motion.span>
          </button>
        )}
      </div>

      {/* Active Sub-Tab Body */}
      <div className="app-card p-4 space-y-4">
                {coreSubTab === 'goals' && (
                  <GoalsSection
                    todayKey={todayKey}
                    goals={gamification.goals}
                    lifeDimensions={gamification.wheelDimensions}
                    days={days}
                    routines={routines}
                    chelles={gamification.chelles ?? []}
                    workouts={gamification.workouts ?? []}
                    focusSessions={focusSessions}
                    settings={settings}
                    onSaveGoal={onSaveGoal}
                    onDeleteGoal={onDeleteGoal}
                    onCompleteGoal={onCompleteGoal}
                    onUpdateGoalStatus={onUpdateGoalStatus}
                    onToggleGoalMilestone={onToggleGoalMilestone}
                    onUpdateLifeDimensions={handleUpdateLifeDimensions}
                    onOpenDimensionsAnalytics={onOpenDimensionsAnalytics}
                    onNotifyToast={onNotifyToast}
                  />
                )}

                {coreSubTab === 'skills' && (
                  <div data-tour="hub-skills-body">
                    <SettingsGamificationSection
                      sectionMode="skills"
                      settings={settings}
                      gamification={gamification}
                      onUpdateSettings={onUpdateSettings}
                      onUpdateGamification={onUpdateGamification}
                      onNotifyToast={onNotifyToast}
                    />
                  </div>
                )}

                {coreSubTab === 'routines' && (
                  <div data-tour="hub-routines-body" className="space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-extrabold text-[var(--text-primary)]">
                        مدیریت کارهای روتین ({formatDigits(sortedRoutines.length, num)})
                      </div>
                      <button
                        type="button"
                        data-tour="hub-routines-add-btn"
                        onClick={openNewRoutine}
                        className="min-h-[36px] px-3 app-control btn-accent-grad text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>روتین جدید</span>
                      </button>
                    </div>

                    <div
                      data-tour="hub-routines-include-toggle"
                      className="flex items-center justify-between gap-3 p-3 app-control glass-inset"
                    >
                      <div>
                        <div className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                          محاسبه روتین‌ها در درصد پیشرفت روزانه
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          در صورت فعال بودن، روتین‌های امروز در حلقه پیشرفت لحاظ می‌شوند.
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={settings.includeRoutinesInProgress}
                        aria-label="محاسبه روتین‌ها در پیشرفت"
                        onClick={() =>
                          onUpdateSettings({
                            ...settings,
                            includeRoutinesInProgress: !settings.includeRoutinesInProgress,
                          })
                        }
                        className="relative inline-flex h-7 w-12 items-center rounded-full transition-all shrink-0 cursor-pointer"
                        style={{
                          background: settings.includeRoutinesInProgress
                            ? 'var(--accent-grad)'
                            : 'var(--border-strong)',
                          boxShadow: settings.includeRoutinesInProgress
                            ? '0 6px 14px -4px var(--accent-glow)'
                            : 'none',
                        }}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200 ${
                            settings.includeRoutinesInProgress ? '-translate-x-1' : '-translate-x-6'
                          }`}
                        />
                      </button>
                    </div>

                    {sortedRoutines.length === 0 ? (
                      <div className="py-5 text-center space-y-2.5 app-control glass-inset px-3">
                        <div className="space-y-1">
                          <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                            هنوز روتینی تعریف نکرده‌اید
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                            کارهای همیشگی مثل ورزش، مطالعه یا نوشیدن آب را اینجا اضافه کنید تا خودکار در صفحه امروز بیایند.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={openNewRoutine}
                          className="min-h-[38px] px-4 app-control btn-accent-grad text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="h-4 w-4" />
                          <span>تعریف اولین روتین</span>
                        </button>
                      </div>
                    ) : (
                      <ul className="space-y-2">
                        {sortedRoutines.map((routine, idx) => {
                          const sched = formatScheduleLabel(routine.schedule, num);
                          const freqText =
                            routine.frequency === 'daily'
                              ? 'هر روز'
                              : routine.daysOfWeek.map((d) => PERSIAN_WEEKDAYS[d]).join('، ');
                          return (
                            <li
                              key={routine.id}
                              className="p-3 app-control glass-inset flex items-start justify-between gap-2.5"
                            >
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="text-sm font-bold text-[var(--text-primary)] break-words">
                                  {routine.title}
                                </div>
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                                  <span>{freqText}</span>
                                  {routine.goalId && (() => {
                                    const gl = (gamification.goals ?? []).find(
                                      (g) => g.id === routine.goalId
                                    );
                                    if (!gl) return null;
                                    return (
                                      <span
                                        className="inline-flex items-center gap-1 font-bold"
                                        style={{color: gl.color}}
                                      >
                                        <AppIcon name={gl.icon} className="h-3 w-3" />
                                        {gl.title}
                                      </span>
                                    );
                                  })()}
                                  {sched && (
                                    <span className="inline-flex items-center gap-1 tabular-nums">
                                      <Clock className="h-3 w-3 text-[var(--accent)]" />
                                      {sched}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => moveRoutine(idx, -1)}
                                  disabled={idx === 0}
                                  aria-label="بالا بردن روتین"
                                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveRoutine(idx, 1)}
                                  disabled={idx === sortedRoutines.length - 1}
                                  aria-label="پایین بردن روتین"
                                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditRoutine(routine)}
                                  aria-label="ویرایش روتین"
                                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteRoutine(routine.id)}
                                  aria-label="حذف روتین"
                                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}

                {coreSubTab === 'habits' && (
                  <div data-tour="hub-habits-body">
                    <InstantHabitsManager
                      habits={gamification.habits ?? []}
                      skills={gamification.skills}
                      goals={gamification.goals}
                      gamificationEnabled={settings.gamificationEnabled}
                      num={num}
                      onSaveHabit={onSaveHabit}
                      onDeleteHabit={onDeleteHabit}
                    />
                  </div>
                )}

                {coreSubTab === 'chelle' && (
                  <div data-tour="hub-chelle-body">
                    <ChelleSection
                      todayKey={todayKey}
                      todayRecord={days[todayKey]}
                      chelles={gamification.chelles ?? []}
                      skills={gamification.skills}
                      goals={gamification.goals}
                      settings={settings}
                      onSaveChelle={onSaveChelle}
                      onDeleteChelle={onDeleteChelle}
                      onToggleChelleToday={onToggleChelleToday}
                      onToggleChelleActive={onToggleChelleActive}
                      onRestartChelle={onRestartChelle}
                      onNotifyToast={onNotifyToast}
                    />
                  </div>
                )}

                {coreSubTab === 'presets' && (
                  <div data-tour="hub-presets-body">
                    <SettingsGamificationSection
                      sectionMode="presets"
                      settings={settings}
                      gamification={gamification}
                      onUpdateSettings={onUpdateSettings}
                      onUpdateGamification={onUpdateGamification}
                      onNotifyToast={onNotifyToast}
                    />
                  </div>
                )}

                {coreSubTab === 'events' && (
                  <div data-tour="hub-events-body">
                    <CountdownsManager
                      todayKey={todayKey}
                      days={days}
                      routines={routines}
                      settings={settings}
                      gamification={gamification}
                      onUpdateGamification={onUpdateGamification}
                      onNotifyToast={onNotifyToast}
                    />
                  </div>
                )}

                {coreSubTab === 'workouts' && (
                  <div data-tour="hub-workouts-body">
                    <WorkoutPlannerSection
                      todayKey={todayKey}
                      workouts={gamification.workouts ?? []}
                      skills={gamification.skills}
                      goals={gamification.goals}
                      settings={settings}
                      onUpdateWorkouts={(nextWorkouts) =>
                        onUpdateGamification({...gamification, workouts: nextWorkouts})
                      }
                      onNotifyToast={onNotifyToast}
                    />
                  </div>
                )}

                {coreSubTab === 'monthly_plan' && (
                  <div data-tour="hub-monthly-plan-body">
                    <MonthlyPlanSection
                      todayKey={todayKey}
                      futureDayPlans={gamification.futureDayPlans ?? {}}
                      settings={settings}
                      onUpdateFutureDayPlans={(nextPlans) =>
                        onUpdateGamification({...gamification, futureDayPlans: nextPlans})
                      }
                      onNotifyToast={onNotifyToast}
                    />
                  </div>
                )}

                {(coreSubTab === 'watchlist' ||
                  coreSubTab === 'listenlist' ||
                  coreSubTab === 'readlist' ||
                  coreSubTab === 'courses') && (
                  <div data-tour={`hub-media-${coreSubTab}`}>
                    <MediaListsSection
                      category={coreSubTab}
                      items={gamification.mediaLists ?? []}
                      settings={settings}
                      onSaveItems={(nextMedia) =>
                        onUpdateGamification({...gamification, mediaLists: nextMedia})
                      }
                      onNotifyToast={onNotifyToast}
                    />
                  </div>
                )}

                {coreSubTab === 'freenotes' && (
                  <div data-tour="hub-freenotes-body">
                    <FreeNotesSection
                      topics={gamification.freeNoteTopics ?? []}
                      settings={settings}
                      onSaveTopics={(nextTopics) =>
                        onUpdateGamification({...gamification, freeNoteTopics: nextTopics})
                      }
                      onNotifyToast={onNotifyToast}
                    />
                  </div>
                )}
      </div>

      {/* Routine Create / Edit Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {routineFormOpen && (
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            className="fixed keyboard-safe-overlay z-[82] bg-black/65 flex items-end sm:items-center justify-center p-3 sm:p-4"
            onClick={() => setRoutineFormOpen(false)}
          >
            <motion.form
              initial={{opacity: 0, y: 24, scale: 0.96}}
              animate={{opacity: 1, y: 0, scale: 1}}
              exit={{opacity: 0, y: 20, scale: 0.96}}
              transition={{type: 'spring', stiffness: 380, damping: 30}}
              onSubmit={saveRoutine}
              onClick={(e) => e.stopPropagation()}
              dir="rtl"
              className="w-full max-w-md keyboard-safe-sheet overflow-y-auto app-card-strong rounded-3xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                  {editingRoutineId ? 'ویرایش کار روتین' : 'افزودن کار روتین جدید'}
                </h3>
                <button
                  type="button"
                  onClick={() => setRoutineFormOpen(false)}
                  aria-label="بستن"
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center app-control text-[var(--text-muted)] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-[var(--text-secondary)]">عنوان روتین</span>
                <input
                  type="text"
                  value={rTitle}
                  onChange={(e) => setRTitle(e.target.value)}
                  placeholder="مثلاً: ۲۰ دقیقه پیاده‌روی، مطالعه زبان..."
                  className="w-full min-h-[44px] px-3.5 app-control glass-inset text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  required
                  autoFocus
                />
              </label>

              <div className="space-y-2">
                <span className="text-xs font-bold text-[var(--text-secondary)]">تکرار</span>
                <div className="grid grid-cols-2 gap-1.5 p-1 app-control glass-inset">
                  <button
                    type="button"
                    onClick={() => setRFreq('daily')}
                    className={`min-h-[38px] text-xs font-bold app-control cursor-pointer transition-all ${
                      rFreq === 'daily' ? 'btn-accent-grad' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    هر روز هفته
                  </button>
                  <button
                    type="button"
                    onClick={() => setRFreq('weekdays')}
                    className={`min-h-[38px] text-xs font-bold app-control cursor-pointer transition-all ${
                      rFreq === 'weekdays' ? 'btn-accent-grad' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    روزهای خاص هفته
                  </button>
                </div>

                {rFreq === 'weekdays' && (
                  <div className="grid grid-cols-7 gap-1 pt-1">
                    {PERSIAN_WEEKDAYS_SHORT.map((shortLabel, idx) => {
                      const selected = rDays.includes(idx);
                      return (
                        <button
                          key={idx}
                          type="button"
                          title={PERSIAN_WEEKDAYS[idx]}
                          onClick={() =>
                            setRDays((prev) =>
                              prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx]
                            )
                          }
                          className={`min-h-[42px] app-control text-xs font-bold cursor-pointer transition-all ${
                            selected ? 'btn-accent-grad' : 'glass-inset text-[var(--text-secondary)]'
                          }`}
                        >
                          {shortLabel}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-[var(--text-secondary)]">
                    اولویت (ماتریس آیزنهاور)
                  </span>
                  <div className="grid grid-cols-4 gap-1">
                    {(['urgent_important', 'urgent', 'important', 'normal'] as TaskPriority[]).map(
                      (pk) => {
                        const meta = PRIORITY_META[pk];
                        const active = rPriority === pk;
                        return (
                          <button
                            key={pk}
                            type="button"
                            onClick={() => setRPriority(pk)}
                            className="min-h-[34px] px-1 app-control text-[10.5px] font-bold border flex items-center justify-center gap-1 cursor-pointer"
                            style={{
                              backgroundColor: active ? meta.bg : 'transparent',
                              borderColor: active ? meta.color : 'var(--border-subtle)',
                              color: active ? meta.color : 'var(--text-secondary)',
                            }}
                          >
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{backgroundColor: meta.color}}
                            />
                            <span className="truncate">{meta.shortLabel}</span>
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                {settings.gamificationEnabled && (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold text-[var(--text-secondary)]">
                        سختی
                      </span>
                      <div className="grid grid-cols-3 gap-1">
                        {(['easy', 'medium', 'hard'] as TaskDifficulty[]).map((dk) => {
                          const active = rDifficulty === dk;
                          const color =
                            dk === 'easy' ? '#10b981' : dk === 'medium' ? '#eab308' : '#ef4444';
                          const bg =
                            dk === 'easy'
                              ? 'rgba(16, 185, 129, 0.16)'
                              : dk === 'medium'
                              ? 'rgba(234, 179, 8, 0.16)'
                              : 'rgba(239, 68, 68, 0.16)';
                          return (
                            <button
                              key={dk}
                              type="button"
                              onClick={() => setRDifficulty(dk)}
                              className="h-8 text-[11px] font-bold app-control border cursor-pointer transition-all"
                              style={{
                                backgroundColor: active ? bg : 'transparent',
                                borderColor: active ? color : 'var(--border-subtle)',
                                color: active ? color : 'var(--text-muted)',
                              }}
                            >
                              {DIFFICULTY_META[dk].shortLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold text-[var(--text-secondary)]">
                        مقاومت ذهنی
                      </span>
                      <div className="grid grid-cols-3 gap-1">
                        {(['none', 'medium', 'high'] as MentalResistance[]).map((rk) => {
                          const active = rResistance === rk;
                          const color =
                            rk === 'none' ? '#10b981' : rk === 'medium' ? '#eab308' : '#ef4444';
                          const bg =
                            rk === 'none'
                              ? 'rgba(16, 185, 129, 0.16)'
                              : rk === 'medium'
                              ? 'rgba(234, 179, 8, 0.16)'
                              : 'rgba(239, 68, 68, 0.16)';
                          return (
                            <button
                              key={rk}
                              type="button"
                              onClick={() => setRResistance(rk)}
                              className="h-8 text-[11px] font-bold app-control border cursor-pointer transition-all"
                              style={{
                                backgroundColor: active ? bg : 'transparent',
                                borderColor: active ? color : 'var(--border-subtle)',
                                color: active ? color : 'var(--text-muted)',
                              }}
                            >
                              {RESISTANCE_META[rk].label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {settings.gamificationEnabled && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-[var(--text-secondary)]">
                      اتصال به مهارت (اختیاری)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setRSkillId(undefined)}
                        className={`min-h-[32px] px-2.5 app-control text-[11px] font-bold border cursor-pointer ${
                          !rSkillId
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                        }`}
                      >
                        بدون مهارت
                      </button>
                      {gamification.skills.map((sk) => (
                        <button
                          key={sk.id}
                          type="button"
                          onClick={() => setRSkillId(sk.id)}
                          className="min-h-[32px] px-2.5 app-control text-[11px] font-bold border cursor-pointer"
                          style={{
                            backgroundColor: rSkillId === sk.id ? `${sk.color}22` : 'transparent',
                            borderColor: rSkillId === sk.id ? sk.color : 'var(--border-subtle)',
                            color: rSkillId === sk.id ? sk.color : 'var(--text-secondary)',
                          }}
                        >
                          {sk.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-[var(--text-secondary)]">
                    اتصال به هدف (اختیاری)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRGoalId(undefined)}
                      className={`min-h-[32px] px-2.5 app-control text-[11px] font-bold border cursor-pointer ${
                        !rGoalId
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      بدون هدف
                    </button>
                    {(gamification.goals ?? [])
                      .filter((g) => g.status === 'active' || g.id === rGoalId)
                      .map((gl) => (
                        <button
                          key={gl.id}
                          type="button"
                          onClick={() => setRGoalId(gl.id)}
                          className="min-h-[32px] px-2.5 app-control text-[11px] font-bold inline-flex items-center gap-1 border cursor-pointer"
                          style={{
                            backgroundColor:
                              rGoalId === gl.id ? `${gl.color}22` : 'transparent',
                            borderColor:
                              rGoalId === gl.id ? gl.color : 'var(--border-subtle)',
                            color: rGoalId === gl.id ? gl.color : 'var(--text-secondary)',
                          }}
                        >
                          <AppIcon name={gl.icon} className="h-3 w-3 shrink-0" />
                          <span>{gl.title}</span>
                        </button>
                      ))}
                  </div>
                </div>
              </div>

              <ScheduleEditor
                schedule={rSchedule}
                numeralSystem={num}
                dayStartHour={settings.dayStartHour}
                onChange={setRSchedule}
              />

              <button
                type="submit"
                className="w-full min-h-[46px] app-control btn-accent-grad font-extrabold text-sm cursor-pointer"
              >
                {editingRoutineId ? 'ذخیره تغییرات روتین' : 'افزودن روتین'}
              </button>
            </motion.form>
          </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
});

PlanningCorePage.displayName = 'PlanningCorePage';
