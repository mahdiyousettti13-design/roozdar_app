import React, {useEffect, useState} from 'react';
import {Loader2, Music, Pause, Play, SkipBack, X} from 'lucide-react';
import {
  FOCUS_AUDIO_CATEGORY_MAP,
  FOCUS_AUDIO_TRACK_MAP,
  PlaylistPlayerSnapshot,
  playlistAudioPlayer,
} from '../lib/ambientAudio';

interface AmbientAudioTopBarProps {
  onOpenFocusRoom?: () => void;
}

export const AmbientAudioTopBar: React.FC<AmbientAudioTopBarProps> = React.memo(
  ({onOpenFocusRoom}) => {
    const [playerState, setPlayerState] = useState<PlaylistPlayerSnapshot>(() =>
      playlistAudioPlayer.getSnapshot()
    );

    useEffect(() => {
      const unsub = playlistAudioPlayer.subscribe(() => {
        setPlayerState({...playlistAudioPlayer.getSnapshot()});
      });
      return unsub;
    }, []);

    if (!playerState.trackId) return null;

    const track = FOCUS_AUDIO_TRACK_MAP.get(playerState.trackId);
    const cat = track ? FOCUS_AUDIO_CATEGORY_MAP.get(track.category) : undefined;
    const downloadedCount = playlistAudioPlayer.getOrderedDownloadedTracks().length;

    return (
      <div
        role="region"
        aria-label="پخش‌کننده صوت آرامش‌بخش تمرکز"
        data-no-swipe="true"
        className="relative z-20 mb-2.5 select-none"
      >
        <div
          className="w-full app-card border rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2"
          style={{borderColor: 'var(--border-strong)'}}
        >
          {/* Track info (tap to jump back to focus room if available) */}
          <button
            type="button"
            onClick={onOpenFocusRoom}
            className="flex items-center gap-2 min-w-0 flex-1 text-right cursor-pointer"
            title={track?.title || 'صوت آرامش‌بخش تمرکز'}
          >
            <span
              className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0"
              style={{
                backgroundColor: cat ? `${cat.color}22` : 'var(--accent-soft)',
                color: cat?.color || 'var(--accent)',
              }}
            >
              <Music className="h-3.5 w-3.5" />
            </span>
            <span className="text-[11.5px] font-extrabold text-[var(--text-primary)] truncate">
              {track?.title || 'صوت تمرکز'}
            </span>
          </button>

          {/* Transport Controls: Play/Pause | Next | Close */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (playerState.isPlaying) {
                  playlistAudioPlayer.pause();
                } else if (playerState.trackId) {
                  void playlistAudioPlayer.playTrack(playerState.trackId);
                }
              }}
              aria-label={playerState.isPlaying ? 'توقف موقت صوت' : 'پخش صوت'}
              title={playerState.isPlaying ? 'مکث' : 'پخش'}
              className="h-8 w-8 rounded-lg btn-accent-grad flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
            >
              {playerState.isLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : playerState.isPlaying ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => void playlistAudioPlayer.stepTrack(1)}
              disabled={downloadedCount < 2}
              aria-label="موسیقی بعدی"
              title="موسیقی بعدی"
              className="h-8 w-8 rounded-lg glass-inset border border-[var(--border-subtle)] hover:border-[var(--accent)] flex items-center justify-center text-[var(--text-primary)] disabled:opacity-35 cursor-pointer transition-colors"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => playlistAudioPlayer.stop(true)}
              aria-label="بستن و قطع موسیقی تمرکز"
              title="بستن موسیقی"
              className="h-8 w-8 rounded-lg glass-inset border border-[var(--border-subtle)] hover:border-rose-500/40 hover:text-rose-500 flex items-center justify-center text-[var(--text-muted)] cursor-pointer transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }
);

AmbientAudioTopBar.displayName = 'AmbientAudioTopBar';
