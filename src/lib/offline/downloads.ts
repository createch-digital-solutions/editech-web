/**
 * Downloading a lesson for offline viewing (SCRUM-65, contract `api-contracts-offline-pwa.md`):
 * 1. GET /learner/lessons/:id/offline-manifest lists the lesson's files (video playlist and pieces, or one MP4,
 *    and its materials) and details.
 * 2. Each file is fetched and stored in the lesson's Cache API bucket under its `cacheKey`, so the service
 *    worker can answer the player's requests for it offline, even after a signed download URL has expired.
 * 3. The lesson's details are saved in IndexedDB for the Downloads page.
 * If anything fails (or the learner cancels), whatever was stored is removed again.
 */

import { ApiClientError, apiClient } from '@/lib/api-client';
import { lessonCacheName, offlineStore } from '@/lib/offline/store';
import type { OfflineManifest, SavedLesson } from '@/types/offline';

export const DEFAULT_QUALITY = '480p';

export interface DownloadProgress {
  filesDone: number;
  filesTotal: number;
  bytesDone: number;
  /** Null when the API doesn't know the size (an MP4 whose size isn't recorded). */
  bytesTotal: number | null;
}

/** Tells the service worker (public/sw.js) which files are downloaded now, so it answers requests for them. */
async function notifyWorker() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    (reg?.active ?? navigator.serviceWorker?.controller)?.postMessage({ type: 'offline-lessons-changed' });
  } catch {
    // No service worker (e.g. local development): the files are still saved and picked up when it starts.
  }
}

export function getOfflineManifest(lessonId: string, quality = DEFAULT_QUALITY) {
  return apiClient.get<OfflineManifest>(`/learner/lessons/${encodeURIComponent(lessonId)}/offline-manifest`, { params: { quality } });
}

/** Stores one file in the cache while counting its bytes as they arrive. */
async function storeFile(cache: Cache, cacheKey: string, downloadUrl: string, signal: AbortSignal | undefined, onBytes: (n: number) => void) {
  const res = await fetch(downloadUrl, { signal });
  if (!res.ok) throw new Error(`Download failed (${res.status}) for ${downloadUrl}`);
  const headers = new Headers();
  for (const h of ['content-type', 'content-length', 'etag', 'last-modified']) {
    const v = res.headers.get(h);
    if (v) headers.set(h, v);
  }
  if (!res.body) {
    await cache.put(new Request(cacheKey), new Response(await res.blob(), { status: 200, headers }));
    onBytes(Number(res.headers.get('content-length')) || 0);
    return;
  }
  // One copy goes into the cache, the other is read only to count bytes for the progress bar.
  const [toCache, toCount] = res.body.tee();
  const stored = cache.put(new Request(cacheKey), new Response(toCache, { status: 200, headers }));
  const reader = toCount.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    onBytes(value.byteLength);
  }
  await stored;
}

/**
 * Downloads a lesson and returns what was saved. `courseSlug` is kept so the Downloads page can link back to
 * the course when online.
 */
export async function downloadLesson({
  lessonId,
  courseSlug,
  quality = DEFAULT_QUALITY,
  onProgress,
  signal,
}: {
  lessonId: string;
  courseSlug: string | null;
  quality?: string;
  onProgress?: (p: DownloadProgress) => void;
  signal?: AbortSignal;
}): Promise<SavedLesson> {
  const manifest = await getOfflineManifest(lessonId, quality);
  const files = [...manifest.video.assets, ...manifest.materials.map((m) => ({ cacheKey: m.url, downloadUrl: m.url }))];
  const progress: DownloadProgress = { filesDone: 0, filesTotal: files.length, bytesDone: 0, bytesTotal: manifest.estimatedTotalBytes };
  onProgress?.({ ...progress });

  const name = lessonCacheName(lessonId);
  // Ask the browser not to clear stored lessons when space runs low (it may say no; downloads still work).
  void navigator.storage?.persist?.().catch(() => false);
  const cache = await caches.open(name);
  try {
    for (const f of files) {
      await storeFile(cache, f.cacheKey, f.downloadUrl, signal, (n) => {
        progress.bytesDone += n;
        onProgress?.({ ...progress });
      });
      progress.filesDone += 1;
      onProgress?.({ ...progress });
    }
    const saved: SavedLesson = {
      lessonId: manifest.lesson.id,
      courseId: manifest.lesson.courseId,
      courseTitle: manifest.lesson.courseTitle,
      courseSlug,
      sectionTitle: manifest.lesson.sectionTitle,
      title: manifest.lesson.title,
      content: manifest.lesson.content,
      videoDuration: manifest.lesson.videoDuration,
      video: { type: manifest.video.type, playbackUrl: manifest.video.playbackUrl, quality: manifest.video.selectedQuality },
      materials: manifest.materials,
      bytes: progress.bytesDone,
      downloadedAt: new Date().toISOString(),
    };
    await offlineStore.put(saved);
    await notifyWorker();
    return saved;
  } catch (err) {
    await caches.delete(name).catch(() => false);
    throw err;
  }
}

/** Deletes a downloaded lesson's files and details from this device. */
export async function removeDownload(lessonId: string) {
  await Promise.all([caches.delete(lessonCacheName(lessonId)).catch(() => false), offlineStore.remove(lessonId)]);
  await notifyWorker();
}

/** "21 MB", "850 KB" */
export function formatBytes(bytes: number) {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (bytes >= 1e6) return `${Math.round(bytes / 1e6)} MB`;
  return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}

/** Plain words for a failed download. */
export function downloadErrorText(err: unknown) {
  if (err instanceof DOMException && err.name === 'AbortError') return 'Download cancelled.';
  if (err instanceof DOMException && err.name === 'QuotaExceededError') return "There isn't enough space on this device. Remove a download and try again.";
  if (err instanceof ApiClientError) {
    if (err.code === 'ENROLMENT_REQUIRED') return 'Enrol in this course to download its lessons.';
    if (err.code === 'LESSON_NOT_FOUND') return "This lesson isn't available any more.";
    if (err.code === 'OFFLINE_MANIFEST_UNAVAILABLE') return "This lesson can't be downloaded right now. Please try again later.";
    if (err.status === 404 || err.status === 405) return 'Offline downloads are coming soon.';
    if (err.status === 401) return 'Your session has ended. Please sign in again.';
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) return "You're offline. Connect to the internet to download.";
  return "The download didn't finish. Please try again.";
}
