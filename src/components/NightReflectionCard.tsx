import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  AlertTriangle,
  ArrowLeftCircle,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Heart,
  MoonStar,
  Plus,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import {
  DEFAULT_MISSED_REASON_TAGS,
  FutureDayPlan,
  MOOD_OPTIONS,
  MoodLevel,
  NightReflection,
  NumeralSystem,
  TaskItem,
  VoiceNoteAttachment,
  getReflectionVoiceNotes,
  normalizeReflection,
} from '../types';
import {formatDigits, formatShortPersianDate, getTodayDateKey} from '../lib/jalali';
import {registerBackHandler} from '../lib/native';
import {VoiceNotePlayer, VoiceNoteRecorder} from './VoiceNoteControls';

interface NightReflectionCardProps {
  reflection: NightReflection;
  dateKey?: string;
  numeralSystem: NumeralSystem;
  readOnly?: boolean;
  isHistoryEdit?: boolean;
  onCancelEdit?: () => void;
  onSave?: (reflection: NightReflection) => void;
  onUpdateVoiceNotes?: (voiceNotes: VoiceNoteAttachment[]) => void;
  incompleteTasks?: TaskItem[];
  customMissedReasons?: string[];
  onUpdateTaskReasons?: (taskId: string, reasons: string[]) => void;
  onAddCustomMissedReason?: (reason: string) => void;
  onCarryTaskToTomorrow?: (taskId: string) => void;
  tomorrowFuturePlan?: FutureDayPlan;
  tomorrowDateKey?: string;
  todayPendingCoins?: number;
  gamificationEnabled?: boolean;
  performanceMode?: boolean;
  dataTour?: string;
}

const STARS = [
  {top: '9%', left: '11%', size: 2.8, delay: '0s', dur: '3.2s'},
  {top: '17%', left: '27%', size: 2, delay: '1.1s', dur: '4.1s'},
  {top: '8%', left: '54%', size: 2.5, delay: '0.5s', dur: '3.6s'},
  {top: '21%', left: '76%', size: 3, delay: '1.8s', dur: '3.0s'},
  {top: '12%', left: '89%', size: 2, delay: '0.3s', dur: '4.4s'},
  {top: '35%', left: '93%', size: 2.2, delay: '2.2s', dur: '3.8s'},
  {top: '44%', left: '7%', size: 1.9, delay: '1.4s', dur: '3.5s'},
  {top: '68%', left: '94%', size: 2.4, delay: '0.9s', dur: '4.0s'},
  {top: '83%', left: '13%', size: 2, delay: '2.0s', dur: '3.3s'},
  {top: '77%', left: '84%', size: 2.2, delay: '0.6s', dur: '4.2s'},
];

const SPARKLE_STARS = [
  {top: '14%', left: '19%', size: 13, delay: '0.4s', dur: '3.8s'},
  {top: '11%', left: '70%', size: 11, delay: '1.6s', dur: '4.3s'},
  {top: '28%', left: '84%', size: 9, delay: '2.4s', dur: '3.5s'},
];

const AutoGrowTextarea: React.FC<{
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  minRows?: number;
}> = ({value, onChange, placeholder, minRows = 2}) => {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!value) {
      el.style.height = '';
      return;
    }
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={minRows}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onFocus={(e) => {
        const el = e.currentTarget;
        const isPerf = typeof document !== 'undefined' && document.documentElement.getAttribute('data-performance') === 'true';
        window.setTimeout(() => {
          el.scrollIntoView({behavior: isPerf ? 'auto' : 'smooth', block: 'nearest'});
        }, isPerf ? 20 : 120);
      }}
      placeholder={placeholder}
      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white/[0.09] border border-white/15 text-[14px] text-white placeholder:text-white/45 focus:outline-none focus:border-white/50 focus:bg-white/[0.14] transition-colors leading-relaxed resize-none overflow-hidden whitespace-pre-wrap break-words"
    />
  );
};

interface BulletListEditorProps {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  items: string[];
  inputValue: string;
  onInputChange: (v: string) => void;
  onChange: (next: string[]) => void;
  placeholder: string;
  tone: 'emerald' | 'rose' | 'sky' | 'amber';
  numeralSystem: NumeralSystem;
  minRequired?: number;
}

const TONE_STYLES: Record<
  BulletListEditorProps['tone'],
  {wrapper: string; dot: string; badge: string; btn: string}
> = {
  emerald: {
    wrapper: 'bg-white/[0.06] border-white/12',
    dot: 'bg-emerald-400',
    badge: 'text-emerald-300',
    btn: 'bg-emerald-500/25 border-emerald-400/35 text-emerald-100 hover:bg-emerald-500/35',
  },
  rose: {
    wrapper: 'bg-white/[0.06] border-white/12',
    dot: 'bg-rose-400',
    badge: 'text-rose-300',
    btn: 'bg-rose-500/25 border-rose-400/35 text-rose-100 hover:bg-rose-500/35',
  },
  sky: {
    wrapper: 'bg-white/[0.06] border-white/12',
    dot: 'bg-sky-400',
    badge: 'text-sky-300',
    btn: 'bg-sky-500/25 border-sky-400/35 text-sky-100 hover:bg-sky-500/35',
  },
  amber: {
    wrapper:
      'bg-gradient-to-br from-amber-500/[0.16] via-orange-400/[0.09] to-amber-300/[0.06] border-amber-300/30',
    dot: 'bg-amber-300',
    badge: 'text-amber-200',
    btn: 'bg-amber-400/25 border-amber-300/40 text-amber-100 hover:bg-amber-400/35',
  },
};

const BulletAutoTextarea: React.FC<{
  value: string;
  onChange: (val: string) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onBlur?: (e: React.FocusEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
  ariaLabel?: string;
  className: string;
}> = ({value, onChange, onKeyDown, onBlur, placeholder, ariaLabel, className}) => {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!value) {
      el.style.height = '';
      return;
    }
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      dir="rtl"
      rows={1}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
      onFocus={(e) => {
        const el = e.currentTarget;
        const isPerf = typeof document !== 'undefined' && document.documentElement.getAttribute('data-performance') === 'true';
        window.setTimeout(() => {
          el.scrollIntoView({behavior: isPerf ? 'auto' : 'smooth', block: 'nearest'});
        }, isPerf ? 20 : 120);
      }}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className={className}
    />
  );
};

const BulletListEditor: React.FC<BulletListEditorProps> = ({
  title,
  subtitle,
  icon,
  items,
  inputValue,
  onInputChange,
  onChange,
  placeholder,
  tone,
  numeralSystem,
  minRequired = 0,
}) => {
  const style = TONE_STYLES[tone];
  const isMet = minRequired > 0 ? items.length >= minRequired : true;

  const handleAdd = () => {
    const trimmed = inputValue.trim();
    if (!trimmed) return;
    onChange([...items, trimmed]);
    onInputChange('');
  };

  const handleUpdateItem = (index: number, nextText: string) => {
    const next = items.map((item, idx) => (idx === index ? nextText : item));
    onChange(next);
  };

  const handleRemoveItem = (index: number) => {
    onChange(items.filter((_, idx) => idx !== index));
  };

  return (
    <div
      className={`p-3 rounded-2xl border space-y-2.5 ${style.wrapper} ${
        minRequired > 0 && !isMet ? 'ring-1 ring-amber-400/25' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`shrink-0 ${style.badge}`}>{icon}</span>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-white">{title}</div>
            {subtitle && (
              <div className="text-[10.5px] text-white/65 leading-snug">{subtitle}</div>
            )}
          </div>
        </div>
        {minRequired > 0 ? (
          <span
            className={`text-[11px] font-bold tabular-nums shrink-0 inline-flex items-center gap-1 ${
              isMet ? 'text-emerald-300' : 'text-amber-200/90'
            }`}
          >
            {isMet && <Check className="h-3 w-3" />}
            {formatDigits(`${items.length}/${minRequired} الزامی`, numeralSystem)}
          </span>
        ) : (
          items.length > 0 && (
            <span className="text-[11px] font-bold text-white/75 tabular-nums shrink-0">
              {formatDigits(`${items.length} مورد`, numeralSystem)}
            </span>
          )
        )}
      </div>

      {items.length > 0 && (
        <ul className="space-y-1.5">
          {items.map((item, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2 px-2.5 py-2 rounded-xl bg-white/[0.08] border border-white/10"
            >
              <span className={`h-2 w-2 rounded-full shrink-0 mt-2 ${style.dot}`} />
              <BulletAutoTextarea
                value={item}
                onChange={(val) => handleUpdateItem(idx, val)}
                onBlur={(e) => {
                  if (!e.target.value.trim()) handleRemoveItem(idx);
                }}
                ariaLabel={`${title} مورد ${idx + 1}`}
                className="flex-1 min-w-0 bg-transparent text-[13.5px] text-white/95 focus:outline-none leading-relaxed resize-none overflow-hidden whitespace-pre-wrap break-words"
              />
              <button
                type="button"
                onClick={() => handleRemoveItem(idx)}
                aria-label="حذف مورد"
                className="h-7 w-7 rounded-lg flex items-center justify-center text-white/55 hover:text-rose-300 hover:bg-white/10 cursor-pointer shrink-0 mt-0.5"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-end gap-1.5">
        <BulletAutoTextarea
          value={inputValue}
          onChange={onInputChange}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleAdd();
            }
          }}
          placeholder={placeholder}
          ariaLabel={title}
          className="flex-1 min-w-0 min-h-[42px] px-3 py-2 rounded-xl bg-white/[0.09] border border-white/15 text-[13.5px] text-white placeholder:text-white/45 focus:outline-none focus:border-white/45 focus:bg-white/[0.14] leading-relaxed resize-none overflow-x-hidden overflow-y-hidden whitespace-pre-wrap break-words transition-colors"
        />
        <button
          type="button"
          onClick={handleAdd}
          disabled={!inputValue.trim()}
          aria-label={`افزودن به ${title}`}
          className={`min-h-[42px] px-3 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1 transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shrink-0 ${style.btn}`}
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">افزودن</span>
        </button>
      </div>
    </div>
  );
};

interface IncompleteTaskDiagnosisRowProps {
  task: TaskItem;
  allPresetReasons: string[];
  onToggleReason: (reason: string) => void;
  onAddCustomReason: (reason: string, saveForFuture: boolean) => void;
  onCarryToTomorrow?: () => void;
}

const IncompleteTaskDiagnosisRow: React.FC<IncompleteTaskDiagnosisRowProps> = ({
  task,
  allPresetReasons,
  onToggleReason,
  onAddCustomReason,
  onCarryToTomorrow,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [customInput, setCustomInput] = useState('');
  const [saveToPresets, setSaveToPresets] = useState(false);

  const selected = task.missedReasons ?? [];
  const extraCustomSelected = selected.filter((r) => !allPresetReasons.includes(r));

  const submitCustom = () => {
    const cleaned = customInput.trim();
    if (!cleaned) return;
    onAddCustomReason(cleaned, saveToPresets);
    setCustomInput('');
    setSaveToPresets(false);
  };

  const hasReason = selected.length > 0;

  return (
    <div
      className={`p-3 rounded-2xl border space-y-2.5 transition-colors ${
        hasReason
          ? 'bg-white/[0.08] border-emerald-400/35'
          : 'bg-rose-500/[0.09] border-amber-400/45'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="flex-1 min-w-0 text-right flex items-start gap-2 cursor-pointer"
        >
          <span
            className={`mt-1 h-2 w-2 rounded-full shrink-0 ${
              hasReason ? 'bg-emerald-400' : 'bg-amber-400'
            }`}
          />
          <div className="min-w-0">
            <div className="text-[13.5px] font-extrabold text-white break-words leading-snug flex flex-wrap items-center gap-1.5">
              <span>{task.title}</span>
              <span
                className={`text-[10.5px] font-bold ${
                  hasReason ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                · {hasReason ? 'دلیل ثبت شد' : 'دلیل الزامی'}
              </span>
            </div>
            {selected.length > 0 && !expanded && (
              <div className="text-[11px] text-emerald-200/85 truncate mt-0.5">
                دلیل ثبت‌شده: {selected.join('، ')}
              </div>
            )}
          </div>
          <span className="text-white/55 mt-0.5 shrink-0">
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        {onCarryToTomorrow && (
          <button
            type="button"
            disabled={task.carriedOverToTomorrow}
            onClick={onCarryToTomorrow}
            className={`min-h-[32px] px-2.5 py-1 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition-all cursor-pointer ${
              task.carriedOverToTomorrow
                ? 'bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 cursor-default'
                : 'bg-white/12 border border-white/20 text-white hover:bg-white/20'
            }`}
          >
            {task.carriedOverToTomorrow ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>منتقل شد</span>
              </>
            ) : (
              <>
                <ArrowLeftCircle className="h-3.5 w-3.5" />
                <span>انتقال به فردا</span>
              </>
            )}
          </button>
        )}
      </div>

      {expanded && (
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap gap-1.5">
            {allPresetReasons.map((reason) => {
              const active = selected.includes(reason);
              return (
                <button
                  key={reason}
                  type="button"
                  onClick={() => onToggleReason(reason)}
                  className={`min-h-[30px] px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                    active
                      ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-sm'
                      : 'bg-white/[0.06] border-white/15 text-white/80 hover:bg-white/12'
                  }`}
                >
                  {reason}
                </button>
              );
            })}
            {extraCustomSelected.map((reason) => (
              <button
                key={reason}
                type="button"
                onClick={() => onToggleReason(reason)}
                className="min-h-[30px] px-2.5 py-1 rounded-xl text-[11px] font-bold border bg-amber-400 text-slate-950 border-amber-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{reason}</span>
                <X className="h-3 w-3" />
              </button>
            ))}
          </div>

          <div className="space-y-1.5 pt-1">
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    submitCustom();
                  }
                }}
                placeholder="افزودن دلیل دلخواه برای این کار..."
                className="flex-1 min-w-0 min-h-[36px] px-2.5 rounded-xl bg-white/[0.08] border border-white/15 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300/60"
              />
              <button
                type="button"
                onClick={submitCustom}
                disabled={!customInput.trim()}
                className="min-h-[36px] px-2.5 rounded-xl bg-amber-400/25 border border-amber-300/40 text-amber-100 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-35 shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>ثبت</span>
              </button>
            </div>
            {customInput.trim().length > 0 && (
              <label className="inline-flex items-center gap-2 text-[11px] text-white/75 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={saveToPresets}
                  onChange={(e) => setSaveToPresets(e.target.checked)}
                  className="accent-amber-400 rounded"
                />
                <span>ذخیره این دلیل در تگ‌های شخصی من برای روزهای بعد</span>
              </label>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const NightReflectionCard: React.FC<NightReflectionCardProps> = React.memo(
  ({
    reflection,
    dateKey,
    numeralSystem,
    readOnly = false,
    isHistoryEdit = false,
    onCancelEdit,
    onSave,
    onUpdateVoiceNotes,
    incompleteTasks = [],
    customMissedReasons = [],
    onUpdateTaskReasons,
    onAddCustomMissedReason,
    onCarryTaskToTomorrow,
    tomorrowFuturePlan,
    tomorrowDateKey,
    performanceMode = false,
    dataTour,
  }) => {
    const resolvedDateKey = dateKey ?? getTodayDateKey();
    const [draft, setDraft] = useState<NightReflection>(() => normalizeReflection(reflection));
    const [justSaved, setJustSaved] = useState(false);
    const [validationError, setValidationError] = useState<string | null>(null);
    const [diagnosisPopupOpen, setDiagnosisPopupOpen] = useState(false);
    const [diagnosisBlockedHint, setDiagnosisBlockedHint] = useState(false);
    const skipNextTextSyncRef = useRef(false);

    // Pending bullet input fields (auto-committed on Save so user never loses typed text)
    const [posInput, setPosInput] = useState('');
    const [negInput, setNegInput] = useState('');
    const [lesInput, setLesInput] = useState('');
    const [gratInput, setGratInput] = useState('');

    useEffect(() => {
      const normalized = normalizeReflection(reflection);
      if (skipNextTextSyncRef.current) {
        skipNextTextSyncRef.current = false;
        setDraft((prev) => ({
          ...prev,
          voiceNoteId: normalized.voiceNoteId,
          voiceNoteDurationSec: normalized.voiceNoteDurationSec,
          voiceNoteMimeType: normalized.voiceNoteMimeType,
          voiceNoteCreatedAt: normalized.voiceNoteCreatedAt,
          voiceNotes: normalized.voiceNotes,
        }));
        return;
      }
      setDraft(normalized);
    }, [reflection]);

    const handleVoiceNotesChange = (notes: VoiceNoteAttachment[]) => {
      const primary = notes[0];
      setDraft((prev) => ({
        ...prev,
        voiceNoteId: primary?.id,
        voiceNoteDurationSec: primary ? primary.durationSec : undefined,
        voiceNoteMimeType: primary?.mimeType,
        voiceNoteCreatedAt: primary?.createdAt,
        voiceNotes: notes.length > 0 ? notes : undefined,
      }));
      if (onUpdateVoiceNotes) {
        skipNextTextSyncRef.current = true;
        onUpdateVoiceNotes(notes);
      }
    };

    const unresolvedTasks = useMemo(
      () => incompleteTasks.filter((t) => !(t.missedReasons && t.missedReasons.length > 0)),
      [incompleteTasks]
    );
    const allReasonsProvided = unresolvedTasks.length === 0;

    // Android hardware back button: mandatory until every incomplete task has >= 1 reason
    useEffect(() => {
      if (!diagnosisPopupOpen) return;
      return registerBackHandler(() => {
        if (unresolvedTasks.length > 0) {
          setDiagnosisBlockedHint(true);
          return true;
        }
        setDiagnosisPopupOpen(false);
        return true;
      });
    }, [diagnosisPopupOpen, unresolvedTasks.length]);

    // Auto-clear blocked hint once resolved
    useEffect(() => {
      if (unresolvedTasks.length === 0 && diagnosisBlockedHint) {
        setDiagnosisBlockedHint(false);
      }
    }, [unresolvedTasks.length, diagnosisBlockedHint]);

    // Auto-close popup if all tasks become completed
    useEffect(() => {
      if (diagnosisPopupOpen && incompleteTasks.length === 0) {
        setDiagnosisPopupOpen(false);
      }
    }, [diagnosisPopupOpen, incompleteTasks.length]);

    const allPresetReasons = useMemo(() => {
      const seen = new Set<string>();
      const out: string[] = [];
      for (const item of [...DEFAULT_MISSED_REASON_TAGS, ...customMissedReasons]) {
        const t = item.trim();
        if (t && !seen.has(t)) {
          seen.add(t);
          out.push(t);
        }
      }
      return out;
    }, [customMissedReasons]);

    const handleSave = (e: React.FormEvent) => {
      e.preventDefault();
      if (!onSave) return;

      const positiveItems = [
        ...(draft.positiveItems ?? []),
        ...(posInput.trim() ? [posInput.trim()] : []),
      ]
        .map((s) => s.trim())
        .filter(Boolean);

      const negativeItems = [
        ...(draft.negativeItems ?? []),
        ...(negInput.trim() ? [negInput.trim()] : []),
      ]
        .map((s) => s.trim())
        .filter(Boolean);

      const lessonItems = [
        ...(draft.lessonItems ?? []),
        ...(lesInput.trim() ? [lesInput.trim()] : []),
      ]
        .map((s) => s.trim())
        .filter(Boolean);

      const gratitudeItems = [
        ...(draft.gratitudeItems ?? []),
        ...(gratInput.trim() ? [gratInput.trim()] : []),
      ]
        .map((s) => s.trim())
        .filter(Boolean);

      const missingParts: string[] = [];
      if (positiveItems.length < 2) {
        missingParts.push(`نکات مثبت (${positiveItems.length}/۲)`);
      }
      if (negativeItems.length < 2) {
        missingParts.push(`نکات منفی (${negativeItems.length}/۲)`);
      }
      if (lessonItems.length < 2) {
        missingParts.push(`درس‌ها (${lessonItems.length}/۲)`);
      }
      if (gratitudeItems.length < 3) {
        missingParts.push(`شکرگزاری (${gratitudeItems.length}/۳)`);
      }

      if (!isHistoryEdit && missingParts.length > 0) {
        // Keep committed items so the user doesn't lose what they typed in the input boxes
        const committedDraft: NightReflection = {
          ...draft,
          positiveItems,
          negativeItems,
          lessonItems,
          gratitudeItems,
          strengths: positiveItems.join('\n'),
          weaknesses: negativeItems.join('\n'),
          lesson: lessonItems.join('\n'),
        };
        setPosInput('');
        setNegInput('');
        setLesInput('');
        setGratInput('');
        setDraft(committedDraft);
        setValidationError(
          formatDigits(
            `برای ثبت جمع‌بندی شبانه حداقل ۲ مورد در نکات مثبت، منفی و درس و حداقل ۳ مورد شکرگزاری بنویسید. موارد ناقص: ${missingParts.join('، ')}`,
            numeralSystem
          )
        );
        return;
      }

      setValidationError(null);

      const currentVoiceNotes = getReflectionVoiceNotes(draft);
      const primaryVoice = currentVoiceNotes[0];

      const finalReflection: NightReflection = {
        ...draft,
        positiveItems,
        negativeItems,
        lessonItems,
        gratitudeItems,
        strengths: positiveItems.join('\n'),
        weaknesses: negativeItems.join('\n'),
        lesson: lessonItems.join('\n'),
        voiceNoteId: primaryVoice?.id,
        voiceNoteDurationSec: primaryVoice ? primaryVoice.durationSec : undefined,
        voiceNoteMimeType: primaryVoice?.mimeType,
        voiceNoteCreatedAt: primaryVoice?.createdAt,
        voiceNotes: currentVoiceNotes.length > 0 ? currentVoiceNotes : undefined,
        savedAt: draft.savedAt ?? Date.now(),
      };

      setPosInput('');
      setNegInput('');
      setLesInput('');
      setGratInput('');
      setDraft(finalReflection);
      onSave(finalReflection);
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2600);

      // Open mandatory diagnosis popup after saving night reflection if there are unticked tasks
      if (!readOnly && !isHistoryEdit && incompleteTasks.length > 0 && onUpdateTaskReasons) {
        setDiagnosisBlockedHint(false);
        setDiagnosisPopupOpen(true);
      }
    };

    const selectedMoodObj = MOOD_OPTIONS.find((m) => m.level === draft.mood);
    const normalizedReadOnly = useMemo(() => normalizeReflection(draft), [draft]);
    const draftVoiceNotes = useMemo(() => getReflectionVoiceNotes(draft), [draft]);
    const readOnlyVoiceNotes = useMemo(
      () => getReflectionVoiceNotes(normalizedReadOnly),
      [normalizedReadOnly]
    );

    const hasAnyReadOnlyContent =
      (normalizedReadOnly.positiveItems?.length ?? 0) > 0 ||
      (normalizedReadOnly.negativeItems?.length ?? 0) > 0 ||
      (normalizedReadOnly.lessonItems?.length ?? 0) > 0 ||
      (normalizedReadOnly.gratitudeItems?.length ?? 0) > 0 ||
      normalizedReadOnly.notes.trim().length > 0 ||
      readOnlyVoiceNotes.length > 0;

    return (
      <section
        data-tour={dataTour}
        aria-label="بخش شب و جمع‌بندی شبانه"
        onScroll={(e) => {
          if (e.currentTarget.scrollTop !== 0) e.currentTarget.scrollTop = 0;
          if (e.currentTarget.scrollLeft !== 0) e.currentTarget.scrollLeft = 0;
        }}
        className="relative overflow-clip text-white"
        style={
          performanceMode
            ? {
                borderRadius: 'var(--card-radius)',
                background: 'var(--night-bg-1)',
                border: '1px solid var(--night-border)',
              }
            : {
                borderRadius: 'var(--card-radius)',
                background:
                  'linear-gradient(155deg, var(--night-bg-1) 0%, var(--night-bg-2) 52%, var(--night-bg-3) 100%)',
                border: '1px solid var(--night-border)',
                boxShadow:
                  'inset 0 1px 0 0 rgba(255, 255, 255, 0.16), 0 22px 44px -18px rgba(0, 0, 0, 0.55), 0 0 32px -14px var(--night-glow)',
              }
        }
      >
        {!performanceMode && (
          <>
            {/* Dynamic theme-tinted ambient moon halo */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-28 -left-20 h-72 w-72 rounded-full opacity-80"
              style={{
                background:
                  'radial-gradient(circle, var(--night-glow) 0%, color-mix(in srgb, var(--night-glow) 36%, transparent) 42%, transparent 72%)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-28 -right-24 h-64 w-64 rounded-full opacity-55"
              style={{
                background:
                  'radial-gradient(circle, var(--accent-glow) 0%, color-mix(in srgb, var(--accent-glow) 34%, transparent) 42%, transparent 72%)',
              }}
            />

            {/* Twinkling starfield + 4-point graphic stars (anchored at fixed height so growing lists don't shift stars) */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[380px] overflow-clip">
              {STARS.map((s, idx) => (
                <span
                  key={idx}
                  className="night-star absolute rounded-full bg-white"
                  style={
                    {
                      top: s.top,
                      left: s.left,
                      width: `${s.size}px`,
                      height: `${s.size}px`,
                      '--twinkle-delay': s.delay,
                      '--twinkle-dur': s.dur,
                    } as React.CSSProperties
                  }
                />
              ))}
              {SPARKLE_STARS.map((sp, idx) => (
                <svg
                  key={`sp-${idx}`}
                  viewBox="0 0 24 24"
                  className="night-star absolute"
                  style={
                    {
                      top: sp.top,
                      left: sp.left,
                      width: `${sp.size}px`,
                      height: `${sp.size}px`,
                      color: 'var(--night-tint)',
                      '--twinkle-delay': sp.delay,
                      '--twinkle-dur': sp.dur,
                    } as React.CSSProperties
                  }
                >
                  <path
                    fill="currentColor"
                    d="M12 0L14.6 9.4L24 12L14.6 14.6L12 24L9.4 14.6L0 12L9.4 9.4L12 0Z"
                  />
                </svg>
              ))}
            </div>
          </>
        )}

        <div className="relative z-10 p-4 sm:p-5 space-y-4">
          {/* Night Card Header */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <MoonStar className="h-5 w-5 text-amber-200 shrink-0" />
              <div className="min-w-0">
                <h2 className="text-[17px] font-black text-white tracking-tight">
                  جمع‌بندی شبانه
                </h2>
                <p
                  className="text-xs leading-snug truncate"
                  style={{color: 'var(--night-tint)', opacity: 0.85}}
                >
                  {readOnly
                    ? 'مرور احساس، دستاوردها، آموخته‌ها و شکرگزاری این روز'
                    : isHistoryEdit
                    ? 'اصلاح یا تکمیل نکات، درس‌ها، شکرگزاری و یادداشت‌های صوتی'
                    : 'چند دقیقه آرام در پایان روز؛ امروزت را دقیق و شفاف ببند.'}
                </p>
              </div>
            </div>

            {onCancelEdit && !readOnly ? (
              <button
                type="button"
                onClick={onCancelEdit}
                className="min-h-[32px] px-2.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 text-[11px] font-bold text-white cursor-pointer shrink-0"
              >
                انصراف
              </button>
            ) : (
              draft.savedAt &&
              !readOnly && (
                <span
                  className="text-[11px] font-bold whitespace-nowrap tabular-nums shrink-0"
                  style={{color: 'var(--night-tint)'}}
                >
                  ثبت{' '}
                  {formatDigits(
                    new Date(draft.savedAt).toLocaleTimeString('en-GB', {
                      hour: '2-digit',
                      minute: '2-digit',
                    }),
                    numeralSystem
                  )}
                </span>
              )
            )}
          </div>

          {!readOnly &&
            tomorrowFuturePlan &&
            (tomorrowFuturePlan.note.trim() || tomorrowFuturePlan.suggestedTasks.length > 0) && (
              <div className="p-3 rounded-2xl bg-indigo-500/[0.16] border border-indigo-300/30 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Calendar className="h-4 w-4 text-amber-200 shrink-0" />
                    <span className="text-xs font-black text-white truncate">
                      یادآوری شب قبل برای فردا
                      {tomorrowDateKey
                        ? ` (${formatShortPersianDate(tomorrowDateKey, numeralSystem)})`
                        : ''}
                    </span>
                  </div>
                  {tomorrowFuturePlan.suggestedTasks.length > 0 && (
                    <span className="text-[10.5px] font-extrabold text-amber-200 tabular-nums shrink-0">
                      {formatDigits(
                        `${tomorrowFuturePlan.suggestedTasks.length} کار پیشنهادی`,
                        numeralSystem
                      )}
                    </span>
                  )}
                </div>
                {tomorrowFuturePlan.note.trim() && (
                  <p className="text-xs text-white/90 leading-relaxed whitespace-pre-wrap break-words">
                    {tomorrowFuturePlan.note}
                  </p>
                )}
                {tomorrowFuturePlan.suggestedTasks.length > 0 && (
                  <ul className="space-y-1 pt-0.5">
                    {tomorrowFuturePlan.suggestedTasks.map((st) => (
                      <li
                        key={st.id}
                        className="flex items-center gap-1.5 text-[11.5px] font-bold text-white/90"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-300 shrink-0" />
                        <span className="truncate">{st.title}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

          {/* Interactive Mood Selector */}
          <div data-tour="night-mood-picker" className="space-y-2">
            <div className="text-xs font-bold text-white/90">امتیاز امروزت چطور بود؟</div>

            {readOnly ? (
              selectedMoodObj ? (
                <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-white/12 border border-white/15">
                  <span className="text-2xl leading-none">{selectedMoodObj.emoji}</span>
                  <span className="text-sm font-bold text-white">{selectedMoodObj.label}</span>
                </div>
              ) : (
                <p className="text-xs text-white/60">امتیازی ثبت نشده است.</p>
              )
            ) : (
              <div className="grid grid-cols-5 gap-1.5">
                {MOOD_OPTIONS.map((opt) => {
                  const isSelected = draft.mood === opt.level;
                  return (
                    <button
                      key={opt.level}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          mood: prev.mood === opt.level ? null : (opt.level as MoodLevel),
                        }))
                      }
                      className="relative flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-2xl border transition-transform duration-150 active:scale-[0.93] cursor-pointer min-h-[66px]"
                      style={
                        isSelected
                          ? {
                              background:
                                'linear-gradient(155deg, rgba(255,255,255,0.22), rgba(255,255,255,0.08))',
                              borderColor: 'var(--night-tint)',
                              boxShadow:
                                '0 8px 18px -6px var(--night-glow), inset 0 1px 0 rgba(255,255,255,0.3)',
                            }
                          : {
                              backgroundColor: 'rgba(255, 255, 255, 0.06)',
                              borderColor: 'rgba(255, 255, 255, 0.12)',
                            }
                      }
                    >
                      <span
                        className={`text-2xl leading-none transition-transform duration-150 ${
                          isSelected ? 'scale-110' : 'opacity-80'
                        }`}
                      >
                        {opt.emoji}
                      </span>
                      <span
                        className="text-[10.5px] font-bold leading-tight text-center"
                        style={{color: isSelected ? '#ffffff' : 'rgba(255,255,255,0.74)'}}
                      >
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Reflection Fields — Structured Bullet Lists + Gratitude */}
          {readOnly ? (
            <div className="space-y-2.5 pt-1">
              {[
                {
                  label: 'نکات مثبت و دستاوردهای امروز',
                  items: normalizedReadOnly.positiveItems ?? [],
                  dot: 'bg-emerald-400',
                  box: 'bg-white/[0.09] border-white/12',
                  titleColor: 'text-emerald-200',
                },
                {
                  label: 'نکات منفی و کاستی‌های امروز',
                  items: normalizedReadOnly.negativeItems ?? [],
                  dot: 'bg-rose-400',
                  box: 'bg-white/[0.09] border-white/12',
                  titleColor: 'text-rose-200',
                },
                {
                  label: 'درس‌ها و تجربه‌های امروز',
                  items: normalizedReadOnly.lessonItems ?? [],
                  dot: 'bg-sky-400',
                  box: 'bg-white/[0.09] border-white/12',
                  titleColor: 'text-sky-200',
                },
                {
                  label: 'شکرگزاری امروز',
                  items: normalizedReadOnly.gratitudeItems ?? [],
                  dot: 'bg-amber-300',
                  box: 'bg-amber-500/[0.15] border-amber-300/30',
                  titleColor: 'text-amber-200',
                },
              ].map((section) =>
                section.items.length > 0 ? (
                  <div
                    key={section.label}
                    className={`p-3.5 rounded-2xl border space-y-2 ${section.box}`}
                  >
                    <div className={`text-xs font-extrabold ${section.titleColor}`}>
                      {section.label}
                    </div>
                    <ul className="space-y-1.5">
                      {section.items.map((item, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 text-[14px] text-white/95 leading-relaxed break-words"
                        >
                          <span className={`mt-2 h-1.5 w-1.5 rounded-full shrink-0 ${section.dot}`} />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null
              )}

              {normalizedReadOnly.notes.trim() && (
                <div className="p-3.5 rounded-2xl bg-white/[0.09] border border-white/12 space-y-1">
                  <div className="text-xs font-bold" style={{color: 'var(--night-tint)'}}>
                    توضیحات و یادداشت‌ها
                  </div>
                  <p className="text-[14px] text-white/95 leading-relaxed whitespace-pre-wrap break-words">
                    {normalizedReadOnly.notes}
                  </p>
                </div>
              )}

              {readOnlyVoiceNotes.length > 0 && (
                <div className="space-y-2">
                  {readOnlyVoiceNotes.map((vn, idx) => (
                    <VoiceNotePlayer
                      key={vn.id}
                      voiceNoteId={vn.id}
                      durationSec={vn.durationSec}
                      numeralSystem={numeralSystem}
                      titleText={
                        readOnlyVoiceNotes.length > 1
                          ? formatDigits(`یادداشت صوتی ${idx + 1}`, numeralSystem)
                          : 'یادداشت صوتی شبانه'
                      }
                    />
                  ))}
                </div>
              )}

              {!hasAnyReadOnlyContent && (
                <p className="text-xs text-white/60">
                  یادداشتی برای بخش شب این روز ثبت نشده است.
                </p>
              )}
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-3">
              <div data-tour="night-bullets-section" className="space-y-3">
                <BulletListEditor
                  title="نکات مثبت و دستاوردهای امروز"
                  icon={<ThumbsUp className="h-4 w-4" />}
                  items={draft.positiveItems ?? []}
                  inputValue={posInput}
                  onInputChange={setPosInput}
                  onChange={(next) => {
                    setValidationError(null);
                    setDraft((prev) => ({
                      ...prev,
                      positiveItems: next,
                      strengths: next.join('\n'),
                    }));
                  }}
                  placeholder="مثلاً: ورزش صبحگاهی رو سر وقت انجام دادم..."
                  tone="emerald"
                  numeralSystem={numeralSystem}
                  minRequired={2}
                />

                <BulletListEditor
                  title="نکات منفی و کاستی‌های امروز"
                  icon={<ThumbsDown className="h-4 w-4" />}
                  items={draft.negativeItems ?? []}
                  inputValue={negInput}
                  onInputChange={setNegInput}
                  onChange={(next) => {
                    setValidationError(null);
                    setDraft((prev) => ({
                      ...prev,
                      negativeItems: next,
                      weaknesses: next.join('\n'),
                    }));
                  }}
                  placeholder="مثلاً: وسط کار زیاد سراغ گوشی رفتم..."
                  tone="rose"
                  numeralSystem={numeralSystem}
                  minRequired={2}
                />

                <BulletListEditor
                  title="درس‌ها و تجربه‌های امروز"
                  icon={<BookOpen className="h-4 w-4" />}
                  items={draft.lessonItems ?? []}
                  inputValue={lesInput}
                  onInputChange={setLesInput}
                  onChange={(next) => {
                    setValidationError(null);
                    setDraft((prev) => ({
                      ...prev,
                      lessonItems: next,
                      lesson: next.join('\n'),
                    }));
                  }}
                  placeholder="چه تجربه یا نکته کاربردی برای فردا یاد گرفتی؟"
                  tone="sky"
                  numeralSystem={numeralSystem}
                  minRequired={2}
                />
              </div>

              <div data-tour="night-gratitude-section">
                <BulletListEditor
                  title="شکرگزاری امروز"
                  subtitle="حداقل ۳ نعمت یا اتفاق خوب امروز که باعث حس خوبت شد..."
                  icon={<Heart className="h-4 w-4" />}
                  items={draft.gratitudeItems ?? []}
                  inputValue={gratInput}
                  onInputChange={setGratInput}
                  onChange={(next) => {
                    setValidationError(null);
                    setDraft((prev) => ({
                      ...prev,
                      gratitudeItems: next,
                    }));
                  }}
                  placeholder="بابت چه چیزهایی امروز شکرگزار هستی؟"
                  tone="amber"
                  numeralSystem={numeralSystem}
                  minRequired={3}
                />
              </div>

              <label data-tour="night-notes-field" className="block space-y-1.5 pt-0.5">
                <span className="text-xs font-bold text-white/85">
                  یادداشت آزاد (اختیاری)
                </span>
                <AutoGrowTextarea
                  minRows={2}
                  value={draft.notes}
                  onChange={(val) => setDraft((prev) => ({...prev, notes: val}))}
                  placeholder="هر احساس، فکر یا اتفاقی که دوست داری برای آینده ثبت بماند..."
                />
              </label>

              <div data-tour="night-voice-note">
                <VoiceNoteRecorder
                  dateKey={resolvedDateKey}
                  voiceNotes={draftVoiceNotes}
                  allowMultiple={true}
                  numeralSystem={numeralSystem}
                  onVoiceNotesChange={handleVoiceNotesChange}
                />
              </div>

              {validationError && (
                <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-400/40 text-xs font-bold text-rose-100 leading-relaxed flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-rose-300 shrink-0 mt-0.5" />
                  <span>{validationError}</span>
                </div>
              )}

              <button
                type="submit"
                data-tour="night-save-btn"
                className="w-full min-h-[48px] px-5 py-2.5 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-transform duration-150 active:scale-[0.97] cursor-pointer"
                style={
                  justSaved
                    ? {
                        background: performanceMode
                          ? '#10b981'
                          : 'linear-gradient(135deg, #10b981, #059669)',
                        color: '#ffffff',
                        boxShadow: performanceMode ? 'none' : '0 10px 26px -8px rgba(16, 185, 129, 0.6)',
                      }
                    : {
                        background: performanceMode ? 'var(--accent)' : 'var(--accent-grad)',
                        color: 'var(--accent-contrast)',
                        boxShadow: performanceMode
                          ? 'none'
                          : '0 12px 28px -8px var(--night-glow), inset 0 1px 0 rgba(255,255,255,0.34)',
                      }
                }
              >
                {justSaved ? (
                  <>
                    <Check className="h-4 w-4" strokeWidth={2.8} />
                    <span>گزارش شبانه ذخیره شد</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>
                      {isHistoryEdit ? 'ذخیره تغییرات گزارش شبانه' : 'ذخیره گزارش شبانه'}
                    </span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>

        {/* Separate Portaled Popup for Incomplete Tasks Diagnosis (Opens on Save Night Reflection) */}
        {!readOnly &&
          onUpdateTaskReasons &&
          typeof document !== 'undefined' &&
          createPortal(
            <AnimatePresence>
              {diagnosisPopupOpen && incompleteTasks.length > 0 && (
                <motion.div
                  initial={performanceMode ? false : {opacity: 0}}
                  animate={{opacity: 1}}
                  exit={{opacity: 0}}
                  transition={{duration: performanceMode ? 0 : 0.18}}
                  dir="rtl"
                  className="fixed inset-0 z-[78] bg-black/75 flex items-end sm:items-center justify-center p-3 sm:p-4 keyboard-safe-overlay"
                  onClick={() => {
                    if (allReasonsProvided) {
                      setDiagnosisPopupOpen(false);
                    } else {
                      setDiagnosisBlockedHint(true);
                    }
                  }}
                >
                  <motion.div
                    initial={performanceMode ? false : {opacity: 0, y: 28, scale: 0.96}}
                    animate={{opacity: 1, y: 0, scale: 1}}
                    exit={performanceMode ? {opacity: 0} : {opacity: 0, y: 20, scale: 0.96}}
                    transition={
                      performanceMode
                        ? {duration: 0}
                        : {duration: 0.22, ease: [0.16, 1, 0.3, 1]}
                    }
                    onClick={(e) => e.stopPropagation()}
                    className={`w-full max-w-lg max-h-[86dvh] flex flex-col rounded-3xl overflow-hidden text-white border border-amber-300/35 keyboard-safe-sheet ${
                      performanceMode ? '' : 'shadow-2xl'
                    }`}
                    style={
                      performanceMode
                        ? {background: 'var(--night-bg-1)'}
                        : {
                            background:
                              'linear-gradient(155deg, var(--night-bg-1) 0%, var(--night-bg-2) 52%, var(--night-bg-3) 100%)',
                            boxShadow:
                              '0 24px 60px -12px rgba(0, 0, 0, 0.75), inset 0 1px 0 rgba(255,255,255,0.16)',
                          }
                    }
                  >
                    {/* Popup Header */}
                    <div className="px-4 pt-4 pb-3 border-b border-white/12 flex items-start justify-between gap-3 shrink-0">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <AlertTriangle className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <h3 className="text-sm sm:text-base font-black text-amber-100 leading-snug">
                            آسیب‌شناسی اجباری کارهای تیک‌نخورده (
                            {formatDigits(incompleteTasks.length, numeralSystem)} مورد)
                          </h3>
                          <p className="text-[11px] text-amber-100/80 leading-relaxed mt-0.5">
                            گزارش شبانه ذخیره شد! برای هر کار تیک‌نخورده حداقل یک دلیل انجام نشدن را ثبت کنید.
                          </p>
                        </div>
                      </div>

                      {allReasonsProvided && (
                        <button
                          type="button"
                          onClick={() => setDiagnosisPopupOpen(false)}
                          aria-label="بستن پنجره آسیب‌شناسی"
                          className="h-9 w-9 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                        >
                          <X className="h-4.5 w-4.5" />
                        </button>
                      )}
                    </div>

                    {/* Scrollable Incomplete Tasks List */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                      {incompleteTasks.map((task) => (
                        <IncompleteTaskDiagnosisRow
                          key={task.id}
                          task={task}
                          allPresetReasons={allPresetReasons}
                          onToggleReason={(reason) => {
                            const prev = task.missedReasons ?? [];
                            const next = prev.includes(reason)
                              ? prev.filter((r) => r !== reason)
                              : [...prev, reason];
                            onUpdateTaskReasons(task.id, next);
                          }}
                          onAddCustomReason={(reason, saveForFuture) => {
                            const prev = task.missedReasons ?? [];
                            if (!prev.includes(reason)) {
                              onUpdateTaskReasons(task.id, [...prev, reason]);
                            }
                            if (saveForFuture && onAddCustomMissedReason) {
                              onAddCustomMissedReason(reason);
                            }
                          }}
                          onCarryToTomorrow={
                            onCarryTaskToTomorrow
                              ? () => onCarryTaskToTomorrow(task.id)
                              : undefined
                          }
                        />
                      ))}
                    </div>

                    {/* Popup Footer Actions */}
                    <div className="px-4 py-3 border-t border-white/12 bg-black/20 space-y-2 shrink-0">
                      {(diagnosisBlockedHint || !allReasonsProvided) && (
                        <div className="text-[11px] font-bold text-amber-200 text-center">
                          {allReasonsProvided
                            ? 'دلیل تمام کارها ثبت شد؛ اکنون می‌توانید ببندید.'
                            : formatDigits(
                                `${unresolvedTasks.length} کار هنوز بدون دلیل است — ثبت دلیل برای بستن پنجره الزامی است.`,
                                numeralSystem
                              )}
                        </div>
                      )}
                      <button
                        type="button"
                        disabled={!allReasonsProvided}
                        onClick={() => {
                          if (!allReasonsProvided) {
                            setDiagnosisBlockedHint(true);
                            return;
                          }
                          setDiagnosisPopupOpen(false);
                        }}
                        className="w-full min-h-[44px] px-4 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed"
                        style={{
                          background: 'var(--accent-grad)',
                          color: 'var(--accent-contrast)',
                        }}
                      >
                        <Check className="h-4 w-4" strokeWidth={2.8} />
                        <span>
                          {allReasonsProvided
                            ? 'ذخیره و بستن'
                            : formatDigits(
                                `ثبت دلیل (${unresolvedTasks.length} مورد باقی‌مانده)`,
                                numeralSystem
                              )}
                        </span>
                      </button>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>,
            document.body
          )}
      </section>
    );
  }
);

NightReflectionCard.displayName = 'NightReflectionCard';
