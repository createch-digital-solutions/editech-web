'use client';

/** The "Ask a new question" button, at the bottom of the list and on the "No questions yet" screen. */
export function AskQuestionButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-11 cursor-pointer items-center rounded-lg bg-brand-gradient px-6 font-body text-[15px] font-bold text-white shadow-md shadow-brand/30 transition-opacity hover:opacity-90 lg:h-[50px] lg:px-[30px] lg:text-[19px]"
    >
      Ask a new question
    </button>
  );
}
