import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { getInstructorPreview } from '@/lib/courses-api';
import { CourseDetailView } from '@/app/(public)/courses/[slug]/course-detail';

/** GET /instructor/courses/:id/preview for a draft course: every lesson is open to its owner. */
const previewResponse = (price: number) => ({
  data: {
    id: 'course_1',
    title: 'Product Management 101',
    slug: 'pm-101',
    status: 'DRAFT',
    isPreviewMode: true,
    description: 'From idea to launch.',
    thumbnailUrl: null,
    level: 'BEGINNER',
    category: 'Business & Finance',
    price,
    isFree: price === 0,
    enrolmentPath: price === 0 ? 'FREE' : 'PAID',
    averageRating: 0,
    reviewCount: 0,
    enrolmentCount: 0,
    totalLessons: 2,
    totalDuration: 20,
    instructor: { id: 'ins_1', name: 'Kofi Mensah', bio: 'PM at a fintech.', avatarUrl: null, totalStudents: 0, averageRating: 0 },
    curriculum: [
      {
        id: 'sec_1',
        title: 'Getting started',
        position: 1,
        lessons: [
          { id: 'l1', title: 'What is a PM?', position: 1, type: 'VIDEO', duration: 600, isPreview: true, isLocked: false, videoUrl: 'https://cdn.example.com/l1.mp4' },
          { id: 'l2', title: 'Your first roadmap', position: 2, type: 'VIDEO', duration: 600, isPreview: false, isLocked: false, videoUrl: 'https://cdn.example.com/l2.mp4' },
        ],
      },
    ],
    learnerEnrolment: null,
  },
});

function mockApi(price: number, status = 200) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({ ok: status === 200, status, json: async () => previewResponse(price) })
  );
  // The phone enrol bar watches the purchase card; the test browser has no IntersectionObserver.
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    }
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('SCRUM-38 — Preview as Learner', () => {
  it("loads the instructor's own draft with their token and locks what a learner couldn't open yet", async () => {
    mockApi(15000);
    const preview = await getInstructorPreview('course_1', 'token_1');

    expect(vi.mocked(fetch).mock.calls[0][0]).toContain('/instructor/courses/course_1/preview');
    expect(vi.mocked(fetch).mock.calls[0][1]).toMatchObject({ headers: { Authorization: 'Bearer token_1' } });
    expect(preview?.status).toBe('DRAFT');
    const [free, paid] = preview!.course.curriculum[0].lessons;
    expect(free).toMatchObject({ preview: true, locked: false });
    expect(paid).toMatchObject({ preview: false, locked: true });
    // Only the free preview's video plays from the cover, as on the real page.
    expect(preview!.previewVideos.map((v) => v.id)).toEqual(['l1']);
  });

  it("is null when the course doesn't exist or isn't theirs", async () => {
    mockApi(15000, 403);
    expect(await getInstructorPreview('someone_elses', 'token_1')).toBeNull();
  });

  it('shows the paid path for a paid course, with the enrol button doing nothing in preview', async () => {
    mockApi(15000);
    const { course, previewVideos } = (await getInstructorPreview('course_1', 'token_1'))!;
    render(<CourseDetailView course={course} reviews={[]} previews={previewVideos} previewMode />);

    const card = screen.getByRole('complementary', { name: 'Enrol' });
    expect(within(card).getByText('₦15,000')).toBeInTheDocument();
    const enrol = within(card).getByText('Enroll Now');
    expect(enrol).toHaveAttribute('aria-disabled', 'true');
    expect(enrol.closest('a')).toBeNull();
  });

  it('switches to the free enrolment path for a free course', async () => {
    mockApi(0);
    const { course, previewVideos } = (await getInstructorPreview('course_1', 'token_1'))!;
    render(<CourseDetailView course={course} reviews={[]} previews={previewVideos} previewMode />);

    const card = screen.getByRole('complementary', { name: 'Enrol' });
    expect(within(card).getByText('Free')).toBeInTheDocument();
    expect(within(card).getByText('Enroll for Free')).toHaveAttribute('aria-disabled', 'true');
  });
});
