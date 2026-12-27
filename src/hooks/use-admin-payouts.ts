'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { AdminPayoutsQuery, AdminPayoutsResponse } from '@/types/admin-payouts';

const root = ['admin', 'payouts'] as const;

/**
 * GET /admin/payouts for a status, search and page. While another one loads, the last result stays
 * (marked `isPlaceholderData`) instead of the table going blank.
 */
export function useAdminPayouts(query: AdminPayoutsQuery) {
  const params = Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined && v !== '')) as Record<string, string | number>;
  return useQuery({
    queryKey: [...root, params],
    queryFn: () => apiClient.get<AdminPayoutsResponse>('/admin/payouts', { params }),
    staleTime: 30 * 1000,
    placeholderData: keepPreviousData,
  });
}

/**
 * The admin's decision on a payout request. Each refreshes the payout lists and the overview's count.
 * - approve: PATCH /admin/payouts/:id/approve — the API sends the money with Paystack (PENDING → PROCESSING → PAID).
 * - reject: PATCH /admin/payouts/:id/reject — the request fails and the amount goes back to the instructor's balance.
 */
export function useAdminPayoutActions() {
  const queryClient = useQueryClient();
  const refresh = () =>
    Promise.all([queryClient.invalidateQueries({ queryKey: root }), queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })]);

  const approve = useMutation({
    mutationFn: (id: string) => apiClient.patch(`/admin/payouts/${id}/approve`),
    onSettled: refresh,
  });
  const reject = useMutation({
    mutationFn: (id: string) => apiClient.patch(`/admin/payouts/${id}/reject`, {}),
    onSettled: refresh,
  });

  return { approve, reject };
}
