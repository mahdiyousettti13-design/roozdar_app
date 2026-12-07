import React, {useEffect, useMemo, useState} from 'react';
import {
  BookOpen,
  CalendarClock,
  Check,
  Compass,
  Lock,
  Plus,
  Save,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import {
  GamificationState,
  MonthlyLifeReview,
  MonthlyWheelScore,
  NumeralSystem,
  WheelLifeDimension,
  getDimensionIcon,
  resolveLifeDimensions,
} from '../types';
import {PERSIAN_MONTHS, dateKeyToJalali, formatDigits, pad2} from '../lib/jalali';
import {VoiceNoteMeta, VoiceNotePlayer, VoiceNoteRecorder} from './VoiceNoteControls';
import {deleteVoiceNote} from '../lib/voiceNotesDb';

interface MonthlyWheelReviewSectionProps {
  todayKey: string;
  gamification: GamificationState;
  numeralSystem: NumeralSystem;
  onUpdateGamification: (next: GamificationState) => void;
  onNotifyToast: (
    title: string,
    message?: string,
    type?: 'info' | 'success' | 'warning' | 'error' | 'reward'
  ) => void;
}

const WHEEL_COLORS = [
  '#8b5cf6',
  '#10b981',
  '#3b82f6',
  '#f59e0b',
  '#ec4899',
  '#06b6d4',
  '#ef4444',
  '#14b8a6',
];

function formatJalaliMonthLabel(monthKey: string, num: NumeralSystem): string {
  const [yStr, mStr] = monthKey.split('-');
  const jy = Number(yStr) || 1405;
  const jm = Number(mStr) || 1;
  const monthName = PERSIAN_MONTHS[(jm - 1 + 12) % 12] ?? '';
  return `${monthName} ${formatDigits(jy, num)}`;
}

function getPreviousJalaliMonth(jy: number, jm: number): {jy: number; jm: number; key: string} {
  if (jm <= 1) {
    const prevJy = jy - 1;
    return {jy: prevJy, jm: 12, key: `${prevJy}-12`};
  }
  const prevJm = jm - 1;
  return {jy, jm: prevJm, key: `${jy}-${pad2(prevJm)}`};
}

function getNextJalaliMonth(jy: number, jm: number): {jy: number; jm: number; key: string} {
  if (jm >= 12) {
    const nextJy = jy + 1;
    return {jy: nextJy, jm: 1, key: `${nextJy}-01`};
  }
  const nextJm = jm + 1;
  return {jy, jm: nextJm, key: `${jy}-${pad2(nextJm)}`};
}

/**
 * Interactive SVG Wheel of Life chart (چرخ زندگی).
 */
const WheelOfLifeSvg: React.FC<{
  dimensions: MonthlyWheelScore[];
  num: NumeralSystem;
}> = ({dimensions, num}) => {
  const size = 320;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 88;
  const levels = [2, 4, 6, 8, 10];
  const count = dimensions.length;

  const angleFor = (idx: number) => -Math.PI / 2 + (idx * 2 * Math.PI) / Math.max(1, count);

  const polygonPoints =
    count >= 3
      ? dimensions
          .map((d, i) => {
            const r = (Math.max(1, Math.min(10, d.score)) / 10) * maxR;
            const a = angleFor(i);
            return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
          })
          .join(' ')
      : '';

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[300px] mx-auto overflow-visible select-none">
      {/* Concentric score rings */}
      {levels.map((lv) => {
        const r = (lv / 10) * maxR;
        return (
          <g key={lv}>
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke="var(--border-subtle)"
              strokeDasharray={lv === 10 ? undefined : '2.5 2.5'}
              strokeWidth={lv === 10 ? 1.25 : 0.9}
            />
            <text
              x={cx}
              y={cy - r - 2}
              textAnchor="middle"
              fontSize="7.5"
              fontWeight="700"
              fill="var(--text-muted)"
            >
              {formatDigits(lv, num)}
            </text>
          </g>
        );
      })}

      {/* Sector wedges for visual Wheel of Life feel */}
      {count >= 3 &&
        dimensions.map((d, i) => {
          const halfStep = Math.PI / count;
          const a1 = angleFor(i) - halfStep;
          const a2 = angleFor(i) + halfStep;
          const r = (Math.max(1, Math.min(10, d.score)) / 10) * maxR;
          const x1 = cx + r * Math.cos(a1);
          const y1 = cy + r * Math.sin(a1);
          const x2 = cx + r * Math.cos(a2);
          const y2 = cy + r * Math.sin(a2);
          return (
            <path
              key={`wedge_${d.id}`}
              d={`M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(
                1
              )} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`}
              fill={d.color}
              fillOpacity={0.14}
            />
          );
        })}

      {/* Radial spokes */}
      {dimensions.map((d, i) => {
        const a = angleFor(i);
        const ex = cx + maxR * Math.cos(a);
        const ey = cy + maxR * Math.sin(a);
        return (
          <line
            key={`spoke_${d.id}`}
            x1={cx}
            y1={cy}
            x2={ex.toFixed(1)}
            y2={ey.toFixed(1)}
            stroke="var(--border-strong)"
            strokeOpacity={0.5}
            strokeWidth={1}
          />
        );
      })}

      {/* Connected polygon */}
      {count >= 3 && (
        <polygon
          points={polygonPoints}
          fill="var(--accent)"
          fillOpacity={0.18}
          stroke="var(--accent)"
          strokeWidth={2.2}
          strokeLinejoin="round"
        />
      )}

      {/* Radial score bars if fewer than 3 dimensions */}
      {count > 0 &&
        count < 3 &&
        dimensions.map((d, i) => {
          const a = angleFor(i);
          const r = (Math.max(1, Math.min(10, d.score)) / 10) * maxR;
          return (
            <line
              key={`bar_${d.id}`}
              x1={cx}
              y1={cy}
              x2={(cx + r * Math.cos(a)).toFixed(1)}
              y2={(cy + r * Math.sin(a)).toFixed(1)}
              stroke={d.color}
              strokeWidth={6}
              strokeLinecap="round"
            />
          );
        })}

      {/* Dimension vertices & outer labels */}
      {dimensions.map((d, i) => {
        const a = angleFor(i);
        const r = (Math.max(1, Math.min(10, d.score)) / 10) * maxR;
        const px = cx + r * Math.cos(a);
        const py = cy + r * Math.sin(a);
        const labelR = maxR + 24;
        const lx = cx + labelR * Math.cos(a);
        const ly = cy + labelR * Math.sin(a);
        const shortLabel = d.label.length > 15 ? `${d.label.slice(0, 14)}…` : d.label;

        return (
          <g key={`node_${d.id}`}>
            <circle
              cx={px.toFixed(1)}
              cy={py.toFixed(1)}
              r={4.2}
              fill={d.color}
              stroke="var(--bg-surface)"
              strokeWidth={1.6}
            />
            <text
              x={lx.toFixed(1)}
              y={ly.toFixed(1)}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="9.5"
              fontWeight="800"
              fill="var(--text-primary)"
            >
              {shortLabel}
            </text>
            <text
              x={lx.toFixed(1)}
              y={(ly + 11.5).toFixed(1)}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="8.5"
              fontWeight="900"
              fill={d.color}
            >
              {formatDigits(`${d.score}/۱۰`, num)}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

interface MonthlyBulletEditorProps {
  title: string;
  icon: React.ReactNode;
  items: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  accentColor: string;
  num: NumeralSystem;
  readOnly: boolean;
}

const MonthlyBulletEditor: React.FC<MonthlyBulletEditorProps> = ({
  title,
  icon,
  items,
  onChange,
  placeholder,
  accentColor,
  num,
  readOnly,
}) => {
  const [draft, setDraft] = useState('');

  const handleAdd = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onChange([...items, trimmed]);
    setDraft('');
  };

  return (
    <div className="p-3 rounded-2xl glass-inset border border-[var(--border-subtle)] space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-black" style={{color: accentColor}}>
          {icon}
          <span className="text-[var(--text-primary)]">{title}</span>
        </div>
        <span className="text-[10.5px] font-bold text-[var(--text-muted)] tabular-nums">
          {formatDigits(`${items.length} مورد`, num)}
        </span>
      </div>

      {items.length > 0 ? (
        <ul className="space-y-1.5">
          {items.map((item, idx) => (
            <li
              key={`${idx}_${item.slice(0, 12)}`}
              className="flex items-start justify-between gap-2 px-2.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
            >
              <div className="flex items-start gap-2 min-w-0">
                <span
                  className="h-1.5 w-1.5 rounded-full mt-1.5 shrink-0"
                  style={{backgroundColor: accentColor}}
                />
                <span className="leading-relaxed break-words">{item}</span>
              </div>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => onChange(items.filter((_, i) => i !== idx))}
                  aria-label="حذف مورد"
                  className="h-6 w-6 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 cursor-pointer shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[11px] text-[var(--text-muted)]">موردی ثبت نشده است.</p>
      )}

      {!readOnly && (
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder={placeholder}
            className="flex-1 min-w-0 min-h-[38px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={!draft.trim()}
            aria-label={`افزودن به ${title}`}
            className="min-h-[38px] px-3 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>افزودن</span>
          </button>
        </div>
      )}
    </div>
  );
};

export const MonthlyWheelReviewSection: React.FC<MonthlyWheelReviewSectionProps> = ({
  todayKey,
  gamification,
  numeralSystem: num,
  onUpdateGamification,
  onNotifyToast,
}) => {
  const todayJalali = useMemo(() => dateKeyToJalali(todayKey), [todayKey]);
  const prevMonth = useMemo(
    () => getPreviousJalaliMonth(todayJalali.jy, todayJalali.jm),
    [todayJalali.jy, todayJalali.jm]
  );
  const nextMonth = useMemo(
    () => getNextJalaliMonth(todayJalali.jy, todayJalali.jm),
    [todayJalali.jy, todayJalali.jm]
  );

  const isWindowOpen = todayJalali.jd <= 3;
  const remainingWindowDays = isWindowOpen ? 4 - todayJalali.jd : 0;

  const savedReviews = useMemo(
    () => gamification.monthlyReviews ?? {},
    [gamification.monthlyReviews]
  );

  // Template dimensions persist from month to month (auto-inherited & synced with Goals dimensions)
  const templateDimensions: WheelLifeDimension[] = useMemo(
    () => resolveLifeDimensions(gamification.wheelDimensions),
    [gamification.wheelDimensions]
  );

  // All selectable months: previous month + any previously saved months (newest first)
  const availableMonthKeys = useMemo(() => {
    const keys = new Set<string>([prevMonth.key, ...Object.keys(savedReviews)]);
    return Array.from(keys).sort((a, b) => b.localeCompare(a));
  }, [prevMonth.key, savedReviews]);

  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(prevMonth.key);

  useEffect(() => {
    if (!availableMonthKeys.includes(selectedMonthKey)) {
      setSelectedMonthKey(prevMonth.key);
    }
  }, [availableMonthKeys, selectedMonthKey, prevMonth.key]);

  const isSelectedPrevMonth = selectedMonthKey === prevMonth.key;
  const canEditSelectedMonth = isSelectedPrevMonth && isWindowOpen;
  const existingSelectedReview = savedReviews[selectedMonthKey];

  const buildInitialDimensions = (review?: MonthlyLifeReview): MonthlyWheelScore[] => {
    if (review && review.dimensions.length > 0) {
      return review.dimensions.map((d) => ({...d}));
    }
    return templateDimensions.map((d) => ({...d, score: 6}));
  };

  const [dimensionsDraft, setDimensionsDraft] = useState<MonthlyWheelScore[]>(() =>
    buildInitialDimensions(savedReviews[selectedMonthKey])
  );
  const [positiveItems, setPositiveItems] = useState<string[]>(
    () => savedReviews[selectedMonthKey]?.positiveItems ?? []
  );
  const [negativeItems, setNegativeItems] = useState<string[]>(
    () => savedReviews[selectedMonthKey]?.negativeItems ?? []
  );
  const [lessonItems, setLessonItems] = useState<string[]>(
    () => savedReviews[selectedMonthKey]?.lessonItems ?? []
  );
  const [notes, setNotes] = useState<string>(() => savedReviews[selectedMonthKey]?.notes ?? '');
  const [voiceMeta, setVoiceMeta] = useState<VoiceNoteMeta | null>(() => {
    const rev = savedReviews[selectedMonthKey];
    if (!rev?.voiceNoteId) return null;
    return {
      voiceNoteId: rev.voiceNoteId,
      voiceNoteDurationSec: rev.voiceNoteDurationSec,
      voiceNoteMimeType: rev.voiceNoteMimeType,
      voiceNoteCreatedAt: rev.voiceNoteCreatedAt,
    };
  });

  const hydratedSignatureRef = React.useRef<string>(`${selectedMonthKey}:${existingSelectedReview?.updatedAt ?? 0}`);

  // Reset local editor buffers only when switching selected month or when stored review updates externally
  useEffect(() => {
    const rev = savedReviews[selectedMonthKey];
    const sig = `${selectedMonthKey}:${rev?.updatedAt ?? 0}`;
    if (sig === hydratedSignatureRef.current) return;
    hydratedSignatureRef.current = sig;

    setDimensionsDraft(
      rev && rev.dimensions.length > 0
        ? rev.dimensions.map((d) => ({...d}))
        : templateDimensions.map((d) => ({...d, score: 6}))
    );
    setPositiveItems(rev?.positiveItems ?? []);
    setNegativeItems(rev?.negativeItems ?? []);
    setLessonItems(rev?.lessonItems ?? []);
    setNotes(rev?.notes ?? '');
    setVoiceMeta(
      rev?.voiceNoteId
        ? {
            voiceNoteId: rev.voiceNoteId,
            voiceNoteDurationSec: rev.voiceNoteDurationSec,
            voiceNoteMimeType: rev.voiceNoteMimeType,
            voiceNoteCreatedAt: rev.voiceNoteCreatedAt,
          }
        : null
    );
  }, [selectedMonthKey, savedReviews, templateDimensions]);

  const [newDimLabel, setNewDimLabel] = useState('');
  const [newDimColor, setNewDimColor] = useState(WHEEL_COLORS[0]);
  const [savedNotice, setSavedNotice] = useState(false);

  const persistTemplateDimensions = (nextDims: WheelLifeDimension[]) => {
    onUpdateGamification({
      ...gamification,
      wheelDimensions: nextDims,
    });
  };

  const handleAddDimension = () => {
    const label = newDimLabel.trim();
    if (!label) return;
    const id = `dim_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newDim: MonthlyWheelScore = {id, label, color: newDimColor, score: 6};
    const nextScoreDims = [...dimensionsDraft, newDim];
    setDimensionsDraft(nextScoreDims);

    const nextTemplate: WheelLifeDimension[] = nextScoreDims.map((d) => ({
      id: d.id,
      label: d.label,
      color: d.color,
      icon: getDimensionIcon(d),
    }));
    // Persist updated dimension list immediately so next month automatically inherits it
    if (canEditSelectedMonth && existingSelectedReview) {
      onUpdateGamification({
        ...gamification,
        wheelDimensions: nextTemplate,
        monthlyReviews: {
          ...(gamification.monthlyReviews ?? {}),
          [selectedMonthKey]: {
            ...existingSelectedReview,
            dimensions: nextScoreDims,
            updatedAt: Date.now(),
          },
        },
      });
    } else {
      persistTemplateDimensions(nextTemplate);
    }

    setNewDimLabel('');
    setNewDimColor(WHEEL_COLORS[(nextScoreDims.length + 1) % WHEEL_COLORS.length]);
  };

  const handleDeleteDimension = (dimId: string) => {
    if (dimensionsDraft.length <= 1) {
      onNotifyToast('حداقل ۱ بُعد لازم است', undefined, 'warning');
      return;
    }
    const nextScoreDims = dimensionsDraft.filter((d) => d.id !== dimId);
    setDimensionsDraft(nextScoreDims);

    const nextTemplate: WheelLifeDimension[] = nextScoreDims.map((d) => ({
      id: d.id,
      label: d.label,
      color: d.color,
      icon: getDimensionIcon(d),
    }));

    if (canEditSelectedMonth && existingSelectedReview) {
      onUpdateGamification({
        ...gamification,
        wheelDimensions: nextTemplate,
        monthlyReviews: {
          ...(gamification.monthlyReviews ?? {}),
          [selectedMonthKey]: {
            ...existingSelectedReview,
            dimensions: nextScoreDims,
            updatedAt: Date.now(),
          },
        },
      });
    } else {
      persistTemplateDimensions(nextTemplate);
    }
  };

  const handleScoreChange = (dimId: string, score: number) => {
    setDimensionsDraft((prev) =>
      prev.map((d) => (d.id === dimId ? {...d, score: Math.max(1, Math.min(10, score))} : d))
    );
  };

  const handleVoiceNoteChange = (meta: VoiceNoteMeta | null) => {
    const previousId = voiceMeta?.voiceNoteId;
    if (!meta && previousId) {
      void deleteVoiceNote(previousId);
    }
    setVoiceMeta(meta);

    if (canEditSelectedMonth) {
      const nextTemplate: WheelLifeDimension[] = dimensionsDraft.map((d) => ({
        id: d.id,
        label: d.label,
        color: d.color,
        icon: getDimensionIcon(d),
      }));
      const nextReview: MonthlyLifeReview = {
        monthKey: selectedMonthKey,
        dimensions: dimensionsDraft,
        positiveItems,
        negativeItems,
        lessonItems,
        notes,
        voiceNoteId: meta?.voiceNoteId,
        voiceNoteDurationSec: meta?.voiceNoteDurationSec,
        voiceNoteMimeType: meta?.voiceNoteMimeType,
        voiceNoteCreatedAt: meta?.voiceNoteCreatedAt,
        updatedAt: Date.now(),
      };
      onUpdateGamification({
        ...gamification,
        wheelDimensions: nextTemplate,
        monthlyReviews: {
          ...(gamification.monthlyReviews ?? {}),
          [selectedMonthKey]: nextReview,
        },
      });
    }
  };

  const handleSaveEvaluation = () => {
    if (!canEditSelectedMonth) return;
    const nextTemplate: WheelLifeDimension[] = dimensionsDraft.map((d) => ({
      id: d.id,
      label: d.label,
      color: d.color,
      icon: getDimensionIcon(d),
    }));
    const nextReview: MonthlyLifeReview = {
      monthKey: selectedMonthKey,
      dimensions: dimensionsDraft,
      positiveItems,
      negativeItems,
      lessonItems,
      notes: notes.trim(),
      voiceNoteId: voiceMeta?.voiceNoteId,
      voiceNoteDurationSec: voiceMeta?.voiceNoteDurationSec,
      voiceNoteMimeType: voiceMeta?.voiceNoteMimeType,
      voiceNoteCreatedAt: voiceMeta?.voiceNoteCreatedAt,
      updatedAt: Date.now(),
    };
    onUpdateGamification({
      ...gamification,
      wheelDimensions: nextTemplate,
      monthlyReviews: {
        ...(gamification.monthlyReviews ?? {}),
        [selectedMonthKey]: nextReview,
      },
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2200);
    onNotifyToast(
      `ارزیابی ${formatJalaliMonthLabel(selectedMonthKey, num)} ثبت شد`,
      undefined,
      'success'
    );
  };

  const averageScore = useMemo(() => {
    if (dimensionsDraft.length === 0) return 0;
    const sum = dimensionsDraft.reduce((acc, d) => acc + d.score, 0);
    return Number((sum / dimensionsDraft.length).toFixed(1));
  }, [dimensionsDraft]);

  const currentMonthName = PERSIAN_MONTHS[(todayJalali.jm - 1 + 12) % 12] ?? '';
  const nextMonthName = PERSIAN_MONTHS[(nextMonth.jm - 1 + 12) % 12] ?? '';
  const selectedMonthLabel = formatJalaliMonthLabel(selectedMonthKey, num);
  const prevMonthLabel = formatJalaliMonthLabel(prevMonth.key, num);

  return (
    <section className="app-card p-4 space-y-4">
      {/* Header & 3-Day Window Status */}
      <div className="flex items-start justify-between gap-2.5 flex-wrap">
        <div className="flex items-start gap-2 min-w-0">
          <Compass className="h-5 w-5 text-[var(--accent)] shrink-0 mt-0.5" />
          <div className="min-w-0 space-y-0.5">
            <h2 className="text-sm font-black text-[var(--text-primary)]">
              ارزیابی ماه گذشته (چرخ زندگی)
            </h2>
            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
              {isWindowOpen
                ? formatDigits(
                    `مهلت ثبت ارزیابی ${prevMonthLabel} باز است · ${remainingWindowDays} روز باقی‌مانده (تا ۳ ${currentMonthName})`,
                    num
                  )
                : formatDigits(
                    `مهلت ۳ روزه ارزیابی ${prevMonthLabel} به پایان رسیده · ارزیابی بعدی: ۱ تا ۳ ${nextMonthName}`,
                    num
                  )}
            </p>
          </div>
        </div>

        <span
          className={`text-[10.5px] font-black px-2.5 py-1 rounded-lg border shrink-0 tabular-nums ${
            isWindowOpen
              ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-500'
              : 'glass-inset border-[var(--border-subtle)] text-[var(--text-muted)]'
          }`}
        >
          {isWindowOpen ? 'مهلت باز' : 'خارج از مهلت ۳ روزه'}
        </span>
      </div>

      {/* Month Switcher (Prev month + saved history) */}
      {availableMonthKeys.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {availableMonthKeys.map((mk) => {
            const active = mk === selectedMonthKey;
            const hasSaved = Boolean(savedReviews[mk]);
            return (
              <button
                key={mk}
                type="button"
                onClick={() => setSelectedMonthKey(mk)}
                className={`min-h-[34px] px-2.5 app-control text-[11px] font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  active
                    ? 'btn-accent-grad'
                    : 'glass-inset text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span>{formatJalaliMonthLabel(mk, num)}</span>
                {hasSaved && <Check className="h-3 w-3 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}

      {/* Case A: Locked month with no saved submission yet (only template dimensions can be customized ahead of time) */}
      {!canEditSelectedMonth && !existingSelectedReview ? (
        <div className="space-y-3">
          <div className="p-3.5 rounded-2xl glass-inset border border-[var(--border-subtle)] flex items-start gap-2.5">
            <Lock className="h-4.5 w-4.5 text-[var(--text-muted)] shrink-0 mt-0.5" />
            <div className="text-xs text-[var(--text-secondary)] leading-relaxed space-y-1">
              <div className="font-extrabold text-[var(--text-primary)]">
                {`ارزیابی ${selectedMonthLabel} ثبت نشده است`}
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                {formatDigits(
                  `ثبت امتیاز چرخ زندگی و جمع‌بندی ماه گذشته فقط تا ۳ روز پس از پایان ماه (۱ تا ۳ هر ماه) فعال است. ارزیابی این ماه از ۱ تا ۳ ${nextMonthName} باز می‌شود.`,
                  num
                )}
              </p>
            </div>
          </div>

          {/* Template Dimension Customizer so user can still add/remove dimensions anytime */}
          <div className="p-3.5 rounded-2xl glass-inset border border-[var(--border-subtle)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-black text-[var(--text-primary)]">
                <CalendarClock className="h-4 w-4 text-[var(--accent)] shrink-0" />
                <span>ابعاد چرخ زندگی برای ارزیابی بعدی</span>
              </div>
              <span className="text-[10.5px] font-bold text-[var(--text-muted)] tabular-nums">
                {formatDigits(`${dimensionsDraft.length} بُعد`, num)}
              </span>
            </div>

            <WheelOfLifeSvg dimensions={dimensionsDraft} num={num} />

            <div className="space-y-1.5">
              {dimensionsDraft.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{backgroundColor: d.color}}
                    />
                    <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                      {d.label}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteDimension(d.id)}
                    aria-label={`حذف ${d.label}`}
                    className="h-7 w-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="pt-1 space-y-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {WHEEL_COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setNewDimColor(col)}
                    aria-label="انتخاب رنگ"
                    className={`h-6 w-6 rounded-full cursor-pointer transition-transform ${
                      newDimColor === col ? 'scale-110 ring-2 ring-[var(--text-primary)]' : 'opacity-75'
                    }`}
                    style={{backgroundColor: col}}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newDimLabel}
                  onChange={(e) => setNewDimLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddDimension();
                    }
                  }}
                  placeholder="افزودن بُعد جدید (مثلاً معنویت، مهارت...)"
                  className="flex-1 min-w-0 min-h-[38px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="button"
                  onClick={handleAddDimension}
                  disabled={!newDimLabel.trim()}
                  className="min-h-[38px] px-3 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>افزودن</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Case B: Editable (during 3-day window) OR Saved Archive Read-Only Inspection */
        <div className="space-y-4">
          {/* Wheel of Life Visualization + Average */}
          <div className="p-3.5 rounded-2xl glass-inset border border-[var(--border-subtle)] space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
              <span className="text-[var(--text-primary)]">
                چرخ زندگی · {selectedMonthLabel}
              </span>
              <span className="text-[var(--accent)] tabular-nums">
                {formatDigits(`میانگین تعادل: ${averageScore} از ۱۰`, num)}
              </span>
            </div>

            <WheelOfLifeSvg dimensions={dimensionsDraft} num={num} />

            {/* Dimension Score Sliders + Delete */}
            <div className="space-y-2 pt-1">
              {dimensionsDraft.map((d) => (
                <div
                  key={d.id}
                  className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{backgroundColor: d.color}}
                      />
                      <span className="text-xs font-extrabold text-[var(--text-primary)] truncate">
                        {d.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className="text-xs font-black tabular-nums px-2 py-0.5 rounded-md border"
                        style={{
                          color: d.color,
                          borderColor: `${d.color}44`,
                          backgroundColor: `${d.color}14`,
                        }}
                      >
                        {formatDigits(`${d.score} / ۱۰`, num)}
                      </span>
                      {canEditSelectedMonth && (
                        <button
                          type="button"
                          onClick={() => handleDeleteDimension(d.id)}
                          aria-label={`حذف ${d.label}`}
                          className="h-7 w-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {canEditSelectedMonth ? (
                    <input
                      type="range"
                      min={1}
                      max={10}
                      step={1}
                      value={d.score}
                      onChange={(e) => handleScoreChange(d.id, Number(e.target.value))}
                      aria-label={`امتیاز ${d.label}`}
                      className="w-full cursor-pointer accent-[var(--accent)]"
                      style={{accentColor: d.color}}
                    />
                  ) : (
                    <div className="h-1.5 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{width: `${d.score * 10}%`, backgroundColor: d.color}}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Add New Dimension (preserved for next months automatically) */}
            {canEditSelectedMonth && (
              <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-[var(--text-secondary)]">
                    افزودن بُعد جدید (در ماه‌های بعدی هم می‌ماند)
                  </span>
                  <div className="flex items-center gap-1">
                    {WHEEL_COLORS.slice(0, 6).map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setNewDimColor(col)}
                        aria-label="انتخاب رنگ"
                        className={`h-5 w-5 rounded-full cursor-pointer transition-transform ${
                          newDimColor === col
                            ? 'scale-110 ring-2 ring-[var(--text-primary)]'
                            : 'opacity-70'
                        }`}
                        style={{backgroundColor: col}}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newDimLabel}
                    onChange={(e) => setNewDimLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddDimension();
                      }
                    }}
                    placeholder="نام بُعد جدید..."
                    className="flex-1 min-w-0 min-h-[38px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="button"
                    onClick={handleAddDimension}
                    disabled={!newDimLabel.trim()}
                    className="min-h-[38px] px-3 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>افزودن</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Monthly Retrospective Reflection Lists */}
          <MonthlyBulletEditor
            title="نکات مثبت ماه گذشته"
            icon={<ThumbsUp className="h-4 w-4 shrink-0" />}
            items={positiveItems}
            onChange={setPositiveItems}
            placeholder="موفقیت‌ها، عادت‌های خوب یا دستاوردهای ماه..."
            accentColor="#10b981"
            num={num}
            readOnly={!canEditSelectedMonth}
          />

          <MonthlyBulletEditor
            title="نکات منفی ماه گذشته"
            icon={<ThumbsDown className="h-4 w-4 shrink-0" />}
            items={negativeItems}
            onChange={setNegativeItems}
            placeholder="چالش‌ها، لغزش‌ها یا نقاط نیازمند بهبود..."
            accentColor="#f43f5e"
            num={num}
            readOnly={!canEditSelectedMonth}
          />

          <MonthlyBulletEditor
            title="درس‌های ماه گذشته"
            icon={<BookOpen className="h-4 w-4 shrink-0" />}
            items={lessonItems}
            onChange={setLessonItems}
            placeholder="چه تجربه‌ای برای ماه جدید به دست آوردی؟"
            accentColor="#0ea5e9"
            num={num}
            readOnly={!canEditSelectedMonth}
          />

          {/* Free Note */}
          <div className="p-3 rounded-2xl glass-inset border border-[var(--border-subtle)] space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-black text-[var(--text-primary)]">
              <Sparkles className="h-4 w-4 text-[var(--accent)] shrink-0" />
              <span>یادداشت آزاد ماهانه</span>
            </div>
            {canEditSelectedMonth ? (
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="خلاصه حال‌وهوا، احساسات یا برنامه‌های کلیدی ماه گذشته را بنویس..."
                className="w-full min-h-[72px] px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] leading-relaxed resize-y"
              />
            ) : (
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed whitespace-pre-wrap">
                {notes.trim() || 'یادداشتی ثبت نشده است.'}
              </p>
            )}
          </div>

          {/* Monthly Voice Note */}
          {canEditSelectedMonth ? (
            <VoiceNoteRecorder
              dateKey={`month_${selectedMonthKey}`}
              voiceNoteId={voiceMeta?.voiceNoteId}
              voiceNoteDurationSec={voiceMeta?.voiceNoteDurationSec}
              numeralSystem={num}
              surfaceTheme="app"
              titleText="یادداشت صوتی ماه گذشته (اختیاری)"
              subtitleText="ذخیره آفلاین برای مرور و پخش در آمار ماهانه"
              onVoiceNoteChange={handleVoiceNoteChange}
            />
          ) : (
            voiceMeta?.voiceNoteId && (
              <VoiceNotePlayer
                voiceNoteId={voiceMeta.voiceNoteId}
                durationSec={voiceMeta.voiceNoteDurationSec}
                numeralSystem={num}
                surfaceTheme="app"
                titleText={`یادداشت صوتی ${selectedMonthLabel}`}
              />
            )
          )}

          {/* Save Button */}
          {canEditSelectedMonth && (
            <button
              type="button"
              onClick={handleSaveEvaluation}
              className="w-full min-h-[44px] app-control btn-accent-grad text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-sm active:scale-[0.99] transition-transform"
            >
              {savedNotice ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>ذخیره شد!</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>
                    {existingSelectedReview
                      ? `به‌روزرسانی ارزیابی ${selectedMonthLabel}`
                      : `ثبت ارزیابی ${selectedMonthLabel}`}
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      )}
    </section>
  );
};
