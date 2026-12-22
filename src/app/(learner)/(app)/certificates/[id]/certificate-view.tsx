'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Award, CircleCheck, CircleX, Download, Loader2, ShieldCheck } from 'lucide-react';
import { DiamondMotif } from '@/components/landing/diamond-motif';
import { EmptyPage } from '@/components/learner/empty-page';
import { badgeLook, useLearnerBadges } from '@/hooks/use-gamification';
import {
  certificateDate,
  certificateMissing,
  completionTime,
  downloadCertificatePdf,
  downloadErrorText,
  useCertificate,
} from '@/hooks/use-certificates';
import type { CertificateDetail } from '@/types/certificate';

const secondaryButton =
  'flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-[#efe2d0] bg-[#fffdf9] px-[18px] font-body text-[15px] font-semibold text-[#3d2b1f] transition-colors hover:bg-white disabled:cursor-wait disabled:opacity-70 sm:text-[17px]';

/** The public page the certificate's QR code opens; shared links point here so anyone can check it. */
const verifyPath = (uid: string) => `/verify/${encodeURIComponent(uid)}`;

/** The learner's latest badges under "Achievements Unlocked". */
const UNLOCKED_SHOWN = 6;

function UnlockedBadges() {
  const { data } = useLearnerBadges();
  const earned = data?.earned.slice(0, UNLOCKED_SHOWN) ?? [];
  if (!data) return <div className="mt-[18px] h-[100px] animate-pulse rounded-2xl bg-[#f3e9dc]" aria-hidden="true" />;
  if (earned.length === 0) return <p className="mt-[18px] text-[15px] text-[#7a6655] sm:text-[17px]">Badges you earn for streaks, quizzes and finished courses show up here.</p>;
  return (
    <ul className="mt-[18px] flex flex-wrap gap-[15px]">
      {earned.map((b) => (
        <li key={b.id} className="flex w-[78px] flex-col items-center text-center">
          <span className="flex h-[64px] w-[64px] items-center justify-center rounded-full border-2 border-[#f3dd9c] bg-[#fcf6e6] text-[30px] sm:h-[70px] sm:w-[70px] sm:text-[32px]" aria-hidden="true">
            {badgeLook(b.triggerType).emoji}
          </span>
          <span className="mt-[9px] text-[13px] leading-4 text-[#7a6655] sm:text-[14px]">{b.name}</span>
        </li>
      ))}
    </ul>
  );
}

/** The certificate card, its actions, and the learner's results for the course. */
export function CertificateView({ certificate: c }: { certificate: CertificateDetail }) {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  async function download() {
    setDownloading(true);
    setDownloadError('');
    try {
      await downloadCertificatePdf(c.id, c.certificateUid);
    } catch (err) {
      setDownloadError(downloadErrorText(err));
    } finally {
      setDownloading(false);
    }
  }

  function shareToLinkedIn() {
    const url = encodeURIComponent(`${window.location.origin}${verifyPath(c.certificateUid)}`);
    window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${url}`, '_blank', 'noopener,noreferrer');
  }

  const p = c.performance;
  const performance = [
    ['Completion time', completionTime(p.enrolledAt, p.completedAt)],
    ['Quiz average', p.quizAverage === null ? 'No quizzes taken' : `${p.quizAverage}%`],
    ['Lessons completed', `${p.lessonsCompleted} of ${p.totalLessons}`],
    ['Completed on', certificateDate(p.completedAt)],
  ];

  return (
    <main className="learner-compact mx-auto w-full max-w-[1231px] flex-1 px-4 pb-[60px] pt-8 text-center sm:px-6 sm:pt-10 lg:px-[75px] lg:pt-[73px]">
      <span className="text-[48px] leading-[52px] sm:text-[56px] sm:leading-[60px]" aria-hidden="true">
        🎓
      </span>
      <h1 className="mt-5 font-display text-[30px] font-extrabold leading-[38px] text-[#1c0e04] sm:mt-[28px] sm:text-[41px] sm:leading-[46px]">
        {c.isValid ? 'Certificate Earned!' : 'Certificate Revoked'}
      </h1>
      <p className="mt-[7px] text-[16px] text-[#7a6655] sm:text-[21px]">
        {c.isValid ? <>Congratulations — you&apos;ve successfully completed the course</> : 'This certificate is no longer valid.'}
      </p>

      <section className="mt-8 overflow-hidden rounded-3xl border-2 border-[#efe2d0] bg-[#fdf6ec] text-left shadow-lg sm:mt-[40px]" aria-label="Certificate">
        <div className="relative overflow-hidden bg-[linear-gradient(160deg,#1a0e05_0%,#1b2b6b_45%,#1b2b6b_70%,#0d5c3a_115%)] px-6 pb-12 pt-14 sm:px-[86px] sm:pb-[72px] sm:pt-[76px]">
          <DiamondMotif className="left-[8px] top-[6px] h-[48px] w-[48px] sm:h-[64px] sm:w-[64px]" />
          <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between md:gap-10">
            <div className="min-w-0">
              <p className="font-body text-[13px] font-bold uppercase tracking-[0.2em] text-[#e8a33d] sm:text-[15px]">Certificate of Completion</p>
              <p className="mt-4 text-[16px] text-[#a08a78] sm:mt-[20px] sm:text-[19px]">This certifies that</p>
              <p className="mt-3 break-words font-display text-[30px] font-extrabold leading-[38px] text-white sm:mt-[20px] sm:text-[45px] sm:leading-[52px]">{c.learnerName}</p>
              <p className="mt-3 text-[16px] text-[#9aa0c0] sm:mt-[20px] sm:text-[19px]">has successfully completed</p>
              <p className="mt-3 font-display text-[22px] font-bold leading-8 text-white sm:mt-[20px] sm:text-[31px] sm:leading-9">{c.courseTitle}</p>
              <p className="mt-2 text-[15px] text-[#9aa0c0] sm:text-[17px]">Taught by {c.instructorName}</p>
              <p className="mt-6 flex flex-wrap items-center gap-x-[36px] gap-y-2 text-[15px] text-[#b9bdd6] sm:mt-[30px] sm:text-[18px]">
                <span>Issued: {certificateDate(c.issuedAt)}</span>
                <span>ID: {c.certificateUid}</span>
                <Link href={verifyPath(c.certificateUid)} className="flex items-center gap-2 text-[#5fd3b5] underline-offset-4 hover:underline">
                  <ShieldCheck className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
                  Verify online
                </Link>
              </p>
            </div>
            <span className="hidden h-[134px] w-[134px] shrink-0 items-center justify-center rounded-full bg-brand-gradient shadow-xl sm:flex" aria-hidden="true">
              <Award className="h-[54px] w-[54px] text-white" strokeWidth={2} />
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-4 px-6 py-[21px] sm:px-[37px] md:flex-row md:items-center md:justify-between">
          {c.isValid ? (
            <p className="flex items-center gap-[10px] text-[17px] text-[#0d5c3a] sm:text-[19px]">
              <CircleCheck className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              Verified Credential
            </p>
          ) : (
            <p className="flex items-center gap-[10px] text-[17px] text-[#b42318] sm:text-[19px]">
              <CircleX className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              Revoked
            </p>
          )}
          {c.isValid && (
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:gap-[25px]">
              <button type="button" onClick={download} disabled={downloading} className={secondaryButton}>
                {downloading ? (
                  <Loader2 className="h-[18px] w-[18px] animate-spin text-[#1e6fd9]" strokeWidth={2.2} aria-hidden="true" />
                ) : (
                  <Download className="h-[18px] w-[18px] text-[#1e6fd9]" strokeWidth={2.2} aria-hidden="true" />
                )}
                {downloading ? 'Preparing PDF…' : 'Download PDF'}
              </button>
              <button
                type="button"
                onClick={shareToLinkedIn}
                className="flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-brand-gradient px-[22px] font-body text-[15px] font-bold text-white shadow-lg shadow-brand/30 transition-opacity hover:opacity-90 sm:text-[17px]"
              >
                Share to LinkedIn
                <ArrowRight className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
              </button>
              <Link href="/profile" className={secondaryButton}>
                Add to Portfolio
              </Link>
            </div>
          )}
        </div>
        {downloadError && (
          <p role="alert" className="border-t border-[#efe2d0] px-6 py-3 text-[15px] text-[#b42318] sm:px-[37px]">
            {downloadError}
          </p>
        )}
      </section>

      <div className="mt-6 grid gap-5 text-left sm:mt-[34px] sm:gap-[27px] md:grid-cols-2">
        <section className="rounded-3xl border-2 border-[#efe2d0] bg-[#fffdf9] px-5 pb-6 pt-6 sm:px-[30px] sm:pb-[30px] sm:pt-[34px]" aria-labelledby="performance-title">
          <h2 id="performance-title" className="type-section-title text-[#1c0e04]">
            Your Performance
          </h2>
          <dl className="mt-[17px] space-y-[13px] text-[16px] sm:text-[19px]">
            {performance.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4">
                <dt className="text-[#7a6655]">{label}</dt>
                <dd className="text-right font-bold text-[#1c0e04]">{value}</dd>
              </div>
            ))}
          </dl>
          <Link href={`/courses/${c.courseSlug}`} className="mt-5 inline-flex items-center gap-1 text-[15px] font-semibold text-brand hover:text-brand-light sm:text-[17px]">
            View the course
            <ArrowRight className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
          </Link>
        </section>

        <section className="rounded-3xl border-2 border-[#efe2d0] bg-[#fffdf9] px-5 pb-6 pt-6 sm:px-[30px] sm:pb-[30px] sm:pt-[34px]" aria-labelledby="unlocked-title">
          <h2 id="unlocked-title" className="type-section-title text-[#1c0e04]">
            Achievements Unlocked <span aria-hidden="true">🏅</span>
          </h2>
          <UnlockedBadges />
          <Link
            href="/dashboard/achievements"
            className="mt-[22px] flex h-11 items-center justify-center rounded-xl bg-brand-gradient font-body text-[15px] font-bold text-white shadow-lg shadow-brand/30 transition-opacity hover:opacity-90 sm:text-[17px]"
          >
            View All Achievements
          </Link>
        </section>
      </div>
    </main>
  );
}

/** Loads the certificate (GET /certificates/:id) and shows it, or says it can't be found. */
export function CertificateLoader({ id }: { id: string }) {
  const { data, isLoading, isError, error, refetch } = useCertificate(id);

  if (isLoading) {
    return (
      <main className="mx-auto w-full max-w-[1231px] flex-1 px-4 pb-[60px] pt-10 sm:px-6 lg:px-[75px] lg:pt-[73px]" aria-label="Loading certificate">
        <div className="mx-auto h-10 w-72 animate-pulse rounded-xl bg-[#f3e9dc]" />
        <div className="mt-10 h-[380px] animate-pulse rounded-3xl bg-[#f3e9dc]" />
      </main>
    );
  }

  if (!data && (certificateMissing(error) || !isError)) {
    return (
      <EmptyPage
        icon={<Award className="h-9 w-9" strokeWidth={1.8} />}
        title="Certificate not found"
        message="Certificates are issued when you finish a course. Yours are listed under Achievements."
        action={{ href: '/dashboard/achievements', label: 'Go to Achievements' }}
      />
    );
  }

  if (!data) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-20 text-center">
        <p className="text-[17px] text-[#7a6655]">Your certificate couldn&apos;t be loaded.</p>
        <button type="button" onClick={() => refetch()} className="mt-3 cursor-pointer text-[17px] font-semibold text-brand hover:text-brand-light">
          Try again
        </button>
      </main>
    );
  }

  return <CertificateView certificate={data} />;
}
