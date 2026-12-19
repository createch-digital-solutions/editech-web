'use client';

import { ArrowLeft, Bell, BellRing, Check } from 'lucide-react';
import { useQuestion, useQuestionActions } from '@/hooks/use-course-qa';
import { ME } from '@/lib/qa-data';
import { timeAgo } from '@/lib/time-ago';
import type { QaReply } from '@/types/qa';
import { AnswerEditor } from './answer-editor';
import { QaAvatar } from './qa-avatar';
import { QaContent } from './qa-content';
import { UpvoteButton } from './upvote-button';

/** One reply: who wrote it and when, a badge for the instructor, "Top answer" if chosen, and its upvotes. */
function ReplyItem({
  reply,
  onUpvote,
}: {
  reply: QaReply;
  onUpvote: () => void;
}) {
  const { author } = reply;
  return (
    <li className="flex items-start gap-3.5 border-b border-[#efe2d0] py-6 sm:gap-4">
      <QaAvatar name={author.name} />
      <div className="min-w-0 flex-1">
        <p className="type-small flex flex-wrap items-center gap-x-2 gap-y-1 text-[#7a6655]">
          <span className="font-semibold text-brand">{author.name}</span>
          {author.role === 'INSTRUCTOR' && (
            <span className="rounded bg-[#1c0e04] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
              Instructor
            </span>
          )}
          <span>· {timeAgo(reply.createdAt)}</span>
        </p>
        {reply.isTopAnswer && (
          <p className="type-small mt-2 inline-flex items-center gap-1.5 rounded-md bg-[#e4f3ea] px-2.5 py-1 font-semibold text-[#0d5c3a]">
            <Check
              className="h-3.5 w-3.5"
              strokeWidth={2.5}
              aria-hidden="true"
            />
            Top answer
          </p>
        )}
        <div className="mt-2">
          <QaContent content={reply.content} />
        </div>
      </div>
      <UpvoteButton
        count={reply.upvotes}
        upvoted={reply.hasUpvoted}
        onClick={onUpvote}
      />
    </li>
  );
}

/**
 * A question opened on its own (SCRUM-81, "Question and replies"): the question, its replies with the
 * instructor's top answer first, a button to follow new replies, and a box to add an answer.
 */
export function QuestionThread({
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
  const { reply, upvote, follow } = useQuestionActions(questionId);

  const backButton = (
    <button
      type="button"
      onClick={onBack}
      className="type-body inline-flex cursor-pointer items-center gap-2 font-semibold text-brand hover:text-brand-light"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      Back to all questions
    </button>
  );

  if (isPending) {
    return (
      <div
        className="w-full font-body"
        role="status"
        aria-label="Loading question"
      >
        {backButton}
        <div className="mt-8 animate-pulse space-y-4 motion-reduce:animate-none">
          <span className="block h-7 w-3/4 rounded bg-[#f3e6d6]" />
          <span className="block h-4 w-1/3 rounded bg-[#f3e6d6]" />
          <span className="block h-24 w-full rounded bg-[#f3e6d6]" />
        </div>
      </div>
    );
  }

  if (isError || !question) {
    return (
      <div className="w-full font-body">
        {backButton}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#efe2d0] bg-[#fffdf9] px-5 py-4">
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
  const FollowIcon = question.isFollowing ? BellRing : Bell;

  return (
    <article className="w-full font-body">
      {backButton}

      <header className="mt-6 flex items-start gap-3.5 sm:gap-4">
        <QaAvatar name={question.author.name} className="hidden sm:flex" />
        <div className="min-w-0 flex-1">
          <h2 className="font-body text-[22px] font-bold leading-[30px] text-[#1c0e04]">
            {question.title}
          </h2>
          <p className="type-small mt-2 flex flex-wrap items-center gap-x-1.5 text-[#7a6655]">
            <span className="font-semibold text-brand">
              {question.author.name}
            </span>
            {question.lecture && (
              <span>· Lecture {question.lecture.number}</span>
            )}
            <span>· {timeAgo(question.createdAt)}</span>
          </p>
        </div>
        <UpvoteButton
          count={question.upvotes}
          upvoted={question.hasUpvoted}
          onClick={() => upvote.mutate(undefined)}
        />
      </header>

      <div className="mt-5">
        <QaContent content={question.content} />
      </div>

      <div className="mt-8 flex items-center justify-between border-y border-[#efe2d0] py-4">
        <h3 className="type-body font-bold text-[#1c0e04]">
          {question.replyCount}{' '}
          {question.replyCount === 1 ? 'reply' : 'replies'}
        </h3>
        <button
          type="button"
          onClick={() => follow.mutate()}
          aria-pressed={question.isFollowing}
          className="type-body inline-flex cursor-pointer items-center gap-2 font-semibold text-brand hover:text-brand-light"
        >
          <FollowIcon className="h-4 w-4" aria-hidden="true" />
          {question.isFollowing ? 'Following' : 'Follow replies'}
        </button>
      </div>

      <ul>
        {replies.map((item) => (
          <ReplyItem
            key={item.id}
            reply={item}
            onUpvote={() => upvote.mutate(item.id)}
          />
        ))}
      </ul>

      <div className="mt-8 pb-16">
        <AnswerEditor
          authorName={ME.name}
          isSubmitting={reply.isPending}
          error={
            reply.isError
              ? "We couldn't send your answer. Please try again."
              : undefined
          }
          onSubmit={(content) => reply.mutateAsync(content)}
        />
      </div>
    </article>
  );
}
