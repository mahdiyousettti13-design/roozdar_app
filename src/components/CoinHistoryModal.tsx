import React, {useEffect, useMemo, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Coins,
  Lock,
  ShoppingBag,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import {
  CoinTransaction,
  CoinTransactionStatus,
  NumeralSystem,
} from '../types';
import {dateKeyToJalaliKey, formatDigits, pad2} from '../lib/jalali';
import {registerBackHandler} from '../lib/native';

interface CoinHistoryModalProps {
  open: boolean;
  coins: number;
  pendingCoins: number;
  transactions: CoinTransaction[];
  numeralSystem: NumeralSystem;
  onClose: () => void;
  onOpenShop?: () => void;
}

const STATUS_META: Record<
  CoinTransactionStatus,
  {label: string; cls: string}
> = {
  pending: {
    label: 'بلوکه‌شده تا شب',
    cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30',
  },
  settled: {
    label: 'آزادشده',
    cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
  },
  spendable: {
    label: 'دریافت فوری',
    cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
  },
  spent: {
    label: 'خرج‌شده',
    cls: 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30',
  },
  reverted: {
    label: 'بازگشت تیک',
    cls: 'bg-slate-500/15 text-[var(--text-muted)] border-[var(--border-subtle)]',
  },
};

export const CoinHistoryModal: React.FC<CoinHistoryModalProps> = ({
  open,
  coins,
  pendingCoins,
  transactions,
  numeralSystem: num,
  onClose,
  onOpenShop,
}) => {
  const [filter, setFilter] = useState<'all' | 'income' | 'expense'>('all');

  useEffect(() => {
    if (!open) return;
    return registerBackHandler(() => {
      onClose();
      return true;
    });
  }, [open, onClose]);

  const filtered = useMemo(() => {
    if (filter === 'income') return transactions.filter((t) => t.amount > 0);
    if (filter === 'expense') return transactions.filter((t) => t.amount < 0);
    return transactions;
  }, [transactions, filter]);

  const formatTxTime = (tx: CoinTransaction): string => {
    const d = new Date(tx.timestamp);
    const jalali = tx.dateKey
      ? dateKeyToJalaliKey(tx.dateKey).replace(/-/g, '/')
      : '';
    const clock = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    return formatDigits(jalali ? `${jalali} · ${clock}` : clock, num);
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-label="گردش حساب و تاریخچه سکه‌ها"
          className="fixed inset-0 z-[120] keyboard-safe-overlay bg-black/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{opacity: 0, y: 24, scale: 0.97}}
            animate={{opacity: 1, y: 0, scale: 1}}
            exit={{opacity: 0, y: 20, scale: 0.97}}
            transition={{type: 'spring', stiffness: 400, damping: 32}}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[88dvh] keyboard-safe-sheet app-card-strong rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <header className="px-4 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-9 w-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
                  <Coins className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-black text-[var(--text-primary)] truncate">
                    تاریخچه و گردش سکه‌ها
                  </h2>
                  <p className="text-[10.5px] font-bold text-[var(--text-muted)] truncate">
                    تمامی پاداش‌های دریافتی، بلوکه‌شده و خرج‌شده
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {onOpenShop && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenShop();
                    }}
                    className="h-9 px-2.5 rounded-xl glass-inset border border-[var(--border-strong)] hover:border-[var(--accent)] text-[11px] font-extrabold text-[var(--accent)] inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    <span>فروشگاه</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="بستن"
                  className="h-9 w-9 rounded-xl glass-inset text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>
            </header>

            {/* Balance Summary Strip */}
            <div className="px-4 pt-3 pb-2 space-y-2.5 shrink-0">
              <div className="grid grid-cols-2 gap-2">
                <div className="p-3 rounded-2xl glass-inset border border-emerald-500/25 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10.5px] font-bold text-[var(--text-muted)]">
                      قابل خرج
                    </div>
                    <div className="text-base font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                      {formatDigits(`${coins} سکه`, num)}
                    </div>
                  </div>
                  <Unlock className="h-5 w-5 text-emerald-500/75 shrink-0" />
                </div>

                <div className="p-3 rounded-2xl glass-inset border border-amber-500/25 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10.5px] font-bold text-[var(--text-muted)]">
                      بلوکه‌شده تا گزارش شب
                    </div>
                    <div className="text-base font-black text-amber-600 dark:text-amber-300 tabular-nums mt-0.5">
                      {formatDigits(`${pendingCoins} سکه`, num)}
                    </div>
                  </div>
                  <Lock className="h-5 w-5 text-amber-500/75 shrink-0" />
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="grid grid-cols-3 gap-1 p-1 app-control glass-inset">
                {(
                  [
                    {id: 'all', label: 'همه تراکنش‌ها'},
                    {id: 'income', label: 'دریافتی (+)'},
                    {id: 'expense', label: 'خرج و بازگشت (-)'},
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`min-h-[34px] px-2 text-[11px] font-extrabold app-control cursor-pointer transition-all ${
                      filter === tab.id
                        ? 'btn-accent-grad'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Transaction Ledger */}
            <div className="flex-1 overflow-y-auto px-4 pb-5 pt-1 space-y-1.5">
              {filtered.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <Sparkles className="mx-auto h-8 w-8 text-[var(--text-muted)] opacity-60" />
                  <div className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)]">
                    هنوز تراکنشی در تاریخچه ثبت نشده است
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] max-w-xs mx-auto leading-relaxed">
                    از این به بعد تمام سکه‌هایی که از کارها، دستاوردها، باس‌ها و خریدهای فروشگاه به دست می‌آورید یا خرج می‌کنید با + و - اینجا ثبت می‌شود.
                  </p>
                </div>
              ) : (
                filtered.map((tx) => {
                  const isPositive = tx.amount > 0;
                  const meta = STATUS_META[tx.status] ?? STATUS_META.spendable;
                  const signedText = formatDigits(
                    `${isPositive ? '+' : '-'}${Math.abs(tx.amount)}`,
                    num
                  );

                  return (
                    <div
                      key={tx.id}
                      className="p-2.5 rounded-2xl glass-inset border border-[var(--border-subtle)] flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span
                          className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${
                            isPositive
                              ? tx.status === 'pending'
                                ? 'bg-amber-500/15 text-amber-500'
                                : 'bg-emerald-500/15 text-emerald-500'
                              : 'bg-rose-500/12 text-rose-500'
                          }`}
                        >
                          {isPositive ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </span>

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-xs font-extrabold text-[var(--text-primary)] truncate">
                            {tx.title}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap text-[10px]">
                            <span
                              className={`px-1.5 py-0.5 rounded-md border font-bold leading-none ${meta.cls}`}
                            >
                              {meta.label}
                            </span>
                            <span className="text-[var(--text-muted)] tabular-nums">
                              {formatTxTime(tx)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div
                        dir="ltr"
                        className={`text-sm font-black tabular-nums shrink-0 ${
                          isPositive
                            ? tx.status === 'pending'
                              ? 'text-amber-600 dark:text-amber-300'
                              : 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {signedText}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
