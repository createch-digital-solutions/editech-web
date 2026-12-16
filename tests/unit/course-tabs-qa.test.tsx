import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CourseTabs } from '@/app/(public)/courses/[slug]/course-tabs';
import { QUESTIONS } from '@/lib/qa-data';
import type { CourseDetail } from '@/lib/learner-data';

const course: CourseDetail = {
  id: 'course-1',
  slug: 'react-for-beginners',
  title: 'React for Beginners',
  fullTitle: 'React for Beginners: Modern Frontend Architecture',
  categoryLabel: 'Web Development',
  description: 'Learn React.',
  category: 'web-development',
  level: 'BEGINNER',
  instructor: 'Kofi Mensah',
  instructorTitle: 'Senior Engineer',
  instructorBio: '',
  instructorRating: 4.8,
  rating: 4.7,
  ratingsCount: '23',
  students: '312',
  studentsCount: '312',
  price: 8000,
  image: '/course.png',
  imageAlt: '',
  duration: '1h 8m',
  updated: '',
  outcomes: [],
  curriculum: [],
};

const renderTabs = (enrolled: boolean) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CourseTabs
        course={
          enrolled
            ? { ...course, enrolment: { status: 'ACTIVE', progress: 38 } }
            : course
        }
        reviews={[]}
      />
    </QueryClientProvider>
  );

describe('Course page — Q&A tab (SCRUM-81)', () => {
  it('is not shown to someone who is not enrolled', () => {
    renderTabs(false);
    expect(screen.queryByRole('tab', { name: 'Q&A' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(4);
  });

  it('is shown to an enrolled learner, and opens the course’s questions', async () => {
    renderTabs(true);
    expect(screen.getAllByRole('tab')).toHaveLength(5);

    fireEvent.click(screen.getByRole('tab', { name: 'Q&A' }));
    expect(await screen.findByText(QUESTIONS[0].title)).toBeInTheDocument();
  });
});
