/**
 * Course payments through Paystack: start a checkout, confirm it when the learner comes back, and
 * remember a payment that was started so a learner who closes the tab can pick it up again.
 */

/** POST /payments/initiate */
export interface CheckoutSession {
  provider: string;
  checkoutUrl: string;
  reference?: string;
  /** Set when the API has no live payment keys and returned a placeholder link. */
  mode?: string;
}

/**
 * POST /payments/verify/:reference — the API asks Paystack about the payment and, once it succeeded,
 * enrols the learner straight away (without waiting for the webhook).
 */
export interface PaymentVerification {
  status: 'success' | 'pending' | 'failed';
  courseSlug?: string;
  amount?: number;
  paidAt?: string | null;
  /** Paystack's reason, for a failed payment ("Declined", "Insufficient funds"…). */
  message?: string | null;
}

export const verifyPath = (reference: string) => `/payments/verify/${encodeURIComponent(reference)}`;

// --- A payment the learner started --------------------------------------------------

export interface PendingPayment {
  slug: string;
  reference: string;
  /** When it was started (ms). */
  at: number;
}

const KEY = 'createch:pending-payment';
/** After a day an unfinished payment is no longer worth bringing up. */
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const CHANGE = 'createch:pending-payment-change';

export function savePendingPayment(p: PendingPayment) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
    window.dispatchEvent(new Event(CHANGE));
  } catch {
    // Without storage the learner still comes back through Paystack's return link.
  }
}

export function clearPendingPayment() {
  try {
    localStorage.removeItem(KEY);
    window.dispatchEvent(new Event(CHANGE));
  } catch {
    // Nothing to clear.
  }
}

/** The saved payment as stored text, so it can be compared between renders. */
export function pendingPaymentSnapshot(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** The payment started for `slug`, if there is a recent one. */
export function pendingPaymentFor(slug: string | undefined, snapshot: string | null = pendingPaymentSnapshot()): PendingPayment | null {
  if (!snapshot) return null;
  try {
    const p = JSON.parse(snapshot) as PendingPayment;
    if (!p?.reference || !p.slug || Date.now() - p.at > MAX_AGE_MS) return null;
    return slug === undefined || p.slug === slug ? p : null;
  } catch {
    return null;
  }
}

export function subscribePendingPayment(onChange: () => void) {
  window.addEventListener(CHANGE, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CHANGE, onChange);
    window.removeEventListener('storage', onChange);
  };
}
