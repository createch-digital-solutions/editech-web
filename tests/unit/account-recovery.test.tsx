import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuthContext } from '@/contexts/auth-context';
import { AccountLoading } from '@/components/auth/account-loading';
import { ApiClientError, apiClient } from '@/lib/api-client';

const getToken = vi.fn().mockResolvedValue('token');
vi.mock('@clerk/nextjs', () => ({
  useAuth: () => ({ isLoaded: true, isSignedIn: true, userId: 'user_clerk_1', getToken }),
  useSession: () => ({ session: null }),
}));

const me = vi.fn();
vi.mock('@/hooks/use-api-client', () => ({ useApiClient: () => ({ get: me }) }));

vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-client')>();
  return { ...actual, apiClient: { ...actual.apiClient, post: vi.fn().mockResolvedValue({}) } };
});

/** The API's error envelope for a refused request. */
const refused = (status: number, code: string) => new ApiClientError(status, '', { success: false, error: { code, message: code } });

const user = { id: 'u1', role: 'LEARNER', status: 'ACTIVE', firstName: 'Ada' };

function Probe() {
  const { dbUser, accountBlocked } = useAuthContext();
  return (
    <p>
      {dbUser ? `user:${dbUser.firstName}` : 'no user'} · blocked:{accountBlocked ?? 'none'}
    </p>
  );
}

function renderWithAuth(children: React.ReactNode) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
}

describe('Account recovery (backend USER_NOT_PROVISIONED / USER_DELETED / USER_SUSPENDED)', () => {
  beforeEach(() => {
    me.mockReset();
    vi.mocked(apiClient.post).mockClear();
    getToken.mockClear();
  });

  it('sets up an account the API does not have yet, refreshes the token and loads it again', async () => {
    me.mockRejectedValueOnce(refused(401, 'USER_NOT_PROVISIONED')).mockResolvedValueOnce(user);
    renderWithAuth(<Probe />);

    expect(await screen.findByText(/user:Ada/)).toBeInTheDocument();
    expect(apiClient.post).toHaveBeenCalledWith('/auth/provision', { clerkId: 'user_clerk_1' }, { skipAuth: true });
    expect(getToken).toHaveBeenCalledWith({ skipCache: true });
    expect(me).toHaveBeenCalledTimes(2);
  });

  it('says "Setting up your account…" while it does', async () => {
    let finish: (u: typeof user) => void = () => {};
    me.mockRejectedValueOnce(refused(401, 'USER_NOT_PROVISIONED')).mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    renderWithAuth(<AccountLoading />);

    expect(await screen.findByText('Setting up your account…')).toBeInTheDocument();
    finish(user);
    await waitFor(() => expect(screen.queryByText('Setting up your account…')).not.toBeInTheDocument());
  });

  it('does not set up an account for any other sign-in error', async () => {
    me.mockRejectedValueOnce(refused(401, 'UNAUTHORIZED'));
    renderWithAuth(<Probe />);
    await waitFor(() => expect(me).toHaveBeenCalledTimes(1));
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it.each([
    ['USER_DELETED', 'deleted'],
    ['USER_SUSPENDED', 'suspended'],
  ])('reports a %s account as %s', async (code, blocked) => {
    me.mockRejectedValueOnce(refused(403, code));
    renderWithAuth(<Probe />);
    expect(await screen.findByText(new RegExp(`blocked:${blocked}`))).toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();
  });
});
