import React, {useMemo, useState} from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  CloudRain,
  Download,
  Flame,
  HardDrive,
  Headphones,
  Loader2,
  Moon,
  Music,
  Play,
  RotateCcw,
  Snowflake,
  Square,
  Timer,
  Trash2,
  Trees,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import type {NumeralSystem} from '../types';
import {formatDigits} from '../lib/jalali';
import {
  DownloadProgressState,
  DownloadedTrackMeta,
  FOCUS_AUDIO_CATALOG,
  FOCUS_AUDIO_CATEGORIES,
  FOCUS_AUDIO_CATEGORY_MAP,
  FocusAudioCategoryId,
  FocusAudioTrack,
  PreviewPlayerSnapshot,
  focusAudioStorage,
  formatAudioClock,
  formatAudioDurationShort,
  formatAudioSize,
  previewAudioPlayer,
} from '../lib/ambientAudio';

export const CATEGORY_ICON_MAP: Record<
  FocusAudioCategoryId,
  React.FC<{className?: string; style?: React.CSSProperties}>
> = {
  rain: CloudRain,
  water: Waves,
  wind: Wind,
  nature: Trees,
  snow: Snowflake,
  sea: Waves,
  night: Moon,
  fire: Flame,
  music: Music,
};

interface FocusAudioDownloadViewProps {
  num: NumeralSystem;
  downloadedMap: Record<string, DownloadedTrackMeta>;
  activeDownloads: Record<string, DownloadProgressState>;
  previewState: PreviewPlayerSnapshot;
  currentlyPlayingTrackId: string | null;
  isPlaylistPlaying: boolean;
  timerRunning: boolean;
  timerDisplayText: string;
  onBack: () => void;
  onPlayDownloadedTrack: (trackId: string) => void;
  onPausePlaylist: () => void;
}

type SortMode = 'topic' | 'smallest' | 'downloaded';

export const FocusAudioDownloadView: React.FC<FocusAudioDownloadViewProps> = ({
  num,
  downloadedMap,
  activeDownloads,
  previewState,
  currentlyPlayingTrackId,
  isPlaylistPlaying,
  timerRunning,
  timerDisplayText,
  onBack,
  onPlayDownloadedTrack,
  onPausePlaylist,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | FocusAudioCategoryId>('all');
  const [sortMode, setSortMode] = useState<SortMode>('topic');

  const downloadedCount = Object.keys(downloadedMap).length;

  const countByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of FOCUS_AUDIO_CATALOG) {
      map[t.category] = (map[t.category] ?? 0) + 1;
    }
    return map;
  }, []);

  const filteredTracks = useMemo(() => {
    let list = FOCUS_AUDIO_CATALOG.filter((track) => {
      if (selectedCategory !== 'all' && track.category !== selectedCategory) return false;
      if (sortMode === 'downloaded' && !downloadedMap[track.id]) return false;
      return true;
    });

    if (sortMode === 'smallest') {
      list = [...list].sort((a, b) => a.sizeBytes - b.sizeBytes);
    } else if (sortMode === 'downloaded') {
      list = [...list].sort(
        (a, b) =>
          (downloadedMap[b.id]?.downloadedAt ?? 0) -
          (downloadedMap[a.id]?.downloadedAt ?? 0)
      );
    }
    return list;
  }, [selectedCategory, sortMode, downloadedMap]);

  const groupedByCategory = useMemo(() => {
    const groups: Array<{
      categoryId: FocusAudioCategoryId;
      tracks: FocusAudioTrack[];
    }> = [];
    for (const cat of FOCUS_AUDIO_CATEGORIES) {
      const tracks = filteredTracks.filter((t) => t.category === cat.id);
      if (tracks.length > 0) {
        groups.push({categoryId: cat.id, tracks});
      }
    }
    return groups;
  }, [filteredTracks]);

  const handleTogglePreview = (track: FocusAudioTrack) => {
    if (isPlaylistPlaying) {
      onPausePlaylist();
    }
    previewAudioPlayer.togglePreview(track);
  };

  const renderTrackCard = (track: FocusAudioTrack) => {
    const cat = FOCUS_AUDIO_CATEGORY_MAP.get(track.category);
    const CatIcon = CATEGORY_ICON_MAP[track.category];
    const downloadedMeta = downloadedMap[track.id];
    const isDownloaded = Boolean(downloadedMeta);
    const dlState = activeDownloads[track.id];
    const isDownloading = dlState?.status === 'downloading' || dlState?.status === 'saving';
    const hasError = dlState?.status === 'error';

    const isPreviewLoading =
      previewState.trackId === track.id && previewState.status === 'loading';
    const isPreviewPlaying =
      previewState.trackId === track.id && previewState.status === 'playing';
    const isPreviewError =
      previewState.trackId === track.id && previewState.status === 'error';
    const previewPct =
      previewState.sampleLengthSec > 0
        ? Math.min(100, (previewState.elapsedSec / previewState.sampleLengthSec) * 100)
        : 0;

    const isActiveInPlaylist = currentlyPlayingTrackId === track.id && isPlaylistPlaying;

    return (
      <div
        key={track.id}
        className={`app-card p-3.5 space-y-2.5 transition-colors ${
          isDownloaded
            ? 'border-emerald-500/35'
            : isPreviewPlaying || isDownloading
            ? 'border-[var(--accent)]/45'
            : ''
        }`}
      >
        <div className="flex items-start gap-2.5">
          {/* Category Icon */}
          <CatIcon
            className="h-5 w-5 shrink-0 mt-0.5"
            style={{color: cat?.color ?? '#3b82f6'}}
          />

          {/* Track Title, Description & Real Metadata */}
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="text-sm font-black text-[var(--text-primary)] leading-snug">
                {track.title}
              </h3>
              {isDownloaded && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>دانلودشده</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
              {track.description}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] font-bold text-[var(--text-secondary)] pt-0.5 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3 text-[var(--accent)]" />
                {formatAudioDurationShort(track.durationSec, num)}
                <span className="text-[var(--text-muted)]" dir="ltr">
                  ({formatAudioClock(track.durationSec, num)})
                </span>
              </span>
              <span className="inline-flex items-center gap-1">
                <HardDrive className="h-3 w-3 text-[var(--text-muted)]" />
                {formatAudioSize(downloadedMeta?.sizeBytes ?? track.sizeBytes, num)}
              </span>
              <span className="text-[10px] text-[var(--text-muted)]">
                {formatDigits(`${track.bitrateKbps} kbps`, num)}
              </span>
            </div>
          </div>
        </div>

        {/* Live Middle-Track Preview Bar */}
        {(isPreviewPlaying || isPreviewLoading) && (
          <div className="p-2.5 rounded-xl glass-inset border border-[var(--accent)]/30 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[10.5px] font-extrabold text-[var(--accent)]">
              <span className="inline-flex items-center gap-1.5">
                {isPreviewLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Headphones className="h-3.5 w-3.5" />
                )}
                <span>
                  {isPreviewLoading
                    ? `در حال بارگذاری نمونه از دقیقه ${formatAudioClock(previewState.startOffsetSec, num)}...`
                    : `پخش تستی از میانه صوت (${formatAudioClock(previewState.startOffsetSec, num)})`}
                </span>
              </span>
              {isPreviewPlaying && (
                <span className="tabular-nums" dir="ltr">
                  {formatAudioClock(previewState.elapsedSec, num)} /{' '}
                  {formatAudioClock(previewState.sampleLengthSec, num)}
                </span>
              )}
            </div>
            <div className="h-1.5 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  isPreviewLoading ? 'w-1/3 animate-pulse' : ''
                }`}
                style={{
                  width: isPreviewLoading ? undefined : `${previewPct}%`,
                  background: 'var(--accent-grad)',
                }}
              />
            </div>
          </div>
        )}

        {isPreviewError && previewState.error && (
          <div className="px-2.5 py-1.5 rounded-xl bg-amber-500/12 border border-amber-500/30 text-[10.5px] font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{previewState.error}</span>
          </div>
        )}

        {/* Active Download Progress Bar */}
        {isDownloading && dlState && (
          <div className="p-2.5 rounded-xl glass-inset border border-[var(--accent)]/35 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold">
              <span className="text-[var(--accent)] inline-flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                <span>
                  {dlState.status === 'saving'
                    ? 'در حال ذخیره در دیتای برنامه...'
                    : 'در حال دانلود در پوشه دیتای برنامه...'}
                </span>
              </span>
              <span className="text-[var(--text-primary)] tabular-nums">
                {formatDigits(`${dlState.percent}٪`, num)}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{
                  width: `${Math.max(3, dlState.percent)}%`,
                  background: 'var(--accent-grad)',
                }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-bold text-[var(--text-muted)] tabular-nums">
              <span>
                {formatAudioSize(dlState.receivedBytes, num)} از{' '}
                {formatAudioSize(dlState.totalBytes || track.sizeBytes, num)}
              </span>
              <button
                type="button"
                onClick={() => void focusAudioStorage.cancelDownload(track.id)}
                className="text-rose-500 hover:underline font-extrabold cursor-pointer"
              >
                لغو دانلود
              </button>
            </div>
          </div>
        )}

        {/* Download Error Message */}
        {hasError && dlState?.error && (
          <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-[10.5px] font-bold text-rose-700 dark:text-rose-300 space-y-1.5 leading-relaxed">
            <div className="flex items-start gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>{dlState.error}</span>
            </div>
            <div className="flex items-center gap-2 justify-end">
              <button
                type="button"
                onClick={() => focusAudioStorage.clearDownloadError(track.id)}
                className="text-[10px] font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                بستن
              </button>
              <button
                type="button"
                onClick={() => void focusAudioStorage.downloadTrack(track)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-300 text-[10px] font-extrabold cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>تلاش مجدد</span>
              </button>
            </div>
          </div>
        )}

        {/* Action Buttons Row */}
        <div className="flex items-center gap-2 pt-0.5">
          {/* Preview from middle button */}
          <button
            type="button"
            onClick={() => handleTogglePreview(track)}
            className={`flex-1 min-h-[38px] px-2.5 app-control text-[11.5px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-all border ${
              isPreviewPlaying || isPreviewLoading
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'glass-inset border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
            }`}
          >
            {isPreviewLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
            ) : isPreviewPlaying ? (
              <Square className="h-3 w-3 fill-current shrink-0" />
            ) : (
              <Headphones className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>
              {isPreviewLoading
                ? 'در حال اتصال...'
                : isPreviewPlaying
                ? 'توقف تست'
                : 'پخش تستی'}
            </span>
          </button>

          {/* Download / Play / Delete */}
          {isDownloaded ? (
            <>
              <button
                type="button"
                onClick={() => {
                  previewAudioPlayer.stop();
                  onPlayDownloadedTrack(track.id);
                }}
                className="flex-1 min-h-[38px] px-3 app-control btn-accent-grad text-[11.5px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 shrink-0" />
                <span>{isActiveInPlaylist ? 'در حال پخش' : 'پخش در لیست'}</span>
              </button>
              <button
                type="button"
                onClick={() => void focusAudioStorage.deleteTrack(track.id)}
                aria-label={`حذف ${track.title}`}
                title="حذف از حافظه برنامه"
                className="h-[38px] w-[38px] app-control glass-inset border border-rose-500/30 text-rose-500 hover:bg-rose-500/12 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          ) : isDownloading ? (
            <button
              type="button"
              onClick={() => void focusAudioStorage.cancelDownload(track.id)}
              className="flex-1 min-h-[38px] px-3 app-control border border-rose-500/35 bg-rose-500/10 text-rose-600 dark:text-rose-300 text-[11.5px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <X className="h-3.5 w-3.5 shrink-0" />
              <span>لغو ({formatDigits(`${dlState?.percent ?? 0}٪`, num)})</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void focusAudioStorage.downloadTrack(track)}
              className="flex-1 min-h-[38px] px-3 app-control btn-accent-grad text-[11.5px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-transform"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span>دانلود کامل</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full w-full overflow-hidden">
      {/* Sticky Top Header */}
      <header className="shrink-0 pt-safe px-4 pb-3 border-b border-[var(--border-subtle)] app-card-glass">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-2.5 pt-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                previewAudioPlayer.stop();
                onBack();
              }}
              aria-label="بازگشت به اتاق تمرکز"
              className="h-10 px-2.5 rounded-xl glass-inset border border-[var(--border-subtle)] hover:border-[var(--accent)] flex items-center gap-1 text-xs font-extrabold text-[var(--text-primary)] hover:text-[var(--accent)] shrink-0 cursor-pointer transition-colors"
            >
              <ArrowRight className="h-4 w-4" />
              <span>بازگشت</span>
            </button>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-[var(--text-primary)] truncate leading-tight">
                مرکز دانلود موسیقی تمرکز
              </h2>
              <p className="text-[10.5px] text-[var(--text-muted)] truncate">
                {formatDigits(`${FOCUS_AUDIO_CATALOG.length} صوت در ${FOCUS_AUDIO_CATEGORIES.length} موضوع`, num)}
              </p>
            </div>
          </div>

          {timerRunning && (
            <button
              type="button"
              onClick={() => {
                previewAudioPlayer.stop();
                onBack();
              }}
              className="px-2.5 py-1.5 rounded-xl btn-accent-grad text-[11px] font-black inline-flex items-center gap-1 tabular-nums shrink-0 cursor-pointer"
              title="بازگشت به تایمر در حال اجرا"
            >
              <Timer className="h-3.5 w-3.5" />
              <span dir="ltr">{timerDisplayText}</span>
            </button>
          )}
        </div>
      </header>

      {/* Scrollable Catalog Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4 pb-safe">
        <div className="max-w-lg mx-auto space-y-3.5 pb-10">
          {/* Sort Controls */}
          <div className="grid grid-cols-3 gap-1 p-1 app-control glass-inset">
            {(
              [
                {id: 'topic', label: 'دسته‌بندی موضوعی'},
                {id: 'smallest', label: 'کم‌حجم‌ترین'},
                {
                  id: 'downloaded',
                  label: `دانلودشده‌ها (${formatDigits(downloadedCount, num)})`,
                },
              ] as Array<{id: SortMode; label: string}>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortMode(opt.id)}
                className={`min-h-[34px] px-1.5 app-control text-[10.5px] font-extrabold cursor-pointer transition-all truncate ${
                  sortMode === opt.id
                    ? 'btn-accent-grad'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Horizontal Topic Category Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`min-h-[34px] px-3 rounded-xl text-[11px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-all border ${
                selectedCategory === 'all'
                  ? 'btn-accent-grad border-transparent'
                  : 'glass-inset border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              همه ({formatDigits(FOCUS_AUDIO_CATALOG.length, num)})
            </button>
            {FOCUS_AUDIO_CATEGORIES.map((cat) => {
              const Icon = CATEGORY_ICON_MAP[cat.id];
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`min-h-[34px] px-2.5 rounded-xl text-[11px] font-extrabold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer transition-all border ${
                    active
                      ? 'btn-accent-grad border-transparent'
                      : 'glass-inset border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  <Icon
                    className="h-3.5 w-3.5 shrink-0"
                    style={{color: active ? undefined : cat.color}}
                  />
                  <span>{cat.shortLabel}</span>
                  <span className="text-[10px] opacity-80 tabular-nums">
                    ({formatDigits(countByCategory[cat.id] ?? 0, num)})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Track List (Grouped by topic or flat sorted) */}
          {filteredTracks.length === 0 ? (
            <div className="app-card p-8 text-center space-y-2">
              <Music className="h-8 w-8 mx-auto text-[var(--text-muted)] opacity-60" />
              <div className="text-sm font-extrabold text-[var(--text-primary)]">
                {sortMode === 'downloaded'
                  ? 'هنوز موسیقی دانلود نکرده‌اید'
                  : 'موسیقی با این فیلتر پیدا نشد'}
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                {sortMode === 'downloaded'
                  ? 'به حالت «دسته‌بندی موضوعی» برگردید و صداهای دلخواه خود را دانلود کنید.'
                  : 'موضوع یا فیلتر انتخاب‌شده را تغییر دهید.'}
              </p>
            </div>
          ) : sortMode === 'topic' && selectedCategory === 'all' ? (
            <div className="space-y-5">
              {groupedByCategory.map(({categoryId, tracks}) => {
                const cat = FOCUS_AUDIO_CATEGORY_MAP.get(categoryId)!;
                const Icon = CATEGORY_ICON_MAP[categoryId];
                return (
                  <section key={categoryId} className="space-y-2">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <Icon className="h-4.5 w-4.5 shrink-0" style={{color: cat.color}} />
                        <div className="min-w-0">
                          <h3 className="text-xs sm:text-sm font-black text-[var(--text-primary)] leading-tight">
                            {cat.title}
                          </h3>
                          <p className="text-[10px] text-[var(--text-muted)] truncate">
                            {cat.subtitle}
                          </p>
                        </div>
                      </div>
                      <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg glass-inset text-[var(--text-muted)] tabular-nums shrink-0">
                        {formatDigits(`${tracks.length} صوت`, num)}
                      </span>
                    </div>
                    <div className="space-y-2">{tracks.map(renderTrackCard)}</div>
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">{filteredTracks.map(renderTrackCard)}</div>
          )}
        </div>
      </div>
    </div>
  );
};
