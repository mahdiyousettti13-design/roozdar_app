import React, {useState} from 'react';
import {motion} from 'motion/react';
import {ArrowRight, Delete, KeyRound, Lock, ShieldCheck, ShieldQuestion} from 'lucide-react';
import {AppLockConfig, LockType, NumeralSystem} from '../types';
import {generateRecoveryKey, generateSalt, hashSecret, verifySecret} from '../lib/crypto';
import {formatDigits} from '../lib/jalali';

interface AppLockScreenProps {
  lockConfig: AppLockConfig;
  numeralSystem: NumeralSystem;
  onUnlock: () => void;
  onResetLock: (newConfig: AppLockConfig) => void;
}

type LockView = 'unlock' | 'recover-choice' | 'recover-question' | 'recover-key' | 'set-new-pin';

export const AppLockScreen: React.FC<AppLockScreenProps> = ({
  lockConfig,
  numeralSystem,
  onUnlock,
  onResetLock,
}) => {
  const [view, setView] = useState<LockView>('unlock');
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);

  // Recovery states
  const [answerInput, setAnswerInput] = useState('');
  const [recoveryKeyInput, setRecoveryKeyInput] = useState('');
  const [newLockType, setNewLockType] = useState<LockType>(lockConfig.lockType);
  const [newSecret, setNewSecret] = useState('');
  const [newSecretConfirm, setNewSecretConfirm] = useState('');
  const [freshRecoveryKey, setFreshRecoveryKey] = useState<string | null>(null);

  const isPin = lockConfig.lockType === 'pin4' || lockConfig.lockType === 'pin6';
  const pinLen = lockConfig.lockType === 'pin6' ? 6 : 4;

  const triggerError = (msg: string) => {
    setError(msg);
    setShake(true);
    setTimeout(() => setShake(false), 400);
  };

  const tryUnlock = async (candidate: string) => {
    const ok = await verifySecret(
      candidate,
      lockConfig.salt,
      lockConfig.passwordHash,
      lockConfig.lockType === 'password'
    );
    if (ok) {
      setError('');
      setInput('');
      onUnlock();
    } else {
      triggerError('رمز واردشده نادرست است.');
      if (isPin) setInput('');
    }
  };

  const handleDigitPress = (digit: string) => {
    if (input.length >= pinLen) return;
    const next = input + digit;
    setInput(next);
    setError('');
    if (next.length === pinLen) {
      void tryUnlock(next);
    }
  };

  const handleBackspace = () => {
    setInput((prev) => prev.slice(0, -1));
    setError('');
  };

  const handleVerifyAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!answerInput.trim()) return;
    const ok = await verifySecret(
      answerInput,
      lockConfig.salt,
      lockConfig.securityAnswerHash,
      false
    );
    if (ok) {
      setError('');
      setView('set-new-pin');
    } else {
      triggerError('پاسخ سوال امنیتی صحیح نیست.');
    }
  };

  const handleVerifyKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = recoveryKeyInput.trim().toUpperCase();
    if (!cleaned) return;
    const ok = await verifySecret(cleaned, lockConfig.salt, lockConfig.recoveryKeyHash, false);
    if (ok) {
      setError('');
      setView('set-new-pin');
    } else {
      triggerError('کد بازیابی واردشده معتبر نیست.');
    }
  };

  const handleSaveNewSecret = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newLockType === 'pin4' && !/^\d{4}$/.test(newSecret)) {
      triggerError('پین ۴ رقمی باید دقیقاً ۴ عدد باشد.');
      return;
    }
    if (newLockType === 'pin6' && !/^\d{6}$/.test(newSecret)) {
      triggerError('پین ۶ رقمی باید دقیقاً ۶ عدد باشد.');
      return;
    }
    if (newLockType === 'password' && newSecret.trim().length < 4) {
      triggerError('رمز عبور باید حداقل ۴ کاراکتر باشد.');
      return;
    }
    if (newSecret !== newSecretConfirm) {
      triggerError('تکرار رمز عبور مطابقت ندارد.');
      return;
    }

    const newSalt = generateSalt();
    const newRecovery = generateRecoveryKey();
    const passwordHash = await hashSecret(newSecret, newSalt, newLockType === 'password');
    const recoveryKeyHash = await hashSecret(newRecovery, newSalt, false);

    // Keep existing security question if user recovered via key, otherwise preserve hash re-salted isn't possible without plain answer;
    // Actually if they just entered answerInput we can re-hash it cleanly!
    let securityAnswerHash = lockConfig.securityAnswerHash;
    let saltToUse = newSalt;
    if (answerInput.trim()) {
      securityAnswerHash = await hashSecret(answerInput, newSalt, false);
    } else {
      // Keep original salt so existing security question answer stays valid
      saltToUse = lockConfig.salt;
    }

    const finalPasswordHash = await hashSecret(newSecret, saltToUse, newLockType === 'password');
    const finalRecoveryHash = await hashSecret(newRecovery, saltToUse, false);

    onResetLock({
      ...lockConfig,
      enabled: true,
      lockType: newLockType,
      salt: saltToUse,
      passwordHash: finalPasswordHash || passwordHash,
      securityAnswerHash,
      recoveryKeyHash: finalRecoveryHash || recoveryKeyHash,
    });
    setFreshRecoveryKey(newRecovery);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-canvas)]/96 p-5 overflow-y-auto">
      <motion.div
        animate={shake ? {x: [0, -10, 10, -8, 8, 0]} : {x: 0}}
        transition={{duration: 0.35}}
        className="w-full max-w-sm space-y-6"
      >
        {view === 'unlock' && (
          <div className="app-card-strong rounded-3xl p-6 sm:p-7 space-y-6 text-center">
            <div
              className="mx-auto h-16 w-16 rounded-2xl flex items-center justify-center btn-accent-grad"
            >
              <Lock className="h-7 w-7" />
            </div>

            <div className="space-y-1">
              <h1 className="text-xl font-extrabold text-[var(--text-primary)]">برنامه قفل است</h1>
              <p className="text-xs text-[var(--text-muted)]">
                {isPin
                  ? formatDigits(`پین ${pinLen} رقمی خود را وارد کنید`, numeralSystem)
                  : 'رمز عبور خود را برای ورود وارد کنید'}
              </p>
            </div>

            {isPin ? (
              <div className="space-y-6">
                {/* PIN Dots */}
                <div className="flex items-center justify-center gap-3.5" dir="ltr">
                  {Array.from({length: pinLen}).map((_, idx) => {
                    const filled = idx < input.length;
                    return (
                      <div
                        key={idx}
                        className="h-3.5 w-3.5 rounded-full transition-all duration-150"
                        style={{
                          background: filled ? 'var(--accent-grad)' : 'transparent',
                          border: `2px solid ${filled ? 'var(--accent)' : 'var(--border-strong)'}`,
                          transform: filled ? 'scale(1.2)' : 'scale(1)',
                          boxShadow: filled ? '0 0 12px var(--accent-glow)' : 'none',
                        }}
                      />
                    );
                  })}
                </div>

                {error && <p className="text-xs font-semibold text-rose-500">{error}</p>}

                {/* Persian Touch Keypad */}
                <div className="grid grid-cols-3 gap-2.5" dir="ltr">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                    <motion.button
                      key={d}
                      type="button"
                      whileTap={{scale: 0.9}}
                      onClick={() => handleDigitPress(d)}
                      className="min-h-[54px] app-control glass-inset hover:bg-[var(--accent-soft)] text-lg font-extrabold text-[var(--text-primary)] tabular-nums transition-colors cursor-pointer"
                    >
                      {formatDigits(d, numeralSystem)}
                    </motion.button>
                  ))}
                  <div />
                  <motion.button
                    type="button"
                    whileTap={{scale: 0.9}}
                    onClick={() => handleDigitPress('0')}
                    className="min-h-[54px] app-control glass-inset hover:bg-[var(--accent-soft)] text-lg font-extrabold text-[var(--text-primary)] tabular-nums transition-colors cursor-pointer"
                  >
                    {formatDigits('0', numeralSystem)}
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{scale: 0.9}}
                    onClick={handleBackspace}
                    aria-label="پاک کردن رقم آخر"
                    className="min-h-[54px] app-control glass-inset hover:bg-rose-500/15 flex items-center justify-center text-[var(--text-secondary)] transition-colors cursor-pointer"
                  >
                    <Delete className="h-5 w-5" />
                  </motion.button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void tryUnlock(input);
                }}
                className="space-y-3 text-right"
              >
                <input
                  type="password"
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    setError('');
                  }}
                  placeholder="رمز عبور را وارد کنید..."
                  className="w-full min-h-[46px] px-4 app-control glass-inset text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  autoFocus
                />
                {error && <p className="text-xs font-semibold text-rose-500">{error}</p>}
                <button
                  type="submit"
                  className="w-full min-h-[46px] app-control btn-accent-grad font-bold text-sm cursor-pointer"
                >
                  ورود به برنامه
                </button>
              </form>
            )}

            <button
              type="button"
              onClick={() => {
                setError('');
                setView('recover-choice');
              }}
              className="text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
            >
              رمز عبور را فراموش کرده‌ام (بازیابی آفلاین)
            </button>
          </div>
        )}

        {view === 'recover-choice' && (
          <div className="app-card p-6 space-y-4 shadow-lg">
            <button
              type="button"
              onClick={() => setView('unlock')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ArrowRight className="h-4 w-4" />
              <span>بازگشت</span>
            </button>
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[var(--text-primary)]">بازیابی آفلاین رمز عبور</h2>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                یکی از دو روش بازیابی آفلاین که هنگام ساخت رمز ثبت کرده‌اید را انتخاب کنید:
              </p>
            </div>
            <div className="space-y-2.5">
              {lockConfig.securityQuestion && (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setView('recover-question');
                  }}
                  className="w-full min-h-[54px] px-4 py-3 app-control border border-[var(--border-strong)] bg-[var(--bg-surface-muted)] hover:border-[var(--accent)] flex items-center gap-3 text-right cursor-pointer"
                >
                  <ShieldQuestion className="h-5 w-5 text-[var(--accent)] shrink-0" />
                  <div>
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      پاسخ به سوال امنیتی
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">
                      تایید هویت با سوالی که خودتان تعریف کردید
                    </div>
                  </div>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setView('recover-key');
                }}
                className="w-full min-h-[54px] px-4 py-3 app-control border border-[var(--border-strong)] bg-[var(--bg-surface-muted)] hover:border-[var(--accent)] flex items-center gap-3 text-right cursor-pointer"
              >
                <KeyRound className="h-5 w-5 text-[var(--accent)] shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    استفاده از کد بازیابی یکتا
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    کد بازیابی با فرمت RZNG-XXXX-XXXX-XXXX
                  </div>
                </div>
              </button>
            </div>
          </div>
        )}

        {view === 'recover-question' && (
          <form onSubmit={handleVerifyAnswer} className="app-card p-6 space-y-4 shadow-lg">
            <button
              type="button"
              onClick={() => setView('recover-choice')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ArrowRight className="h-4 w-4" />
              <span>بازگشت</span>
            </button>
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-[var(--text-primary)]">سوال امنیتی شما</h2>
              <p className="text-sm font-medium text-[var(--accent)] bg-[var(--accent-soft)] p-3 app-control">
                {lockConfig.securityQuestion}
              </p>
            </div>
            <input
              type="text"
              value={answerInput}
              onChange={(e) => {
                setAnswerInput(e.target.value);
                setError('');
              }}
              placeholder="پاسخ امنیتی را وارد کنید..."
              className="w-full min-h-[44px] px-3.5 app-control border border-[var(--border-strong)] bg-[var(--bg-surface-muted)] text-sm text-[var(--text-primary)]"
              autoFocus
            />
            {error && <p className="text-xs font-medium text-rose-500">{error}</p>}
            <button
              type="submit"
              className="w-full min-h-[44px] app-control font-semibold text-sm cursor-pointer"
              style={{backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)'}}
            >
              بررسی پاسخ
            </button>
          </form>
        )}

        {view === 'recover-key' && (
          <form onSubmit={handleVerifyKey} className="app-card p-6 space-y-4 shadow-lg">
            <button
              type="button"
              onClick={() => setView('recover-choice')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ArrowRight className="h-4 w-4" />
              <span>بازگشت</span>
            </button>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-[var(--text-primary)]">کد بازیابی یکتا</h2>
              <p className="text-xs text-[var(--text-muted)]">
                کد بازیابی که هنگام فعال‌سازی قفل ذخیره کرده‌اید را وارد کنید:
              </p>
            </div>
            <input
              type="text"
              value={recoveryKeyInput}
              onChange={(e) => {
                setRecoveryKeyInput(e.target.value);
                setError('');
              }}
              placeholder="RZNG-XXXX-XXXX-XXXX"
              dir="ltr"
              className="w-full min-h-[44px] px-3.5 app-control border border-[var(--border-strong)] bg-[var(--bg-surface-muted)] text-sm font-mono uppercase text-center text-[var(--text-primary)]"
              autoFocus
            />
            {error && <p className="text-xs font-medium text-rose-500">{error}</p>}
            <button
              type="submit"
              className="w-full min-h-[44px] app-control font-semibold text-sm cursor-pointer"
              style={{backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)'}}
            >
              تایید کد بازیابی
            </button>
          </form>
        )}

        {view === 'set-new-pin' && !freshRecoveryKey && (
          <form onSubmit={handleSaveNewSecret} className="app-card p-6 space-y-4 shadow-lg">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="h-5 w-5" />
              <h2 className="text-base font-bold">هویت تایید شد — رمز جدید بسازید</h2>
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 app-control bg-[var(--bg-surface-muted)]">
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
                    setNewLockType(opt.id);
                    setNewSecret('');
                    setNewSecretConfirm('');
                    setError('');
                  }}
                  className={`min-h-[38px] text-xs font-semibold app-control cursor-pointer ${
                    newLockType === opt.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <input
              type="password"
              inputMode={newLockType === 'password' ? 'text' : 'numeric'}
              value={newSecret}
              onChange={(e) => setNewSecret(e.target.value)}
              placeholder="رمز جدید"
              className="w-full min-h-[44px] px-3.5 app-control border border-[var(--border-strong)] bg-[var(--bg-surface-muted)] text-sm text-[var(--text-primary)]"
            />
            <input
              type="password"
              inputMode={newLockType === 'password' ? 'text' : 'numeric'}
              value={newSecretConfirm}
              onChange={(e) => setNewSecretConfirm(e.target.value)}
              placeholder="تکرار رمز جدید"
              className="w-full min-h-[44px] px-3.5 app-control border border-[var(--border-strong)] bg-[var(--bg-surface-muted)] text-sm text-[var(--text-primary)]"
            />
            {error && <p className="text-xs font-medium text-rose-500">{error}</p>}
            <button
              type="submit"
              className="w-full min-h-[44px] app-control font-semibold text-sm cursor-pointer"
              style={{backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)'}}
            >
              ذخیره رمز جدید
            </button>
          </form>
        )}

        {freshRecoveryKey && (
          <div className="app-card p-6 space-y-4 shadow-lg text-center">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              رمز جدید با موفقیت ثبت شد
            </h2>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              این کد بازیابی جدید را در جای امنی یادداشت کنید:
            </p>
            <div
              dir="ltr"
              className="p-3.5 app-control bg-[var(--bg-surface-muted)] border border-[var(--border-strong)] font-mono text-base font-bold tracking-wider text-[var(--accent)] select-all"
            >
              {freshRecoveryKey}
            </div>
            <button
              type="button"
              onClick={onUnlock}
              className="w-full min-h-[44px] app-control font-semibold text-sm cursor-pointer"
              style={{backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)'}}
            >
              یادداشت کردم — ورود به برنامه
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};
