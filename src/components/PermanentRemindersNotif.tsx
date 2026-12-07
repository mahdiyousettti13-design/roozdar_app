import React, {useMemo} from 'react';
import {Clock} from 'lucide-react';
import {
  CountdownItem,
  CustomReminderItem,
  DayRecord,
  NumeralSystem,
  PermanentNotifMode,
  RoutineItem,
  WorkoutPlanItem,
  getScheduleReminders,
  resolveCountdownNotifMode,
} from '../types';
import {
  diffDateKeysInDays,
  formatDigits,
  formatNotifyLeadTime,
  formatScheduleLabel,
} from '../lib/jalali';
import {getActiveRoutinesForDate} from '../lib/stats';
import {getActiveWorkoutsForDate} from '../lib/workouts';
import {AppIcon} from '../lib/icons';

interface PermanentRemindersNotifProps {
  todayKey: string;
  record: DayRecord;
  routines: RoutineItem[];
  workouts?: WorkoutPlanItem[];
  countdowns: CountdownItem[];
  customReminders?: CustomReminderItem[];
  permanentNotifMode: PermanentNotifMode;
  numeralSystem: NumeralSystem;
}

interface ConsolidatedReminderEntry {
  id: string;
  kind: 'task' | 'routine' | 'workout' | 'countdown' | 'custom';
  title: string;
  subtitle: string;
  badgeText: string;
  accentColor?: string;
  iconName?: CountdownItem['icon'];
}

/**
 * Single permanent, non-dismissible, non-swipeable notification card at the top of the app.
 * Consolidates active in-app reminders (scheduled task/routine/workout reminders + active event countdowns
 * + custom reminder rules configured for 'in_app' or 'both') into one unified notification motif.
 */
export const PermanentRemindersNotif: React.FC<PermanentRemindersNotifProps> = React.memo(
  ({
    todayKey,
    record,
    routines,
    workouts = [],
    countdowns,
    customReminders = [],
    permanentNotifMode,
    numeralSystem: num,
  }) => {
    const entries = useMemo<ConsolidatedReminderEntry[]>(() => {
      const list: ConsolidatedReminderEntry[] = [];
      const includeGlobalInApp =
        permanentNotifMode === 'in_app' || permanentNotifMode === 'both';

      // 1. Today's incomplete tasks with active reminders (when in_app or both is selected)
      if (includeGlobalInApp) {
        for (const task of record.tasks) {
          if (task.completed) continue;
          if (!task.schedule || task.schedule.mode === 'none' || !task.schedule.notifyEnabled) continue;
          const schedLabel = formatScheduleLabel(task.schedule, num);
          if (!schedLabel) continue;
          const reminders = getScheduleReminders(task.schedule);
          const leadText =
            reminders.length > 1
              ? formatDigits(`${reminders.length} یادآور`, num)
              : formatNotifyLeadTime(reminders[0] ?? 0, num);

          list.push({
            id: `task_${task.id}`,
            kind: 'task',
            title: task.title,
            subtitle: schedLabel,
            badgeText: leadText,
          });
        }

        // 2. Today's incomplete active routines with active reminders
        const activeRoutines = getActiveRoutinesForDate(todayKey, routines);
        for (const routine of activeRoutines) {
          if (record.routineCompletions?.[routine.id]) continue;
          if (!routine.schedule || routine.schedule.mode === 'none' || !routine.schedule.notifyEnabled) continue;
          const schedLabel = formatScheduleLabel(routine.schedule, num);
          if (!schedLabel) continue;
          const reminders = getScheduleReminders(routine.schedule);
          const leadText =
            reminders.length > 1
              ? formatDigits(`${reminders.length} یادآور`, num)
              : formatNotifyLeadTime(reminders[0] ?? 0, num);

          list.push({
            id: `routine_${routine.id}`,
            kind: 'routine',
            title: routine.title,
            subtitle: `روتین · ${schedLabel}`,
            badgeText: leadText,
          });
        }

        // 2b. Today's incomplete active workouts with active reminders
        const activeWorkouts = getActiveWorkoutsForDate(todayKey, workouts);
        for (const workout of activeWorkouts) {
          if (record.workoutCompletions?.[workout.id]) continue;
          if (!workout.schedule || workout.schedule.mode === 'none' || !workout.schedule.notifyEnabled) continue;
          const schedLabel = formatScheduleLabel(workout.schedule, num);
          if (!schedLabel) continue;
          const reminders = getScheduleReminders(workout.schedule);
          const leadText =
            reminders.length > 1
              ? formatDigits(`${reminders.length} یادآور`, num)
              : formatNotifyLeadTime(reminders[0] ?? 0, num);

          list.push({
            id: `workout_${workout.id}`,
            kind: 'workout',
            title: workout.title,
            subtitle: `ورزش · ${schedLabel}`,
            badgeText: leadText,
            accentColor: workout.color,
            iconName: workout.icon,
          });
        }
      }

      // 3. Active countdowns / event reminders configured for 'in_app' or 'both'
      const visibleCountdowns = countdowns
        .filter((c) => {
          const mode = resolveCountdownNotifMode(c, permanentNotifMode);
          return mode === 'in_app' || mode === 'both';
        })
        .map((c) => ({...c, daysLeft: diffDateKeysInDays(todayKey, c.targetDateKey)}))
        .sort((a, b) => a.daysLeft - b.daysLeft);

      for (const cd of visibleCountdowns) {
        const badgeText =
          cd.daysLeft === 0
            ? 'امروز!'
            : cd.daysLeft > 0
            ? formatDigits(`${cd.daysLeft} روز مانده`, num)
            : formatDigits(`${Math.abs(cd.daysLeft)} روز گذشته`, num);

        list.push({
          id: `cd_${cd.id}`,
          kind: 'countdown',
          title: cd.title,
          subtitle: 'یادآور رویداد',
          badgeText,
          accentColor: cd.color,
          iconName: cd.icon,
        });
      }

      // 4. Custom Reminders configured for 'in_app' or 'both'
      for (const cr of customReminders) {
        if (!cr.active) continue;
        if (cr.permanentMode !== 'in_app' && cr.permanentMode !== 'both') continue;

        let badgeText = cr.timedNotifyEnabled && cr.time ? formatDigits(cr.time, num) : 'دائمی';
        if (cr.targetDateKey) {
          const daysLeft = diffDateKeysInDays(todayKey, cr.targetDateKey);
          if (cr.activateDaysBefore !== undefined) {
            if (daysLeft < 0 || daysLeft > cr.activateDaysBefore) continue;
          }
          badgeText =
            daysLeft === 0
              ? 'امروز!'
              : daysLeft > 0
              ? formatDigits(`${daysLeft} روز مانده`, num)
              : formatDigits(`${Math.abs(daysLeft)} روز گذشته`, num);
        }

        const customMsg = cr.customText.trim();
        list.push({
          id: `cr_${cr.id}`,
          kind: 'custom',
          title: cr.title,
          subtitle: customMsg || 'یادآوری شخصی',
          badgeText,
        });
      }

      return list;
    }, [
      record.tasks,
      record.routineCompletions,
      record.workoutCompletions,
      todayKey,
      routines,
      workouts,
      countdowns,
      customReminders,
      permanentNotifMode,
      num,
    ]);

    if (entries.length === 0) return null;

    return (
      <div
        role="region"
        aria-label="یادآوری‌های فعال"
        data-no-swipe="true"
        className="relative z-20 mb-2.5 select-none"
      >
        <div
          className="w-full app-card border rounded-xl px-2.5 py-0.5"
          style={{
            borderColor: 'var(--border-strong)',
          }}
        >
          {/* Unified Single-Box Vertical Reminders List */}
          <div className="divide-y divide-[var(--border-subtle)] max-h-36 overflow-y-auto">
            {entries.map((item) => (
              <div
                key={item.id}
                className="py-1 flex items-center justify-between gap-2 text-[11.5px]"
              >
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  {(item.kind === 'countdown' || item.kind === 'workout') && item.iconName ? (
                    <AppIcon
                      name={item.iconName}
                      className="h-3.5 w-3.5 shrink-0"
                      style={{color: item.accentColor || 'var(--accent)'}}
                    />
                  ) : (
                    <Clock className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                  )}

                  <span className="font-bold text-[var(--text-primary)] truncate">
                    {item.title}
                  </span>
                </div>

                <span
                  className="text-[10px] font-extrabold tabular-nums shrink-0"
                  style={{color: item.accentColor || 'var(--accent)'}}
                >
                  {item.badgeText}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }
);

PermanentRemindersNotif.displayName = 'PermanentRemindersNotif';
