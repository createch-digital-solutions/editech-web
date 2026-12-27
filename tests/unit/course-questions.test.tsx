import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CourseQuestions } from '@/components/qa/course-questions';
import { QA_LECTURES, QUESTIONS } from '@/lib/qa-data';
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
        lectures={QA_LECTURES}
        onOpenQuestion={onOpenQuestion}
        onAskQuestion={onAskQuestion}
      />
    </QueryClientProvider>
  );

const search = (words: string) => {
  fireEvent.change(
    screen.getByRole('searchbox', { name: 'Search all course questions' }),
    { target: { value: words } }
  );
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));
};

const rows = () => screen.getAllByRole('listitem');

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
    expect(rows()).toHaveLength(6);
    expect(
      screen.getByRole('heading', { name: /All questions in this course/ })
    ).toHaveTextContent(`(${QUESTIONS.length})`);
  });

  it('loads the rest of the questions when See more is pressed', async () => {
    renderList();
    await screen.findByText(QUESTIONS[0].title);
    expect(rows()).toHaveLength(6);
    expect(screen.queryByText(QUESTIONS[6].title)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'See more' }));
    expect(await screen.findByText(QUESTIONS[6].title)).toBeInTheDocument();
    expect(rows()).toHaveLength(QUESTIONS.length);
    expect(
      screen.queryByRole('button', { name: 'See more' })
    ).not.toBeInTheDocument();
  });

  it('searches when the search button is pressed', async () => {
    renderList();
    await screen.findByText(QUESTIONS[0].title);

    search('windows');
    await waitFor(() => expect(rows()).toHaveLength(1));
    expect(screen.getByText(/does not run on Windows/)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /All questions in this course/ })
    ).toHaveTextContent('(1)');
  });

  it('narrows the list from the three dropdowns', async () => {
    renderList();
    await screen.findByText(QUESTIONS[0].title);

    fireEvent.change(screen.getByLabelText('Filters:'), {
      target: { value: 'lec-12' },
    });
    await waitFor(() => expect(rows()).toHaveLength(2));

    fireEvent.change(screen.getByLabelText('Filters:'), {
      target: { value: '' },
    });
    fireEvent.change(screen.getByLabelText('Filter questions:'), {
      target: { value: 'no-replies' },
    });
    await waitFor(() => expect(rows()).toHaveLength(3));

    fireEvent.change(screen.getByLabelText('Filter questions:'), {
      target: { value: 'all' },
    });
    fireEvent.change(screen.getByLabelText('Sort by:'), {
      target: { value: 'upvotes' },
    });
    await waitFor(() =>
      expect(rows()[0]).toHaveTextContent(QUESTIONS[2].title)
    );
  });

  it('says nothing matches, and clears the search and filters', async () => {
    renderList();
    await screen.findByText(QUESTIONS[0].title);

    search('zzzz');
    expect(await screen.findByText('No questions match')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Clear search and filters' })
    );
    await waitFor(() => expect(rows()).toHaveLength(6));
    expect(screen.getByRole('searchbox')).toHaveValue('');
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
    vi.spyOn(qaApi, 'list').mockResolvedValue({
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
    expect(screen.getByRole('searchbox')).toBeInTheDocument();
    expect(screen.queryByLabelText('Sort by:')).not.toBeInTheDocument();
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Still looking for an answer?')
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ask a new question' }));
    expect(onAskQuestion).toHaveBeenCalledTimes(1);
  });
});
