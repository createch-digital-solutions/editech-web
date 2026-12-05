import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import InstructorDashboardPage from '@/app/(instructor)/portal/(studio)/page';

vi.mock('@clerk/nextjs', () => ({ useUser: () => ({ user: { firstName: 'Kofi' } }) }));



vi.mock('@/lib/api-client', () => {
  const month = new Date().toISOString().slice(0, 7);
  return {
  apiClient: {
    get: vi.fn().mockResolvedValue({
      overview: {
        totalStudents: 42,
        totalEnrolments: 50,
        activeEnrolments: 30,
        completedEnrolments: 20,
        overallCompletionRate: 40,
        averageProgress: 55,
        totalEarnings: 210000,
        averageRating: 4.8,
        totalReviews: 12,
        totalCourses: 2,
        publishedCourses: 1,
      },
      enrolmentTrends: [{ date: month, newEnrolments: 5, completions: 2 }],
      earningsChart: [{ date: month, earnings: 70000 }],
      courseMetrics: [
        { courseId: 'c1', title: 'React for Beginners', slug: 'react', status: 'PUBLISHED', enrolments: 42, completedEnrolments: 20, completionRate: 48, averageProgress: 60, averageRating: 4.8, reviewCount: 12, earnings: 210000 },
        { courseId: 'c2', title: 'Advanced Hooks', slug: 'hooks', status: 'DRAFT', enrolments: 0, completedEnrolments: 0, completionRate: 0, averageProgress: 0, averageRating: 0, reviewCount: 0, earnings: 0 },
      ],
    }),
  },
  };
});

describe('Instructor Route Group — Dashboard', () => {
  it('renders the greeting, stats and course list from GET /instructor/analytics', async () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <InstructorDashboardPage />
      </QueryClientProvider>
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Kofi');
    expect(await screen.findByText('Total Students')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'My Courses' })).toBeInTheDocument();
    expect(screen.getByText('React for Beginners')).toBeInTheDocument();
    expect(screen.getByText('Draft')).toBeInTheDocument();
    // Enrolment trends: this month's 5 new enrolments in the 12-month chart.
    expect(screen.getByRole('heading', { name: /new enrolments · last 12 months/i })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'New enrolments per month' })).toBeInTheDocument();
    expect(screen.getByText('5 total')).toBeInTheDocument();
    // Completion rate per course, for courses with students.
    expect(screen.getByRole('meter', { name: 'React for Beginners completion rate' })).toHaveAttribute('aria-valuenow', '48');
    expect(screen.queryByRole('meter', { name: 'Advanced Hooks completion rate' })).not.toBeInTheDocument();
  });
});
