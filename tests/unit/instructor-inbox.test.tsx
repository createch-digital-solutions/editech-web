import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { InstructorInbox } from '@/components/qa/instructor-inbox';
import {
  KOFI,
  addReply,
  getInbox,
  getQuestion,
  markTopAnswer,
  resetQaData,
  togglePin,
} from '@/lib/qa-data';
import { qaApi } from '@/lib/qa-api';

// The real door pauses like a network call. Here it answers straight from the examples.
vi.mock('@/lib/qa-api', () => ({
  qaApi: {
    inbox: vi.fn(),
    get: vi.fn(),
    answer: vi.fn(),
    markTopAnswer: vi.fn(),
    pin: vi.fn(),
  },
}));

const renderInbox = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <InstructorInbox />
    </QueryClientProvider>
  );

beforeEach(() => {
  resetQaData();
  vi.mocked(qaApi.inbox).mockImplementation(async (courseId, options) => {
    const inbox = getInbox(
      options?.filter ?? 'unread',
      options?.sort ?? 'newest'
    );
    return {
      ...inbox,
      questions: inbox.questions.map((q) => ({ ...q, courseId })),
    };
  });
  vi.mocked(qaApi.get).mockImplementation(async (id) => {
    const question = getQuestion(id);
    if (!question) throw new Error('Question not found');
    return question;
  });
  vi.mocked(qaApi.answer).mockImplementation(async (id, content) => {
    const reply = addReply(id, content, KOFI);
    if (!reply) throw new Error('Question not found');
    return reply;
  });
  vi.mocked(qaApi.markTopAnswer).mockImplementation(async (id, replyId) =>
    markTopAnswer(id, replyId)
  );
  vi.mocked(qaApi.pin).mockImplementation(async (id) => togglePin(id));
});

describe('Course Q&A — instructor inbox (SCRUM-81)', () => {
  it('shows the numbers that need attention, and the unread questions with the first one open', async () => {
    renderInbox();
    expect(
      await screen.findByText(
        /2 unread · 4 without an answer · oldest waiting 7 days/
      )
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Unread · 2' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(
      screen.getByRole('button', { name: 'No answer · 4' })
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', {
        name: 'The quiz says B, but I think C is also correct',
      })
    ).toBeInTheDocument();
  });

  it('shows a tab for each course and for all courses, and asks for the one chosen', async () => {
    renderInbox();
    await screen.findByText(/unread/);
    expect(
      screen.getByRole('tab', { name: 'React for Beginners' })
    ).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('tab', { name: 'Node.js Bootcamp' }));
    await screen.findByText(/unread/);
    expect(qaApi.inbox).toHaveBeenLastCalledWith(
      'course-node',
      expect.objectContaining({ filter: 'unread' })
    );
    expect(
      screen.getByRole('tab', { name: 'All courses' })
    ).toBeInTheDocument();
  });

  it('switches to the questions without an answer, and to oldest first', async () => {
    renderInbox();
    await screen.findByText(/unread/);

    fireEvent.click(screen.getByRole('button', { name: 'No answer · 4' }));
    await screen.findByText(
      'Can a child component pass data back up to its parent?'
    );
    expect(
      within(screen.getAllByRole('list')[0]).getAllByRole('listitem')
    ).toHaveLength(4);

    fireEvent.change(screen.getByLabelText('Sort questions'), {
      target: { value: 'oldest' },
    });
    await screen.findByText(
      'Can a child component pass data back up to its parent?'
    );
    expect(qaApi.inbox).toHaveBeenLastCalledWith(
      'course-react',
      expect.objectContaining({ filter: 'no-answer', sort: 'oldest' })
    );
  });

  it('opens a question from the list and marks a learner’s reply as the top answer', async () => {
    renderInbox();
    fireEvent.click(
      await screen.findByRole('button', {
        name: /Is it okay to pass a whole object as a prop/,
      })
    );
    expect(
      await screen.findByRole('heading', {
        name: 'Is it okay to pass a whole object as a prop?',
      })
    ).toBeInTheDocument();
    expect(screen.getByText('David Okafor')).toBeInTheDocument();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Mark as top answer' })
    );
    expect(await screen.findByText('Top answer')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Mark as top answer' })
    ).not.toBeInTheDocument();
  });

  it('answers as the instructor, which takes the question out of unread', async () => {
    renderInbox();
    fireEvent.click(
      await screen.findByRole('button', {
        name: /Is it okay to pass a whole object as a prop/,
      })
    );
    const box = await screen.findByRole('textbox', {
      name: 'Answer as the instructor…',
    });
    fireEvent.change(box, {
      target: { value: 'Passing the object is fine.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add an answer' }));

    expect(
      await screen.findByText('Passing the object is fine.')
    ).toBeInTheDocument();
    expect(await screen.findByText('Instructor')).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Unread · 1' })
    ).toBeInTheDocument();
  });

  it('pins a question to the top, and unpins it', async () => {
    renderInbox();
    fireEvent.click(await screen.findByRole('button', { name: 'Pin to top' }));
    expect(
      await screen.findByRole('button', { name: 'Unpin' })
    ).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Unpin' }));
    expect(
      await screen.findByRole('button', { name: 'Pin to top' })
    ).toBeInTheDocument();
  });

  it('says when there is nothing left to answer', async () => {
    vi.mocked(qaApi.inbox).mockResolvedValue({
      questions: [],
      counts: { unread: 0, noAnswer: 0, noTopAnswer: 3 },
      oldestWaitingDays: 0,
    });
    renderInbox();
    expect(
      await screen.findByText("Nothing here. You're all caught up.")
    ).toBeInTheDocument();
    expect(
      screen.getByText('0 unread · 0 without an answer · all caught up')
    ).toBeInTheDocument();
  });

  it('offers to try again when the questions cannot be loaded', async () => {
    vi.mocked(qaApi.inbox).mockRejectedValueOnce(new Error('offline'));
    renderInbox();
    expect(
      await screen.findByText(/couldn't load the questions/)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(/2 unread/)).toBeInTheDocument();
  });
});
