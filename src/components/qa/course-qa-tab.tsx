'use client';

import { useRef, useState } from 'react';
import type { CourseDetail } from '@/lib/learner-data';
import { QA_LECTURES } from '@/lib/qa-data';
import { CourseQuestions } from './course-questions';
import { QuestionThread } from './question-thread';

/** What the tab is showing: the list of questions, or one question opened. */
type View = { page: 'list' } | { page: 'question'; id: string };

/**
 * The Q&A tab on a course page: the course's questions, for a learner enrolled in it. It tells the list
 * which course it is for and who teaches it, and moves between the list and an opened question. The form
 * to ask a new question is the next step, so for now "Ask" does nothing.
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
          onAskQuestion={() => undefined}
        />
      </div>
      {view.page === 'question' && (
        <QuestionThread
          questionId={view.id}
          onBack={() => show({ page: 'list' })}
        />
      )}
    </div>
  );
}
