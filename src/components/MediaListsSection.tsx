import React, {useEffect, useMemo, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  BookOpen,
  Check,
  Film,
  GraduationCap,
  Headphones,
  Minus,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppSettings,
  MediaCategoryId,
  MediaItemStatus,
  MediaListItem,
} from '../types';
import {formatDigits} from '../lib/jalali';
import {registerBackHandler} from '../lib/native';

interface CategoryConfig {
  title: string;
  addLabel: string;
  emptyTitle: string;
  titlePlaceholder: string;
  creatorLabel: string;
  creatorPlaceholder: string;
  subTypes: string[];
  defaultUnit: string;
  statusLabels: Record<MediaItemStatus, string>;
  icon: React.FC<{className?: string}>;
}

const CATEGORY_CONFIG: Record<MediaCategoryId, CategoryConfig> = {
  watchlist: {
    title: 'دیدنی‌ها',
    addLabel: 'افزودن به دیدنی‌ها',
    emptyTitle: 'لیست فیلم و سریال‌های دیدنی خالی است',
    titlePlaceholder: 'نام فیلم، سریال، مستند یا انیمیشن...',
    creatorLabel: 'کارگردان / شبکه (اختیاری)',
    creatorPlaceholder: 'مثلاً: کریستوفر نولان یا HBO',
    subTypes: ['فیلم', 'سریال', 'مستند', 'انیمیشن', 'انیمه'],
    defaultUnit: 'قسمت',
    statusLabels: {
      todo: 'در صف تماشا',
      in_progress: 'در حال تماشا',
      done: 'دیده‌شده',
    },
    icon: Film,
  },
  listenlist: {
    title: 'شنیدنی‌ها',
    addLabel: 'افزودن به شنیدنی‌ها',
    emptyTitle: 'لیست پادکست و فایل‌های صوتی خالی است',
    titlePlaceholder: 'نام پادکست، سخنرانی، فایل صوتی یا کتاب صوتی...',
    creatorLabel: 'گوینده / تولیدکننده (اختیاری)',
    creatorPlaceholder: 'مثلاً: بی‌پلاس یا نام سخنران',
    subTypes: ['پادکست', 'سخنرانی', 'فایل صوتی', 'کتاب صوتی', 'مصاحبه'],
    defaultUnit: 'اپیزود',
    statusLabels: {
      todo: 'در صف گوش دادن',
      in_progress: 'در حال گوش دادن',
      done: 'شنیده‌شده',
    },
    icon: Headphones,
  },
  readlist: {
    title: 'خواندنی‌ها',
    addLabel: 'افزودن به خواندنی‌ها',
    emptyTitle: 'لیست کتاب‌ها، جزوات و مقالات خالی است',
    titlePlaceholder: 'نام کتاب، جزوه یا مقاله...',
    creatorLabel: 'نویسنده / منبع (اختیاری)',
    creatorPlaceholder: 'مثلاً: جیمز کلیر',
    subTypes: ['کتاب', 'جزوه', 'مقاله', 'نشریه / وبلاگ'],
    defaultUnit: 'صفحه',
    statusLabels: {
      todo: 'برای مطالعه',
      in_progress: 'در حال مطالعه',
      done: 'خوانده‌شده',
    },
    icon: BookOpen,
  },
  courses: {
    title: 'دوره‌ها',
    addLabel: 'افزودن دوره یا کلاس',
    emptyTitle: 'لیست دوره‌ها و کلاس‌ها خالی است',
    titlePlaceholder: 'نام دوره، کلاس یا کارگاه...',
    creatorLabel: 'مدرس / پلتفرم (اختیاری)',
    creatorPlaceholder: 'مثلاً: مکتب‌خونه یا نام استاد',
    subTypes: ['دوره آنلاین', 'کلاس حضوری', 'کارگاه', 'بوت‌کمپ', 'وبینار'],
    defaultUnit: 'جلسه',
    statusLabels: {
      todo: 'ثبت‌نام / در انتظار',
      in_progress: 'در حال گذراندن',
      done: 'تکمیل‌شده',
    },
    icon: GraduationCap,
  },
};

interface MediaListsSectionProps {
  category: MediaCategoryId;
  items: MediaListItem[];
  settings: AppSettings;
  onSaveItems: (next: MediaListItem[]) => void;
  onNotifyToast: (
    title: string,
    message?: string,
    type?: 'success' | 'info' | 'warning' | 'error'
  ) => void;
}

export const MediaListsSection: React.FC<MediaListsSectionProps> = ({
  category,
  items,
  settings,
  onSaveItems,
  onNotifyToast,
}) => {
  const num = settings.numeralSystem;
  const cfg = CATEGORY_CONFIG[category];
  const HeaderIcon = cfg.icon;

  const [statusFilter, setStatusFilter] = useState<'all' | MediaItemStatus>('all');
  const [search, setSearch] = useState('');

  // Modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [subType, setSubType] = useState(cfg.subTypes[0]);
  const [creator, setCreator] = useState('');
  const [status, setStatus] = useState<MediaItemStatus>('todo');
  const [progressCurrent, setProgressCurrent] = useState('');
  const [progressTotal, setProgressTotal] = useState('');
  const [progressUnit, setProgressUnit] = useState(cfg.defaultUnit);
  const [rating, setRating] = useState<number>(0);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    setStatusFilter('all');
    setSearch('');
  }, [category]);

  useEffect(() => {
    if (!formOpen) return;
    return registerBackHandler(() => {
      setFormOpen(false);
      return true;
    });
  }, [formOpen]);

  const categoryItems = useMemo(() => {
    return items
      .filter((it) => it.category === category)
      .sort((a, b) => {
        const order: Record<MediaItemStatus, number> = {
          in_progress: 0,
          todo: 1,
          done: 2,
        };
        if (order[a.status] !== order[b.status]) {
          return order[a.status] - order[b.status];
        }
        return b.updatedAt - a.updatedAt;
      });
  }, [items, category]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categoryItems.filter((it) => {
      if (statusFilter !== 'all' && it.status !== statusFilter) return false;
      if (!q) return true;
      return (
        it.title.toLowerCase().includes(q) ||
        (it.creator ?? '').toLowerCase().includes(q) ||
        (it.subType ?? '').toLowerCase().includes(q) ||
        (it.notes ?? '').toLowerCase().includes(q)
      );
    });
  }, [categoryItems, statusFilter, search]);

  const counts = useMemo(() => {
    let todo = 0;
    let inProgress = 0;
    let done = 0;
    for (const it of categoryItems) {
      if (it.status === 'todo') todo += 1;
      else if (it.status === 'in_progress') inProgress += 1;
      else done += 1;
    }
    return {all: categoryItems.length, todo, inProgress, done};
  }, [categoryItems]);

  const openNew = () => {
    setEditingId(null);
    setTitle('');
    setSubType(cfg.subTypes[0]);
    setCreator('');
    setStatus('todo');
    setProgressCurrent('');
    setProgressTotal('');
    setProgressUnit(cfg.defaultUnit);
    setRating(0);
    setNotes('');
    setFormOpen(true);
  };

  const openEdit = (it: MediaListItem) => {
    setEditingId(it.id);
    setTitle(it.title);
    setSubType(it.subType || cfg.subTypes[0]);
    setCreator(it.creator ?? '');
    setStatus(it.status);
    setProgressCurrent(
      typeof it.progressCurrent === 'number' ? String(it.progressCurrent) : ''
    );
    setProgressTotal(
      typeof it.progressTotal === 'number' ? String(it.progressTotal) : ''
    );
    setProgressUnit(it.progressUnit || cfg.defaultUnit);
    setRating(it.rating ?? 0);
    setNotes(it.notes ?? '');
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    const now = Date.now();
    const curNum = progressCurrent.trim() ? Math.max(0, Math.floor(Number(progressCurrent) || 0)) : undefined;
    const totNum = progressTotal.trim() ? Math.max(1, Math.floor(Number(progressTotal) || 0)) : undefined;

    if (editingId) {
      onSaveItems(
        items.map((it) =>
          it.id === editingId
            ? {
                ...it,
                title: trimmed,
                subType: subType.trim() || undefined,
                creator: creator.trim() || undefined,
                status,
                progressCurrent: curNum,
                progressTotal: totNum,
                progressUnit: progressUnit.trim() || undefined,
                rating: rating > 0 ? rating : undefined,
                notes: notes.trim() || undefined,
                updatedAt: now,
              }
            : it
        )
      );
      onNotifyToast('مورد با موفقیت ویرایش شد.', undefined, 'success');
    } else {
      const next: MediaListItem = {
        id: `media_${category}_${now}_${Math.random().toString(36).slice(2, 6)}`,
        category,
        title: trimmed,
        subType: subType.trim() || undefined,
        creator: creator.trim() || undefined,
        status,
        progressCurrent: curNum,
        progressTotal: totNum,
        progressUnit: progressUnit.trim() || undefined,
        rating: rating > 0 ? rating : undefined,
        notes: notes.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      };
      onSaveItems([next, ...items]);
      onNotifyToast(`به لیست ${cfg.title} اضافه شد.`, undefined, 'success');
    }
    setFormOpen(false);
  };

  const handleDelete = (id: string) => {
    onSaveItems(items.filter((it) => it.id !== id));
    onNotifyToast('مورد حذف شد.', undefined, 'info');
  };

  const cycleStatus = (it: MediaListItem) => {
    const nextStatus: MediaItemStatus =
      it.status === 'todo'
        ? 'in_progress'
        : it.status === 'in_progress'
        ? 'done'
        : 'todo';
    onSaveItems(
      items.map((x) =>
        x.id === it.id
          ? {
              ...x,
              status: nextStatus,
              progressCurrent:
                nextStatus === 'done' && x.progressTotal
                  ? x.progressTotal
                  : x.progressCurrent,
              updatedAt: Date.now(),
            }
          : x
      )
    );
  };

  const stepProgress = (it: MediaListItem, delta: number) => {
    const cur = it.progressCurrent ?? 0;
    const nextVal = Math.max(
      0,
      it.progressTotal ? Math.min(it.progressTotal, cur + delta) : cur + delta
    );
    const nextStatus: MediaItemStatus =
      it.progressTotal && nextVal >= it.progressTotal
        ? 'done'
        : nextVal > 0 && it.status === 'todo'
        ? 'in_progress'
        : it.status;
    onSaveItems(
      items.map((x) =>
        x.id === it.id
          ? {
              ...x,
              progressCurrent: nextVal,
              status: nextStatus,
              updatedAt: Date.now(),
            }
          : x
      )
    );
  };

  return (
    <div className="space-y-3.5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-black text-[var(--text-primary)] flex items-center gap-1.5">
            <HeaderIcon className="h-4 w-4 text-[var(--accent)] shrink-0" />
            <span>
              {cfg.title} ({formatDigits(counts.all, num)})
            </span>
          </h2>
          {counts.all > 0 && (
            <p className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
              {formatDigits(
                `${counts.inProgress} در حال انجام · ${counts.todo} در صف · ${counts.done} تکمیل‌شده`,
                num
              )}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={openNew}
          className="min-h-[40px] px-3.5 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>مورد جدید</span>
        </button>
      </div>

      {/* Filter Tabs + Search (when items exist) */}
      {counts.all > 0 && (
        <div className="space-y-2">
          <div className="grid grid-cols-4 gap-1 p-1 app-control glass-inset">
            {(
              [
                {id: 'all', label: 'همه', count: counts.all},
                {id: 'in_progress', label: 'جاری', count: counts.inProgress},
                {id: 'todo', label: 'در صف', count: counts.todo},
                {id: 'done', label: 'تکمیل', count: counts.done},
              ] as const
            ).map((f) => {
              const active = statusFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`min-h-[34px] px-1.5 app-control text-[11px] font-extrabold tabular-nums transition-all cursor-pointer truncate ${
                    active
                      ? 'btn-accent-grad'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {f.label} ({formatDigits(f.count, num)})
                </button>
              );
            })}
          </div>

          {counts.all >= 4 && (
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`جستجو در ${cfg.title}...`}
                className="w-full min-h-[38px] pr-8 pl-3 app-control glass-inset text-xs font-bold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
          )}
        </div>
      )}

      {/* List Body */}
      {categoryItems.length === 0 ? (
        <div className="py-7 px-4 text-center space-y-3 app-control glass-inset">
          <HeaderIcon className="mx-auto h-8 w-8 text-[var(--accent)]" />
          <p className="text-sm font-black text-[var(--text-primary)]">
            {cfg.emptyTitle}
          </p>
          <button
            type="button"
            onClick={openNew}
            className="min-h-[42px] px-4 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{cfg.addLabel}</span>
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="py-5 text-center text-xs font-bold text-[var(--text-muted)]">
          موردی با این فیلتر پیدا نشد.
        </div>
      ) : (
        <div className="space-y-2">
          {filteredItems.map((it) => {
            const isDone = it.status === 'done';
            const hasProgress =
              typeof it.progressCurrent === 'number' || typeof it.progressTotal === 'number';
            const cur = it.progressCurrent ?? 0;
            const tot = it.progressTotal;
            const pct =
              tot && tot > 0 ? Math.min(100, Math.round((cur / tot) * 100)) : null;
            const unit = it.progressUnit || cfg.defaultUnit;

            return (
              <div
                key={it.id}
                className={`p-3 app-control border border-[var(--border-subtle)] space-y-2 transition-opacity ${
                  isDone ? 'opacity-72' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => cycleStatus(it)}
                      aria-label={`تغییر وضعیت ${it.title}`}
                      title="تغییر وضعیت (در صف ← در حال انجام ← تکمیل)"
                      className="mt-0.5 h-6 w-6 rounded-full border-2 flex items-center justify-center shrink-0 cursor-pointer transition-all"
                      style={
                        isDone
                          ? {
                              background: 'var(--accent-grad)',
                              borderColor: 'transparent',
                            }
                          : it.status === 'in_progress'
                          ? {
                              borderColor: '#f59e0b',
                              backgroundColor: 'rgba(245, 158, 11, 0.14)',
                            }
                          : {
                              borderColor: 'var(--border-strong)',
                            }
                      }
                    >
                      {isDone ? (
                        <Check className="h-3.5 w-3.5 text-white" strokeWidth={2.8} />
                      ) : it.status === 'in_progress' ? (
                        <span className="h-2 w-2 rounded-full bg-amber-500" />
                      ) : null}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm font-black leading-snug break-words ${
                          isDone
                            ? 'line-through text-[var(--text-muted)]'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {it.title}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-bold text-[var(--text-muted)] mt-0.5">
                        {it.subType && (
                          <span className="text-[var(--accent)]">{it.subType}</span>
                        )}
                        {it.creator && (
                          <>
                            <span>·</span>
                            <span className="truncate max-w-[140px]">{it.creator}</span>
                          </>
                        )}
                        <span>·</span>
                        <span
                          className={
                            isDone
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : it.status === 'in_progress'
                              ? 'text-amber-600 dark:text-amber-400'
                              : ''
                          }
                        >
                          {cfg.statusLabels[it.status]}
                        </span>
                        {it.rating && it.rating > 0 && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-0.5 text-amber-500 tabular-nums">
                              <Star className="h-3 w-3 fill-amber-500" />
                              {formatDigits(it.rating, num)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(it)}
                      aria-label={`ویرایش ${it.title}`}
                      className="h-8 w-8 app-control flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(it.id)}
                      aria-label={`حذف ${it.title}`}
                      className="h-8 w-8 app-control flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {hasProgress && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold tabular-nums">
                      <span className="text-[var(--text-secondary)]">
                        {tot
                          ? formatDigits(`${cur} از ${tot} ${unit}`, num)
                          : formatDigits(`${cur} ${unit}`, num)}
                        {pct !== null ? formatDigits(` (${pct}٪)`, num) : ''}
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => stepProgress(it, -1)}
                          aria-label="کاهش پیشرفت"
                          className="h-7 w-7 rounded-lg glass-inset flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => stepProgress(it, 1)}
                          aria-label="افزایش پیشرفت"
                          className="h-7 w-7 rounded-lg glass-inset flex items-center justify-center text-[var(--accent)] cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    {pct !== null && (
                      <div className="h-1.5 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-200"
                          style={{
                            width: `${pct}%`,
                            background: isDone ? '#10b981' : 'var(--accent-grad)',
                          }}
                        />
                      </div>
                    )}
                  </div>
                )}

                {it.notes && (
                  <p className="text-[11.5px] text-[var(--text-muted)] leading-relaxed whitespace-pre-wrap break-words pt-0.5">
                    {it.notes}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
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
                  className="w-full max-w-md app-card-strong p-4 space-y-3.5 max-h-[88dvh] keyboard-safe-sheet overflow-y-auto"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
                    <h3 className="text-sm font-black text-[var(--text-primary)]">
                      {editingId ? `ویرایش در ${cfg.title}` : cfg.addLabel}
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

                  <form onSubmit={handleSave} className="space-y-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-extrabold text-[var(--text-secondary)]">
                        عنوان
                      </span>
                      <input
                        type="text"
                        required
                        autoFocus
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder={cfg.titlePlaceholder}
                        className="w-full min-h-[42px] px-3 app-control glass-inset text-sm font-bold text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                      />
                    </label>

                    <div className="space-y-1.5">
                      <span className="text-xs font-extrabold text-[var(--text-secondary)]">
                        نوع
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {cfg.subTypes.map((st) => {
                          const active = subType === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setSubType(st)}
                              className={`min-h-[34px] px-2.5 app-control text-[11px] font-bold cursor-pointer transition-all ${
                                active
                                  ? 'btn-accent-grad'
                                  : 'glass-inset text-[var(--text-secondary)]'
                              }`}
                            >
                              {st}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-xs font-extrabold text-[var(--text-secondary)]">
                        {cfg.creatorLabel}
                      </span>
                      <input
                        type="text"
                        value={creator}
                        onChange={(e) => setCreator(e.target.value)}
                        placeholder={cfg.creatorPlaceholder}
                        className="w-full min-h-[40px] px-3 app-control glass-inset text-xs font-bold text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                      />
                    </label>

                    <div className="space-y-1.5">
                      <span className="text-xs font-extrabold text-[var(--text-secondary)]">
                        وضعیت
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(['todo', 'in_progress', 'done'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setStatus(st)}
                            className={`min-h-[36px] px-2 app-control text-[11px] font-bold cursor-pointer ${
                              status === st
                                ? 'btn-accent-grad'
                                : 'glass-inset text-[var(--text-secondary)]'
                            }`}
                          >
                            {cfg.statusLabels[st]}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Optional Progress */}
                    <div className="grid grid-cols-3 gap-2">
                      <label className="block space-y-1">
                        <span className="text-[11px] font-bold text-[var(--text-muted)]">
                          پیشرفت فعلی
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={progressCurrent}
                          onChange={(e) => setProgressCurrent(e.target.value)}
                          placeholder="۰"
                          dir="ltr"
                          className="w-full min-h-[38px] px-2.5 app-control glass-inset text-xs font-bold tabular-nums text-[var(--text-primary)]"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] font-bold text-[var(--text-muted)]">
                          مجموع کل
                        </span>
                        <input
                          type="number"
                          min={1}
                          value={progressTotal}
                          onChange={(e) => setProgressTotal(e.target.value)}
                          placeholder="مثلاً ۱۰"
                          dir="ltr"
                          className="w-full min-h-[38px] px-2.5 app-control glass-inset text-xs font-bold tabular-nums text-[var(--text-primary)]"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] font-bold text-[var(--text-muted)]">
                          واحد
                        </span>
                        <input
                          type="text"
                          value={progressUnit}
                          onChange={(e) => setProgressUnit(e.target.value)}
                          placeholder={cfg.defaultUnit}
                          className="w-full min-h-[38px] px-2.5 app-control glass-inset text-xs font-bold text-[var(--text-primary)]"
                        />
                      </label>
                    </div>

                    {/* Rating 1-5 */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[var(--text-secondary)]">
                        امتیاز (اختیاری)
                      </span>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((starVal) => (
                          <button
                            key={starVal}
                            type="button"
                            onClick={() => setRating((r) => (r === starVal ? 0 : starVal))}
                            className="h-8 w-8 app-control flex items-center justify-center cursor-pointer"
                          >
                            <Star
                              className={`h-4 w-4 ${
                                starVal <= rating
                                  ? 'text-amber-500 fill-amber-500'
                                  : 'text-[var(--text-muted)]'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-xs font-extrabold text-[var(--text-secondary)]">
                        یادداشت / خلاصه (اختیاری)
                      </span>
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="توضیح یا نکته مهم..."
                        className="w-full px-3 py-2 app-control glass-inset text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] resize-none"
                      />
                    </label>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={!title.trim()}
                        className="flex-1 min-h-[44px] app-control btn-accent-grad text-sm font-black cursor-pointer disabled:opacity-45"
                      >
                        {editingId ? 'ذخیره تغییرات' : 'افزودن به لیست'}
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
