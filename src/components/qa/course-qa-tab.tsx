'use client';

import { useRef, useState } from 'react';
import type { CourseDetail } from '@/lib/learner-data';
import { QA_LECTURES } from '@/lib/qa-data';
import { AskQuestionForm } from './ask-question-form';
import { CourseQuestions } from './course-questions';
import { QuestionThread } from './question-thread';

/** What the tab is showing: the list, one question opened, or the form to ask a new one. */
type View =
  { page: 'list' } | { page: 'question'; id: string } | { page: 'ask' };

/**
 * The Q&A tab on a course page: the course's questions, for a learner enrolled in it. It tells the list
 * which course it is for and who teaches it, and moves between the list, an opened question and the
 * ask form.
 */
export function CourseQaTab({ course }: { course: CourseDetail }) {
  const [view, setView] = useState<View>({ page: 'list' });
  const top = useRef<HTMLDivElement>(null);

  const show = (next: View) => {
    setView(next);
    // The page keeps its scroll position, so bring the top of the tab back into view.
    top.current?.scrollIntoView?.({ block: 'start' });
  };

  return (
    <div ref={top} className="scroll-mt-4">
      {/* The list is hidden, not removed, so the search and filters are still there on coming back. */}
      <div hidden={view.page !== 'list'}>
        <CourseQuestions
          courseId={course.id}
          instructorName={course.instructor}
          // Example lectures for now; once the API sends the course's own, they come from course.curriculum.
          lectures={QA_LECTURES}
          onOpenQuestion={(id) => show({ page: 'question', id })}
          onAskQuestion={() => show({ page: 'ask' })}
        />
      </div>
      {view.page === 'question' && (
        <QuestionThread
          questionId={view.id}
          onBack={() => show({ page: 'list' })}
        />
      )}
      {view.page === 'ask' && (
        <AskQuestionForm
          courseId={course.id}
          lectures={QA_LECTURES}
          onBack={() => show({ page: 'list' })}
          onPublished={(id) => show({ page: 'question', id })}
        />
      )}
    </div>
  );
}
