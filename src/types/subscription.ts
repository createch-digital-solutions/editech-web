/**
 * Pro subscriptions (createch-api `docs/contracts/api-contracts-subscriptions.md`, `/subscriptions`),
 * mirrored locally. A subscriber can enrol in any published course without paying for it.
 */

export type SubscriptionPlanId = 'MONTHLY' | 'ANNUAL';
export type SubscriptionStatus = 'ACTIVE' | 'CANCELLED' | 'EXPIRED' | 'PAST_DUE';

export interface SubscriptionPlan {
  id: SubscriptionPlanId;
  name: string;
  interval: 'monthly' | 'annually';
  /** Naira, for the whole interval. */
  price: number;
  /** Annual only: the price spread over 12 months. */
  monthlyEquivalent?: number;
  savingsPercent: number;
  /** False until the plan is set up in Paystack; it can't be bought yet. */
  configured: boolean;
  features: string[];
}

/** GET /subscriptions/plans (public) */
export interface SubscriptionPlans {
  currency: string;
  plans: SubscriptionPlan[];
}

export interface Subscription {
  id: string;
  plan: SubscriptionPlanId;
  status: SubscriptionStatus;
  paystackSubCode?: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  cancelledAt?: string | null;
  willAutoRenew: boolean;
}

/** GET /subscriptions/me */
export interface MySubscription {
  subscribed: boolean;
  /** Pro access right now (also while cancelled or past due, until the period ends). */
  hasAccess: boolean;
  subscription: Subscription | null;
}

/** POST /subscriptions/checkout */
export interface SubscriptionCheckout {
  provider: string;
  plan: SubscriptionPlanId;
  amount: number;
  currency: string;
  reference: string;
  checkoutUrl: string;
}

/** GET /subscriptions/verify/:reference, when the learner comes back from Paystack. */
export interface SubscriptionVerification {
  status: 'success' | 'pending' | 'failed';
  plan?: SubscriptionPlanId;
  amount?: number;
  paidAt?: string | null;
  subscription?: Subscription | null;
}

/** POST /subscriptions/cancel: auto-renewal stops; access stays until `currentPeriodEnd`. */
export interface SubscriptionCancelled {
  id: string;
  plan: SubscriptionPlanId;
  status: SubscriptionStatus;
  cancelledAt: string | null;
  currentPeriodEnd: string | null;
  hasAccess: boolean;
  message?: string;
}
