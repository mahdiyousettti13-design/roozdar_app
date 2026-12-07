import React from 'react';
import {
  NumeralSystem,
  ScheduleMode,
  TaskSchedule,
  getScheduleReminders,
} from '../types';
import {formatDigits} from '../lib/jalali';
import {TimePicker24} from './TimePicker24';

interface ScheduleEditorProps {
  schedule: TaskSchedule;
  numeralSystem: NumeralSystem;
  onChange: (next: TaskSchedule) => void;
  dayStartHour?: number;
}

const MAX_REMINDERS = 5;

const SIMPLE_REMINDER_OPTIONS: Array<{minutes: number; label: string}> = [
  {minutes: 0, label: 'سر وقت'},
  {minutes: 5, label: '۵ دقیقه قبل'},
  {minutes: 15, label: 'یک ربع قبل'},
  {minutes: 30, label: 'نیم‌ساعت قبل'},
  {minutes: 60, label: 'یک ساعت قبل'},
];

export const ScheduleEditor: React.FC<ScheduleEditorProps> = ({
  schedule,
  numeralSystem,
  onChange,
  dayStartHour = 0,
}) => {
  const reminders = schedule.notifyEnabled ? getScheduleReminders(schedule) : [];

  const commitReminders = (nextList: number[]) => {
    const clean = Array.from(new Set(nextList.filter((m) => m >= 0 && m <= 720)))
      .sort((a, b) => b - a)
      .slice(0, MAX_REMINDERS);

    if (clean.length === 0) {
      onChange({
        ...schedule,
        notifyEnabled: false,
        reminders: [0],
        notifyBeforeMinutes: 0,
      });
      return;
    }

    onChange({
      ...schedule,
      notifyEnabled: true,
      reminders: clean,
      notifyBeforeMinutes: clean[0],
    });
  };

  const toggleReminderMinute = (mins: number) => {
    if (!schedule.notifyEnabled) {
      commitReminders([mins]);
      return;
    }
    if (reminders.includes(mins)) {
      commitReminders(reminders.filter((r) => r !== mins));
    } else {
      if (reminders.length >= MAX_REMINDERS) return;
      commitReminders([...reminders, mins]);
    }
  };

  const setMode = (mode: ScheduleMode) => {
    const wasNone = schedule.mode === 'none';
    if (mode === 'none') {
      onChange({
        ...schedule,
        mode,
        notifyEnabled: false,
      });
      return;
    }

    const baseReminders = wasNone
      ? [0]
      : schedule.notifyEnabled
      ? getScheduleReminders(schedule)
      : [0];

    onChange({
      ...schedule,
      mode,
      startTime: schedule.startTime || '09:00',
      endTime: schedule.endTime || '10:30',
      notifyEnabled: wasNone ? true : schedule.notifyEnabled,
      reminders: baseReminders,
      notifyBeforeMinutes: baseReminders[0] ?? 0,
    });
  };

  return (
    <div className="space-y-3 pt-3 border-t border-[var(--border-subtle)]">
      {/* Mode selector */}
      <div className="grid grid-cols-3 gap-1 p-1 app-control glass-inset">
        {(
          [
            {id: 'none', label: 'بدون زمان'},
            {id: 'exact', label: 'ساعت دقیق'},
            {id: 'range', label: 'بازه زمانی'},
          ] as Array<{id: ScheduleMode; label: string}>
        ).map((opt) => {
          const active = schedule.mode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setMode(opt.id)}
              className={`min-h-[38px] px-2 text-xs font-bold app-control transition-all whitespace-nowrap cursor-pointer ${
                active
                  ? 'btn-accent-grad'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Time inputs + Direct Single-Row Reminder Chips */}
      {schedule.mode !== 'none' && (
        <div className="space-y-2.5">
          <div className={`grid gap-2.5 ${schedule.mode === 'range' ? 'grid-cols-2' : 'grid-cols-1'}`}>
            <TimePicker24
              value={schedule.startTime || '09:00'}
              onChange={(nextVal) => onChange({...schedule, startTime: nextVal})}
              numeralSystem={numeralSystem}
              label={schedule.mode === 'range' ? 'از ساعت' : 'انتخاب ساعت انجام'}
              dayStartHour={dayStartHour}
            />

            {schedule.mode === 'range' && (
              <TimePicker24
                value={schedule.endTime || '10:30'}
                onChange={(nextVal) => onChange({...schedule, endTime: nextVal})}
                numeralSystem={numeralSystem}
                label="تا ساعت"
                dayStartHour={dayStartHour}
              />
            )}
          </div>

          <div className="grid grid-cols-5 gap-1 pt-0.5">
            {SIMPLE_REMINDER_OPTIONS.map((opt) => {
              const active = reminders.includes(opt.minutes);
              const disabled = !active && reminders.length >= MAX_REMINDERS;
              return (
                <button
                  key={opt.minutes}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggleReminderMinute(opt.minutes)}
                  className={`min-h-[34px] px-0.5 sm:px-1.5 py-1 text-[9px] min-[365px]:text-[10px] sm:text-[11px] font-bold app-control inline-flex items-center justify-center text-center transition-all whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    active
                      ? 'btn-accent-grad'
                      : 'bg-[var(--bg-surface)]/80 text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:border-[var(--accent)]'
                  }`}
                >
                  <span>{formatDigits(opt.label, numeralSystem)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

