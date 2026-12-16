import { LearnerShell } from '@/components/learner/learner-shell';

/** Pricing: public, in the learner frame like the catalogue (Log In / Get Started and no menu rail when signed out). */
export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return <LearnerShell>{children}</LearnerShell>;
}
