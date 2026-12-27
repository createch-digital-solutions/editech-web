import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { QuizView } from '@/app/(learner)/(app)/learn/[slug]/quiz/quiz-view';
import { ApiClientError, apiClient } from '@/lib/api-client';
import type { LearnerQuiz, QuizAttemptResult } from '@/lib/quiz-api';
import { PlayerView } from '@/app/(learner)/learn/[slug]/player-view';
import type { CourseDetail } from '@/lib/learner-data';

// Aria isn't under test here.
// The Download button has its own tests (offline-downloads.test.tsx).
vi.mock('@/components/learner/download-lesson-button', () => ({ DownloadLessonButton: () => null }));
vi.mock('@/app/(learner)/learn/[slug]/aria-panel', () => ({ AriaPanel: () => null }));

vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-client')>();
  return { ...actual, apiClient: { get: vi.fn(), post: vi.fn() } };
});

const quiz: LearnerQuiz = {
  id: 'quiz_1',
  lessonId: 'l1',
  title: 'React basics quiz',
  passMark: 50,
  questionsCount: 2,
  questions: [
    { id: 'q1', questionText: 'What does JSX compile to?', options: ['HTML', 'React.createElement calls', 'CSS'], position: 1 },
    { id: 'q2', questionText: 'Which hook holds state?', options: ['useState', 'useRef', 'useMemo'], position: 2 },
  ],
};

const graded = (secondCorrect: boolean): QuizAttemptResult => ({
  attemptId: 'a1',
  quizId: 'quiz_1',
  lessonId: 'l1',
  score: secondCorrect ? 100 : 50,
  passMark: 50,
  passed: true,
  correctCount: secondCorrect ? 2 : 1,
  totalQuestions: 2,
  lessonMarkedComplete: true,
  courseProgressPercentage: 40,
  enrolmentStatus: 'ACTIVE',
  attemptedAt: '2026-12-08T10:00:00.000Z',
  results: [
    { questionId: 'q1', questionText: 'What does JSX compile to?', selectedOptionIndex: 1, correctOptionIndex: 1, isCorrect: true, explanation: null },
    {
      questionId: 'q2',
      questionText: 'Which hook holds state?',
      selectedOptionIndex: secondCorrect ? 0 : 1,
      correctOptionIndex: 0,
      isCorrect: secondCorrect,
      explanation: 'useState stores a value and re-renders when it changes.',
    },
  ],
});

function mockGets({ quizError }: { quizError?: unknown } = {}) {
  vi.mocked(apiClient.get).mockImplementation(async (path: string) => {
    if (path === '/quizzes/lessons/l1') {
      if (quizError) throw quizError;
      return quiz;
    }
    if (path === '/learner/quizzes/quiz_1/attempts') return { quizId: 'quiz_1', passMark: 50, attemptsCount: 1, bestScore: 80, hasPassed: true, attempts: [] };
    throw new Error(`unexpected ${path}`);
  });
}

const renderQuiz = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <QuizView courseSlug="react" lessonId="l1" lessonTitle="What is React?" quiz={{ id: 'quiz_1', title: 'React basics quiz', passMark: 50, questions: 2 }} />
    </QueryClientProvider>
  );

describe('Taking a quiz (SCRUM-61)', () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
    vi.mocked(apiClient.post).mockReset();
  });

  it('answers one question at a time, sends the answers, and shows the score with the right answers', async () => {
    mockGets();
    vi.mocked(apiClient.post).mockResolvedValue(graded(false));
    renderQuiz();

    expect(await screen.findByRole('group', { name: 'What does JSX compile to?' })).toBeInTheDocument();
    expect(screen.getByText('Question 1 of 2')).toBeInTheDocument();
    expect(await screen.findByText('80%', { selector: 'strong' })).toBeInTheDocument(); // best so far

    fireEvent.click(screen.getByRole('radio', { name: /React.createElement calls/ }));
    fireEvent.click(screen.getByRole('button', { name: /next question/i }));
    fireEvent.click(screen.getByRole('radio', { name: /useRef/ }));
    fireEvent.click(screen.getByRole('button', { name: /submit quiz/i }));

    expect(await screen.findByRole('heading', { name: '50%' })).toBeInTheDocument();
    expect(apiClient.post).toHaveBeenCalledWith('/learner/quizzes/quiz_1/attempt', {
      answers: [
        { questionId: 'q1', selectedOptionIndex: 1 },
        { questionId: 'q2', selectedOptionIndex: 1 },
      ],
    });
    expect(screen.getByText('1 of 2 correct · pass mark 50%')).toBeInTheDocument();
    expect(screen.getByText(/Lesson complete · course 40% done/)).toBeInTheDocument();

    const second = screen.getByText(/2\. Which hook holds state\?/).closest('li')!;
    expect(within(second).getByText('B. useRef')).toBeInTheDocument();
    expect(within(second).getByText('A. useState')).toBeInTheDocument();
    expect(within(second).getByText(/useState stores a value/)).toBeInTheDocument();
  });

  it('lets the learner go back and change an answer, and warns about unanswered questions', async () => {
    mockGets();
    renderQuiz();
    await screen.findByRole('group', { name: 'What does JSX compile to?' });
    fireEvent.click(screen.getByRole('button', { name: /skip/i }));
    expect(screen.getByText(/2 questions have no answer yet/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /useState/ }));
    expect(screen.getByText(/1 question has no answer yet/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /back/i }));
    fireEvent.click(screen.getByRole('radio', { name: /HTML/ }));
    expect(screen.getByRole('radio', { name: /HTML/ })).toHaveAttribute('aria-checked', 'true');
  });

  it('starts over on Retake', async () => {
    mockGets();
    vi.mocked(apiClient.post).mockResolvedValue(graded(true));
    renderQuiz();
    await screen.findByRole('group', { name: 'What does JSX compile to?' });
    fireEvent.click(screen.getByRole('radio', { name: /React.createElement calls/ }));
    fireEvent.click(screen.getByRole('button', { name: /next question/i }));
    fireEvent.click(screen.getByRole('radio', { name: /useState/ }));
    fireEvent.click(screen.getByRole('button', { name: /submit quiz/i }));
    expect(await screen.findByText('Perfect score — brilliant work!')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /retake quiz/i }));
    expect(screen.getByText('Question 1 of 2')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /React.createElement calls/ })).toHaveAttribute('aria-checked', 'false');
  });

  it("asks someone who isn't enrolled to enrol", async () => {
    mockGets({ quizError: new ApiClientError(403, 'Forbidden', { error: { code: 'ENROLMENT_REQUIRED', message: 'x' } }) });
    renderQuiz();
    expect(await screen.findByText('Enrol to take this quiz')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view the course/i })).toHaveAttribute('href', '/courses/react');
  });

  it('offers the quiz under a lesson that has one, in the player', () => {
    const course = {
      id: 'c1',
      slug: 'react',
      title: 'React for Beginners',
      image: '/learner/course-placeholder.svg',
      duration: '10m',
      curriculum: [
        {
          title: 'Start',
          summary: '1 lesson',
          lessons: [{ id: 'l1', title: 'What is React?', duration: '10:00', seconds: 600, quiz: { id: 'quiz_1', title: 'React basics quiz', passMark: 50, questions: 2 } }],
        },
      ],
    } as unknown as CourseDetail;
    render(<PlayerView course={course} startLessonId="l1" />);
    expect(screen.getByText('2 questions · pass mark 50%')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /take the quiz/i })).toHaveAttribute('href', '/learn/react/quiz?lesson=l1');
  });

  it("says so when the answers can't be sent", async () => {
    mockGets();
    vi.mocked(apiClient.post).mockRejectedValue(new Error('offline'));
    renderQuiz();
    await screen.findByRole('group', { name: 'What does JSX compile to?' });
    fireEvent.click(screen.getByRole('radio', { name: /HTML/ }));
    fireEvent.click(screen.getByRole('button', { name: /next question/i }));
    fireEvent.click(screen.getByRole('button', { name: /submit quiz/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't submit your answers");
  });
});
