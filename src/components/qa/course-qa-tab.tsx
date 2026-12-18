'use client';

import type { CourseDetail } from '@/lib/learner-data';
import { QA_LECTURES } from '@/lib/qa-data';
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
      // Example lectures for now; once the API sends the course's own, they come from course.curriculum.
      lectures={QA_LECTURES}
      onOpenQuestion={() => undefined}
      onAskQuestion={() => undefined}
    />
  );
}
