'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CreditCard, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { longDate, notLiveYet, subscriptionErrorText, useMySubscription, useSubscriptionActions } from '@/hooks/use-subscription';
import type { SubscriptionStatus } from '@/types/subscription';

const PLAN_NAMES = { MONTHLY: 'Pro Monthly', ANNUAL: 'Pro Annual' } as const;

const STATUS: Record<SubscriptionStatus, { label: string; className: string }> = {
  ACTIVE: { label: 'Active', className: 'border-[#0d5c3a]/20 bg-[#e6f0ea] text-[#0d5c3a]' },
  CANCELLED: { label: "Won't renew", className: 'border-[#d4920a]/25 bg-[#fdf5e1] text-[#a86f00]' },
  PAST_DUE: { label: 'Payment failed', className: 'border-[#b42318]/20 bg-[#fdecea] text-[#b42318]' },
  EXPIRED: { label: 'Ended', className: 'border-[#efe2d0] bg-[#f6efe5] text-[#7a6655]' },
};

const card = 'mt-5 rounded-2xl border-2 border-[#efe2d0] bg-[#fffdf9] px-4 pb-6 pt-6 sm:px-[37px] lg:mt-[33px] lg:rounded-3xl lg:pb-[36px] lg:pt-[40px]';
const button = 'flex h-11 cursor-pointer items-center justify-center rounded-xl px-5 font-body text-[15px] font-semibold transition-colors disabled:cursor-wait disabled:opacity-60 lg:h-[52px] lg:text-[17px]';

/**
 * Billing: the learner's Pro subscription (GET /subscriptions/me). They can change their card on Paystack's
 * own page (POST /subscriptions/manage-link) or stop it renewing (POST /subscriptions/cancel), keeping
 * Pro until the period they paid for ends. Without a subscription, it points to the plans.
 */
export function BillingSection() {
  const mine = useMySubscription();
  const { cancel, manageLink } = useSubscriptionActions();
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  async function stopRenewal() {
    setNotice(null);
    try {
      const result = await cancel.mutateAsync();
      const until = longDate(result.currentPeriodEnd);
      setNotice({ ok: true, text: `Your plan won't renew.${until ? ` You keep Pro until ${until}.` : ''}` });
    } catch (err) {
      setNotice({ ok: false, text: subscriptionErrorText(err) });
    } finally {
      setConfirming(false);
    }
  }

  async function changeCard() {
    setNotice(null);
    try {
      const { manageUrl } = await manageLink.mutateAsync();
      window.location.assign(manageUrl);
    } catch (err) {
      setNotice({ ok: false, text: subscriptionErrorText(err) });
    }
  }

  if (mine.isPending && mine.fetchStatus !== 'idle') {
    return <div className={cn(card, 'h-[220px] animate-pulse bg-[#fbf3e8]')} aria-label="Loading your plan" />;
  }

  if (mine.isError && !notLiveYet(mine.error)) {
    return (
      <div className={cn(card, 'text-center')}>
        <p className="type-body text-[#7a6655]">We couldn&apos;t load your plan just now.</p>
        <button type="button" onClick={() => mine.refetch()} className="type-body mt-3 cursor-pointer font-semibold text-brand hover:text-brand-light">
          Try again
        </button>
      </div>
    );
  }

  const sub = mine.data?.subscription;
  if (!sub) {
    // Never subscribed (or subscriptions aren't live yet).
    const live = !mine.isError;
    return (
      <div className={cn(card, 'flex flex-col items-center text-center')}>
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#fbebe2] text-brand lg:h-16 lg:w-16" aria-hidden="true">
          <Sparkles className="h-6 w-6 lg:h-7 lg:w-7" strokeWidth={1.8} />
        </span>
        <h3 className="type-card-title mt-4 text-[#1c0e04]">You&apos;re on the free plan</h3>
        <p className="mx-auto mt-2 max-w-md text-[15px] leading-6 text-[#5a4636] lg:text-[17px] lg:leading-7">
          {live ? 'Get Pro to enroll in every course on Createch without paying for each one.' : 'Pro, one subscription for every course, is coming soon.'}
        </p>
        <Link href="/pricing" className={cn(button, 'mt-5 bg-brand-gradient font-bold text-white shadow-lg shadow-brand/30 hover:opacity-90')}>
          {live ? 'See Pro plans' : 'Learn about Pro'}
        </Link>
      </div>
    );
  }

  const name = PLAN_NAMES[sub.plan] ?? 'Pro';
  const end = longDate(sub.currentPeriodEnd);
  const status = STATUS[sub.status] ?? STATUS.ACTIVE;
  const running = sub.status === 'ACTIVE' || sub.status === 'PAST_DUE';
  const busy = cancel.isPending || manageLink.isPending;
  const when =
    sub.status === 'EXPIRED' || !mine.data?.hasAccess
      ? end && `Ended on ${end}`
      : sub.status === 'PAST_DUE'
        ? "Your last payment didn't go through. Paystack will try your card again; update it to keep Pro."
        : sub.willAutoRenew
          ? end && `Renews on ${end}`
          : end && `You have Pro until ${end}. It won't renew.`;

  return (
    <div className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#fbebe2] text-brand lg:h-14 lg:w-14" aria-hidden="true">
            <Sparkles className="h-6 w-6" strokeWidth={1.8} />
          </span>
          <div>
            <h3 className="type-card-title text-[#1c0e04]">{name}</h3>
            {when && <p className="mt-0.5 text-[15px] leading-6 text-[#5a4636] lg:text-[17px]">{when}</p>}
          </div>
        </div>
        <span className={cn('rounded-full border px-3 py-1 text-[13px] font-bold', status.className)}>{status.label}</span>
      </div>

      {notice && (
        <p
          role={notice.ok ? 'status' : 'alert'}
          className={cn('mt-5 rounded-xl border px-4 py-3 text-[15px]', notice.ok ? 'border-[#0d5c3a]/25 bg-[#e6f0ea] text-[#0d5c3a]' : 'border-[#b42318]/25 bg-[#fdecea] text-[#b42318]')}
        >
          {notice.text}
        </p>
      )}

      {confirming ? (
        <div className="mt-6 rounded-2xl border border-[#efe2d0] bg-[#fdf6ec] p-4 sm:p-5">
          <p className="text-[15px] leading-6 text-[#3d2b1f] lg:text-[17px]">
            Stop {name} from renewing? You keep Pro{end ? ` until ${end}` : ' until the end of this period'}, and you won&apos;t be charged again.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" onClick={stopRenewal} disabled={busy} className={cn(button, 'bg-[#b42318] text-white hover:bg-[#9b1c13]')}>
              {cancel.isPending ? 'Cancelling…' : 'Yes, stop renewing'}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className={cn(button, 'border-2 border-[#efe2d0] bg-[#fffdf9] text-[#3d2b1f] hover:bg-white')}>
              Keep my plan
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap gap-3">
          {running && (
            <button type="button" onClick={changeCard} disabled={busy} className={cn(button, 'gap-2 border-2 border-[#efe2d0] bg-[#fdf6ec] text-[#3d2b1f] hover:bg-white')}>
              <CreditCard className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              {manageLink.isPending ? 'Opening Paystack…' : 'Update card'}
            </button>
          )}
          {running && sub.willAutoRenew && (
            <button type="button" onClick={() => setConfirming(true)} disabled={busy} className={cn(button, 'text-[#b42318] hover:bg-[#fdecea]')}>
              Cancel subscription
            </button>
          )}
          {!mine.data?.hasAccess && (
            <Link href="/pricing" className={cn(button, 'bg-brand-gradient font-bold text-white shadow-lg shadow-brand/30 hover:opacity-90')}>
              Get Pro again
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
