'use client';

import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useAskQuestion, useSimilarQuestions } from '@/hooks/use-course-qa';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import type { QaLecture } from '@/types/qa';
import { FormattingBox } from './answer-editor';
import { QaSelect } from './question-toolbar';

/** The longest title the form accepts. */
const TITLE_MAX = 150;

const TIPS = [
  'Search to see if your question has been asked before',
  'Check grammar and spelling',
  'Write a short, clear title and add the details below',
];

/**
 * The "Ask a new question" form (SCRUM-81): what it is about, a title, optional details, and the
 * questions that already look like it. Publishing hands the new question's id to `onPublished`.
 */
export function AskQuestionForm({
  courseId,
  lectures,
  onBack,
  onPublished,
}: {
  courseId: string;
  lectures: QaLecture[];
  onBack: () => void;
  onPublished: (questionId: string) => void;
}) {
  const [about, setAbout] = useState<'course' | 'other'>('course');
  const [lectureId, setLectureId] = useState('');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');

  const ask = useAskQuestion(courseId);
  // Look for similar questions once the title has stopped changing, not on every key press.
  const { data: similar = [] } = useSimilarQuestions(
    courseId,
    useDebouncedValue(title)
  );

  const publish = () => {
    const trimmed = title.trim();
    if (!trimmed || ask.isPending) return;
    ask.mutate(
      {
        title: trimmed,
        content: details.trim(),
        lectureId: about === 'course' && lectureId ? lectureId : undefined,
      },
      { onSuccess: (question) => onPublished(question.id) }
    );
  };

  const lectureOptions = [
    { value: '', label: 'Select a lecture' },
    ...lectures.map((l) => ({ value: l.id, label: `Lecture ${l.number}` })),
  ];

  return (
    <section aria-label="Ask a new question" className="w-full font-body">
      <button
        type="button"
        onClick={onBack}
        className="type-body inline-flex cursor-pointer items-center gap-2 font-semibold text-brand hover:text-brand-light"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to all questions
      </button>

      <h2 className="type-section-title mt-6 text-[#1c0e04]">
        Ask a new question
      </h2>

      <div className="mt-5 rounded-lg border border-[#efe2d0] bg-[#fbf3e8] px-5 py-4">
        <p className="type-body font-bold text-[#1c0e04]">
          Tips on getting your questions answered faster
        </p>
        <ul className="type-body mt-2 list-disc space-y-1 pl-5 text-[#3d2b1f]">
          {TIPS.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </div>

      <fieldset className="mt-8">
        <legend className="type-body font-bold text-[#1c0e04]">
          My question relates to
        </legend>
        <div className="mt-3 flex flex-wrap gap-x-8 gap-y-2">
          {(
            [
              ['course', 'Course content'],
              ['other', 'Something else'],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className="type-body flex cursor-pointer items-center gap-2 text-[#1c0e04]"
            >
              <input
                type="radio"
                name="qa-about"
                checked={about === value}
                onChange={() => setAbout(value)}
                className="h-5 w-5 cursor-pointer accent-[#1c0e04]"
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      {about === 'course' && (
        <div className="mt-6">
          <QaSelect
            id="qa-ask-lecture"
            label="Lecture"
            value={lectureId}
            onChange={setLectureId}
            options={lectureOptions}
          />
        </div>
      )}

      <div className="mt-6">
        <label
          htmlFor="qa-ask-title"
          className="mb-2 block font-body text-[14px] font-bold text-[#1c0e04]"
        >
          Title or summary
        </label>
        <input
          id="qa-ask-title"
          type="text"
          value={title}
          maxLength={TITLE_MAX}
          onChange={(e) => setTitle(e.target.value)}
          className="h-12 w-full rounded-lg border border-[#1c0e04] bg-[#fffdf9] px-4 font-body text-[15px] text-[#1c0e04] focus:border-brand focus:outline-none"
        />
        <p className="type-small mt-1.5 text-right text-[#7a6655]">
          {title.length} / {TITLE_MAX}
        </p>
      </div>

      <div className="mt-4">
        <p className="mb-2 font-body text-[14px] font-bold text-[#1c0e04]">
          Details <span className="font-normal text-[#7a6655]">(optional)</span>
        </p>
        <FormattingBox
          value={details}
          onChange={setDetails}
          label="Details (optional)"
        />
      </div>

      {similar.length > 0 && (
        <div className="mt-8">
          <h3 className="type-body font-bold text-[#1c0e04]">
            Similar questions
          </h3>
          <ul className="mt-2 rounded-lg border border-[#efe2d0] bg-[#fffdf9]">
            {similar.map((question) => (
              <li
                key={question.id}
                className="type-body flex items-center justify-between gap-4 border-b border-[#efe2d0] px-4 py-3 last:border-b-0"
              >
                <span className="font-semibold text-[#1c0e04]">
                  {question.title}
                </span>
                <span className="shrink-0 text-[#7a6655]">
                  {question.replyCount}{' '}
                  {question.replyCount === 1 ? 'reply' : 'replies'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {ask.isError && (
        <p role="alert" className="type-small mt-4 text-red-700">
          We couldn&apos;t publish your question. Please try again.
        </p>
      )}

      <div className="mt-6 flex justify-end pb-16">
        <button
          type="button"
          onClick={publish}
          disabled={!title.trim() || ask.isPending}
          className="inline-flex h-11 cursor-pointer items-center rounded-lg bg-brand-gradient px-8 font-body text-[15px] font-bold text-white shadow-md shadow-brand/30 transition-opacity hover:opacity-90 disabled:cursor-default disabled:opacity-50"
        >
          {ask.isPending ? 'Publishing…' : 'Publish'}
        </button>
      </div>
    </section>
  );
}
