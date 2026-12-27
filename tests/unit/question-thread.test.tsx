import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { QuestionThread } from '@/components/qa/question-thread';
import { applyFormat } from '@/components/qa/answer-editor';
import { QaContent, parseBlocks } from '@/components/qa/qa-content';
import {
  addReply,
  getQuestion,
  resetQaData,
  toggleFollow,
  toggleUpvote,
} from '@/lib/qa-data';
import { qaApi } from '@/lib/qa-api';

// The real door pauses like a network call. Here it answers straight from the examples.
vi.mock('@/lib/qa-api', () => ({
  qaApi: {
    list: vi.fn(),
    get: vi.fn(),
    reply: vi.fn(),
    upvote: vi.fn(),
    follow: vi.fn(),
  },
}));

const onBack = vi.fn();

const renderThread = (questionId = 'q1') =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <QuestionThread questionId={questionId} onBack={onBack} />
    </QueryClientProvider>
  );

beforeEach(() => {
  resetQaData();
  onBack.mockReset();
  vi.mocked(qaApi.get).mockImplementation(async (id) => {
    const question = getQuestion(id);
    if (!question) throw new Error('Question not found');
    return question;
  });
  vi.mocked(qaApi.reply).mockImplementation(async (id, content) => {
    const reply = addReply(id, content);
    if (!reply) throw new Error('Question not found');
    return reply;
  });
  vi.mocked(qaApi.upvote).mockImplementation(async (id, replyId) =>
    toggleUpvote(id, replyId)
  );
  vi.mocked(qaApi.follow).mockImplementation(async (id) => toggleFollow(id));
});

describe('Course Q&A — question and replies (SCRUM-81)', () => {
  it('shows the question, then its replies with the instructor’s top answer first', async () => {
    renderThread();
    expect(
      await screen.findByRole('heading', {
        name: "Why doesn't my child component update when I change a prop inside it?",
      })
    ).toBeInTheDocument();
    expect(screen.getByText('4 replies')).toBeInTheDocument();

    const replies = screen.getAllByRole('listitem');
    expect(within(replies[0]).getByText('Kofi Mensah')).toBeInTheDocument();
    expect(within(replies[0]).getByText('Instructor')).toBeInTheDocument();
    expect(within(replies[0]).getByText('Top answer')).toBeInTheDocument();
    expect(within(replies[1]).getByText('Amina Bello')).toBeInTheDocument();
    expect(
      within(replies[1]).queryByText('Top answer')
    ).not.toBeInTheDocument();
  });

  it('goes back to all questions', async () => {
    renderThread();
    fireEvent.click(
      await screen.findByRole('button', { name: /Back to all questions/ })
    );
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('adds and takes back an upvote on the question', async () => {
    renderThread();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Upvote (8 so far)' })
    );
    const undo = await screen.findByRole('button', {
      name: 'Remove your upvote (9 so far)',
    });
    expect(undo).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(undo);
    expect(
      await screen.findByRole('button', { name: 'Upvote (8 so far)' })
    ).toBeInTheDocument();
  });

  it('upvotes a reply', async () => {
    renderThread();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Upvote (3 so far)' })
    );
    expect(
      await screen.findByRole('button', {
        name: 'Remove your upvote (4 so far)',
      })
    ).toBeInTheDocument();
  });

  it('follows and stops following the replies', async () => {
    renderThread('q2');
    fireEvent.click(
      await screen.findByRole('button', { name: 'Follow replies' })
    );
    expect(
      await screen.findByRole('button', { name: 'Following' })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Following' }));
    expect(
      await screen.findByRole('button', { name: 'Follow replies' })
    ).toBeInTheDocument();
  });

  it('adds an answer and clears the box', async () => {
    renderThread('q2');
    const box = await screen.findByRole('textbox', {
      name: 'Write your response',
    });
    const send = screen.getByRole('button', { name: 'Add an answer' });
    expect(send).toBeDisabled();

    fireEvent.change(box, {
      target: { value: 'Pass the object when the child needs most of it.' },
    });
    expect(send).toBeEnabled();
    fireEvent.click(send);

    expect(
      await screen.findByText(
        'Pass the object when the child needs most of it.'
      )
    ).toBeInTheDocument();
    expect(await screen.findByText('2 replies')).toBeInTheDocument();
    expect(box).toHaveValue('');
  });

  it('keeps what was written and says so when the answer cannot be sent', async () => {
    vi.mocked(qaApi.reply).mockRejectedValueOnce(new Error('offline'));
    renderThread('q2');
    const box = await screen.findByRole('textbox', {
      name: 'Write your response',
    });
    fireEvent.change(box, { target: { value: 'My answer' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add an answer' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "couldn't send your answer"
    );
    expect(box).toHaveValue('My answer');
  });

  it('offers to try again when the question cannot be loaded', async () => {
    vi.mocked(qaApi.get).mockRejectedValueOnce(new Error('offline'));
    renderThread();
    expect(
      await screen.findByText(/couldn't load this question/)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('4 replies')).toBeInTheDocument();
  });
});

describe('Course Q&A — the answer box and how text is drawn', () => {
  it('wraps the selected text, or adds an example to type over', () => {
    expect(applyFormat('use state here', 4, 9, 'bold')).toMatchObject({
      text: 'use **state** here',
      start: 6,
      end: 11,
    });
    expect(applyFormat('', 0, 0, 'code')).toMatchObject({
      text: '`code`',
      start: 1,
      end: 5,
    });
    expect(applyFormat('read docs', 5, 9, 'link').text).toBe(
      'read [docs](https://)'
    );
  });

  it('starts every selected line with a bullet', () => {
    expect(applyFormat('one\ntwo', 0, 7, 'list').text).toBe('- one\n- two');
  });

  it('splits text into paragraphs, code blocks and lists', () => {
    expect(
      parseBlocks('Hello\n\n```\nlet a = 1;\n```\n\n- one\n- two')
    ).toEqual([
      { type: 'text', text: 'Hello' },
      { type: 'code', code: 'let a = 1;' },
      { type: 'list', items: ['one', 'two'] },
    ]);
  });

  it('draws code, bold and safe links, and shows anything else as typed', () => {
    render(
      <QaContent
        content={
          'Use `count` and **state**. See [docs](https://react.dev) or [bad](javascript:alert(1)).'
        }
      />
    );
    expect(screen.getByText('count').tagName).toBe('CODE');
    expect(screen.getByText('state').tagName).toBe('STRONG');
    expect(screen.getByRole('link', { name: 'docs' })).toHaveAttribute(
      'href',
      'https://react.dev'
    );
    expect(screen.queryByRole('link', { name: 'bad' })).not.toBeInTheDocument();
  });
});
