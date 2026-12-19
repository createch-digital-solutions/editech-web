'use client';

import Link from 'next/link';
import { EnrolButton } from '@/components/learner/enrol-button';
import { useMySubscription } from '@/hooks/use-subscription';

/**
 * The enrol button of a paid course the learner isn't in yet. With Pro (GET /subscriptions/me) it enrols
 * at once, because the API lets subscribers into any published course
 * (POST /learner/courses/:slug/enroll); otherwise it opens checkout.
 */
export function PaidEnrol({ slug, href, label, className, tabIndex }: { slug: string; href: string; label: string; className: string; tabIndex?: number }) {
  const { hasAccess } = useMySubscription();
  if (hasAccess) {
    return (
      <EnrolButton slug={slug} className={className} tabIndex={tabIndex}>
        Enroll with Pro
      </EnrolButton>
    );
  }
  return (
    <Link href={href} tabIndex={tabIndex} className={className}>
      {label}
    </Link>
  );
}
