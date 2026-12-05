import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Eye } from 'lucide-react';
import { LearnerShell } from '@/components/learner/learner-shell';
import { getInstructorPreview, getReviews } from '@/lib/courses-api';
import { viewerToken } from '@/lib/viewer-token';
import { CourseDetailView } from '@/app/(public)/courses/[slug]/course-detail';

export const metadata: Metadata = { title: 'Preview as Learner — Createch Elevate' };

const STATUS: Record<string, string> = {
  DRAFT: 'Draft: not published yet',
  PENDING: 'In review: not published yet',
  REJECTED: 'Not approved: not published',
  PUBLISHED: 'Live',
};

/**
 * /portal/courses/[id]/preview — SCRUM-38 "Preview as Learner": the instructor's course on the exact
 * course page learners see (CourseDetailView, in the same frame), whether or not it is published yet
 * (GET /instructor/courses/{id}/preview). A strip on top says it is a preview; the enrol buttons show
 * which path learners get (free or paid) but do nothing here.
 */
export default async function CoursePreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const preview = await getInstructorPreview(id, await viewerToken());
  if (!preview) notFound();
  const { course, status, previewVideos } = preview;
  const reviews = status === 'PUBLISHED' ? await getReviews(course.id) : [];

  return (
    <>
      <div className="border-b border-[#f0d9a8] bg-[#fff6dc] px-4 py-2.5 font-body sm:px-6">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-4 gap-y-2">
          <p className="flex min-w-0 flex-1 items-center gap-2 text-[14px] text-[#6b4204]">
            <Eye className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>
              <strong className="font-semibold">Preview:</strong> this is how learners will see your course.
              <span className="text-[#8a6a2c]"> {STATUS[status] ?? status}.</span>
            </span>
          </p>
          <Link href="/portal/courses/new" className="flex shrink-0 items-center gap-1 text-[14px] font-semibold text-brand hover:text-brand-light">
            <ArrowLeft className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            Back to editing
          </Link>
        </div>
      </div>
      <LearnerShell>
        <CourseDetailView course={course} reviews={reviews} previews={previewVideos} previewMode />
      </LearnerShell>
    </>
  );
}
