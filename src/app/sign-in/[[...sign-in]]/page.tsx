'use client';

import { FormEvent, useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useSignIn, useUser } from '@clerk/nextjs';
import { ArrowRight, Award, Sparkles, Trophy } from 'lucide-react';
import { AuthShell } from '@/components/auth/auth-shell';
import { HomeLink } from '@/components/auth/home-link';
import {
  Checkbox,
  TextField,
  Divider,
  SocialButtons,
  SubmitButton,
  FormError,
} from '@/components/auth/form-controls';
import { VerifyEmailForm } from '@/components/auth/verify-email-form';
import { Logo } from '@/components/landing/logo';
import { POST_AUTH_REDIRECT_KEY, usePostAuthDestination, useSignOut } from '@/hooks/auth';
import { getAuthDestination } from '@/lib/auth-redirect';

const perks = [
  { icon: Sparkles, label: 'AI-personalised learning paths' },
  { icon: Trophy, label: 'Track your XP and achievements' },
  { icon: Award, label: 'Earn verifiable certificates' },
];

function SignInLeftPanel() {
  return (
    <div className="pl-[48px] pt-[clamp(28px,calc(50vh-260px),126px)]">
      <HomeLink className="inline-block">
        <Logo tone="light" size="lg" className="ml-[2px]" />
      </HomeLink>

      <h1 className="mt-10 font-display text-[46px] font-extrabold leading-[53px] text-white">
        Welcome back,
        <br />
        keep elevating.
      </h1>
      <p className="mt-4 text-[17px] leading-[26px] text-white/85">
        Your AI coach Aria has been
        <br />
        keeping your path warm.
      </p>

      <ul className="mt-9 space-y-4">
        {perks.map((perk) => (
          <li key={perk.label} className="flex items-center gap-4">
            <span className="flex h-[37px] w-[37px] shrink-0 items-center justify-center rounded-lg bg-white/10 text-brand-light">
              <perk.icon className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <span className="text-[16.5px] leading-[25px] text-white/90">{perk.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Phones and tablets: the brand panel's greeting, in the brown band above the form. */
function SignInMobileIntro() {
  return (
    <>
      <h1 className="font-display text-[30px] font-extrabold leading-9 text-white">
        Welcome back,
        <br />
        keep elevating.
      </h1>
      <p className="mt-2 text-[15px] leading-6 text-white/75">Your AI coach Aria has been keeping your path warm.</p>
    </>
  );
}

function SignInContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get('redirect_url');

  const { signIn, fetchStatus } = useSignIn();
  const { user, isLoaded: isUserLoaded, isSignedIn } = useUser();
  const postAuthDestination = usePostAuthDestination();
  const { signOut } = useSignOut();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [step, setStep] = useState<'form' | 'verify'>('form');
  // 'mfa' = Clerk Device Trust / second-factor email code (new device); 'first' = first-factor email code.
  const [codeKind, setCodeKind] = useState<'first' | 'mfa'>('first');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [socialLoading, setSocialLoading] = useState<'google' | 'apple' | null>(null);
  const [isSessionExists, setIsSessionExists] = useState(false);

  const loading = fetchStatus === 'fetching' || isSubmitting;

  // Someone who arrives already signed in goes straight on. Not while this page is finishing a sign-in
  // itself: that sets up the account and then loads the next page once, and a second redirect here
  // would show the page and then load it all over again.
  useEffect(() => {
    if (isUserLoaded && isSignedIn && !isSubmitting) {
      const role = user?.publicMetadata?.role as string | undefined;
      const destination = getAuthDestination(redirectUrl, role);
      router.replace(destination);
    }
  }, [isUserLoaded, isSignedIn, isSubmitting, user, redirectUrl, router]);

  /** Once the session is finalized: provisions the account if needed (JIT) and says where to go next. */
  const destinationAfterSignIn = () => postAuthDestination(redirectUrl);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSessionExists(false);
    setIsSubmitting(true);

    try {
      const { error: signInError } = await signIn.password({ identifier: email, password });
      if (signInError) {
        if (
          signInError.code === 'session_exists' ||
          signInError.message?.toLowerCase().includes('already signed in')
        ) {
          setIsSessionExists(true);
          setError('You are already signed in to an active session.');
        } else if (signInError.code === 'strategy_for_user_invalid') {
          // The account was made with Google or Apple and has no password.
          setError('This account signs in with Google or Apple. Use the button below, or set a password with "Forgot password?".');
        } else {
          setError(signInError.longMessage ?? signInError.message);
        }
        setIsSubmitting(false);
        return;
      }

      if (signIn.status === 'complete') {
        await signIn.finalize();
        window.location.href = await destinationAfterSignIn();
        return;
      }

      // If email verification is pending / factor is missing
      if (signIn.status === 'needs_first_factor') {
        const { error: sendError } = await signIn.emailCode.sendCode();
        if (sendError) {
          setError(sendError.longMessage ?? sendError.message);
          setIsSubmitting(false);
          return;
        }
        setCodeKind('first');
        setStep('verify');
        setIsSubmitting(false);
        return;
      }

      // New device (Device Trust) or second factor: Clerk wants an emailed code before completing.
      if (signIn.status === 'needs_client_trust' || signIn.status === 'needs_second_factor') {
        const { error: sendError } = await signIn.mfa.sendEmailCode();
        if (sendError) {
          setError(sendError.longMessage ?? sendError.message);
          setIsSubmitting(false);
          return;
        }
        setCodeKind('mfa');
        setStep('verify');
        setIsSubmitting(false);
        return;
      }

      setError('Additional verification is required to finish signing in.');
      setIsSubmitting(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred during sign in.');
      setIsSubmitting(false);
    }
  }

  async function handleVerifyCode(verificationCode: string): Promise<{ success: boolean; error?: string }> {
    setIsSubmitting(true);
    try {
      const { error: verifyError } =
        codeKind === 'mfa'
          ? await signIn.mfa.verifyEmailCode({ code: verificationCode })
          : await signIn.emailCode.verifyCode({ code: verificationCode });
      if (verifyError) {
        setIsSubmitting(false);
        return { success: false, error: verifyError.longMessage ?? verifyError.message };
      }

      if (signIn.status === 'complete') {
        await signIn.finalize();
        window.location.href = await destinationAfterSignIn();
        return { success: true };
      }

      setIsSubmitting(false);
      return { success: false, error: 'Verification succeeded but session is incomplete.' };
    } catch (err) {
      setIsSubmitting(false);
      return { success: false, error: err instanceof Error ? err.message : 'Failed to verify code.' };
    }
  }

  async function handleResendCode(): Promise<{ success: boolean; error?: string }> {
    try {
      const { error: sendError } =
        codeKind === 'mfa' ? await signIn.mfa.sendEmailCode() : await signIn.emailCode.sendCode();
      if (sendError) {
        return { success: false, error: sendError.longMessage ?? sendError.message };
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to resend code.' };
    }
  }

  async function handleOAuth(strategy: 'oauth_google' | 'oauth_apple') {
    setError(null);
    setIsSessionExists(false);
    const provider = strategy === 'oauth_google' ? 'google' : 'apple';
    setSocialLoading(provider);
    try {
      // The provider round-trip ends on /sso-callback/complete, which provisions if needed and then
      // continues to the page the user came for.
      try {
        sessionStorage.setItem(POST_AUTH_REDIRECT_KEY, redirectUrl ?? '');
      } catch {
        // Private mode: they land on their dashboard instead.
      }
      const { error: ssoError } = await signIn.sso({
        strategy,
        // Signed in: straight to the last step. Needs another step (e.g. no account yet, so it becomes a
        // sign-up): /sso-callback, where Clerk finishes it.
        redirectUrl: '/sso-callback/complete',
        redirectCallbackUrl: '/sso-callback',
      });
      if (ssoError) {
        setError(ssoError.longMessage ?? ssoError.message);
        setSocialLoading(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initiate social login.');
      setSocialLoading(null);
    }
  }

  // If already signed in, let the useEffect / window.location redirect cleanly without UI flash
  if (isUserLoaded && isSignedIn) {
    return null;
  }

  if (step === 'verify') {
    return (
      <VerifyEmailForm
        email={email}
        loading={loading}
        onVerify={handleVerifyCode}
        onResend={handleResendCode}
      />
    );
  }

  return (
    <AuthShell leftContent={<SignInLeftPanel />} mobileIntro={<SignInMobileIntro />}>
      <div className="w-full max-w-[404px] lg:max-w-[440px]">
        <h2 className="type-page-title text-[#1c0e04] lg:text-[32px] lg:leading-10">
          Sign in to your account
        </h2>
        <p className="mt-1.5 text-[15px] leading-6 text-[#7a6655] sm:text-[17px]">
          No account yet?{' '}
          <Link
            href="/sign-up"
            className="inline-flex items-center gap-1 font-semibold text-brand hover:text-brand-light"
          >
            Sign up free
            <ArrowRight className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
          </Link>
        </p>

        <form onSubmit={handleSubmit} className="mt-6 sm:mt-8">
          {error && (
            <div className="mb-5">
              <FormError message={error} />
            </div>
          )}

          {isSessionExists && (
            <div className="mb-5 space-y-3 rounded-xl border border-[#e8d5bb] bg-[#fdeee4] p-4 text-center">
              <p className="text-sm text-[#7a6655]">
                Would you like to proceed to your dashboard or sign out of your current session?
              </p>
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    window.location.href = getAuthDestination(redirectUrl);
                  }}
                  className="cursor-pointer rounded-lg bg-brand-gradient px-3 py-2 text-xs font-semibold text-white hover:opacity-90"
                >
                  Go to Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="cursor-pointer rounded-lg border border-[#e8d5bb] bg-[#fffdf9] px-3 py-2 text-xs font-semibold text-[#3d2b1f] hover:bg-white"
                >
                  Sign Out & Clear Session
                </button>
              </div>
            </div>
          )}

          <div className="space-y-5">
            <TextField
              label="Email address"
              type="email"
              autoComplete="email"
              placeholder="kofi@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <TextField
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <div className="mt-[19px] flex items-center justify-between gap-3">
            <Checkbox label="Remember me" checked={rememberMe} onChange={setRememberMe} />
            <Link
              href="/forgot-password"
              className="text-base font-semibold text-brand hover:text-brand-light"
            >
              Forgot password?
            </Link>
          </div>

          <SubmitButton loading={loading} loadingText="Signing in..." arrow className="mt-[19px] max-lg:h-[52px] max-lg:rounded-xl lg:h-[52px] lg:text-[17px]">
            Sign In
          </SubmitButton>

          <div className="mt-5">
            <Divider />
          </div>

          <div className="mt-5">
            <SocialButtons
              disabled={loading || !!socialLoading}
              loadingProvider={socialLoading}
              onGoogle={() => handleOAuth('oauth_google')}
              onApple={() => handleOAuth('oauth_apple')}
            />
          </div>
        </form>
      </div>
    </AuthShell>
  );
}

export default function SignInPage() {
  return (
    <Suspense
      fallback={
        <AuthShell leftContent={<SignInLeftPanel />} mobileIntro={<SignInMobileIntro />}>
          <p className="text-sm text-[#7a6655]">Loading sign in...</p>
        </AuthShell>
      }
    >
      <SignInContent />
    </Suspense>
  );
}
