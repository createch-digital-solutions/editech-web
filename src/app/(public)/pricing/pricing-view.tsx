'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@clerk/nextjs';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CircleCheck, CircleX, Loader, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ApiClientError, apiClient } from '@/lib/api-client';
import { naira } from '@/lib/instructor-data';
import { queryKeys } from '@/lib/query-keys';
import { longDate, notLiveYet, subscriptionErrorText, useMySubscription, useSubscriptionActions, useSubscriptionPlans } from '@/hooks/use-subscription';
import type { MySubscription, SubscriptionPlan, SubscriptionPlanId, SubscriptionVerification } from '@/types/subscription';

const PLAN_NAMES: Record<SubscriptionPlanId, string> = { MONTHLY: 'Pro Monthly', ANNUAL: 'Pro Annual' };

/** How often to ask again while Paystack is still deciding, and for how long. */
const VERIFY_EVERY_MS = 3000;
const VERIFY_FOR_MS = 90_000;

const primary =
  'flex h-12 w-full cursor-pointer items-center justify-center rounded-xl bg-brand-gradient px-5 font-body text-[16px] font-bold text-white shadow-lg shadow-brand/30 transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none';
const secondary =
  'flex h-12 w-full cursor-pointer items-center justify-center rounded-xl border-2 border-[#efe2d0] bg-[#fffdf9] px-5 font-body text-[16px] font-semibold text-[#3d2b1f] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-70';

/**
 * /pricing — Createch Pro: one subscription for every course, monthly or yearly (GET /subscriptions/plans).
 * Choosing a plan starts a Paystack payment (POST /subscriptions/checkout) and sends the learner to
 * Paystack, which sends them back here with ?reference=…; this page then confirms it
 * (GET /subscriptions/verify/:reference). Signed-out visitors are asked to sign up first. Until the API
 * has subscriptions, the page says they're coming soon.
 */
export function PricingView() {
  const search = useSearchParams();
  const reference = search.get('reference') ?? search.get('trxref');
  return (
    <main className="learner-compact mx-auto w-full max-w-[1040px] flex-1 px-4 pb-14 pt-8 font-body sm:px-6 lg:pt-12">
      {reference ? <SubscriptionReturn reference={reference} /> : <Plans />}
    </main>
  );
}

function Plans() {
  const { isSignedIn } = useAuth();
  const plans = useSubscriptionPlans();
  const mine = useMySubscription();
  const { checkout } = useSubscriptionActions();
  const [choosing, setChoosing] = useState<SubscriptionPlanId | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function choose(plan: SubscriptionPlanId) {
    setProblem(null);
    setChoosing(plan);
    try {
      const session = await checkout.mutateAsync(plan);
      // Paystack's own page: card details are never typed into this site.
      window.location.assign(session.checkoutUrl);
    } catch (err) {
      setProblem(subscriptionErrorText(err));
      setChoosing(null);
    }
  }

  const comingSoon = plans.isError && notLiveYet(plans.error);

  return (
    <>
      <header className="mx-auto max-w-[640px] text-center">
        <p className="font-body text-[13px] font-bold uppercase tracking-[0.14em] text-brand">Createch Pro</p>
        <h1 className="type-page-title mt-2 text-[#1c0e04]">Every course. One subscription.</h1>
        <p className="type-body mt-3 text-[#7a6655]">Enroll in any course on Createch without paying for each one, and get more time with Aria, your AI tutor.</p>
      </header>

      {mine.data?.subscribed && mine.data.subscription && <CurrentPlan mine={mine.data} />}

      {problem && (
        <p role="alert" className="mx-auto mt-6 max-w-[640px] rounded-xl border border-[#b42318]/25 bg-[#fdecea] px-4 py-3 text-center text-[15px] text-[#b42318]">
          {problem}
        </p>
      )}

      {plans.isPending ? (
        <div className="mt-10 grid gap-6 md:grid-cols-2" aria-label="Loading the plans">
          {[0, 1].map((i) => (
            <div key={i} className="h-[420px] animate-pulse rounded-3xl border-2 border-[#efe2d0] bg-[#fbf3e8]" />
          ))}
        </div>
      ) : comingSoon ? (
        <ComingSoon />
      ) : plans.isError ? (
        <div className="mx-auto mt-10 flex max-w-[640px] flex-col items-center rounded-3xl border-2 border-[#efe2d0] bg-[#fffdf9] px-6 py-10 text-center">
          <p className="type-body text-[#7a6655]">We couldn&apos;t load the plans just now.</p>
          <button type="button" onClick={() => plans.refetch()} className="type-body mt-3 cursor-pointer font-semibold text-brand hover:text-brand-light">
            Try again
          </button>
        </div>
      ) : (
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {plans.data.plans.map((plan) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              signedIn={!!isSignedIn}
              current={!!mine.data?.hasAccess && mine.data.subscription?.plan === plan.id}
              hasPro={mine.hasAccess}
              busy={choosing === plan.id}
              disabled={choosing !== null}
              onChoose={() => choose(plan.id)}
            />
          ))}
        </div>
      )}

      {!comingSoon && (
        <p className="type-small mx-auto mt-8 max-w-[640px] text-center text-[#7a6655]">
          Payments are handled securely by Paystack. Cancel anytime from <span className="whitespace-nowrap">Settings → Billing</span> and keep Pro until the end of the period you paid for. Prefer a single course?{' '}
          <Link href="/courses" className="font-semibold text-brand hover:text-brand-light">
            Buy courses one at a time
          </Link>
          .
        </p>
      )}
    </>
  );
}

function PlanCard({
  plan,
  signedIn,
  current,
  hasPro,
  busy,
  disabled,
  onChoose,
}: {
  plan: SubscriptionPlan;
  signedIn: boolean;
  current: boolean;
  hasPro: boolean;
  busy: boolean;
  disabled: boolean;
  onChoose: () => void;
}) {
  const yearly = plan.interval === 'annually';
  return (
    <article
      className={cn('relative flex flex-col rounded-3xl border-2 bg-[#fffdf9] px-6 pb-7 pt-8 sm:px-8', yearly ? 'border-brand shadow-[0_24px_60px_-30px_rgba(193,68,14,0.55)]' : 'border-[#efe2d0]')}
      aria-labelledby={`plan-${plan.id}`}
    >
      {plan.savingsPercent > 0 && (
        <span className="absolute -top-3.5 left-6 rounded-full bg-brand-gradient px-3.5 py-1 text-[13px] font-bold text-white shadow-md shadow-brand/30 sm:left-8">Save {plan.savingsPercent}%</span>
      )}
      <h2 id={`plan-${plan.id}`} className="type-card-title text-[#1c0e04]">
        {plan.name}
      </h2>
      <p className="mt-4 flex flex-wrap items-baseline gap-x-2">
        <span className="font-display text-[38px] font-extrabold leading-[44px] text-[#1c0e04]">{naira(plan.price)}</span>
        <span className="text-[16px] text-[#7a6655]">/ {yearly ? 'year' : 'month'}</span>
      </p>
      <p className="mt-1 min-h-6 text-[15px] text-[#7a6655]">{plan.monthlyEquivalent ? `That's ${naira(plan.monthlyEquivalent)} a month, billed yearly` : 'Billed every month'}</p>

      <ul className="mt-6 flex-1 space-y-3">
        {plan.features.map((f) => (
          <li key={f} className="flex items-start gap-3 text-[15px] leading-6 text-[#3d2b1f]">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#e6f0ea] text-[#0d5c3a]" aria-hidden="true">
              <Check className="h-3.5 w-3.5" strokeWidth={3} />
            </span>
            {f}
          </li>
        ))}
      </ul>

      <div className="mt-8">
        {!signedIn ? (
          <Link href={`/sign-up?redirect_url=${encodeURIComponent('/pricing')}`} className={yearly ? primary : secondary}>
            Get {plan.name}
          </Link>
        ) : current ? (
          <button type="button" disabled className={secondary}>
            Your plan
          </button>
        ) : hasPro ? (
          <button type="button" disabled className={secondary} title="You already have Pro">
            You already have Pro
          </button>
        ) : !plan.configured ? (
          <button type="button" disabled className={secondary}>
            Not available yet
          </button>
        ) : (
          <button type="button" onClick={onChoose} disabled={disabled} className={yearly ? primary : secondary}>
            {busy ? 'Opening Paystack…' : `Get ${plan.name}`}
          </button>
        )}
      </div>
    </article>
  );
}

/** The learner's subscription, above the plans: what they have and until when. */
function CurrentPlan({ mine }: { mine: MySubscription }) {
  const sub = mine.subscription!;
  const name = PLAN_NAMES[sub.plan] ?? 'Pro';
  const end = longDate(sub.currentPeriodEnd);
  const text =
    sub.status === 'PAST_DUE'
      ? `Your last payment for ${name} didn't go through. Paystack will try again; update your card to keep Pro.`
      : !mine.hasAccess
        ? `Your ${name} plan ended${end ? ` on ${end}` : ''}.`
        : sub.willAutoRenew
          ? `You're on ${name}.${end ? ` It renews on ${end}.` : ''}`
          : `You have ${name}${end ? ` until ${end}` : ''}. It won't renew.`;
  return (
    <div
      className={cn(
        'mx-auto mt-8 flex max-w-[640px] flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-4',
        sub.status === 'PAST_DUE' ? 'border-[#d4920a]/30 bg-[#fdf5e1]' : mine.hasAccess ? 'border-[#0d5c3a]/20 bg-[#e6f0ea]' : 'border-[#efe2d0] bg-[#fffdf9]'
      )}
      role="status"
    >
      <p className="text-[15px] font-semibold text-[#1c0e04]">{text}</p>
      <Link href="/settings?section=billing" className="text-[15px] font-semibold text-brand hover:text-brand-light">
        Manage
      </Link>
    </div>
  );
}

function ComingSoon() {
  return (
    <div className="mx-auto mt-10 flex max-w-[640px] flex-col items-center rounded-3xl border-2 border-dashed border-[#e8d5bb] bg-[#fffdf9] px-6 py-12 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#fbebe2] text-brand" aria-hidden="true">
        <Sparkles className="h-7 w-7" strokeWidth={1.8} />
      </span>
      <span className="mt-4 rounded-full border border-[#d4920a]/25 bg-[#fdf5e1] px-3 py-1 text-[13px] font-bold text-[#a86f00]">Coming soon</span>
      <p className="type-body mt-3 max-w-md text-[#5a4636]">Pro plans aren&apos;t on sale yet. Until they are, you can buy courses one at a time.</p>
      <Link href="/courses" className="type-body mt-4 font-semibold text-brand hover:text-brand-light">
        Explore the catalogue →
      </Link>
    </div>
  );
}

/**
 * Back from Paystack: confirm the payment with the API, which turns Pro on straight away. While Paystack
 * is still deciding, ask again every few seconds for a while.
 */
function SubscriptionReturn({ reference }: { reference: string }) {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const queryClient = useQueryClient();
  const [since, setSince] = useState(() => Date.now());

  const verify = useQuery({
    queryKey: queryKeys.subscription.verify(reference),
    queryFn: () => apiClient.get<SubscriptionVerification>(`/subscriptions/verify/${encodeURIComponent(reference)}`),
    enabled: !!isSignedIn,
    retry: false,
    refetchInterval: (q) => (q.state.data?.status === 'pending' && Date.now() - since < VERIFY_FOR_MS ? VERIFY_EVERY_MS : false),
  });
  const result = verify.data;
  const succeeded = result?.status === 'success';

  // Pro is on: everything that shows the subscription, or what the learner may open, must show it.
  useEffect(() => {
    if (!succeeded) return;
    void queryClient.invalidateQueries({ queryKey: queryKeys.subscription.mine() });
    void queryClient.invalidateQueries({ queryKey: queryKeys.courses._root() });
    void queryClient.invalidateQueries({ queryKey: queryKeys.enrolments._root() });
  }, [succeeded, queryClient]);

  const backToPlans = () => router.replace('/pricing');

  if (isLoaded && !isSignedIn) {
    return (
      <Panel tone="brand" icon={<Sparkles className="h-9 w-9" strokeWidth={2} />} title="Sign in to finish">
        <p className="type-body mt-3 text-[#7a6655]">Sign in with the account you paid with, and we&apos;ll confirm your Pro plan.</p>
        <Link href={`/sign-in?redirect_url=${encodeURIComponent(`/pricing?reference=${reference}`)}`} className={cn(primary, 'mt-6 max-w-[260px]')}>
          Sign in
        </Link>
      </Panel>
    );
  }

  if (succeeded) {
    const sub = result.subscription;
    const name = PLAN_NAMES[result.plan ?? sub?.plan ?? 'MONTHLY'];
    const end = longDate(sub?.currentPeriodEnd);
    return (
      <Panel tone="success" icon={<CircleCheck className="h-10 w-10" strokeWidth={2} />} title="Welcome to Pro!">
        <p className="type-body mt-3 text-[#7a6655]">
          Your {name} plan is active{end ? ` and renews on ${end}` : ''}. Every course is now open to you: just press Enroll.
        </p>
        <div className="mt-6 flex w-full max-w-[420px] flex-col gap-3 sm:flex-row">
          <Link href="/courses" className={primary}>
            Browse courses
          </Link>
          <Link href="/dashboard" className={secondary}>
            Go to dashboard
          </Link>
        </div>
      </Panel>
    );
  }

  if (result?.status === 'failed' || (verify.isError && !notLiveYet(verify.error))) {
    const notFound = verify.error instanceof ApiClientError && verify.error.code === 'SUBSCRIPTION_TRANSACTION_NOT_FOUND';
    return (
      <Panel tone="danger" icon={<CircleX className="h-10 w-10" strokeWidth={2} />} title={result?.status === 'failed' ? "Payment didn't go through" : notFound ? "We couldn't find that payment" : "We couldn't check your payment"}>
        <p className="type-body mt-3 text-[#7a6655]">
          {result?.status === 'failed'
            ? "Paystack couldn't complete your payment, so Pro isn't on. You can try again."
            : notFound
              ? 'It may belong to another account. If money left your account, contact support with this reference: ' + reference
              : 'Something went wrong while checking with Paystack.'}
        </p>
        <div className="mt-6 flex w-full max-w-[420px] flex-col gap-3 sm:flex-row">
          {result?.status !== 'failed' && !notFound && (
            <button type="button" onClick={() => verify.refetch()} className={primary}>
              Check again
            </button>
          )}
          <button type="button" onClick={backToPlans} className={result?.status === 'failed' || notFound ? primary : secondary}>
            Back to plans
          </button>
        </div>
      </Panel>
    );
  }

  if (verify.isError) {
    return (
      <Panel tone="brand" icon={<Sparkles className="h-9 w-9" strokeWidth={2} />} title="Pro is coming soon">
        <p className="type-body mt-3 text-[#7a6655]">We can&apos;t confirm subscriptions yet. If money left your account, contact support with this reference: {reference}</p>
        <button type="button" onClick={backToPlans} className={cn(secondary, 'mt-6 max-w-[260px]')}>
          Back to plans
        </button>
      </Panel>
    );
  }

  const waitedTooLong = result?.status === 'pending' && verify.dataUpdatedAt - since >= VERIFY_FOR_MS;
  return (
    <Panel tone="brand" icon={<Loader className={cn('h-9 w-9', !waitedTooLong && 'animate-[spin_2s_linear_infinite]')} strokeWidth={2.2} />} title={waitedTooLong ? 'Still waiting for Paystack' : 'Confirming your payment…'}>
      <p className="type-body mt-3 text-[#7a6655]" aria-live="polite">
        {waitedTooLong ? "Paystack hasn't confirmed your payment yet. If money left your account, Pro turns on as soon as it does." : 'Hold on, we’re checking with Paystack.'}
      </p>
      {waitedTooLong && (
        <button
          type="button"
          onClick={() => {
            setSince(Date.now());
            void verify.refetch();
          }}
          className={cn(primary, 'mt-6 max-w-[260px]')}
        >
          Check again
        </button>
      )}
    </Panel>
  );
}

const tones = {
  brand: 'border-[#f5c9a8] bg-[#fdeee4] text-brand',
  success: 'border-[#bdeccc] bg-[#ecfbf1] text-[#0d5c3a]',
  danger: 'border-[#f9c9c9] bg-[#fdeeee] text-[#c62828]',
};

/** A centred status: icon, title and what happens next (like the course payment pages). */
function Panel({ tone, icon, title, children }: { tone: keyof typeof tones; icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="mx-auto flex max-w-[560px] flex-col items-center py-10 text-center">
      <span className={cn('flex h-[88px] w-[88px] items-center justify-center rounded-full border-[3px]', tones[tone])} aria-hidden="true">
        {icon}
      </span>
      <h1 className="type-page-title mt-6 text-[#1c0e04]">{title}</h1>
      {children}
    </section>
  );
}
