import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { DiamondMotif } from './diamond-motif';

export function CtaBanner() {
  return (
    <section className="relative overflow-hidden bg-brand-night">
      <DiamondMotif className="left-[5px] top-[8px] h-10 w-10" />
      <div className="relative mx-auto flex max-w-[1400px] flex-col items-stretch gap-7 px-6 py-14 sm:gap-6 sm:flex-row sm:items-center sm:justify-between lg:min-h-[207px] lg:px-[66px] lg:py-0">
        <div>
          <h2 className="font-display text-[26px] font-extrabold leading-8 sm:leading-10 tracking-[-0.01em] text-white sm:text-[36px]">
            Ready to build your future?
          </h2>
          <p className="mt-3 font-body text-[14px] leading-[22px] text-[#e8a33d] sm:mt-[13px] sm:text-sm sm:leading-5">
            Join 50,000 learners growing with Createch Elevate.
          </p>
        </div>
        <Link
          href="/sign-up"
          className="inline-flex h-12 w-full shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg bg-brand-gradient font-body text-[15px] sm:h-11 sm:w-[211px] sm:rounded-md sm:text-[13px] font-semibold text-white shadow-lg shadow-brand/30 transition-opacity hover:opacity-90"
        >
          Create Free Account
          <ArrowRight className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
