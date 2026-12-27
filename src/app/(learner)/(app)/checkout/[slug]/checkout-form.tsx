'use client';

import { FormEvent, useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Clock, Lock } from 'lucide-react';
import { EnrolButton } from '@/components/learner/enrol-button';
import { Stars } from '@/components/learner/stars';
import { useApiClient } from '@/hooks/use-api-client';
import { formatPrice, type CourseDetail } from '@/lib/learner-data';
import { pendingPaymentFor, pendingPaymentSnapshot, savePendingPayment, subscribePendingPayment, type CheckoutSession } from '@/lib/payments-api';

const METHODS = [
  { label: 'Card', emoji: '💳' },
  { label: 'Bank Transfer', emoji: '🏦' },
  { label: 'USSD', emoji: '📱' },
];

/**
 * Order summary and payment. Pay starts a Paystack transaction (POST /payments/initiate) and sends the
 * learner to Paystack's own page, where they choose card, bank transfer or USSD; card details are
 * never typed into this site. Paystack sends them back to /checkout/[slug]/processing. The payment is
 * remembered first, so a learner who closed Paystack's tab finds a link here to check on it. A free
 * course enrols at once (POST /learner/courses/:slug/enroll).
 */
export function CheckoutForm({ course }: { course: CourseDetail }) {
  const api = useApiClient();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isFree = course.price === 0;
  const pending = pendingPaymentFor(course.slug, useSyncExternalStore(subscribePendingPayment, pendingPaymentSnapshot, () => null));

  async function handlePay(e: FormEvent) {
    e.preventDefault();
    if (isFree || busy) return;
    setError(null);
    setBusy(true);
    try {
      const session = await api.post<CheckoutSession>('/payments/initiate', { courseId: course.id, amount: course.price, currency: 'NGN' });
      if (session.mode === 'stub' || !/^https:\/\//.test(session.checkoutUrl ?? '')) {
        setError('Online payments are not switched on yet, so this course cannot be bought right now. Please try again later.');
        setBusy(false);
        return;
      }
      if (session.reference) savePendingPayment({ slug: course.slug, reference: session.reference, at: Date.now() });
      window.location.assign(session.checkoutUrl);
    } catch (err) {
      setError(err instanceof Error && err.message ? `We couldn’t start the payment: ${err.message}` : 'We couldn’t start the payment. Please try again.');
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 grid grid-cols-1 items-start gap-5 sm:mt-[44px] lg:grid-cols-[487px_minmax(0,546px)] lg:gap-[46px]">
      <form onSubmit={handlePay} className="min-w-0 rounded-3xl border-2 border-[#efe2d0] bg-[#fffdf9] px-5 pb-6 pt-6 sm:px-[42px] sm:pb-[36px] sm:pt-[44px]">
        {isFree ? (
          <>
            <h2 className="type-section-title text-[#1c0e04]">This course is free</h2>
            <p className="type-body mt-2 text-[#7a6655]">No payment needed. Enrol and every lesson opens straight away.</p>
          </>
        ) : (
          <>
            {pending && (
              <div className="mb-6 flex flex-col gap-3 rounded-xl border-2 border-[#f5d9a8] bg-[#fdf5e1] px-4 py-3 sm:flex-row sm:items-center sm:justify-between" role="status">
                <p className="flex items-start gap-2 text-[14px] leading-[22px] text-[#7a5200]">
                  <Clock className="mt-[3px] h-4 w-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                  You started paying for this course. If money left your account, check its status before paying again.
                </p>
                <Link
                  href={`/checkout/${course.slug}/processing?reference=${encodeURIComponent(pending.reference)}`}
                  className="flex h-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#d4920a] px-4 text-[14px] font-semibold text-[#7a5200] transition-colors hover:bg-[#fbecc8]"
                >
                  Check payment status
                </Link>
              </div>
            )}
            <h2 className="type-section-title text-[#1c0e04]">Payment Method</h2>
            <ul className="mt-[34px] grid grid-cols-3 gap-2.5 sm:gap-[18px]" aria-label="Ways to pay">
              {METHODS.map((m) => (
                <li
                  key={m.label}
                  className="flex h-[110px] min-w-0 flex-col items-center justify-center rounded-2xl border-[3px] border-[#efe2d0] bg-[#fffdf9] px-1 text-center type-body text-[#5a4636] sm:h-[130px]"
                >
                  <span className="text-[26px] leading-8" aria-hidden="true">
                    {m.emoji}
                  </span>
                  <span className="mt-[10px] max-w-[90px]">{m.label}</span>
                </li>
              ))}
            </ul>
            <p className="type-body mt-5 rounded-xl border-2 border-[#efe2d0] bg-[#fdf6ec] px-4 py-3 text-[#5a4636] sm:mt-[28px] sm:px-5 sm:py-4">
              You&apos;ll choose how to pay on Paystack&apos;s secure page, then come back here once the payment is confirmed.
            </p>
          </>
        )}

        {error && (
          <p className="mt-6 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}

        {isFree ? (
          <EnrolButton
            slug={course.slug}
            className="mt-5 flex h-12 w-full items-center justify-center gap-1.5 rounded-xl bg-brand-gradient font-body text-[16px] font-bold sm:mt-[22px] lg:h-[69px] lg:text-[22px] text-white shadow-lg shadow-brand/30 transition-opacity hover:opacity-90"
          >
            Enrol for Free
            <ArrowRight className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
          </EnrolButton>
        ) : (
          <button
            type="submit"
            disabled={busy || !api.isLoaded}
            className="mt-5 flex h-12 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-brand-gradient font-body text-[16px] font-bold sm:mt-[22px] lg:h-[69px] lg:text-[22px] text-white shadow-lg shadow-brand/30 transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {busy ? 'Opening Paystack…' : `Pay ${formatPrice(course.price)}`}
            {!busy && <ArrowRight className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />}
          </button>
        )}
        {!isFree && (
          <p className="type-small mt-4 flex items-center justify-center gap-2 text-[#a89282] sm:mt-[24px]">
            <Lock className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
            Secured by Paystack
          </p>
        )}
      </form>

      <section className="rounded-3xl border-2 border-[#efe2d0] bg-[#fffdf9] px-5 pb-6 pt-6 sm:px-[30px] sm:pb-[34px] sm:pt-[34px]" aria-labelledby="summary-title">
        <h2 id="summary-title" className="type-section-title text-[#1c0e04]">
          Order Summary
        </h2>
        <div className="mt-4 flex items-center gap-4 border-b-2 border-[#efe2d0] pb-5 sm:mt-[22px] sm:gap-[18px] sm:pb-[24px]">
          <Image src={course.image} alt="" width={196} height={196} unoptimized className="h-16 w-16 shrink-0 rounded-xl object-cover sm:h-[98px] sm:w-[98px]" />
          <div className="min-w-0">
            <p className="type-card-title text-[#1c0e04]">{course.title}</p>
            <p className="type-body mt-0.5 text-[#7a6655]">
              {course.instructor}
              {course.duration && ` · ${course.duration}`}
            </p>
            <div className="flex items-center gap-1.5">
              <Stars rating={course.rating} />
              <span className="type-small font-bold text-[#d4920a]">{course.rating.toFixed(1)}</span>
            </div>
          </div>
        </div>
        <dl className="type-body mt-4 space-y-4 text-[#7a6655] sm:mt-[17px]">
          <div className="flex justify-between gap-4 pt-[4px] type-section-title text-[#1c0e04]">
            <dt>Total</dt>
            <dd>{isFree ? '₦0' : formatPrice(course.price)}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
