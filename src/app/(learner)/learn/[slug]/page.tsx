import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCourse, getPreviewVideos } from '@/lib/courses-api';
import { viewerToken } from '@/lib/viewer-token';
import { PlayerView } from './player-view';

export const metadata: Metadata = { title: 'Course Player — Createch Elevate' };

/**
 * /learn/[slug] — watch a course's lessons. GET /courses/{slug}, called with the viewer's token, sends the
 * video, text and files of every lesson they can open: all of them once enrolled, otherwise the free
 * previews (whose links GET /courses/{slug}/preview also gives, as a fallback). Enrolled learners pick
 * up at their first unfinished lesson; everyone else starts at the first one with a video.
 */
export default async function CoursePlayerPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [course, videos] = await Promise.all([viewerToken().then((token) => getCourse(slug, token)), getPreviewVideos(slug)]);
  if (!course) notFound();

  const withVideos = {
    ...course,
    curriculum: course.curriculum.map((s) => ({ ...s, lessons: s.lessons.map((l) => ({ ...l, videoUrl: l.videoUrl ?? videos[l.id] })) })),
  };
  const lessons = withVideos.curriculum.flatMap((s) => s.lessons);
  const start = (course.enrolment ? lessons.find((l) => !l.done) : undefined) ?? lessons.find((l) => l.videoUrl) ?? lessons[0];
  return <PlayerView course={withVideos} startLessonId={start?.id ?? ''} />;
}
