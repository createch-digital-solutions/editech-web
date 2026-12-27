'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Download, FileText, Play, Trash2, VideoOff, WifiOff } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { useRemoveDownload, useSavedLessons } from '@/hooks/use-offline-downloads';
import { formatBytes } from '@/lib/offline/downloads';
import { recordProgress } from '@/lib/offline/progress-sync';
import { lessonCacheName, offlineStore, offlineSupported } from '@/lib/offline/store';
import type { OfflineMaterial, SavedLesson } from '@/types/offline';

/** Online or not, kept up to date. */
function useOnline() {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener('online', cb);
      window.addEventListener('offline', cb);
      return () => {
        window.removeEventListener('online', cb);
        window.removeEventListener('offline', cb);
      };
    },
    () => navigator.onLine,
    () => true
  );
}

/** Lesson notes come as HTML; they are shown as plain text, as in the player. */
const plainText = (html: string) => new DOMParser().parseFromString(html, 'text/html').body.textContent?.trim() ?? '';

const minutes = (seconds: number | null) => (seconds ? `${Math.max(1, Math.round(seconds / 60))} min` : null);

/** Opens a downloaded file (a PDF, slides…) from this device, so it works offline. */
async function openMaterial(lessonId: string, m: OfflineMaterial) {
  const hit = await (await caches.open(lessonCacheName(lessonId))).match(m.url, { ignoreSearch: true });
  if (!hit) {
    window.open(m.url, '_blank', 'noopener,noreferrer');
    return;
  }
  const url = URL.createObjectURL(await hit.blob());
  Object.assign(document.createElement('a'), { href: url, download: m.fileName }).click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** How often the position is saved while a downloaded video plays, as in the course player. */
const SAVE_EVERY_S = 15;

/**
 * Plays a downloaded lesson's video from this device (hls.js for a stream, the browser for an MP4), saving the
 * position every 15 seconds and when paused or finished (kept on the device, sent to the API when online).
 */
function OfflineVideo({ lesson }: { lesson: SavedLesson }) {
  const ref = useRef<HTMLVideoElement>(null);
  const lastSaved = useRef(0);
  const save = (v: HTMLVideoElement) => {
    const t = Math.floor(v.currentTime);
    if (t <= 0 || t === lastSaved.current) return;
    lastSaved.current = t;
    void recordProgress(lesson.lessonId, { watchTime: t }).catch(() => {});
  };
  const [failed, setFailed] = useState(false);
  const src = lesson.video.playbackUrl;
  const stream = lesson.video.type === 'HLS' && !!src;

  useEffect(() => {
    const video = ref.current;
    if (!video || !src || !stream) return;
    let cancelled = false;
    let destroy = () => {};
    // hls.js first: its requests go through the service worker, which answers them from the device. A browser's
    // built-in stream player (Edge, Chrome, Safari) may fetch the pieces itself, outside the worker, so it can't
    // play offline; it's only the fallback where hls.js can't run.
    const native = () => {
      if (video.canPlayType('application/vnd.apple.mpegurl')) video.src = src;
      else setFailed(true);
    };
    import('hls.js')
      .then(({ default: Hls }) => {
        if (cancelled) return;
        if (!Hls.isSupported()) return native();
        const hls = new Hls();
        hls.on(Hls.Events.ERROR, (_e, data) => data.fatal && setFailed(true));
        hls.loadSource(src);
        hls.attachMedia(video);
        destroy = () => hls.destroy();
      })
      .catch(() => !cancelled && native());
    return () => {
      cancelled = true;
      destroy();
    };
  }, [src, stream]);

  if (!src) return null;
  if (failed) {
    return (
      <div className="flex aspect-video flex-col items-center justify-center gap-2 rounded-2xl bg-[#1c1108] px-6 text-center text-[#e8dccf]">
        <VideoOff className="h-8 w-8 text-[#8a7462]" aria-hidden="true" />
        <p className="text-[15px]">This video couldn&apos;t be played. Try removing the download and downloading it again.</p>
      </div>
    );
  }
  return (
    <video
      ref={ref}
      src={stream ? undefined : src}
      controls
      playsInline
      onError={() => setFailed(true)}
      onTimeUpdate={(e) => e.currentTarget.currentTime - lastSaved.current >= SAVE_EVERY_S && save(e.currentTarget)}
      onPause={(e) => save(e.currentTarget)}
      onEnded={(e) => save(e.currentTarget)}
      className="aspect-video w-full rounded-2xl bg-black"
      aria-label={`Video: ${lesson.title}`}
    />
  );
}

/** Marks a downloaded lesson complete: saved on the device straight away, sent to the API when online. */
function MarkComplete({ lesson, online }: { lesson: SavedLesson; online: boolean }) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const done = !!lesson.completedAt;

  async function complete() {
    setBusy(true);
    setProblem('');
    try {
      await offlineStore.put({ ...lesson, completedAt: new Date().toISOString() });
      await recordProgress(lesson.lessonId, { completed: true });
      await queryClient.invalidateQueries({ queryKey: ['offline'] });
    } catch {
      setProblem("That couldn't be saved on this device. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 flex flex-wrap items-center gap-3">
      {done ? (
        <p className="flex items-center gap-2 text-[15px] font-semibold text-[#0d5c3a]">
          <Check className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" />
          Completed
        </p>
      ) : (
        <button
          type="button"
          onClick={() => void complete()}
          disabled={busy}
          className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-brand-gradient px-5 text-[15px] font-bold text-white shadow-lg shadow-brand/30 transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-70"
        >
          {busy ? 'Saving…' : 'Mark Complete'}
          <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
        </button>
      )}
      {done && !online && <p className="text-[14px] text-[#7a6655]">Saved on this device. It will count towards your course when you&apos;re back online.</p>}
      {problem && (
        <p role="alert" className="basis-full text-[14px] text-[#b42318]">
          {problem}
        </p>
      )}
    </div>
  );
}

function LessonViewer({ lesson, online, onBack }: { lesson: SavedLesson; online: boolean; onBack: () => void }) {
  const notes = lesson.content ? plainText(lesson.content) : '';
  return (
    <section aria-labelledby="lesson-title">
      <button type="button" onClick={onBack} className="inline-flex cursor-pointer items-center gap-1.5 text-[15px] font-semibold text-brand hover:text-brand-light">
        <ArrowLeft className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
        All downloads
      </button>
      <p className="mt-4 text-[13px] font-semibold uppercase tracking-[0.08em] text-[#a08a78]">
        {lesson.courseTitle} · {lesson.sectionTitle}
      </p>
      <h1 id="lesson-title" className="mt-1 font-display text-[24px] font-extrabold leading-8 text-[#1c0e04] sm:text-[30px] sm:leading-10">
        {lesson.title}
      </h1>
      <div className="mt-5">
        <OfflineVideo lesson={lesson} />
      </div>
      <MarkComplete lesson={lesson} online={online} />
      {notes && (
        <div className="mt-6 rounded-2xl border border-[#e8d5bb] bg-[#fffdf9] px-5 py-5 sm:px-7">
          <h2 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#a08a78]">Lesson notes</h2>
          <p className="mt-3 whitespace-pre-line text-[16px] leading-[1.75] text-[#3d2b1f]">{notes}</p>
        </div>
      )}
      {lesson.materials.length > 0 && (
        <div className="mt-6">
          <h2 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#a08a78]">Lesson resources</h2>
          <ul className="mt-3 flex flex-wrap gap-2.5">
            {lesson.materials.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => void openMaterial(lesson.lessonId, m)}
                  className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#e8d5bb] bg-[#fffdf9] px-3.5 py-2.5 text-[14px] text-[#3d2b1f] transition-colors hover:border-brand/40"
                >
                  <FileText className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                  <span className="font-medium">{m.title}</span>
                  {m.fileSize ? <span className="text-[12px] text-[#a08a78]">{formatBytes(m.fileSize)}</span> : null}
                  <Download className="h-4 w-4 shrink-0 text-[#a08a78]" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {online && lesson.courseSlug && (
        <Link href={`/learn/${lesson.courseSlug}`} className="mt-6 inline-flex text-[15px] font-semibold text-brand hover:text-brand-light">
          Open the course →
        </Link>
      )}
    </section>
  );
}

/**
 * /downloads — lessons downloaded on this device (SCRUM-65). Everything comes from the device (IndexedDB and the
 * Cache API), so it opens and plays with no internet; the service worker keeps this page for offline use.
 */
export function DownloadsView() {
  const online = useOnline();
  const { data: lessons, isPending } = useSavedLessons();
  const remove = useRemoveDownload();
  const [openId, setOpenId] = useState<string | null>(null);
  const [supported] = useState(() => typeof window === 'undefined' || offlineSupported());

  // Load the video player's code once while online, so the service worker keeps it for offline playback.
  useEffect(() => {
    if (navigator.onLine) void import('hls.js');
  }, []);

  // Opened offline, the page has no sign-in (Clerk can't load without internet), so progress can't be sent when the
  // connection returns. Offer a reload instead of doing it unasked (it would stop a video that's playing).
  const [needsReload, setNeedsReload] = useState(false);
  useEffect(() => {
    const onOnline = () => setNeedsReload(!window.Clerk?.loaded);
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  const open = lessons?.find((l) => l.lessonId === openId) ?? null;
  const total = (lessons ?? []).reduce((sum, l) => sum + l.bytes, 0);
  const byCourse = new Map<string, SavedLesson[]>();
  for (const l of lessons ?? []) byCourse.set(l.courseTitle, [...(byCourse.get(l.courseTitle) ?? []), l]);

  return (
    <main className="learner-compact mx-auto w-full max-w-[960px] flex-1 px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
      {online && needsReload && (
        <div role="status" className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-[#0d5c3a]/25 bg-[#e6f0ea] px-4 py-3 text-[14px] text-[#0d5c3a]">
          <span className="flex-1">You&apos;re back online. Save the progress you made offline to your account.</span>
          <button type="button" onClick={() => window.location.reload()} className="cursor-pointer rounded-lg bg-[#0d5c3a] px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-[#0a4a2f]">
            Save my progress
          </button>
        </div>
      )}
      {!online && (
        <p role="status" className="mb-5 flex items-center gap-2 rounded-xl border border-[#d4920a]/30 bg-[#fdf5e1] px-4 py-3 text-[14px] text-[#7a5200]">
          <WifiOff className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          You&apos;re offline. Your downloaded lessons still play.
        </p>
      )}

      {open ? (
        <LessonViewer lesson={open} online={online} onBack={() => setOpenId(null)} />
      ) : (
        <>
          <h1 className="type-page-title text-[#1c0e04]">Downloads</h1>
          <p className="mt-1 text-[15px] text-[#7a6655]">
            {lessons?.length ? `${lessons.length} ${lessons.length === 1 ? 'lesson' : 'lessons'} on this device · ${formatBytes(total)}` : 'Lessons you download play here, even without internet.'}
          </p>

          {!supported ? (
            <p className="mt-8 rounded-2xl border border-[#e8d5bb] bg-[#fffdf9] px-6 py-8 text-center text-[15px] text-[#7a6655]">This browser can&apos;t save lessons for offline use. Try Chrome, Edge or Safari.</p>
          ) : isPending ? (
            <div className="mt-8 h-[180px] animate-pulse rounded-2xl bg-[#f3e9dc]" aria-label="Loading downloads" />
          ) : !lessons?.length ? (
            <div className="mt-8 flex flex-col items-center rounded-2xl border-2 border-dashed border-[#e8d5bb] bg-[#fffdf9] px-6 py-12 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#fbebe2] text-brand" aria-hidden="true">
                <Download className="h-7 w-7" strokeWidth={1.8} />
              </span>
              <p className="mt-4 font-display text-[20px] font-bold text-[#1c0e04]">No downloads yet</p>
              <p className="mt-1.5 max-w-md text-[15px] leading-6 text-[#7a6655]">Open a lesson in one of your courses and press &ldquo;Download for offline&rdquo;. It will appear here.</p>
              {online && (
                <Link href="/dashboard" className="mt-4 text-[15px] font-semibold text-brand hover:text-brand-light">
                  Go to my courses →
                </Link>
              )}
            </div>
          ) : (
            [...byCourse].map(([course, items]) => (
              <section key={course} className="mt-8" aria-label={course}>
                <h2 className="type-section-title text-[#1c0e04]">{course}</h2>
                <ul className="mt-3 divide-y divide-[#efe2d0] overflow-hidden rounded-2xl border border-[#e8d5bb] bg-[#fffdf9]">
                  {items.map((l) => (
                    <li key={l.lessonId} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                      <button type="button" onClick={() => setOpenId(l.lessonId)} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left" aria-label={`Play ${l.title}`}>
                        <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', l.video.playbackUrl ? 'bg-brand-gradient text-white' : 'bg-[#fbebe2] text-brand')} aria-hidden="true">
                          {l.video.playbackUrl ? <Play className="ml-0.5 h-4 w-4 fill-current" /> : <FileText className="h-4 w-4" />}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[15px] font-semibold text-[#1c0e04]">{l.title}</span>
                          <span className="block truncate text-[13px] text-[#8a7462]">
                            {[l.sectionTitle, minutes(l.videoDuration), l.video.quality && l.video.quality !== 'Original' ? l.video.quality : null, l.bytes ? formatBytes(l.bytes) : null, l.completedAt ? 'Completed' : null].filter(Boolean).join(' · ')}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void remove(l.lessonId)}
                        aria-label={`Remove ${l.title} from this device`}
                        title="Remove from this device"
                        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#a08a78] transition-colors hover:bg-[#fdecea] hover:text-[#b42318]"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </>
      )}
    </main>
  );
}
