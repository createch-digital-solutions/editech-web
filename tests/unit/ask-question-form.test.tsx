import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AskQuestionForm } from '@/components/qa/ask-question-form';
import {
  QA_LECTURES,
  addQuestion,
  findSimilar,
  resetQaData,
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
    ask: vi.fn(),
    similar: vi.fn(),
  },
}));

const onBack = vi.fn();
const onPublished = vi.fn();

const renderForm = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <AskQuestionForm
        courseId="course-1"
        lectures={QA_LECTURES}
        onBack={onBack}
        onPublished={onPublished}
      />
    </QueryClientProvider>
  );

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  resetQaData();
  onBack.mockReset();
  onPublished.mockReset();
  vi.mocked(qaApi.ask).mockImplementation(async (courseId, input) =>
    addQuestion(courseId, input)
  );
  vi.mocked(qaApi.similar).mockImplementation(async (_courseId, title) =>
    findSimilar(title)
  );
});

describe('Course Q&A — ask a new question (SCRUM-81)', () => {
  it('shows the tips, what the question relates to, and a title counter', () => {
    renderForm();
    expect(
      screen.getByText('Tips on getting your questions answered faster')
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Course content')).toBeChecked();
    expect(screen.getByLabelText('Lecture')).toBeInTheDocument();
    expect(screen.getByText('0 / 150')).toBeInTheDocument();

    type('Title or summary', 'Hello');
    expect(screen.getByText('5 / 150')).toBeInTheDocument();
  });

  it('asks for a lecture only when the question is about the course content', () => {
    renderForm();
    fireEvent.click(screen.getByLabelText('Something else'));
    expect(screen.queryByLabelText('Lecture')).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Course content'));
    expect(screen.getByLabelText('Lecture')).toBeInTheDocument();
  });

  it('goes back to all questions', () => {
    renderForm();
    fireEvent.click(
      screen.getByRole('button', { name: /Back to all questions/ })
    );
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('cannot be published without a title', () => {
    renderForm();
    const publish = screen.getByRole('button', { name: 'Publish' });
    expect(publish).toBeDisabled();
    type('Title or summary', '   ');
    expect(publish).toBeDisabled();
    type('Title or summary', 'A real question');
    expect(publish).toBeEnabled();
  });

  it('publishes the question with its lecture and details, and opens it', async () => {
    renderForm();
    type('Lecture', 'lec-13');
    type('Title or summary', '  How do I lift state up?  ');
    type('Details (optional)', 'I tried `useState` in the child.');
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

    await waitFor(() => expect(onPublished).toHaveBeenCalledTimes(1));
    expect(qaApi.ask).toHaveBeenCalledWith('course-1', {
      title: 'How do I lift state up?',
      content: 'I tried `useState` in the child.',
      lectureId: 'lec-13',
    });
    expect(onPublished).toHaveBeenCalledWith(expect.stringMatching(/^q-new-/));
  });

  it('leaves the lecture out when the question is about something else', async () => {
    renderForm();
    fireEvent.click(screen.getByLabelText('Something else'));
    type('Title or summary', 'Can I get a certificate?');
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

    await waitFor(() => expect(onPublished).toHaveBeenCalledTimes(1));
    expect(qaApi.ask).toHaveBeenCalledWith('course-1', {
      title: 'Can I get a certificate?',
      content: '',
      lectureId: undefined,
    });
  });

  it('lists similar questions once the title has been typed', async () => {
    renderForm();
    expect(screen.queryByText('Similar questions')).not.toBeInTheDocument();

    type(
      'Title or summary',
      'When should state live in the child instead of the parent?'
    );
    expect(
      await screen.findByText('Similar questions', {}, { timeout: 3000 })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Can a child component pass data back up to its parent?')
    ).toBeInTheDocument();
  });

  it('says so and keeps the form when the question cannot be published', async () => {
    vi.mocked(qaApi.ask).mockRejectedValueOnce(new Error('offline'));
    renderForm();
    type('Title or summary', 'Will this fail?');
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "couldn't publish your question"
    );
    expect(screen.getByLabelText('Title or summary')).toHaveValue(
      'Will this fail?'
    );
    expect(onPublished).not.toHaveBeenCalled();
  });
});
