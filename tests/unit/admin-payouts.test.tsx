import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AdminPayoutsPage from '@/app/(admin)/admin/payouts/page';
import { ApiClientError, apiClient } from '@/lib/api-client';
import type { AdminPayoutRecord, AdminPayoutsResponse } from '@/types/admin-payouts';

let statusParam: string | null = null;
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(statusParam ? { status: statusParam } : {}) }));
vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-client')>();
  return { ...actual, apiClient: { get: vi.fn(), patch: vi.fn() } };
});

const payout = (id: string, name: string, amount: number, status: AdminPayoutRecord['status'], extra: Partial<AdminPayoutRecord> = {}, linked = true): AdminPayoutRecord => ({
  id,
  amount,
  status,
  paystackTransferCode: status === 'PAID' ? `TRF_${id}` : null,
  requestedAt: '2026-12-20T10:00:00.000Z',
  paidAt: status === 'PAID' ? '2026-12-21T10:00:00.000Z' : null,
  instructor: { id: `i-${id}`, userId: `u-${id}`, name, email: `${id}@example.com`, hasLinkedBankAccount: linked },
  ...extra,
});

let all: AdminPayoutRecord[] = [];

/** GET /admin/payouts, filtered and searched the way the API does. */
function mockApi() {
  vi.mocked(apiClient.get).mockImplementation(async (_path: string, options?: { params?: Record<string, unknown> }) => {
    const p = options?.params ?? {};
    const status = (p.status as string) ?? 'PENDING';
    const term = String(p.search ?? '').toLowerCase();
    const items = all.filter((r) => (status === 'ALL' || r.status === status) && (!term || `${r.instructor.name} ${r.instructor.email}`.toLowerCase().includes(term)));
    const count = (s: string) => all.filter((r) => r.status === s).length;
    const response: AdminPayoutsResponse = {
      counts: { pending: count('PENDING'), processing: count('PROCESSING'), paid: count('PAID'), failed: count('FAILED'), total: all.length },
      items,
      pagination: { page: 1, limit: 20, total: items.length, totalPages: 1 },
    };
    return response;
  });
}

const withQuery = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

beforeEach(() => {
  statusParam = null;
  all = [
    payout('p1', 'Kofi Mensah', 85_000, 'PENDING'),
    payout('p2', 'Amara Osei', 40_000, 'PENDING', {}, false),
    payout('p3', 'Chidi Eze', 120_000, 'PAID'),
  ];
  vi.mocked(apiClient.get).mockReset();
  vi.mocked(apiClient.patch).mockReset();
  mockApi();
});

describe('Admin — payout requests (GET /admin/payouts)', () => {
  it('lists the waiting requests first, with real counts on every filter', async () => {
    withQuery(<AdminPayoutsPage />);
    expect(await screen.findByText('Kofi Mensah')).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith('/admin/payouts', { params: { status: 'PENDING', page: 1, limit: 20 } });
    expect(screen.getByText('2 requests waiting for a decision')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Waiting\s*2/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Paid\s*1/ })).toBeInTheDocument();
    const row = screen.getByText('Kofi Mensah').closest('tr')!;
    expect(row).toHaveTextContent('₦85,000');
    expect(row).toHaveTextContent('20 Dec 2026');
    expect(row).toHaveTextContent('Linked');
    expect(screen.queryByText('Chidi Eze')).not.toBeInTheDocument();
  });

  it("won't approve a request whose instructor has no bank account linked", async () => {
    withQuery(<AdminPayoutsPage />);
    const row = (await screen.findByText('Amara Osei')).closest('tr')!;
    expect(row).toHaveTextContent('Not linked');
    expect(within(row).getByRole('button', { name: /Approve ₦40,000 for Amara Osei/ })).toBeDisabled();
    expect(within(row).getByRole('button', { name: /Reject ₦40,000 for Amara Osei/ })).toBeEnabled();
  });

  it('approves after a confirmation and refreshes the list', async () => {
    vi.mocked(apiClient.patch).mockImplementation(async () => {
      all = all.map((r) => (r.id === 'p1' ? { ...r, status: 'PROCESSING' } : r));
      return {};
    });
    withQuery(<AdminPayoutsPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Approve ₦85,000 for Kofi Mensah/ }));
    expect(screen.getByText(/Paystack transfers it to their linked bank account/)).toBeInTheDocument();
    expect(apiClient.patch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Approve and send' }));
    expect(await screen.findByRole('status')).toHaveTextContent('₦85,000 to Kofi Mensah is approved and being sent with Paystack.');
    expect(apiClient.patch).toHaveBeenCalledWith('/admin/payouts/p1/approve');
    await waitFor(() => expect(screen.queryByText('Kofi Mensah')).not.toBeInTheDocument());
    expect(screen.getByText('1 request waiting for a decision')).toBeInTheDocument();
  });

  it('rejects after a confirmation, saying the money goes back to the balance', async () => {
    vi.mocked(apiClient.patch).mockImplementation(async () => {
      all = all.map((r) => (r.id === 'p2' ? { ...r, status: 'FAILED' } : r));
      return {};
    });
    withQuery(<AdminPayoutsPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Reject ₦40,000 for Amara Osei/ }));
    expect(screen.getByText(/The amount goes back to their balance/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reject request' }));
    expect(await screen.findByRole('status')).toHaveTextContent("Amara Osei's request was rejected. ₦40,000 is back in their balance.");
    expect(apiClient.patch).toHaveBeenCalledWith('/admin/payouts/p2/reject', {});
  });

  it('can cancel a confirmation without doing anything', async () => {
    withQuery(<AdminPayoutsPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Approve ₦85,000 for Kofi Mensah/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('button', { name: 'Approve and send' })).not.toBeInTheDocument();
    expect(apiClient.patch).not.toHaveBeenCalled();
  });

  it("explains the API's errors in plain words", async () => {
    vi.mocked(apiClient.patch).mockRejectedValue(new ApiClientError(503, 'Unavailable', { success: false, error: { code: 'PAYSTACK_NOT_CONFIGURED', message: 'x' } }));
    withQuery(<AdminPayoutsPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Approve ₦85,000 for Kofi Mensah/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Approve and send' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("Paystack transfers aren't set up on the server yet, so payouts can't be sent.");
  });

  it('shows paid payouts with their date and transfer code, and no actions', async () => {
    withQuery(<AdminPayoutsPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Paid\s*1/ }));
    const row = (await screen.findByText('Chidi Eze')).closest('tr')!;
    expect(row).toHaveTextContent('Successful');
    expect(row).toHaveTextContent('Paid 21 Dec 2026');
    expect(row).toHaveTextContent('TRF_p3');
    expect(within(row).queryByRole('button')).not.toBeInTheDocument();
  });

  it('searches by instructor and says when nothing matches', async () => {
    withQuery(<AdminPayoutsPage />);
    await screen.findByText('Kofi Mensah');
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search payout requests' }), { target: { value: 'zainab' } });
    expect(await screen.findByText('No payout requests match “zainab”.', {}, { timeout: 2000 })).toBeInTheDocument();
  });

  it('opens on the filter named in the link', async () => {
    statusParam = 'paid';
    withQuery(<AdminPayoutsPage />);
    expect(await screen.findByText('Chidi Eze')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Paid\s*1/ })).toHaveAttribute('aria-pressed', 'true');
  });
});
