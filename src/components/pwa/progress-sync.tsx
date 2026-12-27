'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@clerk/nextjs';
import { useQueryClient } from '@tanstack/react-query';
import { CircleCheck, X } from 'lucide-react';
import { PROGRESS_RECORDED, syncProgress } from '@/lib/offline/progress-sync';
import { offlineSupported } from '@/lib/offline/store';
import type { SyncOutcome } from '@/types/offline';

/** How long the "Progress synced" message stays before closing by itself. */
const SHOW_MS = 12_000;

/**
 * Sends progress made on downloaded lessons to the API (SCRUM-66) for a signed-in learner: when the app opens
 * online, whenever the connection comes back, and right after new progress is saved while online. Then refreshes
 * everything that shows progress, XP, badges or certificates. It says what came through when progress made offline
 * arrives, or when XP, a badge or a certificate was earned (not for every position saved while watching online).
 */
export function ProgressSync() {
  const { isLoaded, isSignedIn } = useAuth();
  const queryClient = useQueryClient();
  const [outcome, setOutcome] = useState<SyncOutcome | null>(null);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !offlineSupported()) return;
    let cancelled = false;
    const run = (quiet: boolean) =>
      syncProgress()
        .then((result) => {
          if (cancelled || !result) return;
          void queryClient.invalidateQueries();
          if (!quiet || result.xp > 0 || result.badges.length > 0 || result.certificates.length > 0) setOutcome(result);
        })
        .catch(() => {
          // Kept on the device; tried again next time the connection comes back.
        });
    const onBack = () => run(false);
    const onRecorded = () => run(true);
    onBack();
    window.addEventListener('online', onBack);
    window.addEventListener(PROGRESS_RECORDED, onRecorded);
    return () => {
      cancelled = true;
      window.removeEventListener('online', onBack);
      window.removeEventListener(PROGRESS_RECORDED, onRecorded);
    };
  }, [isLoaded, isSignedIn, queryClient]);

  useEffect(() => {
    if (!outcome) return;
    const t = setTimeout(() => setOutcome(null), SHOW_MS);
    return () => clearTimeout(t);
  }, [outcome]);

  if (!outcome) return null;
  const details = [
    outcome.xp > 0 ? `+${outcome.xp.toLocaleString('en-NG')} XP` : null,
    ...outcome.badges.map((b) => `New badge: ${b}`),
  ].filter(Boolean);

  return (
    <div role="status" className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-[420px] rounded-2xl border border-[#0d5c3a]/25 bg-[#fffdf9] p-4 font-body shadow-xl sm:left-auto sm:right-6 sm:mx-0">
      <div className="flex items-start gap-3">
        <CircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#0d5c3a]" strokeWidth={2.2} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold text-[#1c0e04]">
            Your offline progress is saved
            <span className="font-normal text-[#7a6655]">
              {' '}
              · {outcome.synced} {outcome.synced === 1 ? 'lesson' : 'lessons'}
            </span>
          </p>
          {details.length > 0 && <p className="mt-0.5 text-[14px] text-[#d4920a]">{details.join(' · ')}</p>}
          {outcome.certificates.map((c) => (
            <Link key={c.id} href={`/certificates/${c.id}`} onClick={() => setOutcome(null)} className="mt-1 block text-[14px] font-semibold text-brand hover:text-brand-light">
              🎓 Certificate earned: {c.courseTitle} →
            </Link>
          ))}
        </div>
        <button type="button" onClick={() => setOutcome(null)} aria-label="Close" className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#a08a78] hover:bg-[#f3e9dc]">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
