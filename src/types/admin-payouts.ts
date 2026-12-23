/** Admin payout requests (editech-api `admin-payouts.service.ts`, SCRUM-57). */

import type { PayoutStatusCode } from '@/types/instructor-earnings';

/** The `status` filter of GET /admin/payouts (default PENDING). */
export type AdminPayoutFilter = PayoutStatusCode | 'ALL';

export interface AdminPayoutsQuery {
  status?: AdminPayoutFilter;
  /** Instructor name, email or Paystack transfer code. */
  search?: string;
  page?: number;
  /** At most 100. */
  limit?: number;
}

export interface AdminPayoutRecord {
  id: string;
  /** NGN. */
  amount: number;
  status: PayoutStatusCode;
  paystackTransferCode: string | null;
  requestedAt: string;
  paidAt: string | null;
  instructor: {
    id: string;
    userId: string;
    name: string;
    email: string;
    /** Without a linked bank account the API can't send the money, so approving fails. */
    hasLinkedBankAccount: boolean;
  };
}

/** GET /admin/payouts: the page of requests, with counts per status across all requests. */
export interface AdminPayoutsResponse {
  counts: { pending: number; processing: number; paid: number; failed: number; total: number };
  items: AdminPayoutRecord[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}
