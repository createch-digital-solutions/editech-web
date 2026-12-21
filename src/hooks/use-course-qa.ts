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
import type {
  NewQuestionInput,
  QaInboxFilter,
  QaInboxSort,
  QaListQuery,
} from '@/types/qa';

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

/** Asking a new question. Afterwards the list refreshes, so the new question is in it. */
export function useAskQuestion(courseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NewQuestionInput) => qaApi.ask(courseId, input),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.qa._root() }),
  });
}

/** Questions that look like the title being typed, for "Similar questions" on the ask form. */
export function useSimilarQuestions(courseId: string, title: string) {
  return useQuery({
    queryKey: queryKeys.qa.similar(courseId, title),
    queryFn: () => qaApi.similar(courseId, title),
    enabled: title.trim().length >= 8,
    staleTime: 30 * 1000,
  });
}

/** The instructor inbox for one course (or 'all'), for a chip and a sort. */
export function useInstructorInbox(
  courseId: string,
  filter: QaInboxFilter,
  sort: QaInboxSort
) {
  return useQuery({
    queryKey: queryKeys.qa.inbox(courseId, filter, sort),
    queryFn: () => qaApi.inbox(courseId, { filter, sort }),
    staleTime: 30 * 1000,
    placeholderData: keepPreviousData,
  });
}

/**
 * What an instructor does on a question in the inbox: answer it, mark a reply as the top answer, pin it.
 * Each refreshes the inbox, the question and the learners' list afterwards.
 */
export function useInboxActions(questionId: string) {
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.qa._root() });

  const answer = useMutation({
    mutationFn: (content: string) => qaApi.answer(questionId, content),
    onSettled: refresh,
  });
  const markTop = useMutation({
    mutationFn: (replyId: string) => qaApi.markTopAnswer(questionId, replyId),
    onSettled: refresh,
  });
  const pin = useMutation({
    mutationFn: () => qaApi.pin(questionId),
    onSettled: refresh,
  });

  return { answer, markTop, pin };
}
