import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PlatformAnalyticsPage from '@/app/(admin)/admin/analytics/page';
import { apiClient } from '@/lib/api-client';
import type { AdminAnalytics } from '@/types/admin-analytics';

vi.mock('@/lib/api-client', () => ({ apiClient: { get: vi.fn() } }));

/** GET /admin/analytics for a range; `scale` makes each range's figures different. */
const response = (scale: number): AdminAnalytics => ({
  period: '30d',
  range: { from: '2026-11-05T00:00:00.000Z', to: '2026-12-05T00:00:00.000Z' },
  summary: {
    totalRevenue: 100_000 * scale,
    platformFees: 30_000 * scale,
    instructorEarnings: 70_000 * scale,
    totalTransactions: 8 * scale,
    totalEnrolments: 40 * scale,
    newUsers: 25 * scale,
    activeLearners: 60 * scale,
    completedEnrolments: 10,
    completionRate: 25,
    conversionRate: 32,
    trends: { revenue: 12, enrolments: -5, newUsers: 20, activeLearners: 8 },
  },
  activitySeries: [
    { label: '4 Dec', activeLearners: 3, enrolments: 2, newUsers: 1, revenue: 15000 },
    { label: '5 Dec', activeLearners: 5, enrolments: 4, newUsers: 2, revenue: 0 },
  ],
  topCourses: [
    { id: 'a', title: 'React for Beginners', slug: 'react', category: 'Web Development', instructorName: 'Kofi Mensah', enrolments: 900, periodEnrolments: 30, revenue: 20_000, averageRating: 4.8 },
    { id: 'b', title: 'AI Engineering', slug: 'ai', category: 'AI & Machine Learning', instructorName: 'Amina Bello', enrolments: 400, periodEnrolments: 10, revenue: 80_000, averageRating: 5 },
  ],
  categoryBreakdown: [{ category: 'AI & Machine Learning', coursesCount: 2, enrolments: 400, revenue: 80_000, percent: 60 }],
});

function renderPage() {
  vi.mocked(apiClient.get).mockImplementation(async (_path, options) => {
    const period = (options as { params: { period: string } }).params.period;
    return response(period === '7d' ? 2 : 1);
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PlatformAnalyticsPage />
    </QueryClientProvider>
  );
}

describe('SCRUM-83 — admin analytics', () => {
  it('shows revenue, enrolments and active learners for the chosen range', async () => {
    renderPage();
    const figures = await screen.findByRole('region', { name: 'Figures for 30 days' });
    expect(apiClient.get).toHaveBeenCalledWith('/admin/analytics', { params: { period: '30d' } });
    expect(within(figures).getByText('₦100,000')).toBeInTheDocument();
    expect(within(figures).getByText('40')).toBeInTheDocument();
    expect(within(figures).getByText('60')).toBeInTheDocument();
    // Platform fees and instructor earnings, in the revenue breakdown.
    expect(screen.getByText('₦30,000')).toBeInTheDocument();
    expect(screen.getByText('₦70,000')).toBeInTheDocument();
  });

  it('ranks the top courses by enrolments or by revenue', async () => {
    renderPage();
    const table = await screen.findByRole('table');
    const firstCourse = () => within(table).getAllByRole('row')[1];
    expect(firstCourse()).toHaveTextContent('React for Beginners');
    fireEvent.click(screen.getByRole('button', { name: 'By revenue' }));
    expect(firstCourse()).toHaveTextContent('AI Engineering');
  });

  it('recalculates everything when another range is chosen', async () => {
    renderPage();
    await screen.findByRole('region', { name: 'Figures for 30 days' });
    fireEvent.click(screen.getByRole('button', { name: '7 days' }));
    await waitFor(() => expect(apiClient.get).toHaveBeenCalledWith('/admin/analytics', { params: { period: '7d' } }));
    const figures = await screen.findByRole('region', { name: 'Figures for 7 days' });
    await waitFor(() => expect(within(figures).getByText('₦200,000')).toBeInTheDocument());
    expect(within(figures).getByText('80')).toBeInTheDocument();
  });
});
