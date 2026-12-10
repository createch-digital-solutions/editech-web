import { apiClient } from '@/lib/api-client';
import type { PayoutBank, PayoutBankAccount, WithdrawalResult } from '@/types/instructor-earnings';

/** Bank account and withdrawal requests for instructors (instructor module, paid out through Paystack). */
export const instructorPayoutsApi = {
  /** GET /instructor/payouts/banks */
  banks: () => apiClient.get<{ banks: PayoutBank[] }>('/instructor/payouts/banks').then((r) => r.banks),
  /** GET /instructor/payouts/bank-account — `{ linked: false, account: null }` until one is linked. */
  bankAccount: () => apiClient.get<PayoutBankAccount>('/instructor/payouts/bank-account'),
  /** POST /instructor/payouts/bank-account — Paystack checks the account and returns the name on it. */
  linkBankAccount: (bankCode: string, accountNumber: string) =>
    apiClient.post<PayoutBankAccount>('/instructor/payouts/bank-account', { bankCode, accountNumber }),
  /** POST /instructor/payouts — at least ₦10,000 and no more than the available balance; an admin reviews it. */
  requestWithdrawal: (amount: number) => apiClient.post<WithdrawalResult>('/instructor/payouts', { amount }),
};
