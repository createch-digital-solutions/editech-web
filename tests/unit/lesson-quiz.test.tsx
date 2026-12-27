import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LessonQuiz } from '@/app/(instructor)/portal/(studio)/courses/new/lesson-extras';
import type { DraftLesson } from '@/app/(instructor)/portal/(studio)/courses/new/draft';
import { courseBuilderApi } from '@/lib/course-builder-api';
import { ApiClientError } from '@/lib/api-client';

vi.mock('@/lib/course-builder-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/course-builder-api')>()),
  courseBuilderApi: { generateQuiz: vi.fn(), getQuiz: vi.fn(), saveQuiz: vi.fn(), deleteQuiz: vi.fn() },
}));

const videoLesson: DraftLesson = { id: 'l1', title: 'What are design tokens?', type: 'VIDEO', seconds: 6, isPreview: false, video: 'uploaded' };
const textLesson: DraftLesson = { ...videoLesson, id: 'l2', title: 'Reading: tokens', type: 'TEXT' };

const NOTES = 'This lesson introduces design tokens: named values for colours, spacing and typography.';
const LONG_ANSWER = 'Named values for colours, spacing and typography used to keep a design system consistent across Figma and code';

/** What the live API returned for this lesson (POST /ai/lessons/:id/quiz). */
const GENERATED = {
  lessonId: 'l1',
  title: 'Design Tokens Beginner Quiz',
  questions: [
    {
      questionText: 'What fundamentally are design tokens?',
      options: ['Randomly generated password strings used in UI development', LONG_ANSWER, 'Physical hardware tokens', 'Monetary rewards for designers'],
      correctOptionIndex: 1,
      explanation: 'Design tokens are named values for elements like colours, spacing and typography that keep a design system consistent.',
    },
  ],
};

beforeEach(() => {
  vi.mocked(courseBuilderApi.generateQuiz).mockReset().mockResolvedValue(GENERATED);
  vi.mocked(courseBuilderApi.saveQuiz).mockReset();
});

describe('Lesson quiz — Generate with AI', () => {
  it('on a video lesson without notes, asks for them instead of calling the AI', () => {
    render(<LessonQuiz lesson={videoLesson} onSaved={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Generate with AI/ }));
    expect(courseBuilderApi.generateQuiz).not.toHaveBeenCalled();
    expect(screen.getByText(/The AI can't watch the video, so it writes the questions from your notes/)).toBeInTheDocument();
    const notes = screen.getByLabelText(/What does this lesson teach/);
    expect(notes).toHaveAttribute('aria-invalid', 'true');
    expect(notes).toHaveFocus();
  });

  it('asks for a little more when the notes on a video lesson are too short', () => {
    render(<LessonQuiz lesson={videoLesson} onSaved={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/What does this lesson teach/), { target: { value: 'Tokens.' } });
    fireEvent.click(screen.getByRole('button', { name: /Generate with AI/ }));
    expect(courseBuilderApi.generateQuiz).not.toHaveBeenCalled();
    expect(screen.getByText(/Write a little more about what this video teaches/)).toBeInTheDocument();
  });

  it('clears the warning once enough notes are typed, then generates from them', async () => {
    render(<LessonQuiz lesson={videoLesson} onSaved={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Generate with AI/ }));
    const notes = screen.getByLabelText(/What does this lesson teach/);
    fireEvent.change(notes, { target: { value: NOTES } });
    expect(notes).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByText(/can't watch the video/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Generate with AI/ }));
    expect(await screen.findByDisplayValue('What fundamentally are design tokens?')).toBeInTheDocument();
    expect(courseBuilderApi.generateQuiz).toHaveBeenCalledWith('l1', { lessonContent: NOTES, questionCount: 5 });
  });

  it('on a text lesson, generates from the lesson itself without notes', async () => {
    render(<LessonQuiz lesson={textLesson} onSaved={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Generate with AI/ }));
    await waitFor(() => expect(courseBuilderApi.generateQuiz).toHaveBeenCalledWith('l2', { lessonContent: undefined, questionCount: 5 }));
  });

  it("still explains the API's answer if it refuses for lack of content", async () => {
    vi.mocked(courseBuilderApi.generateQuiz).mockRejectedValue(
      new ApiClientError(400, 'Bad Request', { success: false, error: { code: 'LESSON_CONTENT_REQUIRED', message: 'x' } })
    );
    render(<LessonQuiz lesson={textLesson} onSaved={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Generate with AI/ }));
    expect(await screen.findByText(/Add a few sentences about what this lesson teaches/)).toBeInTheDocument();
  });
});

describe('Lesson quiz — reviewing the questions', () => {
  async function generated() {
    render(<LessonQuiz lesson={videoLesson} onSaved={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/What does this lesson teach/), { target: { value: NOTES } });
    fireEvent.click(screen.getByRole('button', { name: /Generate with AI/ }));
    await screen.findByDisplayValue('What fundamentally are design tokens?');
  }

  it('shows long answers and explanations in full, in boxes that grow with the text', async () => {
    await generated();
    const answer = screen.getByRole('textbox', { name: 'Answer 2 to question 1' });
    expect(answer.tagName).toBe('TEXTAREA');
    expect(answer).toHaveValue(LONG_ANSWER);
    expect(screen.getByLabelText(/Explanation/).tagName).toBe('TEXTAREA');
  });

  it('keeps an answer to one line: Enter and pasted line breaks become spaces', async () => {
    await generated();
    const answer = screen.getByRole('textbox', { name: 'Answer 1 to question 1' });
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    answer.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);
    fireEvent.change(answer, { target: { value: 'Two\nlines' } });
    expect(answer).toHaveValue('Two lines');
  });

  it('saves the reviewed questions', async () => {
    vi.mocked(courseBuilderApi.saveQuiz).mockResolvedValue({ id: 'q1', lessonId: 'l1', title: GENERATED.title, passMark: 70, questionsCount: 1, questions: [] });
    const onSaved = vi.fn();
    render(<LessonQuiz lesson={videoLesson} onSaved={onSaved} />);
    fireEvent.change(screen.getByLabelText(/What does this lesson teach/), { target: { value: NOTES } });
    fireEvent.click(screen.getByRole('button', { name: /Generate with AI/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save 1 question' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ id: 'q1', questions: 1 }));
    expect(courseBuilderApi.saveQuiz).toHaveBeenCalledWith('l1', {
      title: GENERATED.title,
      passMark: 70,
      questions: [{ ...GENERATED.questions[0] }],
    });
  });
});
