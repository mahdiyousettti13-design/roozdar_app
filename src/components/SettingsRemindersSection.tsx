import React, {useEffect, useMemo, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  AlarmClock,
  Bell,
  Calendar,
  Pencil,
  Pin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppSettings,
  CustomReminderItem,
  CustomReminderRepeatMode,
  EventNotifMode,
  GamificationState,
  NOTIFY_PRESETS,
  PERMANENT_NOTIF_MODE_OPTIONS,
  PermanentNotifMode,
  resolveCountdownNotifMode,
} from '../types';
import {
  PERSIAN_MONTHS,
  PERSIAN_WEEKDAYS,
  PERSIAN_WEEKDAYS_SHORT,
  dateKeyToJalali,
  dateKeyToJalaliKey,
  diffDateKeysInDays,
  formatDigits,
  formatShortPersianDate,
  getJalaliMonthLength,
  jalaliToDateKey,
  pad2,
} from '../lib/jalali';
import {
  NotificationPermissionState,
  clearFiredRemindersForDay,
  requestNotificationPermission,
} from '../lib/notifications';
import {
  checkNativeExactAlarmStatus,
  checkNativeNotificationPermission,
  isNativeAndroid,
  isNativePlatform,
  openNativeExactAlarmSettings,
  registerBackHandler,
} from '../lib/native';

interface SettingsRemindersSectionProps {
  todayKey: string;
  settings: AppSettings;
  gamification: GamificationState;
  notifPerm: NotificationPermissionState;
  exactAlarmPerm: 'granted' | 'denied' | 'default';
  onUpdateSettings: (next: AppSettings) => void;
  onUpdateGamification: (next: GamificationState) => void;
  onSyncPermissions: (
    nextPerm: NotificationPermissionState,
    nextExact?: 'granted' | 'denied' | 'default'
  ) => void;
  onTestNotification: () => Promise<void> | void;
  onNotifyToast: (
    title: string,
    message?: string,
    type?: 'success' | 'info' | 'warning' | 'error'
  ) => void;
}

export const SettingsRemindersSection: React.FC<SettingsRemindersSectionProps> = ({
  todayKey,
  settings,
  gamification,
  notifPerm,
  exactAlarmPerm,
  onUpdateSettings,
  onUpdateGamification,
  onSyncPermissions,
  onTestNotification,
  onNotifyToast,
}) => {
  const num = settings.numeralSystem;
  const customReminders = gamification.customReminders ?? [];
  const todayJalali = useMemo(() => dateKeyToJalali(todayKey), [todayKey]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [rTitle, setRTitle] = useState('');
  const [rCustomText, setRCustomText] = useState('');
  const [rPermanentMode, setRPermanentMode] = useState<EventNotifMode>('both');
  const [rHasTargetDate, setRHasTargetDate] = useState(false);
  const [rJy, setRJy] = useState(todayJalali.jy);
  const [rJm, setRJm] = useState(todayJalali.jm);
  const [rJd, setRJd] = useState(todayJalali.jd);
  const [rUseLeadDays, setRUseLeadDays] = useState(false);
  const [rActivateDaysBefore, setRActivateDaysBefore] = useState('10');

  const [rTimedEnabled, setRTimedEnabled] = useState(true);
  const [rRepeatMode, setRRepeatMode] = useState<CustomReminderRepeatMode>('daily');
  const [rDaysOfWeek, setRDaysOfWeek] = useState<number[]>([0, 2, 4]);
  const [rTime, setRTime] = useState('09:00');

  useEffect(() => {
    if (!formOpen) return;
    return registerBackHandler(() => {
      setFormOpen(false);
      return true;
    });
  }, [formOpen]);

  const openNew = () => {
    setEditingId(null);
    setRTitle('');
    setRCustomText('');
    setRPermanentMode('both');
    setRHasTargetDate(false);
    setRJy(todayJalali.jy);
    setRJm(todayJalali.jm);
    setRJd(Math.min(getJalaliMonthLength(todayJalali.jy, todayJalali.jm), todayJalali.jd + 7));
    setRUseLeadDays(false);
    setRActivateDaysBefore('10');
    setRTimedEnabled(true);
    setRRepeatMode('daily');
    setRDaysOfWeek([0, 2, 4]);
    setRTime('09:00');
    setFormOpen(true);
  };

  const openEdit = (r: CustomReminderItem) => {
    setEditingId(r.id);
    setRTitle(r.title);
    setRCustomText(r.customText);
    setRPermanentMode(r.permanentMode);
    if (r.targetDateKey) {
      setRHasTargetDate(true);
      const j = dateKeyToJalali(r.targetDateKey);
      setRJy(j.jy);
      setRJm(j.jm);
      setRJd(j.jd);
    } else {
      setRHasTargetDate(false);
      setRJy(todayJalali.jy);
      setRJm(todayJalali.jm);
      setRJd(todayJalali.jd);
    }
    if (typeof r.activateDaysBefore === 'number') {
      setRUseLeadDays(true);
      setRActivateDaysBefore(String(r.activateDaysBefore));
    } else {
      setRUseLeadDays(false);
      setRActivateDaysBefore('10');
    }
    setRTimedEnabled(r.timedNotifyEnabled);
    setRRepeatMode(r.repeatMode === 'none' ? 'daily' : r.repeatMode);
    setRDaysOfWeek(r.daysOfWeek.length > 0 ? [...r.daysOfWeek] : [0, 2, 4]);
    setRTime(r.time || '09:00');
    setFormOpen(true);
  };

  const handleSaveReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = rTitle.trim();
    if (!trimmedTitle) return;

    if (rPermanentMode === 'none' && !rTimedEnabled) {
      onNotifyToast('یک نوع یادآور انتخاب کنید', undefined, 'warning');
      return;
    }
    if (rTimedEnabled && rRepeatMode === 'weekdays' && rDaysOfWeek.length === 0) {
      onNotifyToast('حداقل یک روز هفته را انتخاب کنید.', undefined, 'warning');
      return;
    }

    const maxD = getJalaliMonthLength(rJy, rJm);
    const clampedJd = Math.min(maxD, Math.max(1, rJd));
    const targetDateKey = rHasTargetDate ? jalaliToDateKey(rJy, rJm, clampedJd) : undefined;
    const targetJalaliKey = targetDateKey ? dateKeyToJalaliKey(targetDateKey) : undefined;
    const activateDaysBefore =
      rHasTargetDate && rUseLeadDays
        ? Math.max(0, Math.floor(Number(rActivateDaysBefore) || 0))
        : undefined;

    const now = Date.now();
    const nextItem: CustomReminderItem = {
      id: editingId ?? `rem_${now}_${Math.random().toString(36).slice(2, 6)}`,
      title: trimmedTitle,
      customText: rCustomText.trim(),
      active: true,
      permanentMode: rPermanentMode,
      targetDateKey,
      targetJalaliKey,
      activateDaysBefore,
      timedNotifyEnabled: rTimedEnabled,
      repeatMode: rTimedEnabled ? rRepeatMode : 'none',
      daysOfWeek: [...rDaysOfWeek].sort((a, b) => a - b),
      time: /^\d{2}:\d{2}$/.test(rTime) ? rTime : '09:00',
      createdAt: editingId
        ? customReminders.find((x) => x.id === editingId)?.createdAt ?? now
        : now,
      updatedAt: now,
    };

    const nextList = editingId
      ? customReminders.map((x) => (x.id === editingId ? nextItem : x))
      : [nextItem, ...customReminders];

    onUpdateGamification({
      ...gamification,
      customReminders: nextList,
    });
    clearFiredRemindersForDay(todayKey, `custom:${nextItem.id}:`);
    setFormOpen(false);
    onNotifyToast(
      editingId ? 'یادآور ویرایش شد.' : 'یادآور سفارشی ساخته شد.',
      undefined,
      'success'
    );

    if (rPermanentMode === 'phone' || rPermanentMode === 'both' || rTimedEnabled) {
      const perm = await requestNotificationPermission();
      onSyncPermissions(perm);
    }
  };

  const toggleActive = (id: string) => {
    clearFiredRemindersForDay(todayKey, `custom:${id}:`);
    onUpdateGamification({
      ...gamification,
      customReminders: customReminders.map((r) =>
        r.id === id ? {...r, active: !r.active, updatedAt: Date.now()} : r
      ),
    });
  };

  const deleteReminder = (id: string) => {
    clearFiredRemindersForDay(todayKey, `custom:${id}:`);
    onUpdateGamification({
      ...gamification,
      customReminders: customReminders.filter((r) => r.id !== id),
    });
    onNotifyToast('یادآور حذف شد.', undefined, 'info');
  };

  const maxTargetMonthDays = getJalaliMonthLength(rJy, rJm);
  const yearOptions = Array.from({length: 5}, (_, i) => todayJalali.jy - 1 + i);

  return (
    <div className="space-y-4">
      {/* Custom Reminders CRUD */}
      <div data-tour="reminders-custom-section" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-black text-[var(--text-primary)] flex items-center gap-1.5">
              <AlarmClock className="h-4 w-4 text-[var(--accent)] shrink-0" />
              <span>یادآورهای سفارشی ({formatDigits(customReminders.length, num)})</span>
            </h2>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-relaxed">
              یادآور دائمی، فعال‌سازی از چند روز قبل از تاریخ مشخص، تکرار روزانه/هفتگی در ساعت دلخواه و متن سفارشی
            </p>
          </div>

          <button
            type="button"
            onClick={openNew}
            className="min-h-[38px] px-3 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>یادآور جدید</span>
          </button>
        </div>

        {customReminders.length === 0 ? (
          <div className="py-5 px-3 text-center space-y-2.5 app-control glass-inset">
            <Pin className="mx-auto h-7 w-7 text-[var(--accent)]" />
            <p className="text-xs font-bold text-[var(--text-muted)]">
              هنوز یادآور سفارشی نساخته‌اید.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {customReminders.map((r) => {
              const daysLeft = r.targetDateKey
                ? diffDateKeysInDays(todayKey, r.targetDateKey)
                : null;
              const isPermActiveNow =
                r.active &&
                r.permanentMode !== 'none' &&
                (r.activateDaysBefore === undefined ||
                  daysLeft === null ||
                  (daysLeft >= 0 && daysLeft <= r.activateDaysBefore));

              return (
                <div
                  key={r.id}
                  className={`p-3 app-control border border-[var(--border-subtle)] space-y-1.5 transition-opacity ${
                    r.active ? '' : 'opacity-55'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-black text-[var(--text-primary)]">
                          {r.title}
                        </span>
                        {r.permanentMode !== 'none' && (
                          <span
                            className={`text-[10px] font-extrabold ${
                              isPermActiveNow
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-500'
                            }`}
                          >
                            · {isPermActiveNow ? 'یادآور دائم فعال' : 'در انتظار موعد فعال‌سازی'}
                          </span>
                        )}
                      </div>

                      {r.customText && (
                        <p className="text-[11px] font-medium text-[var(--text-secondary)] leading-relaxed break-words">
                          «{r.customText}»
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] font-bold text-[var(--text-muted)] tabular-nums">
                        {r.timedNotifyEnabled && (
                          <span className="text-[var(--accent)]">
                            {r.repeatMode === 'daily'
                              ? formatDigits(`هر روز ساعت ${r.time}`, num)
                              : r.repeatMode === 'weekdays'
                              ? formatDigits(
                                  `${r.daysOfWeek
                                    .map((d) => PERSIAN_WEEKDAYS_SHORT[d])
                                    .join('·')} ساعت ${r.time}`,
                                  num
                                )
                              : formatDigits(`ساعت ${r.time}`, num)}
                          </span>
                        )}
                        {r.targetDateKey && (
                          <span>
                            · هدف: {formatShortPersianDate(r.targetDateKey, num)}
                            {daysLeft !== null &&
                              (daysLeft === 0
                                ? ' (امروز)'
                                : daysLeft > 0
                                ? formatDigits(` (${daysLeft} روز مانده)`, num)
                                : formatDigits(` (${Math.abs(daysLeft)} روز گذشته)`, num))}
                          </span>
                        )}
                        {typeof r.activateDaysBefore === 'number' && (
                          <span>
                            · {formatDigits(`نمایش دائم از ${r.activateDaysBefore} روز قبل`, num)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleActive(r.id)}
                        className={`h-7 px-2 app-control text-[10px] font-extrabold cursor-pointer ${
                          r.active
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'glass-inset text-[var(--text-muted)]'
                        }`}
                      >
                        {r.active ? 'فعال' : 'خاموش'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(r)}
                        aria-label="ویرایش یادآور"
                        className="h-7 w-7 app-control flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteReminder(r.id)}
                        aria-label="حذف یادآور"
                        className="h-7 w-7 app-control flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Permanent Notification Mode Selector */}
      <div data-tour="reminders-perm-tray-mode" className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
        <div className="text-xs font-bold text-[var(--text-secondary)]">
          نوع نوتیف دائمی کارها و رویدادها
        </div>
        <div className="grid grid-cols-3 gap-1.5 p-1 app-control glass-inset">
          {PERMANENT_NOTIF_MODE_OPTIONS.map((opt) => {
            const active = settings.permanentNotifMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={async () => {
                  const nextMode: PermanentNotifMode = opt.id;
                  onUpdateSettings({...settings, permanentNotifMode: nextMode});
                  const updatedCountdowns = gamification.countdowns.map((c) => {
                    const cur = resolveCountdownNotifMode(c, settings.permanentNotifMode);
                    if (cur === 'none') return c;
                    return {...c, showOnToday: true, notifMode: nextMode};
                  });
                  onUpdateGamification({
                    ...gamification,
                    countdowns: updatedCountdowns,
                  });
                  if (nextMode === 'phone' || nextMode === 'both') {
                    const perm = await requestNotificationPermission();
                    onSyncPermissions(perm);
                  }
                }}
                className={`min-h-[38px] px-2 text-xs font-bold app-control whitespace-nowrap cursor-pointer transition-all ${
                  active
                    ? 'btn-accent-grad'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.shortLabel}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-[var(--text-muted)]">
          {
            PERMANENT_NOTIF_MODE_OPTIONS.find(
              (o) => o.id === settings.permanentNotifMode
            )?.desc
          }
        </p>
      </div>

      {/* Default Notification Lead Time */}
      <div data-tour="reminders-lead-time" className="space-y-2 pt-3 border-t border-[var(--border-subtle)]">
        <div className="text-xs font-bold text-[var(--text-secondary)]">
          زمان پیش‌فرض ارسال نوتیفیکیشن کارها
        </div>
        <div className="flex flex-wrap gap-1.5">
          {NOTIFY_PRESETS.map((preset) => {
            const active = settings.defaultNotifyMinutes === preset.minutes;
            return (
              <button
                key={preset.minutes}
                type="button"
                onClick={() =>
                  onUpdateSettings({...settings, defaultNotifyMinutes: preset.minutes})
                }
                className={`min-h-[36px] px-3 app-control text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
                  active
                    ? 'btn-accent-grad'
                    : 'glass-inset text-[var(--text-secondary)]'
                }`}
              >
                {formatDigits(preset.label, num)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Test Notification & Android Permissions Status */}
      <div data-tour="reminders-test-btn" className="p-3.5 app-control glass-inset space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-sm font-bold text-[var(--text-primary)]">
              تست عملکرد یادآورها
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              {isNativePlatform() ? 'وضعیت مجوز اعلان اندروید:' : 'وضعیت دسترسی مرورگر:'}{' '}
              <strong>
                {notifPerm === 'granted'
                  ? 'مجاز'
                  : notifPerm === 'denied'
                  ? 'مسدود (پشتیبان درون‌برنامه‌ای فعال است)'
                  : notifPerm === 'unsupported'
                  ? 'پشتیبانی نمی‌شود (پشتیبان درون‌برنامه‌ای فعال است)'
                  : 'هنوز درخواست نشده'}
              </strong>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {notifPerm === 'default' && (
              <button
                type="button"
                onClick={async () => {
                  const perm = await requestNotificationPermission();
                  const exact = isNativeAndroid() ? await checkNativeExactAlarmStatus() : undefined;
                  onSyncPermissions(perm, exact);
                  if (perm === 'granted') {
                    onNotifyToast('مجوز اعلان فعال شد', undefined, 'success');
                  } else if (perm === 'denied') {
                    onNotifyToast(
                      'مجوز اعلان مسدود است',
                      'از تنظیمات گوشی فعال کنید.',
                      'warning'
                    );
                  }
                }}
                className="min-h-[40px] px-3 app-control glass-inset border border-[var(--border-strong)] text-xs font-extrabold text-[var(--accent)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                درخواست مجوز
              </button>
            )}
            <button
              type="button"
              onClick={() => void onTestNotification()}
              className="min-h-[40px] px-4 app-control btn-accent-grad text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bell className="h-4 w-4" />
              <span>تست یادآور</span>
            </button>
          </div>
        </div>

        {isNativeAndroid() && notifPerm === 'denied' && (
          <div className="p-2.5 rounded-xl bg-amber-500/12 border border-amber-500/35 text-[11px] font-bold text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2 leading-relaxed">
            <span>
              برای دریافت اعلان در پس‌زمینه و صفحه قفل، از تنظیمات گوشی &gt; برنامه‌ها &gt; روزدار &gt; اعلان‌ها (Notifications)، مجوز نمایش اعلان را فعال کنید.
            </span>
            <button
              type="button"
              onClick={async () => {
                const nextPerm = await checkNativeNotificationPermission();
                const nextExact = await checkNativeExactAlarmStatus();
                onSyncPermissions(nextPerm, nextExact);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-white text-[10.5px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
            >
              بررسی مجدد
            </button>
          </div>
        )}

        {isNativeAndroid() && exactAlarmPerm === 'denied' && (
          <div className="p-2.5 rounded-xl bg-amber-500/12 border border-amber-500/35 text-[11px] font-bold text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
            <span>مجوز هشدار دقیق (Exact Alarm) در اندروید غیرفعال است.</span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  const nextExact = await openNativeExactAlarmSettings();
                  onSyncPermissions(notifPerm, nextExact);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-white text-[10.5px] font-extrabold whitespace-nowrap cursor-pointer"
              >
                تنظیم مجوز
              </button>
              <button
                type="button"
                onClick={async () => {
                  const nextExact = await checkNativeExactAlarmStatus();
                  onSyncPermissions(notifPerm, nextExact);
                }}
                className="px-2 py-1.5 rounded-lg glass-inset border border-amber-500/35 text-[10.5px] font-extrabold whitespace-nowrap cursor-pointer"
              >
                بررسی
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create / Edit Custom Reminder Modal */}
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
                  className="w-full max-w-md app-card-strong p-4 space-y-3.5 max-h-[90dvh] keyboard-safe-sheet overflow-y-auto"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
                    <h3 className="text-sm font-black text-[var(--text-primary)]">
                      {editingId ? 'ویرایش یادآور سفارشی' : 'ساخت یادآور سفارشی'}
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

                  <form onSubmit={handleSaveReminder} className="space-y-3.5">
                    <label className="block space-y-1">
                      <span className="text-xs font-extrabold text-[var(--text-secondary)]">
                        عنوان یادآور
                      </span>
                      <input
                        type="text"
                        required
                        autoFocus
                        value={rTitle}
                        onChange={(e) => setRTitle(e.target.value)}
                        placeholder="مثلاً: تمدید بیمه، نوشیدن آب، تماس با..."
                        className="w-full min-h-[42px] px-3 app-control glass-inset text-sm font-bold text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-extrabold text-[var(--text-secondary)]">
                        متن سفارشی اعلان (برای یادآور دائمی و زمان‌دار)
                      </span>
                      <textarea
                        rows={2}
                        value={rCustomText}
                        onChange={(e) => setRCustomText(e.target.value)}
                        placeholder="متن دقیق پیامی که می‌خواهید در نوتیفیکیشن نمایش داده شود..."
                        className="w-full px-3 py-2 app-control glass-inset text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] resize-none"
                      />
                    </label>

                    {/* Permanent Display Options */}
                    <div className="p-3 app-control glass-inset space-y-2.5">
                      <span className="text-xs font-extrabold text-[var(--text-primary)] block">
                        نمایش به عنوان یادآور دائمی
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            {id: 'none', label: 'فقط ساعتی (بدون دائمی)'},
                            {id: 'in_app', label: 'دائمی درون برنامه'},
                            {id: 'phone', label: 'دائمی نوار گوشی'},
                            {id: 'both', label: 'دائمی گوشی + برنامه'},
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setRPermanentMode(opt.id)}
                            className={`min-h-[36px] px-2 app-control text-[11px] font-bold cursor-pointer ${
                              rPermanentMode === opt.id
                                ? 'btn-accent-grad'
                                : 'bg-[var(--bg-surface)]/70 text-[var(--text-secondary)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Optional Target Date + Activate X days before */}
                    <div className="p-3 app-control glass-inset space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[var(--text-primary)] flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" />
                          <span>تاریخ هدف و فعال‌سازی زودتر</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setRHasTargetDate((v) => !v)}
                          className={`min-h-[28px] px-2.5 app-control text-[11px] font-bold cursor-pointer ${
                            rHasTargetDate
                              ? 'btn-accent-grad'
                              : 'bg-[var(--bg-surface)]/70 text-[var(--text-secondary)]'
                          }`}
                        >
                          {rHasTargetDate ? 'فعال' : 'ندارد'}
                        </button>
                      </div>

                      {rHasTargetDate && (
                        <div className="space-y-2.5 pt-1">
                          <div className="grid grid-cols-3 gap-1.5">
                            <select
                              value={rJd}
                              onChange={(e) => setRJd(Number(e.target.value))}
                              className="min-h-[36px] px-2 app-control bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] text-xs font-bold tabular-nums text-[var(--text-primary)]"
                            >
                              {Array.from({length: maxTargetMonthDays}, (_, i) => i + 1).map((d) => (
                                <option key={d} value={d}>
                                  {formatDigits(d, num)}
                                </option>
                              ))}
                            </select>
                            <select
                              value={rJm}
                              onChange={(e) => setRJm(Number(e.target.value))}
                              className="min-h-[36px] px-2 app-control bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] text-xs font-bold text-[var(--text-primary)]"
                            >
                              {PERSIAN_MONTHS.map((mName, idx) => (
                                <option key={mName} value={idx + 1}>
                                  {mName}
                                </option>
                              ))}
                            </select>
                            <select
                              value={rJy}
                              onChange={(e) => setRJy(Number(e.target.value))}
                              className="min-h-[36px] px-2 app-control bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] text-xs font-bold tabular-nums text-[var(--text-primary)]"
                            >
                              {yearOptions.map((y) => (
                                <option key={y} value={y}>
                                  {formatDigits(y, num)}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setRUseLeadDays((v) => !v)}
                              className={`min-h-[32px] px-2.5 app-control text-[11px] font-bold cursor-pointer ${
                                rUseLeadDays
                                  ? 'btn-accent-grad'
                                  : 'bg-[var(--bg-surface)]/70 text-[var(--text-secondary)]'
                              }`}
                            >
                              {rUseLeadDays ? 'شرط چند روز قبل فعال است' : 'فعال‌سازی از چند روز قبل'}
                            </button>

                            {rUseLeadDays && (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  max={365}
                                  value={rActivateDaysBefore}
                                  onChange={(e) => setRActivateDaysBefore(e.target.value)}
                                  dir="ltr"
                                  className="w-16 min-h-[32px] px-2 app-control bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] text-xs font-black text-center tabular-nums text-[var(--text-primary)]"
                                />
                                <span className="text-[11px] font-bold text-[var(--text-muted)]">
                                  روز قبل فعال شود
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Timed Recurring Notification */}
                    <div className="p-3 app-control glass-inset space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[var(--text-primary)] flex items-center gap-1.5">
                          <Bell className="h-3.5 w-3.5 text-[var(--accent)]" />
                          <span>یادآوری ساعتی / تکرارشونده</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setRTimedEnabled((v) => !v)}
                          className={`min-h-[28px] px-2.5 app-control text-[11px] font-bold cursor-pointer ${
                            rTimedEnabled
                              ? 'btn-accent-grad'
                              : 'bg-[var(--bg-surface)]/70 text-[var(--text-secondary)]'
                          }`}
                        >
                          {rTimedEnabled ? 'فعال' : 'خاموش'}
                        </button>
                      </div>

                      {rTimedEnabled && (
                        <div className="space-y-2.5 pt-1">
                          <div className="grid grid-cols-3 gap-1.5">
                            {(
                              [
                                {id: 'daily', label: 'هر روز'},
                                {id: 'weekdays', label: 'روزهای خاص'},
                                {id: 'once', label: 'فقط روز هدف'},
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setRRepeatMode(opt.id)}
                                className={`min-h-[34px] px-2 app-control text-[11px] font-bold cursor-pointer ${
                                  rRepeatMode === opt.id
                                    ? 'btn-accent-grad'
                                    : 'bg-[var(--bg-surface)]/70 text-[var(--text-secondary)]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>

                          {rRepeatMode === 'weekdays' && (
                            <div className="grid grid-cols-7 gap-1">
                              {PERSIAN_WEEKDAYS_SHORT.map((lbl, idx) => {
                                const active = rDaysOfWeek.includes(idx);
                                return (
                                  <button
                                    key={idx}
                                    type="button"
                                    title={PERSIAN_WEEKDAYS[idx]}
                                    onClick={() =>
                                      setRDaysOfWeek((prev) =>
                                        prev.includes(idx)
                                          ? prev.filter((d) => d !== idx)
                                          : [...prev, idx].sort()
                                      )
                                    }
                                    className={`min-h-[34px] app-control text-[11px] font-extrabold cursor-pointer ${
                                      active
                                        ? 'btn-accent-grad'
                                        : 'bg-[var(--bg-surface)]/70 text-[var(--text-secondary)]'
                                    }`}
                                  >
                                    {lbl}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          <label className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[var(--text-secondary)]">
                              ساعت ارسال یادآور:
                            </span>
                            <input
                              type="time"
                              value={rTime}
                              onChange={(e) => setRTime(e.target.value)}
                              dir="ltr"
                              className="min-h-[36px] px-3 app-control bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] text-xs font-extrabold tabular-nums text-[var(--text-primary)]"
                            />
                          </label>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={!rTitle.trim()}
                        className="flex-1 min-h-[44px] app-control btn-accent-grad text-sm font-black cursor-pointer disabled:opacity-45"
                      >
                        {editingId ? 'ذخیره تغییرات' : 'ایجاد یادآور'}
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
