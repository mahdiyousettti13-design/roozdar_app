import React from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {AlertTriangle, BellRing, CheckCircle2, Info, Sparkles, X} from 'lucide-react';
import {InAppToast} from '../types';
import {RewardInline} from './RewardBadge';

interface ToastContainerProps {
  toasts: InAppToast[];
  performanceMode?: boolean;
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = React.memo(({
  toasts,
  performanceMode = false,
  onDismiss,
}) => {
  const visibleToasts = toasts.slice(0, 3);
  if (visibleToasts.length === 0) return null;
  return (
    <div
      className="fixed top-0 pt-safe inset-x-0 z-[100] pointer-events-none flex flex-col items-center gap-1.5 px-4"
      aria-live="polite"
    >
      <AnimatePresence initial={false}>
        {visibleToasts.map((toast) => {
          const isReward = toast.type === 'reward';
          const icon =
            toast.type === 'success' ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            ) : toast.type === 'reward' ? (
              <Sparkles className="h-3.5 w-3.5 text-amber-500 shrink-0" />
            ) : toast.type === 'reminder' ? (
              <BellRing className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
            ) : toast.type === 'warning' || toast.type === 'error' ? (
              <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
            ) : (
              <Info className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
            );

          return (
            <motion.div
              key={toast.id}
              initial={{opacity: 0, y: -6}}
              animate={{opacity: 1, y: 0}}
              exit={{opacity: 0, y: -4}}
              transition={{duration: 0.11, ease: [0.16, 1, 0.3, 1]}}
              drag="x"
              dragConstraints={{left: 0, right: 0}}
              dragElastic={0.85}
              onDragEnd={(_, info) => {
                if (Math.abs(info.offset.x) > 55 || Math.abs(info.velocity.x) > 320) {
                  onDismiss(toast.id);
                }
              }}
              style={{
                touchAction: 'pan-y',
                borderColor: isReward ? 'rgba(245, 158, 11, 0.45)' : 'var(--border-strong)',
              }}
              className="pointer-events-auto w-full max-w-[min(calc(100vw-1.5rem),23.5rem)] app-card-strong border rounded-2xl px-3 py-2 flex items-center gap-2 cursor-grab active:cursor-grabbing select-none"
            >
              <div className="shrink-0">{icon}</div>
              <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                {toast.title ? (
                  <span className="text-[12px] font-extrabold text-[var(--text-primary)] leading-snug truncate min-w-0">
                    {toast.title}
                  </span>
                ) : toast.reward ? (
                  <div className="text-[12px] font-extrabold text-[var(--text-primary)] leading-snug min-w-0 truncate">
                    <RewardInline
                      xp={toast.reward.xp}
                      coins={toast.reward.coins}
                      numeralSystem={toast.reward.numeralSystem}
                      prefix={toast.reward.prefix}
                      suffix={toast.reward.suffix}
                      noWrap
                    />
                  </div>
                ) : null}
                {toast.title && toast.reward && (
                  <div className="text-[11px] font-extrabold text-[var(--text-primary)] shrink-0">
                    <RewardInline
                      xp={toast.reward.xp}
                      coins={toast.reward.coins}
                      numeralSystem={toast.reward.numeralSystem}
                      prefix={toast.reward.prefix}
                      suffix={toast.reward.suffix}
                      noWrap
                    />
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                className="p-0.5 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition-opacity shrink-0"
                aria-label="بستن اعلان"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
});

ToastContainer.displayName = 'ToastContainer';
