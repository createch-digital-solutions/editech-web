'use client';

import { ArrowUp, MessageSquare, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { timeAgo } from '@/lib/time-ago';
import type { QaQuestion } from '@/types/qa';
import { QaAvatar } from './qa-avatar';

/** The first line of a question's details, without code formatting, for the one-line preview. */
export function questionPreview(content: string) {
  const text = content.replace(/```[\s\S]*?```/g, ' ').replace(/`/g, '');
  return (
    text
      .split('\n')
      .find((line) => line.trim())
      ?.trim() ?? ''
  );
}

/** "8 ↑" or "4 💬": a number with its icon. Zero is shown fainter. */
function Count({
  icon: Icon,
  value,
  label,
}: {
  icon: LucideIcon;
  value: number;
  label: string;
}) {
  return (
    <span
      className={cn(
        'flex items-center gap-1.5',
        value === 0 && 'text-[#a89282]'
      )}
    >
      {value}
      <Icon className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** A "·" and the text after it, for the line under a question's title. */
function Dotted({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <>
      <span aria-hidden="true">·</span>
      <span className={className}>{children}</span>
    </>
  );
}

/**
 * One question in the list: the asker's circle, the title, a one-line preview, then who asked, which
 * lecture, when, and whether the instructor has replied, with its upvotes and replies on the right.
 * The whole row opens the question.
 */
export function QuestionRow({
  question,
  onOpen,
}: {
  question: QaQuestion;
  onOpen: (questionId: string) => void;
}) {
  const { id, title, content, author, lecture, createdAt } = question;

  return (
    <li className="border-b border-[#efe2d0] last:border-b-0">
      <button
        type="button"
        onClick={() => onOpen(id)}
        className="group flex w-full cursor-pointer items-start gap-3.5 py-5 text-left sm:gap-4"
      >
        <QaAvatar name={author.name} />

        <span className="min-w-0 flex-1">
          <span className="block font-body text-[16px] font-bold leading-6 text-[#1c0e04] transition-colors group-hover:text-brand sm:text-[17px]">
            {title}
          </span>
          <span className="type-body mt-1 block truncate text-[#3d2b1f]">
            {questionPreview(content)}
          </span>
          <span className="type-small mt-1.5 flex flex-wrap items-center gap-x-1.5 text-[#7a6655]">
            <span className="font-semibold text-brand">{author.name}</span>
            {lecture && <Dotted>Lecture {lecture.number}</Dotted>}
            <Dotted>{timeAgo(createdAt)}</Dotted>
            {question.instructorReplied && (
              <Dotted className="font-semibold text-[#0d5c3a]">
                Instructor replied
              </Dotted>
            )}
          </span>
        </span>

        <span className="type-body flex shrink-0 flex-col items-end gap-1.5 font-bold text-[#1c0e04]">
          <Count icon={ArrowUp} value={question.upvotes} label="upvotes" />
          <Count
            icon={MessageSquare}
            value={question.replyCount}
            label="replies"
          />
        </span>
      </button>
    </li>
  );
}
