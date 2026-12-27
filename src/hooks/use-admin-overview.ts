'use client';

import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { AdminOverview } from '@/types/admin-overview';

/** GET /admin/overview: users, courses, revenue, what's waiting for an admin, sign-ups and top categories. */
export function useAdminOverview() {
  return useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: () => apiClient.get<AdminOverview>('/admin/overview'),
    staleTime: 30 * 1000,
  });
}
