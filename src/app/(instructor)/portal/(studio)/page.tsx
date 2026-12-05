'use client';

import Link from 'next/link';
import { useUser } from '@clerk/nextjs';
import { BookOpen, DollarSign, Plus, Star, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { card, RevenueChart, StatCard, StatusPill, StudioError, StudioLoading } from '@/components/instructor/studio-parts';
import { useAnalytics } from '@/hooks/use-instructor-data';
import { COURSE_STATUS, last12Months, naira, percentChange, sum } from '@/lib/instructor-data';

function greeting(hour: number) {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/**
 * /portal — instructor home (GET /instructor/analytics?period=12m): greeting, students / revenue / rating /
 * completion, earnings and new enrolments over the last 12 months, and their courses with each one's
 * completion rate.
 */
export default function InstructorDashboardPage() {
  const { user } = useUser();
  const { data, isPending, isError, refetch } = useAnalytics('12m');

  const monthly = data ? last12Months(data.earningsChart, (p) => p.earnings) : [];
  const thisMonth = monthly.at(-1) ?? 0;
  const lastMonth = monthly.at(-2) ?? 0;
  const enrolments = data ? last12Months(data.enrolmentTrends, (p) => p.newEnrolments) : [];
  const newThisMonth = enrolments.at(-1) ?? 0;
  const o = data?.overview;
  const live = o?.publishedCourses ?? 0;
  const others = (o?.totalCourses ?? 0) - live;

  return (
    <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-12 pt-7 sm:px-6 lg:px-10 lg:pt-9">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="type-page-title text-[#1c0e04]">
            {greeting(new Date().getHours())}
            {user?.firstName ? `, ${user.firstName}` : ''} <span aria-hidden="true">👋</span>
          </h1>
          {o && (
            <p className="mt-1 font-body text-[15px] text-[#7a6655]">
              {live} {live === 1 ? 'course' : 'courses'} live · {others} not yet live · {naira(thisMonth)} earned this month
            </p>
          )}
        </div>
        <Link
          href="/portal/courses/new"
          className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-brand-gradient px-5 font-body text-[15px] font-semibold text-white shadow-md shadow-brand/30 transition-opacity hover:opacity-90"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
          Create Course
        </Link>
      </div>

      {isPending ? (
        <StudioLoading cards={4} />
      ) : isError || !o ? (
        <StudioError onRetry={() => refetch()} />
      ) : (
        <>
          <section className="mt-7 grid grid-cols-2 gap-3 sm:gap-4 min-[1100px]:grid-cols-4" aria-label="Your numbers">
            <StatCard
              icon={<Users className="h-5 w-5 text-[#0d5c3a]" strokeWidth={1.9} />}
              tint="bg-[#e6f0ea]"
              label="Total Students"
              value={o.totalStudents.toLocaleString('en-NG')}
              trend={percentChange(o.totalStudents, o.totalStudents - newThisMonth)}
            />
            <StatCard
              icon={<DollarSign className="h-5 w-5 text-brand" strokeWidth={1.9} />}
              tint="bg-[#fbebe2]"
              label="Revenue (Month)"
              value={naira(thisMonth)}
              trend={percentChange(thisMonth, lastMonth)}
            />
            <StatCard
              icon={<Star className="h-5 w-5 text-[#d4920a]" strokeWidth={1.9} />}
              tint="bg-[#fbf3e0]"
              label={o.totalReviews ? `Avg Rating · ${o.totalReviews} ${o.totalReviews === 1 ? 'review' : 'reviews'}` : 'Avg Rating'}
              value={o.totalReviews ? o.averageRating.toFixed(1) : '—'}
            />
            <StatCard
              icon={<BookOpen className="h-5 w-5 text-[#1e2a78]" strokeWidth={1.9} />}
              tint="bg-[#ecedf3]"
              label="Completion Rate"
              value={o.totalEnrolments ? `${Math.round(o.overallCompletionRate)}%` : '—'}
            />
          </section>

          <div className="mt-7 grid gap-6 min-[1000px]:grid-cols-[minmax(0,1fr)_340px]">
            <section className={cn(card, 'p-6')} aria-labelledby="revenue-title">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="revenue-title" className="type-section-title text-[#1c0e04]">
                  Earnings · last 12 months
                </h2>
                <span className="rounded-full border border-[#0d5c3a]/20 bg-[#e6f0ea] px-3 py-1 font-body text-[13px] font-bold text-[#0d5c3a]">
                  {naira(sum(monthly))} total
                </span>
              </div>
              <RevenueChart values={monthly} className="mt-8" />
            </section>

            <section className={cn(card, 'p-6 min-[1000px]:col-start-1')} aria-labelledby="enrolments-title">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="enrolments-title" className="type-section-title text-[#1c0e04]">
                  New enrolments · last 12 months
                </h2>
                <span className="rounded-full border border-[#1e2a78]/20 bg-[#ecedf3] px-3 py-1 font-body text-[13px] font-bold text-[#1e2a78]">
                  {sum(enrolments).toLocaleString('en-NG')} total
                </span>
              </div>
              <RevenueChart
                values={enrolments}
                format={(n) => `${n.toLocaleString('en-NG')} ${n === 1 ? 'enrolment' : 'enrolments'}`}
                label="New enrolments per month"
                className="mt-8"
              />
            </section>

            {/* Desktop: beside both charts. */}
            <section id="my-courses" className="scroll-mt-24 min-[1000px]:col-start-2 min-[1000px]:row-span-2 min-[1000px]:row-start-1" aria-labelledby="courses-title">
              <h2 id="courses-title" className="type-section-title text-[#1c0e04]">
                My Courses
              </h2>
              {data.courseMetrics.length === 0 ? (
                <div className={cn(card, 'mt-4 px-5 py-6 text-center')}>
                  <p className="font-body text-[14px] text-[#7a6655]">You haven&apos;t created a course yet.</p>
                  <Link href="/portal/courses/new" className="mt-2 inline-block font-body text-[14px] font-semibold text-brand hover:text-brand-light">
                    Create your first course
                  </Link>
                </div>
              ) : (
                <ul className="mt-4 space-y-3">
                  {data.courseMetrics.map((c) => {
                    const status = COURSE_STATUS[c.status] ?? 'Draft';
                    return (
                      <li key={c.courseId} className={cn(card, 'px-5 py-4')}>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="font-display text-[16px] font-bold text-[#1c0e04]">{c.title}</h3>
                            <p className="mt-1 font-body text-[13px] text-[#7a6655]">
                              {c.enrolments.toLocaleString('en-NG')} {c.enrolments === 1 ? 'student' : 'students'}
                              {c.reviewCount > 0 && ` · ${c.averageRating.toFixed(1)}★`}
                            </p>
                          </div>
                          <StatusPill status={status} />
                        </div>
                        {c.enrolments > 0 && (
                          <div className="mt-3">
                            <div className="flex items-center justify-between font-body text-[12px]">
                              <span className="text-[#7a6655]">Completed</span>
                              <span className="font-bold text-[#0d5c3a]">{Math.round(c.completionRate)}%</span>
                            </div>
                            <div
                              className="mt-1 h-1.5 rounded-full bg-[#e6f0ea]"
                              role="meter"
                              aria-label={`${c.title} completion rate`}
                              aria-valuenow={Math.round(c.completionRate)}
                              aria-valuemin={0}
                              aria-valuemax={100}
                            >
                              <div className="h-full rounded-full bg-[#0d5c3a]" style={{ width: `${Math.min(100, c.completionRate)}%` }} />
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </main>
  );
}
