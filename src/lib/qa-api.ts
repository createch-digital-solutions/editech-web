import { QUESTIONS } from '@/lib/qa-data';
import type { PaginatedResult } from '@/types/api';
import type { QaQuestion } from '@/types/qa';

/**
 * Course Q&A calls (SCRUM-81). The backend has no Q&A endpoints yet, so these answer from the example
 * data in qa-data.ts after a short pause, as a real request would. When the API arrives only this file
 * changes: each function becomes an apiClient call and the screens stay as they are.
 */

const pause = () => new Promise((resolve) => setTimeout(resolve, 300));

export const qaApi = {
  /** The questions, as a page of results. Planned: GET /courses/:courseId/discussions. */
  list: async (): Promise<PaginatedResult<QaQuestion>> => {
    await pause();
    return {
      data: QUESTIONS,
      pagination: {
        page: 1,
        limit: QUESTIONS.length,
        total: QUESTIONS.length,
        totalPages: 1,
        hasNext: false,
        hasPrev: false,
      },
    };
  },
};
