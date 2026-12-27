'use client';

import { useState } from 'react';
import { Pin } from 'lucide-react';
import { useInstructorInbox } from '@/hooks/use-course-qa';
import { INBOX_COURSES } from '@/lib/qa-data';
import { timeAgo } from '@/lib/time-ago';
import { cn } from '@/lib/utils';
import type { QaInboxFilter, QaInboxSort, QaQuestion } from '@/types/qa';
import { InboxThread } from './inbox-thread';
import { QaAvatar } from './qa-avatar';

/** "All courses" is a tab like the instructor's own courses. */
const TABS = [...INBOX_COURSES, { id: 'all', title: 'All courses' }];

const CHIPS: { value: QaInboxFilter; label: string }[] = [
  { value: 'unread', label: 'Unread' },
  { value: 'no-answer', label: 'No answer' },
  { value: 'no-top-answer', label: 'No top answer' },
];

/** "oldest waiting 2 days", or "all caught up" when every question has an instructor reply. */
function waiting(noAnswer: number, days: number) {
  if (noAnswer === 0) return 'all caught up';
  if (days < 1) return 'oldest waiting less than a day';
  return `oldest waiting ${days} ${days === 1 ? 'day' : 'days'}`;
}

/** One question in the list on the left. Unread ones are bold with a dot. */
function InboxRow({
  question,
  selected,
  onSelect,
}: {
  question: QaQuestion;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <li className="border-b border-[#efe2d0]">
      <button
        type="button"
        onClick={onSelect}
        aria-current={selected ? 'true' : undefined}
        className={cn(
          'flex w-full cursor-pointer items-start gap-3.5 px-4 py-4 text-left transition-colors',
          selected ? 'bg-[#fdf1e8]' : 'hover:bg-[#fdf6ec]'
        )}
      >
        <QaAvatar name={question.author.name} />
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              'flex items-start gap-2 font-body text-[15px] leading-[22px] text-[#1c0e04]',
              question.isUnread ? 'font-bold' : 'font-semibold'
            )}
          >
            {question.isUnread && (
              <span
                className="mt-2 h-2 w-2 shrink-0 rounded-full bg-brand"
                role="img"
                aria-label="Unread"
              />
            )}
            <span>{question.title}</span>
            {question.isPinned && (
              <Pin
                className="mt-1 h-4 w-4 shrink-0 text-brand"
                aria-label="Pinned"
              />
            )}
          </span>
          <span className="type-small mt-1 block text-[#7a6655]">
            {question.author.name}
            {question.lecture && ` · Lecture ${question.lecture.number}`} ·{' '}
            {timeAgo(question.createdAt)}
          </span>
        </span>
      </button>
    </li>
  );
}

/**
 * The instructor's Q&A inbox (SCRUM-81, "Instructor inbox"): a banner with the numbers that need
 * attention, a tab for each course, chips for unread, no answer and no top answer, the questions on the
 * left, and the chosen question on the right to answer. On a phone the two are shown one at a time.
 */
export function InstructorInbox() {
  const [courseId, setCourseId] = useState(TABS[0].id);
  const [filter, setFilter] = useState<QaInboxFilter>('unread');
  const [sort, setSort] = useState<QaInboxSort>('newest');
  // The question picked in the list. Until one is picked, the first one is shown on a wide screen.
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data, isPending, isError, refetch } = useInstructorInbox(
    courseId,
    filter,
    sort
  );

  const questions = data?.questions ?? [];
  const detailId = selectedId ?? questions[0]?.id;
  const counts = data?.counts;

  // Changing course, chip or sort starts from the top of the new list.
  const change = <T,>(set: (value: T) => void) => {
    return (value: T) => {
      set(value);
      setSelectedId(null);
    };
  };

  return (
    <main className="flex-1 bg-[#fffdf9]">
      <section className="bg-gradient-to-r from-[#1c0e04] to-[#241f3d] px-4 py-8 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1200px]">
          <p className="type-small font-semibold text-[#f0b970]">
            Instructor Portal › Q&amp;A
          </p>
          <h1 className="type-page-title mt-1 text-white">Learner questions</h1>
          {counts && data && (
            <p className="type-body mt-1 text-[#d9c9b5]">
              {counts.unread} unread · {counts.noAnswer} without an answer ·{' '}
              {waiting(counts.noAnswer, data.oldestWaitingDays)}
            </p>
          )}
        </div>
      </section>

      <div className="border-b border-[#e8d5bb]">
        <div
          className="mx-auto flex max-w-[1200px] gap-1 overflow-x-auto px-4 sm:px-6 lg:px-10"
          role="tablist"
          aria-label="Courses"
        >
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={courseId === tab.id}
              onClick={() => change(setCourseId)(tab.id)}
              className={cn(
                '-mb-px shrink-0 cursor-pointer border-b-[3px] px-3 py-3.5 font-body text-[15px] transition-colors sm:px-4',
                courseId === tab.id
                  ? 'border-[#1c0e04] font-semibold text-[#1c0e04]'
                  : 'border-transparent text-[#7a6655] hover:text-[#1c0e04]'
              )}
            >
              {tab.title}
            </button>
          ))}
        </div>
      </div>

      <div className="mx-auto grid max-w-[1200px] lg:grid-cols-[minmax(320px,380px)_1fr] lg:border-x lg:border-[#e8d5bb]">
        <div
          className={cn(
            'border-[#e8d5bb] lg:border-r',
            selectedId ? 'hidden lg:block' : 'block'
          )}
        >
          <div className="space-y-3 border-b border-[#efe2d0] p-4">
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="Show"
            >
              {CHIPS.map((chip) => {
                const count =
                  chip.value === 'unread'
                    ? counts?.unread
                    : chip.value === 'no-answer'
                      ? counts?.noAnswer
                      : undefined;
                return (
                  <button
                    key={chip.value}
                    type="button"
                    aria-pressed={filter === chip.value}
                    onClick={() => change(setFilter)(chip.value)}
                    className={cn(
                      'h-9 cursor-pointer rounded-full border px-4 font-body text-[14px] font-bold transition-colors',
                      filter === chip.value
                        ? 'border-[#1c0e04] bg-[#1c0e04] text-white'
                        : 'border-[#e3d3bf] bg-[#fffdf9] text-[#1c0e04] hover:border-[#1c0e04]'
                    )}
                  >
                    {chip.label}
                    {count !== undefined && ` · ${count}`}
                  </button>
                );
              })}
            </div>
            <select
              aria-label="Sort questions"
              value={sort}
              onChange={(e) => change(setSort)(e.target.value as QaInboxSort)}
              className="h-11 w-full cursor-pointer rounded-lg border border-[#1c0e04] bg-[#fffdf9] px-3 font-body text-[14px] font-bold text-[#1c0e04] focus:outline-none focus-visible:border-brand"
            >
              <option value="newest">Sort by newest first</option>
              <option value="oldest">Sort by oldest first</option>
            </select>
          </div>

          {isPending ? (
            <div
              role="status"
              aria-label="Loading questions"
              className="animate-pulse space-y-6 p-4 motion-reduce:animate-none"
            >
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="flex gap-3.5">
                  <span className="h-12 w-12 shrink-0 rounded-full bg-[#f3e6d6]" />
                  <span className="flex-1 space-y-2">
                    <span className="block h-4 w-4/5 rounded bg-[#f3e6d6]" />
                    <span className="block h-3 w-1/2 rounded bg-[#f3e6d6]" />
                  </span>
                </div>
              ))}
            </div>
          ) : isError ? (
            <div className="p-4">
              <p className="type-body text-[#7a6655]">
                We couldn&apos;t load the questions just now.
              </p>
              <button
                type="button"
                onClick={() => refetch()}
                className="type-body mt-2 cursor-pointer font-semibold text-brand hover:text-brand-light"
              >
                Try again
              </button>
            </div>
          ) : questions.length === 0 ? (
            <p className="type-body p-6 text-center text-[#7a6655]">
              Nothing here. You&apos;re all caught up.
            </p>
          ) : (
            <ul>
              {questions.map((question) => (
                <InboxRow
                  key={question.id}
                  question={question}
                  selected={question.id === detailId}
                  onSelect={() => setSelectedId(question.id)}
                />
              ))}
            </ul>
          )}
        </div>

        <div className={cn(selectedId ? 'block' : 'hidden lg:block')}>
          {detailId ? (
            <InboxThread
              key={detailId}
              questionId={detailId}
              onBack={() => setSelectedId(null)}
            />
          ) : (
            !isPending && (
              <p className="type-body p-8 text-[#7a6655]">
                Pick a question to read and answer it.
              </p>
            )
          )}
        </div>
      </div>
    </main>
  );
}
