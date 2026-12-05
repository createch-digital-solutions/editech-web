/** Admin user management contracts (createch-api `src/modules/admin/admin-users.*`), mirrored locally. */

export type AdminUserRole = 'LEARNER' | 'INSTRUCTOR' | 'ADMIN';

/** The `status` filter of GET /admin/users. PENDING is instructors waiting for approval. */
export type AdminUserStatusFilter = 'ACTIVE' | 'SUSPENDED' | 'PENDING';

export interface AdminUsersQuery {
  role?: AdminUserRole;
  status?: AdminUserStatusFilter;
  search?: string;
  page?: number;
  /** 1–100; 20 by default. */
  limit?: number;
}

export interface AdminUserRecord {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  role: AdminUserRole;
  /** The account itself: ACTIVE, PENDING, SUSPENDED. */
  status: string;
  /** The instructor application: PENDING, APPROVED, SUSPENDED (rejected), or null for non-instructors. */
  instructorStatus: string | null;
  /** What to show: SUSPENDED, PENDING (instructor awaiting approval) or ACTIVE. */
  displayStatus: AdminUserStatusFilter;
  createdAt: string;
  enrolmentsCount: number;
  coursesCount: number;
  expertise: string[];
  bio: string | null;
}

/** GET /admin/users — newest first, with totals across the whole platform (not just this filter). */
export interface AdminUsersResponse {
  counts: { total: number; learners: number; instructors: number; admins: number; suspended: number; pendingInstructors: number };
  items: AdminUserRecord[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}
