'use client';

import Link from 'next/link';
import { BadgeCheck, FileDown, SearchX, ShieldAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import { certificateDate, certificateMissing, useVerifyCertificate } from '@/hooks/use-certificates';

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="learner-compact mx-auto flex w-full max-w-[640px] flex-1 flex-col px-4 pb-16 pt-8 sm:px-6 sm:pt-14">{children}</main>;
}

/** Whether the certificate is genuine and still valid, and who earned it for which course. */
export function VerifyView({ uid }: { uid: string }) {
  const { data, isLoading, isError, error, refetch } = useVerifyCertificate(uid);

  if (isLoading) {
    return (
      <Shell>
        <div className="h-[340px] animate-pulse rounded-3xl bg-[#f3e9dc]" aria-label="Checking certificate" />
      </Shell>
    );
  }

  if (!data) {
    const missing = certificateMissing(error) || !isError;
    return (
      <Shell>
        <section className="rounded-3xl border-2 border-[#efe2d0] bg-[#fffdf9] px-6 py-10 text-center sm:px-10">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#fdeee4] text-brand" aria-hidden="true">
            <SearchX className="h-8 w-8" strokeWidth={1.8} />
          </span>
          <h1 className="mt-5 font-display text-[24px] font-extrabold text-[#1c0e04] sm:text-[28px]">
            {missing ? 'No certificate found' : "We couldn't check this certificate"}
          </h1>
          <p className="mx-auto mt-2 max-w-md text-[15px] leading-6 text-[#7a6655] sm:text-[17px]">
            {missing ? (
              <>
                There is no Createch certificate with the ID <span className="font-semibold text-[#3d2b1f]">{uid}</span>. Check the ID printed on the certificate.
              </>
            ) : (
              'Please try again in a moment.'
            )}
          </p>
          {!missing && (
            <button type="button" onClick={() => refetch()} className="mt-4 cursor-pointer text-[16px] font-semibold text-brand hover:text-brand-light">
              Try again
            </button>
          )}
        </section>
      </Shell>
    );
  }

  const details = [
    ['Awarded to', data.learnerName],
    ['Course', data.courseTitle],
    ['Instructor', data.instructorName],
    ['Issued', certificateDate(data.issuedAt)],
    ['Certificate ID', data.certificateUid],
  ];

  return (
    <Shell>
      <section className="overflow-hidden rounded-3xl border-2 border-[#efe2d0] bg-[#fffdf9] shadow-sm" aria-labelledby="verify-title">
        <div className={cn('flex items-center gap-4 px-6 py-6 sm:px-8', data.valid ? 'bg-[#e8f3ec]' : 'bg-[#fdecea]')}>
          <span className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-full', data.valid ? 'bg-[#0d5c3a] text-white' : 'bg-[#b42318] text-white')} aria-hidden="true">
            {data.valid ? <BadgeCheck className="h-6 w-6" strokeWidth={2} /> : <ShieldAlert className="h-6 w-6" strokeWidth={2} />}
          </span>
          <div className="min-w-0">
            <h1 id="verify-title" className={cn('font-display text-[20px] font-extrabold leading-7 sm:text-[24px]', data.valid ? 'text-[#0d5c3a]' : 'text-[#b42318]')}>
              {data.valid ? 'Valid certificate' : 'This certificate has been revoked'}
            </h1>
            <p className="text-[14px] text-[#3d2b1f] sm:text-[16px]">
              {data.valid ? 'Issued by Createch Elevate for completing the course below.' : 'Createch no longer recognises this certificate.'}
            </p>
          </div>
        </div>

        <dl className="divide-y divide-[#f3e9dc] px-6 sm:px-8">
          {details.map(([label, value]) => (
            <div key={label} className="flex flex-col gap-0.5 py-3.5 sm:flex-row sm:justify-between sm:gap-6">
              <dt className="text-[14px] text-[#7a6655] sm:text-[16px]">{label}</dt>
              <dd className="break-words text-[16px] font-semibold text-[#1c0e04] sm:text-right sm:text-[17px]">{value}</dd>
            </div>
          ))}
        </dl>

        {data.valid && data.pdfUrl && (
          <div className="border-t border-[#efe2d0] px-6 py-4 sm:px-8">
            <a href={data.pdfUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-[15px] font-semibold text-brand hover:text-brand-light sm:text-[16px]">
              <FileDown className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              View the certificate (PDF)
            </a>
          </div>
        )}
      </section>

      <p className="mt-6 text-center text-[14px] text-[#7a6655] sm:text-[15px]">
        Want a certificate like this?{' '}
        <Link href="/courses" className="font-semibold text-brand hover:text-brand-light">
          Browse courses
        </Link>
      </p>
    </Shell>
  );
}
