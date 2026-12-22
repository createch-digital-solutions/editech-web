import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Check, Play, Sparkles } from 'lucide-react';
import { heroTrianglePattern } from '@/lib/patterns';
import { DiamondMotif } from './diamond-motif';

const stats = [
  { value: '50K+', label: 'Active Learners', short: 'Learners' },
  { value: '500+', label: 'Expert Courses', short: 'Courses' },
  { value: '200+', label: 'Instructors', short: 'Instructors' },
  { value: '4.9★', label: 'Avg Rating', short: 'Rating' },
];

const heroImageAlt =
  'A learner smiling while using a tablet, with an XP Earned Today card showing +320 XP and a 14-day streak card';

/**
 * The hero photo is placed three times (phone crop, tablet, desktop) and only one shows. The same `sizes`
 * on all three makes the browser pick the same resized file for each, so it is downloaded once, as WebP
 * at the size the screen needs instead of the 450 KB PNG.
 */
const HERO_SIZES = '(min-width: 1280px) 876px, (min-width: 1024px) 50vw, 440px';

/** Phones and tablets: a faint grid that fades out away from the top right. */
const gridPattern = {
  backgroundImage:
    'linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)',
  backgroundSize: '32px 32px',
  maskImage: 'radial-gradient(ellipse 110% 55% at 85% 0%, black 20%, transparent 75%)',
};

export function Hero() {
  return (
    // Phones: the hero starts as a sheet with rounded top corners and a thin gold edge, under the top bar's
    // lighter brown band (the wrapper's colour shows in the corners).
    <div className="max-md:bg-[#2a1a0d]">
      <section className="relative overflow-hidden bg-brand-night max-md:rounded-t-[28px] max-md:border-t max-md:border-[#d4920a]/80">
        <div className="pointer-events-none absolute inset-0 lg:hidden" style={gridPattern} aria-hidden="true" />

        {/* Triangle field on the right, fading in from the left. */}
        <div
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-[480px] lg:block"
          style={{
            backgroundImage: heroTrianglePattern,
            backgroundPosition: 'right -5px top 0',
            maskImage: 'linear-gradient(to right, transparent 0, black 170px)',
          }}
          aria-hidden="true"
        />

        {/* Phones: compact, even spacing; the coloured stripe below shows before scrolling. */}
        <div className="relative mx-auto max-w-[1400px] px-6 pb-8 pt-6 sm:pb-16 sm:pt-12 lg:grid lg:grid-cols-[470px_1fr] lg:pb-0 lg:pl-[51px] lg:pr-0 lg:pt-[65px]">
          <div className="lg:pb-[88px] lg:pt-[5px]">
            {/* Phones: a quiet pill with a live dot, centred. */}
            <div className="mx-auto flex w-fit items-center gap-2.5 rounded-full border border-white/[0.12] bg-white/[0.06] px-6 py-2 sm:hidden">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#e8a33d] opacity-60 motion-reduce:hidden" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#e8a33d]" />
              </span>
              <span className="font-body text-[12.5px] font-medium text-white/85">AI-powered learning for Africa</span>
            </div>

            <div className="relative hidden items-center gap-2 whitespace-nowrap rounded-full border border-white/15 bg-white/5 px-[18px] py-[6.5px] font-mono text-[13px] text-brand-light sm:inline-flex">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              AI-Powered Learning &middot; 50,000+ Learners across Africa
              <DiamondMotif className="-right-[106px] -top-2 hidden h-10 w-10 lg:block" />
            </div>

            {/* Phones: the heading and a larger photo side by side. */}
            <div className="relative max-sm:mt-6 max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-3">
              <h1 className="font-display text-[44px] font-extrabold leading-[1.05] tracking-[-0.01em] text-white max-sm:tracking-[-0.025em] max-[379px]:text-[40px] sm:mt-[34px] sm:text-[59px] lg:mt-[43px]">
                Learn.
                <br />
                <span className="bg-[linear-gradient(90deg,#c1440e_0%,#d4920a_130%)] bg-clip-text text-transparent">
                  Build.
                </span>
                <br />
                Elevate.
              </h1>

              {/* A portrait crop of the photo, a little taller than the heading, which sits centred beside it. */}
              <div className="relative aspect-[10/13] w-[clamp(104px,35vw,136px)] shrink-0 sm:hidden">
                <div className="absolute -inset-4 rounded-full bg-brand/25 blur-2xl" aria-hidden="true" />
                <div className="relative h-full w-full overflow-hidden rounded-[20px] shadow-2xl shadow-black/50 ring-1 ring-[#d4920a]/70 ring-offset-2 ring-offset-[#1f1208]">
                  {/* Container.png (876 x 678) cropped to x 285–585 and down from y 95, clear of its two cards. */}
                  <Image
                    src="/Container.png"
                    alt="A learner smiling while using a tablet"
                    width={876}
                    height={678}
                    priority
                    sizes={HERO_SIZES}
                    className="absolute left-[-95%] top-[-24.3%] h-auto w-[292%] max-w-none"
                  />
                </div>
                <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#fffdf9] px-2 py-1 font-body text-[11px] font-extrabold leading-4 text-[#1c0e04] shadow-lg shadow-black/30">
                  +320 XP <span className="text-brand-light">⚡</span>
                </div>
              </div>
            </div>

            <p className="mt-6 max-w-[400px] font-body text-[15px] leading-6 text-white/80 max-sm:text-pretty sm:mt-6 sm:text-[17px] sm:leading-[30px] sm:text-white/90 lg:mt-[22px]">
              Learn in-demand digital skills from Africa&apos;s best instructors and personalized by{' '}
              <span className="max-sm:font-semibold max-sm:text-white">Aria</span>, your AI coach.
            </p>

            {/* Phones: both buttons full width, stacked, with the reassurance line under them. */}
            <div className="max-sm:mt-7">
              <div className="flex flex-col gap-3 sm:mt-[35px] sm:flex-row sm:flex-wrap sm:items-center sm:gap-[13px]">
                <Link
                  href="/sign-up"
                  className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-1 rounded-lg bg-brand-gradient font-body text-[15px] font-semibold text-white shadow-lg shadow-brand/40 transition-opacity hover:opacity-90 sm:h-12 sm:w-[196px] sm:rounded-md sm:text-[15px]"
                >
                  Start Learning Free
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                </Link>
                <a
                  href="#demo"
                  className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/25 bg-white/[0.04] font-body text-[15px] font-semibold text-white/90 transition-colors hover:bg-white/10 sm:h-12 sm:w-[181px] sm:rounded-md sm:border-white/40 sm:bg-transparent sm:text-[15px]"
                >
                  <span aria-hidden="true" className="flex h-5 w-5 items-center justify-center rounded-full bg-white/15 sm:hidden">
                    <Play className="ml-px h-2.5 w-2.5 fill-white text-white" />
                  </span>
                  <span aria-hidden="true" className="hidden text-[13px] sm:inline">
                    ▶
                  </span>
                  Watch Demo
                </a>
              </div>

              {/* Phones: what to expect before signing up. */}
              <ul className="mt-3.5 flex items-center justify-center gap-5 font-body text-[12px] text-white/60 sm:hidden">
                {['Free to join', 'No card needed'].map((point) => (
                  <li key={point} className="flex items-center gap-1.5">
                    <Check className="h-3 w-3 text-[#e8a33d]" strokeWidth={3} aria-hidden="true" />
                    {point}
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative mx-auto mt-10 hidden w-full max-w-md sm:block lg:hidden">
              {/* Warm glow behind the photo. */}
              <div className="absolute inset-x-6 inset-y-10 rounded-full bg-brand/30 blur-3xl" aria-hidden="true" />
              <Image
                src="/Container.png"
                alt={heroImageAlt}
                width={876}
                height={678}
                priority
                sizes={HERO_SIZES}
                className="relative h-auto w-full"
              />
            </div>

            {/* Phones: the four numbers in one glass strip. */}
            <dl className="mt-7 grid grid-cols-4 divide-x divide-white/10 rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.07] to-white/[0.02] py-4 backdrop-blur-sm sm:hidden">
              {stats.map((stat) => (
                <div key={stat.label} className="flex flex-col items-center px-1 text-center">
                  <dt className="order-last mt-0.5 font-body text-[11px] leading-4 text-white/65">{stat.short}</dt>
                  <dd className="font-display text-[18px] font-bold leading-6 text-[#e8a33d]">{stat.value}</dd>
                </div>
              ))}
            </dl>

            <dl className="mt-[70px] hidden flex-wrap gap-x-10 gap-y-6 sm:flex">
              {stats.map((stat) => (
                <div key={stat.label}>
                  <dt className="sr-only">{stat.label}</dt>
                  <dd className="font-display text-2xl font-bold leading-8 text-[#e8a33d]">
                    {stat.value}
                  </dd>
                  <div className="mt-[7px] font-body text-xs text-white/85">{stat.label}</div>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative hidden self-start lg:block">
            <Image
              src="/Container.png"
              alt={heroImageAlt}
              width={876}
              height={678}
              priority
              sizes={HERO_SIZES}
              className="ml-auto h-auto w-full max-w-[876px]"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
