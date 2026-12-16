'use client';

import { useAuth } from '@clerk/nextjs';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiClientError, apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import type { MySubscription, SubscriptionCancelled, SubscriptionCheckout, SubscriptionPlanId, SubscriptionPlans } from '@/types/subscription';

/** The API doesn't have subscriptions yet (the endpoints aren't live): show "coming soon", not an error. */
export const notLiveYet = (err: unknown) => err instanceof ApiClientError && (err.status === 404 || err.status === 405);

/** Asking again won't help for a 4xx; anything else (a network blip, a cold server) gets one more try. */
const retryOnce = (count: number, err: unknown) => count < 1 && !(err instanceof ApiClientError && err.status < 500);

/** GET /subscriptions/plans (public): Pro Monthly and Pro Annual, with prices and what's included. */
export function useSubscriptionPlans() {
  return useQuery({
    queryKey: queryKeys.subscription.plans(),
    queryFn: () => apiClient.get<SubscriptionPlans>('/subscriptions/plans', { skipAuth: true }),
    staleTime: 10 * 60 * 1000,
    retry: retryOnce,
  });
}

/**
 * GET /subscriptions/me: the signed-in person's subscription and whether it gives Pro access now.
 * Nothing is asked while signed out; `hasAccess` is then false.
 */
export function useMySubscription() {
  const { isSignedIn } = useAuth();
  const query = useQuery({
    queryKey: queryKeys.subscription.mine(),
    queryFn: () => apiClient.get<MySubscription>('/subscriptions/me'),
    enabled: !!isSignedIn,
    staleTime: 60 * 1000,
    retry: retryOnce,
  });
  return { ...query, hasAccess: !!isSignedIn && !!query.data?.hasAccess };
}

/**
 * - checkout: POST /subscriptions/checkout, returns Paystack's payment page to send the learner to.
 * - cancel: POST /subscriptions/cancel, stops auto-renewal (Pro stays until the period ends).
 * - manageLink: POST /subscriptions/manage-link, Paystack's page for changing the card.
 */
export function useSubscriptionActions() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.subscription._root() });

  const checkout = useMutation({
    mutationFn: (plan: SubscriptionPlanId) => apiClient.post<SubscriptionCheckout>('/subscriptions/checkout', { plan }),
  });
  const cancel = useMutation({
    mutationFn: () => apiClient.post<SubscriptionCancelled>('/subscriptions/cancel'),
    onSettled: refresh,
  });
  const manageLink = useMutation({
    mutationFn: () => apiClient.post<{ manageUrl: string }>('/subscriptions/manage-link'),
  });

  return { checkout, cancel, manageLink };
}

/** Plain words for the subscription endpoints' errors. */
export function subscriptionErrorText(err: unknown): string {
  if (err instanceof ApiClientError) {
    if (err.code === 'ALREADY_SUBSCRIBED') return 'You already have Pro.';
    if (err.code === 'SUBSCRIPTION_PLAN_NOT_CONFIGURED' || err.code === 'PAYSTACK_NOT_CONFIGURED') return "Subscriptions can't be bought just yet. Please check back soon.";
    if (err.code === 'NO_ACTIVE_SUBSCRIPTION') return "You don't have an active subscription.";
    if (err.code === 'PAYSTACK_UPSTREAM_ERROR' || err.code === 'PAYSTACK_UNAVAILABLE') return "Paystack didn't answer. Please try again in a moment.";
    if (notLiveYet(err)) return 'Subscriptions are coming soon.';
    if (err.status === 401) return 'Your session has ended. Please sign in again.';
  }
  return "That didn't go through. Please try again.";
}

/** "15 January 2027" */
export const longDate = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
