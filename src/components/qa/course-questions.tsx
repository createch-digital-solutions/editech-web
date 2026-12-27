'use client';

import { useState } from 'react';
import { useCourseQuestions } from '@/hooks/use-course-qa';
import type { QaFilter, QaLecture, QaSort } from '@/types/qa';
import { AskQuestionButton } from './ask-question-button';
import { NoQuestions } from './no-questions';
import { QuestionRow } from './question-row';
import { QuestionFilters, QuestionSearch } from './question-toolbar';

/** Grey placeholder rows in the shape of the list, while the questions load. */
function QuestionsLoading() {
  return (
    <div
      className="mt-8 animate-pulse space-y-8 motion-reduce:animate-none"
      role="status"
      aria-label="Loading questions"
    >
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="flex gap-4">
          <span className="h-12 w-12 shrink-0 rounded-full bg-[#f3e6d6]" />
          <span className="flex-1 space-y-2">
            <span className="block h-4 w-4/5 rounded bg-[#f3e6d6]" />
            <span className="block h-3 w-3/5 rounded bg-[#f3e6d6]" />
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * The course's Q&A tab, "All questions" screen (SCRUM-81): search, three filters, the questions a page
 * at a time with "See more", and a button to ask a new one. A course nobody has asked about shows the
 * "No questions yet" screen instead. Which question to open and where "Ask" leads are decided by the
 * page that shows this, so it works wherever the tab ends up.
 */
export function CourseQuestions({
  courseId,
  instructorName,
  lectures,
  onOpenQuestion,
  onAskQuestion,
}: {
  courseId: string;
  /** Who teaches the course, named on the "No questions yet" screen. */
  instructorName: string;
  /** The course's lectures, for the lecture dropdown. */
  lectures: QaLecture[];
  onOpenQuestion: (questionId: string) => void;
  onAskQuestion: () => void;
}) {
  // What is typed in the search box, and what was last searched for (sent with the search button).
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  const [lectureId, setLectureId] = useState('');
  const [sort, setSort] = useState<QaSort>('recommended');
  const [filter, setFilter] = useState<QaFilter>('all');

  const {
    data,
    isPending,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useCourseQuestions(courseId, {
    search: term,
    lectureId,
    sort,
    filter,
  });

  const total = data?.pages[0].pagination.total ?? 0;
  const questions = data?.pages.flatMap((page) => page.data) ?? [];
  // Searching or filtering is on, so an empty list means "nothing matches", not "no questions yet".
  const narrowed = term !== '' || lectureId !== '' || filter !== 'all';

  const clearAll = () => {
    setText('');
    setTerm('');
    setLectureId('');
    setFilter('all');
  };

  let body: React.ReactNode;
  if (isPending) {
    body = <QuestionsLoading />;
  } else if (isError) {
    body = (
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#efe2d0] bg-[#fffdf9] px-5 py-4">
        <p className="type-body text-[#7a6655]">
          We couldn&apos;t load the questions just now.
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="type-body cursor-pointer font-semibold text-brand hover:text-brand-light"
        >
          Try again
        </button>
      </div>
    );
  } else if (total === 0 && !narrowed) {
    body = (
      <NoQuestions instructorName={instructorName} onAsk={onAskQuestion} />
    );
  } else {
    body = (
      <>
        <QuestionFilters
          lectures={lectures}
          lectureId={lectureId}
          sort={sort}
          filter={filter}
          onLectureChange={setLectureId}
          onSortChange={setSort}
          onFilterChange={setFilter}
        />

        <h2 className="type-section-title mt-8 text-[#1c0e04]">
          All questions in this course{' '}
          <span className="type-body font-normal text-[#7a6655]">
            ({total})
          </span>
        </h2>

        {questions.length === 0 ? (
          <div className="mt-6 rounded-2xl border-2 border-dashed border-[#e8d5bb] bg-[#fffdf9] px-6 py-10 text-center">
            <p className="type-card-title text-[#1c0e04]">No questions match</p>
            <button
              type="button"
              onClick={clearAll}
              className="type-body mt-2 cursor-pointer font-semibold text-brand hover:text-brand-light"
            >
              Clear search and filters
            </button>
          </div>
        ) : (
          <ul className="mt-2">
            {questions.map((question) => (
              <QuestionRow
                key={question.id}
                question={question}
                onOpen={onOpenQuestion}
              />
            ))}
          </ul>
        )}

        {hasNextPage && (
          <button
            type="button"
            onClick={() => fetchNextPage()}
            disabled={isFetchingNextPage}
            className="mt-6 h-12 w-full cursor-pointer rounded-lg border-2 border-[#1c0e04] bg-[#fffdf9] font-body text-[15px] font-bold text-[#1c0e04] transition-colors hover:bg-[#fdf6ec] disabled:cursor-default disabled:opacity-60"
          >
            {isFetchingNextPage ? 'Loading…' : 'See more'}
          </button>
        )}

        <div className="mt-10 flex flex-col items-center gap-3 text-center">
          <p className="type-body text-[#7a6655]">
            Still looking for an answer?
          </p>
          <AskQuestionButton onClick={onAskQuestion} />
        </div>
      </>
    );
  }

  return (
    <section aria-label="Course questions" className="w-full font-body">
      <QuestionSearch
        text={text}
        onTextChange={setText}
        onSearch={() => setTerm(text.trim())}
      />
      {body}
    </section>
  );
}
