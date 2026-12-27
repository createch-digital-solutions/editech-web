/**
 * GET /admin/overview (editech-api `admin-analytics.service.ts` getOverview): the admin home page's figures.
 * Trends compare the last 30 days with the 30 before, in percent.
 */
export interface AdminOverview {
  summary: {
    totalUsers: number;
    usersTrend: number;
    /** Published courses. */
    activeCourses: number;
    coursesTrend: number;
    /** Successful payments in the last 30 days, NGN. */
    monthlyRevenue: number;
    revenueTrend: number;
    pendingCourseReviews: number;
    pendingInstructors: number;
    pendingPayouts: number;
  };
  /** New sign-ups per month for the last 12 months, oldest first. */
  monthlySignups: { month: string; label: string; count: number }[];
  /** Up to 6 categories of published courses, by share of enrolments (or of courses, before any enrolments). */
  topCategories: { label: string; courseCount: number; enrolmentCount: number; percent: number }[];
}
