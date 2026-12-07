import React, {useEffect, useMemo, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  Check,
  ChevronLeft,
  FolderPlus,
  NotebookPen,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {AppSettings, FreeNoteEntry, FreeNoteTopic} from '../types';
import {formatDigits} from '../lib/jalali';
import {COLOR_SWATCHES} from '../lib/icons';
import {registerBackHandler} from '../lib/native';

interface FreeNotesSectionProps {
  topics: FreeNoteTopic[];
  settings: AppSettings;
  onSaveTopics: (next: FreeNoteTopic[]) => void;
  onNotifyToast: (
    title: string,
    message?: string,
    type?: 'success' | 'info' | 'warning' | 'error'
  ) => void;
}

export const FreeNotesSection: React.FC<FreeNotesSectionProps> = ({
  topics,
  settings,
  onSaveTopics,
  onNotifyToast,
}) => {
  const num = settings.numeralSystem;

  const [activeTopicId, setActiveTopicId] = useState<string | null>(
    () => topics[0]?.id ?? null
  );

  // Sync active topic when topics list changes
  useEffect(() => {
    if (topics.length === 0) {
      setActiveTopicId(null);
    } else if (!activeTopicId || !topics.some((t) => t.id === activeTopicId)) {
      setActiveTopicId(topics[0].id);
    }
  }, [topics, activeTopicId]);

  const activeTopic = useMemo(
    () => topics.find((t) => t.id === activeTopicId) ?? null,
    [topics, activeTopicId]
  );

  // Topic Form Modal
  const [topicModalOpen, setTopicModalOpen] = useState(false);
  const [editingTopicId, setEditingTopicId] = useState<string | null>(null);
  const [topicTitle, setTopicTitle] = useState('');
  const [topicDesc, setTopicDesc] = useState('');
  const [topicColor, setTopicColor] = useState(COLOR_SWATCHES[0]);

  // Quick add entry inside active topic
  const [entryTitle, setEntryTitle] = useState('');
  const [entryDetails, setEntryDetails] = useState('');
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);

  useEffect(() => {
    if (!topicModalOpen) return;
    return registerBackHandler(() => {
      setTopicModalOpen(false);
      return true;
    });
  }, [topicModalOpen]);

  const openNewTopic = () => {
    setEditingTopicId(null);
    setTopicTitle('');
    setTopicDesc('');
    setTopicColor(COLOR_SWATCHES[topics.length % COLOR_SWATCHES.length]);
    setTopicModalOpen(true);
  };

  const openEditTopic = (t: FreeNoteTopic) => {
    setEditingTopicId(t.id);
    setTopicTitle(t.title);
    setTopicDesc(t.description ?? '');
    setTopicColor(t.color || COLOR_SWATCHES[0]);
    setTopicModalOpen(true);
  };

  const saveTopic = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = topicTitle.trim();
    if (!trimmed) return;
    const now = Date.now();

    if (editingTopicId) {
      onSaveTopics(
        topics.map((t) =>
          t.id === editingTopicId
            ? {
                ...t,
                title: trimmed,
                description: topicDesc.trim() || undefined,
                color: topicColor,
                updatedAt: now,
              }
            : t
        )
      );
      onNotifyToast('موضوع ویرایش شد.', undefined, 'success');
    } else {
      const next: FreeNoteTopic = {
        id: `topic_${now}_${Math.random().toString(36).slice(2, 6)}`,
        title: trimmed,
        description: topicDesc.trim() || undefined,
        color: topicColor,
        entries: [],
        createdAt: now,
        updatedAt: now,
      };
      onSaveTopics([next, ...topics]);
      setActiveTopicId(next.id);
      onNotifyToast(`لیست «${trimmed}» ساخته شد.`, undefined, 'success');
    }
    setTopicModalOpen(false);
  };

  const deleteTopic = (id: string) => {
    onSaveTopics(topics.filter((t) => t.id !== id));
    onNotifyToast('موضوع حذف شد.', undefined, 'info');
  };

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTopic) return;
    const trimmed = entryTitle.trim();
    if (!trimmed) return;
    const now = Date.now();

    const updatedTopics = topics.map((t) => {
      if (t.id !== activeTopic.id) return t;
      if (editingEntryId) {
        return {
          ...t,
          updatedAt: now,
          entries: t.entries.map((en) =>
            en.id === editingEntryId
              ? {
                  ...en,
                  title: trimmed,
                  details: entryDetails.trim() || undefined,
                }
              : en
          ),
        };
      }
      const nextEntry: FreeNoteEntry = {
        id: `note_${now}_${Math.random().toString(36).slice(2, 6)}`,
        title: trimmed,
        details: entryDetails.trim() || undefined,
        done: false,
        createdAt: now,
      };
      return {
        ...t,
        updatedAt: now,
        entries: [nextEntry, ...t.entries],
      };
    });

    onSaveTopics(updatedTopics);
    setEntryTitle('');
    setEntryDetails('');
    setEditingEntryId(null);
  };

  const toggleEntryDone = (entryId: string) => {
    if (!activeTopic) return;
    onSaveTopics(
      topics.map((t) =>
        t.id === activeTopic.id
          ? {
              ...t,
              updatedAt: Date.now(),
              entries: t.entries.map((en) =>
                en.id === entryId ? {...en, done: !en.done} : en
              ),
            }
          : t
      )
    );
  };

  const startEditEntry = (en: FreeNoteEntry) => {
    setEditingEntryId(en.id);
    setEntryTitle(en.title);
    setEntryDetails(en.details ?? '');
  };

  const deleteEntry = (entryId: string) => {
    if (!activeTopic) return;
    onSaveTopics(
      topics.map((t) =>
        t.id === activeTopic.id
          ? {
              ...t,
              updatedAt: Date.now(),
              entries: t.entries.filter((en) => en.id !== entryId),
            }
          : t
      )
    );
    if (editingEntryId === entryId) {
      setEditingEntryId(null);
      setEntryTitle('');
      setEntryDetails('');
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-black text-[var(--text-primary)] flex items-center gap-1.5">
            <NotebookPen className="h-4 w-4 text-[var(--accent)] shrink-0" />
            <span>یادداشت آزاد ({formatDigits(topics.length, num)} موضوع)</span>
          </h2>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
            هر موضوع یا لیست دلخواه بسازید (مثل جاهایی که می‌خواهم بروم، ایده‌ها، خریدها)
          </p>
        </div>

        <button
          type="button"
          onClick={openNewTopic}
          className="min-h-[40px] px-3.5 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
        >
          <FolderPlus className="h-4 w-4" />
          <span>موضوع جدید</span>
        </button>
      </div>

      {topics.length === 0 ? (
        <div className="py-7 px-4 text-center space-y-3 app-control glass-inset">
          <NotebookPen className="mx-auto h-8 w-8 text-[var(--accent)]" />
          <p className="text-sm font-black text-[var(--text-primary)]">
            هنوز موضوع یا لیستی نساخته‌اید
          </p>
          <p className="text-[11.5px] text-[var(--text-muted)] max-w-xs mx-auto leading-relaxed">
            می‌توانید به تعداد نامحدود لیست با موضوعات دلخواه بسازید و موردهایش را مدیریت کنید.
          </p>
          <button
            type="button"
            onClick={openNewTopic}
            className="min-h-[42px] px-4 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>ساخت اولین موضوع</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Horizontal Unlimited Topics Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {topics.map((t) => {
              const active = t.id === activeTopic?.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveTopicId(t.id);
                    setEditingEntryId(null);
                    setEntryTitle('');
                    setEntryDetails('');
                  }}
                  className={`min-h-[36px] px-3 app-control text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                    active
                      ? 'btn-accent-grad'
                      : 'glass-inset text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{backgroundColor: active ? '#ffffff' : t.color}}
                  />
                  <span>{t.title}</span>
                  <span className="text-[10.5px] opacity-80 tabular-nums">
                    ({formatDigits(t.entries.length, num)})
                  </span>
                </button>
              );
            })}
          </div>

          {activeTopic && (
            <div className="space-y-3">
              {/* Active Topic Header Bar */}
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{backgroundColor: activeTopic.color}}
                    />
                    <h3 className="text-sm font-black text-[var(--text-primary)] truncate">
                      {activeTopic.title}
                    </h3>
                  </div>
                  {activeTopic.description && (
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      {activeTopic.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditTopic(activeTopic)}
                    aria-label="ویرایش موضوع"
                    className="h-8 w-8 app-control flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteTopic(activeTopic.id)}
                    aria-label="حذف موضوع"
                    className="h-8 w-8 app-control flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Add / Edit Entry Form */}
              <form onSubmit={handleSaveEntry} className="space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={entryTitle}
                    onChange={(e) => setEntryTitle(e.target.value)}
                    placeholder={`افزودن مورد به «${activeTopic.title}»...`}
                    className="flex-1 min-h-[42px] px-3 app-control glass-inset text-xs font-bold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="submit"
                    disabled={!entryTitle.trim()}
                    className="min-h-[42px] px-3.5 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 whitespace-nowrap shrink-0"
                  >
                    {editingEntryId ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>ثبت</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" />
                        <span>افزودن</span>
                      </>
                    )}
                  </button>
                  {editingEntryId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEntryId(null);
                        setEntryTitle('');
                        setEntryDetails('');
                      }}
                      className="h-[42px] w-[42px] app-control glass-inset flex items-center justify-center text-[var(--text-muted)] cursor-pointer shrink-0"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {(entryTitle.trim().length > 0 || editingEntryId) && (
                  <input
                    type="text"
                    value={entryDetails}
                    onChange={(e) => setEntryDetails(e.target.value)}
                    placeholder="توضیح کوتاه یا یادداشت تکمیلی (اختیاری)..."
                    className="w-full min-h-[36px] px-3 app-control glass-inset text-[11.5px] font-medium text-[var(--text-secondary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                  />
                )}
              </form>

              {/* Entries List */}
              {activeTopic.entries.length === 0 ? (
                <div className="py-5 text-center text-xs font-bold text-[var(--text-muted)]">
                  هنوز موردی در این لیست ثبت نشده است.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {activeTopic.entries.map((en) => (
                    <div
                      key={en.id}
                      className={`p-2.5 app-control border border-[var(--border-subtle)] flex items-start gap-2.5 transition-opacity ${
                        en.done ? 'opacity-65' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleEntryDone(en.id)}
                        className="mt-0.5 h-5 w-5 rounded-full border-2 flex items-center justify-center shrink-0 cursor-pointer"
                        style={
                          en.done
                            ? {
                                backgroundColor: activeTopic.color,
                                borderColor: 'transparent',
                              }
                            : {borderColor: 'var(--border-strong)'}
                        }
                      >
                        {en.done && <Check className="h-3 w-3 text-white" strokeWidth={2.8} />}
                      </button>

                      <div
                        onClick={() => toggleEntryDone(en.id)}
                        className="flex-1 min-w-0 cursor-pointer"
                      >
                        <div
                          className={`text-xs font-extrabold leading-snug break-words ${
                            en.done
                              ? 'line-through text-[var(--text-muted)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {en.title}
                        </div>
                        {en.details && (
                          <div className="text-[11px] text-[var(--text-muted)] mt-0.5 break-words">
                            {en.details}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditEntry(en)}
                          aria-label="ویرایش مورد"
                          className="h-7 w-7 app-control flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteEntry(en.id)}
                          aria-label="حذف مورد"
                          className="h-7 w-7 app-control flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Topic Create / Edit Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {topicModalOpen && (
              <motion.div
                initial={{opacity: 0}}
                animate={{opacity: 1}}
                exit={{opacity: 0}}
                transition={{duration: 0.16}}
                dir="rtl"
                className="fixed inset-0 z-[85] bg-black/70 flex items-end sm:items-center justify-center p-3 sm:p-4 keyboard-safe-overlay"
                onClick={() => setTopicModalOpen(false)}
              >
                <motion.div
                  initial={{y: 26, opacity: 0}}
                  animate={{y: 0, opacity: 1}}
                  exit={{y: 20, opacity: 0}}
                  transition={{duration: 0.18}}
                  className="w-full max-w-md app-card-strong p-4 space-y-3.5 max-h-[85dvh] keyboard-safe-sheet overflow-y-auto"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
                    <h3 className="text-sm font-black text-[var(--text-primary)]">
                      {editingTopicId ? 'ویرایش موضوع' : 'ساخت موضوع جدید'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setTopicModalOpen(false)}
                      aria-label="بستن"
                      className="h-8 w-8 app-control flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <form onSubmit={saveTopic} className="space-y-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-extrabold text-[var(--text-secondary)]">
                        نام موضوع یا لیست
                      </span>
                      <input
                        type="text"
                        required
                        autoFocus
                        value={topicTitle}
                        onChange={(e) => setTopicTitle(e.target.value)}
                        placeholder="مثلاً: جاهایی که می‌خواهم بروم"
                        className="w-full min-h-[42px] px-3 app-control glass-inset text-sm font-bold text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-extrabold text-[var(--text-secondary)]">
                        توضیح کوتاه (اختیاری)
                      </span>
                      <input
                        type="text"
                        value={topicDesc}
                        onChange={(e) => setTopicDesc(e.target.value)}
                        placeholder="یک توضیح مختصر درباره این لیست..."
                        className="w-full min-h-[40px] px-3 app-control glass-inset text-xs font-bold text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                      />
                    </label>

                    <div className="space-y-1.5">
                      <span className="text-xs font-extrabold text-[var(--text-secondary)]">
                        رنگ نشانگر
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {COLOR_SWATCHES.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setTopicColor(c)}
                            aria-label={`رنگ ${c}`}
                            className={`h-8 w-8 rounded-full cursor-pointer flex items-center justify-center transition-transform ${
                              topicColor === c ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-slate-900' : ''
                            }`}
                            style={{backgroundColor: c}}
                          >
                            {topicColor === c && <ChevronLeft className="h-3.5 w-3.5 text-white hidden" />}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={!topicTitle.trim()}
                        className="flex-1 min-h-[44px] app-control btn-accent-grad text-sm font-black cursor-pointer disabled:opacity-45"
                      >
                        {editingTopicId ? 'ذخیره تغییرات' : 'ایجاد موضوع'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTopicModalOpen(false)}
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
