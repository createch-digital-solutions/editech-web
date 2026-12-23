import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AdminOverviewPage from '@/app/(admin)/admin/page';
import CourseReviewPage from '@/app/(admin)/admin/courses/page';
import UserManagementPage from '@/app/(admin)/admin/users/page';
import { ApiClientError, apiClient } from '@/lib/api-client';
import type { AdminCourseRecord, AdminCoursesResponse } from '@/types/admin-courses';
import type { AdminOverview } from '@/types/admin-overview';
import type { AdminUserRecord, AdminUsersResponse } from '@/types/admin-users';

let filter: string | null = null;
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(filter ? { filter } : {}) }));
vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-client')>();
  return { ...actual, apiClient: { get: vi.fn(), patch: vi.fn() } };
});
vi.mock('@/hooks/auth/use-current-user', () => ({ useCurrentUser: () => ({ user: { id: 'me' } }) }));

// jsdom has no matchMedia; the review queue asks it whether to scroll to the details. Desktop: no scroll.
window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia;

const person = (id: string, name: string, role: AdminUserRecord['role'], displayStatus: AdminUserRecord['displayStatus']): AdminUserRecord => ({
  id,
  name,
  email: `${id}@example.com`,
  avatarUrl: null,
  role,
  status: displayStatus === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE',
  instructorStatus: role === 'INSTRUCTOR' ? (displayStatus === 'PENDING' ? 'PENDING' : 'APPROVED') : null,
  displayStatus,
  createdAt: '2026-11-15T10:00:00.000Z',
  enrolmentsCount: 2,
  coursesCount: 0,
  expertise: role === 'INSTRUCTOR' ? ['Mobile Development'] : [],
  bio: role === 'INSTRUCTOR' ? 'Flutter developer with 5 shipped apps.' : null,
});

const everyone = [
  person('me', 'Tunde Bakare', 'ADMIN', 'ACTIVE'),
  person('kofi', 'Kofi Mensah', 'INSTRUCTOR', 'ACTIVE'),
  person('bola', 'Bola James', 'INSTRUCTOR', 'PENDING'),
  person('zainab', 'Zainab Musa', 'INSTRUCTOR', 'PENDING'),
  person('ngozi', 'Ngozi Adeyemi', 'LEARNER', 'ACTIVE'),
];

const course = (id: string, title: string, instructor: string, extra: Partial<AdminCourseRecord> = {}): AdminCourseRecord => ({
  id,
  title,
  slug: id,
  description: `All about ${title}.`,
  thumbnailUrl: null,
  category: 'Web Development',
  level: 'BEGINNER',
  price: 25_000,
  isFree: false,
  status: 'PENDING',
  isFeatured: false,
  totalLessons: 24,
  totalDuration: 510,
  enrolmentCount: 0,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
  publishedAt: null,
  instructor: { id: `i-${id}`, userId: `u-${id}`, name: instructor, email: `${id}@example.com`, avatarUrl: null, status: 'APPROVED' },
  checklist: [
    { label: 'Video quality (720p+)', ok: true },
    { label: 'Quiz questions', ok: false },
  ],
  ...extra,
});

let pending: AdminCourseRecord[] = [];

/** GET /admin/overview, shaped like the API's getOverview. */
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
let overview: AdminOverview | Error;
const OVERVIEW: AdminOverview = {
  summary: { totalUsers: 1_284, usersTrend: 12, activeCourses: 8, coursesTrend: -20, monthlyRevenue: 250_000, revenueTrend: 40, pendingCourseReviews: 2, pendingInstructors: 3, pendingPayouts: 4 },
  monthlySignups: months.map((label, i) => ({ month: `2026-${String(i + 1).padStart(2, '0')}`, label, count: i * 10 })),
  topCategories: [
    { label: 'Web Development', courseCount: 4, enrolmentCount: 60, percent: 60 },
    { label: 'UI/UX Design', courseCount: 2, enrolmentCount: 40, percent: 40 },
  ],
};

/** GET /admin/overview, /admin/users, /admin/courses and /health, answered the way the API filters. */
function mockApi() {
  vi.mocked(apiClient.get).mockImplementation(async (path: string, options?: { params?: Record<string, unknown> }) => {
    if (path === '/health') return { status: 'ok', services: { database: 'up' } };
    if (path === '/admin/overview') {
      if (overview instanceof Error) throw overview;
      return overview;
    }
    if (path === '/admin/courses') {
      const response: AdminCoursesResponse = {
        counts: { pending: pending.length, published: 3, rejected: 0, draft: 1, total: pending.length + 4 },
        items: pending,
        pagination: { page: 1, limit: 100, total: pending.length, totalPages: 1 },
      };
      return response;
    }
    const p = options?.params ?? {};
    const items = everyone.filter(
      (u) =>
        (!p.role || u.role === p.role) &&
        (!p.status || u.displayStatus === p.status) &&
        (!p.search || `${u.name} ${u.email}`.toLowerCase().includes(String(p.search).toLowerCase()))
    );
    const response: AdminUsersResponse = {
      counts: { total: everyone.length, learners: 1, instructors: 3, admins: 1, suspended: 0, pendingInstructors: everyone.filter((u) => u.displayStatus === 'PENDING').length },
      items,
      pagination: { page: 1, limit: 20, total: items.length, totalPages: 1 },
    };
    return response;
  });
}

const withQuery = (ui: React.ReactNode) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

beforeEach(() => {
  vi.mocked(apiClient.get).mockReset();
  vi.mocked(apiClient.patch).mockReset();
  pending = [
    course('ts', 'Advanced TypeScript Patterns', 'Amara Osei'),
    course('flutter', 'Flutter Mobile Dev', 'Bola James', { isFree: true, price: 0 }),
  ];
  overview = OVERVIEW;
  mockApi();
});

describe('Admin — platform overview (GET /admin/overview)', () => {
  it('shows the live API status and the real figures with their trends', async () => {
    withQuery(<AdminOverviewPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Platform Overview' })).toBeInTheDocument();
    expect(await screen.findByText('All systems operational')).toBeInTheDocument();
    // Each card's value sits just above its label.
    await waitFor(() => expect(screen.getByText('Total Users').previousElementSibling).toHaveTextContent('1,284'));
    expect(screen.getByText('Active Courses').previousElementSibling).toHaveTextContent('8');
    expect(screen.getByText('Monthly Revenue').previousElementSibling).toHaveTextContent('₦250,000');
    expect(screen.getByText('Pending Reviews').previousElementSibling).toHaveTextContent('2');
    expect(screen.getByText(/12%/)).toBeInTheDocument();
    expect(screen.getByText(/20%/)).toBeInTheDocument();
    expect(screen.queryByText(/Sample data/)).not.toBeInTheDocument();
  });

  it('lists what is waiting for an admin, linking to the pages that handle it', async () => {
    withQuery(<AdminOverviewPage />);
    expect(await screen.findByRole('link', { name: /Course Reviews\s*2/ })).toHaveAttribute('href', '/admin/courses');
    expect(screen.getByRole('link', { name: /Instructor Verif\.\s*3/ })).toHaveAttribute('href', '/admin/users?filter=pending');
    expect(screen.getByRole('link', { name: /Payout Requests\s*4/ })).toHaveAttribute('href', '/admin/payouts');
    expect(screen.queryByText('User Reports')).not.toBeInTheDocument();
  });

  it('charts the sign-ups per month and the top categories from the API', async () => {
    withQuery(<AdminOverviewPage />);
    expect(await screen.findByRole('listitem', { name: 'Dec: 110 sign-ups' })).toBeInTheDocument();
    expect(screen.getByRole('listitem', { name: 'Jan: 0 sign-ups' })).toBeInTheDocument();
    expect(screen.getByRole('meter', { name: 'Web Development' })).toHaveAttribute('aria-valuenow', '60');
    expect(screen.getByRole('meter', { name: 'UI/UX Design' })).toHaveAttribute('aria-valuenow', '40');
  });

  it('says when there are no published courses to rank', async () => {
    overview = { ...OVERVIEW, topCategories: [] };
    withQuery(<AdminOverviewPage />);
    expect(await screen.findByText('No published courses yet.')).toBeInTheDocument();
  });

  it('offers to try again when the figures fail to load', async () => {
    overview = new ApiClientError(500, 'Server error', { success: false, error: { code: 'INTERNAL', message: 'x' } });
    withQuery(<AdminOverviewPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent("The figures couldn't be loaded.");
    overview = OVERVIEW;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByText('Total Users').previousElementSibling).toHaveTextContent('1,284'));
  });
});

describe('Admin — course review queue (GET /admin/courses)', () => {
  it('lists the courses waiting for review with the API checklist, and approving one publishes it and moves to the next', async () => {
    withQuery(<CourseReviewPage />);
    expect(await screen.findByRole('heading', { level: 2, name: 'Advanced TypeScript Patterns' })).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith('/admin/courses', { params: { status: 'PENDING', limit: 100 } });
    expect(screen.getByText('2 courses waiting for review')).toBeInTheDocument();
    expect(screen.getByText(/Amara Osei · 24 lessons · 8h 30m · ₦25,000 · Submitted 2h ago/)).toBeInTheDocument();
    expect(screen.getByText('(needs attention)').closest('li')).toHaveTextContent('Quiz questions');

    vi.mocked(apiClient.patch).mockImplementation(async (path: string) => {
      pending = pending.filter((c) => !path.includes(`/${c.id}/`));
      return {};
    });
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(apiClient.patch).toHaveBeenCalledWith('/admin/courses/ts/approve'));
    expect(await screen.findByRole('status')).toHaveTextContent('“Advanced TypeScript Patterns” is approved and now live in the catalogue.');
    expect(await screen.findByRole('heading', { level: 2, name: 'Flutter Mobile Dev' })).toBeInTheDocument();
    expect(screen.getByText('1 course waiting for review')).toBeInTheDocument();
  });

  it('sends a course back to the instructor with a reason, after confirming', async () => {
    withQuery(<CourseReviewPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Flutter Mobile Dev/ }));
    expect(screen.getByText(/Bola James · 24 lessons · 8h 30m · Free/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Lesson 3 has no video.' } });
    vi.mocked(apiClient.patch).mockResolvedValue({});
    fireEvent.click(screen.getByRole('button', { name: 'Send back to instructor' }));
    await waitFor(() => expect(apiClient.patch).toHaveBeenCalledWith('/admin/courses/flutter/reject', { reason: 'Lesson 3 has no video.' }));
    expect(await screen.findByRole('status')).toHaveTextContent('“Flutter Mobile Dev” was sent back to the instructor.');
  });

  it("says plainly when a decision doesn't go through", async () => {
    withQuery(<CourseReviewPage />);
    await screen.findByRole('heading', { level: 2, name: 'Advanced TypeScript Patterns' });
    vi.mocked(apiClient.patch).mockRejectedValue(new ApiClientError(404, '', { success: false, error: { code: 'COURSE_NOT_FOUND', message: 'x' } }));
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That course no longer exists.');
  });

  it('shows "All caught up" when nothing is waiting', async () => {
    pending = [];
    withQuery(<CourseReviewPage />);
    expect(await screen.findByText('All caught up')).toBeInTheDocument();
    expect(screen.getByText('Nothing waiting')).toBeInTheDocument();
  });
});

describe('Admin — user management (GET /admin/users)', () => {
  it('opens on instructors awaiting approval from ?filter=pending and approves one', async () => {
    filter = 'pending';
    withQuery(<UserManagementPage />);
    expect(await screen.findByRole('rowheader', { name: /Bola James/ })).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith('/admin/users', { params: { status: 'PENDING', page: 1, limit: 20 } });
    expect(screen.getAllByRole('rowheader')).toHaveLength(2); // Bola + Zainab
    expect(screen.getByRole('button', { name: /Awaiting Approval\s*2/ })).toHaveAttribute('aria-pressed', 'true');

    vi.mocked(apiClient.patch).mockResolvedValue({});
    fireEvent.click(screen.getByRole('button', { name: 'Approve Bola James' }));
    await waitFor(() => expect(apiClient.patch).toHaveBeenCalledWith('/admin/instructors/bola/approve'));
    expect(await screen.findByRole('status')).toHaveTextContent('Bola James is approved');
    filter = null;
  });

  it('rejects an application with a reason, after confirming', async () => {
    filter = 'pending';
    withQuery(<UserManagementPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Reject Zainab Musa' }));
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Please add more about your teaching.' } });
    vi.mocked(apiClient.patch).mockResolvedValue({});
    fireEvent.click(screen.getByRole('button', { name: 'Reject application' }));
    await waitFor(() => expect(apiClient.patch).toHaveBeenCalledWith('/admin/instructors/zainab/reject', { reason: 'Please add more about your teaching.' }));
    filter = null;
  });

  it('searches by name or email and suspends a user after confirming, but never offers to suspend yourself', async () => {
    withQuery(<UserManagementPage />);
    expect(await screen.findByRole('rowheader', { name: /Tunde Bakare/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Suspend Tunde Bakare' })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Search users'), { target: { value: 'kofi@' } });
    await waitFor(() => expect(apiClient.get).toHaveBeenCalledWith('/admin/users', { params: { search: 'kofi@', page: 1, limit: 20 } }));
    await waitFor(() => expect(screen.getAllByRole('rowheader')).toHaveLength(1));

    fireEvent.click(screen.getByRole('button', { name: 'Suspend Kofi Mensah' }));
    vi.mocked(apiClient.patch).mockResolvedValue({});
    fireEvent.click(screen.getByRole('button', { name: 'Suspend account' }));
    await waitFor(() => expect(apiClient.patch).toHaveBeenCalledWith('/admin/users/kofi/status', { status: 'SUSPENDED' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Kofi Mensah is suspended.');
  });

  it("says plainly when an action doesn't go through", async () => {
    withQuery(<UserManagementPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Suspend Kofi Mensah' }));
    vi.mocked(apiClient.patch).mockRejectedValue(new ApiClientError(400, '', { success: false, error: { code: 'CANNOT_SUSPEND_SELF', message: 'x' } }));
    fireEvent.click(screen.getByRole('button', { name: 'Suspend account' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("You can't suspend your own account.");
  });
});
