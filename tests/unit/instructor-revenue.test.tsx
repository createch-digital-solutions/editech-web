import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import RevenuePage from '@/app/(instructor)/portal/(studio)/revenue/page';
import { apiClient } from '@/lib/api-client';
import type { RevenueDashboard } from '@/types/instructor-earnings';

vi.mock('@/lib/api-client', () => ({ apiClient: { get: vi.fn() } }));

const course = (id: string, title: string, earnings: number, enrolments: number) => ({
  courseId: id,
  title,
  slug: id,
  status: 'PUBLISHED' as const,
  price: 15000,
  isFree: false,
  enrolments,
  paidEnrolments: enrolments,
  completedEnrolments: 0,
  completionRate: 0,
  grossSales: earnings / 0.7,
  earnings,
});

const enrolment = (id: string, name: string, courseTitle: string, amountPaid: number) => ({
  id,
  enrolledAt: '2026-12-01T10:00:00.000Z',
  status: 'ACTIVE',
  progress: 0,
  amountPaid,
  learner: { id: `u-${id}`, name, avatarUrl: null },
  course: { id: 'c', title: courseTitle, slug: 'c' },
});

/** GET /instructor/revenue: both courses, or only React when filtered to it. */
function response(courseId?: string): RevenueDashboard {
  const react = course('react', 'React for Beginners', 70_000, 7);
  const node = course('node', 'Node.js Bootcamp', 35_000, 3);
  return {
    currency: 'NGN',
    summary: {
      totalEarnings: courseId ? 70_000 : 105_000,
      totalGrossSales: 150_000,
      platformFees: 45_000,
      availableBalance: 80_000,
      totalPaidOut: 20_000,
      pendingPayouts: 5_000,
      totalTransactions: 10,
      totalEnrolments: courseId ? 7 : 10,
    },
    earningsChart: [],
    courseBreakdown: courseId ? [react] : [react, node],
    recentEnrolments: courseId
      ? [enrolment('1', 'Ada Obi', 'React for Beginners', 15000)]
      : [enrolment('1', 'Ada Obi', 'React for Beginners', 15000), enrolment('2', 'Tunde Bello', 'Node.js Bootcamp', 0)],
  };
}

function renderPage() {
  vi.mocked(apiClient.get).mockImplementation(async (_path, options) => response((options as { params: { courseId?: string } }).params.courseId));
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RevenuePage />
    </QueryClientProvider>
  );
}

describe('SCRUM-39 — instructor revenue dashboard', () => {
  it('shows total earnings, the available balance and recent enrolments', async () => {
    renderPage();
    const totals = await screen.findByRole('region', { name: 'Totals' });
    expect(within(totals).getByText('₦105,000')).toBeInTheDocument();
    expect(within(totals).getByText('Available Balance')).toBeInTheDocument();
    expect(within(totals).getByText('₦80,000')).toBeInTheDocument();

    const recent = screen.getByRole('region', { name: 'Recent enrolments' });
    expect(within(recent).getByText('Ada Obi')).toBeInTheDocument();
    expect(within(recent).getByText('₦15,000')).toBeInTheDocument();
    expect(within(recent).getByText('Free')).toBeInTheDocument();
  });

  it('breaks earnings and enrolments down for one course when filtered', async () => {
    renderPage();
    await screen.findByRole('region', { name: 'Totals' });
    fireEvent.change(screen.getByRole('combobox', { name: 'Course' }), { target: { value: 'react' } });

    await waitFor(() => expect(apiClient.get).toHaveBeenCalledWith('/instructor/revenue', { params: { period: '12m', courseId: 'react' } }));
    const table = await screen.findByRole('table');
    await waitFor(() => expect(within(table).queryByText('Node.js Bootcamp')).not.toBeInTheDocument());
    expect(within(table).getByText('React for Beginners')).toBeInTheDocument();
    expect(within(table).getByText('7')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Totals' })).getByText('₦70,000')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Recent enrolments' })).queryByText('Tunde Bello')).not.toBeInTheDocument();
  });
});
