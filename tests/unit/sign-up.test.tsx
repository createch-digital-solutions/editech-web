import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import SignUpPage from '@/app/sign-up/[[...sign-up]]/page';

// Clerk's bot check that never finishes, as it does in some browsers; Clerk reports it's busy from then on.
let fetchStatus = 'idle';
const never = () => {
  fetchStatus = 'fetching';
  return new Promise(() => {});
};
const password = vi.fn(never);
const sso = vi.fn(never);
vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({ user: null, isLoaded: true, isSignedIn: false }),
  useSignUp: () => ({ signUp: { password, sso, verifications: {}, finalize: vi.fn() }, fetchStatus }),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock('@/hooks/auth', () => ({ POST_AUTH_REDIRECT_KEY: 'k', useSignOut: () => ({ signOut: vi.fn() }) }));

const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('Sign-up — when Clerk’s security check never finishes', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true }) as unknown as typeof fetch;
    globalThis.ResizeObserver = class {
      observe() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
    window.matchMedia = vi.fn().mockReturnValue({ matches: false, addEventListener() {}, removeEventListener() {} }) as unknown as typeof window.matchMedia;
  });
  afterEach(() => vi.useRealTimers());

  it('says the check is running after a few seconds, then stops waiting after a minute and unlocks the form', async () => {
    render(<SignUpPage />);
    type('First name', 'Ada');
    type('Last name', 'Okafor');
    type('Email address', 'ada@example.com');
    type('Password', 'Elevate-2026!');
    type('Confirm password', 'Elevate-2026!');
    fireEvent.click(screen.getByRole('button', { name: /Create Account/ }));
    expect(password).toHaveBeenCalled();

    await act(async () => vi.advanceTimersByTime(9_000));
    expect(screen.getByText(/Running a quick security check/)).toBeInTheDocument();

    await act(async () => vi.advanceTimersByTime(52_000));
    expect(screen.getByText(/The security check didn.t finish/)).toBeInTheDocument();
    expect(screen.queryByText(/Running a quick security check/)).not.toBeInTheDocument();
    // Clerk still reports it's busy, but the form is usable again so they can try again.
    expect(screen.getByRole('button', { name: /Create Account/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Continue with Google/ })).toBeEnabled();
  });
});
