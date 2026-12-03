import type { AuthoringStatus } from '@/types/instructor';
import type { PayoutHistory, PayoutStatusCode } from '@/types/instructor-earnings';

/**
 * Formatting helpers for the instructor studio (dashboard, revenue, payouts). The figures themselves
 * come from GET /instructor/revenue, /instructor/payouts and /instructor/analytics (see
 * use-instructor-data.ts).
 */

/** Instructor's share of every sale; the platform keeps the rest. */
export const INSTRUCTOR_SHARE = 0.7;
export const MIN_WITHDRAWAL = 10_000;

export type StudioCourseStatus = 'Live' | 'Draft' | 'In Review' | 'Rejected';

export const COURSE_STATUS: Record<AuthoringStatus, StudioCourseStatus> = {
  PUBLISHED: 'Live',
  DRAFT: 'Draft',
  PENDING: 'In Review',
  REJECTED: 'Rejected',
};

export type PayoutStatus = 'Successful' | 'Processing' | 'Failed' | 'Pending';

export const PAYOUT_STATUS: Record<PayoutStatusCode, PayoutStatus> = {
  PAID: 'Successful',
  PROCESSING: 'Processing',
  FAILED: 'Failed',
  PENDING: 'Pending',
};

export interface Payout {
  id: string;
  reference: string;
  /** When it was requested (ISO). */
  date: string;
  amount: number;
  status: PayoutStatus;
}

/** The API's payouts, with a short reference for each: Paystack's transfer code, or one made from the id. */
export const toPayouts = (history: PayoutHistory | undefined): Payout[] =>
  (history?.items ?? []).map((p) => ({
    id: p.id,
    reference: p.paystackTransferCode ?? `PAY-${p.id.replace(/-/g, '').slice(-8).toUpperCase()}`,
    date: p.requestedAt,
    amount: p.amount,
    status: PAYOUT_STATUS[p.status] ?? 'Pending',
  }));

/** "₦1,470,000". */
export const naira = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`;

export const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

/** The last 12 month initials, ending with this month ("N D J … O"). */
export function monthLabels(now = new Date()) {
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
    return { short: d.toLocaleString('en-GB', { month: 'narrow' }), long: d.toLocaleString('en-GB', { month: 'long', year: 'numeric' }) };
  });
}

/**
 * A by-month chart from the API ({ date: "2026-07", … }) as 12 values, oldest first and ending with this
 * month, to line up with monthLabels(); months with nothing are 0.
 */
export function last12Months<T extends { date: string }>(points: T[], value: (p: T) => number, now = new Date()) {
  const byMonth = new Map(points.map((p) => [p.date.slice(0, 7), value(p)]));
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(now.getFullYear(), now.getMonth() - 11 + i, 1));
    return byMonth.get(d.toISOString().slice(0, 7)) ?? 0;
  });
}

/** Percentage change, rounded; null when there is nothing to compare with. */
export function percentChange(now: number, before: number) {
  return before > 0 ? Math.round(((now - before) / before) * 100) : null;
}

/** "Jul 20, 2026", from a date ("2026-07-20") or a full timestamp. */
export const formatDate = (iso: string) =>
  new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T00:00:00` : iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
