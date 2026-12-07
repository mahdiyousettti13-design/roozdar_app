import React, {useEffect, useMemo, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Compass,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppIconName,
  GoalItem,
  NumeralSystem,
  WheelLifeDimension,
  getDimensionIcon,
} from '../types';
import {APP_ICON_LIST, AppIcon, COLOR_SWATCHES} from '../lib/icons';
import {formatDigits} from '../lib/jalali';
import {registerBackHandler} from '../lib/native';

export interface DimensionReassignment {
  fromId: string;
  toId?: string; // undefined => leave uncategorized
}

interface LifeDimensionsManagerModalProps {
  open: boolean;
  dimensions: WheelLifeDimension[];
  goals: GoalItem[];
  numeralSystem: NumeralSystem;
  performanceMode?: boolean;
  onClose: () => void;
  onSaveDimensions: (
    nextDimensions: WheelLifeDimension[],
    reassignment?: DimensionReassignment
  ) => void;
  onNotifyToast?: (
    title: string,
    message?: string,
    type?: 'success' | 'info' | 'warning' | 'error'
  ) => void;
}

const DIM_ICON_CHOICES = APP_ICON_LIST.slice(0, 18);

export const LifeDimensionsManagerModal: React.FC<LifeDimensionsManagerModalProps> = ({
  open,
  dimensions,
  goals,
  numeralSystem: num,
  performanceMode = false,
  onClose,
  onSaveDimensions,
  onNotifyToast,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editColor, setEditColor] = useState(COLOR_SWATCHES[0]);
  const [editIcon, setEditIcon] = useState<AppIconName>('target');

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reassignTargetId, setReassignTargetId] = useState<string>('__none__');

  const [addingOpen, setAddingOpen] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newColor, setNewColor] = useState(COLOR_SWATCHES[1]);
  const [newIcon, setNewIcon] = useState<AppIconName>('graduation');

  useEffect(() => {
    if (!open) return;
    return registerBackHandler(() => {
      if (deletingId) {
        setDeletingId(null);
      } else if (editingId) {
        setEditingId(null);
      } else if (addingOpen) {
        setAddingOpen(false);
      } else {
        onClose();
      }
    });
  }, [open, deletingId, editingId, addingOpen, onClose]);

  useEffect(() => {
    if (!open) {
      setEditingId(null);
      setDeletingId(null);
      setAddingOpen(false);
      setNewLabel('');
    }
  }, [open]);

  const goalCountsByDim = useMemo(() => {
    const map = new Map<string, {total: number; active: number}>();
    for (const g of goals) {
      if (!g.dimensionId) continue;
      const cur = map.get(g.dimensionId) ?? {total: 0, active: 0};
      cur.total += 1;
      if (g.status === 'active') cur.active += 1;
      map.set(g.dimensionId, cur);
    }
    return map;
  }, [goals]);

  const handleMove = (index: number, dir: -1 | 1) => {
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= dimensions.length) return;
    const next = [...dimensions];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    onSaveDimensions(next);
  };

  const startEdit = (dim: WheelLifeDimension) => {
    setDeletingId(null);
    setAddingOpen(false);
    setEditingId(dim.id);
    setEditLabel(dim.label);
    setEditColor(dim.color);
    setEditIcon(getDimensionIcon(dim));
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const label = editLabel.trim();
    if (!editingId || !label) return;
    const next = dimensions.map((d) =>
      d.id === editingId ? {...d, label, color: editColor, icon: editIcon} : d
    );
    onSaveDimensions(next);
    setEditingId(null);
    onNotifyToast?.('بُعد زندگی ویرایش شد', `«${label}» به‌روزرسانی شد.`, 'success');
  };

  const handleRequestDelete = (dim: WheelLifeDimension) => {
    if (dimensions.length <= 1) {
      onNotifyToast?.('حداقل یک بُعد زندگی لازم است', undefined, 'warning');
      return;
    }
    const counts = goalCountsByDim.get(dim.id);
    if (!counts || counts.total === 0) {
      const next = dimensions.filter((d) => d.id !== dim.id);
      onSaveDimensions(next);
      onNotifyToast?.('بُعد حذف شد', `«${dim.label}» از لیست ابعاد برداشته شد.`, 'info');
      return;
    }
    setEditingId(null);
    setAddingOpen(false);
    setDeletingId(dim.id);
    const fallback = dimensions.find((d) => d.id !== dim.id);
    setReassignTargetId(fallback ? fallback.id : '__none__');
  };

  const handleConfirmDelete = (dim: WheelLifeDimension) => {
    if (dimensions.length <= 1) return;
    const next = dimensions.filter((d) => d.id !== dim.id);
    const toId = reassignTargetId === '__none__' ? undefined : reassignTargetId;
    onSaveDimensions(next, {fromId: dim.id, toId});
    setDeletingId(null);
    const targetName = toId ? next.find((d) => d.id === toId)?.label : null;
    onNotifyToast?.(
      'بُعد حذف شد',
      targetName
        ? `اهداف متصل به بُعد «${targetName}» منتقل شدند.`
        : 'اهداف متصل در دسته «دسته‌بندی‌نشده» حفظ شدند.',
      'info'
    );
  };

  const handleAddDimension = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newLabel.trim();
    if (!label) return;
    const duplicate = dimensions.some(
      (d) => d.label.trim().toLowerCase() === label.toLowerCase()
    );
    if (duplicate) {
      onNotifyToast?.('این نام قبلاً ثبت شده است', undefined, 'warning');
      return;
    }
    const newDim: WheelLifeDimension = {
      id: `dim_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label,
      color: newColor,
      icon: newIcon,
    };
    onSaveDimensions([...dimensions, newDim]);
    setNewLabel('');
    setNewColor(COLOR_SWATCHES[(dimensions.length + 2) % COLOR_SWATCHES.length]);
    setAddingOpen(false);
    onNotifyToast?.('بُعد جدید اضافه شد', `«${label}» با چرخ زندگی همگام شد.`, 'success');
  };

  if (typeof document === 'undefined') return null;

  const content = (
    <div
      className="fixed inset-0 z-[85] bg-black/70 flex items-end sm:items-center justify-center p-3 sm:p-4 keyboard-safe-overlay"
      onClick={onClose}
    >
      <motion.div
        initial={performanceMode ? false : {opacity: 0, y: 20, scale: 0.97}}
        animate={{opacity: 1, y: 0, scale: 1}}
        exit={performanceMode ? undefined : {opacity: 0, y: 16, scale: 0.97}}
        transition={{duration: 0.16, ease: [0.16, 1, 0.3, 1]}}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90dvh] flex flex-col app-card-strong rounded-3xl overflow-hidden keyboard-safe-sheet"
      >
        {/* Header */}
        <div className="px-5 pt-4 pb-3 border-b border-[var(--border-subtle)] flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-2.5 min-w-0">
            <Compass className="h-5 w-5 text-[var(--accent)] shrink-0 mt-0.5" />
            <div className="min-w-0 space-y-0.5">
              <h3 className="text-base font-black text-[var(--text-primary)]">
                مدیریت ابعاد زندگی
              </h3>
              <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                همگام با چرخ زندگی ماهانه · {formatDigits(`${dimensions.length} بُعد فعال`, num)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="h-10 w-10 flex items-center justify-center app-control glass-inset text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto px-5 py-4 space-y-3">
          {/* Add New Dimension Form */}
          {addingOpen ? (
            <form
              onSubmit={handleAddDimension}
              className="p-3.5 rounded-2xl glass-inset border border-[var(--accent)]/40 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-[var(--text-primary)]">
                  افزودن بُعد زندگی جدید
                </span>
                <button
                  type="button"
                  onClick={() => setAddingOpen(false)}
                  className="text-[11px] font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  انصراف
                </button>
              </div>
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="مثلاً: زبان انگلیسی، پروژه شخصی، هنر..."
                className="w-full min-h-[42px] px-3 app-control bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-bold text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                autoFocus
                required
              />
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-[var(--text-muted)]">رنگ بُعد</span>
                <div className="flex flex-wrap gap-2">
                  {COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setNewColor(hex)}
                      aria-label={`رنگ ${hex}`}
                      className={`h-7 w-7 rounded-full flex items-center justify-center cursor-pointer border-2 transition-transform ${
                        newColor === hex ? 'border-white scale-110' : 'border-transparent opacity-85'
                      }`}
                      style={{backgroundColor: hex}}
                    >
                      {newColor === hex && <Check className="h-3.5 w-3.5 text-white" />}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-[var(--text-muted)]">آیکون بُعد</span>
                <div className="grid grid-cols-6 gap-1.5">
                  {DIM_ICON_CHOICES.map((ic) => (
                    <button
                      key={ic.id}
                      type="button"
                      onClick={() => setNewIcon(ic.id)}
                      aria-label={ic.label}
                      className={`h-9 app-control flex items-center justify-center cursor-pointer ${
                        newIcon === ic.id
                          ? 'btn-accent-grad'
                          : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <AppIcon name={ic.id} className="h-4 w-4" />
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="submit"
                disabled={!newLabel.trim()}
                className="w-full min-h-[42px] app-control btn-accent-grad text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
              >
                <Plus className="h-4 w-4" />
                <span>ثبت بُعد جدید</span>
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setDeletingId(null);
                setAddingOpen(true);
              }}
              className="w-full min-h-[44px] px-4 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>افزودن بُعد جدید</span>
            </button>
          )}

          {/* Dimensions List */}
          <div className="divide-y divide-[var(--border-subtle)] rounded-2xl glass-inset border border-[var(--border-subtle)] overflow-hidden">
            {dimensions.map((dim, idx) => {
              const counts = goalCountsByDim.get(dim.id) ?? {total: 0, active: 0};
              const isEditing = editingId === dim.id;
              const isDeleting = deletingId === dim.id;
              const iconName = getDimensionIcon(dim);

              if (isEditing) {
                return (
                  <form key={dim.id} onSubmit={handleSaveEdit} className="p-3.5 space-y-3 bg-[var(--bg-surface)]/55">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-[var(--text-primary)]">
                        ویرایش بُعد
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="text-[11px] font-bold text-[var(--text-muted)] cursor-pointer"
                      >
                        لغو
                      </button>
                    </div>
                    <input
                      type="text"
                      value={editLabel}
                      onChange={(e) => setEditLabel(e.target.value)}
                      className="w-full min-h-[40px] px-3 app-control bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-bold text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                      required
                      autoFocus
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {COLOR_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setEditColor(hex)}
                          className={`h-7 w-7 rounded-full flex items-center justify-center cursor-pointer border-2 ${
                            editColor === hex ? 'border-white scale-110' : 'border-transparent opacity-80'
                          }`}
                          style={{backgroundColor: hex}}
                        >
                          {editColor === hex && <Check className="h-3.5 w-3.5 text-white" />}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-6 gap-1.5">
                      {DIM_ICON_CHOICES.map((ic) => (
                        <button
                          key={ic.id}
                          type="button"
                          onClick={() => setEditIcon(ic.id)}
                          aria-label={ic.label}
                          className={`h-9 app-control flex items-center justify-center cursor-pointer ${
                            editIcon === ic.id
                              ? 'btn-accent-grad'
                              : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)]'
                          }`}
                        >
                          <AppIcon name={ic.id} className="h-4 w-4" />
                        </button>
                      ))}
                    </div>
                    <button
                      type="submit"
                      disabled={!editLabel.trim()}
                      className="w-full min-h-[40px] app-control btn-accent-grad text-xs font-extrabold cursor-pointer disabled:opacity-45"
                    >
                      ذخیره تغییرات
                    </button>
                  </form>
                );
              }

              if (isDeleting) {
                const otherDims = dimensions.filter((d) => d.id !== dim.id);
                return (
                  <div key={dim.id} className="p-3.5 space-y-2.5 bg-rose-500/8">
                    <div className="text-xs font-black text-[var(--text-primary)]">
                      حذف بُعد «{dim.label}»
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                      {formatDigits(
                        `این بُعد ${counts.total} هدف متصل دارد. هیچ هدفی حذف نمی‌شود؛ تکلیف آن‌ها را مشخص کن:`,
                        num
                      )}
                    </p>
                    <select
                      value={reassignTargetId}
                      onChange={(e) => setReassignTargetId(e.target.value)}
                      className="w-full min-h-[40px] px-3 app-control bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-bold text-[var(--text-primary)]"
                    >
                      {otherDims.map((od) => (
                        <option key={od.id} value={od.id}>
                          انتقال به بُعد «{od.label}»
                        </option>
                      ))}
                      <option value="__none__">نگهداری در دسته «دسته‌بندی‌نشده»</option>
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDeletingId(null)}
                        className="min-h-[38px] app-control bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-bold text-[var(--text-secondary)] cursor-pointer"
                      >
                        انصراف
                      </button>
                      <button
                        type="button"
                        onClick={() => handleConfirmDelete(dim)}
                        className="min-h-[38px] app-control bg-rose-500 text-white text-xs font-extrabold cursor-pointer"
                      >
                        تأیید و حذف بُعد
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={dim.id}
                  className="px-3 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span
                      className="h-8 w-8 rounded-xl flex items-center justify-center shrink-0"
                      style={{backgroundColor: `${dim.color}1e`, color: dim.color}}
                    >
                      <AppIcon name={iconName} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[var(--text-primary)] truncate">
                        {dim.label}
                      </div>
                      <div className="text-[10.5px] text-[var(--text-muted)] tabular-nums">
                        {counts.total === 0
                          ? 'بدون هدف'
                          : formatDigits(
                              `${counts.active} فعال · ${counts.total} کل`,
                              num
                            )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleMove(idx, -1)}
                      disabled={idx === 0}
                      aria-label={`انتقال ${dim.label} به بالا`}
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(idx, 1)}
                      disabled={idx === dimensions.length - 1}
                      aria-label={`انتقال ${dim.label} به پایین`}
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(dim)}
                      aria-label={`ویرایش ${dim.label}`}
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRequestDelete(dim)}
                      aria-label={`حذف ${dim.label}`}
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </motion.div>
    </div>
  );

  return createPortal(
    performanceMode ? (open ? content : null) : <AnimatePresence>{open && content}</AnimatePresence>,
    document.body
  );
};
