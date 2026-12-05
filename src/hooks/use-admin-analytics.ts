'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { AdminAnalytics, AdminAnalyticsPeriod } from '@/types/admin-analytics';

/**
 * GET /admin/analytics for a range. While a newly chosen range loads, the previous one stays on screen
 * (marked `isPlaceholderData`) instead of the page going blank.
 */
export function useAdminAnalytics(period: AdminAnalyticsPeriod) {
  return useQuery({
    queryKey: ['admin', 'analytics', period],
    queryFn: () => apiClient.get<AdminAnalytics>('/admin/analytics', { params: { period } }),
    staleTime: 60 * 1000,
    placeholderData: keepPreviousData,
  });
}
