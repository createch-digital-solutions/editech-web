import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ProgressSync } from '@/components/pwa/progress-sync';
import { DownloadsView } from '@/app/(public)/downloads/downloads-view';
import { recordProgress, syncProgress } from '@/lib/offline/progress-sync';
import { ApiClientError, apiClient } from '@/lib/api-client';
import type { ProgressSyncResponse, QueuedProgress, SavedLesson } from '@/types/offline';

vi.mock('next/navigation', () => ({ usePathname: () => '/downloads', useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock('@clerk/nextjs', () => ({ useAuth: () => ({ isLoaded: true, isSignedIn: true }) }));
vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-client')>();
  return { ...actual, apiClient: { get: vi.fn(), post: vi.fn() } };
});

// IndexedDB stand-ins: downloaded lessons and the progress queue (hoisted, so the mock below can use them).
const { lessons, queue } = vi.hoisted(() => ({ lessons: new Map<string, SavedLesson>(), queue: new Map<string, QueuedProgress>() }));
vi.mock('@/lib/offline/store', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/offline/store')>();
  const store = <T extends { lessonId: string }>(m: Map<string, T>) => ({
    list: vi.fn(async () => [...m.values()]),
    get: vi.fn(async (id: string) => m.get(id)),
    put: vi.fn(async (v: T) => void m.set(v.lessonId, structuredClone(v))),
    remove: vi.fn(async (id: string) => void m.delete(id)),
  });
  return { ...actual, offlineSupported: () => true, offlineStore: store(lessons), progressQueue: store(queue) };
});

const ok = (lessonId: string, xpAwarded = 0) => ({ lessonId, synced: true as const, isCompleted: true, courseProgressPercentage: 50, enrolmentStatus: 'ACTIVE', xpAwarded });
const reply = (over: Partial<ProgressSyncResponse>): ProgressSyncResponse => ({ syncedCount: 0, failedCount: 0, totalXpAwarded: 0, newlyAwardedBadges: [], certificates: [], results: [], ...over });

let online = true;
beforeEach(() => {
  lessons.clear();
  queue.clear();
  online = true;
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online);
  vi.mocked(apiClient.post).mockReset();
});
afterEach(() => vi.restoreAllMocks());

const withQuery = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

describe('recordProgress', () => {
  it('keeps the furthest position and never undoes a completion', async () => {
    await recordProgress('l1', { watchTime: 90.7 });
    await recordProgress('l1', { watchTime: 30 });
    expect(queue.get('l1')).toMatchObject({ watchTime: 90 });
    await recordProgress('l1', { completed: true });
    await recordProgress('l1', { watchTime: 120 });
    expect(queue.get('l1')).toMatchObject({ watchTime: 120, completed: true });
  });
});

describe('syncProgress (POST /learner/progress/sync)', () => {
  it('sends the saved progress and forgets what the API accepted or can never accept', async () => {
    await recordProgress('l1', { watchTime: 300, completed: true });
    await recordProgress('l2', { watchTime: 120 });
    await recordProgress('l3', { watchTime: 60 });
    vi.mocked(apiClient.post).mockResolvedValue(
      reply({
        syncedCount: 1,
        failedCount: 2,
        totalXpAwarded: 225,
        newlyAwardedBadges: [{ id: 'b', name: 'Certified Graduate', description: '', iconUrl: null, triggerType: 'COURSE_COMPLETE', xpBonus: 500, earnedAt: '' }],
        certificates: [{ id: 'cert-1', certificateUid: 'CRT-1', courseTitle: 'UI/UX Design Systems', issuedAt: '' }],
        results: [ok('l1', 225), { lessonId: 'l2', synced: false, errorCode: 'ENROLMENT_REQUIRED', message: 'Not enrolled' }, { lessonId: 'l3', synced: false, errorCode: 'INTERNAL', message: 'x' }],
      })
    );
    const outcome = await syncProgress();
    expect(apiClient.post).toHaveBeenCalledWith('/learner/progress/sync', {
      events: [{ lessonId: 'l1', watchTime: 300, completed: true }, { lessonId: 'l2', watchTime: 120 }, { lessonId: 'l3', watchTime: 60 }],
    });
    expect(outcome).toEqual({ synced: 1, xp: 225, badges: ['Certified Graduate'], certificates: [{ id: 'cert-1', courseTitle: 'UI/UX Design Systems' }] });
    // l1 accepted, l2 can never be (not enrolled): gone. l3 hit a passing error: kept for next time.
    expect([...queue.keys()]).toEqual(['l3']);
  });

  it('keeps progress made while it was being sent', async () => {
    await recordProgress('l1', { watchTime: 60 });
    vi.mocked(apiClient.post).mockImplementation(async () => {
      await recordProgress('l1', { watchTime: 200 });
      return reply({ syncedCount: 1, results: [ok('l1')] });
    });
    await syncProgress();
    expect(queue.get('l1')).toMatchObject({ watchTime: 200 });
  });

  it('sends nothing while offline, and keeps everything if the API is not ready', async () => {
    await recordProgress('l1', { completed: true });
    online = false;
    expect(await syncProgress()).toBeNull();
    expect(apiClient.post).not.toHaveBeenCalled();
    online = true;
    vi.mocked(apiClient.post).mockRejectedValue(new ApiClientError(404, 'Not Found', { success: false, error: { code: 'NOT_FOUND', message: 'Cannot POST' } }));
    expect(await syncProgress()).toBeNull();
    expect(queue.has('l1')).toBe(true);
  });

  it('sends at most 50 at a time', async () => {
    for (let i = 0; i < 51; i++) await recordProgress(`l${i}`, { watchTime: 10 });
    vi.mocked(apiClient.post).mockImplementation(async (_p, body) => {
      const events = (body as { events: { lessonId: string }[] }).events;
      return reply({ syncedCount: events.length, results: events.map((e) => ok(e.lessonId)) });
    });
    await syncProgress();
    expect(vi.mocked(apiClient.post).mock.calls.map((c) => (c[1] as { events: unknown[] }).events.length)).toEqual([50, 1]);
    expect(queue.size).toBe(0);
  });
});

describe('ProgressSync (back online)', () => {
  it('sends offline progress when the connection comes back and says what was earned', async () => {
    online = false;
    await recordProgress('l1', { completed: true });
    withQuery(<ProgressSync />);
    expect(apiClient.post).not.toHaveBeenCalled();

    vi.mocked(apiClient.post).mockResolvedValue(
      reply({ syncedCount: 1, totalXpAwarded: 550, newlyAwardedBadges: [{ id: 'b', name: 'Certified Graduate', description: '', iconUrl: null, triggerType: 'COURSE_COMPLETE', xpBonus: 500, earnedAt: '' }], certificates: [{ id: 'cert-1', certificateUid: 'CRT-1', courseTitle: 'UI/UX Design Systems', issuedAt: '' }], results: [ok('l1', 550)] })
    );
    online = true;
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    await waitFor(() => expect(apiClient.post).toHaveBeenCalled());
    const message = await screen.findByRole('status');
    expect(message).toHaveTextContent('Your offline progress is saved · 1 lesson');
    expect(message).toHaveTextContent('+550 XP · New badge: Certified Graduate');
    expect(screen.getByRole('link', { name: /Certificate earned: UI\/UX Design Systems/ })).toHaveAttribute('href', '/certificates/cert-1');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('sends a position saved while watching online without showing a message', async () => {
    vi.mocked(apiClient.post).mockResolvedValue(reply({ syncedCount: 1, results: [ok('l1')] }));
    withQuery(<ProgressSync />);
    await act(async () => {
      await recordProgress('l1', { watchTime: 45 });
    });
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith('/learner/progress/sync', { events: [{ lessonId: 'l1', watchTime: 45 }] }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});

describe('Downloads — Mark Complete', () => {
  it('marks a downloaded lesson complete on the device while offline, to be sent when back online', async () => {
    online = false;
    lessons.set('l1', {
      lessonId: 'l1', courseId: 'c1', courseTitle: 'UI/UX Design Systems', courseSlug: 'ui-ux-design-systems', sectionTitle: 'Module 1', title: 'Intro to Design Tokens', content: null, videoDuration: 120,
      video: { type: 'NONE', playbackUrl: null, quality: null }, materials: [], bytes: 1000, downloadedAt: '2026-12-27T10:00:00.000Z',
    });
    withQuery(<DownloadsView />);
    fireEvent.click(await screen.findByRole('button', { name: 'Play Intro to Design Tokens' }));
    fireEvent.click(screen.getByRole('button', { name: /Mark Complete/ }));
    expect(await screen.findByText("Saved on this device. It will count towards your course when you're back online.")).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
    expect(queue.get('l1')).toMatchObject({ completed: true });
    expect(lessons.get('l1')?.completedAt).toBeTruthy();
    expect(apiClient.post).not.toHaveBeenCalled();
  });
});
