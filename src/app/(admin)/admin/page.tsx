'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, ChevronRight, Clock, DollarSign, Download, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { apiClient } from '@/lib/api-client';
import { card, primaryButton, StatCard } from '@/components/instructor/studio-parts';
import { BarChart, Meter, outlineButton } from '@/components/admin/admin-parts';
import { useAdminOverview } from '@/hooks/use-admin-overview';
import { naira } from '@/lib/instructor-data';

/** Colours for the top categories, in order (the list has at most six, so the four repeat). */
const CATEGORY_TONES = [
  { bar: 'bg-brand-gradient', text: 'text-brand', track: 'bg-[#fbebe2]' },
  { bar: 'bg-[#1e2a78]', text: 'text-[#1e2a78]', track: 'bg-[#ecedf3]' },
  { bar: 'bg-[#0d5c3a]', text: 'text-[#0d5c3a]', track: 'bg-[#e6f0ea]' },
  { bar: 'bg-[#d4920a]', text: 'text-[#d4920a]', track: 'bg-[#fbf3e0]' },
];

/** A count, or a dash while it loads. */
const num = (n: number | undefined) => (n !== undefined ? n.toLocaleString('en-NG') : '–');

/** GET /health: whether the API and its database answer. */
function useSystemStatus() {
  return useQuery({
    queryKey: ['admin', 'health'],
    queryFn: () => apiClient.get<{ status: string; services?: { database?: string } }>('/health', { skipAuth: true }),
    refetchInterval: 60_000,
  });
}

/** Saves the overview figures as a CSV file. */
function exportReport(rows: [string, string | number][]) {
  const blob = new Blob([['Metric,Value', ...rows.map(([k, v]) => `${k},${v}`)].join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: `platform-overview-${new Date().toISOString().slice(0, 10)}.csv` }).click();
  URL.revokeObjectURL(url);
}

/**
 * /admin — platform overview (GET /admin/overview): users, published courses, revenue in the last 30 days and
 * courses waiting for review, with 30-day trends; sign-ups per month; what's waiting for an admin; and the
 * top categories. System status comes from GET /health.
 */
export default function AdminOverviewPage() {
  const health = useSystemStatus();
  const overview = useAdminOverview();
  const s = overview.data?.summary;
  const signups = overview.data?.monthlySignups ?? [];
  const categories = overview.data?.topCategories ?? [];
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const up = health.data?.status === 'ok' && health.data.services?.database !== 'down';

  const actions = [
    { label: 'Course Reviews', count: num(s?.pendingCourseReviews), color: 'text-[#d4920a]', href: '/admin/courses' },
    { label: 'Payout Requests', count: num(s?.pendingPayouts), color: 'text-[#0d5c3a]', href: '/admin/payouts' },
    { label: 'Instructor Verif.', count: num(s?.pendingInstructors), color: 'text-[#1e2a78]', href: '/admin/users?filter=pending' },
  ];

  const report: [string, string | number][] = [
    ['Total users', s?.totalUsers ?? ''],
    ['Active courses', s?.activeCourses ?? ''],
    ['Revenue last 30 days (NGN)', s?.monthlyRevenue ?? ''],
    ['Pending course reviews', s?.pendingCourseReviews ?? ''],
    ['Pending payout requests', s?.pendingPayouts ?? ''],
    ['Instructors awaiting approval', s?.pendingInstructors ?? ''],
    ...signups.map((m): [string, number] => [`Sign-ups ${m.month}`, m.count]),
  ];

  return (
    <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-12 pt-7 sm:px-6 lg:px-10 lg:pt-9">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="type-page-title text-[#1c0e04]">Platform Overview</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 font-body text-[15px] text-[#7a6655]">
            {today} ·
            <span className={cn('inline-flex items-center gap-1.5', health.isPending ? '' : up ? 'text-[#0d5c3a]' : 'text-[#b42318]')}>
              <span className={cn('h-2 w-2 rounded-full', health.isPending ? 'bg-[#c9b8a5]' : up ? 'bg-[#0d5c3a]' : 'bg-[#b42318]')} aria-hidden="true" />
              {health.isPending ? 'Checking systems…' : up ? 'All systems operational' : 'API not responding'}
            </span>
          </p>
          {overview.isError && (
            <p role="alert" className="mt-2 font-body text-[14px] text-[#b42318]">
              The figures couldn&apos;t be loaded.{' '}
              <button type="button" onClick={() => overview.refetch()} className="cursor-pointer font-semibold underline underline-offset-2">
                Try again
              </button>
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => exportReport(report)} disabled={!s} className={cn(outlineButton, !s && 'cursor-not-allowed opacity-60')}>
            <Download className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Export Report
          </button>
          <button type="button" disabled title="Platform settings are coming soon" className={cn(primaryButton, 'cursor-not-allowed opacity-60')}>
            Platform Settings
          </button>
        </div>
      </div>

      <section className="mt-7 grid grid-cols-2 gap-3 sm:gap-4 min-[1100px]:grid-cols-4" aria-label="Platform numbers">
        <StatCard icon={<Users className="h-5 w-5 text-[#1e2a78]" strokeWidth={1.9} />} tint="bg-[#ecedf3]" label="Total Users" value={num(s?.totalUsers)} trend={s?.usersTrend} />
        <StatCard icon={<BookOpen className="h-5 w-5 text-brand" strokeWidth={1.9} />} tint="bg-[#fbebe2]" label="Active Courses" value={num(s?.activeCourses)} trend={s?.coursesTrend} />
        <StatCard icon={<DollarSign className="h-5 w-5 text-[#0d5c3a]" strokeWidth={1.9} />} tint="bg-[#e6f0ea]" label="Monthly Revenue" value={s ? naira(s.monthlyRevenue) : '–'} trend={s?.revenueTrend} />
        <StatCard icon={<Clock className="h-5 w-5 text-[#d4920a]" strokeWidth={1.9} />} tint="bg-[#fbf3e0]" label="Pending Reviews" value={num(s?.pendingCourseReviews)} />
      </section>

      {/* Breakpoints in rem so the 3-column one sorts after md (48rem) and wins from 1100px up. */}
      <div className="mt-7 grid gap-6 md:grid-cols-2 min-[68.75rem]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <section className={cn(card, 'p-6 md:col-span-2 min-[68.75rem]:col-span-1')} aria-labelledby="growth-title">
          <h2 id="growth-title" className="type-section-title text-[#1c0e04]">
            Platform Growth · last 12 months
          </h2>
          {overview.isPending ? (
            <div className="mt-8 h-[222px] animate-pulse rounded-xl bg-[#f3e9dc]" aria-label="Loading sign-ups" />
          ) : (
            <BarChart values={signups.map((m) => m.count)} labels={signups.map((m) => m.label)} format={(n) => `${n.toLocaleString('en-NG')} sign-ups`} className="mt-8" />
          )}
        </section>

        <section className={cn(card, 'p-6')} aria-labelledby="actions-title">
          <h2 id="actions-title" className="type-section-title text-[#1c0e04]">
            Pending Actions
          </h2>
          <ul className="mt-4 divide-y divide-[#efe2d0]">
            {actions.map((a) => {
              const row = (
                <>
                  <span className="text-[15px] text-[#3d2b1f]">{a.label}</span>
                  <span className="flex items-center gap-1">
                    <span className={cn('font-display text-[20px] font-extrabold', a.color)}>{a.count}</span>
                    {a.href && <ChevronRight className="h-4 w-4 text-[#c9b8a5] transition-transform group-hover:translate-x-0.5" strokeWidth={2} aria-hidden="true" />}
                  </span>
                </>
              );
              return (
                <li key={a.label}>
                  {a.href ? (
                    <Link href={a.href} className="group flex items-center justify-between py-3.5 font-body hover:text-[#1e2a78]">
                      {row}
                    </Link>
                  ) : (
                    <div className="flex items-center justify-between py-3.5 font-body">{row}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section className={cn(card, 'p-6')} aria-labelledby="categories-title">
          <h2 id="categories-title" className="type-section-title text-[#1c0e04]">
            Top Categories
          </h2>
          <div className="mt-5 space-y-4">
            {overview.isPending ? (
              Array.from({ length: 4 }, (_, i) => <div key={i} className="h-9 animate-pulse rounded-lg bg-[#f3e9dc]" />)
            ) : categories.length === 0 ? (
              <p className="font-body text-[14px] text-[#7a6655]">No published courses yet.</p>
            ) : (
              categories.map((c, i) => <Meter key={c.label} label={c.label} percent={c.percent} {...CATEGORY_TONES[i % CATEGORY_TONES.length]} />)
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
