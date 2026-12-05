'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import type { AnalyticsDashboard, EarningsPeriod, PayoutHistory, RevenueDashboard } from '@/types/instructor-earnings';

/** The studio's figures; each is shared between the pages that show it and refreshed after a minute. */
const staleTime = 60 * 1000;

/**
 * GET /instructor/revenue — all-time totals and per-course earnings, with a chart over `period` and the
 * latest enrolments. With `courseId`, everything but the available balance is for that one course; while
 * another course loads, the previous figures stay (marked `isPlaceholderData`).
 */
export function useRevenue(period: EarningsPeriod = '12m', courseId?: string) {
  return useQuery({
    queryKey: queryKeys.instructor.revenue(period, courseId),
    queryFn: () => apiClient.get<RevenueDashboard>('/instructor/revenue', { params: courseId ? { period, courseId } : { period } }),
    staleTime,
    placeholderData: keepPreviousData,
  });
}

/** GET /instructor/analytics — students, completion, rating and per-course numbers over `period`. */
export function useAnalytics(period: EarningsPeriod = '12m') {
  return useQuery({
    queryKey: queryKeys.instructor.analytics(period),
    queryFn: () => apiClient.get<AnalyticsDashboard>('/instructor/analytics', { params: { period } }),
    staleTime,
  });
}

/** GET /instructor/payouts — the balance and the latest 100 payouts, newest first. */
export function usePayouts() {
  return useQuery({
    queryKey: queryKeys.instructor.payouts(),
    queryFn: () => apiClient.get<PayoutHistory>('/instructor/payouts', { params: { limit: 100 } }),
    staleTime,
  });
}
