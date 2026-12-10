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
  summary: { availableBalance: number; totalPaidOut: number; pendingPayouts: number; hasLinkedBankAccount?: boolean };
  items: PayoutItem[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface PayoutItem {
  id: string;
  amount: number;
  status: PayoutStatusCode;
  paystackTransferCode: string | null;
  requestedAt: string;
  paidAt: string | null;
}

/** GET /instructor/payouts/banks — Nigerian banks Paystack can pay into, A–Z. */
export interface PayoutBank {
  name: string;
  code: string;
  slug: string;
}

/** GET or POST /instructor/payouts/bank-account. Only the last 4 digits of the account number are sent back. */
export interface PayoutBankAccount {
  linked: boolean;
  account: {
    recipientCode: string;
    accountName: string;
    bankName: string;
    bankCode: string;
    accountNumberLast4: string;
    currency: string;
  } | null;
  message?: string;
}

/** POST /instructor/payouts — the new request (PENDING, waiting for admin review) and the updated balance. */
export interface WithdrawalResult {
  payout: PayoutItem;
  summary: { availableBalance: number; pendingPayouts: number; totalPaidOut: number };
  message: string;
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
