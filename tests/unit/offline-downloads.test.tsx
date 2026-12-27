import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DownloadLessonButton } from '@/components/learner/download-lesson-button';
import { DownloadsView } from '@/app/(public)/downloads/downloads-view';
import { downloadErrorText, downloadLesson, formatBytes } from '@/lib/offline/downloads';
import { ApiClientError, apiClient } from '@/lib/api-client';
import type { OfflineManifest, SavedLesson } from '@/types/offline';

vi.mock('next/navigation', () => ({ usePathname: () => '/downloads', useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-client')>();
  return { ...actual, apiClient: { get: vi.fn() } };
});

// IndexedDB stand-in: the lesson records, kept in a Map.
const records = new Map<string, SavedLesson>();
vi.mock('@/lib/offline/store', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/offline/store')>();
  return {
    ...actual,
    offlineSupported: () => true,
    offlineStore: {
      list: vi.fn(async () => [...records.values()]),
      get: vi.fn(async (id: string) => records.get(id)),
      put: vi.fn(async (l: SavedLesson) => void records.set(l.lessonId, l)),
      remove: vi.fn(async (id: string) => void records.delete(id)),
    },
  };
});

// Cache API stand-in: one Map of key → body text per cache name.
const cacheStore = new Map<string, Map<string, string>>();
function installCaches() {
  const open = async (name: string) => {
    if (!cacheStore.has(name)) cacheStore.set(name, new Map());
    const c = cacheStore.get(name)!;
    return {
      put: async (req: Request, res: Response) => void c.set(req.url, await res.text()),
      match: async (url: string) => (c.has(url) ? new Response(c.get(url)) : undefined),
    };
  };
  vi.stubGlobal('caches', { open, delete: vi.fn(async (name: string) => cacheStore.delete(name)), keys: async () => [...cacheStore.keys()] });
}

const R2 = 'https://pub.example.r2.dev/courses/c1/lessons/l1/hls/1/';
/** The contract's HLS example, for a two-piece lesson with one PDF. */
const MANIFEST: OfflineManifest = {
  lesson: { id: 'l1', courseId: 'c1', courseTitle: 'UI/UX Design Systems', sectionId: 's1', sectionTitle: 'Module 1', title: 'Intro to Design Tokens', type: 'VIDEO', content: '<p>Tokens are <b>named values</b>.</p>', videoDuration: 120, videoStatus: 'READY' },
  video: {
    type: 'HLS',
    selectedQuality: '480p',
    availableQualities: [{ label: '480p', height: 480, bandwidth: 1_400_000 }],
    playbackUrl: `${R2}480p.m3u8`,
    assets: [
      { cacheKey: `${R2}480p.m3u8`, downloadUrl: `${R2}480p.m3u8?sig=1` },
      { cacheKey: `${R2}480p_000.ts`, downloadUrl: `${R2}480p_000.ts?sig=1` },
    ],
    estimatedBytes: 20,
  },
  materials: [{ id: 'm1', title: 'Token Cheat Sheet', fileName: 'tokens.pdf', mimeType: 'application/pdf', fileSize: 5, url: 'https://pub.example.r2.dev/tokens.pdf' }],
  materialsEstimatedBytes: 5,
  totalAssetsCount: 3,
  estimatedTotalBytes: 25,
  generatedAt: '2026-12-21T18:00:00.000Z',
};

const BODIES: Record<string, string> = { '480p.m3u8': '#EXTM3U', '480p_000.ts': 'TS-BYTES-ABCDEFGH', 'tokens.pdf': 'PDF-1' };
const fetchMock = vi.fn(async (url: string) => {
  const name = Object.keys(BODIES).find((k) => url.includes(k));
  return name ? new Response(BODIES[name], { status: 200, headers: { 'content-type': 'application/octet-stream' } }) : new Response('nope', { status: 404 });
});

const withQuery = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

beforeEach(() => {
  records.clear();
  cacheStore.clear();
  installCaches();
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
  vi.mocked(apiClient.get).mockReset().mockResolvedValue(MANIFEST);
});
afterEach(() => vi.unstubAllGlobals());

describe('downloadLesson', () => {
  it("stores every file under its cache key, saves the lesson's details and reports progress", async () => {
    const progress: number[] = [];
    const saved = await downloadLesson({ lessonId: 'l1', courseSlug: 'ui-ux-design-systems', onProgress: (p) => progress.push(p.filesDone) });

    expect(apiClient.get).toHaveBeenCalledWith('/learner/lessons/l1/offline-manifest', { params: { quality: '480p' } });
    const cache = cacheStore.get('editech-offline-lesson-l1')!;
    // Fetched from the (signed) download URL, stored under the plain URL the player will ask for.
    expect(fetchMock).toHaveBeenCalledWith(`${R2}480p.m3u8?sig=1`, expect.anything());
    expect([...cache.keys()]).toEqual([`${R2}480p.m3u8`, `${R2}480p_000.ts`, 'https://pub.example.r2.dev/tokens.pdf']);
    expect(cache.get(`${R2}480p_000.ts`)).toBe('TS-BYTES-ABCDEFGH');
    expect(progress.at(-1)).toBe(3);

    expect(saved).toMatchObject({ lessonId: 'l1', courseSlug: 'ui-ux-design-systems', title: 'Intro to Design Tokens', video: { type: 'HLS', playbackUrl: `${R2}480p.m3u8`, quality: '480p' } });
    expect(saved.bytes).toBe('#EXTM3U'.length + 'TS-BYTES-ABCDEFGH'.length + 'PDF-1'.length);
    expect(records.get('l1')).toEqual(saved);
  });

  it('removes whatever it stored when a file fails, and saves nothing', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ ...MANIFEST, video: { ...MANIFEST.video, assets: [...MANIFEST.video.assets, { cacheKey: `${R2}missing.ts`, downloadUrl: `${R2}missing.ts` }] } });
    await expect(downloadLesson({ lessonId: 'l1', courseSlug: null })).rejects.toThrow(/Download failed/);
    expect(cacheStore.has('editech-offline-lesson-l1')).toBe(false);
    expect(records.size).toBe(0);
  });
});

describe('download errors in plain words', () => {
  const api = (status: number, code: string) => new ApiClientError(status, 'x', { success: false, error: { code, message: code } });
  it.each([
    [api(403, 'ENROLMENT_REQUIRED'), 'Enrol in this course to download its lessons.'],
    [api(503, 'OFFLINE_MANIFEST_UNAVAILABLE'), "This lesson can't be downloaded right now. Please try again later."],
    [api(404, 'NOT_FOUND'), 'Offline downloads are coming soon.'],
    [new DOMException('full', 'QuotaExceededError'), "There isn't enough space on this device. Remove a download and try again."],
    [new DOMException('stop', 'AbortError'), 'Download cancelled.'],
  ])('%s', (err, text) => expect(downloadErrorText(err)).toBe(text));

  it('formats sizes', () => {
    expect(formatBytes(21_000_000)).toBe('21 MB');
    expect(formatBytes(850_000)).toBe('850 KB');
    expect(formatBytes(1_400_000_000)).toBe('1.4 GB');
  });
});

describe('Download for offline (player)', () => {
  it('downloads the lesson, then says it is downloaded and can remove it', async () => {
    withQuery(<DownloadLessonButton lessonId="l1" courseSlug="ui-ux-design-systems" />);
    fireEvent.click(await screen.findByRole('button', { name: /Download for offline/ }));
    const done = await screen.findByRole('link', { name: /Downloaded/ });
    expect(done).toHaveAttribute('href', '/downloads');
    fireEvent.click(screen.getByRole('button', { name: 'Remove download' }));
    expect(await screen.findByRole('button', { name: /Download for offline/ })).toBeInTheDocument();
    expect(records.size).toBe(0);
    expect(cacheStore.has('editech-offline-lesson-l1')).toBe(false);
  });

  it("says downloads are coming soon while the API doesn't have them yet", async () => {
    vi.mocked(apiClient.get).mockRejectedValue(new ApiClientError(404, 'Not Found', { success: false, error: { code: 'NOT_FOUND', message: 'Cannot GET' } }));
    withQuery(<DownloadLessonButton lessonId="l1" courseSlug="ui-ux-design-systems" />);
    fireEvent.click(await screen.findByRole('button', { name: /Download for offline/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Offline downloads are coming soon.');
  });
});

describe('Downloads page', () => {
  const saved = (id: string, title: string, course = 'UI/UX Design Systems', extra: Partial<SavedLesson> = {}): SavedLesson => ({
    lessonId: id,
    courseId: 'c1',
    courseTitle: course,
    courseSlug: 'ui-ux-design-systems',
    sectionTitle: 'Module 1',
    title,
    content: '<p>Tokens are <b>named values</b>.</p>',
    videoDuration: 120,
    video: { type: 'HLS', playbackUrl: `${R2}480p.m3u8`, quality: '480p' },
    materials: MANIFEST.materials,
    bytes: 21_000_000,
    downloadedAt: '2026-12-27T10:00:00.000Z',
    ...extra,
  });

  it('says how to download when there is nothing yet', async () => {
    withQuery(<DownloadsView />);
    expect(await screen.findByText('No downloads yet')).toBeInTheDocument();
  });

  it('lists downloads by course with their size, and removes one', async () => {
    records.set('l1', saved('l1', 'Intro to Design Tokens'));
    records.set('l2', saved('l2', 'Welcome to React', 'React for Beginners', { downloadedAt: '2026-12-26T10:00:00.000Z' }));
    withQuery(<DownloadsView />);
    expect(await screen.findByText('2 lessons on this device · 42 MB')).toBeInTheDocument();
    const uiux = screen.getByRole('region', { name: 'UI/UX Design Systems' });
    expect(within(uiux).getByText('Module 1 · 2 min · 480p · 21 MB')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'React for Beginners' })).toHaveTextContent('Welcome to React');
    fireEvent.click(screen.getByRole('button', { name: 'Remove Welcome to React from this device' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'React for Beginners' })).not.toBeInTheDocument());
  });

  it("opens a lesson with its video, its notes as plain text and its files, and says when you're offline", async () => {
    records.set('l1', saved('l1', 'Intro to Design Tokens'));
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    withQuery(<DownloadsView />);
    expect(await screen.findByText(/You're offline. Your downloaded lessons still play./)).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Play Intro to Design Tokens' }));
    expect(screen.getByRole('heading', { name: 'Intro to Design Tokens' })).toBeInTheDocument();
    expect(screen.getByLabelText('Video: Intro to Design Tokens')).toBeInTheDocument();
    expect(screen.getByText('Tokens are named values.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Token Cheat Sheet/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Open the course/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /All downloads/ }));
    expect(screen.getByRole('heading', { name: 'Downloads' })).toBeInTheDocument();
  });
});
