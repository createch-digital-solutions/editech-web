import { LearnerShell } from '@/components/learner/learner-shell';

/** Downloads: in the learner frame like the catalogue; it must work offline, so it has no account check. */
export default function DownloadsLayout({ children }: { children: React.ReactNode }) {
  return <LearnerShell>{children}</LearnerShell>;
}
