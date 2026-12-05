'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { AdminUsersQuery, AdminUsersResponse } from '@/types/admin-users';

const root = ['admin', 'users'] as const;

/**
 * GET /admin/users for a filter, search and page. While another one loads, the last result stays
 * (marked `isPlaceholderData`) instead of the table going blank.
 */
export function useAdminUsers(query: AdminUsersQuery) {
  const params = Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined && v !== '')) as Record<string, string | number>;
  return useQuery({
    queryKey: [...root, params],
    queryFn: () => apiClient.get<AdminUsersResponse>('/admin/users', { params }),
    staleTime: 30 * 1000,
    placeholderData: keepPreviousData,
  });
}

/**
 * The admin's actions on an account. Each refreshes every user list and count afterwards.
 * - suspend / reactivate: PATCH /admin/users/:id/status
 * - approve / reject an instructor application: PATCH /admin/instructors/:id/approve | reject
 */
export function useAdminUserActions() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: root });

  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'SUSPENDED' }) => apiClient.patch(`/admin/users/${id}/status`, { status }),
    onSettled: refresh,
  });
  const approve = useMutation({
    mutationFn: (id: string) => apiClient.patch(`/admin/instructors/${id}/approve`),
    onSettled: refresh,
  });
  const reject = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) => apiClient.patch(`/admin/instructors/${id}/reject`, reason ? { reason } : {}),
    onSettled: refresh,
  });

  return { setStatus, approve, reject };
}
