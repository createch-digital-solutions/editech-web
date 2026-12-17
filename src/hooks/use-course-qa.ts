'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { qaApi } from '@/lib/qa-api';
import { queryKeys } from '@/lib/query-keys';

/** Questions loaded at a time: the first page, then each "See more". */
const PAGE_SIZE = 6;

/**
 * A course's questions for the Q&A tab, one page at a time. `fetchNextPage()` is the "See more" button
 * and `hasNextPage` says whether to show it. React Query keeps the pages already loaded, so coming back
 * to the tab shows them straight away.
 */
export function useCourseQuestions(courseId: string) {
  return useInfiniteQuery({
    queryKey: queryKeys.qa.list(courseId),
    queryFn: ({ pageParam }) =>
      qaApi.list(courseId, { page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.pagination.hasNext ? last.pagination.page + 1 : undefined,
    staleTime: 30 * 1000,
  });
}
