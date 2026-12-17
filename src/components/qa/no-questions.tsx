import { MessagesSquare } from 'lucide-react';
import { AskQuestionButton } from './ask-question-button';

/** A course nobody has asked about yet, with a button to ask the first question. */
export function NoQuestions({
  instructorName,
  onAsk,
}: {
  instructorName: string;
  onAsk: () => void;
}) {
  return (
    <div className="flex flex-col items-center px-4 pb-6 pt-12 text-center">
      <span
        className="flex h-20 w-20 items-center justify-center rounded-full bg-[#fdeee4] text-brand"
        aria-hidden="true"
      >
        <MessagesSquare className="h-9 w-9" strokeWidth={1.8} />
      </span>
      <h2 className="type-section-title mt-6 text-[#1c0e04]">
        No questions yet
      </h2>
      <p className="type-body mt-2 max-w-sm leading-7 text-[#7a6655]">
        Be the first to ask. Your classmates and {instructorName}, the
        instructor, will see it here.
      </p>
      <div className="mt-6">
        <AskQuestionButton onClick={onAsk} />
      </div>
    </div>
  );
}
