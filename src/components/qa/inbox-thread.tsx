'use client';

import { ArrowLeft, Check, Pin } from 'lucide-react';
import { useInboxActions, useQuestion } from '@/hooks/use-course-qa';
import { KOFI } from '@/lib/qa-data';
import { timeAgo } from '@/lib/time-ago';
import type { QaReply } from '@/types/qa';
import { AnswerEditor } from './answer-editor';
import { QaAvatar } from './qa-avatar';
import { QaContent } from './qa-content';

/** One reply in the inbox: who wrote it, its words, and "Mark as top answer" on a learner's reply. */
function InboxReply({
  reply,
  onMarkTop,
}: {
  reply: QaReply;
  onMarkTop: () => void;
}) {
  const fromLearner = reply.author.role === 'LEARNER';
  return (
    <li className="rounded-xl border border-[#e8d5bb] bg-[#fffdf9] p-4">
      <div className="flex items-start gap-3.5">
        <QaAvatar name={reply.author.name} />
        <div className="min-w-0 flex-1">
          <p className="type-small flex flex-wrap items-center gap-x-2 gap-y-1 text-[#7a6655]">
            <span className="font-semibold text-[#1c0e04]">
              {reply.author.name}
            </span>
            {!fromLearner && (
              <span className="rounded bg-[#1c0e04] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
                Instructor
              </span>
            )}
            <span>· {timeAgo(reply.createdAt)}</span>
          </p>
          <div className="mt-1.5">
            <QaContent content={reply.content} />
          </div>
          {reply.isTopAnswer && (
            <p className="type-small mt-3 inline-flex items-center gap-1.5 rounded-md bg-[#e4f3ea] px-2.5 py-1 font-semibold text-[#0d5c3a]">
              <Check
                className="h-3.5 w-3.5"
                strokeWidth={2.5}
                aria-hidden="true"
              />
              Top answer
            </p>
          )}
          {fromLearner && !reply.isTopAnswer && (
            <button
              type="button"
              onClick={onMarkTop}
              className="type-small mt-3 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#0d5c3a] px-3 font-semibold text-[#0d5c3a] transition-colors hover:bg-[#e4f3ea]"
            >
              <Check className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Mark as top answer
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

/**
 * One question opened in the instructor inbox (SCRUM-81): the question, its replies with "Mark as top
 * answer" on the learners', and a box to answer as the instructor, with "Pin to top". On a phone it has
 * a button back to the list.
 */
export function InboxThread({
  questionId,
  onBack,
}: {
  questionId: string;
  onBack: () => void;
}) {
  const {
    data: question,
    isPending,
    isError,
    refetch,
  } = useQuestion(questionId);
  const { answer, markTop, pin } = useInboxActions(questionId);

  const backButton = (
    <button
      type="button"
      onClick={onBack}
      className="type-body mb-4 inline-flex cursor-pointer items-center gap-2 font-semibold text-brand hover:text-brand-light lg:hidden"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      Back to questions
    </button>
  );

  if (isPending) {
    return (
      <div
        role="status"
        aria-label="Loading question"
        className="animate-pulse space-y-4 p-5 motion-reduce:animate-none sm:p-8"
      >
        <span className="block h-4 w-1/4 rounded bg-[#f3e6d6]" />
        <span className="block h-7 w-3/4 rounded bg-[#f3e6d6]" />
        <span className="block h-24 w-full rounded bg-[#f3e6d6]" />
      </div>
    );
  }

  if (isError || !question) {
    return (
      <div className="p-5 sm:p-8">
        {backButton}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#efe2d0] bg-[#fffdf9] px-5 py-4">
          <p className="type-body text-[#7a6655]">
            We couldn&apos;t load this question just now.
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="type-body cursor-pointer font-semibold text-brand hover:text-brand-light"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  const replies = question.replies ?? [];

  return (
    <article className="p-5 sm:p-8">
      {backButton}

      {question.lecture && (
        <p className="type-small text-[#7a6655]">
          Lecture {question.lecture.number}
        </p>
      )}
      <h2 className="mt-1 font-body text-[22px] font-bold leading-[30px] text-[#1c0e04]">
        {question.title}
      </h2>
      <p className="type-small mt-2 text-[#7a6655]">
        <span className="font-semibold text-brand">{question.author.name}</span>{' '}
        · {timeAgo(question.createdAt)} · {question.upvotes}{' '}
        {question.upvotes === 1 ? 'upvote' : 'upvotes'}
      </p>

      <div className="mt-4">
        <QaContent content={question.content} />
      </div>

      <h3 className="type-body mt-6 border-t border-[#efe2d0] pt-5 font-bold text-[#1c0e04]">
        {replies.length} {replies.length === 1 ? 'reply' : 'replies'}
      </h3>
      {replies.length > 0 && (
        <ul className="mt-3 space-y-3">
          {replies.map((reply) => (
            <InboxReply
              key={reply.id}
              reply={reply}
              onMarkTop={() => markTop.mutate(reply.id)}
            />
          ))}
        </ul>
      )}

      <div className="mt-6">
        <AnswerEditor
          authorName={KOFI.name}
          placeholder="Answer as the instructor…"
          isSubmitting={answer.isPending}
          error={
            answer.isError
              ? "We couldn't send your answer. Please try again."
              : undefined
          }
          leading={
            <button
              type="button"
              onClick={() => pin.mutate()}
              aria-pressed={!!question.isPinned}
              className="type-body inline-flex cursor-pointer items-center gap-2 font-semibold text-[#3d2b1f] hover:text-brand"
            >
              <Pin className="h-4 w-4" aria-hidden="true" />
              {question.isPinned ? 'Unpin' : 'Pin to top'}
            </button>
          }
          onSubmit={(content) => answer.mutateAsync(content)}
        />
      </div>
    </article>
  );
}
