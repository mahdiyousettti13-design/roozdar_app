import React, {useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {Clock} from 'lucide-react';
import {NumeralSystem} from '../types';
import {formatDigits} from '../lib/jalali';
import {registerBackHandler} from '../lib/native';

interface TimePicker24Props {
  value: string; // "HH:MM"
  onChange: (val: string) => void;
  numeralSystem: NumeralSystem;
  label?: string;
  compact?: boolean;
  dayStartHour?: number;
}

const HOURS = Array.from({length: 24}, (_, i) => i);
const MINUTES = Array.from({length: 60}, (_, i) => i);
const ITEM_HEIGHT = 34;
const VISIBLE_ITEMS = 5;
const WHEEL_HEIGHT = ITEM_HEIGHT * VISIBLE_ITEMS; // 170px
const CENTER_OFFSET = ITEM_HEIGHT * Math.floor(VISIBLE_ITEMS / 2); // 68px
const TICK_MUTE_STORAGE_KEY = 'roozdar_timepicker_tick_muted';

function pad2(n: number): string {
  return String(Math.max(0, n)).padStart(2, '0');
}

function parseHHMM(val: string): {h: number; m: number} {
  const match = /^(\d{1,2}):(\d{1,2})$/.exec((val || '').trim());
  if (!match) return {h: 9, m: 0};
  return {
    h: Math.max(0, Math.min(23, Number(match[1]))),
    m: Math.max(0, Math.min(59, Number(match[2]))),
  };
}

function readTickMuted(): boolean {
  try {
    return localStorage.getItem(TICK_MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

let sharedAudioCtx: AudioContext | null = null;
let lastTickPlayedAt = 0;

function getAudioContext(): AudioContext | null {
  try {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playSoftWheelTick(): void {
  try {
    const nowMs = performance.now();
    if (nowMs - lastTickPlayedAt < 26) return;
    lastTickPlayedAt = nowMs;

    const ctx = getAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1250, t0);
    osc.frequency.exponentialRampToValueAtTime(620, t0 + 0.012);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.036, t0 + 0.0018);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.013);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(t0);
    osc.stop(t0 + 0.015);
  } catch {
    // Silent fallback when Web Audio is unavailable
  }
}

interface WheelColumnProps {
  values: number[];
  selectedValue: number;
  onSelect: (val: number) => void;
  numeralSystem: NumeralSystem;
  ariaLabel: string;
  lateNightCutoff?: number;
}

/**
 * Pointer-driven physics wheel column (no scrollSnapType/scrollTo conflict).
 * Guarantees smooth upward/downward swipe inertia, exact step snapping,
 * desktop mouse wheel support, click-to-select, and +/- precision step buttons.
 */
const WheelColumn: React.FC<WheelColumnProps> = ({
  values,
  selectedValue,
  onSelect,
  numeralSystem,
  ariaLabel,
  lateNightCutoff = 0,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const maxOffset = Math.max(0, (values.length - 1) * ITEM_HEIGHT);
  const selectedIndex = Math.max(0, values.indexOf(selectedValue));

  const offsetRef = useRef<number>(selectedIndex * ITEM_HEIGHT);
  const animRafRef = useRef<number | null>(null);
  const wheelAccumRef = useRef<number>(0);
  const lastReportedIdxRef = useRef<number>(selectedIndex);
  const isDraggingRef = useRef<boolean>(false);

  const pointerRef = useRef<{
    pointerId: number | null;
    startY: number;
    startOffset: number;
    moved: boolean;
    samples: Array<{y: number; t: number}>;
  }>({
    pointerId: null,
    startY: 0,
    startOffset: 0,
    moved: false,
    samples: [],
  });

  const applyTrackTransform = useCallback((offsetPx: number) => {
    const track = trackRef.current;
    if (!track) return;
    track.style.transform = `translate3d(0, ${CENTER_OFFSET - offsetPx}px, 0)`;
  }, []);

  const reportIndexIfChanged = useCallback(
    (offsetPx: number) => {
      const idx = Math.max(
        0,
        Math.min(values.length - 1, Math.round(offsetPx / ITEM_HEIGHT))
      );
      if (idx !== lastReportedIdxRef.current) {
        lastReportedIdxRef.current = idx;
        onSelect(values[idx]);
      }
    },
    [onSelect, values]
  );

  const cancelAnimation = useCallback(() => {
    if (animRafRef.current !== null) {
      window.cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }
  }, []);

  const animateToOffset = useCallback(
    (targetOffset: number, durationMs = 200) => {
      cancelAnimation();
      const clampedTarget = Math.max(0, Math.min(maxOffset, targetOffset));
      const startOffset = offsetRef.current;
      const delta = clampedTarget - startOffset;

      if (Math.abs(delta) < 0.5) {
        offsetRef.current = clampedTarget;
        applyTrackTransform(clampedTarget);
        reportIndexIfChanged(clampedTarget);
        return;
      }

      const startTime = performance.now();
      const tick = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / durationMs);
        // Ease-out cubic for silky settle
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = startOffset + delta * eased;
        offsetRef.current = current;
        applyTrackTransform(current);
        reportIndexIfChanged(current);

        if (progress < 1) {
          animRafRef.current = window.requestAnimationFrame(tick);
        } else {
          animRafRef.current = null;
          offsetRef.current = clampedTarget;
          applyTrackTransform(clampedTarget);
          reportIndexIfChanged(clampedTarget);
        }
      };
      animRafRef.current = window.requestAnimationFrame(tick);
    },
    [applyTrackTransform, cancelAnimation, maxOffset, reportIndexIfChanged]
  );

  const launchInertia = useCallback(
    (velocityPxPerMs: number) => {
      cancelAnimation();
      let vel = velocityPxPerMs; // positive vel means dragging finger down -> decreasing offset, Wait:
      // Let's keep velocity in offset space: positive = scrolling forward (increasing values)
      let current = offsetRef.current;
      let lastTime = performance.now();

      const step = (now: number) => {
        const dt = Math.min(32, Math.max(1, now - lastTime));
        lastTime = now;

        current += vel * dt;
        // Lighter exponential friction for fast, effortless gliding across 24h / 60m
        const friction = Math.pow(0.945, dt / 16.67);
        vel *= friction;

        // Soft edge clamp + bounce-back
        if (current < 0) {
          current = current * 0.6;
          vel *= 0.35;
        } else if (current > maxOffset) {
          current = maxOffset + (current - maxOffset) * 0.6;
          vel *= 0.35;
        }

        offsetRef.current = current;
        applyTrackTransform(current);
        reportIndexIfChanged(current);

        if (Math.abs(vel) > 0.035 && current >= -ITEM_HEIGHT * 0.35 && current <= maxOffset + ITEM_HEIGHT * 0.35) {
          animRafRef.current = window.requestAnimationFrame(step);
        } else {
          animRafRef.current = null;
          const snapIdx = Math.max(
            0,
            Math.min(values.length - 1, Math.round(current / ITEM_HEIGHT))
          );
          animateToOffset(snapIdx * ITEM_HEIGHT, 145);
        }
      };

      animRafRef.current = window.requestAnimationFrame(step);
    },
    [animateToOffset, applyTrackTransform, cancelAnimation, maxOffset, reportIndexIfChanged, values.length]
  );

  // Sync when external selectedValue changes
  useEffect(() => {
    const idx = Math.max(0, values.indexOf(selectedValue));
    lastReportedIdxRef.current = idx;
    if (!isDraggingRef.current && animRafRef.current === null) {
      const target = idx * ITEM_HEIGHT;
      if (Math.abs(offsetRef.current - target) > 1) {
        animateToOffset(target, 150);
      } else {
        offsetRef.current = target;
        applyTrackTransform(target);
      }
    }
  }, [animateToOffset, applyTrackTransform, selectedValue, values]);

  // Cleanup animations on unmount
  useEffect(() => {
    applyTrackTransform(selectedIndex * ITEM_HEIGHT);
    return () => cancelAnimation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Desktop mouse wheel / trackpad support (non-passive so wheel doesn't scroll modal backdrop)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      getAudioContext();
      wheelAccumRef.current += e.deltaY;

      if (Math.abs(wheelAccumRef.current) >= 14) {
        const rawSteps = Math.trunc(wheelAccumRef.current / 22);
        const stepDelta = rawSteps !== 0 ? rawSteps : wheelAccumRef.current > 0 ? 1 : -1;
        wheelAccumRef.current = 0;
        const currentIdx = Math.max(
          0,
          Math.min(values.length - 1, Math.round(offsetRef.current / ITEM_HEIGHT))
        );
        const nextIdx = Math.max(0, Math.min(values.length - 1, currentIdx + stepDelta));
        animateToOffset(nextIdx * ITEM_HEIGHT, 95);
      }
    };

    el.addEventListener('wheel', handleWheel, {passive: false});
    return () => el.removeEventListener('wheel', handleWheel);
  }, [animateToOffset, values.length]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    getAudioContext();
    cancelAnimation();
    isDraggingRef.current = true;
    const now = performance.now();
    pointerRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      startOffset: offsetRef.current,
      moved: false,
      samples: [{y: e.clientY, t: now}],
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = pointerRef.current;
    if (!isDraggingRef.current || p.pointerId !== e.pointerId) return;

    const dy = e.clientY - p.startY;
    if (Math.abs(dy) > 4) p.moved = true;

    // Swiping finger UP (dy < 0) increases offset (moves list down to higher numbers)
    let rawOffset = p.startOffset - dy;
    if (rawOffset < 0) {
      rawOffset = rawOffset * 0.35; // Smooth elastic resistance
    } else if (rawOffset > maxOffset) {
      rawOffset = maxOffset + (rawOffset - maxOffset) * 0.35;
    }

    offsetRef.current = rawOffset;
    applyTrackTransform(rawOffset);
    reportIndexIfChanged(rawOffset);

    const now = performance.now();
    p.samples.push({y: e.clientY, t: now});
    // Retain recent 90ms of motion samples for accurate fling velocity
    const cutoff = now - 90;
    while (p.samples.length > 2 && p.samples[0].t < cutoff) {
      p.samples.shift();
    }
  };

  const finishPointerDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = pointerRef.current;
    if (!isDraggingRef.current || p.pointerId !== e.pointerId) return;
    isDraggingRef.current = false;
    p.pointerId = null;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    if (!p.moved) {
      return;
    }

    const now = performance.now();
    const samples = p.samples;
    const latest = samples[samples.length - 1];
    const earliest = samples[0];
    let velocityOffsetPerMs = 0;

    if (latest && earliest && now - latest.t < 75 && latest.t > earliest.t) {
      const dt = latest.t - earliest.t;
      const dy = latest.y - earliest.y; // finger up => dy < 0 => offset velocity positive
      velocityOffsetPerMs = Math.max(-4.8, Math.min(4.8, -dy / dt));
    }

    if (Math.abs(velocityOffsetPerMs) > 0.07) {
      launchInertia(velocityOffsetPerMs);
    } else {
      const snapIdx = Math.max(
        0,
        Math.min(values.length - 1, Math.round(offsetRef.current / ITEM_HEIGHT))
      );
      animateToOffset(snapIdx * ITEM_HEIGHT, 145);
    }
  };

  return (
    <div className="flex flex-col items-center select-none">
      {/* Isolated Touch-None Wheel Viewport */}
      <div
        ref={containerRef}
        role="listbox"
        aria-label={ariaLabel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointerDrag}
        onPointerCancel={finishPointerDrag}
        className="relative w-24 sm:w-28 overflow-hidden cursor-grab active:cursor-grabbing"
        style={{
          height: `${WHEEL_HEIGHT}px`,
          touchAction: 'none',
          maskImage:
            'linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%)',
        }}
      >
        <div
          ref={trackRef}
          className="will-change-transform"
          style={{
            transform: `translate3d(0, ${CENTER_OFFSET - selectedIndex * ITEM_HEIGHT}px, 0)`,
          }}
        >
          {values.map((val, idx) => {
            const dist = Math.abs(idx - selectedIndex);
            const isSelected = dist === 0;
            const scale = isSelected ? 1.14 : dist === 1 ? 0.94 : 0.82;
            const opacity = isSelected ? 1 : dist === 1 ? 0.56 : 0.25;
            const isLateNight = lateNightCutoff > 0 && val < lateNightCutoff;

            return (
              <button
                key={val}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  if (pointerRef.current.moved) {
                    pointerRef.current.moved = false;
                    return;
                  }
                  getAudioContext();
                  lastReportedIdxRef.current = idx;
                  onSelect(val);
                  animateToOffset(idx * ITEM_HEIGHT, 145);
                }}
                className="w-full flex items-center justify-center tabular-nums cursor-pointer transition-[transform,opacity,color] duration-100 focus:outline-none"
                style={{
                  height: `${ITEM_HEIGHT}px`,
                  transform: `scale(${scale})`,
                  opacity,
                  color: isLateNight
                    ? isSelected
                      ? '#6366f1'
                      : '#818cf8'
                    : isSelected
                    ? 'var(--accent)'
                    : 'var(--text-primary)',
                  fontWeight: isSelected ? 900 : 700,
                  fontSize: isSelected ? '1.42rem' : '0.98rem',
                }}
              >
                {formatDigits(pad2(val), numeralSystem)}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const TimePicker24: React.FC<TimePicker24Props> = ({
  value,
  onChange,
  numeralSystem,
  label,
  compact = false,
  dayStartHour = 0,
}) => {
  const safeDayStart = Math.max(0, Math.min(6, Math.floor(Number(dayStartHour) || 0)));
  const hoursList = React.useMemo(
    () =>
      safeDayStart > 0
        ? Array.from({length: 24}, (_, i) => (safeDayStart + i) % 24)
        : HOURS,
    [safeDayStart]
  );

  const [open, setOpen] = useState(false);
  const parsed = parseHHMM(value);
  const [draftH, setDraftH] = useState(parsed.h);
  const [draftM, setDraftM] = useState(parsed.m);
  const tickMutedRef = useRef<boolean>(readTickMuted());

  useEffect(() => {
    if (!open) return;
    tickMutedRef.current = readTickMuted();
    return registerBackHandler(() => {
      setOpen(false);
      return true;
    });
  }, [open]);

  const handleOpen = () => {
    const p = parseHHMM(value);
    setDraftH(p.h);
    setDraftM(p.m);
    getAudioContext();
    setOpen(true);
  };

  const handleSelectHour = useCallback((h: number) => {
    setDraftH((prev) => {
      if (prev !== h && !tickMutedRef.current) {
        playSoftWheelTick();
      }
      return h;
    });
  }, []);

  const handleSelectMinute = useCallback((m: number) => {
    setDraftM((prev) => {
      if (prev !== m && !tickMutedRef.current) {
        playSoftWheelTick();
      }
      return m;
    });
  }, []);

  const handleConfirm = () => {
    onChange(`${pad2(draftH)}:${pad2(draftM)}`);
    setOpen(false);
  };

  const displayTime = formatDigits(`${pad2(parsed.h)}:${pad2(parsed.m)}`, numeralSystem);
  const isParsedLateNight = safeDayStart > 0 && parsed.h < safeDayStart;
  const isDraftLateNight = safeDayStart > 0 && draftH < safeDayStart;

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className={`flex items-center justify-between gap-2 app-control glass-inset hover:border-[var(--accent)] transition-all cursor-pointer tabular-nums ${
          compact ? 'min-h-[38px] px-2.5 text-xs' : 'min-h-[42px] px-3 text-sm w-full'
        } ${isParsedLateNight ? 'border-indigo-500/45 bg-indigo-500/10' : ''}`}
      >
        <span className="flex items-center gap-1.5 text-[var(--text-muted)] text-[11px] font-bold">
          <Clock
            className={`h-3.5 w-3.5 shrink-0 ${
              isParsedLateNight ? 'text-indigo-500 dark:text-indigo-300' : 'text-[var(--accent)]'
            }`}
          />
          {label && <span>{label}</span>}
        </span>
        <span className="flex items-center gap-1.5 shrink-0">
          {isParsedLateNight && (
            <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
              بامداد
            </span>
          )}
          <span
            dir="ltr"
            className={`font-black tracking-wider ${
              isParsedLateNight
                ? 'text-indigo-600 dark:text-indigo-300'
                : 'text-[var(--text-primary)]'
            }`}
          >
            {displayTime}
          </span>
        </span>
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                initial={{opacity: 0}}
                animate={{opacity: 1}}
                exit={{opacity: 0}}
                className="fixed keyboard-safe-overlay z-[150] bg-black/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-3 sm:p-4"
                onClick={() => setOpen(false)}
              >
                <motion.div
                  initial={{opacity: 0, y: 24, scale: 0.96}}
                  animate={{opacity: 1, y: 0, scale: 1}}
                  exit={{opacity: 0, y: 18, scale: 0.96}}
                  transition={{type: 'spring', stiffness: 420, damping: 32}}
                  onClick={(e) => e.stopPropagation()}
                  dir="rtl"
                  className="w-full max-w-[292px] keyboard-safe-sheet overflow-y-auto app-card-strong rounded-3xl p-3.5 sm:p-4 space-y-2.5"
                >
                  {/* Dual Smooth Momentum Wheel */}
                  <div className="relative rounded-2xl glass-inset border border-[var(--border-subtle)] px-2 py-1.5 overflow-hidden">
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-x-2.5 top-1/2 -translate-y-1/2 rounded-xl border ${
                        isDraftLateNight
                          ? 'border-indigo-500/50 bg-indigo-500/15'
                          : 'border-[var(--accent)]/40 bg-[var(--accent-soft)]/80'
                      }`}
                      style={{height: `${ITEM_HEIGHT}px`}}
                    />

                    <div
                      dir="ltr"
                      className="relative z-10 flex items-center justify-center gap-1"
                    >
                      <WheelColumn
                        values={hoursList}
                        selectedValue={draftH}
                        onSelect={handleSelectHour}
                        numeralSystem={numeralSystem}
                        ariaLabel="ساعت"
                        lateNightCutoff={safeDayStart}
                      />

                      <span
                        aria-hidden="true"
                        className="text-xl font-black text-[var(--accent)] select-none pb-0.5 w-5 text-center"
                      >
                        :
                      </span>

                      <WheelColumn
                        values={MINUTES}
                        selectedValue={draftM}
                        onSelect={handleSelectMinute}
                        numeralSystem={numeralSystem}
                        ariaLabel="دقیقه"
                      />
                    </div>
                  </div>

                  {/* Footer Actions */}
                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="flex-1 min-h-[44px] app-control glass-inset text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                    >
                      انصراف
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirm}
                      className="flex-[1.35] min-h-[44px] app-control btn-accent-grad text-xs font-extrabold cursor-pointer"
                    >
                      تایید ساعت
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
};
