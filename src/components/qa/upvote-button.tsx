'use client';

import { ArrowUp } from 'lucide-react';
import { cn } from '@/lib/utils';

/** "8 ↑": the upvotes on a question or a reply. Pressing it adds your upvote, or takes it back. */
export function UpvoteButton({
  count,
  upvoted,
  onClick,
}: {
  count: number;
  upvoted: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={upvoted}
      aria-label={`${upvoted ? 'Remove your upvote' : 'Upvote'} (${count} so far)`}
      className={cn(
        'type-body flex shrink-0 cursor-pointer items-center gap-1.5 font-bold transition-colors',
        upvoted ? 'text-brand' : 'text-[#1c0e04] hover:text-brand'
      )}
    >
      {count}
      <ArrowUp className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
    </button>
  );
}
