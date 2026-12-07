/**
 * Offline synthesized tactile audio feedback (Web Audio API) & Haptic vibration.
 * Works 100% offline with zero external audio assets.
 *
 * Includes per-action sound coalescing & single-channel voice management so that
 * simultaneous rewards (task coins + boss defeat + level up + achievements) triggered
 * by a single user action play at most ONE clean sound without overlapping chimes.
 */

export interface SoundPlayOptions {
  /**
   * Action token returned by `beginSoundAction()`. If a sound has already played
   * for this action token, subsequent sounds for the same action are suppressed.
   */
  actionSeq?: number;
}

type SoundKind =
  | 'check_off'
  | 'check_on'
  | 'coin'
  | 'reminder'
  | 'celebration'
  | 'level_up'
  | 'timer_complete';

const SOUND_PRIORITY: Record<SoundKind, number> = {
  check_off: 1,
  check_on: 2,
  coin: 3,
  reminder: 3,
  celebration: 4,
  level_up: 5,
  timer_complete: 5,
};

const MELODIC_CHIMES = new Set<SoundKind>([
  'coin',
  'celebration',
  'level_up',
  'timer_complete',
]);

let audioCtx: AudioContext | null = null;
let currentActionSeq = 0;
let microtaskScheduled = false;
let pendingRequest: {kind: SoundKind; actionSeq: number} | null = null;
let lastMelodicChimeAt = 0;
const playedActionSeqHistory: number[] = [];
const playedActionSeqSet = new Set<number>();

interface ActiveVoice {
  osc: OscillatorNode;
  gain: GainNode;
}
const activeVoices = new Set<ActiveVoice>();

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function recordPlayedActionSeq(seq: number): void {
  if (seq <= 0 || playedActionSeqSet.has(seq)) return;
  playedActionSeqSet.add(seq);
  playedActionSeqHistory.push(seq);
  if (playedActionSeqHistory.length > 32) {
    const oldest = playedActionSeqHistory.shift();
    if (oldest !== undefined) {
      playedActionSeqSet.delete(oldest);
    }
  }
}

/**
 * Starts a fresh user-interaction sound scope. All synchronous and deferred reward
 * sounds bound to this action coalesce into a single non-overlapping sound.
 */
export function beginSoundAction(): number {
  currentActionSeq += 1;
  return currentActionSeq;
}

export function getCurrentSoundActionSeq(): number {
  return currentActionSeq;
}

function stopActiveVoices(ctx: AudioContext): void {
  if (activeVoices.size === 0) return;
  const now = ctx.currentTime;
  for (const voice of Array.from(activeVoices)) {
    try {
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setTargetAtTime(0.0001, now, 0.004);
      voice.osc.stop(now + 0.025);
    } catch {
      // Already stopped
    }
    activeVoices.delete(voice);
  }
}

function scheduleToneSequence(
  ctx: AudioContext,
  notes: number[],
  options: {
    type: OscillatorType;
    stepSec: number;
    peakGain: number;
    attackSec: number;
    decaySec: number;
    stopSec: number;
  }
): void {
  const baseTime = ctx.currentTime;
  notes.forEach((freq, idx) => {
    const start = baseTime + idx * options.stepSec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = options.type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(options.peakGain, start + options.attackSec);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + options.decaySec);
    osc.connect(gain);
    gain.connect(ctx.destination);

    const voice: ActiveVoice = {osc, gain};
    activeVoices.add(voice);
    osc.onended = () => {
      activeVoices.delete(voice);
    };
    osc.start(start);
    osc.stop(start + options.stopSec);
  });
}

function renderSoundNow(kind: SoundKind): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    stopActiveVoices(ctx);
    const now = ctx.currentTime;

    switch (kind) {
      case 'check_on': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(780, now + 0.08);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.09, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
        osc.connect(gain);
        gain.connect(ctx.destination);
        const voice: ActiveVoice = {osc, gain};
        activeVoices.add(voice);
        osc.onended = () => {
          activeVoices.delete(voice);
        };
        osc.start(now);
        osc.stop(now + 0.14);
        break;
      }
      case 'check_off': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(300, now + 0.07);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.09, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
        osc.connect(gain);
        gain.connect(ctx.destination);
        const voice: ActiveVoice = {osc, gain};
        activeVoices.add(voice);
        osc.onended = () => {
          activeVoices.delete(voice);
        };
        osc.start(now);
        osc.stop(now + 0.14);
        break;
      }
      case 'celebration': {
        scheduleToneSequence(ctx, [523.25, 659.25, 783.99, 1046.5], {
          type: 'triangle',
          stepSec: 0.085,
          peakGain: 0.08,
          attackSec: 0.02,
          decaySec: 0.28,
          stopSec: 0.3,
        });
        break;
      }
      case 'level_up': {
        scheduleToneSequence(ctx, [440, 554.37, 659.25, 880, 1108.73], {
          type: 'triangle',
          stepSec: 0.075,
          peakGain: 0.095,
          attackSec: 0.02,
          decaySec: 0.36,
          stopSec: 0.38,
        });
        break;
      }
      case 'coin': {
        scheduleToneSequence(ctx, [987.77, 1318.51], {
          type: 'sine',
          stepSec: 0.07,
          peakGain: 0.08,
          attackSec: 0.01,
          decaySec: 0.18,
          stopSec: 0.2,
        });
        break;
      }
      case 'timer_complete': {
        scheduleToneSequence(ctx, [587.33, 739.99, 880, 1174.66], {
          type: 'sine',
          stepSec: 0.12,
          peakGain: 0.11,
          attackSec: 0.02,
          decaySec: 0.55,
          stopSec: 0.58,
        });
        break;
      }
      case 'reminder': {
        scheduleToneSequence(ctx, [660, 880], {
          type: 'sine',
          stepSec: 0.14,
          peakGain: 0.11,
          attackSec: 0.02,
          decaySec: 0.35,
          stopSec: 0.36,
        });
        break;
      }
    }
  } catch {
    // Ignore audio context errors on restricted browsers
  }
}

function flushPendingSound(): void {
  const req = pendingRequest;
  pendingRequest = null;
  microtaskScheduled = false;
  if (!req) return;

  if (req.actionSeq > 0 && playedActionSeqSet.has(req.actionSeq)) {
    return;
  }

  const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (MELODIC_CHIMES.has(req.kind)) {
    if (nowMs - lastMelodicChimeAt < 750) {
      return;
    }
    lastMelodicChimeAt = nowMs;
  }

  if (req.actionSeq > 0) {
    recordPlayedActionSeq(req.actionSeq);
  }

  renderSoundNow(req.kind);
}

function enqueueFeedbackSound(
  kind: SoundKind,
  enabled: boolean,
  options?: SoundPlayOptions
): void {
  if (!enabled) return;
  const seq = options?.actionSeq ?? currentActionSeq;
  if (seq > 0 && playedActionSeqSet.has(seq)) {
    return;
  }

  if (!pendingRequest) {
    pendingRequest = {kind, actionSeq: seq};
  } else if (seq !== pendingRequest.actionSeq) {
    pendingRequest = {kind, actionSeq: seq};
  } else if (SOUND_PRIORITY[kind] > SOUND_PRIORITY[pendingRequest.kind]) {
    pendingRequest = {kind, actionSeq: seq};
  }

  if (!microtaskScheduled) {
    microtaskScheduled = true;
    queueMicrotask(flushPendingSound);
  }
}

export function playCheckSound(
  completed: boolean,
  enabled: boolean,
  options?: SoundPlayOptions
): void {
  enqueueFeedbackSound(completed ? 'check_on' : 'check_off', enabled, options);
}

export function playCelebrationSound(
  enabled: boolean,
  options?: SoundPlayOptions
): void {
  enqueueFeedbackSound('celebration', enabled, options);
}

export function playLevelUpSound(
  enabled: boolean,
  options?: SoundPlayOptions
): void {
  enqueueFeedbackSound('level_up', enabled, options);
}

export function playCoinSound(
  enabled: boolean,
  options?: SoundPlayOptions
): void {
  enqueueFeedbackSound('coin', enabled, options);
}

export function playTimerCompleteSound(
  enabled: boolean,
  options?: SoundPlayOptions
): void {
  enqueueFeedbackSound('timer_complete', enabled, options);
}

export function playReminderChime(
  enabled: boolean,
  options?: SoundPlayOptions
): void {
  enqueueFeedbackSound('reminder', enabled, options);
}

export function triggerHaptic(pattern: number | number[], enabled: boolean): void {
  if (!enabled) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Unsupported
    }
  }
}
