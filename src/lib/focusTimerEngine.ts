import {FocusMode} from '../types';

export interface PersistentFocusTarget {
  taskId?: string;
  title: string;
  skillId?: string;
  goalId?: string;
  goalTitle?: string;
  goalColor?: string;
}

export interface PersistentFocusTimerState {
  active: boolean;
  target: PersistentFocusTarget | null;
  mode: FocusMode;
  phase: 'focus' | 'break';
  pomoMinutes: number;
  breakMinutes: number;
  running: boolean;
  /** Wall-clock timestamp (Date.now()) when current running segment began */
  startedAtMs: number | null;
  /** Seconds already elapsed before `startedAtMs` (for paused & resumed segments) */
  accumulatedSec: number;
  updatedAtMs: number;
}

export interface ComputedFocusDisplay {
  elapsedSec: number;
  remainingSec: number;
  totalPhaseSec: number;
  phaseCompleted: boolean;
  overtimeCycles: number;
}

export const FOCUS_TIMER_STORAGE_KEY = 'roozdar_active_focus_timer_v1';

const DEFAULT_TIMER_STATE: PersistentFocusTimerState = {
  active: false,
  target: null,
  mode: 'pomodoro',
  phase: 'focus',
  pomoMinutes: 25,
  breakMinutes: 5,
  running: false,
  startedAtMs: null,
  accumulatedSec: 0,
  updatedAtMs: 0,
};

function readStoredTimer(): PersistentFocusTimerState {
  if (typeof localStorage === 'undefined') return {...DEFAULT_TIMER_STATE};
  try {
    const raw = localStorage.getItem(FOCUS_TIMER_STORAGE_KEY);
    if (!raw) return {...DEFAULT_TIMER_STATE};
    const parsed = JSON.parse(raw) as Partial<PersistentFocusTimerState>;
    const pomoMinutes =
      typeof parsed.pomoMinutes === 'number' && Number.isFinite(parsed.pomoMinutes)
        ? Math.max(5, Math.min(90, Math.round(parsed.pomoMinutes)))
        : 25;
    const breakMinutes =
      typeof parsed.breakMinutes === 'number' && Number.isFinite(parsed.breakMinutes)
        ? Math.max(1, Math.min(30, Math.round(parsed.breakMinutes)))
        : 5;
    return {
      active: Boolean(parsed.active && parsed.target),
      target:
        parsed.target && typeof parsed.target === 'object' && typeof parsed.target.title === 'string'
          ? parsed.target
          : null,
      mode: parsed.mode === 'stopwatch' ? 'stopwatch' : 'pomodoro',
      phase: parsed.phase === 'break' ? 'break' : 'focus',
      pomoMinutes,
      breakMinutes,
      running: Boolean(parsed.running && parsed.target),
      startedAtMs:
        typeof parsed.startedAtMs === 'number' && Number.isFinite(parsed.startedAtMs)
          ? parsed.startedAtMs
          : null,
      accumulatedSec:
        typeof parsed.accumulatedSec === 'number' && Number.isFinite(parsed.accumulatedSec)
          ? Math.max(0, parsed.accumulatedSec)
          : 0,
      updatedAtMs:
        typeof parsed.updatedAtMs === 'number' && Number.isFinite(parsed.updatedAtMs)
          ? parsed.updatedAtMs
          : 0,
    };
  } catch {
    return {...DEFAULT_TIMER_STATE};
  }
}

export function computeFocusTimerDisplay(
  state: PersistentFocusTimerState,
  nowMs = Date.now()
): ComputedFocusDisplay {
  const totalPhaseSec = (state.phase === 'focus' ? state.pomoMinutes : state.breakMinutes) * 60;
  const liveDeltaSec =
    state.running && state.startedAtMs !== null
      ? Math.max(0, (nowMs - state.startedAtMs) / 1000)
      : 0;
  const elapsedExact = Math.max(0, state.accumulatedSec + liveDeltaSec);
  const elapsedSec = Math.floor(elapsedExact);

  if (state.mode === 'stopwatch') {
    return {
      elapsedSec,
      remainingSec: 0,
      totalPhaseSec: 900,
      phaseCompleted: false,
      overtimeCycles: 0,
    };
  }

  const remainingExact = Math.max(0, totalPhaseSec - elapsedExact);
  const remainingSec = Math.ceil(remainingExact);
  const phaseCompleted = elapsedExact >= totalPhaseSec && totalPhaseSec > 0;

  return {
    elapsedSec,
    remainingSec,
    totalPhaseSec,
    phaseCompleted,
    overtimeCycles: phaseCompleted ? 1 : 0,
  };
}

class WallClockFocusTimerEngine {
  private state: PersistentFocusTimerState = readStoredTimer();
  private listeners = new Set<() => void>();
  private wakeLockSentinel: WakeLockSentinel | null = null;
  private visibilityHooked = false;

  public getState(): PersistentFocusTimerState {
    return this.state;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    this.ensureVisibilityListener();
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch {
        // Ignore subscriber error
      }
    }
  }

  private saveAndEmit(next: PersistentFocusTimerState): void {
    this.state = next;
    if (typeof localStorage !== 'undefined') {
      try {
        if (!next.active) {
          localStorage.removeItem(FOCUS_TIMER_STORAGE_KEY);
        } else {
          localStorage.setItem(FOCUS_TIMER_STORAGE_KEY, JSON.stringify(next));
        }
      } catch {
        // Ignore storage quota issues
      }
    }
    this.syncWakeLock(next.running);
    this.emit();
  }

  private ensureVisibilityListener(): void {
    if (this.visibilityHooked || typeof document === 'undefined') return;
    this.visibilityHooked = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        if (this.state.running) {
          this.syncWakeLock(true);
        }
        this.emit();
      }
    });
  }

  private syncWakeLock(shouldHold: boolean): void {
    if (typeof navigator === 'undefined') return;
    const nav = navigator as Navigator & {
      wakeLock?: {request: (type: 'screen') => Promise<WakeLockSentinel>};
    };
    if (!shouldHold) {
      if (this.wakeLockSentinel) {
        const current = this.wakeLockSentinel;
        this.wakeLockSentinel = null;
        void current.release().catch(() => {});
      }
      return;
    }
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    if (!this.wakeLockSentinel && nav.wakeLock?.request) {
      void nav.wakeLock
        .request('screen')
        .then((sentinel) => {
          this.wakeLockSentinel = sentinel;
          sentinel.addEventListener('release', () => {
            if (this.wakeLockSentinel === sentinel) {
              this.wakeLockSentinel = null;
            }
          });
        })
        .catch(() => {});
    }
  }

  /**
   * Opens or resumes the timer for a target without resetting an already-running session.
   */
  public initForTarget(
    target: PersistentFocusTarget,
    defaultPomoMinutes: number,
    defaultBreakMinutes: number
  ): void {
    const cur = this.state;
    // If a session is currently running or actively progressed, keep it untouched
    if (
      cur.active &&
      (cur.running || cur.accumulatedSec > 0)
    ) {
      this.syncWakeLock(cur.running);
      return;
    }

    const pomoMinutes = Math.max(5, Math.min(90, Math.round(defaultPomoMinutes || 25)));
    const breakMinutes = Math.max(1, Math.min(30, Math.round(defaultBreakMinutes || 5)));

    this.saveAndEmit({
      active: true,
      target,
      mode: 'pomodoro',
      phase: 'focus',
      pomoMinutes,
      breakMinutes,
      running: false,
      startedAtMs: null,
      accumulatedSec: 0,
      updatedAtMs: Date.now(),
    });
  }

  public setTarget(target: PersistentFocusTarget): void {
    if (!this.state.active) return;
    this.saveAndEmit({
      ...this.state,
      target,
      updatedAtMs: Date.now(),
    });
  }

  public start(nowMs = Date.now()): void {
    if (!this.state.active || this.state.running) return;
    this.saveAndEmit({
      ...this.state,
      running: true,
      startedAtMs: nowMs,
      updatedAtMs: nowMs,
    });
  }

  public pause(nowMs = Date.now()): void {
    if (!this.state.active || !this.state.running) return;
    const deltaSec =
      this.state.startedAtMs !== null
        ? Math.max(0, (nowMs - this.state.startedAtMs) / 1000)
        : 0;
    this.saveAndEmit({
      ...this.state,
      running: false,
      startedAtMs: null,
      accumulatedSec: this.state.accumulatedSec + deltaSec,
      updatedAtMs: nowMs,
    });
  }

  public toggleRunning(nowMs = Date.now()): void {
    if (this.state.running) {
      this.pause(nowMs);
    } else {
      this.start(nowMs);
    }
  }

  public reset(): void {
    if (!this.state.active) return;
    this.saveAndEmit({
      ...this.state,
      running: false,
      startedAtMs: null,
      accumulatedSec: 0,
      updatedAtMs: Date.now(),
    });
  }

  public switchMode(nextMode: FocusMode): void {
    if (!this.state.active) return;
    this.saveAndEmit({
      ...this.state,
      mode: nextMode,
      phase: 'focus',
      running: false,
      startedAtMs: null,
      accumulatedSec: 0,
      updatedAtMs: Date.now(),
    });
  }

  public setPhase(phase: 'focus' | 'break', autoStop = true): void {
    if (!this.state.active) return;
    this.saveAndEmit({
      ...this.state,
      phase,
      running: autoStop ? false : this.state.running,
      startedAtMs: autoStop ? null : Date.now(),
      accumulatedSec: 0,
      updatedAtMs: Date.now(),
    });
  }

  public adjustPomodoro(delta: number): void {
    if (!this.state.active || this.state.running) return;
    const next = Math.max(5, Math.min(90, this.state.pomoMinutes + delta));
    this.saveAndEmit({
      ...this.state,
      pomoMinutes: next,
      accumulatedSec: this.state.phase === 'focus' ? 0 : this.state.accumulatedSec,
      updatedAtMs: Date.now(),
    });
  }

  public adjustBreak(delta: number): void {
    if (!this.state.active || this.state.running) return;
    const next = Math.max(1, Math.min(30, this.state.breakMinutes + delta));
    this.saveAndEmit({
      ...this.state,
      breakMinutes: next,
      accumulatedSec: this.state.phase === 'break' ? 0 : this.state.accumulatedSec,
      updatedAtMs: Date.now(),
    });
  }

  public clearSession(): void {
    this.saveAndEmit({...DEFAULT_TIMER_STATE});
  }
}

export const focusTimerEngine = new WallClockFocusTimerEngine();
