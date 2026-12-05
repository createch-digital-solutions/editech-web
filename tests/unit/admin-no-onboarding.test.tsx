import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, renderHook, screen } from '@testing-library/react';
import LearnerLayout from '@/app/(learner)/layout';
import InstructorLayout from '@/app/(instructor)/layout';
import { usePostAuthDestination } from '@/hooks/auth/use-post-auth-destination';
import { apiClient } from '@/lib/api-client';

const replace = vi.fn();
let pathname = '/dashboard';
/** The account as the API has it (GET /auth/me). */
let dbUser: { role: string; profileStatus: string } | null = null;
/** The role in Clerk (session claims and public metadata). */
let clerkRole: string | undefined;

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace, push: vi.fn() }), usePathname: () => pathname }));
vi.mock('@/hooks/auth/use-current-user', () => ({
  useCurrentUser: () => ({ user: dbUser, isLoading: false, isSignedIn: true, accountBlocked: null }),
}));
vi.mock('@/components/auth/account-loading', () => ({ AccountLoading: () => <p>Loading your account</p> }));

/** A session token whose payload carries the role and an ACTIVE status. */
const token = () => `x.${btoa(JSON.stringify({ role: clerkRole, status: 'ACTIVE' }))}.y`;
vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({ user: { publicMetadata: { role: clerkRole } }, isLoaded: true, isSignedIn: true }),
  useClerk: () => ({ session: { getToken: async () => token() }, user: { id: 'user_1', publicMetadata: { role: clerkRole } } }),
}));

vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-client')>();
  return { ...actual, apiClient: { ...actual.apiClient, get: vi.fn(), post: vi.fn() } };
});

const page = (path: string, Layout: typeof LearnerLayout) => {
  pathname = path;
  render(
    <Layout>
      <p>The page</p>
    </Layout>
  );
};

describe('Admins never go through onboarding', () => {
  beforeEach(() => {
    replace.mockReset();
    vi.mocked(apiClient.get).mockReset();
  });

  it('sends an admin to the admin portal after sign-in, even when the API thinks their profile is unfinished', async () => {
    clerkRole = 'ADMIN';
    vi.mocked(apiClient.get).mockResolvedValue({ role: 'LEARNER', profileStatus: 'PENDING_ONBOARDING' });
    const { result } = renderHook(() => usePostAuthDestination());
    expect(await result.current()).toBe('/admin');
  });

  it('still sends a learner with an unfinished profile to onboarding after sign-in', async () => {
    clerkRole = 'LEARNER';
    vi.mocked(apiClient.get).mockResolvedValue({ role: 'LEARNER', profileStatus: 'PENDING_ONBOARDING' });
    const { result } = renderHook(() => usePostAuthDestination());
    expect(await result.current()).toBe('/onboarding');
  });

  it('sends an admin from learner onboarding to the admin portal, whichever record says admin', () => {
    clerkRole = 'ADMIN';
    dbUser = { role: 'LEARNER', profileStatus: 'PENDING_ONBOARDING' };
    page('/onboarding', LearnerLayout);
    expect(replace).toHaveBeenCalledWith('/admin');
    expect(replace).not.toHaveBeenCalledWith('/onboarding');
  });

  it('lets an admin open other learner pages without an onboarding detour', () => {
    clerkRole = 'ADMIN';
    dbUser = { role: 'LEARNER', profileStatus: 'PENDING_ONBOARDING' };
    page('/learn/react-for-beginners', LearnerLayout);
    expect(replace).not.toHaveBeenCalled();
    expect(screen.getByText('The page')).toBeInTheDocument();
  });

  it('keeps an admin out of the instructor application', () => {
    clerkRole = 'ADMIN';
    dbUser = { role: 'ADMIN', profileStatus: 'PENDING_ONBOARDING' };
    page('/portal', InstructorLayout);
    expect(replace).not.toHaveBeenCalled();
    page('/portal/onboarding', InstructorLayout);
    expect(replace).toHaveBeenCalledWith('/portal');
  });
});
