import { apiClient } from '@/lib/api-client';

/** GET /quizzes/lessons/:lessonId as a learner sees it: the questions without their answers. */
export interface LearnerQuiz {
  id: string;
  lessonId: string;
  title: string;
  passMark: number;
  questionsCount: number;
  questions: { id: string; questionText: string; options: string[]; position: number }[];
}

/** POST /learner/quizzes/:quizId/attempt — graded straight away, with the right answer and explanation for each question. */
export interface QuizAttemptResult {
  attemptId: string;
  quizId: string;
  lessonId: string;
  /** 0–100 */
  score: number;
  passMark: number;
  passed: boolean;
  correctCount: number;
  totalQuestions: number;
  /** Passing finishes the lesson for an enrolled learner. */
  lessonMarkedComplete: boolean;
  courseProgressPercentage: number;
  enrolmentStatus: string | null;
  attemptedAt: string;
  results: {
    questionId: string;
    questionText: string;
    selectedOptionIndex: number | null;
    correctOptionIndex: number;
    isCorrect: boolean;
    explanation: string | null;
  }[];
}

/** GET /learner/quizzes/:quizId/attempts — the learner's last 20 tries, newest first. */
export interface QuizAttemptHistory {
  quizId: string;
  passMark: number;
  attemptsCount: number;
  bestScore: number | null;
  hasPassed: boolean;
  attempts: { id: string; score: number; passed: boolean; attemptedAt: string }[];
}

/** Taking a lesson's quiz (quizzes module; the browser's Clerk session signs each call). */
export const quizApi = {
  /** The lesson's quiz, or null when it has none. */
  forLesson: (lessonId: string) => apiClient.get<LearnerQuiz | null>(`/quizzes/lessons/${lessonId}`),
  submit: (quizId: string, answers: { questionId: string; selectedOptionIndex: number }[]) =>
    apiClient.post<QuizAttemptResult>(`/learner/quizzes/${quizId}/attempt`, { answers }),
  attempts: (quizId: string) => apiClient.get<QuizAttemptHistory>(`/learner/quizzes/${quizId}/attempts`),
};
