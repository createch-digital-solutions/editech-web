'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useUser } from '@clerk/nextjs';
import { useCurrentUser } from '@/hooks/auth/use-current-user';
import { isAdmin } from '@/hooks/auth/use-post-auth-destination';
import { AccountBlocked } from '@/components/auth/account-blocked';
import { AccountLoading } from '@/components/auth/account-loading';

interface InstructorLayoutProps {
  children: React.ReactNode;
}

/**
 * Layout gate for the (instructor) route group, driven by the backend-derived `profileStatus`:
 * - PENDING_ONBOARDING (no bio yet) → `/portal/onboarding`
 * - PENDING_APPROVAL (application sent, not yet reviewed) → `/portal/pending-approval`
 * - ACTIVE (approved) on either of those routes → `/portal`
 * Admins skip these checks: they have no instructor application. Each target route is exempt from its
 * own redirect, so there are no loops. A loader shows until
 * GET /auth/me answers and while a redirect is under way. A deleted or suspended account sees why, and
 * can sign out.
 */
export default function InstructorLayout({ children }: InstructorLayoutProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading, isSignedIn, accountBlocked } = useCurrentUser();
  const { user: clerkUser } = useUser();
  const admin = isAdmin(user?.role) || isAdmin(clerkUser?.publicMetadata?.role);

  const isOnboardingRoute = pathname.startsWith('/portal/onboarding');
  const isPendingApprovalRoute = pathname.startsWith('/portal/pending-approval');

  let target: string | null = null;
  if (isSignedIn && admin) {
    if (isOnboardingRoute || isPendingApprovalRoute) target = '/portal';
  } else if (isSignedIn && user) {
    const { profileStatus } = user;
    if (profileStatus === 'PENDING_ONBOARDING' && !isOnboardingRoute) target = '/portal/onboarding';
    else if (profileStatus === 'PENDING_APPROVAL' && !isPendingApprovalRoute) target = '/portal/pending-approval';
    else if (profileStatus === 'ACTIVE' && (isOnboardingRoute || isPendingApprovalRoute)) target = '/portal';
  }

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  if (isSignedIn && accountBlocked) return <AccountBlocked reason={accountBlocked} />;
  if (isLoading || target) return <AccountLoading />;

  return <>{children}</>;
}
