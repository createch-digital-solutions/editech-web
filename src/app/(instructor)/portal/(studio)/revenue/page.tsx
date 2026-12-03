'use client';

import { useState } from 'react';
import Link from 'next/link';
import { DollarSign, TrendingUp, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';
import { card, primaryButton, RevenueChart, StatCard, StudioError, StudioLoading, td, th } from '@/components/instructor/studio-parts';
import { useRevenue } from '@/hooks/use-instructor-data';
import { INSTRUCTOR_SHARE, last12Months, naira, percentChange, sum } from '@/lib/instructor-data';

const PERIODS = [
  { months: 1, label: 'This Month' },
  { months: 3, label: '3 Months' },
  { months: 12, label: '12 Months' },
] as const;

/**
 * /portal/revenue — earnings from GET /instructor/revenue?period=12m: all-time totals, the last 12 months
 * by month, the split between instructor and platform for the chosen period, and all-time earnings by course.
 */
export default function RevenuePage() {
  const [months, setMonths] = useState<(typeof PERIODS)[number]['months']>(1);
  const { data, isPending, isError, refetch } = useRevenue('12m');

  const earnings = data ? last12Months(data.earningsChart, (p) => p.earnings) : [];
  const gross = data ? last12Months(data.earningsChart, (p) => p.grossSales) : [];
  const thisMonth = earnings.at(-1) ?? 0;
  const lastMonth = earnings.at(-2) ?? 0;
  const periodEarnings = sum(earnings.slice(-months));
  const periodGross = sum(gross.slice(-months));
  // The split as actually charged, or the standard one before the first sale.
  const sharePercent = periodGross > 0 ? Math.round((periodEarnings / periodGross) * 100) : Math.round(INSTRUCTOR_SHARE * 100);
  const s = data?.summary;
  const periodLabel = PERIODS.find((p) => p.months === months)?.label.toLowerCase();

  return (
    <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-12 pt-7 sm:px-6 lg:px-10 lg:pt-9">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="type-page-title text-[#1c0e04]">Revenue</h1>
        <div role="group" aria-label="Period" className="flex gap-2">
          {PERIODS.map((p) => (
            <button
              key={p.months}
              type="button"
              onClick={() => setMonths(p.months)}
              aria-pressed={months === p.months}
              className={cn(
                'h-10 cursor-pointer rounded-xl border px-4 font-body text-[14px] transition-colors',
                months === p.months ? 'border-[#0d5c3a] bg-[#eefaf3] font-semibold text-[#0d5c3a]' : 'border-[#e8d5bb] bg-[#fffdf9] text-[#7a6655] hover:text-[#0d5c3a]'
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {isPending ? (
        <StudioLoading />
      ) : isError || !s ? (
        <StudioError onRetry={() => refetch()} />
      ) : (
        <>
          <section className="mt-7 grid grid-cols-2 gap-3 sm:gap-4 min-[1000px]:grid-cols-3" aria-label="Totals">
            <StatCard
              icon={<DollarSign className="h-5 w-5 text-[#0d5c3a]" strokeWidth={1.9} />}
              tint="bg-[#e6f0ea]"
              label="Total Earnings"
              value={naira(s.totalEarnings)}
              trend={percentChange(s.totalEarnings, s.totalEarnings - thisMonth)}
            />
            <StatCard
              icon={<TrendingUp className="h-5 w-5 text-brand" strokeWidth={1.9} />}
              tint="bg-[#fbebe2]"
              label="This Month"
              value={naira(thisMonth)}
              trend={percentChange(thisMonth, lastMonth)}
            />
            <StatCard icon={<Wallet className="h-5 w-5 text-[#d4920a]" strokeWidth={1.9} />} tint="bg-[#fbf3e0]" label="Pending Payout" value={naira(s.pendingPayouts)} />
          </section>

          <div className="mt-6 grid gap-6 min-[1000px]:grid-cols-[minmax(0,1fr)_340px]">
            <section className={cn(card, 'p-6')} aria-labelledby="monthly-title">
              <h2 id="monthly-title" className="type-section-title text-[#1c0e04]">
                Monthly Earnings · last 12 months
              </h2>
              <RevenueChart values={earnings} highlight={months} className="mt-8" />
            </section>

            <section className={cn(card, 'flex flex-col p-6')} aria-labelledby="split-title">
              <h2 id="split-title" className="type-section-title text-[#1c0e04]">
                Revenue Split
              </h2>
              <p className="mt-0.5 font-body text-[13px] text-[#a08a78]">{periodLabel === 'this month' ? 'This month' : `Last ${periodLabel}`}</p>
              <div
                className="relative mx-auto mt-5 h-[132px] w-[132px] rounded-full"
                style={{ background: `conic-gradient(#0d5c3a 0 ${sharePercent}%, #fbe0d0 ${sharePercent}% 100%)` }}
                role="img"
                aria-label={`You keep ${sharePercent}%, the platform fee is ${100 - sharePercent}%`}
              >
                <span className="absolute inset-[18px] flex items-center justify-center rounded-full bg-[#fffdf9] font-display text-[22px] font-bold text-[#0d5c3a]">
                  {sharePercent}%
                </span>
              </div>
              <dl className="mt-6 divide-y divide-[#efe2d0] border-y border-[#efe2d0] font-body text-[14px]">
                <div className="flex items-center justify-between py-3">
                  <dt className="text-[#3d2b1f]">Your share ({sharePercent}%)</dt>
                  <dd className="font-bold text-[#0d5c3a]">{naira(periodEarnings)}</dd>
                </div>
                <div className="flex items-center justify-between py-3">
                  <dt className="text-[#3d2b1f]">Platform fee ({100 - sharePercent}%)</dt>
                  <dd className="font-bold text-[#7a6655]">{naira(periodGross - periodEarnings)}</dd>
                </div>
              </dl>
              <Link href="/portal/payouts/withdraw" className={cn(primaryButton, 'mt-6 w-full')}>
                Request Payout
              </Link>
            </section>
          </div>

          <section className={cn(card, 'mt-6 overflow-hidden')} aria-labelledby="by-course-title">
            <h2 id="by-course-title" className="px-5 pb-3 pt-5 font-display text-[16px] font-bold text-[#1c0e04]">
              Earnings by course <span className="font-body text-[13px] font-normal text-[#a08a78]">· all time</span>
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px]">
                <thead className="border-y border-[#efe2d0] bg-[#fdf6ec]">
                  <tr>
                    <th scope="col" className={th}>Course</th>
                    <th scope="col" className={th}>Students</th>
                    <th scope="col" className={th}>Gross</th>
                    <th scope="col" className={th}>Your share</th>
                    <th scope="col" className={th}>Avg / paid student</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#efe2d0]">
                  {data.courseBreakdown.map((r) => (
                    <tr key={r.courseId}>
                      <th scope="row" className={cn(td, 'text-left font-semibold text-[#1c0e04]')}>{r.title}</th>
                      <td className={cn(td, 'text-[#3d2b1f]')}>{r.enrolments.toLocaleString('en-NG')}</td>
                      <td className={cn(td, 'text-[#3d2b1f]')}>{naira(r.grossSales)}</td>
                      <td className={cn(td, 'font-semibold text-[#0d5c3a]')}>{naira(r.earnings)}</td>
                      <td className={cn(td, 'text-[#3d2b1f]')}>{r.paidEnrolments ? naira(r.grossSales / r.paidEnrolments) : '—'}</td>
                    </tr>
                  ))}
                  {data.courseBreakdown.length === 0 && (
                    <tr>
                      <td colSpan={5} className={cn(td, 'py-10 text-center text-[#7a6655]')}>
                        Your earnings will show here once your first course is live and selling.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
