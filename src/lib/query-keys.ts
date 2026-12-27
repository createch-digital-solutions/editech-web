/**
 * Centralized React Query key factory.
 *
 * All query keys live here. When you need to invalidate a query, import
 * from this file rather than scattering magic strings across the codebase.
 *
 * Pattern: each domain has a root key function and specific key functions.
 * The root can be used to invalidate ALL queries in that domain:
 *   queryClient.invalidateQueries({ queryKey: queryKeys.courses._root() })
 *
 * @example
 * ```ts
 * // In a query hook
 * useQuery({ queryKey: queryKeys.courses.detail(id), ... })
 *
 * // In a mutation onSuccess
 * queryClient.invalidateQueries({ queryKey: queryKeys.courses.all() })
 * ```
 */

// --- Auth --------------------------------------------------------------------
import type { QaInboxFilter, QaInboxSort, QaListQuery } from '@/types/qa';

export const authKeys = {
  _root: () => ['auth'] as const,
  me: () => ['auth', 'me'] as const,
};

// --- Courses -----------------------------------------------------------------

export interface CourseFilters {
  page?: number;
  limit?: number;
  search?: string;
  level?: string;
  status?: string;
  instructorId?: string;
}

export const courseKeys = {
  _root: () => ['courses'] as const,
  all: (filters?: CourseFilters) => ['courses', 'list', filters ?? {}] as const,
  detail: (id: string) => ['courses', 'detail', id] as const,
  bySlug: (slug: string) => ['courses', 'slug', slug] as const,
  instructor: (instructorId: string) =>
    ['courses', 'instructor', instructorId] as const,
};

// --- Enrolments --------------------------------------------------------------

export const enrolmentKeys = {
  _root: () => ['enrolments'] as const,
  mine: () => ['enrolments', 'me'] as const,
  detail: (id: string) => ['enrolments', 'detail', id] as const,
  byCourse: (courseId: string) => ['enrolments', 'course', courseId] as const,
};

// --- Users (Admin) -----------------------------------------------------------

export interface UserFilters {
  page?: number;
  limit?: number;
  role?: string;
  status?: string;
}

export const userKeys = {
  _root: () => ['users'] as const,
  all: (filters?: UserFilters) => ['users', 'list', filters ?? {}] as const,
  detail: (id: string) => ['users', 'detail', id] as const,
};

// --- Instructor --------------------------------------------------------------

export const instructorKeys = {
  _root: () => ['instructor'] as const,
  revenue: (period: string, courseId = 'all') =>
    ['instructor', 'revenue', period, courseId] as const,
  analytics: (period: string) => ['instructor', 'analytics', period] as const,
  payouts: () => ['instructor', 'payouts'] as const,
  bankAccount: () => ['instructor', 'payouts', 'bank-account'] as const,
  banks: () => ['instructor', 'payouts', 'banks'] as const,
};

// --- Course Q&A --------------------------------------------------------------

export const qaKeys = {
  _root: () => ['qa'] as const,
  list: (courseId: string, query: Omit<QaListQuery, 'page' | 'limit'> = {}) =>
    ['qa', 'course', courseId, 'list', query] as const,
  detail: (questionId: string) => ['qa', 'question', questionId] as const,
  similar: (courseId: string, title: string) =>
    ['qa', 'course', courseId, 'similar', title] as const,
  inbox: (courseId: string, filter: QaInboxFilter, sort: QaInboxSort) =>
    ['qa', 'instructor', 'inbox', courseId, filter, sort] as const,
};

// --- Quizzes -----------------------------------------------------------------

export const quizKeys = {
  forLesson: (lessonId: string) => ['quiz', 'lesson', lessonId] as const,
  attempts: (quizId: string) => ['quiz', quizId, 'attempts'] as const,
};

// --- Subscriptions -----------------------------------------------------------

export const subscriptionKeys = {
  _root: () => ['subscription'] as const,
  plans: () => ['subscription', 'plans'] as const,
  mine: () => ['subscription', 'me'] as const,
  verify: (reference: string) => ['subscription', 'verify', reference] as const,
};

// --- Gamification ------------------------------------------------------------

export const gamificationKeys = {
  _root: () => ['gamification'] as const,
  summary: () => ['gamification', 'summary'] as const,
  badges: () => ['gamification', 'badges'] as const,
  history: () => ['gamification', 'xp-history'] as const,
};

// --- Certificates ------------------------------------------------------------

export const certificateKeys = {
  _root: () => ['certificates'] as const,
  mine: () => ['certificates', 'me'] as const,
  detail: (id: string) => ['certificates', 'detail', id] as const,
  verify: (uid: string) => ['certificates', 'verify', uid] as const,
};

// --- Convenience re-export ---------------------------------------------------

export const queryKeys = {
  auth: authKeys,
  courses: courseKeys,
  enrolments: enrolmentKeys,
  users: userKeys,
  instructor: instructorKeys,
  qa: qaKeys,
  quiz: quizKeys,
  subscription: subscriptionKeys,
  gamification: gamificationKeys,
  certificates: certificateKeys,
};
