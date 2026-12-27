/**
 * Where downloaded lessons live on this device (SCRUM-65):
 * - their details in IndexedDB (database "editech-offline", store "lessons", one record per lesson), so the
 *   Downloads page can list and open them without the API;
 * - their files (video pieces, notes files) in the Cache API, one cache per lesson named
 *   `editech-offline-lesson-<id>`, which the service worker (public/sw.js) serves when offline;
 * - progress made on them that the API hasn't had yet (store "sync-queue", one entry per lesson), sent with
 *   POST /learner/progress/sync when the learner is online (src/lib/offline/progress-sync.ts).
 */

import type { QueuedProgress, SavedLesson } from '@/types/offline';

const DB_NAME = 'editech-offline';
const STORE = 'lessons';
const QUEUE = 'sync-queue';

export const lessonCacheName = (lessonId: string) => `editech-offline-lesson-${lessonId}`;

/** True where this browser can store lessons for offline use. */
export const offlineSupported = () => typeof window !== 'undefined' && 'indexedDB' in window && 'caches' in window;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    // Version 2 adds the progress queue; existing downloads are kept.
    const req = indexedDB.open(DB_NAME, 2);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'lessonId' });
      if (!req.result.objectStoreNames.contains(QUEUE)) req.result.createObjectStore(QUEUE, { keyPath: 'lessonId' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>, storeName = STORE): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = work(db.transaction(storeName, mode).objectStore(storeName));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export const offlineStore = {
  list: () => run<SavedLesson[]>('readonly', (s) => s.getAll() as IDBRequest<SavedLesson[]>),
  get: (lessonId: string) => run<SavedLesson | undefined>('readonly', (s) => s.get(lessonId) as IDBRequest<SavedLesson | undefined>),
  put: (lesson: SavedLesson) => run('readwrite', (s) => s.put(lesson)),
  remove: (lessonId: string) => run('readwrite', (s) => s.delete(lessonId)),
};

/** Progress waiting to be sent to the API, one entry per lesson. */
export const progressQueue = {
  list: () => run<QueuedProgress[]>('readonly', (s) => s.getAll() as IDBRequest<QueuedProgress[]>, QUEUE),
  get: (lessonId: string) => run<QueuedProgress | undefined>('readonly', (s) => s.get(lessonId) as IDBRequest<QueuedProgress | undefined>, QUEUE),
  put: (entry: QueuedProgress) => run('readwrite', (s) => s.put(entry), QUEUE),
  remove: (lessonId: string) => run('readwrite', (s) => s.delete(lessonId), QUEUE),
};
