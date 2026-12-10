import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import WithdrawPage from '@/app/(instructor)/portal/(studio)/payouts/withdraw/page';
import { ApiClientError, apiClient } from '@/lib/api-client';
import type { PayoutBankAccount, PayoutHistory } from '@/types/instructor-earnings';

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-client')>();
  return { ...actual, apiClient: { get: vi.fn(), post: vi.fn() } };
});

const history: PayoutHistory = {
  currency: 'NGN',
  summary: { availableBalance: 75_000, totalPaidOut: 120_000, pendingPayouts: 0, hasLinkedBankAccount: true },
  items: [],
  pagination: { page: 1, limit: 100, total: 0, totalPages: 0 },
};

const gtb: PayoutBankAccount = {
  linked: true,
  account: { recipientCode: 'RCP_1', accountName: 'CHIDI EZE', bankName: 'Guaranty Trust Bank', bankCode: '058', accountNumberLast4: '6789', currency: 'NGN' },
};

function mockGets(bankAccount: PayoutBankAccount) {
  vi.mocked(apiClient.get).mockImplementation(async (path: string) => {
    if (path === '/instructor/payouts') return history;
    if (path === '/instructor/payouts/bank-account') return bankAccount;
    if (path === '/instructor/payouts/banks')
      return { banks: [{ name: 'Access Bank', code: '044', slug: 'access-bank' }, { name: 'Guaranty Trust Bank', code: '058', slug: 'guaranty-trust-bank' }] };
    throw new Error(`unexpected ${path}`);
  });
}

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <WithdrawPage />
    </QueryClientProvider>
  );

const submit = () => screen.getByRole('button', { name: /submit withdrawal request/i });

describe('Requesting a payout (SCRUM-39 / SCRUM-55)', () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
    vi.mocked(apiClient.post).mockReset();
  });

  it('sends the amount to the linked bank account and shows the request was sent', async () => {
    mockGets(gtb);
    vi.mocked(apiClient.post).mockResolvedValue({
      payout: { id: 'p1', amount: 50_000, status: 'PENDING', paystackTransferCode: null, requestedAt: '2026-12-08T10:00:00.000Z', paidAt: null },
      summary: { availableBalance: 25_000, pendingPayouts: 50_000, totalPaidOut: 120_000 },
      message: 'Withdrawal request submitted for admin review',
    });
    renderPage();

    expect(await screen.findByText('Guaranty Trust Bank')).toBeInTheDocument();
    expect(screen.getByText(/CHIDI EZE/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '₦50,000' }));
    fireEvent.click(submit());

    expect(await screen.findByRole('heading', { name: 'Withdrawal request sent' })).toBeInTheDocument();
    expect(apiClient.post).toHaveBeenCalledWith('/instructor/payouts', { amount: 50_000 });
    expect(screen.getByText('₦25,000')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /track this request/i })).toHaveAttribute('href', '/portal/payouts/pending');
  });

  it("won't send less than the minimum", async () => {
    mockGets(gtb);
    renderPage();
    await screen.findByText('Guaranty Trust Bank');
    fireEvent.change(screen.getByLabelText('Amount to Withdraw'), { target: { value: '5000' } });
    fireEvent.click(submit());
    expect(screen.getByRole('alert')).toHaveTextContent('The minimum withdrawal is ₦10,000');
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it('asks for a bank account first, checks it, then allows the request', async () => {
    mockGets({ linked: false, account: null });
    vi.mocked(apiClient.post).mockResolvedValueOnce({ ...gtb, message: 'Payout bank account verified and linked' });
    renderPage();

    expect(await screen.findByText(/add your bank account above/i)).toBeInTheDocument();
    expect(submit()).toBeDisabled();

    await waitFor(() => expect(screen.getByLabelText('Bank')).toBeEnabled());
    fireEvent.change(screen.getByLabelText('Bank'), { target: { value: '058' } });
    fireEvent.change(screen.getByLabelText('Account number'), { target: { value: '0123456789' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify and save' }));

    expect(await screen.findByText(/CHIDI EZE/)).toBeInTheDocument();
    expect(apiClient.post).toHaveBeenCalledWith('/instructor/payouts/bank-account', { bankCode: '058', accountNumber: '0123456789' });
    expect(submit()).toBeEnabled();
  });

  it('needs a full 10-digit account number before checking it', async () => {
    mockGets({ linked: false, account: null });
    renderPage();
    await waitFor(() => expect(screen.getByLabelText('Bank')).toBeEnabled());
    fireEvent.change(screen.getByLabelText('Bank'), { target: { value: '044' } });
    fireEvent.change(screen.getByLabelText('Account number'), { target: { value: '01234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify and save' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter your 10-digit account number.');
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it("says so when Paystack can't verify the account", async () => {
    mockGets({ linked: false, account: null });
    vi.mocked(apiClient.post).mockRejectedValue(new ApiClientError(400, 'Bad Request', { error: { code: 'INVALID_BANK_ACCOUNT', message: 'x' } }));
    renderPage();
    await waitFor(() => expect(screen.getByLabelText('Bank')).toBeEnabled());
    fireEvent.change(screen.getByLabelText('Bank'), { target: { value: '058' } });
    fireEvent.change(screen.getByLabelText('Account number'), { target: { value: '0123456789' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify and save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't verify that account");
  });

  it('explains when the balance changed before the request went through', async () => {
    mockGets(gtb);
    vi.mocked(apiClient.post).mockRejectedValue(new ApiClientError(422, 'Unprocessable Entity', { error: { code: 'INSUFFICIENT_BALANCE', message: 'x' } }));
    renderPage();
    await screen.findByText('Guaranty Trust Bank');
    fireEvent.click(submit());
    expect(await screen.findByRole('alert')).toHaveTextContent('That is more than your available balance now');
  });
});
