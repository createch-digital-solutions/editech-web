'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { Check, CircleAlert, CircleCheck, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ApiClientError } from '@/lib/api-client';
import { COURSE_PLACEHOLDER_IMAGE } from '@/lib/courses-api';
import { card, StudioError } from '@/components/instructor/studio-parts';
import { Pill } from '@/components/admin/admin-parts';
import { useAdminCourseActions, useAdminCourses } from '@/hooks/use-admin-courses';
import { ago, length } from '@/lib/admin-data';
import { naira } from '@/lib/instructor-data';
import type { AdminCourseRecord } from '@/types/admin-courses';

/** The most the API sends in one page; the queue shows the newest this many. */
const QUEUE_SIZE = 100;

/** Full links, or images this site ships; anything else falls back to the placeholder. */
const cover = (url: string | null) => (url && /^(https?:\/\/|\/)/.test(url) ? url : COURSE_PLACEHOLDER_IMAGE);

const price = (c: AdminCourseRecord) => (c.isFree || c.price <= 0 ? 'Free' : naira(c.price));

/** Plain words for the API's errors on these actions. */
function actionError(err: unknown) {
  if (err instanceof ApiClientError) {
    if (err.code === 'COURSE_NOT_FOUND') return 'That course no longer exists. The queue has been refreshed.';
    if (err.status === 403) return 'Only admins can do this. Please sign in again.';
  }
  return "That didn't go through. Please try again.";
}

function QueueSkeleton() {
  return (
    <ul className="space-y-3 p-4 sm:px-5" aria-label="Loading the review queue">
      {[0, 1, 2].map((i) => (
        <li key={i} className="flex gap-3.5 rounded-2xl border border-[#efe2d0] bg-[#fffdf9] p-3.5">
          <span className="h-14 w-14 shrink-0 animate-pulse rounded-xl bg-[#f3e6d6]" />
          <span className="flex-1 space-y-2 pt-1">
            <span className="block h-4 w-4/5 animate-pulse rounded bg-[#f3e6d6]" />
            <span className="block h-3 w-1/2 animate-pulse rounded bg-[#f3e6d6]" />
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * /admin/courses — courses instructors submitted for review (GET /admin/courses, status PENDING): the
 * queue on the left, the chosen one on the right with the API's quality checklist. Approving publishes it
 * to the catalogue; rejecting sends it back to the instructor, with an optional reason.
 */
export default function CourseReviewPage() {
  const { data, isPending, isError, isPlaceholderData, refetch } = useAdminCourses({ status: 'PENDING', limit: QUEUE_SIZE });
  const { approve, reject } = useAdminCourseActions();
  const busy = approve.isPending || reject.isPending;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const detail = useRef<HTMLElement>(null);

  const queue = data?.items ?? [];
  const waiting = data?.counts.pending ?? queue.length;
  // After a decision the course leaves the queue, and the next one shows.
  const selected = queue.find((c) => c.id === selectedId) ?? queue[0] ?? null;

  /** Shows a course; on phones and tablets the details sit under the queue, so scroll down to them. */
  function open(id: string) {
    setSelectedId(id);
    setRejecting(false);
    setReason('');
    if (!window.matchMedia('(min-width: 1024px)').matches) detail.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function decide(course: AdminCourseRecord, approved: boolean) {
    setNotice(null);
    try {
      if (approved) await approve.mutateAsync(course.id);
      else await reject.mutateAsync({ id: course.id, reason: reason.trim() || undefined });
      setNotice({ ok: true, text: approved ? `“${course.title}” is approved and now live in the catalogue.` : `“${course.title}” was sent back to the instructor.` });
      setSelectedId(null);
    } catch (err) {
      setNotice({ ok: false, text: actionError(err) });
    } finally {
      setRejecting(false);
      setReason('');
    }
  }

  return (
    <main className="flex w-full flex-1 flex-col lg:flex-row">
      <aside className="border-b border-[#e8d5bb] bg-[#fffdf9] lg:w-[400px] lg:shrink-0 lg:border-b-0 lg:border-r" aria-labelledby="queue-title">
        <div className="border-b border-[#efe2d0] px-5 pb-4 pt-6 sm:px-6">
          <h1 id="queue-title" className="type-section-title text-[#1c0e04]">
            Review Queue
          </h1>
          {data && (
            <p className="mt-1 font-body text-[14px] text-[#7a6655]">
              {waiting === 0 ? 'Nothing waiting' : `${waiting.toLocaleString('en-NG')} ${waiting === 1 ? 'course' : 'courses'} waiting for review`}
              {waiting > queue.length && ` · showing the newest ${queue.length}`}
            </p>
          )}
        </div>

        {isPending ? (
          <QueueSkeleton />
        ) : (
          <ul className={cn('space-y-3 p-4 transition-opacity sm:px-5 lg:max-h-[calc(100vh-11rem)] lg:overflow-y-auto', isPlaceholderData && 'opacity-60')}>
            {queue.map((c) => {
              const on = c.id === selected?.id;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => open(c.id)}
                    aria-current={on ? 'true' : undefined}
                    className={cn(
                      'flex w-full cursor-pointer gap-3.5 rounded-2xl border p-3.5 text-left transition-colors',
                      on ? 'border-[#1e2a78]/30 bg-[#eef0fb]' : 'border-[#e8d5bb] bg-[#fffdf9] hover:border-[#1e2a78]/30'
                    )}
                  >
                    <Image src={cover(c.thumbnailUrl)} alt="" width={116} height={116} unoptimized className="h-14 w-14 shrink-0 rounded-xl object-cover" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-[16px] font-bold text-[#1c0e04]">{c.title}</span>
                      <span className="mt-0.5 block truncate font-body text-[13px] text-[#7a6655]">
                        {c.instructor.name} · {ago(c.updatedAt)}
                      </span>
                      <span className="mt-2 flex gap-1.5">
                        <Pill value="Pending Review" />
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
            {!isError && queue.length === 0 && <li className="px-2 py-8 text-center font-body text-[14px] text-[#7a6655]">Nothing waiting for review.</li>}
          </ul>
        )}
      </aside>

      <section ref={detail} className="min-w-0 flex-1 scroll-mt-16 px-4 pb-12 pt-6 sm:px-6 lg:px-10 lg:pt-8" aria-live="polite">
        {notice && (
          <p
            role={notice.ok ? 'status' : 'alert'}
            className={cn('mb-5 rounded-xl px-4 py-3 font-body text-[14px] font-semibold', notice.ok ? 'bg-[#e6f0ea] text-[#0d5c3a]' : 'bg-[#fdecea] text-[#b42318]')}
          >
            {notice.text}
          </p>
        )}

        {isError ? (
          <StudioError onRetry={() => refetch()} />
        ) : isPending ? null : selected ? (
          <>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 max-w-[520px]">
                <h2 className="type-page-title break-words text-[#1c0e04]">{selected.title}</h2>
                <p className="mt-2 font-body text-[15px] leading-6 text-[#7a6655]">
                  {[
                    selected.instructor.name,
                    `${selected.totalLessons} ${selected.totalLessons === 1 ? 'lesson' : 'lessons'}`,
                    selected.totalDuration > 0 ? length(selected.totalDuration) : null,
                    price(selected),
                    `Submitted ${ago(selected.updatedAt)}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              {!rejecting && (
                <div className="flex gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setRejecting(true)}
                    className="inline-flex h-12 cursor-pointer items-center gap-1.5 rounded-xl border border-[#f2c4c0] bg-[#fdf1f0] px-5 font-body text-[15px] font-semibold text-[#b42318] transition-colors hover:bg-[#fdecea] disabled:cursor-wait disabled:opacity-60"
                  >
                    <X className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                    Reject
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => decide(selected, true)}
                    className="inline-flex h-12 cursor-pointer items-center gap-1.5 rounded-xl bg-brand-gradient px-6 font-body text-[15px] font-semibold text-white shadow-md shadow-brand/30 transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
                  >
                    <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                    {approve.isPending ? 'Approving…' : 'Approve'}
                  </button>
                </div>
              )}
            </div>

            {rejecting && (
              <div className={cn(card, 'mt-5 space-y-3 p-5')}>
                <p className="font-body text-[15px] text-[#3d2b1f]">
                  Send <strong>{selected.title}</strong> back to {selected.instructor.name}? It stays out of the catalogue until it&apos;s approved.
                </p>
                <label className="block">
                  <span className="font-body text-[13px] font-semibold text-[#3d2b1f]">
                    Reason <span className="font-normal text-[#a08a78]">(optional)</span>
                  </span>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g. Lesson 3's video didn't process. Please re-upload it in 720p or higher."
                    className="mt-1.5 w-full rounded-xl border border-[#e8d5bb] bg-white px-3 py-2 font-body text-[14px] text-[#1c0e04] placeholder:text-[#a89282] focus:border-[#1e2a78]/50 focus:outline-none"
                  />
                </label>
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setRejecting(false);
                      setReason('');
                    }}
                    className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-[#e8d5bb] bg-white px-4 font-body text-[14px] font-semibold text-[#3d2b1f]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => decide(selected, false)}
                    className="inline-flex h-10 cursor-pointer items-center rounded-xl bg-[#b42318] px-4 font-body text-[14px] font-semibold text-white transition-colors hover:bg-[#9b1c13] disabled:cursor-wait disabled:opacity-60"
                  >
                    {reject.isPending ? 'Sending back…' : 'Send back to instructor'}
                  </button>
                </div>
              </div>
            )}

            <div className="mt-7 grid gap-5 md:grid-cols-2">
              <section className={cn(card, 'p-6')} aria-labelledby="preview-title">
                <h3 id="preview-title" className="font-display text-[18px] font-bold text-[#1c0e04]">
                  Course Preview
                </h3>
                <Image src={cover(selected.thumbnailUrl)} alt={`Cover of ${selected.title}`} width={640} height={400} unoptimized className="mt-4 aspect-[16/10] w-full rounded-xl object-cover" />
                <p className="mt-4 font-display text-[17px] font-bold text-[#1c0e04]">{selected.title}</p>
                {(selected.category || selected.level) && (
                  <p className="mt-1 font-body text-[13px] font-semibold uppercase tracking-[0.06em] text-[#a08a78]">
                    {[selected.category, selected.level?.toLowerCase()].filter(Boolean).join(' · ')}
                  </p>
                )}
                <p className="mt-1 whitespace-pre-line font-body text-[14px] leading-6 text-[#7a6655]">{selected.description?.trim() || 'No description yet.'}</p>
              </section>

              <section className={cn(card, 'p-6')} aria-labelledby="checklist-title">
                <h3 id="checklist-title" className="font-display text-[18px] font-bold text-[#1c0e04]">
                  Quality Checklist
                </h3>
                <ul className="mt-4 space-y-3.5">
                  {selected.checklist.map((item) => (
                    <li key={item.label} className={cn('flex items-center gap-3 font-body text-[15px]', item.ok ? 'text-[#3d2b1f]' : 'text-[#a86f00]')}>
                      {item.ok ? (
                        <CircleCheck className="h-5 w-5 shrink-0 text-[#0d5c3a]" strokeWidth={1.9} aria-hidden="true" />
                      ) : (
                        <CircleAlert className="h-5 w-5 shrink-0 text-[#d4920a]" strokeWidth={1.9} aria-hidden="true" />
                      )}
                      {item.label}
                      <span className="sr-only">{item.ok ? '(passed)' : '(needs attention)'}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </>
        ) : (
          <div className={cn(card, 'px-6 py-14 text-center')}>
            <CircleCheck className="mx-auto h-9 w-9 text-[#0d5c3a]" strokeWidth={1.7} aria-hidden="true" />
            <p className="mt-3 font-display text-[18px] font-bold text-[#1c0e04]">All caught up</p>
            <p className="mt-1 font-body text-[14px] text-[#7a6655]">No courses are waiting for review.</p>
          </div>
        )}
      </section>
    </main>
  );
}
