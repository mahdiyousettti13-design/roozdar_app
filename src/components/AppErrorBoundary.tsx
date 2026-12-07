import React from 'react';
import {AlertTriangle, Check, Copy, Download, Home, RefreshCw} from 'lucide-react';
import {createBackupPayload, flushPendingWritesNow, loadInitialStateSync, loadStateFromDB} from '../lib/db';
import {copyTextToClipboard, exportManualBackupFile} from '../lib/native';
import {getTodayDateKey} from '../lib/jalali';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  backupStatus: 'idle' | 'saved' | 'copied' | 'error';
  backupLocation: string;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      backupStatus: 'idle',
      backupLocation: '',
    };
  }

  static getDerivedStateFromError(error: Error): Partial<AppErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'خطای غیرمنتظره در رندر رابط کاربری',
    };
  }

  componentDidCatch(): void {
    try {
      flushPendingWritesNow();
    } catch {
      // Safe ignore
    }
  }

  handleReload = (): void => {
    try {
      flushPendingWritesNow();
    } catch {
      // Safe ignore
    }
    window.location.reload();
  };

  handleSafeReturnHome = (): void => {
    try {
      flushPendingWritesNow();
    } catch {
      // Safe ignore
    }
    this.setState({
      hasError: false,
      errorMessage: '',
      backupStatus: 'idle',
      backupLocation: '',
    });
  };

  handleEmergencyBackup = async (): Promise<void> => {
    try {
      flushPendingWritesNow();
      let state = loadInitialStateSync();
      try {
        state = await loadStateFromDB();
      } catch {
        // Fallback to sync localStorage mirror
      }
      const payload = createBackupPayload(state);
      const todayKey = getTodayDateKey();
      const filename = `roozdar-backup-emergency-${todayKey}.json`;
      const res = await exportManualBackupFile(payload, filename);
      if (res.ok) {
        this.setState({
          backupStatus: 'saved',
          backupLocation: res.location || filename,
        });
        return;
      }
      const copied = await copyTextToClipboard(JSON.stringify(payload, null, 2));
      this.setState({
        backupStatus: copied ? 'copied' : 'error',
        backupLocation: copied ? 'در کلیپ‌بورد دستگاه کپی شد' : '',
      });
    } catch {
      this.setState({backupStatus: 'error'});
    }
  };

  handleEmergencyCopy = async (): Promise<void> => {
    try {
      flushPendingWritesNow();
      let state = loadInitialStateSync();
      try {
        state = await loadStateFromDB();
      } catch {
        // Fallback to sync localStorage mirror
      }
      const payload = createBackupPayload(state);
      const copied = await copyTextToClipboard(JSON.stringify(payload, null, 2));
      this.setState({
        backupStatus: copied ? 'copied' : 'error',
        backupLocation: copied ? 'در کلیپ‌بورد دستگاه کپی شد' : '',
      });
    } catch {
      this.setState({backupStatus: 'error'});
    }
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        dir="rtl"
        className="min-h-dvh w-full flex items-center justify-center p-4 bg-[#050b16] text-slate-100"
      >
        <div className="w-full max-w-md rounded-3xl border border-blue-500/30 bg-slate-900/95 p-6 shadow-2xl space-y-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-7 w-7 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h1 className="text-lg font-extrabold text-white">
                محافظت هوشمند از داده‌های روزدار
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                یک خطای موقت در نمایش رخ داد؛ تمام اطلاعات شما در حافظه امن دستگاه سالم است.
              </p>
            </div>
          </div>

          {this.state.errorMessage && (
            <div
              dir="ltr"
              className="rounded-2xl bg-slate-950/90 border border-slate-800 px-3.5 py-2.5 text-[11px] font-mono text-slate-400 break-words max-h-24 overflow-y-auto"
            >
              {this.state.errorMessage}
            </div>
          )}

          {this.state.backupStatus === 'saved' && (
            <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/35 px-3.5 py-2.5 text-xs font-bold text-emerald-300 flex items-center gap-2">
              <Check className="h-4 w-4 shrink-0" />
              <span>فایل بکاپ اضطراری ذخیره شد: {this.state.backupLocation}</span>
            </div>
          )}

          {this.state.backupStatus === 'copied' && (
            <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/35 px-3.5 py-2.5 text-xs font-bold text-emerald-300 flex items-center gap-2">
              <Check className="h-4 w-4 shrink-0" />
              <span>متن کامل بکاپ JSON در کلیپ‌بورد کپی شد.</span>
            </div>
          )}

          {this.state.backupStatus === 'error' && (
            <div className="rounded-2xl bg-rose-500/15 border border-rose-500/35 px-3.5 py-2.5 text-xs font-bold text-rose-300">
              خطا در خروجی فایل؛ لطفاً دکمه کپی متن بکاپ در کلیپ‌بورد را بزنید.
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={this.handleSafeReturnHome}
              className="w-full min-h-[46px] rounded-2xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Home className="h-4 w-4" />
              <span>بازگشت امن به صفحه اصلی</span>
            </button>

            <button
              type="button"
              onClick={this.handleReload}
              className="w-full min-h-[44px] rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-[0.98] text-slate-100 font-bold text-sm flex items-center justify-center gap-2 border border-slate-700 transition cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              <span>بارگذاری مجدد برنامه</span>
            </button>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={this.handleEmergencyBackup}
                className="min-h-[44px] rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 font-bold text-xs flex items-center justify-center gap-1.5 px-3 transition cursor-pointer"
              >
                <Download className="h-4 w-4 shrink-0" />
                <span>دانلود بکاپ اضطراری</span>
              </button>

              <button
                type="button"
                onClick={this.handleEmergencyCopy}
                className="min-h-[44px] rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 font-bold text-xs flex items-center justify-center gap-1.5 px-3 transition cursor-pointer"
              >
                <Copy className="h-4 w-4 shrink-0" />
                <span>کپی بکاپ در کلیپ‌بورد</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
