import type { AuthoringStatus } from './instructor';

/** Instructor earnings, payouts and analytics contracts (createch-api `src/modules/instructor`), mirrored locally. */

/** The `period` query of GET /instructor/revenue and /instructor/analytics. 12m and all are by month (YYYY-MM), the rest by day. */
export type EarningsPeriod = '7d' | '30d' | '90d' | '12m' | 'all';

export type PayoutStatusCode = 'PENDING' | 'PROCESSING' | 'PAID' | 'FAILED';

/**
 * GET /instructor/revenue (NGN). `summary` and `courseBreakdown` cover all time; only `earningsChart`
 * follows the period. availableBalance = all earnings − paid out − payouts pending or processing.
 */
export interface RevenueDashboard {
  currency: string;
  summary: {
    totalEarnings: number;
    totalGrossSales: number;
    platformFees: number;
    availableBalance: number;
    totalPaidOut: number;
    pendingPayouts: number;
    totalTransactions: number;
    totalEnrolments: number;
  };
  earningsChart: { date: string; earnings: number; grossSales: number; enrolments: number }[];
  courseBreakdown: {
    courseId: string;
    title: string;
    slug: string;
    status: AuthoringStatus;
    price: number;
    isFree: boolean;
    enrolments: number;
    paidEnrolments: number;
    completedEnrolments: number;
    completionRate: number;
    grossSales: number;
    earnings: number;
  }[];
  /** The 20 latest enrolments in the instructor's courses (or the filtered one), newest first. */
  recentEnrolments: {
    id: string;
    enrolledAt: string;
    status: string;
    /** 0–100. */
    progress: number;
    /** What they paid in NGN; 0 for a free course. */
    amountPaid: number;
    learner: { id: string; name: string; avatarUrl: string | null };
    course: { id: string; title: string; slug: string };
  }[];
}

/** GET /instructor/payouts (newest first, paged). */
export interface PayoutHistory {
  currency: string;
  summary: { availableBalance: number; totalPaidOut: number; pendingPayouts: number };
  items: { id: string; amount: number; status: PayoutStatusCode; paystackTransferCode: string | null; requestedAt: string; paidAt: string | null }[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

/** GET /instructor/analytics. Rates and progress are percentages. */
export interface AnalyticsDashboard {
  overview: {
    totalStudents: number;
    totalEnrolments: number;
    activeEnrolments: number;
    completedEnrolments: number;
    overallCompletionRate: number;
    averageProgress: number;
    totalEarnings: number;
    averageRating: number;
    totalReviews: number;
    totalCourses: number;
    publishedCourses: number;
  };
  enrolmentTrends: { date: string; newEnrolments: number; completions: number }[];
  earningsChart: { date: string; earnings: number }[];
  courseMetrics: {
    courseId: string;
    title: string;
    slug: string;
    status: AuthoringStatus;
    enrolments: number;
    completedEnrolments: number;
    completionRate: number;
    averageProgress: number;
    averageRating: number;
    reviewCount: number;
    earnings: number;
  }[];
}
