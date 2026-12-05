import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCourse, getPreviewVideos, getReviews } from '@/lib/courses-api';
import { viewerToken } from '@/lib/viewer-token';
import { CourseDetailView } from './course-detail';
import type { PreviewLesson } from './course-preview';

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  // The page itself shows the error screen when the API is down; the title just falls back.
  const course = await getCourse(slug).catch(() => undefined);
  if (course === undefined) return {};
  if (!course) return { title: 'Course not found — Createch Elevate' };
  return { title: `${course.fullTitle} — Createch Elevate`, description: course.description };
}

/** /courses/[slug] — one published course (CourseDetailView), with the viewer's enrolment when signed in. */
export default async function CoursePage({ params }: Params) {
  const { slug } = await params;
  const course = await getCourse(slug, await viewerToken());
  if (!course) notFound();
  const [reviews, videos] = await Promise.all([getReviews(course.id), getPreviewVideos(course.slug)]);
  const previews: PreviewLesson[] = course.curriculum.flatMap((s) => s.lessons).flatMap((l) => (videos[l.id] ? [{ id: l.id, title: l.title, duration: l.duration, url: videos[l.id] }] : []));
  return <CourseDetailView course={course} reviews={reviews} previews={previews} />;
}
