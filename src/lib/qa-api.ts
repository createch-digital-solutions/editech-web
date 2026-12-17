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
  /**
   * One page of a course's questions. Planned: GET /courses/:courseId/discussions?page=&limit=.
   * Until it exists, every course shows the same examples, marked as that course's.
   */
  list: async (
    courseId: string,
    { page = 1, limit = 6 }: { page?: number; limit?: number } = {}
  ): Promise<PaginatedResult<QaQuestion>> => {
    await pause();
    const totalPages = Math.max(1, Math.ceil(QUESTIONS.length / limit));
    return {
      data: QUESTIONS.slice((page - 1) * limit, page * limit).map(
        (question) => ({ ...question, courseId })
      ),
      pagination: {
        page,
        limit,
        total: QUESTIONS.length,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  },
};
