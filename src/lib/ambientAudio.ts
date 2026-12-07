import {Capacitor, type PluginListenerHandle} from '@capacitor/core';
import {Directory, Filesystem} from '@capacitor/filesystem';
import type {NumeralSystem} from '../types';
import {formatDigits} from './jalali';

export type FocusAudioCategoryId =
  | 'rain'
  | 'water'
  | 'wind'
  | 'nature'
  | 'snow'
  | 'sea'
  | 'night'
  | 'fire'
  | 'music';

export interface FocusAudioCategoryDef {
  id: FocusAudioCategoryId;
  title: string;
  shortLabel: string;
  subtitle: string;
  color: string;
}

export interface FocusAudioTrack {
  id: string;
  title: string;
  description: string;
  category: FocusAudioCategoryId;
  url: string;
  sizeBytes: number;
  durationSec: number;
  bitrateKbps: number;
}

export interface DownloadedTrackMeta {
  trackId: string;
  fileName: string;
  sizeBytes: number;
  durationSec: number;
  downloadedAt: number;
  storageType: 'capacitor_data' | 'indexeddb';
}

export interface DownloadProgressState {
  trackId: string;
  receivedBytes: number;
  totalBytes: number;
  percent: number;
  status: 'downloading' | 'saving' | 'error';
  error?: string;
  corsBlocked?: boolean;
}

export type PlaylistPlaybackMode = 'sequential' | 'repeat_one' | 'single';

export const FOCUS_AUDIO_CATEGORIES: FocusAudioCategoryDef[] = [
  {
    id: 'rain',
    title: 'باران و رعدوبرق',
    shortLabel: 'باران',
    subtitle: 'ریزش آرام باران پاییزی و طوفان',
    color: '#3b82f6',
  },
  {
    id: 'water',
    title: 'آب و رودخانه',
    shortLabel: 'رودخانه',
    subtitle: 'جریان زلال آب و رودهای کوهستانی',
    color: '#06b6d4',
  },
  {
    id: 'wind',
    title: 'باد و نسیم',
    shortLabel: 'باد',
    subtitle: 'وزش نسیم آرام، برگ‌ها و باد زمستانی',
    color: '#64748b',
  },
  {
    id: 'nature',
    title: 'طبیعت و پرندگان',
    shortLabel: 'طبیعت',
    subtitle: 'آواز پرندگان، جنگل و آرامش دشت',
    color: '#10b981',
  },
  {
    id: 'snow',
    title: 'برف و زمستان',
    shortLabel: 'برف',
    subtitle: 'بارش برف و هوای زمستانی عمیق',
    color: '#0ea5e9',
  },
  {
    id: 'sea',
    title: 'دریا و امواج',
    shortLabel: 'دریا',
    subtitle: 'ریتم موج‌های ساحل و اقیانوس',
    color: '#0284c7',
  },
  {
    id: 'night',
    title: 'آرامش شب',
    shortLabel: 'شب',
    subtitle: 'سکوت و نواهای ملایم شبانه',
    color: '#6366f1',
  },
  {
    id: 'fire',
    title: 'آتش و شومینه',
    shortLabel: 'آتش',
    subtitle: 'گرمای شعله و ترق‌تروق هیزم',
    color: '#f97316',
  },
  {
    id: 'music',
    title: 'طبیعت با موسیقی',
    shortLabel: 'موسیقی',
    subtitle: 'ترکیب ملودی آرام با صدای طبیعت',
    color: '#8b5cf6',
  },
];

export const FOCUS_AUDIO_CATEGORY_MAP = new Map<FocusAudioCategoryId, FocusAudioCategoryDef>(
  FOCUS_AUDIO_CATEGORIES.map((c) => [c.id, c])
);

/**
 * 29 unique relaxing audio tracks curated from the user's links
 * with exact verified Content-Length byte sizes and MP3 header durations.
 */
export const FOCUS_AUDIO_CATALOG: FocusAudioTrack[] = [
  // --- باران و رعدوبرق (2) ---
  {
    id: 'rain_autumn',
    title: 'صدای باران پاییزی',
    description: 'بارش ملایم و یکنواخت باران برای تمرکز سریع',
    category: 'rain',
    url: 'https://dl4.fara-download.ir/dl/2020/11/24/audio_5fbce970b46b5.mp3',
    sizeBytes: 2850513,
    durationSec: 184,
    bitrateKbps: 128,
  },
  {
    id: 'rain_thunderstorm',
    title: 'صدای باران و رعد و برق',
    description: 'باران پرطنین همراه با رعد و برق باکیفیت بالا',
    category: 'rain',
    url: 'https://dl4.fara-download.ir/audio/nature/rain/2021/11/10%20Minutes%20of%20Rain%20and%20Thunderstorm%20Sound%20320.mp3',
    sizeBytes: 24038924,
    durationSec: 600,
    bitrateKbps: 320,
  },

  // --- آب و رودخانه (7) ---
  {
    id: 'water_mountain_river',
    title: 'رودخانه کوهستانی و پرقدرت',
    description: 'جریان پرانرژی آب در دل کوهستان برای حذف نویز محیط',
    category: 'water',
    url: 'https://dl4.fara-download.ir/dl2/voice/nature/water/Relaxing%20Mountain%20River.mp3',
    sizeBytes: 11536627,
    durationSec: 721,
    bitrateKbps: 128,
  },
  {
    id: 'water_river_birds_30m',
    title: 'صدای رودخانه و پرندگان',
    description: 'نیم ساعت صدای جاری رود همراه با چهچهه پرندگان',
    category: 'water',
    url: 'https://dl4.fara-download.ir/dl2/voice/nature/water/relaxing%20water%20and%20birds%2030min.mp3',
    sizeBytes: 28467555,
    durationSec: 1779,
    bitrateKbps: 128,
  },
  {
    id: 'water_river_calm',
    title: 'صدای آب رودخانه آرام',
    description: 'جریان آرام و طولانی یک‌ساعته آب رودخانه',
    category: 'water',
    url: 'https://dl4.fara-download.ir/2025/12/week-2/Water%20River%20Calm.mp3',
    sizeBytes: 87020984,
    durationSec: 3624,
    bitrateKbps: 192,
  },
  {
    id: 'water_instant_sleep',
    title: 'آرام‌بخش رودخانه و آب',
    description: 'صدای پیوسته و عمیق آب مناسب مطالعه و آرامش طولانی',
    category: 'water',
    url: 'https://dl4.fara-download.ir/2025/11/sound/water/Sounds%20of%20Water%20for%20INSTANT%20Sleep.mp3',
    sizeBytes: 88021870,
    durationSec: 3663,
    bitrateKbps: 192,
  },
  {
    id: 'water_forest_river',
    title: 'صدای رودخانه و پرندگانِ طبیعت',
    description: 'ترکیب آرامش‌بخش نهر جنگلی و صدای طبیعی پرندگان',
    category: 'water',
    url: 'https://dl4.fara-download.ir/2025/11/sound/Nature%20Sounds%20of%20a%20Forest%20River%20for%20Relaxing.mp3',
    sizeBytes: 91119909,
    durationSec: 3795,
    bitrateKbps: 192,
  },
  {
    id: 'water_sounds_relax',
    title: 'صدای آب آرامش‌بخش',
    description: 'بیش از یک ساعت صدای یکنواخت و خالص آب',
    category: 'water',
    url: 'https://dl4.fara-download.ir/audio/relax/water/Water_Sounds_Relaxation.mp3',
    sizeBytes: 94127470,
    durationSec: 3922,
    bitrateKbps: 192,
  },
  {
    id: 'water_deep_relax_2h',
    title: 'صدای آب برای آرامش عمیق',
    description: 'فایل بسیار طولانی دو ساعته برای جلسات سنگین تمرکز',
    category: 'water',
    url: 'https://dl4.fara-download.ir/2025/11/sound/water/water%20sound%20for%20relaxing%202.mp3',
    sizeBytes: 174220045,
    durationSec: 7253,
    bitrateKbps: 192,
  },

  // --- باد و نسیم (3) ---
  {
    id: 'wind_winter_calm',
    title: 'صدای باد آرام زمستانی',
    description: 'وزش پیوسته و سرد باد زمستانی برای تمرکز بی‌وقفه',
    category: 'wind',
    url: 'https://dl4.fara-download.ir/2025/12/week-2/%F0%9F%92%A8%20Winter%20wind%20Ambience%20with%20Icy%20Howling%20Wind%20Sounds%20for%20Sleeping.mp3',
    sizeBytes: 88021314,
    durationSec: 3664,
    bitrateKbps: 192,
  },
  {
    id: 'wind_breezy_calm',
    title: 'صدای باد آرام',
    description: 'نسیم ملایم و آرامش‌بخش یک‌ساعته',
    category: 'wind',
    url: 'https://dl4.fara-download.ir/2025/12/week-2/Breezy%20Calm%20CALMING%20WIND%20Sounds.mp3',
    sizeBytes: 90110956,
    durationSec: 3751,
    bitrateKbps: 192,
  },
  {
    id: 'wind_leaves',
    title: 'صدای باد آرامش‌بخش و برگ‌های درختان',
    description: 'خش‌خش ملایم برگ‌ها در وزش نسیم طبیعی',
    category: 'wind',
    url: 'https://dl4.fara-download.ir/2025/12/week-2/Relaxing%20Wind%20Sounds%20for%20Sleeping.mp3',
    sizeBytes: 92833124,
    durationSec: 3864,
    bitrateKbps: 192,
  },

  // --- طبیعت و پرندگان (4) ---
  {
    id: 'nature_meadow_meditation',
    title: 'صدای طبیعت، پرندگان و حشرات در دشت',
    description: 'یک ساعت فضای زنده و آرام دشت برای مدیتیشن و مطالعه',
    category: 'nature',
    url: 'https://dl4.fara-download.ir/2025/11/sound/Relaxing%20Nature%20Meditation.mp3',
    sizeBytes: 58061177,
    durationSec: 3600,
    bitrateKbps: 128,
  },
  {
    id: 'nature_forest_gentle',
    title: 'صدای ملایم طبیعت',
    description: 'فضای آرام و لطیف اعماق جنگل',
    category: 'nature',
    url: 'https://dl4.fara-download.ir/2025/11/sound/Sound%20in%20the%20Forest%20-%20Gentle%20Ambient.mp3',
    sizeBytes: 120691744,
    durationSec: 5025,
    bitrateKbps: 192,
  },
  {
    id: 'nature_bird_song',
    title: 'صدای آواز طبیعت',
    description: 'هم‌نوایی دلنشین پرندگان و فضای صبحگاهی جنگل',
    category: 'nature',
    url: 'https://dl4.fara-download.ir/2025/11/sound/Relaxing%20Nature%20Bird%20Sounds%20for%20Sleeping%20and%20Meditation.mp3',
    sizeBytes: 121557078,
    durationSec: 5058,
    bitrateKbps: 192,
  },
  {
    id: 'nature_beautiful_birds_2h',
    title: 'صدای زیبای پرندگان در طبیعت',
    description: 'دو ساعت کامل آواز پرندگان در فضای باز',
    category: 'nature',
    url: 'https://dl4.fara-download.ir/2025/12/week-1/Beautiful%20Birds%20Nature%20Relaxation.mp3',
    sizeBytes: 173567625,
    durationSec: 7230,
    bitrateKbps: 192,
  },

  // --- برف و زمستان (4) ---
  {
    id: 'snow_soft',
    title: 'صدای برف',
    description: 'بارش ساکت و سبک دانه‌های برف',
    category: 'snow',
    url: 'https://dl4.fara-download.ir/audio/sound_effect/nature/snow/snow%20sound.mp3',
    sizeBytes: 7510144,
    durationSec: 313,
    bitrateKbps: 192,
  },
  {
    id: 'snow_and_wind',
    title: 'صدای برف و باد',
    description: 'ترکیب دلنشین ریزش برف با نسیم زمستانی',
    category: 'snow',
    url: 'https://dl4.fara-download.ir/audio/sound_effect/nature/snow/snowfall%20sound.mp3',
    sizeBytes: 12038272,
    durationSec: 502,
    bitrateKbps: 192,
  },
  {
    id: 'snow_blizzard',
    title: 'صدای بارش برف و بوران زمستانی',
    description: 'بوران پیوسته مانند نویز سفید طبیعی برای تمرکز',
    category: 'snow',
    url: 'https://dl4.fara-download.ir/audio/sound_effect/nature/snow/winter%20snow%20sound.mp3',
    sizeBytes: 14426240,
    durationSec: 601,
    bitrateKbps: 192,
  },
  {
    id: 'snow_icy_storm',
    title: 'صدای باریدن برف و باد سوزناک زمستانی',
    description: 'طوفان برف و زوزه باد یخی با پوشانندگی بالای صدا',
    category: 'snow',
    url: 'https://dl4.fara-download.ir/audio/sound_effect/nature/snow/Snow%20Storm%20Ambience%20with%20Icy%20Howling.mp3',
    sizeBytes: 14624896,
    durationSec: 609,
    bitrateKbps: 192,
  },

  // --- دریا و امواج (2) ---
  {
    id: 'sea_waves_calm',
    title: 'صدای امواج آب',
    description: 'موج‌های کوتاه و آرام ساحلی با کیفیت ۳۲۰',
    category: 'sea',
    url: 'https://dl4.fara-download.ir/2025/12/week-1/Sea_Waves.mp3',
    sizeBytes: 6471104,
    durationSec: 160,
    bitrateKbps: 320,
  },
  {
    id: 'sea_big_waves',
    title: 'امواج بلند دریا',
    description: 'صدای پرقدرت و عمیق موج‌های بلند اقیانوس',
    category: 'sea',
    url: 'https://dl4.fara-download.ir/2025/12/week-1/Big_Sea_Waves.mp3',
    sizeBytes: 14970944,
    durationSec: 373,
    bitrateKbps: 320,
  },

  // --- آرامش شب (2) ---
  {
    id: 'night_jungle',
    title: 'صدای شب در جنگل',
    description: 'آوای آرام شبانگاهی جنگل و جیرجیرک‌ها',
    category: 'night',
    url: 'https://dl4.fara-download.ir/audio/nature/night/night_jungle.mp3',
    sizeBytes: 3384028,
    durationSec: 211,
    bitrateKbps: 128,
  },
  {
    id: 'night_calm',
    title: 'صدای شب',
    description: 'سکوت و آرامش لطیف شب برای مطالعه آخر شب',
    category: 'night',
    url: 'https://dl4.fara-download.ir/audio/nature/night/night.mp3',
    sizeBytes: 4145363,
    durationSec: 259,
    bitrateKbps: 128,
  },

  // --- آتش و شومینه (3) ---
  {
    id: 'fire_crackling',
    title: 'صدای آتش',
    description: 'صدای گرم سوختن هیزم با حجم کم',
    category: 'fire',
    url: 'https://dl4.fara-download.ir/2022/4/4/audio/relax/fireplace192.mp3',
    sizeBytes: 7208767,
    durationSec: 300,
    bitrateKbps: 192,
  },
  {
    id: 'fire_dharma',
    title: 'آتش و آرامش',
    description: 'صدای آتش و فضای مدیتیشن با کیفیت ۳۲۰',
    category: 'fire',
    url: 'https://file.dharmapodcast.com/Persian/Meditation/%D9%85%D9%88%D8%B3%DB%8C%D9%82%DB%8C%20%D8%A2%D8%B1%D8%A7%D9%85%D8%B4%20%D9%88%20%D8%B5%D8%AF%D8%A7%DB%8C%20%D8%B7%D8%A8%DB%8C%D8%B9%D8%AA/New/Dharma_03_06.mp3',
    sizeBytes: 13423186,
    durationSec: 335,
    bitrateKbps: 320,
  },
  {
    id: 'fire_fireplace_30m',
    title: 'صدای شومینه',
    description: 'نیم ساعت صدای دنج و آرامش‌بخش شومینه چوبی',
    category: 'fire',
    url: 'https://dl4.fara-download.ir/2022/4/4/audio/relax/fireplace_30min.mp3',
    sizeBytes: 28917320,
    durationSec: 1807,
    bitrateKbps: 128,
  },

  // --- طبیعت با موسیقی (2) ---
  {
    id: 'music_nature_28',
    title: 'صدای طبیعت با موسیقی',
    description: 'موسیقی بی‌کلام آرامش‌بخش در کنار آوای طبیعت',
    category: 'music',
    url: 'https://irsv.upmusics.com/AliBZ/Relaxing%20Music%20-%20Nature%20Sound%20(28).mp3',
    sizeBytes: 14642198,
    durationSec: 915,
    bitrateKbps: 64,
  },
  {
    id: 'music_water_relax',
    title: 'صدای آب با موسیقی',
    description: 'ملودی لطیف آرام‌سازی همراه با جریان آب',
    category: 'music',
    url: 'https://dl4.fara-download.ir/audio/relax/water/Relaxing_Music.mp3',
    sizeBytes: 24903680,
    durationSec: 1038,
    bitrateKbps: 192,
  },
];

export const FOCUS_AUDIO_TRACK_MAP = new Map<string, FocusAudioTrack>(
  FOCUS_AUDIO_CATALOG.map((t) => [t.id, t])
);

export function formatAudioSize(bytes: number, num: NumeralSystem): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return formatDigits('۰ مگابایت', num);
  if (bytes < 1024 * 1024) {
    const kb = Math.max(1, Math.round(bytes / 1024));
    return formatDigits(`${kb} کیلوبایت`, num);
  }
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) {
    const gb = (mb / 1024).toFixed(2);
    return formatDigits(`${gb} گیگابایت`, num);
  }
  const formatted = mb >= 100 ? mb.toFixed(0) : mb.toFixed(1);
  return formatDigits(`${formatted} مگابایت`, num);
}

export function formatAudioClock(seconds: number, num: NumeralSystem): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return formatDigits(
      `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
      num
    );
  }
  return formatDigits(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`, num);
}

export function formatAudioDurationShort(seconds: number, num: NumeralSystem): string {
  const safe = Math.max(0, Math.round(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return mins > 0
      ? formatDigits(`${hrs} ساعت و ${mins} دقیقه`, num)
      : formatDigits(`${hrs} ساعت`, num);
  }
  if (mins >= 10) {
    return formatDigits(`${mins} دقیقه`, num);
  }
  if (mins > 0) {
    return secs > 0
      ? formatDigits(`${mins} دقیقه و ${secs} ثانیه`, num)
      : formatDigits(`${mins} دقیقه`, num);
  }
  return formatDigits(`${secs} ثانیه`, num);
}

// ============================================================================
// IN-APP DATA DIRECTORY STORAGE ENGINE
// - Native (Android/iOS via Capacitor): Directory.Data/roozdar_audio/<id>.mp3
//   Uses Filesystem.downloadFile for native streaming to disk (zero RAM bloat,
//   no CORS limits, deleted automatically on app uninstall — like heavy games).
// - Web Browser: IndexedDB database `roozdar_audio_data` (object store `tracks`)
//   with ReadableStream chunked progress & AbortController cancellation.
// ============================================================================

const AUDIO_SUBDIR = 'roozdar_audio';
const MANIFEST_KEY = 'roozdar_focus_audio_manifest_v1';
const IDB_NAME = 'roozdar_audio_data';
const IDB_STORE = 'tracks';
const IDB_VERSION = 1;

function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function openAudioIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB supported نیست.'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('خطا در باز کردن حافظه داخلی صوت'));
  });
}

async function idbPutBlob(trackId: string, blob: Blob): Promise<void> {
  const db = await openAudioIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(blob, trackId);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('خطا در ذخیره فایل صوتی'));
    };
  });
}

async function idbGetBlob(trackId: string): Promise<Blob | null> {
  const db = await openAudioIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(trackId);
    req.onsuccess = () => {
      db.close();
      const val = req.result;
      resolve(val instanceof Blob ? val : null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('خطا در خواندن فایل صوتی'));
    };
  });
}

async function idbDeleteBlob(trackId: string): Promise<void> {
  const db = await openAudioIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).delete(trackId);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('خطا در حذف فایل صوتی'));
    };
  });
}

async function idbGetAllKeys(): Promise<string[]> {
  const db = await openAudioIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).getAllKeys();
    req.onsuccess = () => {
      db.close();
      resolve((req.result ?? []).map(String));
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('خطا در بررسی حافظه صوت'));
    };
  });
}

async function idbClearAll(): Promise<void> {
  const db = await openAudioIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('خطا در پاکسازی حافظه صوت'));
    };
  });
}

function loadManifestSync(): Record<string, DownloadedTrackMeta> {
  try {
    const raw = localStorage.getItem(MANIFEST_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const valid: Record<string, DownloadedTrackMeta> = {};
    for (const [key, entry] of Object.entries(parsed as Record<string, unknown>)) {
      if (!FOCUS_AUDIO_TRACK_MAP.has(key)) continue;
      if (!entry || typeof entry !== 'object') continue;
      const e = entry as Partial<DownloadedTrackMeta>;
      if (typeof e.fileName === 'string' && typeof e.sizeBytes === 'number') {
        valid[key] = {
          trackId: key,
          fileName: e.fileName,
          sizeBytes: e.sizeBytes,
          durationSec:
            typeof e.durationSec === 'number'
              ? e.durationSec
              : (FOCUS_AUDIO_TRACK_MAP.get(key)?.durationSec ?? 0),
          downloadedAt: typeof e.downloadedAt === 'number' ? e.downloadedAt : Date.now(),
          storageType:
            e.storageType === 'capacitor_data' ? 'capacitor_data' : 'indexeddb',
        };
      }
    }
    return valid;
  } catch {
    return {};
  }
}

function saveManifestSync(map: Record<string, DownloadedTrackMeta>): void {
  try {
    localStorage.setItem(MANIFEST_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota issues for small manifest
  }
}

type StorageSnapshotListener = () => void;

class FocusAudioStorageManager {
  private downloaded: Record<string, DownloadedTrackMeta> = loadManifestSync();
  private activeDownloads: Record<string, DownloadProgressState> = {};
  private webAbortControllers = new Map<string, AbortController>();
  private cancelledNativeIds = new Set<string>();
  private urlToTrackId = new Map<string, string>();
  private nativeProgressHandle: PluginListenerHandle | null = null;
  private nativeProgressRefCount = 0;
  private cachedWebUrls = new Map<string, string>();
  private listeners = new Set<StorageSnapshotListener>();
  private initialized = false;

  public subscribe(listener: StorageSnapshotListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const l of this.listeners) {
      try {
        l();
      } catch {
        // Ignore subscriber error
      }
    }
  }

  public getDownloadedMap(): Record<string, DownloadedTrackMeta> {
    return this.downloaded;
  }

  public getActiveDownloads(): Record<string, DownloadProgressState> {
    return this.activeDownloads;
  }

  public getStorageLabel(): string {
    if (isNativeApp()) {
      return 'پوشه دیتای برنامه (data/roozdar_audio)';
    }
    return 'پوشه دیتای داخلی برنامه (حافظه آفلاین)';
  }

  public async init(force = false): Promise<Record<string, DownloadedTrackMeta>> {
    if (this.initialized && !force) return this.downloaded;
    this.initialized = true;

    const current = {...loadManifestSync()};
    let changed = false;

    try {
      if (isNativeApp()) {
        try {
          await Filesystem.mkdir({
            path: AUDIO_SUBDIR,
            directory: Directory.Data,
            recursive: true,
          });
        } catch {
          // Directory may already exist
        }
        const listing = await Filesystem.readdir({
          path: AUDIO_SUBDIR,
          directory: Directory.Data,
        });
        const existingFiles = new Set(listing.files.map((f) => f.name));
        // Remove manifest entries whose file is gone
        for (const [id, meta] of Object.entries(current)) {
          if (!existingFiles.has(meta.fileName)) {
            delete current[id];
            changed = true;
          }
        }
        // Recover any valid file on disk missing from manifest
        for (const f of listing.files) {
          if (!f.name.endsWith('.mp3')) continue;
          const trackId = f.name.replace(/\.mp3$/, '');
          const track = FOCUS_AUDIO_TRACK_MAP.get(trackId);
          if (track && !current[trackId] && !this.activeDownloads[trackId]) {
            current[trackId] = {
              trackId,
              fileName: f.name,
              sizeBytes: typeof f.size === 'number' && f.size > 0 ? f.size : track.sizeBytes,
              durationSec: track.durationSec,
              downloadedAt: typeof f.mtime === 'number' ? f.mtime : Date.now(),
              storageType: 'capacitor_data',
            };
            changed = true;
          }
        }
      } else {
        const keys = new Set(await idbGetAllKeys());
        for (const id of Object.keys(current)) {
          if (!keys.has(id)) {
            delete current[id];
            changed = true;
          }
        }
        for (const key of keys) {
          const track = FOCUS_AUDIO_TRACK_MAP.get(key);
          if (track && !current[key] && !this.activeDownloads[key]) {
            const blob = await idbGetBlob(key).catch(() => null);
            if (blob && blob.size > 0) {
              current[key] = {
                trackId: key,
                fileName: `${key}.mp3`,
                sizeBytes: blob.size,
                durationSec: track.durationSec,
                downloadedAt: Date.now(),
                storageType: 'indexeddb',
              };
              changed = true;
            }
          }
        }
      }
    } catch {
      // If storage probe fails silently keep manifest
    }

    this.downloaded = current;
    if (changed) saveManifestSync(current);
    this.emit();
    return this.downloaded;
  }

  private async retainNativeProgressListener(): Promise<void> {
    this.nativeProgressRefCount += 1;
    if (this.nativeProgressHandle) return;
    try {
      this.nativeProgressHandle = await Filesystem.addListener('progress', (status) => {
        const trackId =
          this.urlToTrackId.get(status.url) ||
          this.urlToTrackId.get(decodeURIComponent(status.url));
        if (!trackId || this.cancelledNativeIds.has(trackId)) return;
        const catalogTrack = FOCUS_AUDIO_TRACK_MAP.get(trackId);
        const total =
          status.contentLength > 0
            ? status.contentLength
            : (catalogTrack?.sizeBytes ?? 0);
        const received = Math.max(0, status.bytes || 0);
        const pct = total > 0 ? Math.min(99, Math.round((received / total) * 100)) : 0;
        this.activeDownloads = {
          ...this.activeDownloads,
          [trackId]: {
            trackId,
            receivedBytes: received,
            totalBytes: total,
            percent: pct,
            status: 'downloading',
          },
        };
        this.emit();
      });
    } catch {
      // Ignore if platform doesn't support progress event
    }
  }

  private async releaseNativeProgressListener(): Promise<void> {
    this.nativeProgressRefCount = Math.max(0, this.nativeProgressRefCount - 1);
    if (this.nativeProgressRefCount === 0 && this.nativeProgressHandle) {
      const handle = this.nativeProgressHandle;
      this.nativeProgressHandle = null;
      try {
        await handle.remove();
      } catch {
        // Ignore
      }
    }
  }

  public clearDownloadError(trackId: string): void {
    const cur = this.activeDownloads[trackId];
    if (cur && cur.status === 'error') {
      const next = {...this.activeDownloads};
      delete next[trackId];
      this.activeDownloads = next;
      this.emit();
    }
  }

  public async downloadTrack(track: FocusAudioTrack): Promise<{
    ok: boolean;
    error?: string;
    corsBlocked?: boolean;
    cancelled?: boolean;
  }> {
    if (this.downloaded[track.id]) {
      return {ok: true};
    }
    const existing = this.activeDownloads[track.id];
    if (existing && (existing.status === 'downloading' || existing.status === 'saving')) {
      return {ok: false, error: 'این فایل در حال دانلود است.'};
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.activeDownloads = {
        ...this.activeDownloads,
        [track.id]: {
          trackId: track.id,
          receivedBytes: 0,
          totalBytes: track.sizeBytes,
          percent: 0,
          status: 'error',
          error: 'اتصال اینترنت برقرار نیست. لطفاً اینترنت دستگاه را وصل کنید.',
        },
      };
      this.emit();
      return {ok: false, error: 'اتصال اینترنت برقرار نیست.'};
    }

    this.activeDownloads = {
      ...this.activeDownloads,
      [track.id]: {
        trackId: track.id,
        receivedBytes: 0,
        totalBytes: track.sizeBytes,
        percent: 0,
        status: 'downloading',
      },
    };
    this.emit();

    const fileName = `${track.id}.mp3`;
    const nativePath = `${AUDIO_SUBDIR}/${fileName}`;

    if (isNativeApp()) {
      this.cancelledNativeIds.delete(track.id);
      this.urlToTrackId.set(track.url, track.id);
      try {
        this.urlToTrackId.set(decodeURIComponent(track.url), track.id);
      } catch {
        // Ignore malformed percent sequence
      }
      await this.retainNativeProgressListener();

      try {
        await Filesystem.mkdir({
          path: AUDIO_SUBDIR,
          directory: Directory.Data,
          recursive: true,
        }).catch(() => {});

        await Filesystem.downloadFile({
          url: track.url,
          path: nativePath,
          directory: Directory.Data,
          progress: true,
          recursive: true,
        });

        if (this.cancelledNativeIds.has(track.id)) {
          this.cancelledNativeIds.delete(track.id);
          await Filesystem.deleteFile({
            path: nativePath,
            directory: Directory.Data,
          }).catch(() => {});
          return {ok: false, cancelled: true};
        }

        let finalSize = track.sizeBytes;
        try {
          const stat = await Filesystem.stat({
            path: nativePath,
            directory: Directory.Data,
          });
          if (typeof stat.size === 'number' && stat.size > 0) {
            finalSize = stat.size;
          }
        } catch {
          // Use catalog size fallback
        }

        const meta: DownloadedTrackMeta = {
          trackId: track.id,
          fileName,
          sizeBytes: finalSize,
          durationSec: track.durationSec,
          downloadedAt: Date.now(),
          storageType: 'capacitor_data',
        };
        this.downloaded = {...this.downloaded, [track.id]: meta};
        saveManifestSync(this.downloaded);

        const nextActive = {...this.activeDownloads};
        delete nextActive[track.id];
        this.activeDownloads = nextActive;
        this.emit();
        return {ok: true};
      } catch (err) {
        await Filesystem.deleteFile({
          path: nativePath,
          directory: Directory.Data,
        }).catch(() => {});

        if (this.cancelledNativeIds.has(track.id)) {
          this.cancelledNativeIds.delete(track.id);
          return {ok: false, cancelled: true};
        }

        const message =
          err instanceof Error && err.message
            ? `خطا در دانلود فایل: ${err.message}`
            : 'دانلود با خطا مواجه شد. اتصال اینترنت را بررسی و دوباره تلاش کنید.';
        this.activeDownloads = {
          ...this.activeDownloads,
          [track.id]: {
            trackId: track.id,
            receivedBytes: 0,
            totalBytes: track.sizeBytes,
            percent: 0,
            status: 'error',
            error: message,
          },
        };
        this.emit();
        return {ok: false, error: message};
      } finally {
        this.urlToTrackId.delete(track.url);
        try {
          this.urlToTrackId.delete(decodeURIComponent(track.url));
        } catch {
          // Ignore
        }
        await this.releaseNativeProgressListener();
      }
    }

    // --- Web Browser Download into IndexedDB with live ReadableStream progress ---
    const controller = new AbortController();
    this.webAbortControllers.set(track.id, controller);

    try {
      const response = await fetch(track.url, {
        method: 'GET',
        mode: 'cors',
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`HTTP_${response.status}`);
      }

      const contentLenHeader = Number(response.headers.get('content-length') || 0);
      const totalBytes = contentLenHeader > 0 ? contentLenHeader : track.sizeBytes;

      let blob: Blob;
      if (response.body && typeof response.body.getReader === 'function') {
        const reader = response.body.getReader();
        const chunks: BlobPart[] = [];
        let received = 0;
        let lastEmitAt = 0;

        while (true) {
          const {done, value} = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            const now = Date.now();
            if (now - lastEmitAt >= 90 || received >= totalBytes) {
              lastEmitAt = now;
              const pct =
                totalBytes > 0 ? Math.min(99, Math.round((received / totalBytes) * 100)) : 0;
              this.activeDownloads = {
                ...this.activeDownloads,
                [track.id]: {
                  trackId: track.id,
                  receivedBytes: received,
                  totalBytes,
                  percent: pct,
                  status: 'downloading',
                },
              };
              this.emit();
            }
          }
        }
        this.activeDownloads = {
          ...this.activeDownloads,
          [track.id]: {
            trackId: track.id,
            receivedBytes: received,
            totalBytes: received || totalBytes,
            percent: 99,
            status: 'saving',
          },
        };
        this.emit();
        blob = new Blob(chunks, {type: 'audio/mpeg'});
      } else {
        blob = await response.blob();
      }

      await idbPutBlob(track.id, blob);

      const meta: DownloadedTrackMeta = {
        trackId: track.id,
        fileName,
        sizeBytes: blob.size || track.sizeBytes,
        durationSec: track.durationSec,
        downloadedAt: Date.now(),
        storageType: 'indexeddb',
      };
      this.downloaded = {...this.downloaded, [track.id]: meta};
      saveManifestSync(this.downloaded);

      const nextActive = {...this.activeDownloads};
      delete nextActive[track.id];
      this.activeDownloads = nextActive;
      this.emit();
      return {ok: true};
    } catch (err) {
      if (controller.signal.aborted) {
        const nextActive = {...this.activeDownloads};
        delete nextActive[track.id];
        this.activeDownloads = nextActive;
        this.emit();
        return {ok: false, cancelled: true};
      }

      const isCors =
        err instanceof TypeError ||
        (err instanceof Error &&
          /failed to fetch|networkerror|load failed|cors/i.test(err.message));

      const errorMsg = isCors
        ? 'مرورگر به دلیل محدودیت امنیتی CORS اجازه ذخیره مستقیم از این سرور را نداد. در نسخه اندروید (APK) این فایل مستقیماً و بدون محدودیت در پوشه دیتای برنامه دانلود می‌شود.'
        : 'خطا در دانلود فایل صوتی. لطفاً اتصال اینترنت را بررسی و دوباره تلاش کنید.';

      this.activeDownloads = {
        ...this.activeDownloads,
        [track.id]: {
          trackId: track.id,
          receivedBytes: 0,
          totalBytes: track.sizeBytes,
          percent: 0,
          status: 'error',
          error: errorMsg,
          corsBlocked: isCors,
        },
      };
      this.emit();
      return {ok: false, error: errorMsg, corsBlocked: isCors};
    } finally {
      this.webAbortControllers.delete(track.id);
    }
  }

  public async cancelDownload(trackId: string): Promise<void> {
    const ctrl = this.webAbortControllers.get(trackId);
    if (ctrl) {
      ctrl.abort();
      this.webAbortControllers.delete(trackId);
    }
    if (isNativeApp()) {
      this.cancelledNativeIds.add(trackId);
      await Filesystem.deleteFile({
        path: `${AUDIO_SUBDIR}/${trackId}.mp3`,
        directory: Directory.Data,
      }).catch(() => {});
    }
    if (this.activeDownloads[trackId]) {
      const next = {...this.activeDownloads};
      delete next[trackId];
      this.activeDownloads = next;
      this.emit();
    }
  }

  public async deleteTrack(trackId: string): Promise<void> {
    this.revokeCachedWebUrl(trackId);
    const meta = this.downloaded[trackId];
    const fileName = meta?.fileName ?? `${trackId}.mp3`;
    try {
      if (isNativeApp()) {
        await Filesystem.deleteFile({
          path: `${AUDIO_SUBDIR}/${fileName}`,
          directory: Directory.Data,
        });
      } else {
        await idbDeleteBlob(trackId);
      }
    } catch {
      // Ignore missing file on disk
    }
    if (this.downloaded[trackId]) {
      const next = {...this.downloaded};
      delete next[trackId];
      this.downloaded = next;
      saveManifestSync(next);
      this.emit();
    }
  }

  public async clearAllTracks(): Promise<void> {
    // Cancel active downloads
    for (const id of Object.keys(this.activeDownloads)) {
      await this.cancelDownload(id);
    }
    this.revokeCachedWebUrl();
    try {
      if (isNativeApp()) {
        await Filesystem.rmdir({
          path: AUDIO_SUBDIR,
          directory: Directory.Data,
          recursive: true,
        }).catch(() => {});
        await Filesystem.mkdir({
          path: AUDIO_SUBDIR,
          directory: Directory.Data,
          recursive: true,
        }).catch(() => {});
      } else {
        await idbClearAll();
      }
    } catch {
      // Ignore cleanup issues
    }
    this.downloaded = {};
    saveManifestSync({});
    this.emit();
  }

  public async resolvePlayableUrl(trackId: string): Promise<string | null> {
    const meta = this.downloaded[trackId];
    if (!meta) return null;

    if (isNativeApp()) {
      try {
        const res = await Filesystem.getUri({
          path: `${AUDIO_SUBDIR}/${meta.fileName}`,
          directory: Directory.Data,
        });
        return Capacitor.convertFileSrc(res.uri);
      } catch {
        return null;
      }
    }

    const existingUrl = this.cachedWebUrls.get(trackId);
    if (existingUrl) return existingUrl;

    try {
      const blob = await idbGetBlob(trackId);
      if (!blob) return null;
      const objUrl = URL.createObjectURL(blob);
      this.cachedWebUrls.set(trackId, objUrl);
      return objUrl;
    } catch {
      return null;
    }
  }

  public revokeCachedWebUrl(trackId?: string): void {
    if (trackId) {
      const url = this.cachedWebUrls.get(trackId);
      if (url) {
        URL.revokeObjectURL(url);
        this.cachedWebUrls.delete(trackId);
      }
      return;
    }
    for (const url of this.cachedWebUrls.values()) {
      URL.revokeObjectURL(url);
    }
    this.cachedWebUrls.clear();
  }
}

export const focusAudioStorage = new FocusAudioStorageManager();

// ============================================================================
// REMOTE MIDDLE-SNIPPET PREVIEW PLAYER (NO CORS REQUIRED)
// Streams via plain HTML5 <audio> and uses HTTP Range seeking to jump right
// to ~40% (middle) of the track and play a 30-second sample snippet.
// ============================================================================

export interface PreviewPlayerSnapshot {
  trackId: string | null;
  status: 'idle' | 'loading' | 'playing' | 'error';
  startOffsetSec: number;
  elapsedSec: number;
  sampleLengthSec: number;
  error?: string;
}

const PREVIEW_SAMPLE_SECONDS = 30;

class MiddlePreviewAudioPlayer {
  private audioEl: HTMLAudioElement | null = null;
  private tickTimer: number | null = null;
  private startAtSec = 0;
  private sampleLen = PREVIEW_SAMPLE_SECONDS;
  private snapshot: PreviewPlayerSnapshot = {
    trackId: null,
    status: 'idle',
    startOffsetSec: 0,
    elapsedSec: 0,
    sampleLengthSec: PREVIEW_SAMPLE_SECONDS,
  };
  private listeners = new Set<() => void>();

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getSnapshot(): PreviewPlayerSnapshot {
    return this.snapshot;
  }

  private setSnapshot(next: PreviewPlayerSnapshot): void {
    this.snapshot = next;
    for (const l of this.listeners) {
      try {
        l();
      } catch {
        // Ignore
      }
    }
  }

  public stop(): void {
    if (this.tickTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    const el = this.audioEl;
    this.audioEl = null;
    if (el) {
      try {
        el.onloadedmetadata = null;
        el.onseeked = null;
        el.oncanplay = null;
        el.onerror = null;
        el.onended = null;
        el.pause();
        el.removeAttribute('src');
        el.load();
      } catch {
        // Ignore cleanup errors
      }
    }
    if (this.snapshot.status !== 'idle' || this.snapshot.trackId !== null) {
      this.setSnapshot({
        trackId: null,
        status: 'idle',
        startOffsetSec: 0,
        elapsedSec: 0,
        sampleLengthSec: PREVIEW_SAMPLE_SECONDS,
      });
    }
  }

  public togglePreview(track: FocusAudioTrack): void {
    if (
      this.snapshot.trackId === track.id &&
      (this.snapshot.status === 'loading' || this.snapshot.status === 'playing')
    ) {
      this.stop();
      return;
    }

    this.stop();
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;

    const estDur = Math.max(1, track.durationSec);
    const targetMid =
      estDur >= 90
        ? Math.floor(estDur * 0.42)
        : estDur >= 35
        ? Math.floor(estDur * 0.35)
        : 0;
    this.startAtSec = targetMid;
    this.sampleLen = Math.min(PREVIEW_SAMPLE_SECONDS, Math.max(10, estDur - targetMid));

    this.setSnapshot({
      trackId: track.id,
      status: 'loading',
      startOffsetSec: this.startAtSec,
      elapsedSec: 0,
      sampleLengthSec: this.sampleLen,
    });

    const el = new Audio();
    // Important: do NOT set crossOrigin so direct streaming works without CORS headers
    el.preload = 'metadata';
    el.volume = 0.72;
    this.audioEl = el;

    let started = false;
    let seekAttempted = false;

    const beginPlay = () => {
      if (this.audioEl !== el || started) return;
      started = true;
      const playPromise = el.play();
      const onPlaying = () => {
        if (this.audioEl !== el) return;
        const actualStart = Number.isFinite(el.currentTime) ? Math.floor(el.currentTime) : this.startAtSec;
        this.startAtSec = actualStart;
        this.setSnapshot({
          trackId: track.id,
          status: 'playing',
          startOffsetSec: actualStart,
          elapsedSec: 0,
          sampleLengthSec: this.sampleLen,
        });
        this.tickTimer = window.setInterval(() => {
          if (this.audioEl !== el) {
            this.stop();
            return;
          }
          const elapsed = Math.max(0, el.currentTime - this.startAtSec);
          if (elapsed >= this.sampleLen) {
            this.stop();
            return;
          }
          // Gentle fade-out on final 2 seconds of preview
          if (this.sampleLen - elapsed <= 2) {
            const fade = Math.max(0.05, (this.sampleLen - elapsed) / 2);
            el.volume = 0.72 * fade;
          }
          this.setSnapshot({
            trackId: track.id,
            status: 'playing',
            startOffsetSec: this.startAtSec,
            elapsedSec: Math.min(this.sampleLen, elapsed),
            sampleLengthSec: this.sampleLen,
          });
        }, 250);
      };

      if (playPromise && typeof playPromise.then === 'function') {
        playPromise.then(onPlaying).catch(() => {
          if (this.audioEl !== el) return;
          this.stop();
          this.setSnapshot({
            trackId: track.id,
            status: 'error',
            startOffsetSec: 0,
            elapsedSec: 0,
            sampleLengthSec: PREVIEW_SAMPLE_SECONDS,
            error: 'پخش تستی ناموفق بود. اتصال اینترنت را بررسی کنید.',
          });
        });
      } else {
        onPlaying();
      }
    };

    el.onloadedmetadata = () => {
      if (this.audioEl !== el || seekAttempted) return;
      seekAttempted = true;
      const realDur =
        Number.isFinite(el.duration) && el.duration > 10 ? el.duration : track.durationSec;
      const mid =
        realDur >= 90
          ? Math.floor(realDur * 0.42)
          : realDur >= 35
          ? Math.floor(realDur * 0.35)
          : 0;
      this.startAtSec = mid;
      this.sampleLen = Math.min(PREVIEW_SAMPLE_SECONDS, Math.max(10, Math.floor(realDur - mid)));
      this.setSnapshot({
        trackId: track.id,
        status: 'loading',
        startOffsetSec: mid,
        elapsedSec: 0,
        sampleLengthSec: this.sampleLen,
      });

      if (mid > 0) {
        try {
          el.currentTime = mid;
        } catch {
          beginPlay();
        }
      } else {
        beginPlay();
      }
    };

    el.onseeked = () => {
      if (this.audioEl !== el) return;
      beginPlay();
    };

    el.oncanplay = () => {
      if (this.audioEl !== el) return;
      if (seekAttempted && (this.startAtSec === 0 || Math.abs(el.currentTime - this.startAtSec) < 5)) {
        beginPlay();
      }
    };

    el.onended = () => {
      if (this.audioEl === el) this.stop();
    };

    el.onerror = () => {
      if (this.audioEl !== el) return;
      this.stop();
      this.setSnapshot({
        trackId: track.id,
        status: 'error',
        startOffsetSec: 0,
        elapsedSec: 0,
        sampleLengthSec: PREVIEW_SAMPLE_SECONDS,
        error: 'امکان پخش تستی این لینک در حال حاضر وجود ندارد.',
      });
    };

    el.src = track.url;
    el.load();
  }
}

export const previewAudioPlayer = new MiddlePreviewAudioPlayer();

// ============================================================================
// OFFLINE DOWNLOADED PLAYLIST PLAYER
// Plays locally stored files with play, pause, stop (reset to 0), seek,
// volume control, smooth fade-in, and sequential/repeat track progression.
// ============================================================================

const FOCUS_AUDIO_PREFS_KEY = 'roozdar_focus_audio_prefs_v1';

interface FocusAudioPrefs {
  trackId: string | null;
  playbackMode: PlaylistPlaybackMode;
}

function readAudioPrefs(): FocusAudioPrefs {
  if (typeof localStorage === 'undefined') {
    return {trackId: null, playbackMode: 'sequential'};
  }
  try {
    const raw = localStorage.getItem(FOCUS_AUDIO_PREFS_KEY);
    if (!raw) return {trackId: null, playbackMode: 'sequential'};
    const parsed = JSON.parse(raw) as Partial<FocusAudioPrefs>;
    const mode: PlaylistPlaybackMode =
      parsed.playbackMode === 'repeat_one' || parsed.playbackMode === 'single'
        ? parsed.playbackMode
        : 'sequential';
    return {
      trackId: typeof parsed.trackId === 'string' ? parsed.trackId : null,
      playbackMode: mode,
    };
  } catch {
    return {trackId: null, playbackMode: 'sequential'};
  }
}

function saveAudioPrefs(prefs: FocusAudioPrefs): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(FOCUS_AUDIO_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore
  }
}

export interface PlaylistPlayerSnapshot {
  trackId: string | null;
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  playbackMode: PlaylistPlaybackMode;
}

class OfflinePlaylistAudioPlayer {
  private audioEl: HTMLAudioElement | null = null;
  private fadeTimer: number | null = null;
  private onEndedCb: (() => void) | null = null;
  private listeners = new Set<() => void>();
  private snapshot: PlaylistPlayerSnapshot = (() => {
    const prefs = readAudioPrefs();
    return {
      trackId: null,
      isPlaying: false,
      isLoading: false,
      currentTime: 0,
      duration: 0,
      volume: 0.65,
      muted: false,
      playbackMode: prefs.playbackMode,
    };
  })();

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getSnapshot(): PlaylistPlayerSnapshot {
    return this.snapshot;
  }

  public setOnEnded(cb: (() => void) | null): void {
    this.onEndedCb = cb;
  }

  public getOrderedDownloadedTracks(): FocusAudioTrack[] {
    const map = focusAudioStorage.getDownloadedMap();
    return Object.values(map)
      .sort((a, b) => a.downloadedAt - b.downloadedAt)
      .map((meta) => FOCUS_AUDIO_TRACK_MAP.get(meta.trackId))
      .filter((t): t is FocusAudioTrack => Boolean(t));
  }

  public setPlaybackMode(mode: PlaylistPlaybackMode): void {
    this.update({playbackMode: mode});
  }

  public cyclePlaybackMode(): PlaylistPlaybackMode {
    const cur = this.snapshot.playbackMode;
    const next: PlaylistPlaybackMode =
      cur === 'sequential' ? 'repeat_one' : cur === 'repeat_one' ? 'single' : 'sequential';
    this.setPlaybackMode(next);
    return next;
  }

  public async stepTrack(delta: 1 | -1): Promise<boolean> {
    const list = this.getOrderedDownloadedTracks();
    if (list.length === 0) return false;
    const curId = this.snapshot.trackId;
    const idx = curId ? list.findIndex((t) => t.id === curId) : 0;
    const nextIdx = (idx + delta + list.length) % list.length;
    const nextTrack = list[nextIdx];
    if (!nextTrack) return false;
    if (nextTrack.id === curId) {
      this.seek(0);
      return this.resume();
    }
    return this.playTrack(nextTrack.id);
  }

  private handleTrackEndedDefault(): void {
    const list = this.getOrderedDownloadedTracks();
    const curId = this.snapshot.trackId;
    const pMode = this.snapshot.playbackMode;
    if (list.length === 0 || !curId) return;

    if (pMode === 'repeat_one') {
      this.seek(0);
      void this.resume();
      return;
    }

    if (pMode === 'sequential') {
      const idx = list.findIndex((t) => t.id === curId);
      const nextIdx = idx >= 0 ? (idx + 1) % list.length : 0;
      const nextTrack = list[nextIdx];
      if (nextTrack) {
        if (nextTrack.id === curId) {
          this.seek(0);
          void this.resume();
        } else {
          void this.playTrack(nextTrack.id);
        }
      }
    }
  }

  private emit(): void {
    for (const l of this.listeners) {
      try {
        l();
      } catch {
        // Ignore
      }
    }
  }

  private update(patch: Partial<PlaylistPlayerSnapshot>): void {
    this.snapshot = {...this.snapshot, ...patch};
    if (patch.trackId !== undefined || patch.playbackMode !== undefined) {
      saveAudioPrefs({
        trackId: this.snapshot.trackId,
        playbackMode: this.snapshot.playbackMode,
      });
    }
    this.emit();
  }

  private clearFade(): void {
    if (this.fadeTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  private effectiveVolume(): number {
    return this.snapshot.muted ? 0 : this.snapshot.volume;
  }

  public async playTrack(trackId: string): Promise<boolean> {
    previewAudioPlayer.stop();

    if (this.snapshot.trackId === trackId && this.audioEl && this.audioEl.src) {
      return this.resume();
    }

    this.disposeElement();
    const catalog = FOCUS_AUDIO_TRACK_MAP.get(trackId);
    this.update({
      trackId,
      isPlaying: false,
      isLoading: true,
      currentTime: 0,
      duration: catalog?.durationSec ?? 0,
    });

    const playableUrl = await focusAudioStorage.resolvePlayableUrl(trackId);
    if (!playableUrl) {
      this.update({isLoading: false, isPlaying: false});
      return false;
    }

    if (typeof window === 'undefined' || typeof Audio === 'undefined') return false;

    const el = new Audio(playableUrl);
    el.preload = 'auto';
    el.volume = 0;
    this.audioEl = el;

    el.onloadedmetadata = () => {
      if (this.audioEl !== el) return;
      if (Number.isFinite(el.duration) && el.duration > 0) {
        this.update({duration: el.duration});
      }
    };

    el.ontimeupdate = () => {
      if (this.audioEl !== el) return;
      this.update({
        currentTime: el.currentTime || 0,
        duration:
          Number.isFinite(el.duration) && el.duration > 0
            ? el.duration
            : this.snapshot.duration,
      });
    };

    el.onended = () => {
      if (this.audioEl !== el) return;
      this.update({isPlaying: false, currentTime: 0});
      if (this.onEndedCb) {
        this.onEndedCb();
      } else {
        this.handleTrackEndedDefault();
      }
    };

    el.onerror = () => {
      if (this.audioEl !== el) return;
      this.update({isPlaying: false, isLoading: false});
    };

    try {
      await el.play();
      if (this.audioEl !== el) return false;
      this.update({isPlaying: true, isLoading: false});

      // Gentle 280ms fade-in
      let step = 0;
      const totalSteps = 7;
      this.clearFade();
      this.fadeTimer = window.setInterval(() => {
        if (this.audioEl !== el) {
          this.clearFade();
          return;
        }
        step += 1;
        const target = this.effectiveVolume();
        el.volume = Math.max(0, Math.min(1, target * (step / totalSteps)));
        if (step >= totalSteps) this.clearFade();
      }, 40);

      return true;
    } catch {
      if (this.audioEl === el) {
        this.update({isPlaying: false, isLoading: false});
      }
      return false;
    }
  }

  public pause(): void {
    this.clearFade();
    if (this.audioEl) {
      try {
        this.audioEl.pause();
      } catch {
        // Ignore
      }
    }
    this.update({isPlaying: false, isLoading: false});
  }

  public async resume(): Promise<boolean> {
    if (!this.audioEl || !this.snapshot.trackId) return false;
    previewAudioPlayer.stop();
    try {
      this.audioEl.volume = this.effectiveVolume();
      await this.audioEl.play();
      this.update({isPlaying: true, isLoading: false});
      return true;
    } catch {
      this.update({isPlaying: false, isLoading: false});
      return false;
    }
  }

  /**
   * Full STOP: pauses playback and resets track position back to 00:00
   * while keeping the active track selected for quick replay.
   */
  public stop(clearTrack = false): void {
    this.clearFade();
    if (clearTrack) {
      this.disposeElement();
      this.update({
        trackId: null,
        isPlaying: false,
        isLoading: false,
        currentTime: 0,
        duration: 0,
      });
      return;
    }
    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
      } catch {
        // Ignore
      }
    }
    this.update({isPlaying: false, isLoading: false, currentTime: 0});
  }

  public selectTrackWithoutPlaying(trackId: string | null): void {
    this.disposeElement();
    const catalog = trackId ? FOCUS_AUDIO_TRACK_MAP.get(trackId) : undefined;
    this.update({
      trackId,
      isPlaying: false,
      isLoading: false,
      currentTime: 0,
      duration: catalog?.durationSec ?? 0,
    });
  }

  public seek(seconds: number): void {
    const safe = Math.max(0, Math.min(this.snapshot.duration || 0, seconds));
    if (this.audioEl) {
      try {
        this.audioEl.currentTime = safe;
      } catch {
        // Ignore
      }
    }
    this.update({currentTime: safe});
  }

  public setVolume(vol: number): void {
    const clamped = Math.max(0, Math.min(1, vol));
    const muted = clamped === 0;
    if (this.audioEl) {
      this.audioEl.volume = clamped;
    }
    this.update({volume: clamped, muted});
  }

  public toggleMute(): void {
    const nextMuted = !this.snapshot.muted;
    if (this.audioEl) {
      this.audioEl.volume = nextMuted ? 0 : this.snapshot.volume;
    }
    this.update({muted: nextMuted});
  }

  private disposeElement(): void {
    this.clearFade();
    const el = this.audioEl;
    this.audioEl = null;
    if (el) {
      try {
        el.onloadedmetadata = null;
        el.ontimeupdate = null;
        el.onended = null;
        el.onerror = null;
        el.pause();
        el.removeAttribute('src');
        el.load();
      } catch {
        // Ignore
      }
    }
  }
}

export const playlistAudioPlayer = new OfflinePlaylistAudioPlayer();

// Backwards-compatible minimal alias in case any module stops audio directly
export const ambientAudio = {
  stop: () => {
    playlistAudioPlayer.stop(true);
    previewAudioPlayer.stop();
  },
};
