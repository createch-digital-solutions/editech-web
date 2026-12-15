'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { AdminCoursesQuery, AdminCoursesResponse } from '@/types/admin-courses';

const root = ['admin', 'courses'] as const;

/** GET /admin/courses for a status, search and page (the review queue by default). */
export function useAdminCourses(query: AdminCoursesQuery = {}) {
  const params = Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined && v !== '')) as Record<string, string | number>;
  return useQuery({
    queryKey: [...root, params],
    queryFn: () => apiClient.get<AdminCoursesResponse>('/admin/courses', { params }),
    staleTime: 30 * 1000,
    placeholderData: keepPreviousData,
  });
}

/**
 * The admin's decision on a submitted course. Each refreshes every course list and count afterwards.
 * - approve: PATCH /admin/courses/:id/approve (publishes it to the catalogue)
 * - reject: PATCH /admin/courses/:id/reject (sends it back to the instructor, with an optional reason)
 */
export function useAdminCourseActions() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: root });

  const approve = useMutation({
    mutationFn: (id: string) => apiClient.patch(`/admin/courses/${id}/approve`),
    onSettled: refresh,
  });
  const reject = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) => apiClient.patch(`/admin/courses/${id}/reject`, reason ? { reason } : {}),
    onSettled: refresh,
  });

  return { approve, reject };
}
