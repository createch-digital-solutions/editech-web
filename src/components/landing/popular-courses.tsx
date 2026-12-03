import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Star } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatPrice, type CourseBadge, type CourseSummary } from '@/lib/learner-data';
import { CenteredRow } from './centered-row';

const badgeStyles: Record<CourseBadge, string> = {
  Bestseller: 'border-brand/30 bg-brand/15 text-brand',
  New: 'border-[#1e2a78]/30 bg-[#1e2a78]/15 text-[#1e2a78]',
  Free: 'border-green-700/30 bg-green-700/15 text-green-700',
};

/** The most-enrolled published courses (GET /courses sorted by enrolments); hidden when there are none. */
export function PopularCourses({ courses }: { courses: CourseSummary[] }) {
  if (courses.length === 0) return null;
  return (
    // The showcase above ends with 72px of its own (kept for when this section is hidden), so 3px more makes the design's 75px.
    <section className="bg-[#fdf6ec] pb-14 pt-0 sm:px-6 sm:pb-[70px] sm:pt-[3px]">
      <div className="mx-auto max-w-[1058px]">
        <h2 className="px-6 text-center font-display text-[32px] font-extrabold leading-10 tracking-[-0.01em] text-[#1c0e04] sm:px-0">
          Popular Courses
        </h2>

        {/* Phones: a row to swipe through, opening on a card in the middle. Tablets: two to a row; desktop: four. */}
        <CenteredRow
          label="Popular courses"
          className="mt-[29px] flex snap-x snap-mandatory gap-3 overflow-x-auto px-6 pb-3 [scrollbar-width:none] max-sm:pt-1 sm:mx-auto sm:mt-[29px] sm:grid sm:max-w-[518px] sm:grid-cols-2 sm:gap-[22px] sm:overflow-visible sm:px-0 sm:pb-0 lg:max-w-none lg:grid-cols-4 [&::-webkit-scrollbar]:hidden"
        >
          {courses.map((course) => (
            <article
              key={course.id}
              className="relative flex w-[66%] shrink-0 snap-center flex-col overflow-hidden rounded-2xl sm:w-auto border border-[#e8d5bb] bg-[#fffdf9] shadow-sm transition-shadow hover:shadow-md"
            >
              <div className="relative">
                <Image src={course.image} alt={course.imageAlt} width={248} height={140} unoptimized className="aspect-[248/140] w-full object-cover" />
                {/* Left-side tint with a hard edge at 61.3%, matching the design (same pattern as the showcase cards). */}
                <div className="absolute inset-y-0 left-0 hidden w-[61.3%] bg-gradient-to-t from-[#1c1008]/50 to-transparent to-50% sm:block" />
                {course.badge && (
                  <span
                    className={cn(
                      'absolute left-3 top-[11px] rounded-full border px-2.5 py-1 font-body text-[10px] font-bold leading-[14px] max-sm:bg-white/95 max-sm:shadow-sm',
                      badgeStyles[course.badge]
                    )}
                  >
                    {course.badge}
                  </span>
                )}
              </div>

              <div className="flex flex-1 flex-col px-3 pb-3 pt-3 sm:px-[14px] sm:pb-[13px] sm:pt-[15px]">
                <h3 className="line-clamp-2 min-h-10 font-display text-[15px] font-bold leading-5 text-[#1c0e04] sm:line-clamp-none sm:min-h-0 sm:text-[13px] sm:leading-[17px]">
                  <Link href={`/courses/${course.slug}`} className="after:absolute after:inset-0 focus:outline-none">
                    {course.title}
                  </Link>
                </h3>
                <p className="mt-1.5 font-body text-[12px] leading-4 text-[#7a6655] sm:mt-[9px] sm:text-[11px]">{course.instructor}</p>

                <div className="mt-2 flex items-center justify-between max-sm:mb-4 sm:px-[30px]">
                  <div className="flex items-center gap-[5px]">
                    <div className="flex gap-px" aria-label={`Rated ${course.rating.toFixed(1)} out of 5`}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          aria-hidden="true"
                          className={cn('h-3 w-3 text-brand-light sm:h-[9px] sm:w-[9px]', n <= Math.floor(course.rating) && 'fill-brand-light')}
                        />
                      ))}
                    </div>
                    <span className="font-body text-[12px] font-bold text-brand-light sm:text-[11px]">{course.rating.toFixed(1)}</span>
                  </div>
                  <span className="text-right font-body text-[12px] leading-[18px] text-[#ad9989] sm:text-[11px]">
                    {course.students}
                    <span className="sm:hidden"> </span>
                    <br className="hidden sm:block" />
                    students
                  </span>
                </div>

                <div className="mt-auto flex items-center justify-between pt-[6px] max-sm:border-t max-sm:border-[#f0e4d4] max-sm:pt-4">
                  <span className={cn('font-display text-[14px] font-bold sm:text-base', course.price === 0 ? 'text-[#0d5c3a]' : 'text-[#1c0e04]')}>{formatPrice(course.price)}</span>
                  <Link
                    href={`/checkout/${course.slug}`}
                    className="relative z-10 flex h-8 w-[64px] items-center justify-center rounded-lg sm:h-7 sm:w-[58px] sm:rounded-md bg-brand-gradient font-body text-[13px] font-semibold text-white shadow-md shadow-brand/30 transition-opacity hover:opacity-90 sm:text-xs"
                  >
                    Enroll
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </CenteredRow>

        {/* Phones: a quiet link under the row, the arrow in a small gradient circle. */}
        <div className="mt-4 flex justify-center sm:hidden">
          <Link href="/courses" className="group flex items-center gap-2.5 font-body text-[15px] font-semibold text-[#1c0e04]">
            Explore all courses
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-gradient text-white shadow-md shadow-brand/30 transition-transform group-hover:translate-x-0.5" aria-hidden="true">
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} />
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}
