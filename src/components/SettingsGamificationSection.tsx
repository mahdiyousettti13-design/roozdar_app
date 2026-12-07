import React, {useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  BookmarkPlus,
  Check,
  Pencil,
  Plus,
  Timer,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  AppIconName,
  AppSettings,
  DIFFICULTY_META,
  GamificationState,
  MentalResistance,
  PRIORITY_META,
  RESISTANCE_META,
  SkillItem,
  TaskDifficulty,
  TaskPreset,
  TaskPriority,
  createDefaultSchedule,
} from '../types';
import {formatDigits} from '../lib/jalali';
import {APP_ICON_LIST, AppIcon, COLOR_SWATCHES} from '../lib/icons';
import {registerBackHandler} from '../lib/native';

interface SettingsGamificationSectionProps {
  settings: AppSettings;
  gamification: GamificationState;
  onUpdateSettings: (next: AppSettings) => void;
  onUpdateGamification: (next: GamificationState) => void;
  onNotifyToast: (
    title: string,
    message?: string,
    type?: 'success' | 'info' | 'warning' | 'error'
  ) => void;
  sectionMode?: 'all' | 'skills' | 'gamification' | 'presets' | 'focus';
}

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (val: boolean) => void;
  ariaLabel: string;
}> = ({checked, onChange, ariaLabel}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={() => onChange(!checked)}
    className="relative inline-flex h-7 w-12 items-center rounded-full transition-all shrink-0 cursor-pointer"
    style={{
      background: checked ? 'var(--accent-grad)' : 'var(--border-strong)',
      boxShadow: checked ? '0 6px 14px -4px var(--accent-glow)' : 'none',
    }}
  >
    <span
      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200 ${
        checked ? '-translate-x-1' : '-translate-x-6'
      }`}
    />
  </button>
);

const PRIORITY_KEYS: TaskPriority[] = ['urgent_important', 'urgent', 'important', 'normal'];
const DIFFICULTY_KEYS: TaskDifficulty[] = ['easy', 'medium', 'hard'];
const RESISTANCE_KEYS: MentalResistance[] = ['none', 'medium', 'high'];

export const SettingsGamificationSection: React.FC<SettingsGamificationSectionProps> = ({
  settings,
  gamification,
  onUpdateSettings,
  onUpdateGamification,
  onNotifyToast,
  sectionMode = 'all',
}) => {
  const num = settings.numeralSystem;
  const fc = settings.focusConfig;
  const embedded = sectionMode !== 'all';
  const showGamification = sectionMode === 'all' || sectionMode === 'gamification';
  const showSkills = sectionMode === 'all' || sectionMode === 'skills';
  const showPresets = sectionMode === 'all' || sectionMode === 'presets';
  const showFocus = sectionMode === 'all' || sectionMode === 'focus';

  // Skill Modal State
  const [skillModalOpen, setSkillModalOpen] = useState(false);
  const [editingSkillId, setEditingSkillId] = useState<string | null>(null);
  const [skName, setSkName] = useState('');
  const [skIcon, setSkIcon] = useState<AppIconName>('book');
  const [skColor, setSkColor] = useState(COLOR_SWATCHES[0]);

  // Preset Modal State
  const [presetModalOpen, setPresetModalOpen] = useState(false);
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [prTitle, setPrTitle] = useState('');
  const [prPriority, setPrPriority] = useState<TaskPriority>('normal');
  const [prSkillId, setPrSkillId] = useState<string | undefined>(undefined);
  const [prGoalId, setPrGoalId] = useState<string | undefined>(undefined);
  const [prDifficulty, setPrDifficulty] = useState<TaskDifficulty>('medium');
  const [prResistance, setPrResistance] = useState<MentalResistance>('none');
  const [prSubtasksText, setPrSubtasksText] = useState('');

  useEffect(() => {
    if (!skillModalOpen) return;
    return registerBackHandler(() => {
      setSkillModalOpen(false);
      return true;
    });
  }, [skillModalOpen]);

  useEffect(() => {
    if (!presetModalOpen) return;
    return registerBackHandler(() => {
      setPresetModalOpen(false);
      return true;
    });
  }, [presetModalOpen]);

  const updateFocus = (patch: Partial<AppSettings['focusConfig']>) => {
    onUpdateSettings({
      ...settings,
      focusConfig: {...fc, ...patch},
    });
  };

  // --- Skill Handlers ---
  const openNewSkill = () => {
    setEditingSkillId(null);
    setSkName('');
    setSkIcon('book');
    setSkColor(COLOR_SWATCHES[gamification.skills.length % COLOR_SWATCHES.length]);
    setSkillModalOpen(true);
  };

  const openEditSkill = (sk: SkillItem) => {
    setEditingSkillId(sk.id);
    setSkName(sk.name);
    setSkIcon(sk.icon);
    setSkColor(sk.color);
    setSkillModalOpen(true);
  };

  const saveSkill = (e: React.FormEvent) => {
    e.preventDefault();
    const name = skName.trim();
    if (!name) return;
    if (editingSkillId) {
      onUpdateGamification({
        ...gamification,
        skills: gamification.skills.map((s) =>
          s.id === editingSkillId ? {...s, name, icon: skIcon, color: skColor} : s
        ),
      });
      onNotifyToast('مهارت ویرایش شد.', undefined, 'success');
    } else {
      const next: SkillItem = {
        id: `skill_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name,
        icon: skIcon,
        color: skColor,
        xp: 0,
        completedCount: 0,
      };
      onUpdateGamification({
        ...gamification,
        skills: [...gamification.skills, next],
      });
      onNotifyToast('مهارت جدید اضافه شد.', undefined, 'success');
    }
    setSkillModalOpen(false);
  };

  const deleteSkill = (id: string) => {
    onUpdateGamification({
      ...gamification,
      skills: gamification.skills.filter((s) => s.id !== id),
    });
    onNotifyToast('مهارت حذف شد.', undefined, 'info');
  };

  // --- Preset Handlers ---
  const openNewPreset = () => {
    setEditingPresetId(null);
    setPrTitle('');
    setPrPriority('normal');
    setPrSkillId(undefined);
    setPrGoalId(undefined);
    setPrDifficulty('medium');
    setPrResistance('none');
    setPrSubtasksText('');
    setPresetModalOpen(true);
  };

  const openEditPreset = (p: TaskPreset) => {
    setEditingPresetId(p.id);
    setPrTitle(p.title);
    setPrPriority(p.priority ?? 'normal');
    setPrSkillId(p.skillId);
    setPrGoalId(p.goalId);
    setPrDifficulty(p.difficulty ?? 'medium');
    setPrResistance(p.resistance ?? 'none');
    setPrSubtasksText((p.subtasks ?? []).join('\n'));
    setPresetModalOpen(true);
  };

  const savePreset = (e: React.FormEvent) => {
    e.preventDefault();
    const title = prTitle.trim();
    if (!title) return;
    const subtasks = prSubtasksText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    if (editingPresetId) {
      onUpdateGamification({
        ...gamification,
        presets: gamification.presets.map((p) =>
          p.id === editingPresetId
            ? {
                ...p,
                title,
                priority: prPriority,
                skillId: prSkillId,
                goalId: prGoalId,
                difficulty: prDifficulty,
                resistance: prResistance,
                subtasks,
              }
            : p
        ),
      });
      onNotifyToast('قالب آماده ویرایش شد.', undefined, 'success');
    } else {
      const next: TaskPreset = {
        id: `preset_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title,
        priority: prPriority,
        skillId: prSkillId,
        goalId: prGoalId,
        difficulty: prDifficulty,
        resistance: prResistance,
        schedule: createDefaultSchedule(settings.defaultNotifyMinutes),
        subtasks,
      };
      onUpdateGamification({
        ...gamification,
        presets: [...gamification.presets, next],
      });
      onNotifyToast('قالب آماده جدید ثبت شد.', undefined, 'success');
    }
    setPresetModalOpen(false);
  };

  const deletePreset = (id: string) => {
    onUpdateGamification({
      ...gamification,
      presets: gamification.presets.filter((p) => p.id !== id),
    });
    onNotifyToast('قالب حذف شد.', undefined, 'info');
  };

  const Wrapper: React.ElementType = embedded ? 'div' : 'section';
  const wrapperClass = embedded ? 'space-y-4' : 'app-card p-5 space-y-5';

  return (
    <Wrapper className={wrapperClass}>
      {!embedded && (
        <div className="flex items-start gap-2 border-b border-[var(--border-subtle)] pb-3">
          <Trophy className="h-5 w-5 shrink-0 mt-0.5 text-[var(--accent)]" />
          <div>
            <h2 className="text-base font-extrabold text-[var(--text-primary)]">
              گیمیفیکیشن، مهارت‌ها و ابزارهای تمرکز
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              تنظیم سیستم انگیزشی، مهارت‌های شخصی، قالب‌های آماده و تایمر تمرکز
            </p>
          </div>
        </div>
      )}

      {/* 1. Master Gamification Toggle */}
      {showGamification && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 p-3.5 app-control glass-inset">
            <div>
              <div className="text-sm font-bold text-[var(--text-primary)]">
                حالت گیمیفیکیشن (سطح، XP، سکه و فروشگاه)
              </div>
              <div className="text-xs text-[var(--text-muted)] leading-relaxed">
                در صورت خاموش کردن، تمام المان‌های بازی‌وار مخفی شده و تب سوم به «آمار و ابزارها» تبدیل می‌شود.
              </div>
            </div>
            <ToggleSwitch
              checked={settings.gamificationEnabled}
              onChange={(v) => onUpdateSettings({...settings, gamificationEnabled: v})}
              ariaLabel="حالت گیمیفیکیشن"
            />
          </div>
        </div>
      )}

      {/* 2. Skills Management */}
      {showSkills && (sectionMode === 'skills' || settings.gamificationEnabled) && (
        <div className={`space-y-3 ${sectionMode === 'all' ? 'pt-2 border-t border-[var(--border-subtle)]' : ''}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-[var(--text-primary)]">
              مدیریت مهارت‌های شخصی ({formatDigits(gamification.skills.length, num)})
            </div>
            <button
              type="button"
              data-tour="hub-skills-add-btn"
              onClick={openNewSkill}
              className="h-8 px-3 app-control btn-accent-grad text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>مهارت جدید</span>
            </button>
          </div>

          {gamification.skills.length === 0 ? (
            <div className="p-4 app-control glass-inset text-center space-y-2">
              <p className="text-xs font-bold text-[var(--text-secondary)]">
                هنوز هیچ مهارتی نساخته‌اید
              </p>
              <button
                type="button"
                onClick={openNewSkill}
                className="h-8 px-3.5 app-control btn-accent-grad text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>ساخت اولین مهارت</span>
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              {gamification.skills.map((sk) => (
                <div
                  key={sk.id}
                  className="p-2.5 app-control glass-inset flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <AppIcon name={sk.icon} className="h-4.5 w-4.5 shrink-0" style={{color: sk.color}} />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[var(--text-primary)] truncate">
                        {sk.name}
                      </div>
                      <div className="text-[10.5px] text-[var(--text-muted)] tabular-nums">
                        {formatDigits(`${sk.xp} XP · ${sk.completedCount} کار`, num)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditSkill(sk)}
                      aria-label="ویرایش مهارت"
                      className="h-8 w-8 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSkill(sk.id)}
                      aria-label="حذف مهارت"
                      className="h-8 w-8 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. Quick Presets Management */}
      {showPresets && (
        <div className={`space-y-3 ${sectionMode === 'all' ? 'pt-2 border-t border-[var(--border-subtle)]' : ''}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--text-primary)]">
              <BookmarkPlus className="h-4 w-4 text-[var(--accent)]" />
              <span>مدیریت قالب‌های آماده ({formatDigits(gamification.presets.length, num)})</span>
            </div>
            <button
              type="button"
              onClick={openNewPreset}
              className="h-8 px-3 app-control btn-accent-grad text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>قالب جدید</span>
            </button>
          </div>

          {gamification.presets.length === 0 ? (
            <div className="p-4 app-control glass-inset text-center space-y-2">
              <p className="text-xs font-bold text-[var(--text-secondary)]">
                هنوز هیچ قالب آماده‌ای تعریف نشده است
              </p>
              <button
                type="button"
                onClick={openNewPreset}
                className="h-8 px-3.5 app-control btn-accent-grad text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>ساخت اولین قالب آماده</span>
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              {gamification.presets.map((pr) => (
                <div
                  key={pr.id}
                  className="p-2.5 app-control glass-inset flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                      {pr.title}
                    </div>
                    <div className="text-[10.5px] text-[var(--text-muted)]">
                      {PRIORITY_META[pr.priority ?? 'normal'].shortLabel}
                      {pr.subtasks.length > 0
                        ? formatDigits(` · ${pr.subtasks.length} زیرمجموعه`, num)
                        : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditPreset(pr)}
                      aria-label="ویرایش قالب"
                      className="h-8 w-8 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePreset(pr.id)}
                      aria-label="حذف قالب"
                      className="h-8 w-8 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. Focus Timer Settings */}
      {showFocus && (
        <div className={`space-y-3 ${sectionMode === 'all' ? 'pt-2 border-t border-[var(--border-subtle)]' : 'pt-3 border-t border-[var(--border-subtle)]'}`}>
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--text-primary)]">
            <Timer className="h-4 w-4 text-[var(--accent)]" />
            <span>تنظیمات تایمر تمرکز (پومودورو)</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="p-2.5 app-control glass-inset block space-y-1">
              <span className="text-[11px] font-bold text-[var(--text-secondary)]">
                مدت پومودورو (دقیقه)
              </span>
              <input
                type="number"
                min={5}
                max={90}
                value={fc.pomodoroMinutes}
                onChange={(e) =>
                  updateFocus({pomodoroMinutes: Math.max(5, Math.min(90, Number(e.target.value) || 25))})
                }
                className="w-full h-8 px-2 app-control bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] text-xs font-bold tabular-nums text-[var(--text-primary)]"
                dir="ltr"
              />
            </label>
            <label className="p-2.5 app-control glass-inset block space-y-1">
              <span className="text-[11px] font-bold text-[var(--text-secondary)]">
                مدت استراحت (دقیقه)
              </span>
              <input
                type="number"
                min={1}
                max={30}
                value={fc.breakMinutes}
                onChange={(e) =>
                  updateFocus({breakMinutes: Math.max(1, Math.min(30, Number(e.target.value) || 5))})
                }
                className="w-full h-8 px-2 app-control bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] text-xs font-bold tabular-nums text-[var(--text-primary)]"
                dir="ltr"
              />
            </label>
          </div>
        </div>
      )}

      {/* Portaled Modals for Skill & Preset Editors */}
      {typeof document !== 'undefined' &&
        createPortal(
          <>
            {/* Skill Editor Modal */}
            <AnimatePresence>
              {skillModalOpen && (
                <motion.div
                  initial={{opacity: 0}}
                  animate={{opacity: 1}}
                  exit={{opacity: 0}}
                  className="fixed inset-0 z-[70] bg-black/65 flex items-end sm:items-center justify-center p-4 keyboard-safe-overlay"
                  onClick={() => setSkillModalOpen(false)}
                >
                  <motion.form
                    initial={{opacity: 0, y: 24, scale: 0.96}}
                    animate={{opacity: 1, y: 0, scale: 1}}
                    exit={{opacity: 0, y: 20, scale: 0.96}}
                    onSubmit={saveSkill}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-md max-h-[88dvh] overflow-y-auto app-card-strong rounded-3xl p-5 space-y-4 keyboard-safe-sheet"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                        {editingSkillId ? 'ویرایش مهارت' : 'افزودن مهارت شخصی'}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setSkillModalOpen(false)}
                        className="h-9 w-9 flex items-center justify-center app-control text-[var(--text-muted)] cursor-pointer"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">
                        نام مهارت
                      </span>
                      <input
                        type="text"
                        value={skName}
                        onChange={(e) => setSkName(e.target.value)}
                        placeholder="مثلاً: برنامه‌نویسی، زبان انگلیسی، ورزش..."
                        className="w-full min-h-[42px] px-3 app-control glass-inset text-sm text-[var(--text-primary)]"
                        required
                        autoFocus
                      />
                    </label>

                    <div className="space-y-1.5">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">رنگ</span>
                      <div className="flex flex-wrap gap-2">
                        {COLOR_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setSkColor(hex)}
                            className={`h-8 w-8 rounded-full flex items-center justify-center cursor-pointer border-2 ${
                              skColor === hex ? 'border-white scale-110' : 'border-transparent'
                            }`}
                            style={{backgroundColor: hex}}
                          >
                            {skColor === hex && <Check className="h-3.5 w-3.5 text-white" />}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">آیکون</span>
                      <div className="grid grid-cols-6 gap-1.5">
                        {APP_ICON_LIST.slice(0, 18).map((ic) => (
                          <button
                            key={ic.id}
                            type="button"
                            onClick={() => setSkIcon(ic.id)}
                            className={`h-10 app-control flex items-center justify-center cursor-pointer ${
                              skIcon === ic.id
                                ? 'btn-accent-grad'
                                : 'glass-inset text-[var(--text-secondary)]'
                            }`}
                          >
                            <AppIcon name={ic.id} className="h-4.5 w-4.5" />
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full min-h-[46px] app-control btn-accent-grad font-extrabold text-sm cursor-pointer"
                    >
                      ذخیره مهارت
                    </button>
                  </motion.form>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Quick Preset Editor Modal */}
            <AnimatePresence>
              {presetModalOpen && (
                <motion.div
                  initial={{opacity: 0}}
                  animate={{opacity: 1}}
                  exit={{opacity: 0}}
                  className="fixed inset-0 z-[70] bg-black/65 flex items-end sm:items-center justify-center p-4 keyboard-safe-overlay"
                  onClick={() => setPresetModalOpen(false)}
                >
                  <motion.form
                    initial={{opacity: 0, y: 24, scale: 0.96}}
                    animate={{opacity: 1, y: 0, scale: 1}}
                    exit={{opacity: 0, y: 20, scale: 0.96}}
                    onSubmit={savePreset}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-md max-h-[88dvh] overflow-y-auto app-card-strong rounded-3xl p-5 space-y-4 keyboard-safe-sheet"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                        {editingPresetId ? 'ویرایش قالب آماده' : 'ساخت قالب آماده جدید'}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setPresetModalOpen(false)}
                        className="h-9 w-9 flex items-center justify-center app-control text-[var(--text-muted)] cursor-pointer"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">
                        عنوان کار قالب
                      </span>
                      <input
                        type="text"
                        value={prTitle}
                        onChange={(e) => setPrTitle(e.target.value)}
                        placeholder="مثلاً: مطالعه عمیق ۴۵ دقیقه‌ای"
                        className="w-full min-h-[42px] px-3 app-control glass-inset text-sm text-[var(--text-primary)]"
                        required
                        autoFocus
                      />
                    </label>

                    <div className="space-y-1.5">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">اولویت</span>
                      <div className="grid grid-cols-4 gap-1">
                        {PRIORITY_KEYS.map((pk) => {
                          const meta = PRIORITY_META[pk];
                          const active = prPriority === pk;
                          return (
                            <button
                              key={pk}
                              type="button"
                              onClick={() => setPrPriority(pk)}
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
                        })}
                      </div>
                    </div>

                    {settings.gamificationEnabled && (
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <span className="text-[11px] font-bold text-[var(--text-secondary)]">
                            سختی
                          </span>
                          <div className="grid grid-cols-3 gap-1">
                            {DIFFICULTY_KEYS.map((dk) => {
                              const active = prDifficulty === dk;
                              const color =
                                dk === 'easy'
                                  ? '#10b981'
                                  : dk === 'medium'
                                  ? '#eab308'
                                  : '#ef4444';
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
                                  onClick={() => setPrDifficulty(dk)}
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
                            {RESISTANCE_KEYS.map((rk) => {
                              const active = prResistance === rk;
                              const color =
                                rk === 'none'
                                  ? '#10b981'
                                  : rk === 'medium'
                                  ? '#eab308'
                                  : '#ef4444';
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
                                  onClick={() => setPrResistance(rk)}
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
                          مهارت (اختیاری)
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPrSkillId(undefined)}
                            className={`min-h-[32px] px-2.5 app-control text-[11px] font-bold border cursor-pointer ${
                              !prSkillId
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
                              onClick={() => setPrSkillId(sk.id)}
                              className="min-h-[32px] px-2.5 app-control text-[11px] font-bold border cursor-pointer"
                              style={{
                                backgroundColor:
                                  prSkillId === sk.id ? `${sk.color}22` : 'transparent',
                                borderColor:
                                  prSkillId === sk.id ? sk.color : 'var(--border-subtle)',
                                color: prSkillId === sk.id ? sk.color : 'var(--text-secondary)',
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
                          onClick={() => setPrGoalId(undefined)}
                          className={`min-h-[32px] px-2.5 app-control text-[11px] font-bold border cursor-pointer ${
                            !prGoalId
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                              : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                          }`}
                        >
                          بدون هدف
                        </button>
                        {(gamification.goals ?? [])
                          .filter((g) => g.status === 'active' || g.id === prGoalId)
                          .map((gl) => (
                            <button
                              key={gl.id}
                              type="button"
                              onClick={() => setPrGoalId(gl.id)}
                              className="min-h-[32px] px-2.5 app-control text-[11px] font-bold inline-flex items-center gap-1 border cursor-pointer"
                              style={{
                                backgroundColor:
                                  prGoalId === gl.id ? `${gl.color}22` : 'transparent',
                                borderColor:
                                  prGoalId === gl.id ? gl.color : 'var(--border-subtle)',
                                color: prGoalId === gl.id ? gl.color : 'var(--text-secondary)',
                              }}
                            >
                              <AppIcon name={gl.icon} className="h-3 w-3 shrink-0" />
                              <span>{gl.title}</span>
                            </button>
                          ))}
                      </div>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">
                        زیرمجموعه‌های پیش‌فرض (هر خط یک مورد)
                      </span>
                      <textarea
                        rows={3}
                        value={prSubtasksText}
                        onChange={(e) => setPrSubtasksText(e.target.value)}
                        placeholder={'گام اول\nگام دوم\nگام سوم'}
                        className="w-full p-3 app-control glass-inset text-xs text-[var(--text-primary)] resize-none"
                      />
                    </label>

                    <button
                      type="submit"
                      className="w-full min-h-[46px] app-control btn-accent-grad font-extrabold text-sm cursor-pointer"
                    >
                      ذخیره قالب آماده
                    </button>
                  </motion.form>
                </motion.div>
              )}
            </AnimatePresence>
          </>,
          document.body
        )}
    </Wrapper>
  );
};
