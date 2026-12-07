import React, {useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  Bell,
  BookmarkPlus,
  Check,
  Clock,
  Flame,
  GripVertical,
  ListChecks,
  Lock,
  Pencil,
  Plus,
  Repeat,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppSettings,
  ChelleItem,
  DIFFICULTY_META,
  DayRecord,
  FutureDayPlan,
  GoalItem,
  MentalResistance,
  PRIORITY_META,
  RESISTANCE_META,
  RoutineItem,
  SkillItem,
  Subtask,
  TaskDifficulty,
  TaskItem,
  TaskPreset,
  TaskPriority,
  TaskSchedule,
  WorkoutPlanItem,
  createDefaultSchedule,
  getScheduleReminders,
} from '../types';
import {
  formatDigits,
  formatMiniPersianDate,
  formatNotifyLeadTime,
  formatScheduleLabel,
  formatWeekday,
  shiftDateKey,
} from '../lib/jalali';
import {
  isSubtaskCompletedLocked,
  isTaskCompletedLocked,
} from '../lib/gamification';
import {AppIcon} from '../lib/icons';
import {triggerHaptic} from '../lib/feedback';
import {registerBackHandler} from '../lib/native';
import {ScheduleEditor} from './ScheduleEditor';
import {computeChelleStatus, getActiveChellesForDate} from '../lib/chelle';
import {getActiveRoutinesForDate} from '../lib/stats';
import {getActiveWorkoutsForDate} from '../lib/workouts';
import type {PlanningCoreSubTab} from './PlanningCoreModal';
import {VirtualWindowList} from './VirtualList';

interface PlanPageProps {
  isActive?: boolean;
  todayKey: string;
  initialTasks: TaskItem[];
  isEditingExisting: boolean;
  settings: AppSettings;
  skills: SkillItem[];
  goals: GoalItem[];
  routines?: RoutineItem[];
  chelles?: ChelleItem[];
  workouts?: WorkoutPlanItem[];
  futureDayPlans?: Record<string, FutureDayPlan>;
  days: Record<string, DayRecord>;
  presets: TaskPreset[];
  onSavePlan: (tasks: TaskItem[], targetDateKey?: string) => void;
  onAcceptFuturePlanTasks?: (dateKey: string, taskIds: string[]) => void;
  onOpenHubSubTab?: (subTab: PlanningCoreSubTab) => void;
  forcedTourPanel?: {panel: string; token: number};
  onNotifyToast: (
    title: string,
    message?: string,
    type?: 'success' | 'info' | 'warning' | 'error'
  ) => void;
}

const EMPTY_TASKS: TaskItem[] = [];
const PRIORITY_ORDER: TaskPriority[] = ['urgent_important', 'urgent', 'important', 'normal'];
const DIFFICULTY_ORDER: TaskDifficulty[] = ['easy', 'medium', 'hard'];
const RESISTANCE_ORDER: MentalResistance[] = ['none', 'medium', 'high'];

interface TaskDetailsPanelProps {
  priority: TaskPriority;
  skillId?: string;
  goalId?: string;
  difficulty: TaskDifficulty;
  resistance: MentalResistance;
  skills: SkillItem[];
  goals: GoalItem[];
  settings: AppSettings;
  rewardLocked?: boolean;
  onChange: (patch: {
    priority?: TaskPriority;
    skillId?: string;
    goalId?: string;
    difficulty?: TaskDifficulty;
    resistance?: MentalResistance;
  }) => void;
}

const TaskDetailsPanel: React.FC<TaskDetailsPanelProps> = ({
  priority,
  skillId,
  goalId,
  difficulty,
  resistance,
  skills,
  goals,
  settings,
  rewardLocked = false,
  onChange,
}) => {
  const selectableGoals = goals.filter((g) => g.status === 'active' || g.id === goalId);

  return (
    <div className="p-3 app-control glass-inset space-y-3">
      {/* 1. 4-Level Eisenhower Priority in ONE Single Row (Red, Orange, Yellow, Green) */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-bold text-[var(--text-secondary)]">
          اولویت (ماتریس آیزنهاور)
        </div>
        <div className="grid grid-cols-4 gap-1">
          {PRIORITY_ORDER.map((pKey) => {
            const meta = PRIORITY_META[pKey];
            const active = priority === pKey;
            return (
              <button
                key={pKey}
                type="button"
                onClick={() => onChange({priority: pKey})}
                className="min-h-[34px] px-1 py-1 app-control text-[10.5px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer border"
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
          })}
        </div>
      </div>

      {/* 2. Difficulty & Mental Resistance (Green / Yellow / Red) + Standalone Reward Calculation */}
      {settings.gamificationEnabled && (
        <>
          {rewardLocked && (
            <div className="px-2.5 py-1.5 rounded-xl bg-amber-500/12 border border-amber-500/25 flex items-center gap-1.5 text-[10.5px] font-bold text-amber-600 dark:text-amber-300">
              <Lock className="h-3 w-3 shrink-0" />
              <span>پس از گزارش شبانه، سختی، مقاومت و مهارت این کار قفل شده‌اند.</span>
            </div>
          )}

          <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
            <div className="text-[11px] font-bold text-[var(--text-secondary)]">درجه سختی</div>
            <div className="grid grid-cols-3 gap-1.5">
              {DIFFICULTY_ORDER.map((dKey) => {
                const active = difficulty === dKey;
                const color =
                  dKey === 'easy' ? '#10b981' : dKey === 'medium' ? '#eab308' : '#ef4444';
                const bg =
                  dKey === 'easy'
                    ? 'rgba(16, 185, 129, 0.16)'
                    : dKey === 'medium'
                    ? 'rgba(234, 179, 8, 0.16)'
                    : 'rgba(239, 68, 68, 0.16)';
                return (
                  <button
                    key={dKey}
                    type="button"
                    disabled={rewardLocked}
                    onClick={() => onChange({difficulty: dKey})}
                    className="min-h-[34px] text-xs font-bold app-control border cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: active ? bg : 'transparent',
                      borderColor: active ? color : 'var(--border-subtle)',
                      color: active ? color : 'var(--text-secondary)',
                    }}
                  >
                    {DIFFICULTY_META[dKey].label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
            <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--text-secondary)]">
              <Flame className="h-3.5 w-3.5 text-amber-500" />
              <span>مقاومت ذهنی / ترس شروع</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {RESISTANCE_ORDER.map((rKey) => {
                const active = resistance === rKey;
                const color =
                  rKey === 'none' ? '#10b981' : rKey === 'medium' ? '#eab308' : '#ef4444';
                const bg =
                  rKey === 'none'
                    ? 'rgba(16, 185, 129, 0.16)'
                    : rKey === 'medium'
                    ? 'rgba(234, 179, 8, 0.16)'
                    : 'rgba(239, 68, 68, 0.16)';
                return (
                  <button
                    key={rKey}
                    type="button"
                    disabled={rewardLocked}
                    onClick={() => onChange({resistance: rKey})}
                    className="min-h-[34px] text-xs font-bold app-control border cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: active ? bg : 'transparent',
                      borderColor: active ? color : 'var(--border-subtle)',
                      color: active ? color : 'var(--text-secondary)',
                    }}
                  >
                    {RESISTANCE_META[rKey].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Skill Selector (At bottom before Goal) */}
          <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
            <div className="text-[11px] font-bold text-[var(--text-secondary)]">
              اتصال به مهارت شخصی (اختیاری)
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                disabled={rewardLocked}
                onClick={() => onChange({skillId: undefined})}
                className={`min-h-[32px] px-2.5 py-1 app-control text-[11px] font-bold cursor-pointer border transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                  !skillId
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                }`}
              >
                بدون مهارت
              </button>
              {skills.map((sk) => {
                const active = skillId === sk.id;
                return (
                  <button
                    key={sk.id}
                    type="button"
                    disabled={rewardLocked}
                    onClick={() => onChange({skillId: sk.id})}
                    className="min-h-[32px] px-2.5 py-1 app-control text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer border transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: active ? `${sk.color}22` : 'transparent',
                      borderColor: active ? sk.color : 'var(--border-subtle)',
                      color: active ? sk.color : 'var(--text-secondary)',
                    }}
                  >
                    <AppIcon name={sk.icon} className="h-3 w-3 shrink-0" />
                    <span>{sk.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* 4. Optional Goal Linker (Always at very bottom) */}
      <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
        <div className="text-[11px] font-bold text-[var(--text-secondary)]">
          اتصال به هدف (اختیاری)
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onChange({goalId: undefined})}
            className={`min-h-[32px] px-2.5 py-1 app-control text-[11px] font-bold cursor-pointer border transition-all ${
              !goalId
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
            }`}
          >
            بدون هدف
          </button>
          {selectableGoals.map((gl) => {
            const active = goalId === gl.id;
            return (
              <button
                key={gl.id}
                type="button"
                onClick={() => onChange({goalId: gl.id})}
                className="min-h-[32px] px-2.5 py-1 app-control text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer border transition-all"
                style={{
                  backgroundColor: active ? `${gl.color}22` : 'transparent',
                  borderColor: active ? gl.color : 'var(--border-subtle)',
                  color: active ? gl.color : 'var(--text-secondary)',
                }}
              >
                <AppIcon name={gl.icon} className="h-3 w-3 shrink-0" />
                <span className="truncate max-w-[140px]">{gl.title}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface DraggablePlanRowProps {
  task: TaskItem;
  index: number;
  settings: AppSettings;
  skills: SkillItem[];
  goals: GoalItem[];
  isDragging: boolean;
  dragOffsetY: number;
  registerRowEl: (id: string, el: HTMLDivElement | null) => void;
  onHandlePointerDown: (e: React.PointerEvent<HTMLButtonElement>, id: string) => void;
  onHandlePointerMove: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onHandlePointerEnd: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onUpdate: (updated: TaskItem) => void;
  onDelete: (id: string) => void;
  isTaskLocked?: boolean;
  lockedSubtaskIds?: string[];
}

const DraggablePlanRow: React.FC<DraggablePlanRowProps> = React.memo(({
  task,
  index,
  settings,
  skills,
  goals,
  isDragging,
  dragOffsetY,
  registerRowEl,
  onHandlePointerDown,
  onHandlePointerMove,
  onHandlePointerEnd,
  onUpdate,
  onDelete,
  isTaskLocked = false,
  lockedSubtaskIds = [],
}) => {
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(task.title);
  const [openSection, setOpenSection] = useState<'subtasks' | 'schedule' | 'details' | null>(
    task.subtasks.length > 0 ? 'subtasks' : null
  );
  const showSubtasks = openSection === 'subtasks';
  const showSchedule = openSection === 'schedule';
  const showDetails = openSection === 'details';
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [editingSubTitle, setEditingSubTitle] = useState('');

  const num = settings.numeralSystem;
  const scheduleLabel = formatScheduleLabel(task.schedule, num);
  const reminders = getScheduleReminders(task.schedule);
  const priority = task.priority ?? 'normal';
  const priorityMeta = PRIORITY_META[priority];
  const difficulty = task.difficulty ?? 'medium';
  const resistance = task.resistance ?? 'none';
  const linkedSkill = skills.find((s) => s.id === task.skillId);
  const linkedGoal = goals.find((g) => g.id === task.goalId);

  const commitTitle = () => {
    const trimmed = titleDraft.trim();
    if (trimmed) {
      onUpdate({...task, title: trimmed});
    } else {
      setTitleDraft(task.title);
    }
    setEditingTitle(false);
  };

  const addSubtask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSubtaskTitle.trim();
    if (!trimmed) return;
    const sub: Subtask = {
      id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: trimmed,
      completed: false,
    };
    onUpdate({...task, subtasks: [...task.subtasks, sub]});
    setNewSubtaskTitle('');
  };

  const commitSubtaskEdit = (subId: string) => {
    const trimmed = editingSubTitle.trim();
    if (trimmed) {
      onUpdate({
        ...task,
        subtasks: task.subtasks.map((s) => (s.id === subId ? {...s, title: trimmed} : s)),
      });
    }
    setEditingSubId(null);
  };

  const deleteSubtask = (subId: string) => {
    onUpdate({
      ...task,
      subtasks: task.subtasks.filter((s) => s.id !== subId),
    });
  };

  const hasMeta =
    task.completed ||
    priority !== 'normal' ||
    Boolean(linkedGoal) ||
    Boolean(scheduleLabel) ||
    task.subtasks.length > 0 ||
    (settings.gamificationEnabled && (Boolean(linkedSkill) || resistance !== 'none'));

  return (
    <div
      ref={(el) => registerRowEl(task.id, el)}
      className={`app-card px-3.5 py-3 ${
        isDragging ? 'relative z-40 border-[var(--accent)]' : 'hover:border-[var(--border-strong)]'
      }`}
      style={
        isDragging
          ? {
              transform: `translate3d(0, ${dragOffsetY}px, 0) scale(1.02)`,
              boxShadow:
                '0 20px 40px -12px var(--accent-glow), 0 0 0 1.5px var(--accent), inset 0 1px 0 var(--glass-highlight)',
              transition: 'box-shadow 140ms ease, border-color 140ms ease',
              willChange: 'transform',
            }
          : undefined
      }
    >
      <div className="space-y-2.5">
        {/* Top Row: Touch-Native Drag Handle + Circular Index + Title */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onPointerDown={(e) => onHandlePointerDown(e, task.id)}
            onPointerMove={onHandlePointerMove}
            onPointerUp={onHandlePointerEnd}
            onPointerCancel={onHandlePointerEnd}
            aria-label="جابه‌جایی با کشیدن"
            style={{touchAction: 'none'}}
            className={`touch-none select-none h-10 w-8 -mr-1.5 flex items-center justify-center rounded-xl transition-colors shrink-0 ${
              isDragging
                ? 'text-[var(--accent)] bg-[var(--accent-soft)] cursor-grabbing'
                : 'text-[var(--text-muted)] hover:text-[var(--accent)] cursor-grab'
            }`}
          >
            <GripVertical className="h-5 w-5 pointer-events-none" />
          </button>

          {/* Circular Numeric Index Badge — Optically Centered */}
          <span
            className="h-7 w-7 rounded-full flex items-center justify-center text-xs font-extrabold tabular-nums leading-none shrink-0"
            style={{
              background: priority !== 'normal' ? priorityMeta.color : 'var(--accent-grad)',
              color: '#ffffff',
              boxShadow: '0 5px 12px -4px var(--accent-glow)',
            }}
          >
            <span className="translate-y-[0.5px]">{formatDigits(index + 1, num)}</span>
          </span>

          {/* Title / Inline Edit */}
          <div className="flex-1 min-w-0">
            {editingTitle ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitTitle();
                    if (e.key === 'Escape') {
                      setTitleDraft(task.title);
                      setEditingTitle(false);
                    }
                  }}
                  onBlur={commitTitle}
                  className="w-full min-h-[38px] px-3 app-control border border-[var(--accent)] glass-inset text-[15px] font-semibold text-[var(--text-primary)] focus:outline-none"
                  autoFocus
                />
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={commitTitle}
                  className="h-9 w-9 flex items-center justify-center app-control btn-accent-grad cursor-pointer shrink-0"
                  aria-label="ثبت عنوان"
                >
                  <Check className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="space-y-0.5">
                <p
                  className={`text-[15px] font-bold leading-snug break-words ${
                    task.completed
                      ? 'line-through text-[var(--text-muted)]'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {task.title}
                </p>

                {hasMeta && (
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] text-[var(--text-muted)]">
                    {task.completed && (
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                        انجام شده
                      </span>
                    )}
                    {isTaskLocked && (
                      <span
                        title="پس از ثبت گزارش شبانه قفل شده است"
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-500/12 border border-amber-500/25 text-amber-600 dark:text-amber-300 text-[10px] font-black leading-none"
                      >
                        <Lock className="h-2.5 w-2.5 shrink-0" />
                        <span>قفل شبانه</span>
                      </span>
                    )}
                    {priority !== 'normal' && (
                      <span
                        className="inline-flex items-center gap-1 font-bold"
                        style={{color: priorityMeta.color}}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{backgroundColor: priorityMeta.color}}
                        />
                        {priorityMeta.shortLabel}
                      </span>
                    )}
                    {linkedGoal && (
                      <span
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10.5px] font-bold leading-none"
                        style={{
                          backgroundColor: `${linkedGoal.color}18`,
                          borderColor: `${linkedGoal.color}40`,
                          color: linkedGoal.color,
                        }}
                      >
                        <AppIcon name={linkedGoal.icon} className="h-2.5 w-2.5 shrink-0" />
                        <span className="truncate max-w-[130px]">{linkedGoal.title}</span>
                      </span>
                    )}
                    {settings.gamificationEnabled && linkedSkill && (
                      <span
                        className="inline-flex items-center gap-1 font-bold"
                        style={{color: linkedSkill.color}}
                      >
                        <AppIcon name={linkedSkill.icon} className="h-3 w-3" />
                        {linkedSkill.name}
                      </span>
                    )}
                    {settings.gamificationEnabled && resistance !== 'none' && (
                      <span className="inline-flex items-center gap-0.5 font-bold text-amber-500">
                        <Flame className="h-3 w-3" />
                        {RESISTANCE_META[resistance].shortLabel}
                      </span>
                    )}
                    {scheduleLabel && (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="h-3.5 w-3.5 text-[var(--accent)]" />
                        {scheduleLabel}
                      </span>
                    )}
                    {scheduleLabel && task.schedule.notifyEnabled && (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Bell className="h-3.5 w-3.5 text-[var(--accent)]" />
                        {reminders.length > 1
                          ? formatDigits(`${reminders.length} یادآور`, num)
                          : formatNotifyLeadTime(reminders[0], num)}
                      </span>
                    )}
                    {task.subtasks.length > 0 && (
                      <span className="tabular-nums font-medium">
                        {formatDigits(`${task.subtasks.length} زیرمجموعه`, num)}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Single Unified Mobile Action Row: Subtasks + Schedule + Details + Edit + Delete */}
        <div className="flex items-center justify-between gap-1 pt-2 border-t border-[var(--border-subtle)]">
          <div className="flex items-center gap-1 min-w-0 overflow-x-auto">
            <button
              type="button"
              onClick={() => setOpenSection((prev) => (prev === 'subtasks' ? null : 'subtasks'))}
              className="h-9 px-2 app-control text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap shrink-0"
              style={
                showSubtasks
                  ? {backgroundColor: 'var(--accent-soft)', color: 'var(--accent)'}
                  : {color: 'var(--text-secondary)', backgroundColor: 'var(--bg-glass-control)'}
              }
            >
              <ListChecks className="h-3.5 w-3.5 shrink-0" />
              <span>زیرمجموعه</span>
            </button>

            <button
              type="button"
              onClick={() => setOpenSection((prev) => (prev === 'schedule' ? null : 'schedule'))}
              className="h-9 px-2 app-control text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap shrink-0"
              style={
                showSchedule
                  ? {backgroundColor: 'var(--accent-soft)', color: 'var(--accent)'}
                  : {color: 'var(--text-secondary)', backgroundColor: 'var(--bg-glass-control)'}
              }
            >
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>زمان</span>
            </button>

            <button
              type="button"
              onClick={() => setOpenSection((prev) => (prev === 'details' ? null : 'details'))}
              className="h-9 px-2 app-control text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap shrink-0"
              style={
                showDetails
                  ? {backgroundColor: 'var(--accent-soft)', color: 'var(--accent)'}
                  : {color: 'var(--text-secondary)', backgroundColor: 'var(--bg-glass-control)'}
              }
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
              <span>جزئیات</span>
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={isTaskLocked}
              title={
                isTaskLocked
                  ? 'عنوان کار انجام‌شده پس از گزارش شبانه قفل است'
                  : 'ویرایش عنوان کار'
              }
              onClick={() => {
                setTitleDraft(task.title);
                setEditingTitle(true);
              }}
              aria-label="ویرایش کار"
              className="h-9 w-9 flex items-center justify-center app-control glass-inset text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer transition-colors disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={isTaskLocked}
              title={
                isTaskLocked
                  ? 'این کار پس از گزارش شبانه قفل شده و قابل حذف نیست'
                  : 'حذف کار'
              }
              onClick={() => onDelete(task.id)}
              aria-label="حذف کار"
              className="h-9 w-9 flex items-center justify-center app-control glass-inset text-[var(--text-secondary)] hover:text-rose-500 hover:border-rose-500/40 cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {isTaskLocked ? (
                <Lock className="h-3.5 w-3.5 text-amber-500" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Details Section (Priority, Skill, Difficulty, Resistance) */}
        {showDetails && (
          <div className="pt-1">
            <TaskDetailsPanel
              priority={priority}
              skillId={task.skillId}
              goalId={task.goalId}
              difficulty={difficulty}
              resistance={resistance}
              skills={skills}
              goals={goals}
              settings={settings}
              rewardLocked={isTaskLocked}
              onChange={(patch) => onUpdate({...task, ...patch})}
            />
          </div>
        )}

        {/* Recessed Subtasks Section */}
        {showSubtasks && (
          <div className="pt-1">
            <div className="p-3 app-control glass-inset space-y-2">
              {task.subtasks.length > 0 && (
                <ul className="space-y-1.5">
                  {task.subtasks.map((sub, subIdx) => {
                    const subLocked =
                      sub.completed &&
                      Boolean(isTaskLocked || lockedSubtaskIds.includes(sub.id));
                    return (
                      <li
                        key={sub.id}
                        className="flex items-center justify-between gap-2 py-1 border-b border-[var(--border-subtle)] last:border-b-0"
                      >
                        {editingSubId === sub.id ? (
                          <div className="flex-1 flex items-center gap-1.5">
                            <input
                              type="text"
                              value={editingSubTitle}
                              onChange={(e) => setEditingSubTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitSubtaskEdit(sub.id);
                                if (e.key === 'Escape') setEditingSubId(null);
                              }}
                              onBlur={() => commitSubtaskEdit(sub.id)}
                              className="flex-1 min-h-[36px] px-2.5 app-control bg-[var(--bg-surface)] border border-[var(--accent)] text-xs text-[var(--text-primary)]"
                              autoFocus
                            />
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <span className="text-xs font-bold text-[var(--accent)] tabular-nums shrink-0">
                              {formatDigits(`${index + 1}.${subIdx + 1}`, num)}
                            </span>
                            <span
                              className={`text-[13.5px] truncate font-medium ${
                                sub.completed
                                  ? 'line-through text-[var(--text-muted)]'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {sub.title}
                            </span>
                            {subLocked && (
                              <Lock
                                className="h-3 w-3 text-amber-500 shrink-0"
                                aria-label="قفل شبانه"
                              />
                            )}
                          </div>
                        )}
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={subLocked}
                            title={
                              subLocked
                                ? 'زیرمجموعه انجام‌شده پس از گزارش شبانه قفل است'
                                : 'ویرایش زیرمجموعه'
                            }
                            onClick={() => {
                              setEditingSubId(sub.id);
                              setEditingSubTitle(sub.title);
                            }}
                            aria-label="ویرایش زیرمجموعه"
                            className="h-8 w-8 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={subLocked}
                            title={
                              subLocked
                                ? 'زیرمجموعه انجام‌شده پس از گزارش شبانه قفل است'
                                : 'حذف زیرمجموعه'
                            }
                            onClick={() => deleteSubtask(sub.id)}
                            aria-label="حذف زیرمجموعه"
                            className="h-8 w-8 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-rose-500 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              <form onSubmit={addSubtask} className="flex items-center gap-2 pt-0.5">
                <input
                  type="text"
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  placeholder="افزودن زیرمجموعه جدید..."
                  className="flex-1 min-h-[40px] px-3 app-control bg-[var(--bg-surface)]/80 border border-[var(--border-strong)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="submit"
                  disabled={!newSubtaskTitle.trim()}
                  className="h-10 px-3 app-control btn-accent-grad text-xs font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>افزودن</span>
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Schedule & Multiple Reminders Editor */}
        {showSchedule && (
          <ScheduleEditor
            schedule={task.schedule}
            numeralSystem={num}
            dayStartHour={settings.dayStartHour}
            onChange={(nextSchedule) => onUpdate({...task, schedule: nextSchedule})}
          />
        )}
      </div>
    </div>
  );
});

export const PlanPage: React.FC<PlanPageProps> = React.memo(({
  isActive = true,
  todayKey,
  initialTasks,
  isEditingExisting,
  settings,
  skills,
  goals,
  routines = [],
  chelles = [],
  workouts = [],
  futureDayPlans = {},
  days,
  presets,
  onSavePlan,
  onAcceptFuturePlanTasks,
  onOpenHubSubTab,
  forcedTourPanel,
  onNotifyToast,
}) => {
  const openCoreSubTab = (subTab: PlanningCoreSubTab) => {
    onOpenHubSubTab?.(subTab);
  };

  const [selectedDayOffset, setSelectedDayOffset] = useState<0 | 1>(0);
  const tomorrowKey = shiftDateKey(todayKey, 1);
  const selectedDateKey = selectedDayOffset === 0 ? todayKey : tomorrowKey;
  const selectedDayTasks =
    selectedDayOffset === 0 ? initialTasks : (days[tomorrowKey]?.tasks ?? EMPTY_TASKS);
  const [draftTasks, setDraftTasks] = useState<TaskItem[]>(selectedDayTasks);
  const [newTitle, setNewTitle] = useState('');
  const taskInputRef = useRef<HTMLInputElement | null>(null);

  // Optional mutually-exclusive collapsible composer sections: Subtasks, Schedule (Time), Details
  const [composerOpenSection, setComposerOpenSection] = useState<
    'subtasks' | 'schedule' | 'details' | null
  >(null);
  const composerShowSubtasks = composerOpenSection === 'subtasks';
  const composerShowSchedule = composerOpenSection === 'schedule';
  const composerShowDetails = composerOpenSection === 'details';

  useEffect(() => {
    if (!forcedTourPanel) return;
    if (forcedTourPanel.panel === 'daily_tomorrow') {
      setSelectedDayOffset(1);
      setComposerOpenSection(null);
    } else if (forcedTourPanel.panel === 'daily_subtasks') {
      setSelectedDayOffset(0);
      setComposerOpenSection('subtasks');
    } else if (forcedTourPanel.panel === 'daily_schedule') {
      setSelectedDayOffset(0);
      setComposerOpenSection('schedule');
    } else if (forcedTourPanel.panel === 'daily_details') {
      setSelectedDayOffset(0);
      setComposerOpenSection('details');
    } else {
      setSelectedDayOffset(0);
      setComposerOpenSection(null);
    }
  }, [forcedTourPanel?.token, forcedTourPanel?.panel]);

  const [newSubtasks, setNewSubtasks] = useState<Subtask[]>([]);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [newSchedule, setNewSchedule] = useState<TaskSchedule>(() =>
    createDefaultSchedule(settings.defaultNotifyMinutes)
  );
  const [newPriority, setNewPriority] = useState<TaskPriority>('normal');
  const [newSkillId, setNewSkillId] = useState<string | undefined>(undefined);
  const [newGoalId, setNewGoalId] = useState<string | undefined>(undefined);
  const [newDifficulty, setNewDifficulty] = useState<TaskDifficulty>('medium');
  const [newResistance, setNewResistance] = useState<MentalResistance>('none');

  const addComposerSubtask = () => {
    const trimmed = newSubtaskTitle.trim();
    if (!trimmed) return;
    const nextSub: Subtask = {
      id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: trimmed,
      completed: false,
    };
    setNewSubtasks((prev) => [...prev, nextSub]);
    setNewSubtaskTitle('');
  };

  const removeComposerSubtask = (subId: string) => {
    setNewSubtasks((prev) => prev.filter((s) => s.id !== subId));
  };

  // Quick Preset Picker Modal
  const [presetModalOpen, setPresetModalOpen] = useState(false);

  useEffect(() => {
    if (!isActive || !presetModalOpen) return;
    return registerBackHandler(() => {
      setPresetModalOpen(false);
      return true;
    });
  }, [isActive, presetModalOpen]);

  // Custom Pointer-Capture Drag-and-Drop Reorder State
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState<number>(0);

  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const tasksRef = useRef<TaskItem[]>(draftTasks);
  const dragSessionRef = useRef<{
    id: string;
    pointerId: number;
    anchorY: number;
    lastSwapAt: number;
  } | null>(null);

  useEffect(() => {
    tasksRef.current = draftTasks;
  }, [draftTasks]);

  useEffect(() => {
    setDraftTasks((prev) => (prev === selectedDayTasks ? prev : selectedDayTasks));
  }, [selectedDayTasks, selectedDateKey]);

  const registerRowEl = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) {
      rowRefs.current.set(id, el);
    } else {
      rowRefs.current.delete(id);
    }
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>, id: string) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic events
      }
      dragSessionRef.current = {
        id,
        pointerId: e.pointerId,
        anchorY: e.clientY,
        lastSwapAt: 0,
      };
      setDraggingId(id);
      setDragOffsetY(0);
      triggerHaptic(10, settings.hapticsEnabled);
    },
    [settings.hapticsEnabled]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      const session = dragSessionRef.current;
      if (!session || session.pointerId !== e.pointerId) return;
      e.preventDefault();

      const offsetY = e.clientY - session.anchorY;
      setDragOffsetY(offsetY);

      const now = performance.now();
      if (now - session.lastSwapAt < 75) return;

      const list = tasksRef.current;
      const curIndex = list.findIndex((t) => t.id === session.id);
      if (curIndex === -1) return;

      const curEl = rowRefs.current.get(session.id);
      if (!curEl) return;
      const curRect = curEl.getBoundingClientRect();
      const curCenterY = curRect.top + curRect.height / 2;

      // Moving UP
      if (offsetY < 0 && curIndex > 0) {
        const prevTask = list[curIndex - 1];
        const prevEl = rowRefs.current.get(prevTask.id);
        if (prevEl) {
          const prevRect = prevEl.getBoundingClientRect();
          const prevMidY = prevRect.top + prevRect.height / 2;
          if (curCenterY < prevMidY) {
            const gap = 10;
            const shift = prevRect.height + gap;
            const nextList = [...list];
            [nextList[curIndex - 1], nextList[curIndex]] = [
              nextList[curIndex],
              nextList[curIndex - 1],
            ];
            tasksRef.current = nextList;
            session.anchorY -= shift;
            session.lastSwapAt = now;
            setDraftTasks(nextList);
            setDragOffsetY(e.clientY - session.anchorY);
            triggerHaptic(8, settings.hapticsEnabled);
            return;
          }
        }
      }

      // Moving DOWN
      if (offsetY > 0 && curIndex < list.length - 1) {
        const nextTask = list[curIndex + 1];
        const nextEl = rowRefs.current.get(nextTask.id);
        if (nextEl) {
          const nextRect = nextEl.getBoundingClientRect();
          const nextMidY = nextRect.top + nextRect.height / 2;
          if (curCenterY > nextMidY) {
            const gap = 10;
            const shift = nextRect.height + gap;
            const nextList = [...list];
            [nextList[curIndex], nextList[curIndex + 1]] = [
              nextList[curIndex + 1],
              nextList[curIndex],
            ];
            tasksRef.current = nextList;
            session.anchorY += shift;
            session.lastSwapAt = now;
            setDraftTasks(nextList);
            setDragOffsetY(e.clientY - session.anchorY);
            triggerHaptic(8, settings.hapticsEnabled);
          }
        }
      }
    },
    [settings.hapticsEnabled]
  );

  const handlePointerEnd = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    dragSessionRef.current = null;
    setDraggingId(null);
    setDragOffsetY(0);
  }, []);

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;

    const pendingSub = newSubtaskTitle.trim();
    const finalSubtasks: Subtask[] = pendingSub
      ? [
          ...newSubtasks,
          {
            id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            title: pendingSub,
            completed: false,
          },
        ]
      : newSubtasks;

    const item: TaskItem = {
      id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: trimmed,
      completed: false,
      subtasks: finalSubtasks,
      schedule: newSchedule,
      createdAt: Date.now(),
      priority: newPriority,
      skillId: newSkillId,
      goalId: newGoalId,
      difficulty: newDifficulty,
      resistance: newResistance,
    };
    setDraftTasks((prev) => [...prev, item]);
    setNewTitle('');
    setNewSubtasks([]);
    setNewSubtaskTitle('');
    setNewSchedule(createDefaultSchedule(settings.defaultNotifyMinutes));
    setNewPriority('normal');
    setNewSkillId(undefined);
    setNewGoalId(undefined);
    setNewDifficulty('medium');
    setNewResistance('none');
    setComposerOpenSection(null);
  };

  const handleAddFromPreset = (preset: TaskPreset) => {
    const item: TaskItem = {
      id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: preset.title,
      completed: false,
      subtasks: preset.subtasks.map((st, i) => ({
        id: `sub_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
        title: st,
        completed: false,
      })),
      schedule: {
        ...createDefaultSchedule(settings.defaultNotifyMinutes),
        ...preset.schedule,
        reminders: getScheduleReminders(preset.schedule),
      },
      createdAt: Date.now(),
      priority: preset.priority,
      skillId: preset.skillId,
      goalId: preset.goalId,
      difficulty: preset.difficulty,
      resistance: preset.resistance,
    };
    setDraftTasks((prev) => [...prev, item]);
    triggerHaptic(12, settings.hapticsEnabled);
    setPresetModalOpen(false);
  };

  const handleUpdate = useCallback((updated: TaskItem) => {
    setDraftTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  }, []);

  const handleDelete = useCallback((id: string) => {
    setDraftTasks((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const getDraftTaskKey = useCallback((task: TaskItem) => task.id, []);

  const renderDraftTask = useCallback(
    (task: TaskItem, idx: number) => {
      const selectedRecord = days[selectedDateKey];
      const locked = task.completed && isTaskCompletedLocked(selectedRecord, task.id);
      const mergedLockedSubIds = task.subtasks
        .filter((sub) => isSubtaskCompletedLocked(selectedRecord, task.id, sub.id))
        .map((sub) => sub.id);
      return (
        <DraggablePlanRow
          task={task}
          index={idx}
          settings={settings}
          skills={skills}
          goals={goals}
          isDragging={draggingId === task.id}
          dragOffsetY={draggingId === task.id ? dragOffsetY : 0}
          registerRowEl={registerRowEl}
          onHandlePointerDown={handlePointerDown}
          onHandlePointerMove={handlePointerMove}
          onHandlePointerEnd={handlePointerEnd}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
          isTaskLocked={locked}
          lockedSubtaskIds={mergedLockedSubIds}
        />
      );
    },
    [
      days,
      selectedDateKey,
      settings,
      skills,
      goals,
      draggingId,
      dragOffsetY,
      registerRowEl,
      handlePointerDown,
      handlePointerMove,
      handlePointerEnd,
      handleUpdate,
      handleDelete,
    ]
  );

  const num = settings.numeralSystem;
  const todayDayMonth = formatDigits(
    `${formatWeekday(todayKey)} ${formatMiniPersianDate(todayKey, num)}`,
    num
  );
  const tomorrowDayMonth = formatDigits(
    `${formatWeekday(tomorrowKey)} ${formatMiniPersianDate(tomorrowKey, num)}`,
    num
  );
  const todayTasksCount = initialTasks.length;
  const tomorrowTasksCount = days[tomorrowKey]?.tasks.length ?? 0;

  return (
    <div className="space-y-3.5 pb-36">
      {/* Compact Today / Tomorrow Tabs Directly at Top (no outer card, no year) */}
      <div data-tour="plan-date-header">
        <div data-tour="plan-today-tomorrow-switch" className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setSelectedDayOffset(0)}
            className={`min-h-[42px] px-2 py-2 app-control text-[10.5px] sm:text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer transition-all ${
              selectedDayOffset === 0
                ? 'btn-accent-grad !text-white border border-transparent shadow-sm'
                : 'bg-[var(--bg-card)]/85 border border-[var(--border-subtle)] text-[var(--text-primary)]'
            }`}
          >
            <span className="truncate">برنامه امروز | {todayDayMonth}</span>
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums leading-none shrink-0 ${
                selectedDayOffset === 0
                  ? 'bg-white/20 text-white'
                  : 'bg-[var(--bg-surface)]/80 text-[var(--text-secondary)]'
              }`}
            >
              {formatDigits(todayTasksCount, num)}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedDayOffset(1)}
            className={`min-h-[42px] px-2 py-2 app-control text-[10.5px] sm:text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer transition-all ${
              selectedDayOffset === 1
                ? 'btn-accent-grad !text-white border border-transparent shadow-sm'
                : 'bg-[var(--bg-card)]/85 border border-[var(--border-subtle)] text-[var(--text-primary)]'
            }`}
          >
            <span className="truncate">برنامه فردا | {tomorrowDayMonth}</span>
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums leading-none shrink-0 ${
                selectedDayOffset === 1
                  ? 'bg-white/20 text-white'
                  : tomorrowTasksCount > 0
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--bg-surface)]/80 text-[var(--text-secondary)]'
              }`}
            >
              {formatDigits(tomorrowTasksCount, num)}
            </span>
          </button>
        </div>
      </div>

      {/* Clean Mobile Task Composer + Quick Presets + 3 Action Buttons (Subtasks, Time, Details) */}
      <section
        data-tour="plan-add-task"
        className="app-card p-3.5 space-y-2.5 border-[1.5px]"
        style={{
          background: 'linear-gradient(155deg, var(--accent-soft), var(--bg-glass))',
          borderColor: 'color-mix(in srgb, var(--accent) 42%, transparent)',
          boxShadow: '0 12px 28px -18px var(--accent-glow)',
        }}
      >
        <form onSubmit={handleAddTask} className="space-y-2.5">
          <div className="flex items-center gap-2">
            <input
              ref={taskInputRef}
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="عنوان کار امروزت را بنویس..."
              className="flex-1 min-h-[44px] px-3.5 app-control glass-inset text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-all"
            />
            <button
              type="submit"
              disabled={!newTitle.trim()}
              aria-label="افزودن کار به لیست"
              className="h-[44px] px-4 app-control btn-accent-grad font-bold text-sm flex items-center gap-1.5 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>افزودن</span>
            </button>
          </div>

          {/* Action Buttons inside New Task Composer: قالب آماده، زیرمجموعه، زمان، جزئیات */}
          <div className="flex items-center justify-between gap-1.5 pt-1">
            <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto">
              <button
                type="button"
                data-tour="plan-presets"
                onClick={() => setPresetModalOpen(true)}
                className="h-9 px-2.5 app-control btn-accent-grad text-[11px] font-bold !text-white inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <BookmarkPlus className="h-3.5 w-3.5 text-white shrink-0" />
                <span className="text-white">قالب آماده</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setComposerOpenSection((prev) => (prev === 'subtasks' ? null : 'subtasks'))
                }
                className="h-9 px-2.5 app-control text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0"
                style={
                  composerShowSubtasks
                    ? {backgroundColor: 'var(--accent-soft)', color: 'var(--accent)'}
                    : {color: 'var(--text-secondary)', backgroundColor: 'var(--bg-glass-control)'}
                }
              >
                <ListChecks className="h-3.5 w-3.5 shrink-0" />
                <span>زیرمجموعه</span>
                {newSubtasks.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-md bg-[var(--accent)]/15 text-[10px] font-black tabular-nums">
                    {formatDigits(newSubtasks.length, num)}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  setComposerOpenSection((prev) => (prev === 'schedule' ? null : 'schedule'))
                }
                className="h-9 px-2.5 app-control text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0"
                style={
                  composerShowSchedule
                    ? {backgroundColor: 'var(--accent-soft)', color: 'var(--accent)'}
                    : {color: 'var(--text-secondary)', backgroundColor: 'var(--bg-glass-control)'}
                }
              >
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>زمان</span>
                {newSchedule.mode !== 'none' && (
                  <span className="text-[10px] font-extrabold opacity-90">
                    ({formatScheduleLabel(newSchedule, num)})
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  setComposerOpenSection((prev) => (prev === 'details' ? null : 'details'))
                }
                className="h-9 px-2.5 app-control text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0"
                style={
                  composerShowDetails
                    ? {backgroundColor: 'var(--accent-soft)', color: 'var(--accent)'}
                    : {color: 'var(--text-secondary)', backgroundColor: 'var(--bg-glass-control)'}
                }
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                <span>جزئیات</span>
              </button>
            </div>
          </div>

          {/* Collapsible Composer Subtasks Panel */}
          {composerShowSubtasks && (
            <div data-tour="plan-subtasks-panel" className="pt-1">
              <div className="p-3 app-control glass-inset space-y-2">
                {newSubtasks.length > 0 && (
                  <ul className="space-y-1.5">
                    {newSubtasks.map((sub, subIdx) => (
                      <li
                        key={sub.id}
                        className="flex items-center justify-between gap-2 py-1 border-b border-[var(--border-subtle)] last:border-b-0"
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className="text-xs font-bold text-[var(--accent)] tabular-nums shrink-0">
                            {formatDigits(`${subIdx + 1}.`, num)}
                          </span>
                          <span className="text-[13.5px] truncate font-medium text-[var(--text-primary)]">
                            {sub.title}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeComposerSubtask(sub.id)}
                          aria-label="حذف زیرمجموعه"
                          className="h-7 w-7 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-rose-500 cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="flex items-center gap-2 pt-0.5">
                  <input
                    type="text"
                    value={newSubtaskTitle}
                    onChange={(e) => setNewSubtaskTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addComposerSubtask();
                      }
                    }}
                    placeholder="افزودن زیرمجموعه برای این کار..."
                    className="flex-1 min-h-[38px] px-3 app-control bg-[var(--bg-surface)]/80 border border-[var(--border-strong)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="button"
                    onClick={addComposerSubtask}
                    disabled={!newSubtaskTitle.trim()}
                    className="h-[38px] px-3 app-control btn-accent-grad text-xs font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>ثبت</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Collapsible Composer Schedule / Time Panel */}
          {composerShowSchedule && (
            <div data-tour="plan-schedule-panel">
              <ScheduleEditor
                schedule={newSchedule}
                numeralSystem={num}
                dayStartHour={settings.dayStartHour}
                onChange={setNewSchedule}
              />
            </div>
          )}

          {/* Collapsible Composer Details Panel */}
          {composerShowDetails && (
            <div data-tour="plan-details-panel">
              <TaskDetailsPanel
                priority={newPriority}
                skillId={newSkillId}
                goalId={newGoalId}
                difficulty={newDifficulty}
                resistance={newResistance}
                skills={skills}
                goals={goals}
                settings={settings}
                onChange={(patch) => {
                  if (patch.priority !== undefined) setNewPriority(patch.priority);
                  if ('skillId' in patch) setNewSkillId(patch.skillId);
                  if ('goalId' in patch) setNewGoalId(patch.goalId);
                  if (patch.difficulty !== undefined) setNewDifficulty(patch.difficulty);
                  if (patch.resistance !== undefined) setNewResistance(patch.resistance);
                }}
              />
            </div>
          )}
        </form>
      </section>

      {/* Future monthly note / suggested tasks preview & quick import for selected day */}
      {(() => {
        const dayPlan = futureDayPlans[selectedDateKey];
        if (!dayPlan) return null;
        const pendingSuggested = dayPlan.suggestedTasks.filter((t) => !t.accepted);
        if (!dayPlan.note.trim() && pendingSuggested.length === 0) return null;

        return (
          <section className="app-card px-3.5 py-2.5 space-y-2 border border-sky-500/30">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black text-sky-600 dark:text-sky-400">
                برنامه و یادداشت پیشنهادی ثبت‌شده برای این روز
              </span>
              {pendingSuggested.length > 0 && onAcceptFuturePlanTasks && (
                <button
                  type="button"
                  onClick={() =>
                    onAcceptFuturePlanTasks(
                      selectedDateKey,
                      pendingSuggested.map((t) => t.id)
                    )
                  }
                  className="min-h-[30px] px-2.5 app-control btn-accent-grad text-[10.5px] font-extrabold !text-white cursor-pointer"
                >
                  افزودن همه به برنامه ({formatDigits(pendingSuggested.length, num)})
                </button>
              )}
            </div>
            {dayPlan.note.trim() && (
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed whitespace-pre-wrap">
                {dayPlan.note}
              </p>
            )}
            {pendingSuggested.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {pendingSuggested.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onAcceptFuturePlanTasks?.(selectedDateKey, [st.id])}
                    className="min-h-[30px] px-2.5 py-1 app-control glass-inset border border-[var(--border-subtle)] hover:border-[var(--accent)] text-[11px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="h-3 w-3 text-[var(--accent)]" />
                    <span>{st.title}</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        );
      })()}

      {/* Compact read-only preview of automatic daily programs (active Chelles + Routines + Workouts for selected day) */}
      {(() => {
        const activePlanChelles = getActiveChellesForDate(selectedDateKey, chelles);
        const activePlanRoutines = getActiveRoutinesForDate(selectedDateKey, routines);
        const activePlanWorkouts = getActiveWorkoutsForDate(selectedDateKey, workouts);
        const totalAutoCount =
          activePlanChelles.length + activePlanRoutines.length + activePlanWorkouts.length;
        if (totalAutoCount === 0) return null;

        return (
          <section className="app-card px-3.5 py-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Repeat className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                <span className="text-[11px] font-black text-[var(--text-primary)] truncate">
                  برنامه‌های خودکار این روز
                </span>
                <span className="text-[10px] font-bold text-[var(--text-muted)] tabular-nums shrink-0">
                  ({formatDigits(totalAutoCount, num)})
                </span>
              </div>
              {onOpenHubSubTab && (
                <div className="flex items-center gap-1.5 shrink-0 text-[11px] font-bold whitespace-nowrap">
                  {activePlanChelles.length > 0 && (
                    <button
                      type="button"
                      onClick={() => openCoreSubTab('chelle')}
                      className="text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                    >
                      چله‌ها
                    </button>
                  )}
                  {activePlanRoutines.length > 0 && (
                    <button
                      type="button"
                      onClick={() => openCoreSubTab('routines')}
                      className="text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                    >
                      روتین‌ها
                    </button>
                  )}
                  {activePlanWorkouts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => openCoreSubTab('workouts')}
                      className="text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      برنامه ورزشی
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="divide-y divide-[var(--border-subtle)]/70">
              {activePlanChelles.map((ch) => {
                const st = computeChelleStatus(ch, todayKey);
                const targetDays = ch.targetDays || 40;
                const dayNum =
                  selectedDayOffset === 0
                    ? st.activeDayNumber
                    : Math.min(
                        targetDays,
                        st.doneToday ? st.currentStreak + 1 : st.activeDayNumber + 1
                      );
                return (
                  <div
                    key={`ch_${ch.id}`}
                    className="flex items-center justify-between gap-2 py-1.5 first:pt-0.5 last:pb-0.5"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {ch.title}
                      </span>
                      <span
                        className="text-[var(--border-strong)] text-xs font-normal leading-none select-none shrink-0"
                        aria-hidden="true"
                      >
                        |
                      </span>
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-[10px] font-black leading-none whitespace-nowrap shrink-0">
                        چله
                      </span>
                    </div>
                    <span className="text-[10px] font-extrabold text-[var(--text-muted)] tabular-nums whitespace-nowrap shrink-0">
                      {formatDigits(`روز ${dayNum} از ${targetDays}`, num)}
                    </span>
                  </div>
                );
              })}

              {activePlanRoutines.map((rt) => {
                const schedText = formatScheduleLabel(rt.schedule, num);
                return (
                  <div
                    key={`rt_${rt.id}`}
                    className="flex items-center justify-between gap-2 py-1.5 first:pt-0.5 last:pb-0.5"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {rt.title}
                      </span>
                      <span
                        className="text-[var(--border-strong)] text-xs font-normal leading-none select-none shrink-0"
                        aria-hidden="true"
                      >
                        |
                      </span>
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-[10px] font-black leading-none whitespace-nowrap shrink-0">
                        روتین
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-[var(--text-muted)] tabular-nums whitespace-nowrap shrink-0">
                      {schedText || (rt.frequency === 'daily' ? 'روزانه' : 'هفتگی')}
                    </span>
                  </div>
                );
              })}

              {activePlanWorkouts.map((wk) => {
                const schedText = formatScheduleLabel(wk.schedule, num);
                return (
                  <div
                    key={`wk_${wk.id}`}
                    className="flex items-center justify-between gap-2 py-1.5 first:pt-0.5 last:pb-0.5"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {wk.title}
                      </span>
                      <span
                        className="text-[var(--border-strong)] text-xs font-normal leading-none select-none shrink-0"
                        aria-hidden="true"
                      >
                        |
                      </span>
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-[10px] font-black leading-none whitespace-nowrap shrink-0">
                        ورزش
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-[var(--text-muted)] tabular-nums whitespace-nowrap shrink-0">
                      {schedText ||
                        (wk.durationMinutes
                          ? formatDigits(`${wk.durationMinutes} دقیقه`, num)
                          : wk.category)}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })()}

      {/* Smooth Touch-Native Draggable Tasks List */}
      <section data-tour="plan-tasks-area" className="space-y-2.5">
        {draftTasks.length === 0 ? (
          <div className="app-card p-7 text-center space-y-3.5">
            <ListChecks className="mx-auto h-9 w-9 text-[var(--accent)]" />
            <div className="space-y-1">
              <h2 className="text-base font-extrabold text-[var(--text-primary)]">
                هنوز کاری برای امروز ننوشته‌ای
              </h2>
              <p className="text-xs text-[var(--text-muted)] max-w-xs mx-auto leading-relaxed">
                اولین کار امروزت را بنویس تا مسیر روزت مشخص شود و با انجامش XP و سکه بگیری.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                taskInputRef.current?.scrollIntoView({
                  behavior: settings.performanceMode ? 'auto' : 'smooth',
                  block: 'center',
                });
                taskInputRef.current?.focus();
              }}
              className="min-h-[42px] px-5 app-control btn-accent-grad font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>افزودن اولین کار</span>
            </button>
          </div>
        ) : draggingId !== null ? (
          <div className="space-y-2.5 select-none">
            {draftTasks.map((task, idx) => (
              <React.Fragment key={task.id}>{renderDraftTask(task, idx)}</React.Fragment>
            ))}
          </div>
        ) : (
          <VirtualWindowList
            items={draftTasks}
            itemKey={getDraftTaskKey}
            renderItem={renderDraftTask}
            estimateSize={134}
            gap={10}
            virtualizeThreshold={16}
          />
        )}
      </section>

      {/* Floating Mobile Save CTA anchored cleanly above BottomNav */}
      <div className="fixed bottom-[5.4rem] inset-x-0 z-30 px-4 pointer-events-none transition-all duration-150 hide-on-keyboard">
        <div className="max-w-lg mx-auto pointer-events-auto">
          <button
            type="button"
            data-tour="plan-save-btn"
            onClick={() => onSavePlan(draftTasks, selectedDateKey)}
            className="w-full min-h-[48px] px-5 rounded-2xl btn-accent-grad font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            <span>
              {selectedDayOffset === 1
                ? 'ذخیره برنامه فردا'
                : isEditingExisting
                ? 'ذخیره تغییرات'
                : 'ذخیره و شروع روز'}
            </span>
          </button>
        </div>
      </div>

      {/* Quick Presets Bottom Sheet Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {presetModalOpen && (
              <motion.div
                initial={{opacity: 0}}
                animate={{opacity: 1}}
                exit={{opacity: 0}}
                transition={{duration: 0.16}}
                className="fixed keyboard-safe-overlay z-[70] bg-black/65 flex items-end sm:items-center justify-center p-3 sm:p-4"
                onClick={() => setPresetModalOpen(false)}
              >
                <motion.div
                  initial={{opacity: 0, y: 28, scale: 0.96}}
                  animate={{opacity: 1, y: 0, scale: 1}}
                  exit={{opacity: 0, y: 24, scale: 0.96}}
                  transition={{type: 'spring', stiffness: 360, damping: 30}}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-md keyboard-safe-sheet overflow-y-auto app-card-strong rounded-3xl p-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-black text-[var(--text-primary)]">
                        قالب‌های آماده (Quick Presets)
                      </h3>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        با یک کلیک به برنامه اضافه می‌شود
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPresetModalOpen(false);
                          openCoreSubTab('presets');
                        }}
                        className="min-h-[34px] px-2.5 app-control glass-inset text-[11px] font-bold text-[var(--accent)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>ساخت / ویرایش</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPresetModalOpen(false)}
                        aria-label="بستن"
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center app-control glass-inset text-[var(--text-muted)] cursor-pointer"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>
                  </div>

                  {presets.length === 0 ? (
                    <div className="text-center py-6 space-y-2.5">
                      <p className="text-xs text-[var(--text-muted)]">
                        هنوز قالبی ثبت نشده است.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setPresetModalOpen(false);
                          openCoreSubTab('presets');
                        }}
                        className="min-h-[38px] px-4 app-control btn-accent-grad text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="h-4 w-4" />
                        <span>ساخت اولین قالب آماده</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {presets.map((preset) => {
                        const pMeta = PRIORITY_META[preset.priority ?? 'normal'];
                        const sk = skills.find((s) => s.id === preset.skillId);
                        const gl = goals.find((g) => g.id === preset.goalId);
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleAddFromPreset(preset)}
                            className="w-full text-right p-3.5 app-control glass-inset hover:border-[var(--accent)] transition-all flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="text-sm font-bold text-[var(--text-primary)] break-words">
                                {preset.title}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                                <span style={{color: pMeta.color}} className="font-bold">
                                  {pMeta.shortLabel}
                                </span>
                                {gl && (
                                  <span
                                    style={{color: gl.color}}
                                    className="inline-flex items-center gap-0.5 font-bold"
                                  >
                                    <AppIcon name={gl.icon} className="h-2.5 w-2.5" />
                                    {gl.title}
                                  </span>
                                )}
                                {settings.gamificationEnabled && sk && (
                                  <span style={{color: sk.color}} className="font-bold">
                                    {sk.name}
                                  </span>
                                )}
                                {preset.subtasks.length > 0 && (
                                  <span className="tabular-nums">
                                    {formatDigits(`${preset.subtasks.length} زیرمجموعه`, num)}
                                  </span>
                                )}
                              </div>
                            </div>
                            <Plus className="h-4 w-4 text-[var(--accent)] shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

    </div>
  );
});

PlanPage.displayName = 'PlanPage';
