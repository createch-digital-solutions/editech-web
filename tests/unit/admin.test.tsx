import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AdminOverviewPage from '@/app/(admin)/admin/page';
import CourseReviewPage from '@/app/(admin)/admin/courses/page';
import UserManagementPage from '@/app/(admin)/admin/users/page';
import { ApiClientError, apiClient } from '@/lib/api-client';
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

/** GET /admin/users and GET /health, answered from `everyone` the way the API filters. */
function mockApi() {
  vi.mocked(apiClient.get).mockImplementation(async (path: string, options?: { params?: Record<string, unknown> }) => {
    if (path === '/health') return { status: 'ok', services: { database: 'up' } };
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
  mockApi();
});

describe('Admin — platform overview', () => {
  it('shows the live API status, real user counts, and links pending actions to the pages that handle them', async () => {
    withQuery(<AdminOverviewPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Platform Overview' })).toBeInTheDocument();
    expect(await screen.findByText('All systems operational')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Course Reviews\s*5/ })).toHaveAttribute('href', '/admin/courses');
    expect(await screen.findByRole('link', { name: /Instructor Verif\.\s*2/ })).toHaveAttribute('href', '/admin/users?filter=pending');
    // The Total Users card: its value sits just above its label.
    expect(screen.getByText('Total Users').previousElementSibling).toHaveTextContent('5');
  });
});

describe('Admin — course review queue', () => {
  it('shows the first course, and approving it takes it out of the queue', () => {
    render(<CourseReviewPage />);
    expect(screen.getByRole('heading', { level: 2, name: 'Advanced TypeScript Patterns' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'All (5)' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(screen.getByRole('status')).toHaveTextContent('“Advanced TypeScript Patterns” approved');
    expect(screen.getByRole('button', { name: 'All (4)' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Flutter Mobile Dev' })).toBeInTheDocument();
  });

  it('filters to revised submissions and sends one back', () => {
    render(<CourseReviewPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Revised (2)' }));
    fireEvent.click(screen.getByRole('button', { name: /Data Viz with D3/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(screen.getByRole('status')).toHaveTextContent('“Data Viz with D3” sent back to the instructor');
    expect(screen.getByRole('button', { name: 'Revised (1)' })).toBeInTheDocument();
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
