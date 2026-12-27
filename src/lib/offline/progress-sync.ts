/**
 * Progress made on downloaded lessons (SCRUM-65/66, contract `api-contracts-offline-pwa.md` §3.2).
 * - recordProgress keeps it on the device (IndexedDB "sync-queue"), so nothing is lost without internet.
 * - syncProgress sends it with POST /learner/progress/sync when online, and forgets what the API accepted.
 *   The API never moves a learner back (it keeps the furthest position) and never awards XP twice, so sending
 *   the same progress again is safe.
 */

import { ApiClientError, apiClient } from '@/lib/api-client';
import { progressQueue } from '@/lib/offline/store';
import type { ProgressSyncRequest, ProgressSyncResponse, QueuedProgress, SyncOutcome } from '@/types/offline';

/** Fired on window after progress is saved on the device; ProgressSync then sends it if online. */
export const PROGRESS_RECORDED = 'createch:progress-recorded';

/** The API takes at most 50 events per request. */
const BATCH = 50;

/** Errors that won't go away by trying again: those entries are dropped instead of being sent forever. */
const PERMANENT = new Set(['ENROLMENT_REQUIRED', 'LESSON_NOT_FOUND', 'VALIDATION_ERROR', 'NOT_ENROLLED']);

/** Saves progress on a lesson on this device: the furthest position wins, and a completion stays. */
export async function recordProgress(lessonId: string, change: { watchTime?: number; completed?: boolean }) {
  const now = await progressQueue.get(lessonId);
  const watchTime = Math.max(now?.watchTime ?? 0, Math.floor(change.watchTime ?? 0));
  const entry: QueuedProgress = {
    lessonId,
    ...(watchTime > 0 ? { watchTime } : {}),
    ...(now?.completed || change.completed ? { completed: true } : {}),
    updatedAt: new Date().toISOString(),
  };
  await progressQueue.put(entry);
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(PROGRESS_RECORDED));
  return entry;
}

const toEvent = (q: QueuedProgress): ProgressSyncRequest['events'][number] => ({
  lessonId: q.lessonId,
  ...(q.watchTime !== undefined ? { watchTime: q.watchTime } : {}),
  ...(q.completed ? { completed: true as const } : {}),
});

/** Syncs run one after another: a request made while one is running (say, the connection just came back) waits for it. */
let chain: Promise<unknown> = Promise.resolve();

/**
 * Sends the saved progress to the API. Returns what came of it, or null when there was nothing to send or it
 * couldn't be sent (offline, the endpoint not live yet, a network error); the progress then stays for next time.
 * Never two at once, and never skipped: each call runs after the one before it.
 */
export function syncProgress(): Promise<SyncOutcome | null> {
  const next = chain.then(doSync, doSync);
  chain = next.catch(() => null);
  return next;
}

async function doSync(): Promise<SyncOutcome | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  const queued = (await progressQueue.list()).filter((q) => q.watchTime !== undefined || q.completed);
  if (!queued.length) return null;

  const outcome: SyncOutcome = { synced: 0, xp: 0, badges: [], certificates: [] };
  for (let i = 0; i < queued.length; i += BATCH) {
    const batch = queued.slice(i, i + BATCH);
    let res: ProgressSyncResponse;
    try {
      res = await apiClient.post<ProgressSyncResponse>('/learner/progress/sync', { events: batch.map(toEvent) } satisfies ProgressSyncRequest);
    } catch (err) {
      // Not live yet, signed out, offline or a server error: keep everything for the next try.
      if (err instanceof ApiClientError || err instanceof TypeError) return outcome.synced ? outcome : null;
      throw err;
    }
    for (const r of res.results) {
      const sent = batch.find((q) => q.lessonId === r.lessonId);
      const done = r.synced || PERMANENT.has(r.errorCode);
      if (!sent || !done) continue;
      // Progress made while this was being sent stays, to go next time.
      const current = await progressQueue.get(r.lessonId);
      const unchanged = current && current.updatedAt === sent.updatedAt && current.watchTime === sent.watchTime && !!current.completed === !!sent.completed;
      if (unchanged) await progressQueue.remove(r.lessonId);
    }
    outcome.synced += res.syncedCount;
    outcome.xp += res.totalXpAwarded;
    outcome.badges.push(...res.newlyAwardedBadges.map((b) => b.name));
    outcome.certificates.push(...res.certificates.map((c) => ({ id: c.id, courseTitle: c.courseTitle })));
  }
  return outcome.synced ? outcome : null;
}
