'use client';

import Link from 'next/link';
import { ArrowRight, Award, Lock, Medal, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DiamondMotif } from '@/components/landing/diamond-motif';
import { useCurrentUser } from '@/hooks/auth/use-current-user';
import { useMyCertificates } from '@/hooks/use-certificates';
import { badgeLook, shortDate, useGamificationSummary, useLearnerBadges, useXpHistory, xpActionLabel } from '@/hooks/use-gamification';
import { bestStreakOf } from '@/types/user';
import type { EarnedBadge, LockedBadge } from '@/types/gamification';

function StatCard({ emoji, value, valueClass, label, short = label, note }: { emoji: string; value: string; valueClass: string; label: string; short?: string; note: string }) {
  return (
    <div className="flex min-w-0 flex-col items-center rounded-2xl border border-[#e8d5bb] bg-[#fffdf9] px-2 pb-4 pt-4 text-center shadow-sm sm:px-4 sm:pb-[38px] sm:pt-[52px]">
      <span className="text-[28px] leading-8 sm:text-[52px] sm:leading-[60px]" aria-hidden="true">
        {emoji}
      </span>
      <p className={cn('mt-2 font-display text-[22px] font-extrabold leading-7 sm:mt-[26px] sm:text-[40px] sm:leading-[44px]', valueClass)}>{value}</p>
      <p className="mt-0.5 w-full truncate text-[12px] font-semibold leading-4 text-[#3d2b1f] sm:mt-[9px] sm:text-[19px] sm:leading-6">
        <span className="sm:hidden">{short}</span>
        <span className="hidden sm:inline">{label}</span>
      </p>
      {/* Three cards share a phone's width, so the note waits for a wider screen. */}
      <p className="mt-[3px] hidden text-base leading-6 text-[#a89282] sm:block">{note}</p>
    </div>
  );
}

function BadgeCard({ badge }: { badge: EarnedBadge | LockedBadge }) {
  const earned = 'earnedAt' in badge;
  const look = badgeLook(badge.triggerType);
  return (
    <li
      className={cn(
        'relative flex min-h-[190px] flex-col items-center rounded-2xl border px-3 pb-4 pt-6 text-center sm:min-h-[214px] sm:pt-[30px]',
        earned ? look.card : 'border-dashed border-[#e8d5bb] bg-[#fffdf9]'
      )}
    >
      {!earned && <Lock className="absolute right-3 top-3 h-3.5 w-3.5 text-[#b8a593]" strokeWidth={2.2} aria-hidden="true" />}
      <span className={cn('text-[36px] leading-[44px] sm:text-[42px] sm:leading-[48px]', !earned && 'opacity-40 grayscale')} aria-hidden="true">
        {look.emoji}
      </span>
      <p className={cn('mt-2.5 font-body text-[15px] font-bold leading-5 sm:mt-[12px] sm:text-[18px] sm:leading-6', earned ? look.title : 'text-[#7a6655]')}>{badge.name}</p>
      <p className="mt-1 text-[13px] leading-[18px] text-[#8a7462] sm:text-[14px] sm:leading-5">{badge.description}</p>
      <p className={cn('mt-auto pt-3 text-[12px] font-semibold sm:text-[13px]', earned ? 'text-[#3d2b1f]' : 'text-[#a08a78]')}>
        {earned ? `Earned ${shortDate(badge.earnedAt)}` : badge.xpBonus > 0 ? `+${badge.xpBonus} XP when earned` : 'Not earned yet'}
      </p>
      {!earned && <span className="sr-only">Not earned yet.</span>}
    </li>
  );
}

function Badges() {
  const { data, isLoading, isError, refetch } = useLearnerBadges();

  if (isLoading) {
    return (
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:mt-[27px] sm:grid-cols-3 sm:gap-[22px] xl:grid-cols-5" aria-label="Loading badges">
        {Array.from({ length: 5 }, (_, i) => (
          <li key={i} className="h-[190px] animate-pulse rounded-2xl bg-[#f3e9dc] sm:h-[214px]" />
        ))}
      </ul>
    );
  }

  if (isError || !data) {
    return (
      <div className="mt-4 rounded-2xl border border-[#e8d5bb] bg-[#fffdf9] px-6 py-8 text-center sm:mt-[27px]">
        <p className="text-[15px] text-[#7a6655]">Your badges couldn&apos;t be loaded.</p>
        <button type="button" onClick={() => refetch()} className="mt-2 cursor-pointer text-[15px] font-semibold text-brand hover:text-brand-light">
          Try again
        </button>
      </div>
    );
  }

  if (data.totalCount === 0) {
    return (
      <div className="mt-4 flex flex-col items-center rounded-2xl border-2 border-dashed border-[#e8d5bb] bg-[#fffdf9] px-6 py-9 text-center sm:mt-[27px] sm:py-14">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#fbf3e0] text-[#d4920a] sm:h-16 sm:w-16" aria-hidden="true">
          <Medal className="h-6 w-6 sm:h-8 sm:w-8" strokeWidth={1.7} />
        </span>
        <p className="mt-3 font-display text-[18px] font-bold text-[#1c0e04] sm:mt-4 sm:text-[22px]">No badges yet</p>
        <p className="mt-1.5 max-w-md text-[14px] leading-[22px] text-[#7a6655] sm:mt-2 sm:text-[17px] sm:leading-normal">Badges you earn for streaks, quizzes and finished courses will appear here.</p>
      </div>
    );
  }

  return (
    <>
      <p className="mt-1 text-[14px] text-[#7a6655] sm:mt-2 sm:text-[17px]">
        {data.earnedCount === 0 ? 'Finish your first lesson to earn your first badge.' : `${data.earnedCount} of ${data.totalCount} earned`}
      </p>
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:mt-[23px] sm:grid-cols-3 sm:gap-[22px] xl:grid-cols-5">
        {data.earned.map((b) => (
          <BadgeCard key={b.id} badge={b} />
        ))}
        {data.available.map((b) => (
          <BadgeCard key={b.id} badge={b} />
        ))}
      </ul>
    </>
  );
}

function Certificates() {
  const { data, isLoading, isError, refetch } = useMyCertificates();

  return (
    <section className="mt-8 sm:mt-[48px]" aria-labelledby="certificates-title">
      <h2 id="certificates-title" className="type-section-title text-[#1c0e04]">
        Your Certificates
      </h2>
      {isLoading ? (
        <div className="mt-4 h-[88px] animate-pulse rounded-2xl bg-[#f3e9dc] sm:mt-[23px]" aria-label="Loading certificates" />
      ) : isError ? (
        <div className="mt-4 rounded-2xl border border-[#e8d5bb] bg-[#fffdf9] px-6 py-8 text-center sm:mt-[23px]">
          <p className="text-[15px] text-[#7a6655]">Your certificates couldn&apos;t be loaded.</p>
          <button type="button" onClick={() => refetch()} className="mt-2 cursor-pointer text-[15px] font-semibold text-brand hover:text-brand-light">
            Try again
          </button>
        </div>
      ) : !data?.length ? (
        <div className="mt-4 flex items-center gap-4 rounded-2xl border-2 border-dashed border-[#e8d5bb] bg-[#fffdf9] px-5 py-5 sm:mt-[23px] sm:px-6">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#e8f3ec] text-[#0d5c3a]" aria-hidden="true">
            <Award className="h-5 w-5" strokeWidth={1.8} />
          </span>
          <p className="text-[14px] text-[#7a6655] sm:text-[16px]">Finish every lesson in a course to earn its certificate. It will appear here.</p>
        </div>
      ) : (
        <ul className="mt-4 grid gap-3 sm:mt-[23px] md:grid-cols-2 md:gap-[22px]">
          {data.map((c) => (
            <li key={c.id}>
              <Link
                href={`/certificates/${c.id}`}
                className="flex items-center gap-4 rounded-2xl border border-[#d9dfc8] bg-[#f2f0e2] px-4 py-4 transition-shadow hover:shadow-md sm:px-6"
              >
                <span className="text-[30px] leading-none" aria-hidden="true">
                  🎓
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-body text-[15px] font-bold text-[#0d5c3a] sm:text-[17px]">{c.courseTitle}</p>
                  <p className="text-[12px] text-[#5f6b4e] sm:text-[14px]">
                    Issued {shortDate(c.issuedAt)} · {c.certificateUid}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#0d5c3a]" strokeWidth={2.5} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function XpHistoryList() {
  const { data, isLoading, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useXpHistory();
  const items = data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <section className="mt-8 sm:mt-[48px]" aria-labelledby="xp-history-title">
      <h2 id="xp-history-title" className="type-section-title text-[#1c0e04]">
        XP History
      </h2>
      <div className="mt-4 overflow-hidden rounded-2xl border border-[#e8d5bb] bg-[#fffdf9] sm:mt-[23px]">
        {isLoading ? (
          <ul aria-label="Loading XP history">
            {Array.from({ length: 3 }, (_, i) => (
              <li key={i} className="flex items-center gap-3 border-b border-[#f3e9dc] px-4 py-3.5 last:border-0 sm:px-6">
                <span className="h-9 w-9 animate-pulse rounded-full bg-[#f3e9dc]" />
                <span className="h-4 w-40 animate-pulse rounded bg-[#f3e9dc]" />
              </li>
            ))}
          </ul>
        ) : isError ? (
          <div className="px-6 py-8 text-center">
            <p className="text-[15px] text-[#7a6655]">Your XP history couldn&apos;t be loaded.</p>
            <button type="button" onClick={() => refetch()} className="mt-2 cursor-pointer text-[15px] font-semibold text-brand hover:text-brand-light">
              Try again
            </button>
          </div>
        ) : items.length === 0 ? (
          <p className="px-6 py-8 text-center text-[14px] text-[#7a6655] sm:text-[16px]">No XP yet. Finish a lesson to earn your first 50 XP.</p>
        ) : (
          <>
            <ul>
              {items.map((t) => (
                <li key={t.id} className="flex items-center gap-3 border-b border-[#f3e9dc] px-4 py-3 last:border-0 sm:gap-4 sm:px-6 sm:py-3.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#fbf3e0] text-[#d4920a]" aria-hidden="true">
                    <Zap className="h-4 w-4" strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold text-[#1c0e04] sm:text-[16px]">{xpActionLabel(t.action)}</p>
                    <p className="text-[12px] text-[#8a7462] sm:text-[13px]">{shortDate(t.earnedAt)}</p>
                  </div>
                  <span className="shrink-0 font-display text-[15px] font-bold text-[#d4920a] sm:text-[17px]">+{t.xpAmount} XP</span>
                </li>
              ))}
            </ul>
            {hasNextPage && (
              <button
                type="button"
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
                className="w-full cursor-pointer border-t border-[#f3e9dc] py-3 text-[14px] font-semibold text-brand transition-colors hover:bg-[#fbf3e0] disabled:cursor-wait disabled:opacity-60 sm:text-[15px]"
              >
                {isFetchingNextPage ? 'Loading…' : 'Show more'}
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/**
 * /dashboard/achievements: level and XP, streak and badge count (GET /gamification/summary), every badge,
 * earned and still to earn (GET /gamification/badges), certificates (GET /certificates) and the XP history
 * (GET /gamification/xp/history). Until the summary arrives, XP and streak come from the learner profile (GET /auth/me).
 */
export function AchievementsView() {
  const { user } = useCurrentUser();
  const { data: summary } = useGamificationSummary();
  const { data: badges } = useLearnerBadges();

  const xp = summary?.totalXp ?? user?.learnerProfile?.xpTotal ?? 0;
  const streak = summary?.streakDays ?? user?.learnerProfile?.streakDays ?? 0;
  const best = summary?.longestStreak ?? bestStreakOf(user);
  const level = summary?.currentLevel;
  const toNext = summary?.xpForNextLevel;
  const levelPercent = summary ? Math.round((summary.xpIntoLevel / (summary.xpIntoLevel + summary.xpForNextLevel)) * 100) : 0;
  const badgesEarned = summary?.badgesCount ?? badges?.earnedCount;
  const { data: certificates } = useMyCertificates();

  const streakNote = summary?.inGracePeriod
    ? 'Learn today to keep it'
    : best
      ? `Best: ${best} ${best === 1 ? 'day' : 'days'}`
      : streak
        ? 'Keep it going'
        : 'Learn today to start one';

  return (
    <main className="learner-compact mx-auto w-full max-w-[1234px] flex-1 px-4 pb-[44px] pt-6 sm:px-6 sm:pt-8 lg:px-[49px] lg:pt-[43px]">
      <section className="grid grid-cols-3 gap-3 sm:gap-[33px] min-[1100px]:grid-cols-[401px_repeat(3,minmax(0,1fr))]" aria-label="Your progress">
        <div className="relative col-span-3 overflow-hidden rounded-2xl bg-brand-night px-6 pb-6 pt-6 text-white shadow-md sm:rounded-[28px] sm:px-[43px] sm:pb-[34px] sm:pt-[41px] min-[1100px]:col-span-1">
          <DiamondMotif className="left-[10px] top-[10px] h-[56px] w-[56px] sm:h-[80px] sm:w-[80px]" />
          <p className="font-body text-[13px] font-bold uppercase tracking-[0.12em] text-[#e8a33d] sm:text-[17px]">{level ? `Level ${level}` : 'Total XP'}</p>
          <p className="mt-2 font-display text-[32px] font-extrabold leading-10 sm:mt-[18px] sm:text-[50px] sm:leading-[56px]">{xp.toLocaleString('en-NG')} XP</p>
          {level && toNext !== undefined ? (
            <>
              <p className="mt-2 text-[14px] text-white/60 sm:mt-[16px] sm:text-[19px]">
                {toNext.toLocaleString('en-NG')} XP to Level {level + 1}
              </p>
              {/* The design runs the bar off the card's right edge. */}
              <div
                className="-mr-6 mt-4 h-2.5 rounded-l-full bg-white/10 sm:-mr-[43px] sm:mt-[26px] sm:h-[13px]"
                role="progressbar"
                aria-valuenow={levelPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Progress to level ${level + 1}`}
              >
                <div className="h-full rounded-l-full bg-[linear-gradient(90deg,#c1440e,#d4920a)]" style={{ width: `${Math.max(levelPercent, 2)}%` }} />
              </div>
            </>
          ) : (
            <p className="mt-2 text-[14px] text-white/50 sm:mt-[16px] sm:text-[19px]">Earn XP by finishing lessons and quizzes.</p>
          )}
        </div>

        <StatCard emoji="🔥" value={String(streak)} valueClass="text-brand" label="Day Streak" note={streakNote} />
        <StatCard
          emoji="🏅"
          value={badgesEarned !== undefined ? String(badgesEarned) : '—'}
          valueClass="text-[#d4920a]"
          label="Badges Earned"
          short="Badges"
          note={badges ? `of ${badges.totalCount} badges` : 'Streaks, quizzes, courses'}
        />
        <StatCard
          emoji="🎓"
          value={certificates ? String(certificates.length) : '—'}
          valueClass="text-[#0d5c3a]"
          label="Certificates"
          note={certificates?.length ? 'See them below' : 'Finish a course to earn one'}
        />
      </section>

      <section className="mt-8 sm:mt-[48px]" aria-labelledby="badges-title">
        <h1 id="badges-title" className="type-section-title text-[#1c0e04]">
          Your Badges
        </h1>
        <Badges />
      </section>

      <Certificates />

      <XpHistoryList />
    </main>
  );
}
