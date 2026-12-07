import React, {useEffect, useMemo, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  Bell,
  CalendarDays,
  Check,
  Clock,
  Dumbbell,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppIconName,
  AppSettings,
  DIFFICULTY_META,
  GoalItem,
  PRIORITY_META,
  SkillItem,
  TaskDifficulty,
  TaskPriority,
  TaskSchedule,
  WorkoutExerciseItem,
  WorkoutIntensity,
  WorkoutPlanItem,
  WorkoutScheduleType,
  createDefaultSchedule,
} from '../types';
import {
  PERSIAN_MONTHS,
  PERSIAN_WEEKDAYS,
  PERSIAN_WEEKDAYS_SHORT,
  dateKeyToJalali,
  formatDigits,
  formatScheduleLabel,
  getJalaliMonthLength,
  jalaliToDateKey,
} from '../lib/jalali';
import {AppIcon} from '../lib/icons';
import {registerBackHandler} from '../lib/native';
import {
  WORKOUT_CATEGORY_OPTIONS,
  WORKOUT_COLOR_OPTIONS,
  WORKOUT_ICON_OPTIONS,
  WORKOUT_INTENSITY_META,
  formatWorkoutScheduleSummary,
  isWorkoutActiveOnDate,
} from '../lib/workouts';
import {ScheduleEditor} from './ScheduleEditor';

interface WorkoutPlannerSectionProps {
  todayKey: string;
  workouts: WorkoutPlanItem[];
  skills: SkillItem[];
  goals: GoalItem[];
  settings: AppSettings;
  onUpdateWorkouts: (next: WorkoutPlanItem[]) => void;
  onNotifyToast: (
    title: string,
    message?: string,
    type?: 'success' | 'info' | 'warning' | 'error'
  ) => void;
}

export const WorkoutPlannerSection: React.FC<WorkoutPlannerSectionProps> = ({
  todayKey,
  workouts,
  skills,
  goals,
  settings,
  onUpdateWorkouts,
  onNotifyToast,
}) => {
  const num = settings.numeralSystem;
  const todayJalali = useMemo(() => dateKeyToJalali(todayKey), [todayKey]);

  const [monthFilterView, setMonthFilterView] = useState<'all' | number>('all');

  // Form Modal State
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [wTitle, setWTitle] = useState('');
  const [wCategory, setWCategory] = useState(WORKOUT_CATEGORY_OPTIONS[0]);
  const [wIntensity, setWIntensity] = useState<WorkoutIntensity>('moderate');
  const [wDuration, setWDuration] = useState('45');
  const [wScheduleType, setWScheduleType] = useState<WorkoutScheduleType>('weekdays');
  const [wDaysOfWeek, setWDaysOfWeek] = useState<number[]>([0, 2, 4]);
  const [wIntervalDays, setWIntervalDays] = useState<number>(14);
  const [wAnchorJy, setWAnchorJy] = useState<number>(todayJalali.jy);
  const [wAnchorJm, setWAnchorJm] = useState<number>(todayJalali.jm);
  const [wAnchorJd, setWAnchorJd] = useState<number>(todayJalali.jd);
  const [wDaysOfMonth, setWDaysOfMonth] = useState<number[]>([1, 15]);
  const [wAllMonths, setWAllMonths] = useState<boolean>(true);
  const [wMonthsFilter, setWMonthsFilter] = useState<number[]>([todayJalali.jm]);
  const [wExercises, setWExercises] = useState<WorkoutExerciseItem[]>([]);
  const [exName, setExName] = useState('');
  const [exSets, setExSets] = useState('');
  const [wNotes, setWNotes] = useState('');
  const [wColor, setWColor] = useState(WORKOUT_COLOR_OPTIONS[0]);
  const [wIcon, setWIcon] = useState<AppIconName>('dumbbell');
  const [wSchedule, setWSchedule] = useState<TaskSchedule>(() =>
    createDefaultSchedule(settings.defaultNotifyMinutes)
  );
  const [wPriority, setWPriority] = useState<TaskPriority>('important');
  const [wDifficulty, setWDifficulty] = useState<TaskDifficulty>('medium');
  const [wSkillId, setWSkillId] = useState<string | undefined>(undefined);
  const [wGoalId, setWGoalId] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!formOpen) return;
    return registerBackHandler(() => {
      setFormOpen(false);
      return true;
    });
  }, [formOpen]);

  const skillMap = useMemo(() => new Map(skills.map((s) => [s.id, s])), [skills]);
  const goalMap = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals]);
  const activeGoals = useMemo(() => goals.filter((g) => g.status === 'active'), [goals]);

  const filteredWorkouts = useMemo(() => {
    const sorted = [...workouts].sort((a, b) => a.order - b.order);
    if (monthFilterView === 'all') return sorted;
    return sorted.filter(
      (w) => w.monthsFilter.length === 0 || w.monthsFilter.includes(monthFilterView)
    );
  }, [workouts, monthFilterView]);

  const openNewForm = () => {
    setEditingId(null);
    setWTitle('');
    setWCategory(WORKOUT_CATEGORY_OPTIONS[0]);
    setWIntensity('moderate');
    setWDuration('45');
    setWScheduleType('weekdays');
    setWDaysOfWeek([0, 2, 4]);
    setWIntervalDays(14);
    setWAnchorJy(todayJalali.jy);
    setWAnchorJm(todayJalali.jm);
    setWAnchorJd(todayJalali.jd);
    setWDaysOfMonth([1, 15]);
    setWAllMonths(monthFilterView === 'all');
    setWMonthsFilter(monthFilterView === 'all' ? [todayJalali.jm] : [monthFilterView]);
    setWExercises([]);
    setExName('');
    setExSets('');
    setWNotes('');
    setWColor(WORKOUT_COLOR_OPTIONS[workouts.length % WORKOUT_COLOR_OPTIONS.length]);
    setWIcon('dumbbell');
    setWSchedule(createDefaultSchedule(settings.defaultNotifyMinutes));
    setWPriority('important');
    setWDifficulty('medium');
    setWSkillId(undefined);
    setWGoalId(undefined);
    setFormOpen(true);
  };

  const openEditForm = (w: WorkoutPlanItem) => {
    setEditingId(w.id);
    setWTitle(w.title);
    setWCategory(w.category || WORKOUT_CATEGORY_OPTIONS[0]);
    setWIntensity(w.intensity || 'moderate');
    setWDuration(w.durationMinutes ? String(w.durationMinutes) : '');
    setWScheduleType(w.scheduleType);
    setWDaysOfWeek(w.daysOfWeek.length > 0 ? [...w.daysOfWeek] : [0, 2, 4]);
    setWIntervalDays(w.intervalDays ?? 14);
    const anchorJ = dateKeyToJalali(w.anchorDateKey || todayKey);
    setWAnchorJy(anchorJ.jy);
    setWAnchorJm(anchorJ.jm);
    setWAnchorJd(anchorJ.jd);
    setWDaysOfMonth(w.daysOfMonth && w.daysOfMonth.length > 0 ? [...w.daysOfMonth] : [1]);
    const isAllM = !w.monthsFilter || w.monthsFilter.length === 0;
    setWAllMonths(isAllM);
    setWMonthsFilter(isAllM ? [todayJalali.jm] : [...w.monthsFilter]);
    setWExercises([...w.exercises]);
    setExName('');
    setExSets('');
    setWNotes(w.notes ?? '');
    setWColor(w.color || '#10b981');
    setWIcon(w.icon || 'dumbbell');
    setWSchedule({...w.schedule});
    setWPriority(w.priority ?? 'important');
    setWDifficulty(w.difficulty ?? 'medium');
    setWSkillId(w.skillId);
    setWGoalId(w.goalId);
    setFormOpen(true);
  };

  const addExercise = () => {
    const trimmed = exName.trim();
    if (!trimmed) return;
    setWExercises((prev) => [
      ...prev,
      {
        id: `ex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed,
        setsReps: exSets.trim() || undefined,
      },
    ]);
    setExName('');
    setExSets('');
  };

  const saveWorkout = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = wTitle.trim();
    if (!trimmed) return;
    if (wScheduleType === 'weekdays' && wDaysOfWeek.length === 0) {
      onNotifyToast('حداقل یک روز هفته را انتخاب کنید.', undefined, 'warning');
      return;
    }
    if (wScheduleType === 'monthly' && wDaysOfMonth.length === 0) {
      onNotifyToast('حداقل یک روز ماه را انتخاب کنید.', undefined, 'warning');
      return;
    }
    if (!wAllMonths && wMonthsFilter.length === 0) {
      onNotifyToast('حداقل یک ماه انتخاب کنید', undefined, 'warning');
      return;
    }

    const maxD = getJalaliMonthLength(wAnchorJy, wAnchorJm);
    const clampedJd = Math.min(maxD, Math.max(1, wAnchorJd));
    const anchorDateKey = jalaliToDateKey(wAnchorJy, wAnchorJm, clampedJd);
    const parsedDur = wDuration.trim() ? Math.max(1, Math.round(Number(wDuration) || 0)) : undefined;

    const payload: Omit<WorkoutPlanItem, 'id' | 'active' | 'order' | 'createdAt'> = {
      title: trimmed,
      category: wCategory.trim() || 'عمومی',
      intensity: wIntensity,
      durationMinutes: parsedDur,
      scheduleType: wScheduleType,
      daysOfWeek: [...wDaysOfWeek].sort((a, b) => a - b),
      intervalDays: Math.max(1, Math.floor(Number(wIntervalDays) || 14)),
      anchorDateKey,
      daysOfMonth: [...wDaysOfMonth].sort((a, b) => a - b),
      monthsFilter: wAllMonths ? [] : [...wMonthsFilter].sort((a, b) => a - b),
      exercises: wExercises,
      notes: wNotes.trim() || undefined,
      color: wColor,
      icon: wIcon,
      schedule: {...wSchedule},
      priority: wPriority,
      difficulty: wDifficulty,
      skillId: wSkillId,
      goalId: wGoalId,
    };

    if (editingId) {
      onUpdateWorkouts(
        workouts.map((w) => (w.id === editingId ? {...w, ...payload} : w))
      );
      onNotifyToast('برنامه ورزشی ویرایش شد.', undefined, 'success');
    } else {
      const next: WorkoutPlanItem = {
        ...payload,
        id: `workout_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        active: true,
        order: workouts.length,
        createdAt: Date.now(),
      };
      onUpdateWorkouts([...workouts, next]);
      onNotifyToast('برنامه ورزشی اضافه شد.', undefined, 'success');
    }
    setFormOpen(false);
  };

  const toggleActive = (id: string) => {
    onUpdateWorkouts(
      workouts.map((w) => (w.id === id ? {...w, active: !w.active} : w))
    );
  };

  const deleteWorkout = (id: string) => {
    onUpdateWorkouts(
      workouts.filter((w) => w.id !== id).map((w, i) => ({...w, order: i}))
    );
    onNotifyToast('برنامه ورزشی حذف شد.', undefined, 'info');
  };

  const anchorMonthMaxDays = getJalaliMonthLength(wAnchorJy, wAnchorJm);

  return (
    <div className="space-y-3.5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-black text-[var(--text-primary)] flex items-center gap-1.5">
            <Dumbbell className="h-4 w-4 text-emerald-500 shrink-0" />
            <span>برنامه ورزشی ({formatDigits(workouts.length, num)})</span>
          </h2>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
            برنامه هفتگی، هر ۱۰ روز، دو هفته‌یک‌بار، ماهانه و اختصاصی برای هر ماه
          </p>
        </div>

        <button
          type="button"
          onClick={openNewForm}
          className="min-h-[40px] px-3.5 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>برنامه جدید</span>
        </button>
      </div>

      {/* Month Filter Strip */}
      {workouts.length > 0 && (
        <div className="flex items-center gap-1 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => setMonthFilterView('all')}
            className={`min-h-[32px] px-2.5 app-control text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
              monthFilterView === 'all'
                ? 'btn-accent-grad'
                : 'glass-inset text-[var(--text-secondary)]'
            }`}
          >
            همه ماه‌ها
          </button>
          {PERSIAN_MONTHS.map((mName, idx) => {
            const jm = idx + 1;
            const active = monthFilterView === jm;
            const isCurrent = jm === todayJalali.jm;
            return (
              <button
                key={mName}
                type="button"
                onClick={() => setMonthFilterView(jm)}
                className={`min-h-[32px] px-2.5 app-control text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'btn-accent-grad'
                    : isCurrent
                    ? 'glass-inset border border-[var(--accent)]/40 text-[var(--accent)]'
                    : 'glass-inset text-[var(--text-secondary)]'
                }`}
              >
                {mName}
              </button>
            );
          })}
        </div>
      )}

      {/* Workouts List */}
      {workouts.length === 0 ? (
        <div className="py-7 px-4 text-center space-y-3 app-control glass-inset">
          <Dumbbell className="mx-auto h-8 w-8 text-emerald-500" />
          <p className="text-sm font-black text-[var(--text-primary)]">
            هنوز برنامه ورزشی ثبت نشده است
          </p>
          <p className="text-[11.5px] text-[var(--text-muted)] max-w-xs mx-auto leading-relaxed">
            برنامه‌های تمرینی با تکرار هفتگی، دوهفته‌ای، ۱۰ روزه، ماهانه یا متفاوت برای هر ماه را بسازید تا سر وقت یادآوری شوند و در لیست امروز با برچسب ورزش قرار بگیرند.
          </p>
          <button
            type="button"
            onClick={openNewForm}
            className="min-h-[42px] px-4 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>ساخت اولین برنامه ورزشی</span>
          </button>
        </div>
      ) : filteredWorkouts.length === 0 ? (
        <div className="py-5 text-center text-xs font-bold text-[var(--text-muted)]">
          برنامه ورزشی فعالی برای این ماه ثبت نشده است.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredWorkouts.map((w) => {
            const isToday = isWorkoutActiveOnDate(w, todayKey);
            const schedText = formatScheduleLabel(w.schedule, num);
            const intensityMeta = WORKOUT_INTENSITY_META[w.intensity];
            const skill = w.skillId ? skillMap.get(w.skillId) : undefined;
            const goal = w.goalId ? goalMap.get(w.goalId) : undefined;

            return (
              <div
                key={w.id}
                className={`p-3 app-control border space-y-2 transition-opacity ${
                  w.active ? 'border-[var(--border-subtle)]' : 'border-[var(--border-subtle)] opacity-55'
                }`}
                style={{
                  borderColor: w.active && isToday ? `${w.color}66` : undefined,
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <AppIcon
                        name={w.icon}
                        className="h-4 w-4 shrink-0"
                        style={{color: w.color}}
                      />
                      <span className="text-sm font-black text-[var(--text-primary)] break-words">
                        {w.title}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-[10px] font-black leading-none">
                        ورزش
                      </span>
                      {isToday && (
                        <span className="text-[10px] font-extrabold text-[var(--accent)]">
                          · برنامه امروز
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-bold text-[var(--text-muted)] tabular-nums">
                      <span>{w.category}</span>
                      <span>·</span>
                      <span style={{color: intensityMeta.color}}>{intensityMeta.label}</span>
                      {w.durationMinutes && (
                        <>
                          <span>·</span>
                          <span>{formatDigits(`${w.durationMinutes} دقیقه`, num)}</span>
                        </>
                      )}
                      {w.exercises.length > 0 && (
                        <>
                          <span>·</span>
                          <span>{formatDigits(`${w.exercises.length} حرکت`, num)}</span>
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold text-[var(--text-secondary)]">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="h-3 w-3 text-[var(--accent)] shrink-0" />
                        <span>{formatWorkoutScheduleSummary(w, num)}</span>
                      </span>
                      {schedText && (
                        <span className="inline-flex items-center gap-1 tabular-nums text-[var(--accent)]">
                          <Clock className="h-3 w-3 shrink-0" />
                          <span>{schedText}</span>
                        </span>
                      )}
                      {w.schedule.mode !== 'none' && w.schedule.notifyEnabled && (
                        <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
                          <Bell className="h-3 w-3" />
                          <span>نوتیف فعال</span>
                        </span>
                      )}
                      {goal && (
                        <span style={{color: goal.color}} className="font-bold">
                          · {goal.title}
                        </span>
                      )}
                      {settings.gamificationEnabled && skill && (
                        <span style={{color: skill.color}} className="font-bold">
                          · {skill.name}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleActive(w.id)}
                      className={`h-8 px-2 app-control text-[10.5px] font-extrabold cursor-pointer ${
                        w.active
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'glass-inset text-[var(--text-muted)]'
                      }`}
                    >
                      {w.active ? 'فعال' : 'متوقف'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditForm(w)}
                      aria-label="ویرایش برنامه ورزشی"
                      className="h-8 w-8 app-control flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteWorkout(w.id)}
                      aria-label="حذف برنامه ورزشی"
                      className="h-8 w-8 app-control flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {w.exercises.length > 0 && (
                  <div className="pt-1.5 border-t border-[var(--border-subtle)]/70 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[var(--text-secondary)]">
                    {w.exercises.map((ex, i) => (
                      <span key={ex.id} className="tabular-nums">
                        {formatDigits(`${i + 1}. ${ex.name}`, num)}
                        {ex.setsReps ? (
                          <span className="text-[var(--text-muted)]">
                            {' '}
                            ({formatDigits(ex.setsReps, num)})
                          </span>
                        ) : null}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Workout Create / Edit Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {formOpen && (
              <motion.div
                initial={{opacity: 0}}
                animate={{opacity: 1}}
                exit={{opacity: 0}}
                transition={{duration: 0.16}}
                dir="rtl"
                className="fixed inset-0 z-[85] bg-black/70 flex items-end sm:items-center justify-center p-3 sm:p-4 keyboard-safe-overlay"
                onClick={() => setFormOpen(false)}
              >
                <motion.div
                  initial={{y: 26, opacity: 0}}
                  animate={{y: 0, opacity: 1}}
                  exit={{y: 20, opacity: 0}}
                  transition={{duration: 0.18}}
                  className="w-full max-w-lg app-card-strong p-4 space-y-3.5 max-h-[90dvh] keyboard-safe-sheet overflow-y-auto"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
                    <h3 className="text-sm font-black text-[var(--text-primary)]">
                      {editingId ? 'ویرایش برنامه ورزشی' : 'ساخت برنامه ورزشی جدید'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setFormOpen(false)}
                      aria-label="بستن"
                      className="h-8 w-8 app-control flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <form onSubmit={saveWorkout} className="space-y-3.5">
                    <label className="block space-y-1">
                      <span className="text-xs font-extrabold text-[var(--text-secondary)]">
                        نام تمرین یا جلسه ورزشی
                      </span>
                      <input
                        type="text"
                        required
                        autoFocus
                        value={wTitle}
                        onChange={(e) => setWTitle(e.target.value)}
                        placeholder="مثلاً: تمرین بالاتنه، دویدن صبحگاهی، یوگا..."
                        className="w-full min-h-[42px] px-3 app-control glass-inset text-sm font-bold text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                      />
                    </label>

                    {/* Category */}
                    <div className="space-y-1.5">
                      <span className="text-xs font-extrabold text-[var(--text-secondary)]">
                        دسته‌بندی ورزش
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {WORKOUT_CATEGORY_OPTIONS.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setWCategory(cat)}
                            className={`min-h-[32px] px-2.5 app-control text-[11px] font-bold cursor-pointer ${
                              wCategory === cat
                                ? 'btn-accent-grad'
                                : 'glass-inset text-[var(--text-secondary)]'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Intensity & Duration */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <span className="text-xs font-extrabold text-[var(--text-secondary)]">
                          شدت تمرین
                        </span>
                        <div className="grid grid-cols-3 gap-1">
                          {(['light', 'moderate', 'intense'] as const).map((lvl) => (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => setWIntensity(lvl)}
                              className={`min-h-[38px] px-1 app-control text-[11px] font-bold cursor-pointer ${
                                wIntensity === lvl
                                  ? 'btn-accent-grad'
                                  : 'glass-inset text-[var(--text-secondary)]'
                              }`}
                            >
                              {WORKOUT_INTENSITY_META[lvl].label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <label className="block space-y-1">
                        <span className="text-xs font-extrabold text-[var(--text-secondary)]">
                          مدت (دقیقه)
                        </span>
                        <input
                          type="number"
                          min={1}
                          value={wDuration}
                          onChange={(e) => setWDuration(e.target.value)}
                          placeholder="۴۵"
                          dir="ltr"
                          className="w-full min-h-[38px] px-3 app-control glass-inset text-xs font-bold tabular-nums text-[var(--text-primary)]"
                        />
                      </label>
                    </div>

                    {/* Repeat Pattern */}
                    <div className="p-3 app-control glass-inset space-y-2.5">
                      <span className="text-xs font-extrabold text-[var(--text-primary)] block">
                        الگوی تکرار برنامه
                      </span>

                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            {id: 'weekdays', label: 'هفتگی (روزهای هفته)'},
                            {id: 'interval', label: 'دوره‌ای (هر N روز)'},
                            {id: 'monthly', label: 'ماهانه (روزهای ماه)'},
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setWScheduleType(opt.id)}
                            className={`min-h-[36px] px-1.5 app-control text-[10.5px] font-extrabold cursor-pointer ${
                              wScheduleType === opt.id
                                ? 'btn-accent-grad'
                                : 'bg-[var(--bg-surface)]/70 text-[var(--text-secondary)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      {wScheduleType === 'weekdays' && (
                        <div className="grid grid-cols-7 gap-1 pt-1">
                          {PERSIAN_WEEKDAYS_SHORT.map((lbl, idx) => {
                            const active = wDaysOfWeek.includes(idx);
                            return (
                              <button
                                key={idx}
                                type="button"
                                title={PERSIAN_WEEKDAYS[idx]}
                                onClick={() =>
                                  setWDaysOfWeek((prev) =>
                                    prev.includes(idx)
                                      ? prev.filter((d) => d !== idx)
                                      : [...prev, idx].sort()
                                  )
                                }
                                className={`min-h-[36px] app-control text-[11px] font-extrabold cursor-pointer ${
                                  active
                                    ? 'btn-accent-grad'
                                    : 'bg-[var(--bg-surface)]/70 text-[var(--text-secondary)]'
                                }`}
                              >
                                {lbl}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {wScheduleType === 'interval' && (
                        <div className="space-y-2 pt-1">
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              {days: 2, label: 'یک‌روز در میان'},
                              {days: 7, label: 'هفته‌ای ۱ بار'},
                              {days: 10, label: 'هر ۱۰ روز'},
                              {days: 14, label: 'هر ۲ هفته'},
                              {days: 30, label: 'هر ۳۰ روز'},
                            ].map((p) => (
                              <button
                                key={p.days}
                                type="button"
                                onClick={() => setWIntervalDays(p.days)}
                                className={`min-h-[32px] px-2.5 app-control text-[11px] font-bold cursor-pointer tabular-nums ${
                                  wIntervalDays === p.days
                                    ? 'btn-accent-grad'
                                    : 'bg-[var(--bg-surface)]/70 text-[var(--text-secondary)]'
                                }`}
                              >
                                {formatDigits(p.label, num)}
                              </button>
                            ))}
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <label className="block space-y-1">
                              <span className="text-[11px] font-bold text-[var(--text-muted)]">
                                فاصله تکرار دلخواه (روز)
                              </span>
                              <input
                                type="number"
                                min={1}
                                max={365}
                                value={wIntervalDays}
                                onChange={(e) =>
                                  setWIntervalDays(Math.max(1, Number(e.target.value) || 1))
                                }
                                dir="ltr"
                                className="w-full min-h-[36px] px-2.5 app-control bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] text-xs font-bold tabular-nums text-[var(--text-primary)]"
                              />
                            </label>

                            <div className="space-y-1">
                              <span className="text-[11px] font-bold text-[var(--text-muted)]">
                                تاریخ شروع دوره
                              </span>
                              <div className="grid grid-cols-2 gap-1">
                                <select
                                  value={wAnchorJd}
                                  onChange={(e) => setWAnchorJd(Number(e.target.value))}
                                  className="min-h-[36px] px-1.5 app-control bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] text-[11px] font-bold tabular-nums text-[var(--text-primary)]"
                                >
                                  {Array.from({length: anchorMonthMaxDays}, (_, i) => i + 1).map((d) => (
                                    <option key={d} value={d}>
                                      {formatDigits(d, num)}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  value={wAnchorJm}
                                  onChange={(e) => setWAnchorJm(Number(e.target.value))}
                                  className="min-h-[36px] px-1.5 app-control bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] text-[11px] font-bold text-[var(--text-primary)]"
                                >
                                  {PERSIAN_MONTHS.map((mName, idx) => (
                                    <option key={mName} value={idx + 1}>
                                      {mName}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {wScheduleType === 'monthly' && (
                        <div className="space-y-1.5 pt-1">
                          <span className="text-[11px] font-bold text-[var(--text-muted)]">
                            انتخاب روزهای ماه برای اجرای تمرین:
                          </span>
                          <div className="grid grid-cols-7 gap-1">
                            {Array.from({length: 31}, (_, i) => i + 1).map((dayNum) => {
                              const active = wDaysOfMonth.includes(dayNum);
                              return (
                                <button
                                  key={dayNum}
                                  type="button"
                                  onClick={() =>
                                    setWDaysOfMonth((prev) =>
                                      prev.includes(dayNum)
                                        ? prev.filter((d) => d !== dayNum)
                                        : [...prev, dayNum].sort((a, b) => a - b)
                                    )
                                  }
                                  className={`min-h-[30px] app-control text-[11px] font-extrabold tabular-nums cursor-pointer ${
                                    active
                                      ? 'btn-accent-grad'
                                      : 'bg-[var(--bg-surface)]/70 text-[var(--text-secondary)]'
                                  }`}
                                >
                                  {formatDigits(dayNum, num)}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Monthly Plan Scope (Different Program Per Month) */}
                    <div className="p-3 app-control glass-inset space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[var(--text-primary)]">
                          ماه‌های فعال این برنامه
                        </span>
                        <button
                          type="button"
                          onClick={() => setWAllMonths((v) => !v)}
                          className={`min-h-[30px] px-2.5 app-control text-[11px] font-bold cursor-pointer ${
                            wAllMonths
                              ? 'btn-accent-grad'
                              : 'bg-[var(--bg-surface)]/70 text-[var(--text-secondary)]'
                          }`}
                        >
                          {wAllMonths ? 'همه ماه‌های سال' : 'انتخاب ماه‌های خاص'}
                        </button>
                      </div>

                      {!wAllMonths && (
                        <div className="grid grid-cols-4 gap-1.5 pt-1">
                          {PERSIAN_MONTHS.map((mName, idx) => {
                            const jm = idx + 1;
                            const active = wMonthsFilter.includes(jm);
                            return (
                              <button
                                key={mName}
                                type="button"
                                onClick={() =>
                                  setWMonthsFilter((prev) =>
                                    prev.includes(jm)
                                      ? prev.filter((m) => m !== jm)
                                      : [...prev, jm].sort((a, b) => a - b)
                                  )
                                }
                                className={`min-h-[32px] px-1.5 app-control text-[10.5px] font-bold cursor-pointer ${
                                  active
                                    ? 'btn-accent-grad'
                                    : 'bg-[var(--bg-surface)]/70 text-[var(--text-secondary)]'
                                }`}
                              >
                                {mName}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Exercises Builder */}
                    <div className="p-3 app-control glass-inset space-y-2">
                      <span className="text-xs font-extrabold text-[var(--text-primary)] block">
                        لیست حرکات و ست‌ها (اختیاری)
                      </span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={exName}
                          onChange={(e) => setExName(e.target.value)}
                          placeholder="نام حرکت (مثلاً: شنا سوئدی)"
                          className="flex-1 min-h-[36px] px-2.5 app-control bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] text-xs font-bold text-[var(--text-primary)]"
                        />
                        <input
                          type="text"
                          value={exSets}
                          onChange={(e) => setExSets(e.target.value)}
                          placeholder="۳×۱۲"
                          className="w-20 min-h-[36px] px-2 app-control bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] text-xs font-bold text-[var(--text-primary)]"
                        />
                        <button
                          type="button"
                          onClick={addExercise}
                          disabled={!exName.trim()}
                          aria-label="افزودن حرکت"
                          className="h-[36px] px-2.5 app-control btn-accent-grad text-xs font-bold cursor-pointer disabled:opacity-45 shrink-0"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>

                      {wExercises.length > 0 && (
                        <div className="space-y-1 pt-1">
                          {wExercises.map((ex, i) => (
                            <div
                              key={ex.id}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)]/75 text-xs"
                            >
                              <span className="font-bold text-[var(--text-primary)] truncate tabular-nums">
                                {formatDigits(`${i + 1}. ${ex.name}`, num)}
                                {ex.setsReps ? (
                                  <span className="text-[var(--text-muted)] font-semibold">
                                    {' '}
                                    · {formatDigits(ex.setsReps, num)}
                                  </span>
                                ) : null}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setWExercises((prev) => prev.filter((x) => x.id !== ex.id))
                                }
                                className="text-[var(--text-muted)] hover:text-rose-500 cursor-pointer shrink-0"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Time & Notifications */}
                    <div className="space-y-1.5">
                      <span className="text-xs font-extrabold text-[var(--text-secondary)] block">
                        ساعت و یادآور تمرین
                      </span>
                      <ScheduleEditor
                        schedule={wSchedule}
                        onChange={setWSchedule}
                        numeralSystem={num}
                        dayStartHour={settings.dayStartHour}
                      />
                    </div>

                    {/* Priority, Difficulty, Icon, Color */}
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block space-y-1">
                        <span className="text-[11px] font-bold text-[var(--text-muted)]">
                          اولویت
                        </span>
                        <select
                          value={wPriority}
                          onChange={(e) => setWPriority(e.target.value as TaskPriority)}
                          className="w-full min-h-[38px] px-2 app-control glass-inset text-xs font-bold text-[var(--text-primary)]"
                        >
                          {(['urgent_important', 'important', 'urgent', 'normal'] as const).map((p) => (
                            <option key={p} value={p}>
                              {PRIORITY_META[p].label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block space-y-1">
                        <span className="text-[11px] font-bold text-[var(--text-muted)]">
                          سطح سختی
                        </span>
                        <select
                          value={wDifficulty}
                          onChange={(e) => setWDifficulty(e.target.value as TaskDifficulty)}
                          className="w-full min-h-[38px] px-2 app-control glass-inset text-xs font-bold text-[var(--text-primary)]"
                        >
                          {(['easy', 'medium', 'hard'] as const).map((d) => (
                            <option key={d} value={d}>
                              {DIFFICULTY_META[d].label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {/* Optional Skill & Goal */}
                    <div
                      className={`grid ${
                        settings.gamificationEnabled && skills.length > 0
                          ? 'grid-cols-2'
                          : 'grid-cols-1'
                      } gap-2`}
                    >
                      <label className="block space-y-1">
                        <span className="text-[11px] font-bold text-[var(--text-muted)]">
                          هدف مرتبط
                        </span>
                        <select
                          value={wGoalId ?? ''}
                          onChange={(e) => setWGoalId(e.target.value || undefined)}
                          className="w-full min-h-[38px] px-2 app-control glass-inset text-xs font-bold text-[var(--text-primary)]"
                        >
                          <option value="">بدون هدف</option>
                          {goals
                            .filter((g) => g.status === 'active' || g.id === wGoalId)
                            .map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.title}
                              </option>
                            ))}
                        </select>
                      </label>
                      {settings.gamificationEnabled && skills.length > 0 && (
                        <label className="block space-y-1">
                          <span className="text-[11px] font-bold text-[var(--text-muted)]">
                            مهارت مرتبط
                          </span>
                          <select
                            value={wSkillId ?? ''}
                            onChange={(e) => setWSkillId(e.target.value || undefined)}
                            className="w-full min-h-[38px] px-2 app-control glass-inset text-xs font-bold text-[var(--text-primary)]"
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
                    </div>

                    {/* Icon & Color */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1">
                        {WORKOUT_ICON_OPTIONS.map((ic) => (
                          <button
                            key={ic}
                            type="button"
                            onClick={() => setWIcon(ic)}
                            className={`h-8 w-8 app-control flex items-center justify-center cursor-pointer ${
                              wIcon === ic
                                ? 'btn-accent-grad'
                                : 'glass-inset text-[var(--text-secondary)]'
                            }`}
                          >
                            <AppIcon name={ic} className="h-4 w-4" />
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {WORKOUT_COLOR_OPTIONS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setWColor(c)}
                            className={`h-6 w-6 rounded-full cursor-pointer flex items-center justify-center ${
                              wColor === c ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900' : ''
                            }`}
                            style={{backgroundColor: c}}
                          >
                            {wColor === c && <Check className="h-3 w-3 text-white" />}
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-xs font-extrabold text-[var(--text-secondary)]">
                        نکات یا یادداشت تمرین (اختیاری)
                      </span>
                      <textarea
                        rows={2}
                        value={wNotes}
                        onChange={(e) => setWNotes(e.target.value)}
                        placeholder="گرم کردن قبل تمرین، نکات تغذیه یا استراحت..."
                        className="w-full px-3 py-2 app-control glass-inset text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] resize-none"
                      />
                    </label>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={!wTitle.trim()}
                        className="flex-1 min-h-[44px] app-control btn-accent-grad text-sm font-black cursor-pointer disabled:opacity-45"
                      >
                        {editingId ? 'ذخیره تغییرات' : 'ذخیره برنامه ورزشی'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormOpen(false)}
                        className="min-h-[44px] px-4 app-control glass-inset text-xs font-bold text-[var(--text-secondary)] cursor-pointer"
                      >
                        انصراف
                      </button>
                    </div>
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
