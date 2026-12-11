'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { CircleCheck, Loader } from 'lucide-react';
import { cn } from '@/lib/utils';
import { StatusScreen } from '@/components/learner/status-screen';
import { useApiClient } from '@/hooks/use-api-client';
import { ApiClientError } from '@/lib/api-client';
import { clearPendingPayment, pendingPaymentFor, verifyPath, type PaymentVerification } from '@/lib/payments-api';

const STEPS = ['Payment initiated', 'Verifying card details', 'Authorising transaction', 'Completing enrolment'];
const POLL_MS = 3000;
/** How long to keep checking before suggesting the learner comes back later. */
const GIVE_UP_MS = 90_000;

/**
 * /checkout/[slug]/processing — where Paystack sends the learner back (with ?reference=…), or where
 * the checkout page's "Check payment status" leads. It asks the API about the payment
 * (POST /payments/verify/:reference), which checks with Paystack and enrols the learner once it has
 * gone through: then the receipt (/success), or, if it was declined, /failed with Paystack's reason.
 * While Paystack is still deciding it asks again every few seconds. Until the API has the verify
 * endpoint it falls back to watching for the enrolment the webhook creates (GET /courses/{slug}).
 */
export default function ProcessingPaymentPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const router = useRouter();
  const search = useSearchParams();
  const api = useApiClient();
  const queryClient = useQueryClient();
  const [attempt, setAttempt] = useState(0);
  // How far along the steps are: 1 = started, 2 = Paystack answered, 3 = paid, 4 = enrolled.
  const [stage, setStage] = useState(1);
  const [timedOut, setTimedOut] = useState(false);
  // Paystack adds ?reference=… (and trxref) to the return link; otherwise use the payment started here.
  const [reference] = useState(() => search.get('reference') ?? search.get('trxref') ?? pendingPaymentFor(slug)?.reference ?? '');

  useEffect(() => {
    if (!api.isLoaded || !api.isSignedIn || stage === 4 || timedOut) return;
    let cancelled = false;

    const finish = () => {
      setStage(4);
      clearPendingPayment();
      // Everything showing this course or the learner's courses now has to show the enrolment.
      queryClient.invalidateQueries();
      router.replace(`/checkout/${slug}/success?${new URLSearchParams(reference ? { reference } : {})}`);
    };
    const fail = (reason?: string | null) => {
      clearPendingPayment();
      router.replace(`/checkout/${slug}/failed?${new URLSearchParams(reason ? { reason } : {})}`);
    };
    const enrolled = async () => !!(await api.get<{ learnerEnrolment?: unknown }>(`/courses/${encodeURIComponent(slug)}`))?.learnerEnrolment;

    const t = setTimeout(
      async () => {
        try {
          if (reference) {
            try {
              const result = await api.post<PaymentVerification>(verifyPath(reference));
              if (cancelled) return;
              if (result.status === 'success') {
                setStage(3);
                return finish();
              }
              if (result.status === 'failed') return fail(result.message);
              setStage(2);
            } catch (err) {
              // No verify endpoint yet (or it doesn't know the reference): watch for the enrolment instead.
              if (!(err instanceof ApiClientError && (err.status === 404 || err.status === 405))) throw err;
              if (await enrolled()) return cancelled ? undefined : finish();
            }
          } else if (await enrolled()) {
            return cancelled ? undefined : finish();
          }
        } catch {
          // A failed check is retried on the next round.
        }
        if (cancelled) return;
        if ((attempt + 1) * POLL_MS >= GIVE_UP_MS) setTimedOut(true);
        else setAttempt((a) => a + 1);
      },
      attempt === 0 ? 0 : POLL_MS
    );
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [api, attempt, stage, timedOut, slug, reference, router, queryClient]);

  return (
    <StatusScreen
      tone="brand"
      title={timedOut ? 'Still waiting for Paystack' : 'Processing Payment...'}
      icon={<Loader className={cn('h-9 w-9', !timedOut && 'animate-[spin_2s_linear_infinite]')} strokeWidth={2.2} aria-hidden="true" />}
    >
      <p className="mt-[10px] text-base leading-6 text-[#7a6655]">
        {timedOut
          ? 'Paystack hasn’t confirmed your payment yet. If money left your account, your course will open as soon as it does.'
          : 'Hold on — we’re talking to Paystack right now.'}
      </p>
      <ol className="mt-[29px] w-full max-w-[358px] space-y-[14px] rounded-2xl border-2 border-[#efe2d0] bg-[#fffdf9] px-[28px] py-[30px] text-left text-base" aria-live="polite">
        {STEPS.map((s, i) => {
          const state = i < stage ? 'done' : i === stage && !timedOut ? 'active' : 'waiting';
          return (
            <li key={s} className={cn('flex items-center gap-[14px]', state === 'done' ? 'text-[#0d5c3a]' : state === 'active' ? 'text-brand' : 'text-[#a89282]')}>
              {state === 'done' ? (
                <CircleCheck className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
              ) : state === 'active' ? (
                <Loader className="h-5 w-5 shrink-0 animate-[spin_2s_linear_infinite]" strokeWidth={2} aria-hidden="true" />
              ) : (
                <span className="h-5 w-5 shrink-0 rounded-full border-2 border-[#efd9bd]" aria-hidden="true" />
              )}
              {s}
              <span className="sr-only">{state === 'done' ? ' — done' : state === 'active' ? ' — in progress' : ''}</span>
            </li>
          );
        })}
      </ol>
      {timedOut && (
        <div className="mt-[24px] flex flex-wrap justify-center gap-[13px]">
          <button
            type="button"
            onClick={() => {
              setTimedOut(false);
              setAttempt(0);
            }}
            className="flex h-[45px] cursor-pointer items-center rounded-xl bg-brand-gradient px-[24px] text-[15px] font-bold text-white shadow-lg shadow-brand/30 transition-opacity hover:opacity-90"
          >
            Check again
          </button>
          <Link href={`/courses/${slug}`} className="flex h-[45px] items-center rounded-xl border-2 border-[#efe2d0] bg-[#fffdf9] px-[16px] text-[14px] font-semibold text-[#3d2b1f] transition-colors hover:bg-white">
            Back to the course
          </Link>
        </div>
      )}
    </StatusScreen>
  );
}
