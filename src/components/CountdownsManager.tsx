import React, {useEffect, useMemo, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {CalendarClock, Check, Pencil, Plus, Trash2, X} from 'lucide-react';
import {
  AppIconName,
  AppSettings,
  CountdownItem,
  DayRecord,
  EventNotifMode,
  GamificationState,
  RoutineItem,
  resolveCountdownNotifMode,
} from '../types';
import {
  PERSIAN_MONTHS,
  dateKeyToJalali,
  diffDateKeysInDays,
  formatDigits,
  formatShortPersianDate,
  getJalaliMonthLength,
  jalaliToDateKey,
  pad2,
} from '../lib/jalali';
import {APP_ICON_LIST, AppIcon, COLOR_SWATCHES} from '../lib/icons';
import {
  requestNotificationPermission,
  syncPermanentPhoneNotification,
} from '../lib/notifications';
import {registerBackHandler} from '../lib/native';

interface CountdownsManagerProps {
  todayKey: string;
  days: Record<string, DayRecord>;
  routines: RoutineItem[];
  settings: AppSettings;
  gamification: GamificationState;
  onUpdateGamification: (next: GamificationState) => void;
  onNotifyToast: (
    title: string,
    message?: string,
    type?: 'info' | 'success' | 'warning' | 'error'
  ) => void;
}

export const CountdownsManager: React.FC<CountdownsManagerProps> = ({
  todayKey,
  days,
  routines,
  settings,
  gamification,
  onUpdateGamification,
  onNotifyToast,
}) => {
  const num = settings.numeralSystem;
  const todayJalali = useMemo(() => dateKeyToJalali(todayKey), [todayKey]);

  const [cdModalOpen, setCdModalOpen] = useState(false);
  const [editingCdId, setEditingCdId] = useState<string | null>(null);
  const [cdTitle, setCdTitle] = useState('');
  const [cdYear, setCdYear] = useState(todayJalali.jy);
  const [cdMonth, setCdMonth] = useState(todayJalali.jm);
  const [cdDay, setCdDay] = useState(todayJalali.jd);
  const [cdIcon, setCdIcon] = useState<AppIconName>('graduation');
  const [cdColor, setCdColor] = useState(COLOR_SWATCHES[0]);
  const [cdNotifMode, setCdNotifMode] = useState<EventNotifMode>(
    settings.permanentNotifMode ?? 'both'
  );

  // Close countdown modal on Android hardware back button
  useEffect(() => {
    if (!cdModalOpen) return;
    return registerBackHandler(() => {
      setCdModalOpen(false);
      return true;
    });
  }, [cdModalOpen]);

  const sortedCountdowns = useMemo(() => {
    return gamification.countdowns
      .map((c) => ({
        ...c,
        daysLeft: diffDateKeysInDays(todayKey, c.targetDateKey),
      }))
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [gamification.countdowns, todayKey]);

  const openNewCountdown = () => {
    setEditingCdId(null);
    setCdTitle('');
    setCdYear(todayJalali.jy);
    setCdMonth(todayJalali.jm);
    setCdDay(Math.min(getJalaliMonthLength(todayJalali.jy, todayJalali.jm), todayJalali.jd + 7));
    setCdIcon('graduation');
    setCdColor(COLOR_SWATCHES[0]);
    setCdNotifMode(settings.permanentNotifMode ?? 'both');
    setCdModalOpen(true);
  };

  const openEditCountdown = (cd: CountdownItem) => {
    const j = dateKeyToJalali(cd.targetDateKey);
    setEditingCdId(cd.id);
    setCdTitle(cd.title);
    setCdYear(j.jy);
    setCdMonth(j.jm);
    setCdDay(j.jd);
    setCdIcon(cd.icon);
    setCdColor(cd.color);
    setCdNotifMode(resolveCountdownNotifMode(cd, settings.permanentNotifMode));
    setCdModalOpen(true);
  };

  const saveCountdown = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = cdTitle.trim();
    if (!title) return;
    const maxDay = getJalaliMonthLength(cdYear, cdMonth);
    const clampedDay = Math.max(1, Math.min(maxDay, cdDay));
    const targetDateKey = jalaliToDateKey(cdYear, cdMonth, clampedDay);
    const targetJalaliKey = `${cdYear}-${pad2(cdMonth)}-${pad2(clampedDay)}`;
    const showOnToday = cdNotifMode !== 'none';

    let nextCountdowns: CountdownItem[];
    if (editingCdId) {
      nextCountdowns = gamification.countdowns.map((c) =>
        c.id === editingCdId
          ? {
              ...c,
              title,
              targetDateKey,
              targetJalaliKey,
              icon: cdIcon,
              color: cdColor,
              showOnToday,
              notifMode: cdNotifMode,
            }
          : c
      );
      onUpdateGamification({
        ...gamification,
        countdowns: nextCountdowns,
      });
      onNotifyToast('رویداد و نوع نوتیف ویرایش شد.', undefined, 'success');
    } else {
      const next: CountdownItem = {
        id: `cd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title,
        targetDateKey,
        targetJalaliKey,
        icon: cdIcon,
        color: cdColor,
        showOnToday,
        notifMode: cdNotifMode,
      };
      nextCountdowns = [...gamification.countdowns, next];
      onUpdateGamification({
        ...gamification,
        countdowns: nextCountdowns,
      });
      onNotifyToast('رویداد جدید ثبت شد.', undefined, 'success');
    }

    setCdModalOpen(false);

    if (cdNotifMode === 'phone' || cdNotifMode === 'both') {
      const perm = await requestNotificationPermission();
      if (perm === 'granted') {
        await syncPermanentPhoneNotification(
          todayKey,
          days[todayKey],
          routines,
          nextCountdowns,
          settings.permanentNotifMode,
          num,
          true
        );
      }
    } else {
      await syncPermanentPhoneNotification(
        todayKey,
        days[todayKey],
        routines,
        nextCountdowns,
        settings.permanentNotifMode,
        num,
        true
      );
    }
  };

  const deleteCountdown = async (id: string) => {
    const nextCountdowns = gamification.countdowns.filter((c) => c.id !== id);
    onUpdateGamification({
      ...gamification,
      countdowns: nextCountdowns,
    });
    await syncPermanentPhoneNotification(
      todayKey,
      days[todayKey],
      routines,
      nextCountdowns,
      settings.permanentNotifMode,
      num,
      true
    );
  };

  return (
    <div className="space-y-3 pt-3 border-t border-[var(--border-subtle)]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <CalendarClock className="h-4.5 w-4.5 text-[var(--accent)] shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-black text-[var(--text-primary)] truncate">
              رویدادها و شمارش معکوس تاریخ‌های مهم
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              نمایش روزشمار رویدادهای شمسی در نوتیف دائمی گوشی یا برنامه
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openNewCountdown}
          className="h-8 px-3 app-control btn-accent-grad text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>رویداد جدید</span>
        </button>
      </div>

      {sortedCountdowns.length === 0 ? (
        <div className="p-4 app-control glass-inset text-center space-y-2.5">
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            امتحانات، ددلاین‌ها یا رویدادهای مهم شمسی را ثبت کنید تا تعداد روز باقیمانده همیشه در نوتیف دائمی گوشی یا برنامه جلوی چشمتان باشد.
          </p>
          <button
            type="button"
            onClick={openNewCountdown}
            className="h-9 px-4 app-control btn-accent-grad text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>ثبت اولین رویداد</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {sortedCountdowns.map((cd) => {
            const statusText =
              cd.daysLeft === 0
                ? 'امروز!'
                : cd.daysLeft > 0
                ? formatDigits(`${cd.daysLeft} روز مانده`, num)
                : formatDigits(`${Math.abs(cd.daysLeft)} روز گذشته`, num);
            const resolvedMode = resolveCountdownNotifMode(cd, settings.permanentNotifMode);
            const modeBadgeLabel =
              resolvedMode === 'phone'
                ? 'دائمی روی گوشی'
                : resolvedMode === 'in_app'
                ? 'دائمی توی برنامه'
                : resolvedMode === 'both'
                ? 'دائمی روی گوشی و برنامه'
                : 'بدون نوتیف دائمی';

            return (
              <div
                key={cd.id}
                className="p-3 app-control glass-inset flex items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <AppIcon
                    name={cd.icon}
                    className="h-5 w-5 shrink-0"
                    style={{color: cd.color}}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[var(--text-primary)] truncate">
                      {cd.title}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      {formatShortPersianDate(cd.targetDateKey, num)} · {modeBadgeLabel}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <span
                    className="text-xs font-black tabular-nums ml-1"
                    style={{color: cd.color}}
                  >
                    {statusText}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditCountdown(cd)}
                    aria-label="ویرایش رویداد"
                    className="h-8 w-8 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCountdown(cd.id)}
                    aria-label="حذف رویداد"
                    className="h-8 w-8 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {cdModalOpen && (
              <motion.div
                initial={{opacity: 0}}
                animate={{opacity: 1}}
                exit={{opacity: 0}}
                className="fixed inset-0 z-[70] bg-black/65 flex items-end sm:items-center justify-center p-4 keyboard-safe-overlay"
                onClick={() => setCdModalOpen(false)}
              >
                <motion.form
                  initial={{opacity: 0, y: 24, scale: 0.96}}
                  animate={{opacity: 1, y: 0, scale: 1}}
                  exit={{opacity: 0, y: 20, scale: 0.96}}
                  onSubmit={saveCountdown}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-md max-h-[88dvh] overflow-y-auto app-card-strong rounded-3xl p-5 space-y-4 keyboard-safe-sheet"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                      {editingCdId ? 'ویرایش شمارش معکوس' : 'افزودن تاریخ مهم شمسی'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setCdModalOpen(false)}
                      className="h-9 w-9 flex items-center justify-center app-control text-[var(--text-muted)] cursor-pointer"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-[var(--text-secondary)]">
                      عنوان رویداد یا ددلاین
                    </span>
                    <input
                      type="text"
                      value={cdTitle}
                      onChange={(e) => setCdTitle(e.target.value)}
                      placeholder="مثلاً: امتحان ترم، تحویل پروژه، سفر..."
                      className="w-full min-h-[42px] px-3 app-control glass-inset text-sm text-[var(--text-primary)]"
                      required
                      autoFocus
                    />
                  </label>

                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-[var(--text-secondary)]">
                      تاریخ شمسی هدف
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        value={cdDay}
                        onChange={(e) => setCdDay(Number(e.target.value))}
                        className="min-h-[42px] px-2 app-control glass-inset text-sm font-bold text-[var(--text-primary)] bg-transparent"
                      >
                        {Array.from(
                          {length: getJalaliMonthLength(cdYear, cdMonth)},
                          (_, i) => i + 1
                        ).map((d) => (
                          <option key={d} value={d} className="bg-[var(--bg-surface)]">
                            {formatDigits(d, num)}
                          </option>
                        ))}
                      </select>

                      <select
                        value={cdMonth}
                        onChange={(e) => setCdMonth(Number(e.target.value))}
                        className="min-h-[42px] px-2 app-control glass-inset text-sm font-bold text-[var(--text-primary)] bg-transparent"
                      >
                        {PERSIAN_MONTHS.map((mName, idx) => (
                          <option key={mName} value={idx + 1} className="bg-[var(--bg-surface)]">
                            {mName}
                          </option>
                        ))}
                      </select>

                      <select
                        value={cdYear}
                        onChange={(e) => setCdYear(Number(e.target.value))}
                        className="min-h-[42px] px-2 app-control glass-inset text-sm font-bold text-[var(--text-primary)] bg-transparent"
                      >
                        {Array.from({length: 7}, (_, i) => todayJalali.jy - 1 + i).map((y) => (
                          <option key={y} value={y} className="bg-[var(--bg-surface)]">
                            {formatDigits(y, num)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-[var(--text-secondary)]">رنگ</span>
                    <div className="flex flex-wrap gap-2">
                      {COLOR_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setCdColor(hex)}
                          className={`h-8 w-8 rounded-full flex items-center justify-center cursor-pointer border-2 ${
                            cdColor === hex ? 'border-white scale-110' : 'border-transparent'
                          }`}
                          style={{backgroundColor: hex}}
                        >
                          {cdColor === hex && <Check className="h-3.5 w-3.5 text-white" />}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-[var(--text-secondary)]">آیکون</span>
                    <div className="grid grid-cols-6 gap-1.5">
                      {APP_ICON_LIST.slice(12, 24).map((ic) => (
                        <button
                          key={ic.id}
                          type="button"
                          onClick={() => setCdIcon(ic.id)}
                          className={`h-10 app-control flex items-center justify-center cursor-pointer ${
                            cdIcon === ic.id
                              ? 'btn-accent-grad'
                              : 'glass-inset text-[var(--text-secondary)]'
                          }`}
                        >
                          <AppIcon name={ic.id} className="h-4.5 w-4.5" />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2 p-3 app-control glass-inset">
                    <span className="block text-xs font-extrabold text-[var(--text-primary)]">
                      چه نوع نوتیفی برای این رویداد نمایش داده شود؟
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          {id: 'phone', label: 'دائمی روی گوشی'},
                          {id: 'in_app', label: 'دائمی توی برنامه'},
                          {id: 'both', label: 'هر دو (گوشی و برنامه)'},
                          {id: 'none', label: 'بدون نوتیف دائمی'},
                        ] as Array<{id: EventNotifMode; label: string}>
                      ).map((opt) => {
                        const active = cdNotifMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setCdNotifMode(opt.id)}
                            className={`min-h-[38px] px-2.5 text-xs font-bold app-control transition-all cursor-pointer ${
                              active
                                ? 'btn-accent-grad'
                                : 'bg-[var(--bg-surface)]/70 text-[var(--text-secondary)] border border-[var(--border-subtle)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[46px] app-control btn-accent-grad font-extrabold text-sm cursor-pointer"
                  >
                    ذخیره شمارش معکوس
                  </button>
                </motion.form>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
};
