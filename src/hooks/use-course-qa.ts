'use client';

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { qaApi } from '@/lib/qa-api';
import { queryKeys } from '@/lib/query-keys';
import type { QaListQuery } from '@/types/qa';

/** Questions loaded at a time: the first page, then each "See more". */
const PAGE_SIZE = 6;

/**
 * A course's questions for the Q&A tab, one page at a time, for a search, lecture, sort and filter.
 * `fetchNextPage()` is the "See more" button and `hasNextPage` says whether to show it. Changing the
 * search or a filter starts again from page 1, and until the new list arrives the old one stays on
 * screen instead of the list going blank.
 */
export function useCourseQuestions(
  courseId: string,
  query: Omit<QaListQuery, 'page' | 'limit'> = {}
) {
  return useInfiniteQuery({
    queryKey: queryKeys.qa.list(courseId, query),
    queryFn: ({ pageParam }) =>
      qaApi.list(courseId, { ...query, page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.pagination.hasNext ? last.pagination.page + 1 : undefined,
    staleTime: 30 * 1000,
    placeholderData: keepPreviousData,
  });
}

/** One question with its replies, for the question page. */
export function useQuestion(questionId: string) {
  return useQuery({
    queryKey: queryKeys.qa.detail(questionId),
    queryFn: () => qaApi.get(questionId),
    staleTime: 30 * 1000,
  });
}

/**
 * What a learner does on a question: answer it, upvote it or one of its replies, follow it.
 * Each refreshes the question and the list afterwards, so the counts stay right.
 */
export function useQuestionActions(questionId: string) {
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.qa._root() });

  const reply = useMutation({
    mutationFn: (content: string) => qaApi.reply(questionId, content),
    onSettled: refresh,
  });
  const upvote = useMutation({
    mutationFn: (replyId?: string) => qaApi.upvote(questionId, replyId),
    onSettled: refresh,
  });
  const follow = useMutation({
    mutationFn: () => qaApi.follow(questionId),
    onSettled: refresh,
  });

  return { reply, upvote, follow };
}
