/** Admin course moderation contracts (createch-api `src/modules/admin/admin-courses.*`), mirrored locally. */

export type AdminCourseStatus = 'PENDING' | 'PUBLISHED' | 'REJECTED' | 'DRAFT';

export interface AdminCoursesQuery {
  /** PENDING (the review queue) by default. */
  status?: AdminCourseStatus | 'ALL';
  /** Course title, category, or the instructor's name or email. */
  search?: string;
  page?: number;
  /** 1–100; 20 by default. */
  limit?: number;
}

/** One quality check the API runs on a course (videos ready, curriculum complete, pricing, …). */
export interface AdminChecklistItem {
  label: string;
  ok: boolean;
}

export interface AdminCourseRecord {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  thumbnailUrl: string | null;
  category: string | null;
  level: string | null;
  /** Naira. */
  price: number;
  isFree: boolean;
  status: AdminCourseStatus;
  isFeatured: boolean;
  totalLessons: number;
  /** Minutes. */
  totalDuration: number;
  enrolmentCount: number;
  createdAt: string;
  /** When the course last changed: for a pending course, about when it was submitted. */
  updatedAt: string;
  publishedAt: string | null;
  instructor: { id: string; userId: string; name: string; email: string; avatarUrl: string | null; status: string };
  checklist: AdminChecklistItem[];
}

/** GET /admin/courses — most recently changed first, with counts per status across the platform. */
export interface AdminCoursesResponse {
  counts: { pending: number; published: number; rejected: number; draft: number; total: number };
  items: AdminCourseRecord[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}
