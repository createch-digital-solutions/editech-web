import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PricingView } from '@/app/(public)/pricing/pricing-view';
import { BillingSection } from '@/app/(learner)/(app)/settings/billing-section';
import { PaidEnrol } from '@/app/(public)/courses/[slug]/paid-enrol';
import { ApiClientError, apiClient } from '@/lib/api-client';
import type { MySubscription, SubscriptionPlans } from '@/types/subscription';

let signedIn = true;
let search = new URLSearchParams();
const replace = vi.fn();

vi.mock('next/navigation', () => ({ useSearchParams: () => search, useRouter: () => ({ push: vi.fn(), replace }) }));
vi.mock('@clerk/nextjs', () => ({ useAuth: () => ({ isLoaded: true, isSignedIn: signedIn }) }));
vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-client')>();
  return { ...actual, apiClient: { get: vi.fn(), post: vi.fn() } };
});

/** The plans exactly as the subscriptions contract shows them. */
const PLANS: SubscriptionPlans = {
  currency: 'NGN',
  plans: [
    { id: 'MONTHLY', name: 'Pro Monthly', interval: 'monthly', price: 15000, savingsPercent: 0, configured: true, features: ['Unlimited access to all published courses', 'Cancel anytime — keep access through billing period'] },
    { id: 'ANNUAL', name: 'Pro Annual', interval: 'annually', price: 144000, monthlyEquivalent: 12000, savingsPercent: 20, configured: true, features: ['Unlimited access to all published courses', 'Save 20% compared to monthly billing'] },
  ],
};
const NONE: MySubscription = { subscribed: false, hasAccess: false, subscription: null };
const MONTHLY: MySubscription = {
  subscribed: true,
  hasAccess: true,
  subscription: { id: 's1', plan: 'MONTHLY', status: 'ACTIVE', currentPeriodStart: '2026-12-15T22:00:00.000Z', currentPeriodEnd: '2027-01-15T22:00:00.000Z', cancelledAt: null, willAutoRenew: true },
};
const notFound = () => new ApiClientError(404, 'Not Found', { success: false, error: { code: 'NOT_FOUND', message: 'Cannot GET' } });

let me: MySubscription | Error = NONE;
let plans: SubscriptionPlans | Error = PLANS;
let verification: unknown = { status: 'success', plan: 'ANNUAL', subscription: { ...MONTHLY.subscription, plan: 'ANNUAL', currentPeriodEnd: '2027-12-16T10:00:00.000Z' } };

function mockApi() {
  vi.mocked(apiClient.get).mockImplementation(async (path: string) => {
    const answer = path === '/subscriptions/plans' ? plans : path === '/subscriptions/me' ? me : path.startsWith('/subscriptions/verify/') ? verification : undefined;
    if (answer instanceof Error) throw answer;
    return answer;
  });
}

const withQuery = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

let assign: ReturnType<typeof vi.fn>;
const realLocation = window.location;

beforeEach(() => {
  signedIn = true;
  search = new URLSearchParams();
  me = NONE;
  plans = PLANS;
  replace.mockReset();
  vi.mocked(apiClient.get).mockReset();
  vi.mocked(apiClient.post).mockReset();
  mockApi();
  assign = vi.fn();
  // A plain object, so going to Paystack is recorded instead of navigating jsdom.
  Object.defineProperty(window, 'location', { value: { href: 'http://localhost/pricing', origin: 'http://localhost', pathname: '/pricing', search: '', assign }, configurable: true, writable: true });
});
afterEach(() => {
  Object.defineProperty(window, 'location', { value: realLocation, configurable: true, writable: true });
});

describe('Pricing — Pro plans (GET /subscriptions/plans)', () => {
  it('shows both plans with their prices, savings and what is included; signed-out visitors sign up first', async () => {
    signedIn = false;
    withQuery(<PricingView />);
    expect(await screen.findByRole('heading', { name: 'Pro Monthly' })).toBeInTheDocument();
    expect(screen.getByText('₦15,000')).toBeInTheDocument();
    expect(screen.getByText('₦144,000')).toBeInTheDocument();
    expect(screen.getByText("That's ₦12,000 a month, billed yearly")).toBeInTheDocument();
    expect(screen.getByText('Save 20%')).toBeInTheDocument();
    expect(screen.getByText('Save 20% compared to monthly billing')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Get Pro Annual' })).toHaveAttribute('href', '/sign-up?redirect_url=%2Fpricing');
    // Nothing about the visitor's own subscription is asked while signed out.
    expect(apiClient.get).not.toHaveBeenCalledWith('/subscriptions/me');
  });

  it('starts a Paystack payment for the chosen plan and goes to Paystack', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ provider: 'paystack', plan: 'ANNUAL', amount: 144000, currency: 'NGN', reference: 'sub_1', checkoutUrl: 'https://checkout.paystack.com/abc' });
    withQuery(<PricingView />);
    fireEvent.click(await screen.findByRole('button', { name: 'Get Pro Annual' }));
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith('/subscriptions/checkout', { plan: 'ANNUAL' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://checkout.paystack.com/abc'));
  });

  it('says so plainly when a plan cannot be bought yet', async () => {
    vi.mocked(apiClient.post).mockRejectedValue(new ApiClientError(503, '', { success: false, error: { code: 'SUBSCRIPTION_PLAN_NOT_CONFIGURED', message: 'x' } }));
    withQuery(<PricingView />);
    fireEvent.click(await screen.findByRole('button', { name: 'Get Pro Monthly' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("Subscriptions can't be bought just yet.");
    expect(assign).not.toHaveBeenCalled();
  });

  it('shows a subscriber their plan and when it renews, instead of offering it again', async () => {
    me = MONTHLY;
    withQuery(<PricingView />);
    expect(await screen.findByText("You're on Pro Monthly. It renews on 15 January 2027.")).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Your plan' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'You already have Pro' })).toBeDisabled();
  });

  it('says Pro is coming soon until the API has subscriptions', async () => {
    plans = notFound();
    withQuery(<PricingView />);
    expect(await screen.findByText('Coming soon')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explore the catalogue/ })).toHaveAttribute('href', '/courses');
  });
});

describe('Pricing — back from Paystack (GET /subscriptions/verify/:reference)', () => {
  it('confirms the payment and welcomes the new subscriber', async () => {
    search = new URLSearchParams({ reference: 'sub_123', trxref: 'sub_123' });
    withQuery(<PricingView />);
    expect(await screen.findByRole('heading', { name: 'Welcome to Pro!' })).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith('/subscriptions/verify/sub_123');
    expect(screen.getByText(/Your Pro Annual plan is active and renews on 16 December 2027/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse courses' })).toHaveAttribute('href', '/courses');
  });

  it("says when the payment didn't go through, and goes back to the plans", async () => {
    search = new URLSearchParams({ reference: 'sub_456' });
    verification = { status: 'failed' };
    withQuery(<PricingView />);
    expect(await screen.findByRole('heading', { name: "Payment didn't go through" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to plans' }));
    expect(replace).toHaveBeenCalledWith('/pricing');
  });
});

describe('Settings — Billing (GET /subscriptions/me)', () => {
  it('points someone without a subscription to the plans', async () => {
    withQuery(<BillingSection />);
    expect(await screen.findByRole('heading', { name: "You're on the free plan" })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'See Pro plans' })).toHaveAttribute('href', '/pricing');
  });

  it('stops the plan renewing after confirming, keeping Pro until the period ends', async () => {
    me = MONTHLY;
    vi.mocked(apiClient.post).mockResolvedValue({ id: 's1', plan: 'MONTHLY', status: 'CANCELLED', cancelledAt: '2026-12-20T14:00:00.000Z', currentPeriodEnd: '2027-01-15T22:00:00.000Z', hasAccess: true });
    withQuery(<BillingSection />);
    expect(await screen.findByText('Renews on 15 January 2027')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel subscription' }));
    expect(apiClient.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, stop renewing' }));
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith('/subscriptions/cancel'));
    expect(await screen.findByRole('status')).toHaveTextContent("Your plan won't renew. You keep Pro until 15 January 2027.");
  });

  it("opens Paystack's page to update the card", async () => {
    me = MONTHLY;
    vi.mocked(apiClient.post).mockResolvedValue({ manageUrl: 'https://paystack.com/manage/subscriptions/xyz' });
    withQuery(<BillingSection />);
    fireEvent.click(await screen.findByRole('button', { name: 'Update card' }));
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith('/subscriptions/manage-link'));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://paystack.com/manage/subscriptions/xyz'));
  });
});

describe('Course page — enrolling with Pro', () => {
  const renderEnrol = () => withQuery(<PaidEnrol slug="react-for-beginners" href="/checkout/react-for-beginners" label="Enroll Now" className="" />);

  it('lets a subscriber enroll in a paid course at once', async () => {
    me = MONTHLY;
    renderEnrol();
    expect(await screen.findByRole('button', { name: 'Enroll with Pro' })).toBeInTheDocument();
  });

  it('sends everyone else to checkout', async () => {
    renderEnrol();
    await waitFor(() => expect(apiClient.get).toHaveBeenCalledWith('/subscriptions/me'));
    expect(screen.getByRole('link', { name: 'Enroll Now' })).toHaveAttribute('href', '/checkout/react-for-beginners');
  });
});
