import React, {useCallback, useEffect, useId, useRef, useState} from 'react';
import {
  AlertCircle,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {NumeralSystem, VoiceNoteAttachment} from '../types';
import {
  deleteVoiceNote,
  formatVoiceDuration,
  getVoiceNote,
  pickSupportedAudioMimeType,
  registerVoicePlayerInstance,
  saveVoiceNote,
  stopOtherVoicePlayers,
} from '../lib/voiceNotesDb';

export interface VoiceNoteMeta {
  voiceNoteId?: string;
  voiceNoteDurationSec?: number;
  voiceNoteMimeType?: string;
  voiceNoteCreatedAt?: number;
}

const MAX_RECORD_SECONDS = 15 * 60; // 15 minutes safety cap
const VISUALIZER_BAR_COUNT = 16;

function useVoiceAudioPlayer(voiceNoteId: string | undefined, fallbackDurationSec = 0) {
  const instanceId = useId();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const loadedIdRef = useRef<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(fallbackDurationSec);
  const [missingError, setMissingError] = useState<string | null>(null);

  const cleanupAudio = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.onended = null;
      audio.ontimeupdate = null;
      audio.onloadedmetadata = null;
      audio.onerror = null;
      audio.src = '';
      audioRef.current = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    loadedIdRef.current = null;
    setIsPlaying(false);
    setCurrentTime(0);
  }, []);

  useEffect(() => {
    setDuration(fallbackDurationSec);
    setMissingError(null);
    if (loadedIdRef.current && loadedIdRef.current !== voiceNoteId) {
      cleanupAudio();
    }
  }, [voiceNoteId, fallbackDurationSec, cleanupAudio]);

  useEffect(() => {
    const unregister = registerVoicePlayerInstance(instanceId, () => {
      const audio = audioRef.current;
      if (audio && !audio.paused) {
        audio.pause();
        setIsPlaying(false);
      }
    });
    return () => {
      unregister();
      cleanupAudio();
    };
  }, [instanceId, cleanupAudio]);

  const togglePlay = useCallback(async () => {
    if (!voiceNoteId) return;

    const existing = audioRef.current;
    if (existing && loadedIdRef.current === voiceNoteId) {
      if (!existing.paused) {
        existing.pause();
        setIsPlaying(false);
        return;
      }
      if (existing.ended || (Number.isFinite(existing.duration) && existing.duration > 0 && existing.currentTime >= existing.duration - 0.05)) {
        try {
          existing.currentTime = 0;
        } catch {
          // Ignore seek errors
        }
      }
      stopOtherVoicePlayers(instanceId);
      try {
        await existing.play();
        setMissingError(null);
        setIsPlaying(true);
      } catch (err) {
        const name = err instanceof Error ? err.name : '';
        if (name !== 'AbortError') {
          cleanupAudio();
          setMissingError('پخش صوت با خطا مواجه شد.');
        }
      }
      return;
    }

    setIsLoading(true);
    setMissingError(null);
    let record: Awaited<ReturnType<typeof getVoiceNote>> = null;
    try {
      record = await getVoiceNote(voiceNoteId);
    } catch {
      setMissingError('خطا در خواندن یادداشت صوتی از حافظه محلی.');
      setIsLoading(false);
      return;
    }

    if (!record) {
      setMissingError('فایل صوتی در حافظه این دستگاه یافت نشد.');
      setIsLoading(false);
      return;
    }

    try {
      cleanupAudio();
      const url = URL.createObjectURL(record.blob);
      objectUrlRef.current = url;
      loadedIdRef.current = voiceNoteId;

      const audio = new Audio(url);
      audio.preload = 'metadata';
      audioRef.current = audio;

      if (record.durationSec > 0) {
        setDuration(record.durationSec);
      }

      audio.onloadedmetadata = () => {
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          setDuration(Math.round(audio.duration));
        }
      };

      audio.ontimeupdate = () => {
        setCurrentTime(audio.currentTime || 0);
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          setDuration(Math.max(record!.durationSec, audio.duration));
        }
      };

      audio.onended = () => {
        setIsPlaying(false);
        setCurrentTime(0);
        if (audioRef.current) {
          try {
            audioRef.current.currentTime = 0;
          } catch {
            // Ignore seek reset errors
          }
        }
      };

      audio.onerror = () => {
        cleanupAudio();
        setMissingError('امکان پخش این فرمت صوتی وجود ندارد.');
      };

      stopOtherVoicePlayers(instanceId);
      await audio.play();
      setIsPlaying(true);
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name !== 'AbortError') {
        cleanupAudio();
        setMissingError('پخش صوت ناموفق بود؛ دوباره امتحان کنید.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [voiceNoteId, instanceId, cleanupAudio]);

  const seekToRatio = useCallback(
    (ratio: number) => {
      const clamped = Math.max(0, Math.min(1, ratio));
      const audio = audioRef.current;
      const effectiveDur =
        audio && Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : duration;
      if (effectiveDur <= 0) return;
      const targetTime = clamped * effectiveDur;
      if (audio) {
        try {
          audio.currentTime = targetTime;
        } catch {
          // Ignore seek errors on streaming webm
        }
      }
      setCurrentTime(targetTime);
    },
    [duration]
  );

  return {
    isLoading,
    isPlaying,
    currentTime,
    duration,
    missingError,
    togglePlay,
    seekToRatio,
    cleanupAudio,
  };
}

/**
 * Compact play/pause icon button displayed directly on History cards.
 */
export const VoiceNoteCompactPlayButton: React.FC<{
  voiceNoteId: string;
  durationSec?: number;
  numeralSystem: NumeralSystem;
}> = React.memo(({voiceNoteId, durationSec = 0, numeralSystem}) => {
  const {isLoading, isPlaying, currentTime, duration, missingError, togglePlay} =
    useVoiceAudioPlayer(voiceNoteId, durationSec);

  const effectiveDur = duration > 0 ? duration : durationSec;
  const shownSec = isPlaying && currentTime > 0 ? currentTime : effectiveDur;
  const progressPct =
    effectiveDur > 0 ? Math.min(100, Math.max(0, (currentTime / effectiveDur) * 100)) : 0;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        void togglePlay();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.stopPropagation();
        }
      }}
      title={
        missingError
          ? missingError
          : isPlaying
          ? 'توقف پخش یادداشت صوتی'
          : 'پخش یادداشت صوتی شبانه'
      }
      aria-label={isPlaying ? 'مکث یادداشت صوتی' : 'پخش یادداشت صوتی'}
      className={`relative overflow-hidden min-h-[38px] px-2.5 rounded-xl border inline-flex items-center gap-1.5 text-[11px] font-extrabold tabular-nums transition-transform active:scale-95 cursor-pointer shrink-0 ${
        missingError
          ? 'bg-rose-500/10 border-rose-500/30 text-rose-500'
          : isPlaying
          ? 'btn-accent-grad border-transparent'
          : 'glass-inset border-[var(--border-strong)] text-[var(--accent)] hover:border-[var(--accent)]'
      }`}
    >
      {isPlaying && (
        <span
          aria-hidden="true"
          className="absolute inset-y-0 right-0 bg-white/20 pointer-events-none"
          style={{width: `${progressPct}%`}}
        />
      )}
      <span className="relative z-10 inline-flex items-center gap-1.5">
        {isLoading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
        ) : isPlaying ? (
          <Pause className="h-3.5 w-3.5 shrink-0 fill-current" />
        ) : (
          <Play className="h-3.5 w-3.5 shrink-0 fill-current" />
        )}
        <span>{missingError ? 'ناموجود' : formatVoiceDuration(shownSec, numeralSystem)}</span>
      </span>
    </button>
  );
});

VoiceNoteCompactPlayButton.displayName = 'VoiceNoteCompactPlayButton';

/**
 * Full voice note player styled for the Night Reflection card (both read-only History view and edit mode).
 */
export const VoiceNotePlayer: React.FC<{
  voiceNoteId: string;
  durationSec?: number;
  numeralSystem: NumeralSystem;
  surfaceTheme?: 'night' | 'app';
  titleText?: string;
  onDelete?: () => void;
  onReRecord?: () => void;
}> = React.memo(
  ({
    voiceNoteId,
    durationSec = 0,
    numeralSystem,
    surfaceTheme = 'night',
    titleText = 'یادداشت صوتی شبانه',
    onDelete,
    onReRecord,
  }) => {
    const {isLoading, isPlaying, currentTime, duration, missingError, togglePlay, seekToRatio} =
      useVoiceAudioPlayer(voiceNoteId, durationSec);

    const effectiveDur = duration > 0 ? duration : durationSec;
    const ratio = effectiveDur > 0 ? Math.min(1, Math.max(0, currentTime / effectiveDur)) : 0;
    const isAppTheme = surfaceTheme === 'app';

    // Deterministic decorative waveform heights (static shape, tinted by real playback progress)
    const barHeights = [38, 62, 48, 86, 72, 42, 92, 66, 52, 80, 95, 58, 44, 76, 64, 46, 70, 54, 84, 42];

    const handleBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width <= 0) return;
      // RTL visual progress goes right-to-left
      const clickRatio = (rect.right - e.clientX) / rect.width;
      seekToRatio(clickRatio);
    };

    return (
      <div
        className={`p-3 rounded-2xl border space-y-2.5 ${
          isAppTheme
            ? 'glass-inset border-[var(--border-subtle)]'
            : 'bg-white/[0.09] border-white/16'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div
            className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${
              isAppTheme ? 'text-[var(--text-primary)]' : 'text-white'
            }`}
          >
            <Volume2
              className="h-3.5 w-3.5 shrink-0"
              style={{color: isAppTheme ? 'var(--accent)' : 'var(--night-tint)'}}
            />
            <span>{titleText}</span>
          </div>
          <span
            className={`text-[11px] font-bold tabular-nums ${
              isAppTheme ? 'text-[var(--text-muted)]' : 'text-white/75'
            }`}
            dir="ltr"
          >
            {formatVoiceDuration(currentTime, numeralSystem)} /{' '}
            {formatVoiceDuration(effectiveDur, numeralSystem)}
          </span>
        </div>

        {missingError ? (
          <div
            className={`flex items-center justify-between gap-2 text-[11px] rounded-xl px-3 py-2 border ${
              isAppTheme
                ? 'text-rose-500 bg-rose-500/10 border-rose-500/30'
                : 'text-rose-200 bg-rose-500/15 border-rose-400/30'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {missingError}
            </span>
            {onDelete && (
              <button
                type="button"
                onClick={onDelete}
                className="underline font-bold cursor-pointer shrink-0"
              >
                حذف
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void togglePlay()}
              aria-label={isPlaying ? 'مکث پخش یادداشت صوتی' : 'پخش یادداشت صوتی'}
              className="h-11 w-11 rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95"
              style={{
                background: 'var(--accent-grad)',
                color: 'var(--accent-contrast)',
                boxShadow: isAppTheme
                  ? '0 6px 16px -6px rgba(37, 99, 235, 0.35)'
                  : '0 8px 20px -6px var(--night-glow)',
              }}
            >
              {isLoading ? (
                <Loader2 className="h-4.5 w-4.5 animate-spin" />
              ) : isPlaying ? (
                <Pause className="h-4.5 w-4.5 fill-current" />
              ) : (
                <Play className="h-4.5 w-4.5 fill-current" />
              )}
            </button>

          <div
            role="slider"
            tabIndex={0}
            aria-label="نوار پیشرفت یادداشت صوتی"
            aria-valuemin={0}
            aria-valuemax={Math.round(effectiveDur)}
            aria-valuenow={Math.round(currentTime)}
            onClick={handleBarClick}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') seekToRatio(ratio + 0.08);
              if (e.key === 'ArrowRight') seekToRatio(ratio - 0.08);
            }}
            className={`flex-1 h-11 flex items-center gap-[3px] px-2 rounded-xl border cursor-pointer select-none ${
              isAppTheme
                ? 'bg-[var(--bg-surface)] border-[var(--border-subtle)]'
                : 'bg-white/[0.06] border-white/10'
            }`}
          >
            {barHeights.map((pct, i) => {
              const barRatio = (i + 0.5) / barHeights.length;
              const filled = barRatio <= ratio;
              return (
                <span
                  key={i}
                  className="flex-1 rounded-full transition-colors duration-150"
                  style={{
                    height: `${Math.max(22, Math.round(pct * 0.68))}%`,
                    backgroundColor: filled
                      ? isAppTheme
                        ? 'var(--accent)'
                        : 'var(--night-tint, #ffffff)'
                      : isAppTheme
                      ? 'var(--border-strong)'
                      : 'rgba(255, 255, 255, 0.24)',
                  }}
                />
              );
            })}
          </div>
        </div>
      )}

      {(onReRecord || onDelete) && (
        <div className="flex items-center justify-end gap-2 pt-0.5">
          {onReRecord && (
            <button
              type="button"
              onClick={onReRecord}
              className={`min-h-[36px] px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                isAppTheme
                  ? 'bg-[var(--bg-surface)] hover:bg-[var(--bg-inset)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                  : 'bg-white/10 hover:bg-white/16 border-white/14 text-white/90'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>ضبط مجدد</span>
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className={`min-h-[36px] px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                isAppTheme
                  ? 'bg-rose-500/12 hover:bg-rose-500/20 border-rose-500/30 text-rose-500'
                  : 'bg-rose-500/18 hover:bg-rose-500/28 border-rose-400/30 text-rose-100'
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>حذف صدا</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
  }
);

VoiceNotePlayer.displayName = 'VoiceNotePlayer';

/**
 * Interactive Voice Note Recorder inside NightReflectionCard, History edit mode, or Monthly Review.
 * Supports both legacy single-note mode and multi-note mode (`allowMultiple`) with add + per-note delete.
 */
export const VoiceNoteRecorder: React.FC<{
  dateKey: string;
  voiceNoteId?: string;
  voiceNoteDurationSec?: number;
  voiceNotes?: VoiceNoteAttachment[];
  allowMultiple?: boolean;
  numeralSystem: NumeralSystem;
  surfaceTheme?: 'night' | 'app';
  titleText?: string;
  subtitleText?: string;
  onVoiceNoteChange?: (meta: VoiceNoteMeta | null) => void;
  onVoiceNotesChange?: (notes: VoiceNoteAttachment[]) => void;
}> = ({
  dateKey,
  voiceNoteId,
  voiceNoteDurationSec,
  voiceNotes,
  allowMultiple = false,
  numeralSystem,
  surfaceTheme = 'night',
  titleText,
  subtitleText,
  onVoiceNoteChange,
  onVoiceNotesChange,
}) => {
  const isAppTheme = surfaceTheme === 'app';
  const [status, setStatus] = useState<'idle' | 'recording' | 'saving'>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [levels, setLevels] = useState<number[]>(() =>
    Array.from({length: VISUALIZER_BAR_COUNT}, () => 0.18)
  );

  // Normalize effective list of notes (works in both single-note and multi-note mode)
  const effectiveNotes: VoiceNoteAttachment[] = React.useMemo(() => {
    if (Array.isArray(voiceNotes) && voiceNotes.length > 0) {
      return voiceNotes;
    }
    if (voiceNoteId) {
      return [{id: voiceNoteId, durationSec: voiceNoteDurationSec ?? 0}];
    }
    return [];
  }, [voiceNotes, voiceNoteId, voiceNoteDurationSec]);

  const effectiveNotesRef = useRef<VoiceNoteAttachment[]>(effectiveNotes);
  effectiveNotesRef.current = effectiveNotes;

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const vizStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const stopFallbackTimerRef = useRef<number | null>(null);
  const startMsRef = useRef<number>(0);
  const cancelledRef = useRef<boolean>(false);
  const finalizedRef = useRef<boolean>(false);
  const startingRef = useRef<boolean>(false);
  const mountedRef = useRef<boolean>(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const teardownStream = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (stopFallbackTimerRef.current !== null) {
      window.clearTimeout(stopFallbackTimerRef.current);
      stopFallbackTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (vizStreamRef.current) {
      for (const track of vizStreamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      }
      vizStreamRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      }
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
    startingRef.current = false;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cancelledRef.current = true;
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // Ignore cleanup stop errors
      }
      teardownStream();
    };
  }, [teardownStream]);

  const finalizeRecording = useCallback(
    async (finalMime: string) => {
      if (finalizedRef.current) return;
      finalizedRef.current = true;

      const wasCancelled = cancelledRef.current;
      const durationSec = Math.max(1, Math.round((Date.now() - startMsRef.current) / 1000));
      const parts = [...chunksRef.current];
      chunksRef.current = [];
      teardownStream();

      if (wasCancelled) {
        setStatus('idle');
        setElapsedSec(0);
        return;
      }

      if (parts.length === 0) {
        setErrorMsg('صدایی دریافت نشد؛ لطفاً دسترسی میکروفون را بررسی کرده و دوباره ضبط کنید.');
        setStatus('idle');
        setElapsedSec(0);
        return;
      }

      try {
        const blob = new Blob(parts, {type: finalMime || 'audio/webm'});
        if (blob.size === 0) {
          setErrorMsg('فایل صوتی خالی بود؛ لطفاً دوباره ضبط کنید.');
          setStatus('idle');
          setElapsedSec(0);
          return;
        }

        const newId = `vn_${dateKey}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const createdAt = Date.now();
        const saved = await saveVoiceNote({
          id: newId,
          dateKey,
          blob,
          durationSec,
          createdAt,
        });

        if (!saved) {
          setErrorMsg('ذخیره صدا در دیتابیس محلی ناموفق بود.');
          setStatus('idle');
          setElapsedSec(0);
          return;
        }

        const newAttachment: VoiceNoteAttachment = {
          id: newId,
          durationSec,
          mimeType: finalMime || blob.type || 'audio/webm',
          createdAt,
        };

        if (allowMultiple && onVoiceNotesChange) {
          onVoiceNotesChange([...effectiveNotesRef.current, newAttachment]);
        } else {
          // Single-note replacement mode: remove previous voice note blob if replacing
          if (voiceNoteId && voiceNoteId !== newId) {
            void deleteVoiceNote(voiceNoteId);
          }
          if (onVoiceNotesChange) {
            onVoiceNotesChange([newAttachment]);
          }
          if (onVoiceNoteChange) {
            onVoiceNoteChange({
              voiceNoteId: newId,
              voiceNoteDurationSec: durationSec,
              voiceNoteMimeType: newAttachment.mimeType,
              voiceNoteCreatedAt: createdAt,
            });
          }
        }
      } catch {
        setErrorMsg('خطا هنگام ذخیره یادداشت صوتی.');
      } finally {
        setStatus('idle');
        setElapsedSec(0);
      }
    },
    [allowMultiple, dateKey, onVoiceNoteChange, onVoiceNotesChange, teardownStream, voiceNoteId]
  );

  const stopRecording = useCallback(
    (cancel = false) => {
      cancelledRef.current = cancel;
      const rec = mediaRecorderRef.current;
      if (rec && rec.state !== 'inactive') {
        const mimeSnapshot = rec.mimeType || 'audio/webm';
        try {
          if (!cancel) setStatus('saving');
          if (rec.state === 'recording' && typeof rec.requestData === 'function') {
            try {
              rec.requestData();
            } catch {
              // Ignore requestData unsupported errors
            }
          }
          rec.stop();
          if (stopFallbackTimerRef.current !== null) {
            window.clearTimeout(stopFallbackTimerRef.current);
          }
          // Safety net in case WebView MediaRecorder fails to emit onstop
          stopFallbackTimerRef.current = window.setTimeout(() => {
            if (!finalizedRef.current) {
              void finalizeRecording(mimeSnapshot);
            }
          }, 1800);
        } catch {
          if (!finalizedRef.current) {
            void finalizeRecording(mimeSnapshot);
          } else {
            teardownStream();
            setStatus('idle');
          }
        }
      } else {
        teardownStream();
        setStatus('idle');
      }
    },
    [finalizeRecording, teardownStream]
  );

  const startRecording = useCallback(async () => {
    if (startingRef.current || status !== 'idle') return;
    startingRef.current = true;
    setErrorMsg(null);
    setConfirmDeleteId(null);
    stopOtherVoicePlayers('__recorder__');

    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      startingRef.current = false;
      setErrorMsg('ضبط صدا نیازمند محیط امن (HTTPS یا اپ نصب‌شده) است.');
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      startingRef.current = false;
      setErrorMsg('ضبط صدا در این مرورگر یا دستگاه پشتیبانی نمی‌شود.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      if (!mountedRef.current) {
        for (const track of stream.getTracks()) {
          try {
            track.stop();
          } catch {
            // Ignore stop error on unmounted stream
          }
        }
        startingRef.current = false;
        return;
      }
      streamRef.current = stream;
      chunksRef.current = [];
      cancelledRef.current = false;
      finalizedRef.current = false;

      const mimeType = pickSupportedAudioMimeType();
      let recorder: MediaRecorder;
      try {
        recorder = mimeType
          ? new MediaRecorder(stream, {mimeType})
          : new MediaRecorder(stream);
      } catch {
        recorder = new MediaRecorder(stream);
      }
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        if (stopFallbackTimerRef.current !== null) {
          window.clearTimeout(stopFallbackTimerRef.current);
          stopFallbackTimerRef.current = null;
        }
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        void finalizeRecording(finalMime);
      };

      recorder.onerror = () => {
        finalizedRef.current = true;
        chunksRef.current = [];
        teardownStream();
        if (mountedRef.current) {
          setErrorMsg('خطا در ضبط صدا. لطفاً دسترسی میکروفون را بررسی کنید.');
          setStatus('idle');
        }
      };

      // Live audio level meter on a CLONED stream so WebAudio never mutes/hijacks MediaRecorder on Android/Safari
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
        if (AudioCtx && typeof stream.clone === 'function') {
          const vizStream = stream.clone();
          vizStreamRef.current = vizStream;
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          if (ctx.state === 'suspended') {
            void ctx.resume().catch(() => {});
          }
          const source = ctx.createMediaStreamSource(vizStream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          const freqData = new Uint8Array(analyser.frequencyBinCount);

          let lastUpdate = 0;
          const tickLevels = (ts: number) => {
            if (!audioCtxRef.current) return;
            if (ts - lastUpdate >= 70) {
              lastUpdate = ts;
              analyser.getByteFrequencyData(freqData);
              const next: number[] = [];
              for (let i = 0; i < VISUALIZER_BAR_COUNT; i++) {
                const bin = Math.min(
                  freqData.length - 1,
                  Math.floor((i * freqData.length) / VISUALIZER_BAR_COUNT)
                );
                const v = freqData[bin] / 255;
                next.push(Math.max(0.16, Math.min(1, 0.16 + v * 0.92)));
              }
              setLevels(next);
            }
            rafRef.current = window.requestAnimationFrame(tickLevels);
          };
          rafRef.current = window.requestAnimationFrame(tickLevels);
        }
      } catch {
        // Optional visualizer fallback
      }

      startMsRef.current = Date.now();
      setElapsedSec(0);
      try {
        recorder.start(250);
      } catch {
        recorder.start();
      }
      setStatus('recording');
      startingRef.current = false;

      timerRef.current = window.setInterval(() => {
        const sec = Math.floor((Date.now() - startMsRef.current) / 1000);
        setElapsedSec(sec);
        if (sec >= MAX_RECORD_SECONDS) {
          stopRecording(false);
        }
      }, 250);
    } catch (err) {
      teardownStream();
      setStatus('idle');
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMsg('دسترسی به میکروفون رد شد. لطفاً از تنظیمات مرورگر یا گوشی مجوز دهید.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setErrorMsg('میکروفونی روی دستگاه شناسایی نشد.');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setErrorMsg('میکروفون توسط برنامه دیگری در حال استفاده است.');
      } else {
        setErrorMsg('امکان شروع ضبط صدا وجود نداشت.');
      }
    }
  }, [status, finalizeRecording, teardownStream, stopRecording]);

  const handleDeleteNoteById = useCallback(
    async (targetId: string) => {
      await deleteVoiceNote(targetId);
      setConfirmDeleteId(null);

      if (allowMultiple && onVoiceNotesChange) {
        const nextList = effectiveNotesRef.current.filter((n) => n.id !== targetId);
        onVoiceNotesChange(nextList);
      } else {
        if (onVoiceNotesChange) {
          onVoiceNotesChange([]);
        }
        if (onVoiceNoteChange) {
          onVoiceNoteChange(null);
        }
      }
    },
    [allowMultiple, onVoiceNoteChange, onVoiceNotesChange]
  );

  const recordingBanner =
    status === 'recording' || status === 'saving' ? (
      <div
        className={`p-3.5 rounded-2xl border space-y-3 ${
          isAppTheme
            ? 'bg-rose-500/12 border-rose-500/35'
            : 'bg-rose-500/[0.15] border-rose-300/35'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div
            className={`inline-flex items-center gap-2 text-xs font-extrabold ${
              isAppTheme ? 'text-rose-500' : 'text-rose-100'
            }`}
          >
            <Mic
              className={`h-4 w-4 shrink-0 ${isAppTheme ? 'text-rose-500' : 'text-rose-300'}`}
            />
            <span>{status === 'saving' ? 'در حال ذخیره صدا...' : 'در حال ضبط یادداشت صوتی'}</span>
          </div>
          <span
            className={`text-sm font-black tabular-nums ${
              isAppTheme ? 'text-[var(--text-primary)]' : 'text-white'
            }`}
            dir="ltr"
          >
            {formatVoiceDuration(elapsedSec, numeralSystem)}
          </span>
        </div>

        {/* Real-time compositor-scaled level bars */}
        <div
          aria-hidden="true"
          className={`h-9 flex items-center gap-1 px-2.5 rounded-xl border ${
            isAppTheme ? 'bg-[var(--bg-surface)] border-[var(--border-subtle)]' : 'bg-black/20 border-white/10'
          }`}
        >
          {levels.map((lv, idx) => (
            <span
              key={idx}
              className={`flex-1 h-full rounded-full origin-center transition-transform duration-75 ${
                isAppTheme ? 'bg-rose-500/85' : 'bg-rose-300/90'
              }`}
              style={{transform: `scaleY(${lv.toFixed(2)})`}}
            />
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={status === 'saving'}
            onClick={() => stopRecording(false)}
            className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98] disabled:opacity-50"
          >
            {status === 'saving' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Square className="h-3.5 w-3.5 fill-current" />
            )}
            <span>توقف و ذخیره در حافظه</span>
          </button>
          <button
            type="button"
            disabled={status === 'saving'}
            onClick={() => stopRecording(true)}
            aria-label="لغو ضبط"
            className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50 ${
              isAppTheme
                ? 'glass-inset border-[var(--border-subtle)] text-[var(--text-secondary)]'
                : 'bg-white/10 hover:bg-white/18 border-white/15 text-white/90'
            }`}
          >
            <X className="h-4 w-4" />
            <span>لغو</span>
          </button>
        </div>
      </div>
    ) : null;

  // Multi-note list view (or single-note view when allowMultiple is false)
  if (!allowMultiple && effectiveNotes.length > 0 && status === 'idle') {
    const single = effectiveNotes[0];
    return (
      <div className="space-y-2">
        <VoiceNotePlayer
          voiceNoteId={single.id}
          durationSec={single.durationSec}
          numeralSystem={numeralSystem}
          surfaceTheme={surfaceTheme}
          titleText={titleText ?? (isAppTheme ? 'یادداشت صوتی ماهانه' : 'یادداشت صوتی شبانه')}
          onReRecord={() => void startRecording()}
          onDelete={() => setConfirmDeleteId(single.id)}
        />
        {confirmDeleteId === single.id && (
          <div
            className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
              isAppTheme
                ? 'bg-rose-500/12 border-rose-500/30'
                : 'bg-rose-500/20 border-rose-300/35'
            }`}
          >
            <span className={`font-bold ${isAppTheme ? 'text-rose-500' : 'text-rose-100'}`}>
              یادداشت صوتی برای همیشه حذف شود؟
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void handleDeleteNoteById(single.id)}
                className="min-h-[34px] px-3 rounded-lg bg-rose-500 text-white font-extrabold cursor-pointer"
              >
                حذف
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className={`min-h-[34px] px-2.5 rounded-lg font-bold cursor-pointer ${
                  isAppTheme
                    ? 'glass-inset text-[var(--text-primary)]'
                    : 'bg-white/12 text-white'
                }`}
              >
                انصراف
              </button>
            </div>
          </div>
        )}
        {errorMsg && (
          <p
            className={`text-[11px] font-bold flex items-center gap-1.5 ${
              isAppTheme ? 'text-rose-500' : 'text-rose-200'
            }`}
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{errorMsg}</span>
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {effectiveNotes.map((note, idx) => (
        <div key={note.id} className="space-y-2">
          <VoiceNotePlayer
            voiceNoteId={note.id}
            durationSec={note.durationSec}
            numeralSystem={numeralSystem}
            surfaceTheme={surfaceTheme}
            titleText={
              effectiveNotes.length > 1
                ? `یادداشت صوتی ${formatVoiceNumberLabel(idx + 1, numeralSystem)}`
                : titleText ?? (isAppTheme ? 'یادداشت صوتی ماهانه' : 'یادداشت صوتی شبانه')
            }
            onDelete={() => setConfirmDeleteId(note.id)}
          />
          {confirmDeleteId === note.id && (
            <div
              className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                isAppTheme
                  ? 'bg-rose-500/12 border-rose-500/30'
                  : 'bg-rose-500/20 border-rose-300/35'
              }`}
            >
              <span className={`font-bold ${isAppTheme ? 'text-rose-500' : 'text-rose-100'}`}>
                این یادداشت صوتی برای همیشه حذف شود؟
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleDeleteNoteById(note.id)}
                  className="min-h-[34px] px-3 rounded-lg bg-rose-500 text-white font-extrabold cursor-pointer"
                >
                  حذف
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className={`min-h-[34px] px-2.5 rounded-lg font-bold cursor-pointer ${
                    isAppTheme
                      ? 'glass-inset text-[var(--text-primary)]'
                      : 'bg-white/12 text-white'
                  }`}
                >
                  انصراف
                </button>
              </div>
            </div>
          )}
        </div>
      ))}

      {recordingBanner ?? (
        <button
          type="button"
          onClick={() => void startRecording()}
          className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-right cursor-pointer transition-colors ${
            isAppTheme
              ? 'glass-inset border-[var(--border-subtle)] hover:border-[var(--accent)]'
              : 'bg-white/[0.08] hover:bg-white/[0.13] border-white/15'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Mic
              className="h-5 w-5 shrink-0"
              style={{color: isAppTheme ? 'var(--accent)' : 'var(--night-tint)'}}
            />
            <div className="min-w-0">
              <div
                className={`text-xs font-extrabold ${
                  isAppTheme ? 'text-[var(--text-primary)]' : 'text-white'
                }`}
              >
                {effectiveNotes.length > 0
                  ? 'افزودن یادداشت صوتی جدید'
                  : titleText ?? 'ضبط یادداشت صوتی (اختیاری)'}
              </div>
              <div
                className={`text-[10.5px] truncate ${
                  isAppTheme ? 'text-[var(--text-muted)]' : 'text-white/65'
                }`}
              >
                {effectiveNotes.length > 0
                  ? 'ضبط ویس جدید در کنار یادداشت‌های قبلی'
                  : subtitleText ?? 'ذخیره آفلاین در دیتابیس محلی'}
              </div>
            </div>
          </div>
          <span
            className={`text-[11px] font-extrabold px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0 ${
              isAppTheme
                ? 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--accent)]'
                : 'bg-white/12 text-white'
            }`}
          >
            شروع ضبط
          </span>
        </button>
      )}

      {errorMsg && (
        <p
          className={`text-[11px] font-bold flex items-center gap-1.5 px-1 ${
            isAppTheme ? 'text-rose-500' : 'text-rose-200'
          }`}
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </p>
      )}
    </div>
  );
};

function formatVoiceNumberLabel(index: number, num: NumeralSystem): string {
  if (num !== 'fa') return String(index);
  const map: Record<string, string> = {
    '0': '۰',
    '1': '۱',
    '2': '۲',
    '3': '۳',
    '4': '۴',
    '5': '۵',
    '6': '۶',
    '7': '۷',
    '8': '۸',
    '9': '۹',
  };
  return String(index).replace(/\d/g, (d) => map[d] ?? d);
}
