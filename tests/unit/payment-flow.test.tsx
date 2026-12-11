import { Suspense } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ProcessingPaymentPage from '@/app/(learner)/checkout/[slug]/processing/page';
import PaymentFailedPage from '@/app/(learner)/checkout/[slug]/failed/page';
import { CheckoutForm } from '@/app/(learner)/(app)/checkout/[slug]/checkout-form';
import { ApiClientError } from '@/lib/api-client';
import { pendingPaymentFor, savePendingPayment } from '@/lib/payments-api';
import type { CourseDetail } from '@/lib/learner-data';

const { api, replace, search } = vi.hoisted(() => ({
  api: { isLoaded: true, isSignedIn: true, get: vi.fn(), post: vi.fn() },
  replace: vi.fn(),
  search: { value: new URLSearchParams() },
}));
vi.mock('@/hooks/use-api-client', () => ({ useApiClient: () => api }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace, push: vi.fn(), refresh: vi.fn() }), useSearchParams: () => search.value }));
vi.mock('@/components/learner/enrol-button', () => ({ EnrolButton: () => null }));

const withQuery = (ui: React.ReactNode) => <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>;

async function renderProcessing() {
  await act(async () => {
    render(withQuery(<Suspense fallback={null}><ProcessingPaymentPage params={Promise.resolve({ slug: 'react' })} /></Suspense>));
  });
}

describe('Paying for a course', () => {
  beforeEach(() => {
    localStorage.clear();
    api.get.mockReset();
    api.post.mockReset();
    replace.mockReset();
    search.value = new URLSearchParams();
  });

  it('remembers the payment before going to Paystack', async () => {
    api.post.mockResolvedValue({ provider: 'paystack', checkoutUrl: 'https://checkout.paystack.com/abc', reference: 'cd_1' });
    const assign = vi.fn();
    Object.defineProperty(window, 'location', { value: { ...window.location, assign }, configurable: true });
    const course = { id: 'c1', slug: 'react', title: 'React', price: 15000, image: '/x.png', instructor: 'Kofi', rating: 4.5 } as unknown as CourseDetail;
    render(<CheckoutForm course={course} />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /pay ₦15,000/i })));
    expect(assign).toHaveBeenCalledWith('https://checkout.paystack.com/abc');
    expect(pendingPaymentFor('react')?.reference).toBe('cd_1');
    // Coming back to checkout without finishing offers to check on it.
    expect(screen.getByRole('link', { name: 'Check payment status' })).toHaveAttribute('href', '/checkout/react/processing?reference=cd_1');
  });

  it('confirms a successful payment with the API and shows the receipt', async () => {
    search.value = new URLSearchParams({ reference: 'cd_1', trxref: 'cd_1' });
    savePendingPayment({ slug: 'react', reference: 'cd_1', at: Date.now() });
    api.post.mockResolvedValue({ status: 'success', courseSlug: 'react', amount: 15000 });
    await renderProcessing();
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/checkout/react/success?reference=cd_1'));
    expect(api.post).toHaveBeenCalledWith('/payments/verify/cd_1');
    expect(pendingPaymentFor('react')).toBeNull();
  });

  it('sends a declined payment to the failed page with the reason', async () => {
    search.value = new URLSearchParams({ reference: 'cd_2' });
    api.post.mockResolvedValue({ status: 'failed', message: 'Insufficient Funds' });
    await renderProcessing();
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/checkout/react/failed?reason=Insufficient+Funds'));
  });

  it('uses the payment started here when Paystack sends no reference', async () => {
    savePendingPayment({ slug: 'react', reference: 'cd_3', at: Date.now() });
    api.post.mockResolvedValue({ status: 'success' });
    await renderProcessing();
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/payments/verify/cd_3'));
  });

  it('falls back to waiting for the enrolment while the API has no verify endpoint', async () => {
    search.value = new URLSearchParams({ reference: 'cd_4' });
    api.post.mockRejectedValue(new ApiClientError(404, 'Not Found', { error: { code: 'NOT_FOUND', message: 'x' } }));
    api.get.mockResolvedValue({ learnerEnrolment: { status: 'ACTIVE' } });
    await renderProcessing();
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/checkout/react/success?reference=cd_4'));
    expect(api.get).toHaveBeenCalledWith('/courses/react');
  });

  it('shows the four steps from the design while Paystack is still deciding', async () => {
    search.value = new URLSearchParams({ reference: 'cd_5' });
    api.post.mockResolvedValue({ status: 'pending' });
    await renderProcessing();
    expect(screen.getByText('Hold on — we’re talking to Paystack right now.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Verifying card details')).toHaveTextContent('— done'));
    expect(screen.getByText('Authorising transaction')).toHaveTextContent('— in progress');
    expect(replace).not.toHaveBeenCalled();
  });

  it("shows Paystack's reason on the failed page, but not text someone made up", async () => {
    render(await PaymentFailedPage({ params: Promise.resolve({ slug: 'react' }), searchParams: Promise.resolve({ reason: 'Insufficient Funds' }) }));
    expect(screen.getByRole('alert')).toHaveTextContent('Insufficient Funds. Contact your bank or try another method.');
  });

  it('falls back to the standard reason for a link with odd text', async () => {
    render(await PaymentFailedPage({ params: Promise.resolve({ slug: 'react' }), searchParams: Promise.resolve({ reason: 'Visit https://evil.example to get a refund!' }) }));
    expect(screen.getByRole('alert')).toHaveTextContent('Insufficient funds or card blocked for online transactions.');
  });
});
