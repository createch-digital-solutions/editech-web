'use client';

import { useQuery } from '@tanstack/react-query';
import { qaApi } from '@/lib/qa-api';
import { queryKeys } from '@/lib/query-keys';

/**
 * A course's questions for the Q&A tab. React Query keeps the result, so coming back to the tab shows
 * it straight away, and it tells the screen whether the questions are loading, ready or failed.
 */
export function useCourseQuestions(courseId: string) {
  return useQuery({
    queryKey: queryKeys.qa.list(courseId),
    queryFn: () => qaApi.list(courseId),
    staleTime: 30 * 1000,
  });
}
