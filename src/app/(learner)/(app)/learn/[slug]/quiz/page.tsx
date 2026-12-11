import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ListChecks } from 'lucide-react';
import { EmptyPage } from '@/components/learner/empty-page';
import { getCourse } from '@/lib/courses-api';
import { viewerToken } from '@/lib/viewer-token';
import { QuizView } from './quiz-view';

export const metadata: Metadata = { title: 'Quiz — Createch Elevate' };

/**
 * /learn/[slug]/quiz?lesson=<id> — the quiz for one lesson (the player's "Take the quiz" links here).
 * Without `lesson`, it opens the first quiz the learner hasn't finished. GET /courses/{slug}, called with
 * the viewer's token, says which lessons have a quiz; only lessons they can open (enrolled, or a free
 * preview) do.
 */
export default async function QuizPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ lesson?: string }> }) {
  const [{ slug }, { lesson: lessonId }] = await Promise.all([params, searchParams]);
  const course = await getCourse(slug, await viewerToken());
  if (!course) notFound();

  const withQuiz = course.curriculum.flatMap((s) => s.lessons).filter((l) => l.quiz);
  const lesson = lessonId ? withQuiz.find((l) => l.id === lessonId) : (withQuiz.find((l) => !l.done) ?? withQuiz[0]);

  if (!lesson?.quiz) {
    return (
      <EmptyPage
        icon={<ListChecks className="h-9 w-9" strokeWidth={1.8} />}
        title="No quiz here"
        message={
          course.enrolment
            ? `This lesson of ${course.title} doesn't have a quiz yet.`
            : `Enrol in ${course.title} to take its quizzes.`
        }
        action={course.enrolment ? { href: `/learn/${course.slug}`, label: 'Back to the lessons' } : { href: `/courses/${course.slug}`, label: 'View the course' }}
      />
    );
  }

  return <QuizView courseSlug={course.slug} lessonId={lesson.id} lessonTitle={lesson.title} quiz={lesson.quiz} />;
}
