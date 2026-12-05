/** Admin analytics contracts (createch-api `src/modules/admin/admin-analytics.*`), mirrored locally. */

/** The `period` query of GET /admin/analytics. Today is by hour, 7 and 30 days by day, longer ranges by week. */
export type AdminAnalyticsPeriod = 'today' | '7d' | '30d' | '90d' | '1y' | 'all';

/**
 * GET /admin/analytics?period= — platform figures for the range (NGN). `trends` compare each figure with
 * the range just before, as whole percentages. Active learners are those who enrolled, watched a lesson
 * or took a quiz in the range.
 */
export interface AdminAnalytics {
  period: string;
  range: { from: string; to: string };
  summary: {
    totalRevenue: number;
    platformFees: number;
    instructorEarnings: number;
    totalTransactions: number;
    totalEnrolments: number;
    newUsers: number;
    activeLearners: number;
    completedEnrolments: number;
    completionRate: number;
    conversionRate: number;
    trends: { revenue: number; enrolments: number; newUsers: number; activeLearners: number };
  };
  /** One point per hour, day or week across the range (at most 60). */
  activitySeries: { label: string; activeLearners: number; enrolments: number; newUsers: number; revenue: number }[];
  /** Up to 10 published courses, busiest in the range first; `enrolments` is all-time, `periodEnrolments` in the range. */
  topCourses: {
    id: string;
    title: string;
    slug: string;
    category: string;
    instructorName: string;
    enrolments: number;
    periodEnrolments: number;
    revenue: number;
    averageRating: number;
  }[];
  /** Published courses by category: course count and enrolments are all-time, revenue is in the range. */
  categoryBreakdown: { category: string; coursesCount: number; enrolments: number; revenue: number; percent: number }[];
}
