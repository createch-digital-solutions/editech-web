import { useSyncExternalStore } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import SignInPage from '@/app/sign-in/[[...sign-in]]/page';

/** Clerk's signed-in state, which flips when the sign-in is finalised (as Clerk's hooks re-render). */
const { session } = vi.hoisted(() => {
  let signedIn = false;
  const listeners = new Set<() => void>();
  return {
    session: {
      get: () => signedIn,
      set: (v: boolean) => {
        signedIn = v;
        listeners.forEach((l) => l());
      },
      subscribe: (l: () => void) => {
        listeners.add(l);
        return () => listeners.delete(l);
      },
    },
  };
});

const { replace, destination, signIn } = vi.hoisted(() => ({
  replace: vi.fn(),
  destination: vi.fn(),
  signIn: {
    status: 'needs_identifier' as string,
    password: vi.fn(),
    finalize: vi.fn(),
    emailCode: { sendCode: vi.fn(), verifyCode: vi.fn() },
    mfa: { sendEmailCode: vi.fn(), verifyEmailCode: vi.fn() },
    sso: vi.fn(),
  },
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace, push: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock('@clerk/nextjs', () => ({
  useSignIn: () => ({ signIn, fetchStatus: 'idle' }),
  useUser: () => {
    const signedIn = useSyncExternalStore(session.subscribe, session.get);
    return { user: signedIn ? { publicMetadata: { role: 'LEARNER' } } : null, isLoaded: true, isSignedIn: signedIn };
  },
}));
vi.mock('@/hooks/auth', () => ({ POST_AUTH_REDIRECT_KEY: 'k', usePostAuthDestination: () => destination, useSignOut: () => ({ signOut: vi.fn() }) }));

// jsdom has no matchMedia or ResizeObserver; the auth layout uses both for the screen size.
window.matchMedia = vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }) as unknown as typeof window.matchMedia;
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

describe('Signing in', () => {
  beforeEach(() => {
    session.set(false);
    replace.mockReset();
    signIn.status = 'needs_identifier';
    signIn.password.mockImplementation(async () => {
      signIn.status = 'complete';
      return { error: null };
    });
    // Finalising signs the session in, which re-renders the page as signed in.
    signIn.finalize.mockImplementation(async () => act(() => session.set(true)));
    destination.mockResolvedValue('/dashboard');
    // A plain object, so the page's `window.location.href = …` is recorded instead of navigating jsdom.
    Object.defineProperty(window, 'location', {
      value: { href: 'http://localhost/sign-in', origin: 'http://localhost', pathname: '/sign-in', search: '', hash: '', host: 'localhost', protocol: 'http:' },
      configurable: true,
      writable: true,
    });
  });

  it('loads the next page once, without a second redirect that would show it and load it again', async () => {
    render(<SignInPage />);
    fireEvent.change(await screen.findByLabelText(/email/i), { target: { value: 'ada@example.com' } });
    fireEvent.change(screen.getByLabelText('Password', { exact: true }), { target: { value: 'secret123' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /^sign in$/i })));

    await waitFor(() => expect(window.location.href).toBe('/dashboard'));
    expect(replace).not.toHaveBeenCalled();
  });

  it('still sends someone who opens sign-in while already signed in straight on', async () => {
    session.set(true);
    render(<SignInPage />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/dashboard'));
  });
});
