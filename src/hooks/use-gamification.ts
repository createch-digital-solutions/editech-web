'use client';

import { useAuth } from '@clerk/nextjs';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { ApiClientError, apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import type { BadgeTrigger, GamificationSummary, LearnerBadges, XpAction, XpHistory } from '@/types/gamification';

/** Asking again won't help for a 4xx; anything else (a network blip, a cold server) gets one more try. */
const retryOnce = (count: number, err: unknown) => count < 1 && !(err instanceof ApiClientError && err.status < 500);

/** XP moves whenever a lesson or quiz is finished, so it is fetched again after half a minute. */
const STALE_MS = 30 * 1000;

/** GET /gamification/summary: XP, level progress, streak and badge count for the signed-in learner. */
export function useGamificationSummary() {
  const { isSignedIn } = useAuth();
  return useQuery({
    queryKey: queryKeys.gamification.summary(),
    queryFn: () => apiClient.get<GamificationSummary>('/gamification/summary'),
    enabled: !!isSignedIn,
    staleTime: STALE_MS,
    retry: retryOnce,
  });
}

/** GET /gamification/badges: earned badges (newest first) and the ones still to earn. */
export function useLearnerBadges() {
  const { isSignedIn } = useAuth();
  return useQuery({
    queryKey: queryKeys.gamification.badges(),
    queryFn: () => apiClient.get<LearnerBadges>('/gamification/badges'),
    enabled: !!isSignedIn,
    staleTime: STALE_MS,
    retry: retryOnce,
  });
}

export const XP_HISTORY_PAGE = 10;

/** GET /gamification/xp/history, ten at a time, newest first. */
export function useXpHistory() {
  const { isSignedIn } = useAuth();
  return useInfiniteQuery({
    queryKey: queryKeys.gamification.history(),
    queryFn: ({ pageParam }) => apiClient.get<XpHistory>(`/gamification/xp/history?page=${pageParam}&limit=${XP_HISTORY_PAGE}`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.pagination.page < last.pagination.totalPages ? last.pagination.page + 1 : undefined),
    enabled: !!isSignedIn,
    staleTime: STALE_MS,
    retry: retryOnce,
  });
}

/** What earned the XP, in plain words. */
export const XP_ACTION_LABELS: Record<XpAction, string> = {
  LESSON_COMPLETE: 'Finished a lesson',
  QUIZ_PASS: 'Passed a quiz',
  DAILY_STREAK: 'Kept your streak going',
  COURSE_COMPLETE: 'Finished a course',
  DISCUSSION_POST: 'Posted in a discussion',
  FIRST_LOGIN: 'Joined Createch',
  BADGE_BONUS: 'Badge bonus',
};

export const xpActionLabel = (action: string) => XP_ACTION_LABELS[action as XpAction] ?? 'XP earned';

/**
 * Icon and colours for each badge. The API's iconUrl points at files the web app doesn't have,
 * so the badge's trigger picks an emoji and a tint from the design's badge palette.
 */
const BADGE_LOOKS: Record<BadgeTrigger, { emoji: string; card: string; title: string }> = {
  FIRST_LESSON: { emoji: '🌟', card: 'border-[#f1dcb2] bg-[#fcf3e3]', title: 'text-[#d4920a]' },
  PERFECT_QUIZ: { emoji: '💯', card: 'border-[#d8d3d6] bg-[#f4eeeb]', title: 'text-[#1b2b6b]' },
  STREAK_7_DAYS: { emoji: '🔥', card: 'border-[#f2cdb5] bg-[#fbeee4]', title: 'text-brand' },
  STREAK_14_DAYS: { emoji: '⚡', card: 'border-[#f2cdb5] bg-[#fbeee4]', title: 'text-brand' },
  COURSE_COMPLETE: { emoji: '🎓', card: 'border-[#d9dfc8] bg-[#f2f0e2]', title: 'text-[#0d5c3a]' },
};

const DEFAULT_LOOK = { emoji: '🏅', card: 'border-[#f1dcb2] bg-[#fcf3e3]', title: 'text-[#d4920a]' };

export const badgeLook = (trigger: string) => BADGE_LOOKS[trigger as BadgeTrigger] ?? DEFAULT_LOOK;

/** "22 Dec 2026" */
export const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
