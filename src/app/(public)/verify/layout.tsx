import { LearnerShell } from '@/components/learner/learner-shell';

/** Certificate checks: public, in the learner frame like the catalogue (an employer scanning the QR code isn't signed in). */
export default function VerifyLayout({ children }: { children: React.ReactNode }) {
  return <LearnerShell>{children}</LearnerShell>;
}
