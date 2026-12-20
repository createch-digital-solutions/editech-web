import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CourseTabs } from '@/app/(public)/courses/[slug]/course-tabs';
import { QUESTIONS, resetQaData } from '@/lib/qa-data';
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

afterEach(() => resetQaData());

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

  it('opens a question and comes back to the list with the search kept', async () => {
    renderTabs(true);
    fireEvent.click(screen.getByRole('tab', { name: 'Q&A' }));
    await screen.findByText(QUESTIONS[1].title);

    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'object' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    await waitFor(() =>
      expect(screen.getAllByRole('listitem')).toHaveLength(1)
    );

    fireEvent.click(
      screen.getByRole('button', { name: /Is it okay to pass a whole object/ })
    );
    expect(
      await screen.findByRole('heading', { name: QUESTIONS[1].title })
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /Back to all questions/ })
    );
    expect(screen.getByRole('searchbox')).toBeVisible();
    expect(screen.getByRole('searchbox')).toHaveValue('object');
  });

  it('asks a new question, publishes it and opens it', async () => {
    renderTabs(true);
    fireEvent.click(screen.getByRole('tab', { name: 'Q&A' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ask a new question' })
    );

    expect(
      screen.getByRole('heading', { name: 'Ask a new question' })
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Title or summary'), {
      target: { value: 'How do I lift state up?' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

    expect(
      await screen.findByRole(
        'heading',
        { name: 'How do I lift state up?' },
        { timeout: 3000 }
      )
    ).toBeInTheDocument();
    expect(await screen.findByText('0 replies')).toBeInTheDocument();
  });
});
