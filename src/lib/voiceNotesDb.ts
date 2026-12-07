import {ExportedVoiceNoteRecord, NumeralSystem} from '../types';
import {formatDigits, pad2} from './jalali';

const VOICE_DB_NAME = 'roozdar_voice_notes_db';
const VOICE_DB_VERSION = 1;
const VOICE_STORE_NAME = 'voice_notes';

interface StoredVoiceNote {
  id: string;
  dateKey: string;
  buffer: ArrayBuffer;
  mimeType: string;
  durationSec: number;
  sizeBytes: number;
  createdAt: number;
}

export interface LoadedVoiceNote {
  id: string;
  dateKey: string;
  blob: Blob;
  mimeType: string;
  durationSec: number;
  sizeBytes: number;
  createdAt: number;
}

let cachedVoiceDb: Promise<IDBDatabase | null> | null = null;

function openVoiceDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (cachedVoiceDb) return cachedVoiceDb;
  cachedVoiceDb = new Promise((resolve) => {
    try {
      const req = indexedDB.open(VOICE_DB_NAME, VOICE_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(VOICE_STORE_NAME)) {
          db.createObjectStore(VOICE_STORE_NAME, {keyPath: 'id'});
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onclose = () => {
          cachedVoiceDb = null;
        };
        db.onversionchange = () => {
          db.close();
          cachedVoiceDb = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        cachedVoiceDb = null;
        resolve(null);
      };
      req.onblocked = () => {
        cachedVoiceDb = null;
        resolve(null);
      };
    } catch {
      cachedVoiceDb = null;
      resolve(null);
    }
  });
  return cachedVoiceDb;
}

async function readBlobAsArrayBuffer(blob: Blob): Promise<ArrayBuffer | null> {
  if (!blob || blob.size === 0) return null;
  if (typeof blob.arrayBuffer === 'function') {
    try {
      const buf = await blob.arrayBuffer();
      if (buf && buf.byteLength > 0) return buf;
    } catch {
      // Fallback to FileReader for older WebViews
    }
  }
  if (typeof FileReader !== 'undefined') {
    return new Promise((resolve) => {
      try {
        const reader = new FileReader();
        reader.onload = () => {
          resolve(reader.result instanceof ArrayBuffer && reader.result.byteLength > 0 ? reader.result : null);
        };
        reader.onerror = () => resolve(null);
        reader.readAsArrayBuffer(blob);
      } catch {
        resolve(null);
      }
    });
  }
  return null;
}

/**
 * Picks the best MediaRecorder audio MIME type supported by the current WebView / browser.
 */
export function pickSupportedAudioMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4;codecs=mp4a.40.2',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // Ignore probe failure
    }
  }
  return undefined;
}

/**
 * Saves an audio recording inside local IndexedDB as an ArrayBuffer + mimeType
 * (safer across Safari & Android WebView than direct Blob structured cloning).
 */
export async function saveVoiceNote(input: {
  id: string;
  dateKey: string;
  blob: Blob;
  durationSec: number;
  createdAt?: number;
}): Promise<boolean> {
  const db = await openVoiceDb();
  if (!db) return false;

  const buffer = await readBlobAsArrayBuffer(input.blob);
  if (!buffer || buffer.byteLength === 0) return false;

  const mimeType = input.blob.type || 'audio/webm';
  const entry: StoredVoiceNote = {
    id: input.id,
    dateKey: input.dateKey,
    buffer,
    mimeType,
    durationSec: Math.max(1, Math.round(input.durationSec)),
    sizeBytes: buffer.byteLength,
    createdAt: input.createdAt ?? Date.now(),
  };

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VOICE_STORE_NAME, 'readwrite');
      tx.objectStore(VOICE_STORE_NAME).put(entry);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

/**
 * Retrieves a previously saved voice note from local IndexedDB as a playable Blob.
 */
export async function getVoiceNote(id: string): Promise<LoadedVoiceNote | null> {
  if (!id) return null;
  const db = await openVoiceDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VOICE_STORE_NAME, 'readonly');
      const req = tx.objectStore(VOICE_STORE_NAME).get(id);
      req.onsuccess = () => {
        const res = req.result as (Partial<StoredVoiceNote> & {blob?: Blob}) | undefined;
        if (!res) {
          resolve(null);
          return;
        }
        const mimeType = typeof res.mimeType === 'string' && res.mimeType ? res.mimeType : 'audio/webm';
        let blob: Blob | null = null;
        if (res.buffer instanceof ArrayBuffer) {
          blob = new Blob([res.buffer], {type: mimeType});
        } else if (res.blob instanceof Blob) {
          blob = res.blob;
        }
        if (!blob || blob.size === 0) {
          resolve(null);
          return;
        }
        resolve({
          id: typeof res.id === 'string' ? res.id : id,
          dateKey: typeof res.dateKey === 'string' ? res.dateKey : '',
          blob,
          mimeType,
          durationSec:
            typeof res.durationSec === 'number' && Number.isFinite(res.durationSec)
              ? Math.max(0, Math.round(res.durationSec))
              : 0,
          sizeBytes: typeof res.sizeBytes === 'number' ? res.sizeBytes : blob.size,
          createdAt: typeof res.createdAt === 'number' ? res.createdAt : 0,
        });
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteVoiceNote(id: string): Promise<void> {
  if (!id) return;
  const db = await openVoiceDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VOICE_STORE_NAME, 'readwrite');
      tx.objectStore(VOICE_STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearAllVoiceNotes(): Promise<void> {
  const db = await openVoiceDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VOICE_STORE_NAME, 'readwrite');
      tx.objectStore(VOICE_STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function arrayBufferToBase64Chunked(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 8192;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    let chunk = '';
    for (let j = 0; j < slice.length; j++) {
      chunk += String.fromCharCode(slice[j]);
    }
    binary += chunk;
  }
  return btoa(binary);
}

function base64ToArrayBufferSafe(base64: string): ArrayBuffer | null {
  try {
    const clean = base64.replace(/\s+/g, '');
    const binary = atob(clean);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  } catch {
    return null;
  }
}

export async function exportAllVoiceNotes(): Promise<ExportedVoiceNoteRecord[]> {
  const db = await openVoiceDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VOICE_STORE_NAME, 'readonly');
      const req = tx.objectStore(VOICE_STORE_NAME).getAll();
      req.onsuccess = async () => {
        const rows = Array.isArray(req.result) ? req.result : [];
        const out: ExportedVoiceNoteRecord[] = [];
        for (const raw of rows) {
          if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string') continue;
          const item = raw as Partial<StoredVoiceNote> & {blob?: Blob};
          let buf: ArrayBuffer | null = null;
          if (item.buffer instanceof ArrayBuffer) {
            buf = item.buffer;
          } else if (item.blob instanceof Blob) {
            try {
              buf = await item.blob.arrayBuffer();
            } catch {
              buf = null;
            }
          }
          if (!buf || buf.byteLength === 0) continue;
          out.push({
            id: raw.id,
            dateKey: typeof item.dateKey === 'string' ? item.dateKey : '',
            mimeType: typeof item.mimeType === 'string' && item.mimeType ? item.mimeType : 'audio/webm',
            durationSec:
              typeof item.durationSec === 'number' && Number.isFinite(item.durationSec)
                ? Math.max(1, Math.round(item.durationSec))
                : 1,
            sizeBytes: buf.byteLength,
            createdAt:
              typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
                ? item.createdAt
                : Date.now(),
            base64Data: arrayBufferToBase64Chunked(buf),
          });
        }
        resolve(out);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function importVoiceNotes(
  items: ExportedVoiceNoteRecord[],
  mode: 'replace' | 'merge'
): Promise<{imported: number; skipped: number}> {
  if (mode === 'replace') {
    await clearAllVoiceNotes();
  }
  if (!Array.isArray(items) || items.length === 0) {
    return {imported: 0, skipped: 0};
  }
  const db = await openVoiceDb();
  if (!db) return {imported: 0, skipped: items.length};

  const validEntries: StoredVoiceNote[] = [];
  let skipped = 0;
  for (const item of items) {
    if (!item || typeof item !== 'object' || typeof item.id !== 'string' || typeof item.base64Data !== 'string') {
      skipped += 1;
      continue;
    }
    const buf = base64ToArrayBufferSafe(item.base64Data);
    if (!buf || buf.byteLength === 0) {
      skipped += 1;
      continue;
    }
    validEntries.push({
      id: item.id,
      dateKey: typeof item.dateKey === 'string' ? item.dateKey : '',
      buffer: buf,
      mimeType: typeof item.mimeType === 'string' && item.mimeType ? item.mimeType : 'audio/webm',
      durationSec:
        typeof item.durationSec === 'number' && Number.isFinite(item.durationSec)
          ? Math.max(1, Math.round(item.durationSec))
          : 1,
      sizeBytes: buf.byteLength,
      createdAt:
        typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
          ? item.createdAt
          : Date.now(),
    });
  }

  if (validEntries.length === 0) {
    return {imported: 0, skipped};
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VOICE_STORE_NAME, 'readwrite');
      const store = tx.objectStore(VOICE_STORE_NAME);
      for (const entry of validEntries) {
        if (mode === 'merge') {
          const checkReq = store.getKey(entry.id);
          checkReq.onsuccess = () => {
            if (checkReq.result === undefined) {
              store.put(entry);
            }
          };
        } else {
          store.put(entry);
        }
      }
      tx.oncomplete = () => resolve({imported: validEntries.length, skipped});
      tx.onerror = () => resolve({imported: 0, skipped: items.length});
    } catch {
      resolve({imported: 0, skipped: items.length});
    }
  });
}

export function formatVoiceDuration(seconds: number, num: NumeralSystem): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return formatDigits(`${pad2(mins)}:${pad2(secs)}`, num);
}

// Shared lightweight playback coordinator so only one voice note plays at a time
const stopListeners = new Map<string, () => void>();

export function registerVoicePlayerInstance(instanceId: string, stopFn: () => void): () => void {
  stopListeners.set(instanceId, stopFn);
  return () => {
    if (stopListeners.get(instanceId) === stopFn) {
      stopListeners.delete(instanceId);
    }
  };
}

export function stopOtherVoicePlayers(exceptInstanceId: string): void {
  for (const [id, fn] of stopListeners.entries()) {
    if (id !== exceptInstanceId) {
      try {
        fn();
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}
