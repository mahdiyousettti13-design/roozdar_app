import React, {useEffect} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {ArrowLeft, Check, Coins, Lock, Repeat, Sparkles, Sun, X} from 'lucide-react';
import {DayRecord, NumeralSystem, RoutineItem} from '../types';
import {formatDigits, formatShortPersianDate} from '../lib/jalali';
import {getActiveRoutinesForDate} from '../lib/stats';
import {isRoutineCompletedLocked, isTaskCompletedLocked} from '../lib/gamification';
import {registerBackHandler} from '../lib/native';

interface MorningRecapModalProps {
  open: boolean;
  yesterdayKey: string;
  yesterdayRecord: DayRecord | undefined;
  routines: RoutineItem[];
  num: NumeralSystem;
  onToggleYesterdayTask: (taskId: string) => void;
  onCarryYesterdayTaskToToday: (taskId: string) => void;
  onCarryAllIncompleteToToday: () => void;
  onToggleYesterdayRoutine: (routineId: string) => void;
  onSettleYesterdayPending?: () => void;
  onStartNewDay: () => void;
}

export const MorningRecapModal: React.FC<MorningRecapModalProps> = ({
  open,
  yesterdayKey,
  yesterdayRecord,
  routines,
  num,
  onToggleYesterdayTask,
  onCarryYesterdayTaskToToday,
  onCarryAllIncompleteToToday,
  onToggleYesterdayRoutine,
  onSettleYesterdayPending,
  onStartNewDay,
}) => {
  useEffect(() => {
    if (!open) return;
    return registerBackHandler(() => {
      onStartNewDay();
      return true;
    });
  }, [open, onStartNewDay]);

  if (typeof document === 'undefined' || !yesterdayRecord) return null;

  const activeYesterdayRoutines = getActiveRoutinesForDate(yesterdayKey, routines);
  const unfinishedTasksCount = yesterdayRecord.tasks.filter(
    (t) => !t.completed && !t.carriedOverToTomorrow
  ).length;
  const dateLabel = formatShortPersianDate(yesterdayKey, num);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          className="fixed inset-0 z-[80] bg-black/70 flex items-end sm:items-center justify-center p-4"
        >
          <motion.div
            initial={{opacity: 0, y: 26, scale: 0.96}}
            animate={{opacity: 1, y: 0, scale: 1}}
            exit={{opacity: 0, y: 20, scale: 0.96}}
            transition={{duration: 0.2}}
            className="w-full max-w-md max-h-[86dvh] flex flex-col app-card-strong rounded-3xl overflow-hidden"
          >
            {/* Header */}
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2 min-w-0">
                <Sun className="h-5 w-5 text-[var(--accent)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-black text-[var(--text-primary)] leading-snug">
                    ثبت کارهای فراموش‌شده دیشب
                  </h2>
                  <p className="text-[11.5px] text-[var(--text-muted)] leading-relaxed mt-0.5">
                    دیشب ({dateLabel}) کدام‌ها را انجام دادی ولی یادت رفت تیک بزنی؟
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onStartNewDay}
                aria-label="بستن و شروع روز جدید"
                className="h-8 w-8 rounded-xl glass-inset flex items-center justify-center text-[var(--text-muted)] shrink-0 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
              {yesterdayRecord.tasks.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[var(--text-secondary)]">
                      کارهای دیروز ({formatDigits(yesterdayRecord.tasks.length, num)})
                    </span>
                    {unfinishedTasksCount > 1 && (
                      <button
                        type="button"
                        onClick={onCarryAllIncompleteToToday}
                        className="text-[11px] font-bold text-[var(--accent)] hover:underline cursor-pointer"
                      >
                        انتقال همه باقیمانده‌ها به امروز
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    {yesterdayRecord.tasks.map((task) => {
                      const done = task.completed;
                      const locked = done && isTaskCompletedLocked(yesterdayRecord, task.id);
                      const carried = Boolean(task.carriedOverToTomorrow);
                      return (
                        <div
                          key={task.id}
                          className={`p-2.5 app-control glass-inset flex items-center justify-between gap-2 transition-opacity ${
                            done ? 'opacity-65' : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onToggleYesterdayTask(task.id)}
                            className="flex-1 min-w-0 flex items-center gap-2.5 text-right cursor-pointer"
                          >
                            <span
                              className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                done
                                  ? 'bg-emerald-500 border-emerald-500 text-white'
                                  : 'border-[var(--border-strong)] bg-transparent'
                              }`}
                            >
                              {done && <Check className="h-3.5 w-3.5 stroke-[2.8]" />}
                            </span>
                            <span
                              className={`text-xs sm:text-[13px] font-bold truncate ${
                                done
                                  ? 'line-through text-[var(--text-muted)]'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {task.title}
                            </span>
                          </button>

                          {locked && (
                            <span
                              title="قفل‌شده با گزارش شبانه دیشب"
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-500/12 border border-amber-500/25 text-amber-600 dark:text-amber-300 text-[10px] font-black shrink-0"
                            >
                              <Lock className="h-2.5 w-2.5 shrink-0" />
                              <span>قفل</span>
                            </span>
                          )}

                          {!done && (
                            <button
                              type="button"
                              disabled={carried}
                              onClick={() => onCarryYesterdayTaskToToday(task.id)}
                              className={`h-7 px-2 rounded-lg text-[10.5px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                                carried
                                  ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                                  : 'glass-inset border border-[var(--border-subtle)] text-[var(--accent)] hover:border-[var(--accent)]'
                              }`}
                            >
                              {carried ? (
                                <>
                                  <Check className="h-3 w-3" />
                                  <span>منتقل شد</span>
                                </>
                              ) : (
                                <>
                                  <ArrowLeft className="h-3 w-3" />
                                  <span>به امروز</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeYesterdayRoutines.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--text-secondary)]">
                    <Repeat className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span>روتین‌های دیروز</span>
                  </div>

                  <div className="space-y-1.5">
                    {activeYesterdayRoutines.map((routine) => {
                      const done = Boolean(yesterdayRecord.routineCompletions?.[routine.id]);
                      const locked =
                        done && isRoutineCompletedLocked(yesterdayRecord, routine.id);
                      return (
                        <button
                          key={routine.id}
                          type="button"
                          onClick={() => onToggleYesterdayRoutine(routine.id)}
                          className={`w-full p-2.5 app-control glass-inset flex items-center justify-between gap-2.5 text-right cursor-pointer transition-opacity ${
                            done ? 'opacity-65' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                done
                                  ? 'bg-emerald-500 border-emerald-500 text-white'
                                  : 'border-[var(--border-strong)] bg-transparent'
                              }`}
                            >
                              {done && <Check className="h-3.5 w-3.5 stroke-[2.8]" />}
                            </span>
                            <span
                              className={`text-xs sm:text-[13px] font-bold truncate ${
                                done
                                  ? 'line-through text-[var(--text-muted)]'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {routine.title}
                            </span>
                          </span>
                          {locked && (
                            <span
                              title="قفل‌شده با گزارش شبانه دیشب"
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-500/12 border border-amber-500/25 text-amber-600 dark:text-amber-300 text-[10px] font-black shrink-0"
                            >
                              <Lock className="h-2.5 w-2.5 shrink-0" />
                              <span>قفل</span>
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-[var(--border-subtle)] space-y-2">
              {(yesterdayRecord.pendingCoins ?? 0) > 0 && (
                <div className="p-2.5 rounded-xl bg-amber-500/12 border border-amber-500/30 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0 text-[11px] font-bold text-amber-600 dark:text-amber-300">
                    <Coins className="h-4 w-4 shrink-0" />
                    <span className="truncate tabular-nums">
                      {formatDigits(
                        `${yesterdayRecord.pendingCoins} سکه بلوکه‌شده دیشب آماده تسویه است`,
                        num
                      )}
                    </span>
                  </div>
                  {onSettleYesterdayPending && (
                    <button
                      type="button"
                      onClick={onSettleYesterdayPending}
                      className="h-7 px-2.5 rounded-lg bg-amber-500 text-white text-[10.5px] font-extrabold shrink-0 cursor-pointer hover:bg-amber-600 transition-colors"
                    >
                      تسویه فوری
                    </button>
                  )}
                </div>
              )}
              <p className="text-[10.5px] text-[var(--text-muted)] text-center">
                تیک زدن کارهای دیروز استریک را حفظ می‌کند و با «شروع روز جدید» سکه‌های باقی‌مانده تسویه می‌شوند.
              </p>
              <button
                type="button"
                onClick={onStartNewDay}
                className="w-full min-h-[44px] app-control btn-accent-grad font-extrabold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                <span>شروع روز جدید</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
