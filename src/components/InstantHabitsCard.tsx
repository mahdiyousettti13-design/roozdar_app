import React, {useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  ChevronDown,
  Lock,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  DIFFICULTY_META,
  DayHabitCount,
  GoalItem,
  HABIT_POLARITY_META,
  HabitPolarity,
  InstantHabit,
  NumeralSystem,
  SkillItem,
  TaskDifficulty,
} from '../types';
import {formatDigits} from '../lib/jalali';
import {AppIcon} from '../lib/icons';
import {registerBackHandler} from '../lib/native';

const POLARITY_KEYS: HabitPolarity[] = ['positive', 'both', 'negative'];
const DIFFICULTY_KEYS: TaskDifficulty[] = ['easy', 'medium', 'hard'];

function getHabitTone(score: number): {
  accent: string;
  bg: string;
  border: string;
  label: string;
} {
  if (score >= 8) {
    return {
      accent: '#0284c7',
      bg: 'rgba(2, 132, 199, 0.13)',
      border: 'rgba(2, 132, 199, 0.35)',
      label: 'بسیار قوی',
    };
  }
  if (score >= 2) {
    return {
      accent: '#10b981',
      bg: 'rgba(16, 185, 129, 0.13)',
      border: 'rgba(16, 185, 129, 0.35)',
      label: 'رو به رشد',
    };
  }
  if (score <= -6) {
    return {
      accent: '#e11d48',
      bg: 'rgba(225, 29, 72, 0.14)',
      border: 'rgba(225, 29, 72, 0.38)',
      label: 'نیاز به مراقبت',
    };
  }
  if (score <= -2) {
    return {
      accent: '#f97316',
      bg: 'rgba(249, 115, 22, 0.14)',
      border: 'rgba(249, 115, 22, 0.35)',
      label: 'هشدار ملایم',
    };
  }
  return {
    accent: 'var(--accent)',
    bg: 'var(--accent-soft)',
    border: 'var(--border-subtle)',
    label: 'متعادل',
  };
}

// --- Shared Habit Editor Modal ---

interface HabitModalProps {
  open: boolean;
  editingHabit: InstantHabit | null;
  skills: SkillItem[];
  goals: GoalItem[];
  gamificationEnabled: boolean;
  onClose: () => void;
  onSave: (habit: InstantHabit) => void;
}

const HabitEditorModal: React.FC<HabitModalProps> = ({
  open,
  editingHabit,
  skills,
  goals,
  gamificationEnabled,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [polarity, setPolarity] = useState<HabitPolarity>('positive');
  const [difficulty, setDifficulty] = useState<TaskDifficulty>('easy');
  const [skillId, setSkillId] = useState<string | undefined>(undefined);
  const [goalId, setGoalId] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!open) return;
    if (editingHabit) {
      setTitle(editingHabit.title);
      setPolarity(editingHabit.polarity);
      setDifficulty(editingHabit.difficulty);
      setSkillId(editingHabit.skillId);
      setGoalId(editingHabit.goalId);
    } else {
      setTitle('');
      setPolarity('positive');
      setDifficulty('easy');
      setSkillId(undefined);
      setGoalId(undefined);
    }
  }, [open, editingHabit]);

  useEffect(() => {
    if (!open) return;
    return registerBackHandler(() => {
      onClose();
      return true;
    });
  }, [open, onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = title.trim();
    if (!cleaned) return;
    const habit: InstantHabit = editingHabit
      ? {
          ...editingHabit,
          title: cleaned,
          polarity,
          difficulty,
          skillId,
          goalId,
        }
      : {
          id: `habit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title: cleaned,
          polarity,
          difficulty,
          skillId,
          goalId,
          score: 0,
          active: true,
          createdAt: Date.now(),
        };
    onSave(habit);
    onClose();
  };

  if (typeof document === 'undefined') return null;

  const activeGoals = goals.filter((g) => g.status === 'active' || g.id === goalId);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          onClick={onClose}
          className="fixed inset-0 z-[75] bg-black/65 flex items-end sm:items-center justify-center p-4 keyboard-safe-overlay"
        >
          <motion.form
            initial={{opacity: 0, y: 24, scale: 0.96}}
            animate={{opacity: 1, y: 0, scale: 1}}
            exit={{opacity: 0, y: 20, scale: 0.96}}
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[88dvh] overflow-y-auto app-card-strong rounded-3xl p-5 space-y-4 keyboard-safe-sheet"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                {editingHabit ? 'ویرایش عادت لحظه‌ای' : 'ساخت عادت لحظه‌ای جدید'}
              </h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="بستن"
                className="h-9 w-9 flex items-center justify-center app-control text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-bold text-[var(--text-secondary)]">عنوان عادت</span>
              <input
                type="text"
                dir="rtl"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً: نوشیدن یک لیوان آب، پرهیز از اسکرول بی‌هدف..."
                className="w-full min-h-[42px] px-3 app-control glass-inset text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                required
                autoFocus
              />
            </label>

            <div className="space-y-1.5">
              <span className="text-xs font-bold text-[var(--text-secondary)]">نوع عادت</span>
              <div className="grid grid-cols-3 gap-1.5">
                {POLARITY_KEYS.map((pk) => {
                  const active = polarity === pk;
                  return (
                    <button
                      key={pk}
                      type="button"
                      onClick={() => setPolarity(pk)}
                      className={`min-h-[38px] px-2 app-control text-xs font-bold cursor-pointer transition-all ${
                        active
                          ? 'btn-accent-grad'
                          : 'glass-inset text-[var(--text-secondary)]'
                      }`}
                    >
                      {HABIT_POLARITY_META[pk].shortLabel}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                {HABIT_POLARITY_META[polarity].desc}
              </p>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-bold text-[var(--text-secondary)]">سطح سختی</span>
              <div className="grid grid-cols-3 gap-1.5">
                {DIFFICULTY_KEYS.map((dk) => {
                  const active = difficulty === dk;
                  return (
                    <button
                      key={dk}
                      type="button"
                      onClick={() => setDifficulty(dk)}
                      className={`min-h-[36px] px-2 app-control text-xs font-bold cursor-pointer transition-all ${
                        active
                          ? 'btn-accent-grad'
                          : 'glass-inset text-[var(--text-secondary)]'
                      }`}
                    >
                      {DIFFICULTY_META[dk].shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-bold text-[var(--text-secondary)]">
                اتصال به هدف (اختیاری)
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setGoalId(undefined)}
                  className={`min-h-[32px] px-2.5 app-control text-[11px] font-bold border cursor-pointer ${
                    !goalId
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                  }`}
                >
                  بدون هدف
                </button>
                {activeGoals.map((gl) => (
                  <button
                    key={gl.id}
                    type="button"
                    onClick={() => setGoalId(gl.id)}
                    className="min-h-[32px] px-2.5 app-control text-[11px] font-bold inline-flex items-center gap-1 border cursor-pointer"
                    style={{
                      backgroundColor: goalId === gl.id ? `${gl.color}22` : 'transparent',
                      borderColor: goalId === gl.id ? gl.color : 'var(--border-subtle)',
                      color: goalId === gl.id ? gl.color : 'var(--text-secondary)',
                    }}
                  >
                    <AppIcon name={gl.icon} className="h-3 w-3 shrink-0" />
                    <span className="truncate max-w-[130px]">{gl.title}</span>
                  </button>
                ))}
              </div>
            </div>

            {gamificationEnabled && skills.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-[var(--text-secondary)]">
                  اتصال به مهارت (اختیاری)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSkillId(undefined)}
                    className={`min-h-[32px] px-2.5 app-control text-[11px] font-bold border cursor-pointer ${
                      !skillId
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    بدون مهارت
                  </button>
                  {skills.map((sk) => (
                    <button
                      key={sk.id}
                      type="button"
                      onClick={() => setSkillId(sk.id)}
                      className="min-h-[32px] px-2.5 app-control text-[11px] font-bold inline-flex items-center gap-1 border cursor-pointer"
                      style={{
                        backgroundColor: skillId === sk.id ? `${sk.color}22` : 'transparent',
                        borderColor: skillId === sk.id ? sk.color : 'var(--border-subtle)',
                        color: skillId === sk.id ? sk.color : 'var(--text-secondary)',
                      }}
                    >
                      <AppIcon name={sk.icon} className="h-3 w-3 shrink-0" />
                      <span>{sk.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="submit"
              className="w-full min-h-[44px] app-control btn-accent-grad font-extrabold text-sm cursor-pointer"
            >
              ذخیره عادت
            </button>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

// --- 1. Compact Collapsible Today Card ---

interface InstantHabitsTodayCardProps {
  habits: InstantHabit[];
  habitCounts?: Record<string, DayHabitCount>;
  lockedHabitPosCounts?: Record<string, number>;
  skills: SkillItem[];
  goals: GoalItem[];
  gamificationEnabled: boolean;
  num: NumeralSystem;
  onTriggerHabit: (habitId: string, direction: 'pos' | 'neg') => void;
  onUndoHabit: (habitId: string, direction?: 'pos' | 'neg') => void;
}

export const InstantHabitsTodayCard: React.FC<InstantHabitsTodayCardProps> = React.memo(
  ({
    habits,
    habitCounts,
    lockedHabitPosCounts,
    skills,
    goals,
    gamificationEnabled,
    num,
    onTriggerHabit,
    onUndoHabit,
  }) => {
    const activeHabits = habits.filter((h) => h.active);
    const [open, setOpen] = useState(true);

    const skillMap = new Map(skills.map((s) => [s.id, s]));
    const goalMap = new Map(goals.map((g) => [g.id, g]));

    if (activeHabits.length === 0) {
      return null;
    }

    const totalTodayTaps = activeHabits.reduce((sum, h) => {
      const c = habitCounts?.[h.id];
      return sum + (c?.pos ?? 0) + (c?.neg ?? 0);
    }, 0);

    return (
      <section data-tour="today-instant-habits" className="app-card overflow-hidden">
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="flex-1 flex items-center gap-2 text-right cursor-pointer min-w-0"
          >
            <Zap className="h-4 w-4 shrink-0 text-[var(--accent)]" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-xs sm:text-[13px] font-black text-[var(--text-primary)] truncate">
                  عادت‌های لحظه‌ای
                </h2>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md glass-inset text-[var(--text-muted)] tabular-nums">
                  {formatDigits(`${activeHabits.length}`, num)}
                </span>
                {totalTodayTaps > 0 && (
                  <span className="text-[10px] font-extrabold text-emerald-500 tabular-nums">
                    {formatDigits(`${totalTodayTaps} ثبت امروز`, num)}
                  </span>
                )}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? 'بستن عادت‌های لحظه‌ای' : 'باز کردن عادت‌های لحظه‌ای'}
              className="h-7 w-7 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  open ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              initial={{height: 0, opacity: 0}}
              animate={{height: 'auto', opacity: 1}}
              exit={{height: 0, opacity: 0}}
              transition={{duration: 0.18}}
              className="overflow-hidden"
            >
              <div className="px-3 pb-3 pt-1.5 border-t border-[var(--border-subtle)] space-y-1.5">
                {activeHabits.length === 0 ? (
                  <div className="py-3 px-2 text-center space-y-1.5">
                    <p className="text-[11.5px] text-[var(--text-muted)] leading-relaxed">
                      هنوز عادت لحظه‌ای ثبت نکرده‌اید. برای افزودن یا مدیریت عادت‌ها به بخش <strong>تنظیمات ← عادت‌ها</strong> بروید.
                    </p>
                  </div>
                ) : (
                  activeHabits.map((habit) => {
                    const counts = habitCounts?.[habit.id] ?? {pos: 0, neg: 0};
                    const posFloor = lockedHabitPosCounts?.[habit.id] ?? 0;
                    const canUndoPos = counts.pos > posFloor;
                    const canUndoAny =
                      habit.polarity === 'negative'
                        ? counts.neg > 0
                        : counts.pos > posFloor || counts.neg > 0;
                    const tone = getHabitTone(habit.score);
                    const skill = habit.skillId ? skillMap.get(habit.skillId) : undefined;
                    const goal = habit.goalId ? goalMap.get(habit.goalId) : undefined;
                    const showPos = habit.polarity === 'positive' || habit.polarity === 'both';
                    const showNeg = habit.polarity === 'negative' || habit.polarity === 'both';

                    const countLabel =
                      habit.polarity === 'both'
                        ? `+${counts.pos} | -${counts.neg}`
                        : habit.polarity === 'positive'
                        ? `+${counts.pos}`
                        : `-${counts.neg}`;

                    return (
                      <div
                        key={habit.id}
                        className="p-2 app-control glass-inset flex items-center gap-2 border transition-colors"
                        style={{borderColor: tone.border}}
                      >
                        {/* Heat / Momentum Color Strip */}
                        <span
                          className="w-1 self-stretch rounded-full shrink-0"
                          style={{backgroundColor: tone.accent}}
                        />

                        {/* Habit Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[13px] font-extrabold text-[var(--text-primary)] truncate">
                              {habit.title}
                            </span>
                            <span
                              className="text-[10px] font-black px-1.5 py-0.5 rounded-md tabular-nums shrink-0"
                              dir="ltr"
                              style={{
                                backgroundColor: tone.bg,
                                color: tone.accent,
                              }}
                            >
                              {formatDigits(countLabel, num)}
                            </span>
                            {posFloor > 0 && (
                              <span
                                title="تعداد مثبت‌های قفل‌شده پس از گزارش شبانه"
                                className="inline-flex items-center gap-0.5 text-[10px] font-black px-1.5 py-0.5 rounded-md bg-amber-500/12 border border-amber-500/25 text-amber-600 dark:text-amber-300 tabular-nums shrink-0"
                              >
                                <Lock className="h-2.5 w-2.5 shrink-0" />
                                <span>{formatDigits(`${posFloor} قفل`, num)}</span>
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[10px] text-[var(--text-muted)]">
                            <span>{DIFFICULTY_META[habit.difficulty].shortLabel}</span>
                            {goal && (
                              <span className="font-bold" style={{color: goal.color}}>
                                {goal.title}
                              </span>
                            )}
                            {gamificationEnabled && skill && (
                              <span className="font-bold" style={{color: skill.color}}>
                                {skill.name}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Action Buttons (+ / - / Undo accidental tap) */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          {showPos && (
                            <motion.button
                              type="button"
                              whileTap={{scale: 0.9}}
                              onClick={() => onTriggerHabit(habit.id, 'pos')}
                              aria-label={`ثبت مثبت ${habit.title}`}
                              className="h-8 w-8 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-500 flex items-center justify-center cursor-pointer transition-colors"
                            >
                              <Plus className="h-4 w-4 stroke-[2.6]" />
                            </motion.button>
                          )}

                          {/* For positive-only habits: compact (-) button to undo 1 unit & revert reward */}
                          {habit.polarity === 'positive' && (
                            <motion.button
                              type="button"
                              whileTap={canUndoPos ? {scale: 0.9} : undefined}
                              disabled={!canUndoPos}
                              onClick={() => onUndoHabit(habit.id, 'pos')}
                              title={
                                counts.pos > 0 && !canUndoPos
                                  ? 'واحدهای ثبت‌شده تا پیش از گزارش شبانه قفل شده‌اند'
                                  : 'کم کردن ۱ واحد و برگشت پاداش لمس اشتباهی'
                              }
                              aria-label={`کم کردن یک واحد از ${habit.title}`}
                              className="h-7 w-7 rounded-lg glass-inset border border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-amber-500 hover:border-amber-500/45 flex items-center justify-center cursor-pointer transition-colors disabled:opacity-35 disabled:cursor-not-allowed"
                            >
                              <Minus className="h-3.5 w-3.5 stroke-[2.5]" />
                            </motion.button>
                          )}

                          {showNeg && (
                            <motion.button
                              type="button"
                              whileTap={{scale: 0.9}}
                              onClick={() => onTriggerHabit(habit.id, 'neg')}
                              aria-label={`ثبت منفی ${habit.title}`}
                              className="h-8 w-8 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-500 flex items-center justify-center cursor-pointer transition-colors"
                            >
                              <Minus className="h-4 w-4 stroke-[2.6]" />
                            </motion.button>
                          )}

                          {/* For bipolar or negative-only habits: compact undo button for accidental tap */}
                          {habit.polarity !== 'positive' && (
                            <motion.button
                              type="button"
                              whileTap={canUndoAny ? {scale: 0.9} : undefined}
                              disabled={!canUndoAny}
                              onClick={() =>
                                onUndoHabit(
                                  habit.id,
                                  habit.polarity === 'negative' ? 'neg' : undefined
                                )
                              }
                              title={
                                counts.pos > 0 && !canUndoAny
                                  ? 'موارد مثبت قفل‌شده پس از گزارش شبانه قابل برگشت نیستند'
                                  : 'برگشت ۱ واحد لمس اشتباهی امروز'
                              }
                              aria-label={`برگرداندن آخرین ثبت ${habit.title}`}
                              className="h-7 w-7 rounded-lg glass-inset border border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-amber-500 hover:border-amber-500/45 flex items-center justify-center cursor-pointer transition-colors disabled:opacity-35 disabled:cursor-not-allowed"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </motion.button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    );
  }
);

InstantHabitsTodayCard.displayName = 'InstantHabitsTodayCard';

// --- 2. Full CRUD Manager (For Plan Tab & Settings Accordion #1) ---

interface InstantHabitsManagerProps {
  habits: InstantHabit[];
  skills: SkillItem[];
  goals: GoalItem[];
  gamificationEnabled: boolean;
  num: NumeralSystem;
  collapsible?: boolean;
  onSaveHabit: (habit: InstantHabit) => void;
  onDeleteHabit: (habitId: string) => void;
}

export const InstantHabitsManager: React.FC<InstantHabitsManagerProps> = ({
  habits,
  skills,
  goals,
  gamificationEnabled,
  num,
  collapsible = false,
  onSaveHabit,
  onDeleteHabit,
}) => {
  const [expanded, setExpanded] = useState(!collapsible);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<InstantHabit | null>(null);

  const skillMap = new Map(skills.map((s) => [s.id, s]));
  const goalMap = new Map(goals.map((g) => [g.id, g]));

  const openNew = () => {
    setEditingHabit(null);
    setModalOpen(true);
  };

  const openEdit = (h: InstantHabit) => {
    setEditingHabit(h);
    setModalOpen(true);
  };

  const body = (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-extrabold text-[var(--text-primary)]">
          عادت‌های لحظه‌ای ({formatDigits(habits.length, num)})
        </div>
        <button
          type="button"
          onClick={openNew}
          className="min-h-[34px] px-3 app-control btn-accent-grad text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>عادت جدید</span>
        </button>
      </div>

      {habits.length === 0 ? (
        <div className="p-4 app-control glass-inset text-center space-y-2">
          <p className="text-xs font-bold text-[var(--text-secondary)]">
            هنوز عادت لحظه‌ای نساخته‌ای
          </p>
          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
            عادت‌های مثبت (+)، منفی (-) یا دوقطبی (+/-) را تعریف کن تا هر بار در طول روز بدون محدودیت ثبتشان کنی.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="min-h-[36px] px-4 app-control btn-accent-grad text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>ساخت اولین عادت</span>
          </button>
        </div>
      ) : (
        <ul className="space-y-2">
          {habits.map((h) => {
            const tone = getHabitTone(h.score);
            const sk = h.skillId ? skillMap.get(h.skillId) : undefined;
            const gl = h.goalId ? goalMap.get(h.goalId) : undefined;
            return (
              <li
                key={h.id}
                className="p-2.5 app-control glass-inset flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span
                    className="w-1.5 h-8 rounded-full shrink-0"
                    style={{backgroundColor: tone.accent}}
                  />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)] truncate">
                      {h.title}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-[var(--text-muted)]">
                      <span className="font-bold" style={{color: tone.accent}}>
                        {HABIT_POLARITY_META[h.polarity].shortLabel}
                      </span>
                      <span>· {DIFFICULTY_META[h.difficulty].shortLabel}</span>
                      {gl && (
                        <span className="font-bold" style={{color: gl.color}}>
                          · {gl.title}
                        </span>
                      )}
                      {gamificationEnabled && sk && (
                        <span className="font-bold" style={{color: sk.color}}>
                          · {sk.name}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(h)}
                    aria-label="ویرایش عادت"
                    className="h-8 w-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteHabit(h.id)}
                    aria-label="حذف عادت"
                    className="h-8 w-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <HabitEditorModal
        open={modalOpen}
        editingHabit={editingHabit}
        skills={skills}
        goals={goals}
        gamificationEnabled={gamificationEnabled}
        onClose={() => setModalOpen(false)}
        onSave={onSaveHabit}
      />
    </div>
  );

  if (!collapsible) {
    return body;
  }

  return (
    <section className="app-card overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full p-3.5 flex items-center justify-between gap-2 text-right cursor-pointer hover:bg-[var(--bg-glass-control)]/40 transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Zap className="h-4 w-4 shrink-0 text-[var(--accent)]" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs sm:text-sm font-black text-[var(--text-primary)]">
                مدیریت عادت‌های لحظه‌ای (+/-)
              </span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md glass-inset text-[var(--text-muted)] tabular-nums">
                {formatDigits(habits.length, num)}
              </span>
            </div>
            <p className="text-[10.5px] text-[var(--text-muted)] truncate">
              عادت‌های تکرارشونده مثبت، منفی یا دوقطبی برای تب امروز
            </p>
          </div>
        </div>
        <ChevronDown
          className={`h-4 w-4 text-[var(--text-muted)] shrink-0 transition-transform duration-200 ${
            expanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{height: 0, opacity: 0}}
            animate={{height: 'auto', opacity: 1}}
            exit={{height: 0, opacity: 0}}
            transition={{duration: 0.18}}
            className="overflow-hidden"
          >
            <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[var(--border-subtle)]">
              {body}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
