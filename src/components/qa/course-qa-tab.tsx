'use client';

import type { CourseDetail } from '@/lib/learner-data';
import { CourseQuestions } from './course-questions';

/**
 * The Q&A tab on a course page: the course's questions, for a learner enrolled in it. Opening a question
 * and asking a new one come in the next steps, so for now those two do nothing.
 */
export function CourseQaTab({ course }: { course: CourseDetail }) {
  return (
    <CourseQuestions
      courseId={course.id}
      instructorName={course.instructor}
      onOpenQuestion={() => undefined}
      onAskQuestion={() => undefined}
    />
  );
}
