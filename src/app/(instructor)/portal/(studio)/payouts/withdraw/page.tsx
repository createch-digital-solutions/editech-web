'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Banknote, CircleCheck, Info, Landmark, Loader2, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ApiClientError } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { instructorPayoutsApi } from '@/lib/instructor-payouts-api';
import { card, primaryButton, StudioError, StudioLoading } from '@/components/instructor/studio-parts';
import { useBankAccount, useBanks, usePayouts } from '@/hooks/use-instructor-data';
import { MIN_WITHDRAWAL, naira } from '@/lib/instructor-data';
import type { PayoutBankAccount, WithdrawalResult } from '@/types/instructor-earnings';

const PRESETS = [50_000, 100_000, 250_000];

const STEPS = [
  { title: 'Request submitted', note: 'Immediately', tone: 'border-[#0d5c3a] bg-[#0d5c3a] text-white' },
  { title: 'Admin review', note: 'Within 24 hours', tone: 'border-[#d4920a] text-[#d4920a]' },
  { title: 'Bank processing', note: '1–3 business days', tone: 'border-[#1e2a78] text-[#1e2a78]' },
  { title: 'Funds in your account', note: 'After bank processing', tone: 'border-[#0d5c3a] text-[#0d5c3a]' },
];

const fieldLabel = 'font-body text-[14px] font-medium text-[#3d2b1f]';
const field =
  'mt-1.5 h-12 w-full rounded-xl border border-[#e8d5bb] bg-white px-3.5 font-body text-[15px] text-[#1c0e04] outline-none transition-colors focus:border-[#0d5c3a] focus:ring-2 focus:ring-[#0d5c3a]/15';

/** What to tell the instructor for each error the payout endpoints send back. */
function problem(err: unknown, fallback: string) {
  switch (err instanceof ApiClientError ? err.code : undefined) {
    case 'INVALID_BANK_ACCOUNT':
      return "We couldn't verify that account. Check the bank and the account number, then try again.";
    case 'INSUFFICIENT_BALANCE':
      return 'That is more than your available balance now. Check the amount and try again.';
    case 'BELOW_MINIMUM_WITHDRAWAL':
      return `The minimum withdrawal is ${naira(MIN_WITHDRAWAL)}.`;
    case 'BANK_ACCOUNT_NOT_LINKED':
      return 'Add the bank account to pay into first.';
    case 'INSTRUCTOR_NOT_APPROVED':
      return 'Your instructor account needs to be approved before you can withdraw.';
    case 'PAYSTACK_NOT_CONFIGURED':
    case 'PAYSTACK_UPSTREAM_ERROR':
      return 'Payouts are unavailable right now. Please try again later.';
    default:
      return fallback;
  }
}

/**
 * The bank account withdrawals are paid into. Once linked it shows the bank, the name on the account and
 * its last 4 digits, with Change; otherwise the instructor picks their bank and types the 10-digit account
 * number, and Paystack checks it before it is saved.
 */
function BankAccount({ data, onLinked }: { data: PayoutBankAccount; onLinked: (account: PayoutBankAccount) => void }) {
  const account = data.linked ? data.account : null;
  const [editing, setEditing] = useState(!account);
  const banks = useBanks(editing);
  const [bankCode, setBankCode] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [tried, setTried] = useState(false);

  const link = useMutation({
    mutationFn: () => instructorPayoutsApi.linkBankAccount(bankCode, accountNumber),
    onSuccess: (linked) => {
      onLinked(linked);
      setEditing(false);
      setAccountNumber('');
      setTried(false);
    },
  });

  const invalid = !bankCode ? 'Choose your bank.' : !/^\d{10}$/.test(accountNumber) ? 'Enter your 10-digit account number.' : null;
  const verify = () => {
    setTried(true);
    if (!invalid && !link.isPending) link.mutate();
  };

  if (account && !editing) {
    return (
      <div className="mt-2 flex items-center gap-4 rounded-xl border-2 border-[#0d5c3a]/30 bg-[#eefaf3] px-4 py-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-[#0d5c3a]" aria-hidden="true">
          <Landmark className="h-6 w-6" strokeWidth={1.7} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-body text-[15px] font-semibold text-[#1c0e04]">{account.bankName}</p>
          <p className="truncate font-body text-[14px] text-[#7a6655]">
            {account.accountName} · <span aria-label={`account ending in ${account.accountNumberLast4}`}>•••• {account.accountNumberLast4}</span>
          </p>
        </div>
        <button type="button" onClick={() => setEditing(true)} className="cursor-pointer font-body text-[14px] font-semibold text-brand hover:text-brand-light">
          Change
        </button>
      </div>
    );
  }

  const error = (tried && invalid) || (link.isError && problem(link.error, "We couldn't save that account just now. Please try again."));
  return (
    <div className="mt-2 rounded-xl border-2 border-[#e8d5bb] bg-[#fdf9f3] px-4 py-4">
      <p className="font-body text-[14px] text-[#7a6655]">Add the account to pay into. We check the name on it with Paystack before saving it.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="payout-bank" className={fieldLabel}>
            Bank
          </label>
          <select id="payout-bank" value={bankCode} onChange={(e) => setBankCode(e.target.value)} disabled={!banks.data} className={cn(field, 'cursor-pointer')}>
            <option value="">{banks.isError ? "Couldn't load banks" : banks.data ? 'Choose your bank' : 'Loading banks…'}</option>
            {banks.data?.map((b) => (
              <option key={b.code} value={b.code}>
                {b.name}
              </option>
            ))}
          </select>
          {banks.isError && (
            <button type="button" onClick={() => banks.refetch()} className="mt-1 cursor-pointer font-body text-[13px] font-semibold text-brand hover:text-brand-light">
              Try again
            </button>
          )}
        </div>
        <div>
          <label htmlFor="payout-account-number" className={fieldLabel}>
            Account number
          </label>
          <input
            id="payout-account-number"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0123456789"
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                verify();
              }
            }}
            className={cn(field, 'font-mono tracking-wider')}
          />
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-2 font-body text-[13px] text-[#b42318]">
          {error}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={verify} disabled={link.isPending} className={cn(primaryButton, 'cursor-pointer disabled:cursor-wait disabled:opacity-70')}>
          {link.isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Checking…
            </>
          ) : (
            'Verify and save'
          )}
        </button>
        {account && (
          <button type="button" onClick={() => setEditing(false)} className="cursor-pointer font-body text-[14px] font-semibold text-[#7a6655] hover:text-[#1c0e04]">
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}

/** Shown once the request is sent: the amount, and where to follow it. */
function Submitted({ result }: { result: WithdrawalResult }) {
  return (
    <section className={cn(card, 'mt-7 flex flex-col items-center px-6 py-10 text-center')} role="status" aria-labelledby="sent-title">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#e6f0ea] text-[#0d5c3a]" aria-hidden="true">
        <CircleCheck className="h-7 w-7" strokeWidth={2} />
      </span>
      <h2 id="sent-title" className="type-section-title mt-4 text-[#1c0e04]">
        Withdrawal request sent
      </h2>
      <p className="mt-1 max-w-sm font-body text-[15px] text-[#7a6655]">
        We&apos;ll review your request for <strong className="text-[#1c0e04]">{naira(result.payout.amount)}</strong> within 24 hours, then send it to your bank.
      </p>
      <p className="mt-3 font-body text-[14px] text-[#7a6655]">
        Available balance now: <strong className="text-[#0d5c3a]">{naira(result.summary.availableBalance)}</strong>
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/portal/payouts/pending" className={primaryButton}>
          Track this request <ArrowRight className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
        </Link>
        <Link
          href="/portal/payouts"
          className="inline-flex h-10 items-center rounded-xl border border-[#e8d5bb] bg-white px-5 font-body text-[14px] font-medium text-[#3d2b1f] transition-colors hover:bg-[#fdf9f3]"
        >
          Back to Payouts
        </Link>
      </div>
    </section>
  );
}

function WithdrawForm({ availableBalance }: { availableBalance: number }) {
  const params = useSearchParams();
  const queryClient = useQueryClient();
  const bank = useBankAccount();
  // A failed payout's retry link passes its amount.
  const [amount, setAmount] = useState(() => Math.min(Number(params.get('amount')) || availableBalance, availableBalance));
  const [touched, setTouched] = useState(false);

  const send = useMutation({
    mutationFn: () => instructorPayoutsApi.requestWithdrawal(amount),
    // The balance, pending total and history all change.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.instructor._root() }),
    onError: (err) => {
      if (err instanceof ApiClientError && err.code === 'INSUFFICIENT_BALANCE') queryClient.invalidateQueries({ queryKey: queryKeys.instructor.payouts() });
    },
  });

  if (send.data) return <Submitted result={send.data} />;

  const linked = bank.data?.linked === true;
  const error =
    amount < MIN_WITHDRAWAL ? `The minimum withdrawal is ${naira(MIN_WITHDRAWAL)}.` : amount > availableBalance ? `You can withdraw up to ${naira(availableBalance)}.` : null;

  const choose = (n: number) => {
    setAmount(n);
    setTouched(true);
    send.reset();
  };

  return (
    <div className={cn(card, 'mt-7 p-5 sm:p-8')}>
      <form
        id="withdraw-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setTouched(true);
          if (!error && linked && !send.isPending) send.mutate();
        }}
      >
        <label htmlFor="withdraw-amount" className="font-body text-[15px] font-semibold text-[#3d2b1f]">
          Amount to Withdraw
        </label>
        <div className={cn('mt-2 flex items-center gap-2 rounded-xl border-2 bg-[#eefaf3] px-4', touched && error ? 'border-[#b42318]' : 'border-[#0d5c3a]')}>
          <span className="font-display text-[24px] font-extrabold text-[#0d5c3a]" aria-hidden="true">
            ₦
          </span>
          <input
            id="withdraw-amount"
            inputMode="numeric"
            autoComplete="off"
            value={amount ? amount.toLocaleString('en-NG') : ''}
            onChange={(e) => choose(Number(e.target.value.replace(/\D/g, '').slice(0, 12)))}
            aria-invalid={touched && !!error}
            aria-describedby={touched && error ? 'withdraw-error' : undefined}
            className="h-14 min-w-0 flex-1 bg-transparent font-display text-[26px] font-extrabold text-[#1c0e04] outline-none"
          />
          <button type="button" onClick={() => choose(availableBalance)} className="cursor-pointer font-body text-[14px] font-semibold text-[#7a6655] hover:text-[#0d5c3a]">
            Max
          </button>
        </div>
        {touched && error && (
          <p id="withdraw-error" role="alert" className="mt-2 font-body text-[13px] text-[#b42318]">
            {error}
          </p>
        )}

        <div role="group" aria-label="Quick amounts" className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[...PRESETS.filter((p) => p < availableBalance), availableBalance].map((p) => {
            const active = amount === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => choose(p)}
                aria-pressed={active}
                className={cn(
                  'h-10 cursor-pointer rounded-xl border font-body text-[14px] transition-colors',
                  active ? 'border-[#0d5c3a] bg-[#eefaf3] font-bold text-[#0d5c3a]' : 'border-[#e8d5bb] bg-[#fffdf9] text-[#7a6655] hover:border-[#0d5c3a]/40'
                )}
              >
                {p === availableBalance ? `All (${naira(p)})` : naira(p)}
              </button>
            );
          })}
        </div>
      </form>

      <h2 className="mt-7 font-body text-[15px] font-semibold text-[#3d2b1f]">Destination Account</h2>
      {bank.isPending ? (
        <div className="mt-2 h-[84px] animate-pulse rounded-xl bg-[#f3e6d6] motion-reduce:animate-none" role="status" aria-label="Loading your bank account" />
      ) : bank.isError ? (
        <div className="mt-2 rounded-xl border-2 border-[#e8d5bb] bg-[#fdf9f3] px-4 py-4" role="alert">
          <p className="font-body text-[14px] text-[#7a6655]">We couldn&apos;t load your bank account.</p>
          <button type="button" onClick={() => bank.refetch()} className="mt-1 cursor-pointer font-body text-[14px] font-semibold text-brand hover:text-brand-light">
            Try again
          </button>
        </div>
      ) : (
        <BankAccount data={bank.data} onLinked={(account) => queryClient.setQueryData(queryKeys.instructor.bankAccount(), account)} />
      )}

      <section className="mt-7 rounded-xl border border-[#efe2d0] bg-[#faf0e2] px-5 py-5" aria-labelledby="next-title">
        <h2 id="next-title" className="font-body text-[15px] font-semibold text-[#3d2b1f]">
          What happens next?
        </h2>
        <ol className="mt-4 space-y-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 font-body text-[13px] font-bold', s.tone)} aria-hidden="true">
                {i === 0 ? <CircleCheck className="h-4 w-4" strokeWidth={2.4} /> : i + 1}
              </span>
              <div>
                <p className="font-body text-[15px] font-semibold text-[#1c0e04]">{s.title}</p>
                <p className="font-body text-[13px] text-[#7a6655]">{s.note}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {send.isError && (
        <p role="alert" className="mt-7 font-body text-[14px] text-[#b42318]">
          {problem(send.error, "We couldn't send your request just now. Please try again.")}
        </p>
      )}
      {bank.data && !linked && (
        <p className="mt-7 flex items-start gap-2 rounded-xl border border-[#c9d2fa] bg-[#eef1ff] px-4 py-3 font-body text-[14px] text-[#1e2a78]">
          <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          Add your bank account above to send the request.
        </p>
      )}
      <button
        type="submit"
        form="withdraw-form"
        disabled={!linked || send.isPending}
        className="mt-4 flex h-12 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-brand-gradient font-body text-[16px] font-semibold text-white shadow-md shadow-brand/30 transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {send.isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Sending…
          </>
        ) : (
          <>
            Submit Withdrawal Request <ArrowRight className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
          </>
        )}
      </button>
      <p className="mt-4 flex items-center justify-center gap-1.5 font-body text-[13px] text-[#a08a78]">
        <Lock className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
        Secured · Processed by Paystack
      </p>
    </div>
  );
}

/** /portal/payouts/withdraw — choose an amount, add or confirm the bank account, and send a withdrawal request for admin review. */
export default function WithdrawPage() {
  const { data, isPending, isError, refetch } = usePayouts();
  const availableBalance = data?.summary.availableBalance ?? 0;
  return (
    <main className="mx-auto w-full max-w-[760px] flex-1 px-4 pb-12 pt-8 sm:px-6 lg:pt-10">
      <div className="text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#075c45] text-[#7ee0b5]" aria-hidden="true">
          <Banknote className="h-8 w-8" strokeWidth={1.7} />
        </span>
        <h1 className="type-page-title mt-4 text-[#1c0e04]">Withdrawal Request</h1>
        {data && (
          <p className="mt-1 font-body text-[15px] text-[#7a6655]">
            Available balance: <strong className="text-[#0d5c3a]">{naira(availableBalance)}</strong>
          </p>
        )}
      </div>
      {isPending ? (
        <StudioLoading cards={0} />
      ) : isError || !data ? (
        <StudioError onRetry={() => refetch()} />
      ) : (
        <Suspense>
          <WithdrawForm availableBalance={availableBalance} />
        </Suspense>
      )}
    </main>
  );
}
