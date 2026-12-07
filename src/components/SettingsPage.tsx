import React, {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BookOpen,
  Bot,
  Calendar,
  Check,
  ChevronLeft,
  Copy,
  Database,
  Download,
  FileText,
  Lock,
  MessageCircle,
  Palette,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import {
  ACCENT_PRESETS,
  AppLockConfig,
  AppSettings,
  AutoLockOption,
  BackupPayload,
  DayRecord,
  FocusSession,
  FontSizeLevel,
  GamificationState,
  LockType,
  RoutineItem,
  ThemeMode,
} from '../types';
import {
  PERSIAN_MONTHS,
  PERSIAN_WEEKDAYS,
  PERSIAN_WEEKDAYS_SHORT,
  dateKeyToJalali,
  dateKeyToJalaliKey,
  diffDateKeysInDays,
  formatDigits,
  formatFullPersianDate,
  getJalaliMonthLength,
  getLogicalTodayDate,
  getTodayDateKey,
  jalaliToDateKey,
  pad2,
} from '../lib/jalali';
import {normalizeStreakFreezeState} from '../lib/gamification';
import {generateRecoveryKey, generateSalt, hashSecret} from '../lib/crypto';
import {BackupValidationResult, validateBackupJson} from '../lib/db';
import {getNotificationPermission} from '../lib/notifications';
import {getPresetGradient} from '../lib/theme';
import {PRESTIGE_THEME_CATALOG, RARITY_META} from '../lib/cosmeticsMeta';
import {
  checkNativeExactAlarmStatus,
  checkNativeNotificationPermission,
  copyTextToClipboard,
  exportManualBackupFile,
  formatAutoBackupTimestamp,
  isNativeAndroid,
  isNativePlatform,
  registerBackHandler,
} from '../lib/native';
import {SettingsGamificationSection} from './SettingsGamificationSection';
import {SettingsRemindersSection} from './SettingsRemindersSection';
import {AICoachSettingsCard} from './AICoachSettingsCard';
import type {AICoachConfig} from '../lib/aiCoachMeta';
import {applyNativeFullscreen} from '../lib/widgetBridge';
import rubikaIconUrl from '../../public/assets/aistudio/image_6cd6507a.png';

export const TELEGRAM_CHANNEL_URL = 'https://t.me/roozdar_app';
export const EITAA_CHANNEL_URL = 'https://eitaa.com/roozdar_app_eitaa';
export const RUBIKA_CHANNEL_URL = 'https://rubika.ir/Roozdar_app';

const TelegramIcon: React.FC<{className?: string}> = ({className}) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M21.65 3.92a1 1 0 0 0-1.08-.17L2.64 11.18a.92.92 0 0 0 .05 1.72l5.15 1.72 10.74-7.24a.3.3 0 0 1 .37.46l-8.18 7.66 7.06 5.21a1 1 0 0 0 1.57-.62l2.54-15.19a1 1 0 0 0-.29-.98Z" />
    <path
      d="M8.15 14.32 9.7 19.6a.75.75 0 0 0 1.24.33l2.36-2.2-2.75-2.03-2.4-1.38Z"
      fillOpacity="0.82"
    />
  </svg>
);

const EitaaIcon: React.FC<{className?: string}> = ({className}) => (
  <svg
    viewBox="0 0 100 100"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M 58.67 4.26 Q 53.92 4.34 47.67 6.20 Q 41.42 8.05 34.31 12.79 Q 27.19 17.54 21.51 24.33 Q 15.83 31.12 12.14 39.74 Q 8.44 48.36 7.79 52.03 Q 7.15 55.69 7.17 60.65 Q 7.19 65.61 8.98 71.86 Q 10.77 78.11 12.43 80.91 Q 14.09 83.71 16.98 86.61 Q 19.87 89.51 25.69 92.27 Q 31.51 95.03 34.52 95.50 Q 37.54 95.98 42.07 95.74 Q 46.59 95.50 51.12 94.20 Q 55.65 92.90 58.88 91.19 Q 62.11 89.49 68.66 83.58 Q 75.20 77.68 84.06 66.47 Q 92.92 55.26 92.30 53.97 Q 91.69 52.67 90.48 52.58 Q 89.27 52.48 77.63 61.04 Q 65.99 69.59 61.25 71.74 Q 56.51 73.88 51.55 75.03 Q 46.59 76.17 44.65 81.03 Q 42.71 85.89 39.52 83.94 Q 36.33 81.99 33.79 77.68 Q 31.25 73.37 27.85 70.78 Q 24.46 68.19 22.93 65.61 Q 21.40 63.02 20.79 60.22 Q 20.19 57.42 21.03 52.24 Q 21.87 47.07 25.61 41.50 Q 29.35 35.92 35.17 31.93 Q 40.99 27.93 46.38 26.43 Q 51.77 24.93 57.59 25.34 Q 63.41 25.75 67.17 27.79 Q 70.93 29.82 71.99 31.33 Q 73.04 32.84 73.30 34.57 Q 73.56 36.29 73.32 37.80 Q 73.09 39.31 71.48 41.54 Q 69.87 43.77 67.29 45.29 Q 64.70 46.81 61.90 47.46 Q 59.10 48.10 55.43 47.89 Q 51.77 47.67 48.97 46.60 Q 46.16 45.54 44.12 43.50 Q 42.07 41.46 41.53 38.60 Q 40.99 35.73 38.55 37.95 Q 36.12 40.17 34.81 42.97 Q 33.51 45.78 33.50 48.58 Q 33.49 51.38 35.77 55.04 Q 38.06 58.71 36.42 61.51 Q 34.78 64.31 34.37 67.55 Q 33.96 70.78 34.82 73.58 Q 35.69 76.38 38.12 79.07 Q 40.56 81.75 42.42 77.77 Q 44.29 73.80 46.09 71.58 Q 47.89 69.36 60.61 61.51 Q 73.32 53.66 76.00 51.01 Q 78.67 48.36 81.03 44.70 Q 83.39 41.03 84.47 37.80 Q 85.55 34.57 85.77 30.04 Q 86.00 25.51 84.90 21.63 Q 83.80 17.75 82.07 15.17 Q 80.35 12.58 77.70 10.35 Q 75.05 8.12 72.25 6.82 Q 69.44 5.53 66.43 4.85 Q 63.41 4.17 58.67 4.26 Z" />
  </svg>
);

export type SettingsAccordionId =
  | 'schedule_reminders'
  | 'reminders'
  | 'gamification_rewards'
  | 'ai_coach'
  | 'appearance_performance'
  | 'data_backup';

interface SettingsPageProps {
  isActive?: boolean;
  todayKey: string;
  days: Record<string, DayRecord>;
  focusSessions: FocusSession[];
  settings: AppSettings;
  routines: RoutineItem[];
  gamification: GamificationState;
  onUpdateSettings: (next: AppSettings) => void;
  onUpdateGamification: (next: GamificationState) => void;
  onToggleStreakFreeze: (enabled: boolean) => void;
  onExportBackup: () => Promise<BackupPayload>;
  onImportBackup: (payload: BackupPayload, mode: 'replace' | 'merge') => void;
  onManualBackupNow: () => Promise<void>;
  onOpenOnboarding: () => void;
  onClearAllData: () => void;
  onTestNotification: () => Promise<void> | void;
  onLockNow: () => void;
  onNotifyToast: (
    title: string,
    message?: string,
    type?: 'success' | 'info' | 'warning' | 'error'
  ) => void;
  aiConfig: AICoachConfig;
  onUpdateAIConfig: (next: AICoachConfig) => void;
  onOpenAICoach: () => void;
  forcedAccordion?: {
    id: SettingsAccordionId;
    token: number;
  };
  resetToken?: number;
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

interface SectionCardProps {
  id: SettingsAccordionId;
  activeSection: SettingsAccordionId | null;
  onOpen: (id: SettingsAccordionId) => void;
  onBack: () => void;
  icon: React.ReactNode;
  title: string;
  dataTour?: string;
  children: React.ReactNode;
}

const SettingsAccordionCard: React.FC<SectionCardProps> = ({
  id,
  activeSection,
  onOpen,
  onBack,
  icon,
  title,
  dataTour,
  children,
}) => {
  // When another section is open as a full page, hide this section completely
  if (activeSection !== null && activeSection !== id) {
    return null;
  }

  // Full-page sub-view when this section is active
  if (activeSection === id) {
    return (
      <motion.section
        key={`${id}-fullpage`}
        data-tour={dataTour}
        initial={{opacity: 0, x: -16}}
        animate={{opacity: 1, x: 0}}
        transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
        className="min-h-[calc(100dvh-7.5rem)] space-y-3"
      >
        {/* Sticky Sub-Page Header */}
        <div className="sticky sticky-top-safe z-20 app-card-glass border border-[var(--border-strong)] rounded-2xl p-3 flex items-center gap-2.5 shadow-sm">
          <button
            type="button"
            onClick={onBack}
            aria-label="بازگشت به تنظیمات"
            className="h-9 px-2.5 rounded-xl glass-inset border border-[var(--border-subtle)] hover:border-[var(--accent)] flex items-center gap-1.5 text-xs font-extrabold text-[var(--text-primary)] hover:text-[var(--accent)] cursor-pointer shrink-0 transition-colors active:scale-[0.96]"
          >
            <ArrowRight className="h-4 w-4" />
            <span>بازگشت</span>
          </button>

          <span className="text-[var(--accent)] shrink-0 flex items-center">{icon}</span>

          <h1 className="text-sm sm:text-[15px] font-black text-[var(--text-primary)] leading-tight truncate min-w-0 flex-1">
            {title}
          </h1>
        </div>

        {/* Full-Page Section Body */}
        <div className="app-card p-4 space-y-4">
          {children}
        </div>
      </motion.section>
    );
  }

  // Menu row card on main Settings index
  return (
    <section
      data-tour={dataTour}
      className="app-card overflow-hidden transition-all hover:border-[var(--accent)]/40"
    >
      <button
        type="button"
        onClick={() => onOpen(id)}
        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right cursor-pointer hover:bg-[var(--bg-glass-control)]/45 active:scale-[0.99] transition-all"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <span className="text-[var(--accent)] shrink-0 flex items-center">{icon}</span>
          <h2 className="text-sm sm:text-[15px] font-black text-[var(--text-primary)] leading-snug truncate">
            {title}
          </h2>
        </div>

        <ChevronLeft className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
      </button>
    </section>
  );
};

export const SettingsPage: React.FC<SettingsPageProps> = React.memo(({
  isActive = true,
  todayKey,
  days,
  focusSessions: _focusSessions,
  settings,
  routines,
  gamification,
  onUpdateSettings,
  onUpdateGamification,
  onToggleStreakFreeze,
  onExportBackup,
  onImportBackup,
  onManualBackupNow,
  onOpenOnboarding,
  onClearAllData,
  onTestNotification,
  onLockNow,
  onNotifyToast,
  aiConfig,
  onUpdateAIConfig,
  onOpenAICoach,
  forcedAccordion,
  resetToken,
}) => {
  const num = settings.numeralSystem;

  // Full-page sub-section navigation state (null = main Settings index)
  const [openAccordion, setOpenAccordion] = useState<SettingsAccordionId | null>(null);

  useEffect(() => {
    if (!forcedAccordion) return;
    setOpenAccordion(forcedAccordion.id);
    window.scrollTo({top: 0, behavior: 'auto'});
  }, [forcedAccordion?.token, forcedAccordion?.id]);

  useEffect(() => {
    if (resetToken) {
      setOpenAccordion(null);
    }
  }, [resetToken]);

  const handleOpenSection = (id: SettingsAccordionId) => {
    setOpenAccordion(id);
    window.scrollTo({top: 0, behavior: settings.performanceMode ? 'auto' : 'smooth'});
  };

  const handleCloseSection = () => {
    setOpenAccordion(null);
    window.scrollTo({top: 0, behavior: settings.performanceMode ? 'auto' : 'smooth'});
  };

  // App Lock Setup Modal State
  const [lockModalOpen, setLockModalOpen] = useState(false);
  const [lockType, setLockType] = useState<LockType>('pin4');
  const [secretInput, setSecretInput] = useState('');
  const [secretConfirm, setSecretConfirm] = useState('');
  const [secQuestion, setSecQuestion] = useState('');
  const [secAnswer, setSecAnswer] = useState('');
  const [generatedKey, setGeneratedKey] = useState('');
  const [keyCopied, setKeyCopied] = useState(false);
  const [lockError, setLockError] = useState('');

  // Backup Import Preview & Paste Modal State
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importPreview, setImportPreview] = useState<BackupValidationResult | null>(null);
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [pasteJsonText, setPasteJsonText] = useState('');
  const [notifPerm, setNotifPerm] = useState<'granted' | 'denied' | 'default' | 'unsupported'>(() =>
    getNotificationPermission()
  );
  const [exactAlarmPerm, setExactAlarmPerm] = useState<'granted' | 'denied' | 'default'>('granted');

  // Refresh notification & exact-alarm permissions on mount, focus, and visibilitychange
  useEffect(() => {
    if (!isActive) return;
    const syncPerm = async () => {
      if (isNativePlatform()) {
        const [nativePerm, exactStatus] = await Promise.all([
          checkNativeNotificationPermission(),
          checkNativeExactAlarmStatus(),
        ]);
        setNotifPerm(nativePerm);
        setExactAlarmPerm(exactStatus);
      } else {
        setNotifPerm(getNotificationPermission());
      }
    };
    void syncPerm();
    const onFocusOrVis = () => {
      if (document.visibilityState === 'visible') {
        void syncPerm();
      }
    };
    window.addEventListener('focus', onFocusOrVis);
    document.addEventListener('visibilitychange', onFocusOrVis);
    return () => {
      window.removeEventListener('focus', onFocusOrVis);
      document.removeEventListener('visibilitychange', onFocusOrVis);
    };
  }, [isActive]);

  // Clear All 2-Step Confirmation State
  const [clearStep, setClearStep] = useState<0 | 1 | 2>(0);
  const [clearConfirmText, setClearConfirmText] = useState('');

  // Android Hardware Back Button for open modals
  useEffect(() => {
    if (!isActive || !lockModalOpen) return;
    return registerBackHandler(() => {
      setLockModalOpen(false);
      return true;
    });
  }, [isActive, lockModalOpen]);

  useEffect(() => {
    if (!isActive || !importPreview) return;
    return registerBackHandler(() => {
      setImportPreview(null);
      return true;
    });
  }, [isActive, importPreview]);

  useEffect(() => {
    if (!isActive || !pasteModalOpen) return;
    return registerBackHandler(() => {
      setPasteModalOpen(false);
      return true;
    });
  }, [isActive, pasteModalOpen]);

  useEffect(() => {
    if (!isActive || clearStep === 0) return;
    return registerBackHandler(() => {
      setClearStep(0);
      return true;
    });
  }, [isActive, clearStep]);

  // Android Hardware Back Button returns from full-page section to Settings menu
  useEffect(() => {
    if (!isActive || !openAccordion || lockModalOpen || importPreview || pasteModalOpen || clearStep > 0) return;
    return registerBackHandler(() => {
      setOpenAccordion(null);
      return true;
    });
  }, [isActive, openAccordion, lockModalOpen, importPreview, pasteModalOpen, clearStep]);

  const updateSetting = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    onUpdateSettings({...settings, [key]: value});
  };

  // --- Security / App Lock handlers ---
  const openLockSetup = () => {
    setLockType(settings.appLock.lockType || 'pin4');
    setSecretInput('');
    setSecretConfirm('');
    setSecQuestion(settings.appLock.securityQuestion || '');
    setSecAnswer('');
    setGeneratedKey(generateRecoveryKey());
    setKeyCopied(false);
    setLockError('');
    setLockModalOpen(true);
  };

  const handleSaveAppLock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockType === 'pin4' && !/^\d{4}$/.test(secretInput)) {
      setLockError('پین ۴ رقمی باید دقیقاً شامل ۴ رقم انگلیسی باشد.');
      return;
    }
    if (lockType === 'pin6' && !/^\d{6}$/.test(secretInput)) {
      setLockError('پین ۶ رقمی باید دقیقاً شامل ۶ رقم انگلیسی باشد.');
      return;
    }
    if (lockType === 'password' && secretInput.trim().length < 4) {
      setLockError('رمز عبور متنی باید حداقل ۴ کاراکتر باشد.');
      return;
    }
    if (secretInput !== secretConfirm) {
      setLockError('تکرار رمز عبور مطابقت ندارد.');
      return;
    }
    if (!secQuestion.trim() || !secAnswer.trim()) {
      setLockError('ثبت سوال امنیتی و پاسخ برای بازیابی آفلاین الزامی است.');
      return;
    }

    const salt = generateSalt();
    const passwordHash = await hashSecret(secretInput, salt, lockType === 'password');
    const securityAnswerHash = await hashSecret(secAnswer, salt, false);
    const recoveryKeyHash = await hashSecret(generatedKey, salt, false);

    const nextLock: AppLockConfig = {
      ...settings.appLock,
      enabled: true,
      lockType,
      salt,
      passwordHash,
      securityQuestion: secQuestion.trim(),
      securityAnswerHash,
      recoveryKeyHash,
    };
    updateSetting('appLock', nextLock);
    setLockModalOpen(false);
    onNotifyToast('قفل برنامه فعال شد', 'کد بازیابی را نگه دارید.', 'success');
  };

  const handleDisableAppLock = () => {
    updateSetting('appLock', {
      ...settings.appLock,
      enabled: false,
      passwordHash: '',
      salt: '',
      securityQuestion: '',
      securityAnswerHash: '',
      recoveryKeyHash: '',
    });
    onNotifyToast('قفل برنامه غیرفعال شد.', undefined, 'info');
  };

  // --- Backup Export / Import ---
  const handleExportJson = async () => {
    const payload = await onExportBackup();
    const jalaliDate = dateKeyToJalaliKey(getTodayDateKey());
    const now = new Date();
    const filename = `roozdar-backup-${jalaliDate}-${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}.json`;
    const res = await exportManualBackupFile(payload, filename);
    if (res.ok) {
      onNotifyToast('فایل پشتیبان ذخیره شد', filename, 'success');
    } else {
      onNotifyToast('خطا در ذخیره فایل', 'از «کپی JSON» استفاده کنید.', 'error');
    }
  };

  const handleCopyBackupJson = async () => {
    const payload = await onExportBackup();
    const ok = await copyTextToClipboard(JSON.stringify(payload, null, 2));
    if (ok) {
      onNotifyToast('بکاپ کپی شد', 'فایل پشتیبان در کلیپ‌بورد کپی شد.', 'success');
    } else {
      onNotifyToast('خطا در کپی', 'دسترسی به کلیپ‌بورد ممکن نبود.', 'error');
    }
  };

  const handleSelectImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = validateBackupJson(text);
      if (!result.valid) {
        onNotifyToast('فایل پشتیبان نامعتبر است', result.error, 'error');
        return;
      }
      setImportPreview(result);
    };
    reader.onerror = () => {
      onNotifyToast('خطا در خواندن فایل', 'فایل خوانده نشد.', 'error');
    };
    reader.readAsText(file);
  };

  const handlePasteImportSubmit = () => {
    const clean = pasteJsonText.trim();
    if (!clean) {
      onNotifyToast('متن بکاپ خالی است', 'متن JSON را اینجا جای‌گذاری کنید.', 'warning');
      return;
    }
    const result = validateBackupJson(clean);
    if (!result.valid) {
      onNotifyToast('فرمت JSON نامعتبر است', result.error, 'error');
      return;
    }
    setPasteModalOpen(false);
    setPasteJsonText('');
    setImportPreview(result);
  };

  const freezeNorm = normalizeStreakFreezeState(gamification.streakFreeze, todayKey);
  const usedFreezeCount = freezeNorm.usedDates.length;
  const remainingFreezeCount = Math.max(0, freezeNorm.monthlyQuota - usedFreezeCount);
  const isTodayFrozen = freezeNorm.enabled && freezeNorm.usedDates.includes(todayKey);

  const isVisible = (id: SettingsAccordionId) =>
    openAccordion === null || openAccordion === id;

  return (
    <div className="space-y-3 pb-28">
      <div data-tour={openAccordion === null ? 'settings-index' : undefined} className="space-y-2.5">
        {/* SECTION 1: SCHEDULE, LOGICAL DAY & FOCUS TIMER */}
        {isVisible('schedule_reminders') && (
          <SettingsAccordionCard
            id="schedule_reminders"
            activeSection={openAccordion}
            onOpen={handleOpenSection}
            onBack={handleCloseSection}
            icon={<Calendar className="h-4.5 w-4.5" />}
            title="برنامه، روز منطقی و تمرکز"
            dataTour="settings-schedule-card"
          >
            {/* Custom Logical Day Start (00:00 to 06:00) */}
            <div data-tour="settings-logical-day" className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-[var(--text-primary)]">
                    ساعت شروع روز جدید (روز منطقی)
                  </div>
                  <div className="text-xs text-[var(--text-muted)] leading-relaxed">
                    کار و جمع‌بندی شبانه قبل از این ساعت، به حساب همان روز قبلی ثبت می‌شود و استریک نمی‌شکند.
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-7 gap-1">
                {[0, 1, 2, 3, 4, 5, 6].map((h) => {
                  const active = (settings.dayStartHour ?? 0) === h;
                  return (
                    <button
                      key={h}
                      type="button"
                      onClick={() => updateSetting('dayStartHour', h)}
                      dir="ltr"
                      className={`min-h-[36px] px-1 app-control text-[11px] font-extrabold tabular-nums cursor-pointer transition-all ${
                        active
                          ? 'btn-accent-grad'
                          : 'glass-inset text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {formatDigits(`${pad2(h)}:00`, num)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active App Date / Manual Jalali Date Adjustment */}
            {(() => {
              const activeJalali = dateKeyToJalali(todayKey);
              const autoKey = getLogicalTodayDate(settings.dayStartHour ?? 0, 0);
              const autoJalali = dateKeyToJalali(autoKey);
              const manualOffset = settings.manualDateOffsetDays ?? 0;
              const isManual = manualOffset !== 0;
              const maxMonthDays = getJalaliMonthLength(activeJalali.jy, activeJalali.jm);
              const baseYear = autoJalali.jy;
              const yearOptions = Array.from({length: 5}, (_, i) => baseYear - 2 + i);

              const applyPickedJalali = (jy: number, jm: number, jd: number) => {
                const maxD = getJalaliMonthLength(jy, jm);
                const clampedJd = Math.max(1, Math.min(maxD, jd));
                const pickedKey = jalaliToDateKey(jy, jm, clampedJd);
                const nextOffset = diffDateKeysInDays(autoKey, pickedKey);
                updateSetting('manualDateOffsetDays', nextOffset);
              };

              return (
                <div data-tour="settings-manual-date" className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Calendar className="h-4 w-4 text-[var(--accent)] shrink-0" />
                        <span className="text-sm font-bold text-[var(--text-primary)]">
                          تاریخ فعال برنامه
                        </span>
                        <span
                          className={`text-[10.5px] font-extrabold px-2 py-0.5 rounded-md tabular-nums ${
                            isManual
                              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                              : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                          }`}
                        >
                          {isManual
                            ? formatDigits(
                                `دستی (${manualOffset > 0 ? `+${manualOffset}` : manualOffset} روز)`,
                                num
                              )
                            : 'خودکار (ساعت سیستم)'}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--text-muted)] leading-relaxed mt-0.5">
                        در صورت نیاز می‌توانی تاریخ فعال روزدار را به روز دلخواه تغییر دهی یا با ساعت سیستم هماهنگ نگه داری.
                      </div>
                    </div>
                  </div>

                  <div className="p-3 app-control glass-inset space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-black text-[var(--text-primary)]">
                        {formatFullPersianDate(todayKey, num)}
                      </span>
                      {isManual && (
                        <button
                          type="button"
                          onClick={() => updateSetting('manualDateOffsetDays', 0)}
                          className="min-h-[30px] px-2.5 rounded-lg bg-[var(--accent-soft)] text-[11px] font-extrabold text-[var(--accent)] inline-flex items-center gap-1 cursor-pointer hover:opacity-90 transition-opacity"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>بازگشت به تاریخ خودکار</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <label className="space-y-1 block">
                        <span className="text-[10.5px] font-bold text-[var(--text-muted)]">روز</span>
                        <select
                          aria-label="روز تاریخ فعال"
                          value={activeJalali.jd}
                          onChange={(e) =>
                            applyPickedJalali(activeJalali.jy, activeJalali.jm, Number(e.target.value))
                          }
                          className="w-full min-h-[38px] px-2 app-control bg-[var(--bg-surface)]/90 border border-[var(--border-subtle)] text-xs font-bold text-[var(--text-primary)] tabular-nums cursor-pointer"
                        >
                          {Array.from({length: maxMonthDays}, (_, i) => i + 1).map((d) => (
                            <option key={d} value={d}>
                              {formatDigits(d, num)}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-1 block">
                        <span className="text-[10.5px] font-bold text-[var(--text-muted)]">ماه</span>
                        <select
                          aria-label="ماه تاریخ فعال"
                          value={activeJalali.jm}
                          onChange={(e) =>
                            applyPickedJalali(activeJalali.jy, Number(e.target.value), activeJalali.jd)
                          }
                          className="w-full min-h-[38px] px-2 app-control bg-[var(--bg-surface)]/90 border border-[var(--border-subtle)] text-xs font-bold text-[var(--text-primary)] cursor-pointer"
                        >
                          {PERSIAN_MONTHS.map((mName, idx) => (
                            <option key={mName} value={idx + 1}>
                              {mName}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-1 block">
                        <span className="text-[10.5px] font-bold text-[var(--text-muted)]">سال</span>
                        <select
                          aria-label="سال تاریخ فعال"
                          value={activeJalali.jy}
                          onChange={(e) =>
                            applyPickedJalali(Number(e.target.value), activeJalali.jm, activeJalali.jd)
                          }
                          className="w-full min-h-[38px] px-2 app-control bg-[var(--bg-surface)]/90 border border-[var(--border-subtle)] text-xs font-bold text-[var(--text-primary)] tabular-nums cursor-pointer"
                        >
                          {yearOptions.map((y) => (
                            <option key={y} value={y}>
                              {formatDigits(y, num)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateSetting('manualDateOffsetDays', manualOffset - 1)}
                        className="min-h-[34px] px-2.5 app-control bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] text-[11px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer tabular-nums"
                      >
                        {formatDigits('۱ روز عقب‌تر', num)}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateSetting('manualDateOffsetDays', manualOffset + 1)}
                        className="min-h-[34px] px-2.5 app-control bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] text-[11px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer tabular-nums"
                      >
                        {formatDigits('۱ روز جلوتر', num)}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Weekly Off-Days */}
            <div data-tour="settings-weekly-offdays" className="space-y-2 pt-3 border-t border-[var(--border-subtle)]">
              <div>
                <div className="text-sm font-bold text-[var(--text-primary)]">
                  روزهای تعطیل هفتگی (محافظ استریک و سپر باس)
                </div>
                <div className="text-xs text-[var(--text-muted)] leading-relaxed">
                  در روزهای انتخاب‌شده استریک روزانه و روتین‌ها حفظ می‌شود و سپر باس آسیب نمی‌بیند (بدون مصرف سهمیه فریز).
                </div>
              </div>
              <div className="grid grid-cols-7 gap-1">
                {PERSIAN_WEEKDAYS_SHORT.map((shortLabel, dayIdx) => {
                  const offDays = settings.weeklyOffDays ?? [];
                  const active = offDays.includes(dayIdx);
                  return (
                    <button
                      key={dayIdx}
                      type="button"
                      title={PERSIAN_WEEKDAYS[dayIdx]}
                      onClick={() => {
                        const next = active
                          ? offDays.filter((d) => d !== dayIdx)
                          : [...offDays, dayIdx].sort();
                        updateSetting('weeklyOffDays', next);
                      }}
                      className={`min-h-[38px] app-control text-xs font-extrabold cursor-pointer transition-all ${
                        active
                          ? 'btn-accent-grad'
                          : 'glass-inset text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Rest Mode / Quota Streak Freeze */}
            <div data-tour="settings-streak-freeze" className="p-3.5 app-control glass-inset space-y-2 border border-sky-500/25">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm font-bold text-[var(--text-primary)]">
                      حالت استراحت / فریز استریک امروز
                    </span>
                    <span className="text-[10.5px] font-extrabold px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-600 dark:text-sky-300 tabular-nums">
                      {formatDigits(
                        `${remainingFreezeCount} از ${freezeNorm.monthlyQuota} فریز باقیمانده`,
                        num
                      )}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--text-muted)] leading-relaxed mt-0.5">
                    در روزهای بیماری یا سفر، استریک و سپر باس را امن نگه می‌دارد (سهمیه هر ماه شمسی شارژ می‌شود).
                  </div>
                </div>
                <ToggleSwitch
                  checked={isTodayFrozen}
                  onChange={(v) => onToggleStreakFreeze(v)}
                  ariaLabel="حالت استراحت و فریز استریک"
                />
              </div>
            </div>

            <div data-tour="settings-carry-focus" className="space-y-3">
            <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--border-subtle)]">
              <div>
                <div className="text-sm font-bold text-[var(--text-primary)]">
                  انتقال خودکار کارهای انجام‌نشده دیروز به امروز
                </div>
                <div className="text-xs text-[var(--text-muted)] leading-relaxed">
                  کارهای تیک‌نخورده روز قبل به صورت خودکار به ابتدای لیست امروز منتقل می‌شوند.
                </div>
              </div>
              <ToggleSwitch
                checked={settings.autoCarryOver}
                onChange={(v) => updateSetting('autoCarryOver', v)}
                ariaLabel="انتقال خودکار کارهای دیروز"
              />
            </div>

            {/* Focus / Pomodoro Timer Settings */}
            <SettingsGamificationSection
              sectionMode="focus"
              settings={settings}
              gamification={gamification}
              onUpdateSettings={onUpdateSettings}
              onUpdateGamification={onUpdateGamification}
              onNotifyToast={onNotifyToast}
            />
            </div>
          </SettingsAccordionCard>
        )}

        {/* SECTION 1B: DEDICATED REMINDERS & CUSTOM NOTIFICATIONS */}
        {isVisible('reminders') && (
          <SettingsAccordionCard
            id="reminders"
            activeSection={openAccordion}
            onOpen={handleOpenSection}
            onBack={handleCloseSection}
            icon={<Bell className="h-4.5 w-4.5" />}
            title="یادآوری‌ها"
            dataTour="settings-notifications"
          >
            <SettingsRemindersSection
              todayKey={todayKey}
              settings={settings}
              gamification={gamification}
              notifPerm={notifPerm}
              exactAlarmPerm={exactAlarmPerm}
              onUpdateSettings={onUpdateSettings}
              onUpdateGamification={onUpdateGamification}
              onSyncPermissions={(nextPerm, nextExact) => {
                setNotifPerm(nextPerm);
                if (nextExact) setExactAlarmPerm(nextExact);
              }}
              onTestNotification={async () => {
                await onTestNotification();
                if (isNativePlatform()) {
                  const [nativePerm, exactStatus] = await Promise.all([
                    checkNativeNotificationPermission(),
                    checkNativeExactAlarmStatus(),
                  ]);
                  setNotifPerm(nativePerm);
                  setExactAlarmPerm(exactStatus);
                } else {
                  setNotifPerm(getNotificationPermission());
                }
              }}
              onNotifyToast={onNotifyToast}
            />
          </SettingsAccordionCard>
        )}

        {/* SECTION 2: GAMIFICATION, SPECIALIZATION & REWARDS */}
        {isVisible('gamification_rewards') && (
          <SettingsAccordionCard
            id="gamification_rewards"
            activeSection={openAccordion}
            onOpen={handleOpenSection}
            onBack={handleCloseSection}
            icon={<Trophy className="h-4.5 w-4.5" />}
            title="گیمیفیکیشن و پاداش‌ها"
            dataTour="settings-gamification-card"
          >
            <SettingsGamificationSection
              sectionMode="gamification"
              settings={settings}
              gamification={gamification}
              onUpdateSettings={onUpdateSettings}
              onUpdateGamification={onUpdateGamification}
              onNotifyToast={onNotifyToast}
            />
          </SettingsAccordionCard>
        )}

        {/* SECTION 3: AI COACH & API PROFILES */}
        {isVisible('ai_coach') && (
          <SettingsAccordionCard
            id="ai_coach"
            activeSection={openAccordion}
            onOpen={handleOpenSection}
            onBack={handleCloseSection}
            icon={<Bot className="h-4.5 w-4.5" />}
            title="مربی هوش مصنوعی و APIها"
          >
            <AICoachSettingsCard
              config={aiConfig}
              numeralSystem={num}
              onChange={onUpdateAIConfig}
              onOpenChat={onOpenAICoach}
              compact
            />
          </SettingsAccordionCard>
        )}

        {/* SECTION 4: APPEARANCE, PERFORMANCE & GUIDED TOUR */}
        {isVisible('appearance_performance') && (
          <SettingsAccordionCard
            id="appearance_performance"
            activeSection={openAccordion}
            onOpen={handleOpenSection}
            onBack={handleCloseSection}
            icon={<Palette className="h-4.5 w-4.5" />}
            title="ظاهر و عملکرد"
            dataTour="settings-appearance"
          >
            {/* Theme Mode */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[var(--text-secondary)]">حالت نمایش</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 app-control glass-inset">
                {(
                  [
                    {id: 'light', label: 'روشن'},
                    {id: 'dark', label: 'تاریک'},
                    {id: 'amoled', label: 'مشکی مطلق'},
                    {id: 'system', label: 'خودکار سیستم'},
                  ] as Array<{id: ThemeMode; label: string}>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateSetting('themeMode', opt.id)}
                    className={`min-h-[40px] px-2 text-xs font-bold app-control transition-all whitespace-nowrap cursor-pointer ${
                      settings.themeMode === opt.id
                        ? 'btn-accent-grad'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Default Ocean Blue Theme + Collectible Shop Themes */}
            <div data-tour="appearance-accent-themes" className="space-y-3">
              <div className="text-xs font-bold text-[var(--text-secondary)]">
                تم رنگی برنامه (آبی پیش‌فرض + تم‌های فروشگاه)
              </div>

              {ACCENT_PRESETS.map((preset) => {
                const active = settings.accentPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => updateSetting('accentPreset', preset.id)}
                    className={`w-full p-3 app-control border flex items-center justify-between gap-3 transition-all cursor-pointer ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-md'
                        : 'border-[var(--border-subtle)] glass-inset hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-8 w-8 rounded-xl flex items-center justify-center shadow-md border border-white/35 shrink-0"
                        style={{background: getPresetGradient(preset.hex)}}
                      >
                        {active && <Check className="h-4 w-4 text-white" strokeWidth={3} />}
                      </span>
                      <div className="text-right min-w-0">
                        <div className="text-xs font-extrabold text-[var(--text-primary)] truncate">
                          {preset.label}
                        </div>
                        <div className="text-[10.5px] font-semibold text-[var(--text-muted)]">
                          تم پایه رایگان برنامه
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[10.5px] font-extrabold ${
                        active
                          ? 'btn-accent-grad'
                          : 'glass-inset text-[var(--text-secondary)]'
                      }`}
                    >
                      {active ? 'فعال' : 'انتخاب'}
                    </span>
                  </button>
                );
              })}

              {/* Shop Themes (18 Unlockable Themes) */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-[var(--text-secondary)]">
                    تم‌های کلکسیونی فروشگاه ({formatDigits(PRESTIGE_THEME_CATALOG.length, num)} تم)
                  </div>
                  <span className="text-[10.5px] font-bold text-[var(--text-muted)]">
                    خرید از تب رشد و پاداش
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {PRESTIGE_THEME_CATALOG.map((pt) => {
                    const owned = gamification.profile.ownedIds.includes(pt.id);
                    const active = pt.themePresetId && settings.accentPreset === pt.themePresetId;
                    const rar = RARITY_META[pt.rarity];
                    const [c0, c1, c2] = pt.themePreview ?? ['#09090b', '#eab308', '#facc15'];
                    return (
                      <button
                        key={pt.id}
                        type="button"
                        onClick={() => {
                          if (!owned) {
                            onNotifyToast(
                              'این تم ویژه قفل است',
                              formatDigits(`در فروشگاه با ${pt.price} سکه باز می‌شود.`, num),
                              'info'
                            );
                            return;
                          }
                          if (pt.themePresetId) {
                            updateSetting('accentPreset', pt.themePresetId);
                          }
                        }}
                        className={`p-2.5 app-control border flex items-center gap-2.5 text-right transition-all cursor-pointer ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : owned
                            ? 'border-[var(--border-strong)] glass-inset hover:border-[var(--accent)]'
                            : 'border-[var(--border-subtle)] glass-inset opacity-75'
                        }`}
                      >
                        <span
                          className="h-8 w-8 rounded-xl shrink-0 flex items-center justify-center border border-white/25"
                          style={{
                            background: `linear-gradient(135deg, ${c0} 0%, ${c1} 65%, ${c2} 100%)`,
                          }}
                        >
                          {!owned ? (
                            <Lock className="h-3.5 w-3.5 text-white/90" />
                          ) : active ? (
                            <Check className="h-4 w-4 text-white" strokeWidth={3} />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5 text-white" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[10px] font-extrabold truncate" style={{color: rar.color}}>
                            {rar.label}
                          </div>
                          <div className="text-[10.5px] font-bold text-[var(--text-primary)] truncate">
                            {owned
                              ? active
                                ? 'فعال'
                                : 'آماده فعال‌سازی'
                              : formatDigits(`قفل · ${pt.price} سکه`, num)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Font Size & Numeral System */}
            <div data-tour="appearance-typography-nums" className="space-y-4">
              <div className="space-y-2">
                <div className="text-xs font-bold text-[var(--text-secondary)]">اندازه متن</div>
                <div className="grid grid-cols-4 gap-1.5 p-1 app-control glass-inset">
                  {(
                    [
                      {id: 'sm', label: 'کوچک'},
                      {id: 'md', label: 'متوسط'},
                      {id: 'lg', label: 'بزرگ'},
                      {id: 'xl', label: 'خیلی بزرگ'},
                    ] as Array<{id: FontSizeLevel; label: string}>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateSetting('fontSize', opt.id)}
                      className={`min-h-[38px] px-1.5 text-xs font-bold app-control whitespace-nowrap cursor-pointer transition-all ${
                        settings.fontSize === opt.id
                          ? 'btn-accent-grad'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-[var(--text-secondary)]">نمایش اعداد</div>
                <div className="grid grid-cols-2 gap-1.5 p-1 app-control glass-inset">
                  <button
                    type="button"
                    onClick={() => updateSetting('numeralSystem', 'fa')}
                    className={`min-h-[40px] px-2 text-xs font-bold app-control cursor-pointer transition-all ${
                      settings.numeralSystem === 'fa'
                        ? 'btn-accent-grad'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    فارسی (۱۲۳)
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSetting('numeralSystem', 'en')}
                    className={`min-h-[40px] px-2 text-xs font-bold app-control cursor-pointer transition-all ${
                      settings.numeralSystem === 'en'
                        ? 'btn-accent-grad'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    انگلیسی (123)
                  </button>
                </div>
              </div>

            {/* Display, Sound & Haptics Toggles */}
            <div className="space-y-3.5 pt-3 border-t border-[var(--border-subtle)]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[var(--text-primary)]">
                    حالت تمام‌صفحه (فول‌اسکرین)
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    پوشش یکپارچه نمایشگر زیر نوار وضعیت و اطراف بریدگی دوربین (Edge-to-Edge)
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.fullscreen !== false}
                  onChange={(v) => {
                    updateSetting('fullscreen', v);
                    void applyNativeFullscreen(v);
                  }}
                  ariaLabel="حالت تمام‌صفحه"
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[var(--text-primary)]">
                    صدای لطیف تیک زدن کارها
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    پخش صدای کوتاه هنگام تکمیل کارها و یادآوری‌ها
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.soundEnabled}
                  onChange={(v) => updateSetting('soundEnabled', v)}
                  ariaLabel="صدای لطیف تیک زدن"
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[var(--text-primary)]">
                    لرزش لمسی (Haptic)
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    بازخورد لرزشی ظریف در دستگاه‌های پشتیبانی‌کننده
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.hapticsEnabled}
                  onChange={(v) => updateSetting('hapticsEnabled', v)}
                  ariaLabel="لرزش لمسی"
                />
              </div>
            </div>
            </div>

            {/* Interactive Live Spotlight Tour Replay */}
            <div
              data-tour="settings-replay-tour"
              className="p-3.5 app-control glass-inset flex items-center justify-between gap-3 pt-3 border-t border-[var(--border-subtle)]"
            >
              <div className="flex items-center gap-2 min-w-0">
                <BookOpen className="h-4 w-4 text-[var(--accent)] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
                    راهنمای زنده و قدم‌به‌قدم
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate">
                    مرور تعاملی بخش‌های مختلف برنامه
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="min-h-[38px] px-3 app-control btn-accent-grad text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
              >
                شروع مجدد
              </button>
            </div>
          </SettingsAccordionCard>
        )}

        {/* SECTION 5: DATA, BACKUP, RESTORE & APP LOCK SECURITY */}
        {isVisible('data_backup') && (
          <SettingsAccordionCard
            id="data_backup"
            activeSection={openAccordion}
            onOpen={handleOpenSection}
            onBack={handleCloseSection}
            icon={<Database className="h-4.5 w-4.5" />}
            title="داده‌ها، بکاپ و بازیابی"
            dataTour="settings-backup"
          >
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              تمام اطلاعات شما ۱۰۰٪ روی دستگاه خودتان ذخیره می‌شود. برای انتقال به گوشی جدید یا نگهداری امن‌تر، بکاپ خودکار روزانه و خروجی JSON در دسترس است.
            </p>

            {/* Silent Daily Automatic Backup Toggle & Status */}
            <div className="p-3.5 app-control glass-inset space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
                    پشتیبان‌گیری خودکار روزانه (بی‌صدا)
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    روزی یک‌بار به صورت خودکار در مسیر{' '}
                    <span dir="ltr" className="font-bold text-[var(--text-secondary)]">
                      Download/Roozdar-Backups/
                    </span>{' '}
                    ذخیره می‌شود.
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.autoDailyBackup !== false}
                  onChange={(v) => updateSetting('autoDailyBackup', v)}
                  ariaLabel="پشتیبان‌گیری خودکار روزانه"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] text-[11px]">
                <span className="text-[var(--text-muted)]">
                  آخرین بکاپ خودکار:{' '}
                  <strong className="text-[var(--text-primary)] tabular-nums">
                    {formatAutoBackupTimestamp(settings.lastAutoBackupAt, num) ?? 'هنوز ثبت نشده'}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => void onManualBackupNow()}
                  className="text-[11px] font-extrabold text-[var(--accent)] hover:underline cursor-pointer shrink-0"
                >
                  بکاپ فوری
                </button>
              </div>
            </div>

            {/* Security guarantee: API keys are never exported */}
            <div className="flex items-start gap-2.5 p-3 app-control glass-inset border border-emerald-500/25">
              <Shield className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-extrabold text-[var(--text-primary)]">
                  محافظت خودکار از کلیدهای محرمانه API
                </div>
                <div className="text-[10.5px] text-[var(--text-muted)] leading-relaxed">
                  برای امنیت کامل، کلیدهای API مربی هوشمند هرگز در خروجی بکاپ ذخیره نمی‌شوند؛ اما کل اطلاعات برنامه، یادداشت‌های صوتی و گفتگوهای مربی به‌صورت ۱۰۰٪ منتقل و کلیدهای فعلی دستگاه مقصد حفظ می‌شوند.
                </div>
              </div>
            </div>

            <div data-tour="backup-export-import" className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => void handleExportJson()}
                className="min-h-[44px] px-2 app-control btn-accent-grad text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>خروجی فایل</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyBackupJson()}
                className="min-h-[44px] px-2 app-control glass-inset text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent)] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Copy className="h-3.5 w-3.5 shrink-0" />
                <span>کپی JSON</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-2 app-control glass-inset text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent)] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Upload className="h-3.5 w-3.5 shrink-0" />
                <span>انتخاب فایل</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json,*/*"
                onChange={handleSelectImportFile}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => {
                  setPasteJsonText('');
                  setPasteModalOpen(true);
                }}
                className="min-h-[44px] px-2 app-control glass-inset text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent)] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <FileText className="h-3.5 w-3.5 shrink-0" />
                <span>جای‌گذاری متن JSON</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setClearStep(1);
                  setClearConfirmText('');
                }}
                className="col-span-2 sm:col-span-2 min-h-[44px] px-2 app-control text-xs font-bold text-rose-600 dark:text-rose-400 border border-rose-500/35 hover:bg-rose-500/12 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" />
                <span>پاکسازی کل داده‌ها</span>
              </button>
            </div>

            {/* Security & App Lock Subsection (Preserved in Full) */}
            <div data-tour="backup-app-lock" className="pt-3.5 border-t border-[var(--border-subtle)] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Shield className="h-4 w-4 text-[var(--accent)] shrink-0" />
                  <div className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
                    قفل امنیتی و حریم خصوصی (۱۰۰٪ آفلاین)
                  </div>
                </div>
                <span
                  className="text-xs font-extrabold shrink-0"
                  style={{
                    color: settings.appLock.enabled ? '#10b981' : 'var(--text-muted)',
                  }}
                >
                  {settings.appLock.enabled ? 'فعال' : 'غیرفعال'}
                </span>
              </div>

              <p className="text-xs text-[var(--text-muted)]">
                {settings.appLock.enabled
                  ? 'قفل برنامه با رمز هش‌شده و بازیابی آفلاین فعال است.'
                  : 'محافظت از نوشته‌ها و تاریخچه با پین یا رمز عبور.'}
              </p>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={openLockSetup}
                  className="min-h-[40px] px-3.5 app-control btn-accent-grad text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Lock className="h-4 w-4" />
                  <span>
                    {settings.appLock.enabled ? 'تغییر رمز و بازیابی' : 'فعال‌سازی قفل برنامه'}
                  </span>
                </button>

                {settings.appLock.enabled && (
                  <>
                    <button
                      type="button"
                      onClick={onLockNow}
                      className="min-h-[40px] px-3 app-control glass-inset text-xs font-bold text-[var(--text-primary)] cursor-pointer"
                    >
                      قفل کردن همین حالا
                    </button>
                    <button
                      type="button"
                      onClick={handleDisableAppLock}
                      className="min-h-[40px] px-3 app-control text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                    >
                      حذف قفل
                    </button>
                  </>
                )}
              </div>

              {settings.appLock.enabled && (
                <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                  <div className="text-xs font-bold text-[var(--text-secondary)]">
                    زمان قفل خودکار
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 app-control glass-inset">
                    {(
                      [
                        {val: 0, label: 'فوری پس از خروج'},
                        {val: 1, label: 'بعد از ۱ دقیقه'},
                        {val: 5, label: 'بعد از ۵ دقیقه'},
                        {val: -1, label: 'فقط ورود مجدد'},
                      ] as Array<{val: AutoLockOption; label: string}>
                    ).map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() =>
                          updateSetting('appLock', {
                            ...settings.appLock,
                            autoLockMinutes: opt.val,
                          })
                        }
                        className={`min-h-[38px] px-1.5 text-[11px] font-bold app-control whitespace-nowrap cursor-pointer transition-all ${
                          settings.appLock.autoLockMinutes === opt.val
                            ? 'btn-accent-grad'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {formatDigits(opt.label, num)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </SettingsAccordionCard>
        )}

        {/* DISTINCT CONTACT US & APP VERSION FOOTER IN SETTINGS INDEX */}
        {openAccordion === null && (
          <div className="space-y-2.5 pt-1">
            <section className="app-card p-4 border border-[var(--accent)]/35 bg-gradient-to-br from-[var(--accent-soft)]/55 via-transparent to-transparent space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="h-9 w-9 rounded-xl btn-accent-grad flex items-center justify-center text-white shadow-md shrink-0">
                  <MessageCircle className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-[var(--text-primary)]">
                    ارتباط با ما
                  </h3>
                  <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
                    برای پیگیری آپدیت‌های جدید، ارسال پیشنهاد یا دریافت پشتیبانی، از کانال‌های تلگرام، ایتا و روبیکای روزدار با ما در ارتباط باشید.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <a
                  href={TELEGRAM_CHANNEL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-2.5 app-control btn-accent-grad text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <TelegramIcon className="h-4 w-4 shrink-0" />
                  <span>تلگرام</span>
                </a>

                <a
                  href={EITAA_CHANNEL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-2.5 app-control bg-gradient-to-l from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/20 hover:brightness-105 transition text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <EitaaIcon className="h-4 w-4 shrink-0" />
                  <span>ایتا</span>
                </a>

                <a
                  href={RUBIKA_CHANNEL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-2.5 app-control bg-gradient-to-l from-violet-600 via-purple-600 to-fuchsia-600 text-white shadow-md shadow-purple-500/20 hover:brightness-105 transition text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap isolate"
                >
                  <img
                    src={rubikaIconUrl}
                    alt=""
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 object-contain invert mix-blend-screen"
                  />
                  <span>روبیکا</span>
                </a>
              </div>
            </section>

            <div className="text-center pt-1 pb-2 text-[11px] font-bold text-[var(--text-muted)] tabular-nums">
              {formatDigits('روزدار . نسخه 2.2.2', num)}
            </div>
          </div>
        )}
      </div>

      {typeof document !== 'undefined' &&
        createPortal(
          <>
            {/* APP LOCK SETUP MODAL */}
            <AnimatePresence>
              {lockModalOpen && (
                <motion.div
                  initial={{opacity: 0}}
                  animate={{opacity: 1}}
                  exit={{opacity: 0}}
                  className="fixed keyboard-safe-overlay z-[70] bg-black/65 flex items-end sm:items-center justify-center p-4"
                  onClick={() => setLockModalOpen(false)}
                >
            <motion.form
              initial={{opacity: 0, y: 24, scale: 0.96}}
              animate={{opacity: 1, y: 0, scale: 1}}
              exit={{opacity: 0, y: 20, scale: 0.96}}
              transition={{type: 'spring', stiffness: 380, damping: 30}}
              onSubmit={handleSaveAppLock}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[90dvh] overflow-y-auto app-card-strong rounded-3xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                  تنظیم قفل و بازیابی ۱۰۰٪ آفلاین
                </h3>
                <button
                  type="button"
                  onClick={() => setLockModalOpen(false)}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center app-control text-[var(--text-muted)] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1 p-1 app-control glass-inset">
                {(
                  [
                    {id: 'pin4', label: 'پین ۴ رقمی'},
                    {id: 'pin6', label: 'پین ۶ رقمی'},
                    {id: 'password', label: 'رمز متنی'},
                  ] as Array<{id: LockType; label: string}>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setLockType(opt.id);
                      setSecretInput('');
                      setSecretConfirm('');
                      setLockError('');
                    }}
                    className={`min-h-[38px] text-xs font-bold app-control cursor-pointer transition-all ${
                      lockType === opt.id ? 'btn-accent-grad' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="space-y-2.5">
                <input
                  type="password"
                  inputMode={lockType === 'password' ? 'text' : 'numeric'}
                  maxLength={lockType === 'pin4' ? 4 : lockType === 'pin6' ? 6 : 64}
                  value={secretInput}
                  onChange={(e) => {
                    setSecretInput(e.target.value);
                    setLockError('');
                  }}
                  placeholder={
                    lockType === 'pin4'
                      ? 'پین ۴ رقمی (مثلاً 1234)'
                      : lockType === 'pin6'
                      ? 'پین ۶ رقمی'
                      : 'رمز عبور متنی (حداقل ۴ کاراکتر)'
                  }
                  className="w-full min-h-[44px] px-3.5 app-control glass-inset text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
                <input
                  type="password"
                  inputMode={lockType === 'password' ? 'text' : 'numeric'}
                  maxLength={lockType === 'pin4' ? 4 : lockType === 'pin6' ? 6 : 64}
                  value={secretConfirm}
                  onChange={(e) => {
                    setSecretConfirm(e.target.value);
                    setLockError('');
                  }}
                  placeholder="تکرار رمز عبور"
                  className="w-full min-h-[44px] px-3.5 app-control glass-inset text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
                <div className="text-xs font-bold text-[var(--text-primary)]">
                  ۱. سوال امنیتی (برای بازیابی آفلاین)
                </div>
                <input
                  type="text"
                  value={secQuestion}
                  onChange={(e) => setSecQuestion(e.target.value)}
                  placeholder="مثلاً: نام اولین معلم من چه بود؟"
                  className="w-full min-h-[42px] px-3.5 app-control glass-inset text-xs sm:text-sm text-[var(--text-primary)]"
                />
                <input
                  type="text"
                  value={secAnswer}
                  onChange={(e) => setSecAnswer(e.target.value)}
                  placeholder="پاسخ سوال امنیتی"
                  className="w-full min-h-[42px] px-3.5 app-control glass-inset text-xs sm:text-sm text-[var(--text-primary)]"
                />
              </div>

              <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                <div className="text-xs font-bold text-[var(--text-primary)]">
                  ۲. کد بازیابی یکتا (حتماً یادداشت کنید)
                </div>
                <div className="flex items-center gap-2">
                  <div
                    dir="ltr"
                    className="flex-1 min-h-[42px] px-3 flex items-center justify-center app-control glass-inset text-sm font-black text-[var(--accent)] select-all tracking-wider"
                  >
                    {generatedKey}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(generatedKey).catch(() => {});
                      setKeyCopied(true);
                    }}
                    className="min-h-[42px] px-3 app-control glass-inset text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    {keyCopied ? (
                      <Check className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    <span>{keyCopied ? 'کپی شد' : 'کپی'}</span>
                  </button>
                </div>
              </div>

              {lockError && <p className="text-xs font-bold text-rose-500">{lockError}</p>}

              <button
                type="submit"
                className="w-full min-h-[46px] app-control btn-accent-grad font-extrabold text-sm cursor-pointer"
              >
                ذخیره و فعال‌سازی قفل
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* IMPORT BACKUP PREVIEW MODAL */}
      <AnimatePresence>
        {importPreview?.payload && importPreview.summary && (
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            className="fixed inset-0 z-[70] bg-black/65 flex items-end sm:items-center justify-center p-4 keyboard-safe-overlay"
            onClick={() => setImportPreview(null)}
          >
            <motion.div
              initial={{opacity: 0, y: 24, scale: 0.96}}
              animate={{opacity: 1, y: 0, scale: 1}}
              exit={{opacity: 0, y: 20, scale: 0.96}}
              transition={{type: 'spring', stiffness: 380, damping: 30}}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md app-card-strong rounded-3xl p-5 space-y-4 keyboard-safe-sheet"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                  پیش‌نمایش فایل پشتیبان
                </h3>
                <button
                  type="button"
                  onClick={() => setImportPreview(null)}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center app-control text-[var(--text-muted)] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                <span>
                  نسخه بکاپ: <strong className="text-[var(--text-primary)] tabular-nums">V{formatDigits(importPreview.payload.version ?? 1, num)}</strong>
                </span>
                {importPreview.summary.jalaliDate && (
                  <span className="tabular-nums">
                    تاریخ ثبت: <strong className="text-[var(--text-primary)]">{formatDigits(importPreview.summary.jalaliDate, num)}</strong>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-center">
                <div className="p-2.5 app-control glass-inset">
                  <div className="text-lg font-black text-[var(--accent)] tabular-nums">
                    {formatDigits(importPreview.summary.daysCount, num)}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">روز ثبت‌شده</div>
                </div>
                <div className="p-2.5 app-control glass-inset">
                  <div className="text-lg font-black text-[var(--accent)] tabular-nums">
                    {formatDigits(importPreview.summary.tasksCount, num)}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">مجموع کارها</div>
                </div>
                <div className="p-2.5 app-control glass-inset">
                  <div className="text-lg font-black text-[var(--text-primary)] tabular-nums">
                    {formatDigits(importPreview.summary.routinesCount, num)}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">روتین</div>
                </div>
                <div className="p-2.5 app-control glass-inset">
                  <div className="text-lg font-black text-[var(--text-primary)] tabular-nums">
                    {formatDigits(importPreview.summary.goalsCount ?? 0, num)}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">هدف</div>
                </div>
                <div className="p-2.5 app-control glass-inset">
                  <div className="text-lg font-black text-[var(--text-primary)] tabular-nums">
                    {formatDigits(importPreview.summary.habitsCount ?? 0, num)}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">عادت</div>
                </div>
                <div className="p-2.5 app-control glass-inset">
                  <div className="text-lg font-black text-[var(--text-primary)] tabular-nums">
                    {formatDigits(importPreview.summary.skillsCount, num)}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">مهارت</div>
                </div>
                <div className="p-2.5 app-control glass-inset">
                  <div className="text-lg font-black text-[var(--text-primary)] tabular-nums">
                    {formatDigits(importPreview.summary.reflectionsCount, num)}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">گزارش شبانه</div>
                </div>
                <div className="p-2.5 app-control glass-inset">
                  <div className="text-lg font-black text-[var(--text-primary)] tabular-nums">
                    {formatDigits(importPreview.summary.focusSessionsCount, num)}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">جلسه تمرکز</div>
                </div>
                <div className="p-2.5 app-control glass-inset">
                  <div className="text-lg font-black text-[var(--text-primary)] tabular-nums">
                    {formatDigits(importPreview.summary.defeatedBossesCount ?? 0, num)}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">باس شکست‌خورده</div>
                </div>
                <div className="p-2.5 app-control glass-inset">
                  <div className="text-lg font-black text-[var(--text-primary)] tabular-nums">
                    {formatDigits(importPreview.summary.voiceNotesCount ?? 0, num)}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">یادداشت صوتی</div>
                </div>
                <div className="p-2.5 app-control glass-inset col-span-2 sm:col-span-2">
                  <div className="text-lg font-black text-[var(--text-primary)] tabular-nums">
                    {formatDigits(importPreview.summary.aiConversationsCount ?? 0, num)}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">گفتگوی مربی هوشمند</div>
                </div>
              </div>

              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                نحوه بازگردانی اطلاعات را انتخاب کنید (کلیدهای API فعلی دستگاه حفظ می‌شوند):
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onImportBackup(importPreview.payload!, 'merge');
                    setImportPreview(null);
                  }}
                  className="min-h-[44px] px-3 app-control btn-accent-grad font-bold text-xs sm:text-sm cursor-pointer"
                >
                  ادغام با اطلاعات فعلی
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onImportBackup(importPreview.payload!, 'replace');
                    setImportPreview(null);
                  }}
                  className="min-h-[44px] px-3 app-control font-bold text-xs sm:text-sm border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/12 cursor-pointer"
                >
                  جایگزینی کامل
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PASTE JSON BACKUP MODAL */}
      <AnimatePresence>
        {pasteModalOpen && (
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            className="fixed inset-0 z-[70] bg-black/65 flex items-end sm:items-center justify-center p-4 keyboard-safe-overlay"
            onClick={() => setPasteModalOpen(false)}
          >
            <motion.div
              initial={{opacity: 0, y: 24, scale: 0.96}}
              animate={{opacity: 1, y: 0, scale: 1}}
              exit={{opacity: 0, y: 20, scale: 0.96}}
              transition={{type: 'spring', stiffness: 380, damping: 30}}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md app-card-strong rounded-3xl p-5 space-y-3.5 keyboard-safe-sheet"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                  بازیابی از متن JSON
                </h3>
                <button
                  type="button"
                  onClick={() => setPasteModalOpen(false)}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center app-control text-[var(--text-muted)] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                اگر متن بکاپ را قبلاً با «کپی JSON» ذخیره کرده‌اید، آن را در کادر زیر جای‌گذاری (Paste) کنید:
              </p>
              <textarea
                dir="ltr"
                rows={7}
                value={pasteJsonText}
                onChange={(e) => setPasteJsonText(e.target.value)}
                placeholder='{"version": 4, ...}'
                className="w-full p-3 app-control glass-inset text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] resize-none"
                autoFocus
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPasteModalOpen(false)}
                  className="flex-1 min-h-[44px] app-control glass-inset text-xs font-bold text-[var(--text-primary)] cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  onClick={handlePasteImportSubmit}
                  className="flex-1 min-h-[44px] app-control btn-accent-grad text-xs font-extrabold cursor-pointer"
                >
                  بررسی و پیش‌نمایش
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* TWO-STEP CLEAR ALL DATA CONFIRMATION MODAL */}
      <AnimatePresence>
        {clearStep > 0 && (
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            className="fixed inset-0 z-[70] bg-black/65 flex items-end sm:items-center justify-center p-4 keyboard-safe-overlay"
            onClick={() => setClearStep(0)}
          >
            <motion.div
              initial={{opacity: 0, y: 24, scale: 0.96}}
              animate={{opacity: 1, y: 0, scale: 1}}
              exit={{opacity: 0, y: 20, scale: 0.96}}
              transition={{type: 'spring', stiffness: 380, damping: 30}}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md app-card-strong rounded-3xl p-5 space-y-4 keyboard-safe-sheet"
            >
              <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
                <AlertTriangle className="h-5 w-5 shrink-0" />
                <h3 className="text-base font-extrabold">
                  {clearStep === 1 ? 'تایید مرحله اول — پاکسازی کل داده‌ها' : 'تایید نهایی پاکسازی'}
                </h3>
              </div>

              {clearStep === 1 ? (
                <>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                    این کار تمام تاریخچه روزها، کارها، گزارش‌های شبانه، روتین‌ها و تنظیمات شما را به صورت دائمی حذف می‌کند و قابل بازگشت نیست. پیشنهاد می‌شود قبل از ادامه خروجی JSON بگیرید.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setClearStep(0)}
                      className="flex-1 min-h-[44px] app-control glass-inset text-xs font-bold text-[var(--text-primary)] cursor-pointer"
                    >
                      انصراف
                    </button>
                    <button
                      type="button"
                      onClick={() => setClearStep(2)}
                      className="flex-1 min-h-[44px] app-control bg-rose-600 text-white text-xs font-bold cursor-pointer"
                    >
                      ادامه به مرحله نهایی
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                    برای تایید قطعی، کلمه <strong>حذف</strong> را در کادر زیر بنویسید:
                  </p>
                  <input
                    type="text"
                    value={clearConfirmText}
                    onChange={(e) => setClearConfirmText(e.target.value)}
                    placeholder="حذف"
                    className="w-full min-h-[44px] px-3.5 app-control border border-rose-500/40 glass-inset text-sm text-[var(--text-primary)]"
                    autoFocus
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setClearStep(0)}
                      className="flex-1 min-h-[44px] app-control glass-inset text-xs font-bold text-[var(--text-primary)] cursor-pointer"
                    >
                      انصراف
                    </button>
                    <button
                      type="button"
                      disabled={clearConfirmText.trim() !== 'حذف'}
                      onClick={() => {
                        onClearAllData();
                        setClearStep(0);
                      }}
                      className="flex-1 min-h-[44px] app-control bg-rose-600 text-white text-xs font-bold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      پاکسازی کامل
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
          </>,
          document.body
        )}
    </div>
  );
});

SettingsPage.displayName = 'SettingsPage';
