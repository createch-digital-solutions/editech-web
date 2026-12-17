import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CourseQuestions } from '@/components/qa/course-questions';
import { QUESTIONS } from '@/lib/qa-data';
import { qaApi } from '@/lib/qa-api';

const onOpenQuestion = vi.fn();
const onAskQuestion = vi.fn();

const renderList = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <CourseQuestions
        courseId="course-1"
        instructorName="Kofi Mensah"
        onOpenQuestion={onOpenQuestion}
        onAskQuestion={onAskQuestion}
      />
    </QueryClientProvider>
  );

afterEach(() => {
  vi.restoreAllMocks();
  onOpenQuestion.mockReset();
  onAskQuestion.mockReset();
});

describe('Course Q&A — all questions (SCRUM-81)', () => {
  it('shows a loading state, then the course’s questions with their count', async () => {
    renderList();
    expect(
      screen.getByRole('status', { name: 'Loading questions' })
    ).toBeInTheDocument();

    expect(await screen.findByText(QUESTIONS[0].title)).toBeInTheDocument();
    // The first page: six questions, out of the total in the heading.
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
    expect(
      screen.getByRole('heading', { name: /All questions in this course/ })
    ).toHaveTextContent(`(${QUESTIONS.length})`);
  });

  it('loads the rest of the questions when See more is pressed', async () => {
    renderList();
    await screen.findByText(QUESTIONS[0].title);
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
    expect(screen.queryByText(QUESTIONS[6].title)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'See more' }));
    expect(await screen.findByText(QUESTIONS[6].title)).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(QUESTIONS.length);
    expect(
      screen.queryByRole('button', { name: 'See more' })
    ).not.toBeInTheDocument();
  });

  it('opens a question when its row is clicked', async () => {
    renderList();
    fireEvent.click(
      await screen.findByRole('button', {
        name: /Is it okay to pass a whole object/,
      })
    );
    expect(onOpenQuestion).toHaveBeenCalledWith('q2');
  });

  it('lets the learner ask a new question', async () => {
    renderList();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ask a new question' })
    );
    expect(onAskQuestion).toHaveBeenCalledTimes(1);
  });

  it('offers to try again when the questions cannot be loaded', async () => {
    vi.spyOn(qaApi, 'list').mockRejectedValueOnce(new Error('offline'));
    renderList();
    expect(
      await screen.findByText(/couldn't load the questions/)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(QUESTIONS[0].title)).toBeInTheDocument();
  });

  it('shows "No questions yet" for a course nobody has asked about, and lets the learner ask', async () => {
    vi.spyOn(qaApi, 'list').mockResolvedValueOnce({
      data: [],
      pagination: {
        page: 1,
        limit: 6,
        total: 0,
        totalPages: 1,
        hasNext: false,
        hasPrev: false,
      },
    });
    renderList();

    expect(await screen.findByText('No questions yet')).toBeInTheDocument();
    expect(
      screen.getByText(/Your classmates and Kofi Mensah, the instructor/)
    ).toBeInTheDocument();
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Still looking for an answer?')
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ask a new question' }));
    expect(onAskQuestion).toHaveBeenCalledTimes(1);
  });
});
