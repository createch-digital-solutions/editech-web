'use client';

import { useState } from 'react';
import { BookOpen, DollarSign, UserPlus, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { card, StatCard, StudioError, StudioLoading, td, th } from '@/components/instructor/studio-parts';
import { BarChart, chip } from '@/components/admin/admin-parts';
import { useAdminAnalytics } from '@/hooks/use-admin-analytics';
import { naira } from '@/lib/instructor-data';
import type { AdminAnalytics, AdminAnalyticsPeriod } from '@/types/admin-analytics';

const RANGES: { period: AdminAnalyticsPeriod; label: string }[] = [
  { period: 'today', label: 'Today' },
  { period: '7d', label: '7 days' },
  { period: '30d', label: '30 days' },
  { period: '90d', label: '3 months' },
  { period: '1y', label: '1 year' },
  { period: 'all', label: 'All time' },
];

const METRICS = [
  { key: 'newUsers', label: 'New users', format: (n: number) => `${n.toLocaleString('en-NG')} new users` },
  { key: 'activeLearners', label: 'Active learners', format: (n: number) => `${n.toLocaleString('en-NG')} active learners` },
  { key: 'enrolments', label: 'Enrolments', format: (n: number) => `${n.toLocaleString('en-NG')} enrolments` },
  { key: 'revenue', label: 'Revenue', format: naira },
] as const;
type Metric = (typeof METRICS)[number]['key'];

/** "1 Nov – 30 Nov 2026". */
function rangeText(data: AdminAnalytics, period: AdminAnalyticsPeriod) {
  if (period === 'all') return 'All time';
  const from = new Date(data.range.from);
  const to = new Date(data.range.to);
  const day = (d: Date, year: boolean) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) });
  return from.toDateString() === to.toDateString() ? day(to, true) : `${day(from, from.getFullYear() !== to.getFullYear())} – ${day(to, true)}`;
}

/** A share of a whole as a whole percentage; 0 when there is no whole. */
const share = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/**
 * /admin/analytics — SCRUM-83: platform-wide figures for a chosen range (GET /admin/analytics). Revenue,
 * enrolments, active learners and new users with their change on the range before; growth over the range;
 * where the revenue goes (platform fees, instructor earnings, categories); and the top courses, ranked by
 * enrolments or revenue. Choosing another range recalculates everything.
 */
export default function PlatformAnalyticsPage() {
  const [period, setPeriod] = useState<AdminAnalyticsPeriod>('30d');
  const [metric, setMetric] = useState<Metric>('newUsers');
  const [rankBy, setRankBy] = useState<'enrolments' | 'revenue'>('enrolments');
  const { data, isPending, isError, isPlaceholderData, refetch } = useAdminAnalytics(period);
  const rangeLabel = RANGES.find((r) => r.period === period)?.label ?? '';

  return (
    <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-12 pt-7 sm:px-6 lg:px-10 lg:pt-9">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="type-page-title text-[#1c0e04]">Platform Analytics</h1>
          {data && <p className="mt-1 font-body text-[15px] text-[#7a6655]">{rangeText(data, period)}</p>}
        </div>
        <div role="group" aria-label="Date range" className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          {RANGES.map((r) => (
            <button key={r.period} type="button" onClick={() => setPeriod(r.period)} aria-pressed={period === r.period} className={cn(chip(period === r.period), 'h-10 rounded-xl px-5')}>
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {isPending ? (
        <StudioLoading cards={4} />
      ) : isError || !data ? (
        <StudioError onRetry={() => refetch()} />
      ) : (
        // While a newly chosen range loads, the last one stays, faded.
        <div className={cn('transition-opacity', isPlaceholderData && 'opacity-60')} aria-busy={isPlaceholderData}>
          <Dashboard data={data} period={period} rangeLabel={rangeLabel} metric={metric} onMetric={setMetric} rankBy={rankBy} onRankBy={setRankBy} />
        </div>
      )}
    </main>
  );
}

function Dashboard({
  data,
  period,
  rangeLabel,
  metric,
  onMetric,
  rankBy,
  onRankBy,
}: {
  data: AdminAnalytics;
  period: AdminAnalyticsPeriod;
  rangeLabel: string;
  metric: Metric;
  onMetric: (m: Metric) => void;
  rankBy: 'enrolments' | 'revenue';
  onRankBy: (r: 'enrolments' | 'revenue') => void;
}) {
  const s = data.summary;
  // "All time" has no earlier period to compare with.
  const trend = (n: number) => (period === 'all' ? undefined : n);
  const during = period === 'today' ? 'today' : period === 'all' ? 'all time' : `the last ${rangeLabel}`;
  const chosen = METRICS.find((m) => m.key === metric) ?? METRICS[0];
  const series = data.activitySeries;
  const feesShare = share(s.platformFees, s.totalRevenue);
  const categories = data.categoryBreakdown.filter((c) => c.revenue > 0).slice(0, 5);
  const categoryTotal = categories.reduce((n, c) => n + c.revenue, 0);
  const courses = [...data.topCourses].sort((a, b) =>
    rankBy === 'revenue' ? b.revenue - a.revenue || b.periodEnrolments - a.periodEnrolments : b.periodEnrolments - a.periodEnrolments || b.revenue - a.revenue
  );

  return (
    <>
      <section className="mt-7 grid grid-cols-2 gap-3 sm:gap-4 min-[1100px]:grid-cols-4" aria-label={`Figures for ${rangeLabel}`}>
        <StatCard icon={<DollarSign className="h-5 w-5 text-[#0d5c3a]" strokeWidth={1.9} />} tint="bg-[#e6f0ea]" label="Total Revenue" value={naira(s.totalRevenue)} trend={trend(s.trends.revenue)} />
        <StatCard icon={<BookOpen className="h-5 w-5 text-brand" strokeWidth={1.9} />} tint="bg-[#fbebe2]" label="Enrolments" value={s.totalEnrolments.toLocaleString('en-NG')} trend={trend(s.trends.enrolments)} />
        <StatCard icon={<Users className="h-5 w-5 text-[#1e2a78]" strokeWidth={1.9} />} tint="bg-[#ecedf3]" label="Active Learners" value={s.activeLearners.toLocaleString('en-NG')} trend={trend(s.trends.activeLearners)} />
        <StatCard icon={<UserPlus className="h-5 w-5 text-[#d4920a]" strokeWidth={1.9} />} tint="bg-[#fbf3e0]" label="New Users" value={s.newUsers.toLocaleString('en-NG')} trend={trend(s.trends.newUsers)} />
      </section>
      {period !== 'all' && <p className="mt-2 font-body text-[13px] text-[#a08a78]">Changes compare with the same length of time just before.</p>}

      <div className="mt-6 grid gap-6 min-[1000px]:grid-cols-[minmax(0,1fr)_360px]">
        <section className={cn(card, 'min-w-0 p-5 sm:p-6')} aria-labelledby="growth-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="growth-title" className="type-section-title text-[#1c0e04]">
              Growth over time
            </h2>
            <div role="group" aria-label="Show" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]">
              {METRICS.map((m) => (
                <button key={m.key} type="button" onClick={() => onMetric(m.key)} aria-pressed={metric === m.key} className={chip(metric === m.key)}>
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          {series.length === 0 ? (
            <p className="py-16 text-center font-body text-[14px] text-[#7a6655]">No activity in this period.</p>
          ) : (
            <BarChart
              values={series.map((p) => p[metric])}
              labels={series.map((p) => p.label)}
              format={chosen.format}
              showLabels={series.length <= 14}
              className="mt-8"
            />
          )}
          {series.length > 14 && (
            <p className="mt-2 flex justify-between font-body text-[12px] text-[#a08a78]" aria-hidden="true">
              <span>{series[0].label}</span>
              <span>{series.at(-1)?.label}</span>
            </p>
          )}
        </section>

        <section className={cn(card, 'p-5 sm:p-6')} aria-labelledby="revenue-title">
          <h2 id="revenue-title" className="type-section-title text-[#1c0e04]">
            Revenue Breakdown
          </h2>
          <p className="mt-3 font-display text-[28px] font-extrabold leading-9 text-[#1c0e04]">{naira(s.totalRevenue)}</p>
          <p className="font-body text-[13px] text-[#7a6655]">
            from {s.totalTransactions.toLocaleString('en-NG')} {s.totalTransactions === 1 ? 'sale' : 'sales'}
          </p>

          <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-[#efe2d0]" role="img" aria-label={`Platform fees ${feesShare}%, instructor earnings ${s.totalRevenue > 0 ? 100 - feesShare : 0}%`}>
            <div className="h-full bg-[#1e2a78]" style={{ width: `${feesShare}%` }} />
            <div className="h-full bg-[#0d5c3a]" style={{ width: `${s.totalRevenue > 0 ? 100 - feesShare : 0}%` }} />
          </div>
          <dl className="mt-4 space-y-2.5 font-body text-[14px]">
            <div className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2 text-[#3d2b1f]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#1e2a78]" aria-hidden="true" />
                Platform fees
              </dt>
              <dd className="font-bold text-[#1c0e04]">{naira(s.platformFees)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2 text-[#3d2b1f]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0d5c3a]" aria-hidden="true" />
                Instructor earnings
              </dt>
              <dd className="font-bold text-[#1c0e04]">{naira(s.instructorEarnings)}</dd>
            </div>
          </dl>

          <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-[#efe2d0] pt-4 font-body">
            <div>
              <dt className="text-[12px] text-[#7a6655]">Completion rate</dt>
              <dd className="font-display text-[18px] font-bold text-[#1c0e04]">{s.completionRate}%</dd>
            </div>
            <div>
              <dt className="text-[12px] text-[#7a6655]">Sales per new user</dt>
              <dd className="font-display text-[18px] font-bold text-[#1c0e04]">{s.conversionRate}%</dd>
            </div>
          </dl>

          <h3 className="mt-5 border-t border-[#efe2d0] pt-4 font-display text-[15px] font-bold text-[#1c0e04]">By category</h3>
          {categories.length === 0 ? (
            <p className="mt-2 font-body text-[13px] text-[#7a6655]">No sales in this period.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {categories.map((c) => (
                <li key={c.category}>
                  <div className="flex items-center justify-between gap-3 font-body text-[14px]">
                    <span className="truncate text-[#3d2b1f]">{c.category}</span>
                    <span className="shrink-0 font-bold text-[#1c0e04]">{naira(c.revenue)}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-[#fbebe2]" role="meter" aria-label={`${c.category} share of revenue`} aria-valuenow={share(c.revenue, categoryTotal)} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${share(c.revenue, categoryTotal)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className={cn(card, 'mt-6 overflow-hidden')} aria-labelledby="top-title">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-4 pt-5 sm:px-6">
          <h2 id="top-title" className="type-section-title text-[#1c0e04]">
            Top Courses
          </h2>
          <div role="group" aria-label="Rank by" className="flex gap-1.5">
            <button type="button" onClick={() => onRankBy('enrolments')} aria-pressed={rankBy === 'enrolments'} className={chip(rankBy === 'enrolments')}>
              By enrolments
            </button>
            <button type="button" onClick={() => onRankBy('revenue')} aria-pressed={rankBy === 'revenue'} className={chip(rankBy === 'revenue')}>
              By revenue
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="border-y border-[#efe2d0] bg-[#fdf6ec]">
              <tr>
                <th scope="col" className={cn(th, 'w-12')}>#</th>
                <th scope="col" className={th}>Course</th>
                <th scope="col" className={th}>Category</th>
                <th scope="col" className={th}>Enrolments</th>
                <th scope="col" className={th}>Revenue</th>
                <th scope="col" className={th}>Rating</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efe2d0]">
              {courses.map((c, i) => (
                <tr key={c.id}>
                  <td className={cn(td, 'font-display font-bold text-[#a08a78]')}>{i + 1}</td>
                  <th scope="row" className={cn(td, 'max-w-[320px] whitespace-normal text-left')}>
                    <span className="block font-semibold text-[#1c0e04]">{c.title}</span>
                    <span className="block text-[13px] font-normal text-[#7a6655]">{c.instructorName}</span>
                  </th>
                  <td className={cn(td, 'text-[#3d2b1f]')}>{c.category}</td>
                  <td className={cn(td, 'text-[#3d2b1f]', rankBy === 'enrolments' && 'font-semibold text-[#1c0e04]')}>
                    {c.periodEnrolments.toLocaleString('en-NG')}
                    <span className="block text-[12px] font-normal text-[#a08a78]">{c.enrolments.toLocaleString('en-NG')} all time</span>
                  </td>
                  <td className={cn(td, 'text-[#3d2b1f]', rankBy === 'revenue' && 'font-semibold text-[#1c0e04]')}>{naira(c.revenue)}</td>
                  <td className={cn(td, 'text-[#3d2b1f]')}>{c.averageRating > 0 ? `${c.averageRating.toFixed(1)}★` : '—'}</td>
                </tr>
              ))}
              {courses.length === 0 && (
                <tr>
                  <td colSpan={6} className={cn(td, 'py-10 text-center text-[#7a6655]')}>
                    No published courses yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="border-t border-[#efe2d0] px-5 py-3 font-body text-[13px] text-[#a08a78] sm:px-6">Enrolments and revenue are for {during}.</p>
      </section>
    </>
  );
}
