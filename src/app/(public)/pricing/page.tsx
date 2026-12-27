import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PricingView } from './pricing-view';

export const metadata: Metadata = {
  title: 'Pricing — Createch Elevate',
  description: 'Createch Pro: every course on Createch, plus more time with Aria, your AI tutor. Monthly or yearly, cancel anytime.',
};

/** /pricing — the Pro plans, and where Paystack sends a new subscriber back to (?reference=…). */
export default function PricingPage() {
  return (
    <Suspense fallback={<main className="flex-1" />}>
      <PricingView />
    </Suspense>
  );
}
