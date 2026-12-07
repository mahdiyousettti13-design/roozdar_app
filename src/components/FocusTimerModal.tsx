import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Download,
  Headphones,
  ListMusic,
  Loader2,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  SkipBack,
  SkipForward,
  Square,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AppSettings,
  FocusMode,
  SkillItem,
} from '../types';
import {formatDigits} from '../lib/jalali';
import {
  DownloadProgressState,
  DownloadedTrackMeta,
  FOCUS_AUDIO_CATEGORY_MAP,
  FOCUS_AUDIO_TRACK_MAP,
  FocusAudioTrack,
  PlaylistPlayerSnapshot,
  PreviewPlayerSnapshot,
  focusAudioStorage,
  formatAudioClock,
  formatAudioSize,
  playlistAudioPlayer,
  previewAudioPlayer,
} from '../lib/ambientAudio';
import {
  PersistentFocusTimerState,
  computeFocusTimerDisplay,
  focusTimerEngine,
} from '../lib/focusTimerEngine';
import {calculateFocusDirectCoins} from '../lib/gamification';
import {playTimerCompleteSound, triggerHaptic} from '../lib/feedback';
import {registerBackHandler} from '../lib/native';
import {RewardInline} from './RewardBadge';
import {CATEGORY_ICON_MAP, FocusAudioDownloadView} from './FocusAudioDownloadView';

export interface FocusTarget {
  taskId?: string;
  title: string;
  skillId?: string;
  goalId?: string;
  goalTitle?: string;
  goalColor?: string;
}

export interface FocusCompletionResult {
  taskId?: string;
  taskTitle: string;
  mode: FocusMode;
  durationMinutes: number;
  earnedTomato: boolean;
  rewardChoice?: 'xp' | 'coins';
  skillId?: string;
  goalId?: string;
}

interface FocusTimerModalProps {
  target: FocusTarget | null;
  selectableTasks?: FocusTarget[];
  settings: AppSettings;
  skills: SkillItem[];
  onClose: () => void;
  onCompleteSession: (result: FocusCompletionResult) => void;
}

export const FocusTimerModal: React.FC<FocusTimerModalProps> = ({
  target,
  selectableTasks = [],
  settings,
  skills,
  onClose,
  onCompleteSession,
}) => {
  const num = settings.numeralSystem;
  const focusCfg = settings.focusConfig;

  const [view, setView] = useState<'timer' | 'downloads'>('timer');
  const [timerState, setTimerState] = useState<PersistentFocusTimerState>(() =>
    focusTimerEngine.getState()
  );
  const [tickNow, setTickNow] = useState<number>(() => Date.now());
  const [lastEarnedNotice, setLastEarnedNotice] = useState<{
    minutes: number;
    coins: number;
  } | null>(null);
  const completionLockRef = useRef(false);

  const activeTarget = timerState.target ?? target;
  const mode = timerState.mode;
  const phase = timerState.phase;
  const pomoMinutes = timerState.pomoMinutes;
  const breakMinutes = timerState.breakMinutes;
  const running = timerState.running;

  // Downloadable Offline Audio Storage & Players
  const [downloadedMap, setDownloadedMap] = useState<Record<string, DownloadedTrackMeta>>(() =>
    focusAudioStorage.getDownloadedMap()
  );
  const [activeDownloads, setActiveDownloads] = useState<Record<string, DownloadProgressState>>(
    () => focusAudioStorage.getActiveDownloads()
  );
  const [previewState, setPreviewState] = useState<PreviewPlayerSnapshot>(() =>
    previewAudioPlayer.getSnapshot()
  );
  const [playerState, setPlayerState] = useState<PlaylistPlayerSnapshot>(() =>
    playlistAudioPlayer.getSnapshot()
  );
  const playbackMode = playerState.playbackMode;

  // Ordered playlist of downloaded tracks (oldest downloaded first so new downloads append neatly)
  const downloadedTracks = useMemo<FocusAudioTrack[]>(() => {
    return Object.values(downloadedMap)
      .sort((a, b) => a.downloadedAt - b.downloadedAt)
      .map((meta) => FOCUS_AUDIO_TRACK_MAP.get(meta.trackId))
      .filter((t): t is FocusAudioTrack => Boolean(t));
  }, [downloadedMap]);

  const activeDownloadCount = useMemo(
    () =>
      Object.values(activeDownloads).filter(
        (d) => d.status === 'downloading' || d.status === 'saving'
      ).length,
    [activeDownloads]
  );

  // Subscribe to wall-clock focus timer, audio storage, preview player, and playlist player
  useEffect(() => {
    const syncTimer = () => {
      setTimerState(focusTimerEngine.getState());
      setTickNow(Date.now());
    };
    syncTimer();
    const unsubTimer = focusTimerEngine.subscribe(syncTimer);
    void focusAudioStorage.init();
    const unsubStorage = focusAudioStorage.subscribe(() => {
      setDownloadedMap({...focusAudioStorage.getDownloadedMap()});
      setActiveDownloads({...focusAudioStorage.getActiveDownloads()});
    });
    const unsubPreview = previewAudioPlayer.subscribe(() => {
      setPreviewState({...previewAudioPlayer.getSnapshot()});
    });
    const unsubPlayer = playlistAudioPlayer.subscribe(() => {
      setPlayerState({...playlistAudioPlayer.getSnapshot()});
    });
    return () => {
      unsubTimer();
      unsubStorage();
      unsubPreview();
      unsubPlayer();
    };
  }, []);

  // Keep selected playlist track valid when tracks are downloaded or deleted
  useEffect(() => {
    if (downloadedTracks.length === 0) {
      if (playerState.trackId !== null) {
        playlistAudioPlayer.stop(true);
      }
      return;
    }
    const stillExists =
      playerState.trackId && downloadedTracks.some((t) => t.id === playerState.trackId);
    if (!stillExists) {
      playlistAudioPlayer.selectTrackWithoutPlaying(downloadedTracks[0].id);
    }
  }, [downloadedTracks, playerState.trackId]);

  // Initialize or resume persistent focus session when modal opens (never reset running session or stop background music)
  useEffect(() => {
    if (!target) {
      previewAudioPlayer.stop();
      setView('timer');
      setLastEarnedNotice(null);
      return;
    }
    focusTimerEngine.initForTarget(
      target,
      focusCfg.pomodoroMinutes || 25,
      focusCfg.breakMinutes || 5
    );
    setView('timer');
    setLastEarnedNotice(null);
  }, [target, focusCfg.pomodoroMinutes, focusCfg.breakMinutes]);

  // Stop only download preview player on unmount (keep background playlist & focus timer alive)
  useEffect(() => {
    return () => {
      previewAudioPlayer.stop();
    };
  }, []);

  const handleClose = useCallback(() => {
    previewAudioPlayer.stop();
    setLastEarnedNotice(null);
    setView('timer');
    onClose();
  }, [onClose]);

  // Android hardware back button handling
  useEffect(() => {
    if (!target) return;
    return registerBackHandler(() => {
      if (view === 'downloads') {
        previewAudioPlayer.stop();
        setView('timer');
        return true;
      }
      handleClose();
      return true;
    });
  }, [target, view, handleClose]);

  // Smooth wall-clock tick while running (resilient across screen-off / calls / backgrounding)
  useEffect(() => {
    if (!target || !running) return;
    setTickNow(Date.now());
    const id = window.setInterval(() => {
      setTickNow(Date.now());
    }, 250);
    return () => window.clearInterval(id);
  }, [target, running]);

  const display = useMemo(
    () => computeFocusTimerDisplay(timerState, tickNow),
    [timerState, tickNow]
  );

  // Detect Pomodoro phase completion from exact wall-clock diff
  useEffect(() => {
    if (!target || !timerState.active || timerState.mode !== 'pomodoro' || !timerState.running) {
      completionLockRef.current = false;
      return;
    }
    if (!display.phaseCompleted || completionLockRef.current) return;
    completionLockRef.current = true;

    focusTimerEngine.pause();
    playTimerCompleteSound(settings.soundEnabled);
    triggerHaptic([50, 40, 80], settings.hapticsEnabled);

    if (timerState.phase === 'focus') {
      const earnedCoins = calculateFocusDirectCoins(timerState.pomoMinutes);
      const resolved = timerState.target ?? target;
      onCompleteSession({
        taskId: resolved.taskId,
        taskTitle: resolved.title,
        mode: 'pomodoro',
        durationMinutes: timerState.pomoMinutes,
        earnedTomato: false,
        rewardChoice: 'coins',
        skillId: resolved.skillId,
        goalId: resolved.goalId,
      });
      if (settings.gamificationEnabled) {
        setLastEarnedNotice({minutes: timerState.pomoMinutes, coins: earnedCoins});
      }
      focusTimerEngine.setPhase('break', true);
    } else {
      focusTimerEngine.setPhase('focus', true);
    }
  }, [
    target,
    timerState.active,
    timerState.mode,
    timerState.running,
    timerState.phase,
    timerState.pomoMinutes,
    timerState.target,
    display.phaseCompleted,
    settings.soundEnabled,
    settings.hapticsEnabled,
    settings.gamificationEnabled,
    onCompleteSession,
  ]);

  if (!target || !activeTarget || typeof document === 'undefined') return null;

  const linkedSkill = skills.find((s) => s.id === activeTarget.skillId);
  const remainingSeconds = display.remainingSec;
  const elapsedSeconds = display.elapsedSec;

  const switchMode = (nextMode: FocusMode) => {
    setLastEarnedNotice(null);
    focusTimerEngine.switchMode(nextMode);
  };

  const adjustPomodoro = (delta: number) => {
    focusTimerEngine.adjustPomodoro(delta);
  };

  const adjustBreak = (delta: number) => {
    focusTimerEngine.adjustBreak(delta);
  };

  const handleReset = () => {
    setLastEarnedNotice(null);
    focusTimerEngine.reset();
  };

  const handleFinishSession = () => {
    const workedMinutes =
      mode === 'pomodoro'
        ? Math.max(1, Math.round(elapsedSeconds / 60))
        : Math.floor(elapsedSeconds / 60);

    if (workedMinutes < 1) {
      focusTimerEngine.clearSession();
      handleClose();
      return;
    }

    playTimerCompleteSound(settings.soundEnabled);
    triggerHaptic([35, 30, 60], settings.hapticsEnabled);
    onCompleteSession({
      taskId: activeTarget.taskId,
      taskTitle: activeTarget.title,
      mode,
      durationMinutes: workedMinutes,
      earnedTomato: false,
      rewardChoice: 'coins',
      skillId: activeTarget.skillId,
      goalId: activeTarget.goalId,
    });
    focusTimerEngine.clearSession();
    handleClose();
  };

  // Playlist Transport Handlers
  const currentTrack =
    downloadedTracks.find((t) => t.id === playerState.trackId) ?? downloadedTracks[0] ?? null;

  const handlePlayPausePlaylist = () => {
    if (!currentTrack) return;
    if (playerState.isPlaying) {
      playlistAudioPlayer.pause();
    } else {
      void playlistAudioPlayer.playTrack(currentTrack.id);
    }
  };

  const handleStopPlaylist = () => {
    playlistAudioPlayer.stop(false);
  };

  const handleStepTrack = (delta: 1 | -1) => {
    void playlistAudioPlayer.stepTrack(delta);
  };

  const cyclePlaybackMode = () => {
    playlistAudioPlayer.cyclePlaybackMode();
  };

  const handlePlayFromDownloadView = (trackId: string) => {
    setView('timer');
    void playlistAudioPlayer.playTrack(trackId);
  };

  // Display time
  const displaySeconds = mode === 'pomodoro' ? remainingSeconds : elapsedSeconds;
  const mins = Math.floor(displaySeconds / 60);
  const secs = displaySeconds % 60;
  const timeText = formatDigits(
    `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
    num
  );

  // Dial progress
  const totalSecForPhase = display.totalPhaseSec;
  const ringProgress =
    mode === 'pomodoro'
      ? totalSecForPhase > 0
        ? Math.max(0, Math.min(1, (totalSecForPhase - remainingSeconds) / totalSecForPhase))
        : 0
      : Math.min(1, (elapsedSeconds % 900) / 900);

  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ringProgress);
  const currentWorkedPreview =
    mode === 'pomodoro' ? pomoMinutes : Math.max(1, Math.floor(elapsedSeconds / 60));
  const previewCoins = calculateFocusDirectCoins(currentWorkedPreview);

  const playbackModeLabel =
    playbackMode === 'sequential'
      ? 'پخش متوالی'
      : playbackMode === 'repeat_one'
      ? 'تکرار همین صوت'
      : 'پخش تکی';

  return createPortal(
    <AnimatePresence>
      <motion.div
        initial={{opacity: 0, y: 14}}
        animate={{opacity: 1, y: 0}}
        exit={{opacity: 0, y: 14}}
        transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-label="اتاق تمرکز عمیق"
        className="fixed inset-0 z-[75] w-full h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col overflow-hidden"
      >
        {/* Subtle Full-Screen Theme-Matched Ambient Glow */}
        {!settings.performanceMode && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <div
              className="absolute -top-24 right-[-15%] h-80 w-80 rounded-full opacity-40"
              style={{
                background: 'radial-gradient(circle, var(--orb-1) 0%, transparent 70%)',
              }}
            />
            <div
              className="absolute bottom-[-10%] left-[-15%] h-80 w-80 rounded-full opacity-35"
              style={{
                background: 'radial-gradient(circle, var(--orb-2) 0%, transparent 70%)',
              }}
            />
          </div>
        )}

        <div className="relative z-10 flex flex-col h-full w-full overflow-hidden">
          {view === 'downloads' ? (
            <FocusAudioDownloadView
              num={num}
              downloadedMap={downloadedMap}
              activeDownloads={activeDownloads}
              previewState={previewState}
              currentlyPlayingTrackId={playerState.trackId}
              isPlaylistPlaying={playerState.isPlaying}
              timerRunning={running}
              timerDisplayText={timeText}
              onBack={() => setView('timer')}
              onPlayDownloadedTrack={handlePlayFromDownloadView}
              onPausePlaylist={() => playlistAudioPlayer.pause()}
            />
          ) : (
            <>
              {/* Sticky Full-Screen Page Header */}
              <header className="shrink-0 pt-safe px-4 pb-3 border-b border-[var(--border-subtle)] app-card-glass">
                <div className="max-w-lg mx-auto flex items-center justify-between gap-2.5 pt-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={handleClose}
                      aria-label="بازگشت از صفحه تمرکز"
                      className="h-10 px-2.5 rounded-xl glass-inset border border-[var(--border-subtle)] hover:border-[var(--accent)] flex items-center gap-1 text-xs font-extrabold text-[var(--text-primary)] hover:text-[var(--accent)] shrink-0 cursor-pointer transition-colors"
                    >
                      <ArrowRight className="h-4 w-4" />
                      <span>بازگشت</span>
                    </button>

                    <div className="min-w-0">
                      <div className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--accent)]">
                        <Timer className="h-3 w-3 shrink-0" />
                        <span>اتاق تمرکز عمیق</span>
                      </div>
                      <h1 className="text-sm sm:text-base font-black text-[var(--text-primary)] truncate leading-tight">
                        {activeTarget.title}
                      </h1>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setView('downloads')}
                    className="h-10 px-2.5 rounded-xl glass-inset border border-[var(--border-strong)] hover:border-[var(--accent)] flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--text-primary)] hover:text-[var(--accent)] shrink-0 cursor-pointer transition-colors"
                    title="دانلود موسیقی آرامش‌بخش"
                  >
                    {activeDownloadCount > 0 ? (
                      <Loader2 className="h-4 w-4 text-[var(--accent)] animate-spin shrink-0" />
                    ) : (
                      <Download className="h-4 w-4 text-[var(--accent)] shrink-0" />
                    )}
                    <span className="hidden xs:inline">موسیقی</span>
                    {downloadedTracks.length > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-black tabular-nums leading-none">
                        {formatDigits(downloadedTracks.length, num)}
                      </span>
                    )}
                  </button>
                </div>
              </header>

              {/* Full-Height Scrollable Main Focus Content */}
              <div className="flex-1 overflow-y-auto px-4 py-4 pb-safe">
                <div className="max-w-lg mx-auto space-y-4 pb-10">
                  {/* Linked Skill / Goal Chips */}
                  {((settings.gamificationEnabled && linkedSkill) || activeTarget.goalTitle) && (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {settings.gamificationEnabled && linkedSkill && (
                        <div className="px-2.5 py-1 rounded-xl glass-inset text-[11px] font-bold flex items-center gap-1.5 text-[var(--text-secondary)]">
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{backgroundColor: linkedSkill.color}}
                          />
                          <span>مهارت: {linkedSkill.name}</span>
                        </div>
                      )}
                      {activeTarget.goalTitle && (
                        <div className="px-2.5 py-1 rounded-xl glass-inset text-[11px] font-bold flex items-center gap-1.5 text-[var(--text-secondary)]">
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{backgroundColor: activeTarget.goalColor || 'var(--accent)'}}
                          />
                          <span>هدف: {activeTarget.goalTitle}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Quick Task Picker when opened from generic Focus button */}
                  {!target.taskId && selectableTasks.length > 0 && !running && (
                    <div className="app-card p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold text-[var(--text-secondary)]">
                          انتخاب سریع از کارهای امروز:
                        </span>
                        {activeTarget.taskId && (
                          <button
                            type="button"
                            onClick={() => focusTimerEngine.setTarget(target)}
                            className="text-[10.5px] font-bold text-[var(--accent)] hover:underline cursor-pointer"
                          >
                            بازگشت به تمرکز آزاد
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                        {selectableTasks.map((tItem) => {
                          const isChosen = activeTarget.taskId === tItem.taskId;
                          return (
                            <button
                              key={tItem.taskId || tItem.title}
                              type="button"
                              onClick={() => focusTimerEngine.setTarget(tItem)}
                              className={`min-h-[34px] px-2.5 py-1 app-control border text-[11px] font-bold inline-flex items-center gap-1.5 text-right cursor-pointer transition-all ${
                                isChosen
                                  ? 'btn-accent-grad border-transparent'
                                  : 'bg-[var(--bg-surface)]/70 border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                              }`}
                            >
                              {tItem.goalColor && (
                                <span
                                  className="h-2 w-2 rounded-full shrink-0"
                                  style={{backgroundColor: isChosen ? '#fff' : tItem.goalColor}}
                                />
                              )}
                              <span className="truncate max-w-[200px]">{tItem.title}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {lastEarnedNotice && (
                    <div className="px-3.5 py-2.5 app-control bg-amber-500/12 border border-amber-500/35 flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-amber-600 dark:text-amber-300 inline-flex items-center gap-1.5">
                        <Coins className="h-4 w-4 shrink-0" />
                        {formatDigits(`${lastEarnedNotice.minutes} دقیقه`, num)} تمرکز ثبت شد!
                      </span>
                      <span className="font-black text-amber-600 dark:text-amber-300 tabular-nums">
                        <RewardInline coins={lastEarnedNotice.coins} numeralSystem={num} />
                      </span>
                    </div>
                  )}

                  {/* Timer Card */}
                  <section className="app-card p-4 sm:p-5 space-y-4">
                    {/* Mode Switcher: Pomodoro vs Stopwatch */}
                    <div className="grid grid-cols-2 gap-1 p-1 app-control glass-inset">
                      <button
                        type="button"
                        onClick={() => switchMode('pomodoro')}
                        className={`min-h-[38px] text-xs font-bold app-control cursor-pointer transition-all ${
                          mode === 'pomodoro' ? 'btn-accent-grad' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        پومودورو (شمارش معکوس)
                      </button>
                      <button
                        type="button"
                        onClick={() => switchMode('stopwatch')}
                        className={`min-h-[38px] text-xs font-bold app-control cursor-pointer transition-all ${
                          mode === 'stopwatch' ? 'btn-accent-grad' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        کرنومتر (تمرکز عمیق)
                      </button>
                    </div>

                    {/* Pomodoro Phase & Quick Duration Config */}
                    {mode === 'pomodoro' && (
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={running}
                            onClick={() => focusTimerEngine.setPhase('focus', true)}
                            className={`px-2.5 py-1.5 app-control font-bold cursor-pointer disabled:opacity-50 ${
                              phase === 'focus'
                                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                                : 'text-[var(--text-muted)]'
                            }`}
                          >
                            تمرکز ({formatDigits(pomoMinutes, num)} د)
                          </button>
                          <button
                            type="button"
                            disabled={running}
                            onClick={() => focusTimerEngine.setPhase('break', true)}
                            className={`px-2.5 py-1.5 app-control font-bold cursor-pointer disabled:opacity-50 ${
                              phase === 'break'
                                ? 'bg-emerald-500/15 text-emerald-500'
                                : 'text-[var(--text-muted)]'
                            }`}
                          >
                            استراحت ({formatDigits(breakMinutes, num)} د)
                          </button>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={running}
                            onClick={() =>
                              phase === 'focus' ? adjustPomodoro(-5) : adjustBreak(-1)
                            }
                            aria-label="کاهش زمان"
                            className="h-8 w-8 app-control glass-inset text-xs font-black text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
                          >
                            -
                          </button>
                          <button
                            type="button"
                            disabled={running}
                            onClick={() =>
                              phase === 'focus' ? adjustPomodoro(5) : adjustBreak(1)
                            }
                            aria-label="افزایش زمان"
                            className="h-8 w-8 app-control glass-inset text-xs font-black text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Circular Timer Dial */}
                    <div className="flex flex-col items-center justify-center py-2">
                      <div className="relative h-56 w-56 flex items-center justify-center">
                        {!settings.performanceMode && (
                          <div
                            aria-hidden="true"
                            className={`pointer-events-none absolute -inset-3 rounded-full transition-opacity ${
                              running ? 'aura-breathe opacity-100' : 'opacity-45'
                            }`}
                            style={{
                              background:
                                phase === 'break'
                                  ? 'radial-gradient(circle, rgba(16,185,129,0.42) 0%, rgba(16,185,129,0.16) 44%, transparent 72%)'
                                  : 'radial-gradient(circle, var(--accent-glow) 0%, color-mix(in srgb, var(--accent-glow) 34%, transparent) 44%, transparent 72%)',
                            }}
                          />
                        )}
                        <svg
                          className="relative z-10 h-full w-full -rotate-90"
                          viewBox="0 0 200 200"
                        >
                          <circle
                            cx="100"
                            cy="100"
                            r={radius}
                            fill="none"
                            stroke="var(--border-subtle)"
                            strokeWidth="10"
                          />
                          <circle
                            cx="100"
                            cy="100"
                            r={radius}
                            fill="none"
                            stroke={phase === 'break' ? '#10b981' : 'var(--accent)'}
                            strokeWidth="10"
                            strokeLinecap="round"
                            strokeDasharray={circumference}
                            strokeDashoffset={dashOffset}
                            style={{transition: 'stroke-dashoffset 450ms linear'}}
                          />
                        </svg>
                        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center">
                          <span
                            className="text-5xl font-black tabular-nums tracking-tight text-[var(--text-primary)]"
                            dir="ltr"
                          >
                            {timeText}
                          </span>
                          <span className="text-xs font-bold text-[var(--text-muted)] mt-1.5">
                            {mode === 'pomodoro'
                              ? phase === 'focus'
                                ? 'در حال تمرکز'
                                : 'زمان استراحت'
                              : formatDigits(
                                  `${Math.floor(elapsedSeconds / 60)} دقیقه تمرکز`,
                                  num
                                )}
                          </span>
                          {settings.gamificationEnabled && phase === 'focus' && (
                            <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-500 tabular-nums">
                              <Coins className="h-3.5 w-3.5 shrink-0" />
                              <RewardInline coins={previewCoins} numeralSystem={num} />
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Primary Timer Controls */}
                    <div className="flex items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleReset}
                        aria-label="بازنشانی تایمر"
                        className="h-12 w-12 app-control glass-inset flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <RotateCcw className="h-5 w-5" />
                      </button>

                      <motion.button
                        type="button"
                        whileTap={{scale: 0.95}}
                        onClick={() => {
                          setLastEarnedNotice(null);
                          focusTimerEngine.toggleRunning();
                        }}
                        className="h-12 px-8 app-control btn-accent-grad font-extrabold text-sm inline-flex items-center gap-2 cursor-pointer"
                      >
                        {running ? (
                          <Pause className="h-4.5 w-4.5" />
                        ) : (
                          <Play className="h-4.5 w-4.5" />
                        )}
                        <span>{running ? 'توقف موقت' : 'شروع تمرکز'}</span>
                      </motion.button>

                      <button
                        type="button"
                        onClick={handleFinishSession}
                        disabled={
                          mode === 'pomodoro'
                            ? elapsedSeconds < 1
                            : elapsedSeconds < 60
                        }
                        aria-label="ثبت و پایان جلسه"
                        className="h-12 px-4 app-control glass-inset border border-emerald-500/35 text-emerald-600 dark:text-emerald-400 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>ثبت</span>
                      </button>
                    </div>
                  </section>

                  {/* ==================== OFFLINE DOWNLOADED MUSIC PLAYLIST ==================== */}
                  <section className="app-card p-4 space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <ListMusic className="h-5 w-5 text-[var(--accent)] shrink-0" />
                        <div className="min-w-0">
                          <h2 className="text-xs sm:text-sm font-black text-[var(--text-primary)] truncate">
                            موسیقی آرامش‌بخش (آفلاین)
                          </h2>
                          {downloadedTracks.length > 0 && (
                            <p className="text-[10.5px] text-[var(--text-muted)] tabular-nums">
                              {formatDigits(`${downloadedTracks.length} صوت در لیست پخش`, num)}
                            </p>
                          )}
                        </div>
                      </div>

                      {downloadedTracks.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setView('downloads')}
                          className="min-h-[34px] px-2.5 rounded-xl glass-inset border border-[var(--border-strong)] hover:border-[var(--accent)] text-[11px] font-extrabold text-[var(--accent)] inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>دانلود موسیقی</span>
                        </button>
                      )}
                    </div>

                    {/* Active background download pill */}
                    {activeDownloadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setView('downloads')}
                        className="w-full px-3 py-2 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/30 flex items-center justify-between gap-2 text-[11px] font-extrabold text-[var(--accent)] cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                          <span>
                            {formatDigits(
                              `${activeDownloadCount} موسیقی در حال دانلود در پوشه دیتای برنامه...`,
                              num
                            )}
                          </span>
                        </span>
                        <span>مشاهده</span>
                      </button>
                    )}

                    {downloadedTracks.length === 0 ? (
                      /* EMPTY STATE WHEN NO AUDIO IS DOWNLOADED */
                      <div className="py-7 px-4 rounded-2xl glass-inset text-center space-y-3">
                        <Headphones className="mx-auto h-9 w-9 text-[var(--accent)]" />
                        <div className="space-y-1">
                          <h3 className="text-sm font-black text-[var(--text-primary)]">
                            شما هیچ موسیقی دانلود شده‌ای ندارید
                          </h3>
                          <p className="text-[11px] text-[var(--text-muted)] max-w-xs mx-auto leading-relaxed">
                            از بخش دانلود موسیقی می‌توانید صداهای طبیعت، باران، رودخانه و شومینه را تستی گوش دهید و در پوشه دیتای برنامه دانلود کنید.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setView('downloads')}
                          className="min-h-[42px] px-5 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer active:scale-[0.97] transition-transform"
                        >
                          <Download className="h-4 w-4" />
                          <span>دانلود موسیقی</span>
                        </button>
                      </div>
                    ) : (
                      /* ACTIVE PLAYLIST PLAYER + TRACK LIST */
                      <div className="space-y-3">
                        {currentTrack && (() => {
                          const cat = FOCUS_AUDIO_CATEGORY_MAP.get(currentTrack.category);
                          const CatIcon = CATEGORY_ICON_MAP[currentTrack.category];
                          const totalDur = playerState.duration || currentTrack.durationSec;
                          return (
                            <div className="p-3.5 rounded-2xl glass-inset border border-[var(--border-strong)] space-y-3">
                              {/* Track Info */}
                              <div className="flex items-center gap-2.5">
                                <CatIcon
                                  className="h-6 w-6 shrink-0"
                                  style={{color: cat?.color ?? '#3b82f6'}}
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="text-sm font-black text-[var(--text-primary)] truncate">
                                    {currentTrack.title}
                                  </div>
                                  <div className="text-[10.5px] font-bold text-[var(--text-muted)] flex items-center gap-2">
                                    <span>{cat?.title}</span>
                                    <span>·</span>
                                    <span
                                      className={
                                        playerState.isPlaying ? 'text-[var(--accent)]' : ''
                                      }
                                    >
                                      {playerState.isLoading
                                        ? 'در حال آماده‌سازی...'
                                        : playerState.isPlaying
                                        ? 'در حال پخش'
                                        : playerState.currentTime > 0
                                        ? 'متوقف‌شده (مکث)'
                                        : 'آماده پخش'}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Seek Slider */}
                              <div className="space-y-1">
                                <input
                                  type="range"
                                  dir="ltr"
                                  min={0}
                                  max={Math.max(1, Math.floor(totalDur))}
                                  value={Math.min(
                                    Math.floor(totalDur),
                                    Math.floor(playerState.currentTime)
                                  )}
                                  onChange={(e) =>
                                    playlistAudioPlayer.seek(Number(e.target.value))
                                  }
                                  aria-label="جابه‌جایی در زمان موسیقی"
                                  className="w-full accent-[var(--accent)] cursor-pointer"
                                />
                                <div
                                  dir="ltr"
                                  className="flex items-center justify-between text-[10px] font-bold text-[var(--text-muted)] tabular-nums"
                                >
                                  <span>{formatAudioClock(playerState.currentTime, num)}</span>
                                  <span>{formatAudioClock(totalDur, num)}</span>
                                </div>
                              </div>

                              {/* Transport Controls: Prev | Play/Pause | Stop | Next */}
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleStepTrack(-1)}
                                  disabled={downloadedTracks.length < 2}
                                  aria-label="موسیقی قبلی"
                                  title="موسیقی قبلی"
                                  className="h-10 w-10 rounded-xl bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-primary)] disabled:opacity-35 cursor-pointer hover:border-[var(--accent)] transition-colors"
                                >
                                  <SkipForward className="h-4.5 w-4.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={handlePlayPausePlaylist}
                                  aria-label={playerState.isPlaying ? 'مکث موسیقی' : 'پخش موسیقی'}
                                  className="h-11 px-5 rounded-xl btn-accent-grad font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.96] transition-transform"
                                >
                                  {playerState.isLoading ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : playerState.isPlaying ? (
                                    <Pause className="h-4 w-4" />
                                  ) : (
                                    <Play className="h-4 w-4" />
                                  )}
                                  <span>{playerState.isPlaying ? 'مکث' : 'پخش'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={handleStopPlaylist}
                                  disabled={
                                    !playerState.isPlaying && playerState.currentTime === 0
                                  }
                                  aria-label="استپ (توقف کامل)"
                                  title="استپ (توقف کامل)"
                                  className="h-10 px-3 rounded-xl bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] flex items-center justify-center gap-1 text-[11px] font-extrabold text-[var(--text-secondary)] hover:text-rose-500 hover:border-rose-500/40 disabled:opacity-35 cursor-pointer transition-colors"
                                >
                                  <Square className="h-3.5 w-3.5 fill-current" />
                                  <span>استپ</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleStepTrack(1)}
                                  disabled={downloadedTracks.length < 2}
                                  aria-label="موسیقی بعدی"
                                  title="موسیقی بعدی"
                                  className="h-10 w-10 rounded-xl bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-primary)] disabled:opacity-35 cursor-pointer hover:border-[var(--accent)] transition-colors"
                                >
                                  <SkipBack className="h-4.5 w-4.5" />
                                </button>
                              </div>

                              {/* Sequential Mode Toggle + Volume Control */}
                              <div className="flex items-center gap-2 pt-1.5 border-t border-[var(--border-subtle)]">
                                <button
                                  type="button"
                                  onClick={cyclePlaybackMode}
                                  className={`min-h-[34px] px-2.5 rounded-xl text-[10.5px] font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-all border ${
                                    playbackMode !== 'single'
                                      ? 'bg-[var(--accent-soft)] border-[var(--accent)]/40 text-[var(--accent)]'
                                      : 'bg-[var(--bg-surface)]/70 border-[var(--border-subtle)] text-[var(--text-muted)]'
                                  }`}
                                  title="تغییر حالت پخش متوالی / تکرار"
                                >
                                  {playbackMode === 'repeat_one' ? (
                                    <Repeat1 className="h-3.5 w-3.5 shrink-0" />
                                  ) : (
                                    <Repeat className="h-3.5 w-3.5 shrink-0" />
                                  )}
                                  <span>{playbackModeLabel}</span>
                                </button>

                                <div className="flex-1 flex items-center gap-1.5 min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => playlistAudioPlayer.toggleMute()}
                                    aria-label={playerState.muted ? 'وصل صدا' : 'بی‌صدا'}
                                    className="h-7 w-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0 cursor-pointer"
                                  >
                                    {playerState.muted || playerState.volume === 0 ? (
                                      <VolumeX className="h-4 w-4" />
                                    ) : (
                                      <Volume2 className="h-4 w-4 text-[var(--accent)]" />
                                    )}
                                  </button>
                                  <input
                                    type="range"
                                    min={0}
                                    max={1}
                                    step={0.05}
                                    value={playerState.muted ? 0 : playerState.volume}
                                    onChange={(e) =>
                                      playlistAudioPlayer.setVolume(Number(e.target.value))
                                    }
                                    aria-label="تنظیم بلندی صدا"
                                    className="flex-1 min-w-0 accent-[var(--accent)] cursor-pointer"
                                  />
                                  <span className="text-[10px] font-bold text-[var(--text-muted)] tabular-nums w-8 text-left shrink-0">
                                    {formatDigits(
                                      `${Math.round((playerState.muted ? 0 : playerState.volume) * 100)}٪`,
                                      num
                                    )}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })()}

                        {/* Downloaded Playlist Track Rows */}
                        <ul className="space-y-1.5 max-h-60 overflow-y-auto">
                          {downloadedTracks.map((track, idx) => {
                            const isCurrent = currentTrack?.id === track.id;
                            const isThisPlaying = isCurrent && playerState.isPlaying;
                            const meta = downloadedMap[track.id];
                            const cat = FOCUS_AUDIO_CATEGORY_MAP.get(track.category);
                            return (
                              <li
                                key={track.id}
                                className={`p-2.5 rounded-xl flex items-center justify-between gap-2 transition-colors border ${
                                  isCurrent
                                    ? 'bg-[var(--accent-soft)] border-[var(--accent)]/40'
                                    : 'glass-inset border-transparent hover:border-[var(--border-subtle)]'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isThisPlaying) {
                                      playlistAudioPlayer.pause();
                                    } else {
                                      void playlistAudioPlayer.playTrack(track.id);
                                    }
                                  }}
                                  className="flex items-center gap-2.5 min-w-0 flex-1 text-right cursor-pointer"
                                >
                                  <span
                                    className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 text-[11px] font-black tabular-nums ${
                                      isCurrent
                                        ? 'btn-accent-grad'
                                        : 'bg-[var(--bg-surface)]/80 text-[var(--text-muted)]'
                                    }`}
                                  >
                                    {isThisPlaying ? (
                                      <Pause className="h-3.5 w-3.5" />
                                    ) : isCurrent ? (
                                      <Play className="h-3.5 w-3.5" />
                                    ) : (
                                      formatDigits(idx + 1, num)
                                    )}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <div
                                      className={`text-xs font-extrabold truncate ${
                                        isCurrent
                                          ? 'text-[var(--accent)]'
                                          : 'text-[var(--text-primary)]'
                                      }`}
                                    >
                                      {track.title}
                                    </div>
                                    <div className="text-[10px] font-semibold text-[var(--text-muted)] flex items-center gap-1.5 tabular-nums">
                                      <span>{cat?.shortLabel}</span>
                                      <span>·</span>
                                      <span dir="ltr">
                                        {formatAudioClock(track.durationSec, num)}
                                      </span>
                                      <span>·</span>
                                      <span>
                                        {formatAudioSize(meta?.sizeBytes ?? track.sizeBytes, num)}
                                      </span>
                                    </div>
                                  </div>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isCurrent) {
                                      playlistAudioPlayer.stop(true);
                                    }
                                    void focusAudioStorage.deleteTrack(track.id);
                                  }}
                                  aria-label={`حذف ${track.title}`}
                                  title="حذف از پوشه دیتای برنامه"
                                  className="h-8 w-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 shrink-0 cursor-pointer transition-colors"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                  </section>
                </div>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
};
