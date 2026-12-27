'use client';

import { Fragment, Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CircleCheck, CircleX, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ApiClientError } from '@/lib/api-client';
import { card, StatusPill, StudioError, td, th } from '@/components/instructor/studio-parts';
import { chip, outlineButton } from '@/components/admin/admin-parts';
import { useAdminPayoutActions, useAdminPayouts } from '@/hooks/use-admin-payouts';
import { naira, PAYOUT_STATUS } from '@/lib/instructor-data';
import type { AdminPayoutFilter, AdminPayoutRecord, AdminPayoutsResponse } from '@/types/admin-payouts';

const FILTERS: { id: AdminPayoutFilter; label: string; count: keyof AdminPayoutsResponse['counts'] }[] = [
  { id: 'PENDING', label: 'Waiting', count: 'pending' },
  { id: 'PROCESSING', label: 'Processing', count: 'processing' },
  { id: 'PAID', label: 'Paid', count: 'paid' },
  { id: 'FAILED', label: 'Failed or Rejected', count: 'failed' },
  { id: 'ALL', label: 'All', count: 'total' },
];

const EMPTY: Record<AdminPayoutFilter, string> = {
  PENDING: 'No payout requests are waiting.',
  PROCESSING: 'No payouts are being sent right now.',
  PAID: 'No payouts have been paid yet.',
  FAILED: 'No failed or rejected payouts.',
  ALL: 'No payout requests yet.',
};

const PAGE_SIZE = 20;

const iconButton = 'flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-40';
const smallButton = 'inline-flex h-9 cursor-pointer items-center rounded-lg px-3.5 font-body text-[13px] font-semibold transition-colors disabled:cursor-wait disabled:opacity-60';

const dateLabel = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** Plain words for the API's errors on approve and reject. */
function actionError(err: unknown) {
  if (err instanceof ApiClientError) {
    if (err.code === 'PAYOUT_NOT_PENDING') return 'This request was already handled. The list has been refreshed.';
    if (err.code === 'PAYOUT_NOT_FOUND') return 'That request no longer exists. The list has been refreshed.';
    if (err.code === 'BANK_ACCOUNT_NOT_LINKED') return "This instructor hasn't linked a bank account, so the money can't be sent.";
    if (err.code === 'PAYSTACK_NOT_CONFIGURED') return "Paystack transfers aren't set up on the server yet, so payouts can't be sent.";
    if (err.code === 'PAYOUT_QUEUE_UNAVAILABLE') return "The transfer couldn't be started. The request is still waiting; please try again shortly.";
    if (err.status === 403) return 'Only admins can do this. Please sign in again.';
  }
  return "That didn't go through. Please try again.";
}

/** What the admin is about to do to one request, waiting for them to confirm. */
type Pending = { id: string; kind: 'approve' | 'reject' };

function PayoutsTable() {
  const initial = useSearchParams().get('status')?.toUpperCase();
  const [filter, setFilter] = useState<AdminPayoutFilter>(FILTERS.some((f) => f.id === initial) ? (initial as AdminPayoutFilter) : 'PENDING');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [confirming, setConfirming] = useState<Pending | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Search as the admin types, once they pause.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(query.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const { data, isPending, isError, isPlaceholderData, refetch } = useAdminPayouts({ status: filter, search: search || undefined, page, limit: PAGE_SIZE });
  const { approve, reject } = useAdminPayoutActions();
  const busy = approve.isPending || reject.isPending;

  async function run(action: () => Promise<unknown>, done: string) {
    setNotice(null);
    try {
      await action();
      setNotice({ ok: true, text: done });
    } catch (err) {
      setNotice({ ok: false, text: actionError(err) });
    } finally {
      setConfirming(null);
    }
  }

  const choose = (id: AdminPayoutFilter) => {
    setFilter(id);
    setPage(1);
    setConfirming(null);
  };

  const rows = data?.items ?? [];
  const p = data?.pagination;
  const waiting = data?.counts.pending ?? 0;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="type-page-title text-[#1c0e04]">Payout Requests</h1>
          {data && (
            <p className="mt-1 font-body text-[15px] text-[#7a6655]">
              {waiting === 0 ? 'Nothing waiting' : `${waiting} ${waiting === 1 ? 'request' : 'requests'} waiting for a decision`}
            </p>
          )}
        </div>
        <label className="relative w-full sm:w-[320px]">
          <span className="sr-only">Search payout requests</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#a89282]" strokeWidth={1.9} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by instructor or transfer code"
            className="h-11 w-full rounded-xl border border-[#e8d5bb] bg-[#fffdf9] pl-10 pr-3 font-body text-[15px] text-[#1c0e04] placeholder:text-[#a89282] focus:border-[#1e2a78]/50 focus:outline-none"
          />
        </label>
      </div>

      <div role="group" aria-label="Filter payout requests" className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        {FILTERS.map((f) => {
          const n = data?.counts[f.count];
          return (
            <button key={f.id} type="button" onClick={() => choose(f.id)} aria-pressed={filter === f.id} className={chip(filter === f.id)}>
              {f.label}
              {n !== undefined && (
                <span
                  className={cn(
                    'ml-1.5 rounded-full px-1.5 text-[12px] font-bold',
                    filter === f.id ? 'bg-white/20' : f.id === 'PENDING' && n > 0 ? 'bg-[#fdf5e1] text-[#a86f00]' : 'bg-[#f3e6d6] text-[#7a6655]'
                  )}
                >
                  {n.toLocaleString('en-NG')}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {notice && (
        <p
          role={notice.ok ? 'status' : 'alert'}
          className={cn(
            'mt-4 rounded-xl border px-4 py-3 font-body text-[14px]',
            notice.ok ? 'border-[#0d5c3a]/25 bg-[#e6f0ea] text-[#0d5c3a]' : 'border-[#b42318]/25 bg-[#fdecea] text-[#b42318]'
          )}
        >
          {notice.text}
        </p>
      )}

      {isError ? (
        <StudioError onRetry={() => refetch()} />
      ) : (
        <section className={cn(card, 'mt-5 overflow-hidden transition-opacity', isPlaceholderData && 'opacity-60')} aria-label="Payout requests" aria-busy={isPending || isPlaceholderData}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead className="border-b border-[#efe2d0] bg-[#fdf6ec]">
                <tr>
                  <th scope="col" className={th}>Instructor</th>
                  <th scope="col" className={th}>Amount</th>
                  <th scope="col" className={th}>Requested</th>
                  <th scope="col" className={th}>Bank account</th>
                  <th scope="col" className={th}>Status</th>
                  <th scope="col" className={th}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#efe2d0]">
                {isPending &&
                  Array.from({ length: 4 }, (_, i) => (
                    <tr key={i} aria-hidden="true">
                      <td colSpan={6} className="px-5 py-4">
                        <div className="h-10 animate-pulse rounded-lg bg-[#f6efe6] motion-reduce:animate-none" />
                      </td>
                    </tr>
                  ))}
                {rows.map((r) => (
                  <PayoutRow key={r.id} payout={r} confirm={confirming?.id === r.id ? confirming.kind : null} busy={busy} approving={approve.isPending} rejecting={reject.isPending}
                    onAsk={(kind) => setConfirming({ id: r.id, kind })}
                    onCancel={() => setConfirming(null)}
                    onApprove={() => run(() => approve.mutateAsync(r.id), `${naira(r.amount)} to ${r.instructor.name} is approved and being sent with Paystack.`)}
                    onReject={() => run(() => reject.mutateAsync(r.id), `${r.instructor.name}'s request was rejected. ${naira(r.amount)} is back in their balance.`)}
                  />
                ))}
                {!isPending && rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className={cn(td, 'py-10 text-center text-[#7a6655]')}>
                      {search ? `No payout requests match “${search}”.` : EMPTY[filter]}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {p && p.total > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#efe2d0] px-5 py-3 font-body text-[14px] text-[#7a6655]">
              <span>
                Showing {(p.page - 1) * p.limit + 1}–{Math.min(p.page * p.limit, p.total)} of {p.total.toLocaleString('en-NG')}
              </span>
              <span className="flex gap-2">
                <button type="button" disabled={p.page <= 1} onClick={() => setPage(p.page - 1)} className={cn(outlineButton, 'h-9 disabled:cursor-not-allowed disabled:opacity-50')}>
                  Previous
                </button>
                <button type="button" disabled={p.page >= p.totalPages} onClick={() => setPage(p.page + 1)} className={cn(outlineButton, 'h-9 disabled:cursor-not-allowed disabled:opacity-50')}>
                  Next
                </button>
              </span>
            </div>
          )}
        </section>
      )}
    </>
  );
}

function PayoutRow({
  payout: r,
  confirm,
  busy,
  approving,
  rejecting,
  onAsk,
  onCancel,
  onApprove,
  onReject,
}: {
  payout: AdminPayoutRecord;
  confirm: Pending['kind'] | null;
  busy: boolean;
  approving: boolean;
  rejecting: boolean;
  onAsk: (kind: Pending['kind']) => void;
  onCancel: () => void;
  onApprove: () => void;
  onReject: () => void;
}) {
  const linked = r.instructor.hasLinkedBankAccount;
  return (
    <Fragment>
      <tr>
        <th scope="row" className={cn(td, 'text-left')}>
          <span className="block font-display text-[15px] font-bold text-[#1c0e04]">{r.instructor.name}</span>
          <span className="block font-body text-[13px] font-normal text-[#7a6655]">{r.instructor.email}</span>
        </th>
        <td className={cn(td, 'font-display text-[15px] font-bold text-[#1c0e04]')}>{naira(r.amount)}</td>
        <td className={cn(td, 'text-[#7a6655]')}>{dateLabel(r.requestedAt)}</td>
        <td className={td}>
          {linked ? <span className="text-[#0d5c3a]">Linked</span> : <span className="font-semibold text-[#b42318]">Not linked</span>}
        </td>
        <td className={td}>
          <StatusPill status={PAYOUT_STATUS[r.status] ?? 'Pending'} />
          {r.status === 'PAID' && r.paidAt && <span className="mt-1 block text-[12px] text-[#7a6655]">Paid {dateLabel(r.paidAt)}</span>}
          {r.paystackTransferCode && <span className="mt-0.5 block text-[12px] text-[#a08a78]">{r.paystackTransferCode}</span>}
        </td>
        <td className={td}>
          {r.status === 'PENDING' ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={busy || !linked}
                onClick={() => onAsk('approve')}
                aria-label={`Approve ${naira(r.amount)} for ${r.instructor.name}`}
                title={linked ? 'Approve and send' : 'No bank account linked'}
                className={cn(iconButton, 'text-[#0d5c3a] hover:bg-[#e6f0ea]')}
              >
                <CircleCheck className="h-[18px] w-[18px]" strokeWidth={1.9} aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onAsk('reject')}
                aria-label={`Reject ${naira(r.amount)} for ${r.instructor.name}`}
                title="Reject"
                className={cn(iconButton, 'text-[#b42318] hover:bg-[#fdecea]')}
              >
                <CircleX className="h-[18px] w-[18px]" strokeWidth={1.9} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <span className="text-[#c9b8a5]" aria-label="No actions">—</span>
          )}
        </td>
      </tr>

      {confirm && (
        <tr className="bg-[#fdf6ec]">
          <td colSpan={6} className="px-5 py-4 font-body">
            <div className="flex flex-wrap items-center gap-3">
              <p className="mr-auto text-[14px] text-[#3d2b1f]">
                {confirm === 'approve' ? (
                  <>
                    Send <strong>{naira(r.amount)}</strong> to <strong>{r.instructor.name}</strong>? Paystack transfers it to their linked bank account. This can&apos;t be undone.
                  </>
                ) : (
                  <>
                    Reject <strong>{r.instructor.name}</strong>&apos;s request for <strong>{naira(r.amount)}</strong>? The amount goes back to their balance and they can request it again.
                  </>
                )}
              </p>
              <button type="button" onClick={onCancel} className={cn(smallButton, 'border border-[#e8d5bb] bg-white text-[#3d2b1f]')}>
                Cancel
              </button>
              {confirm === 'approve' ? (
                <button type="button" disabled={busy} onClick={onApprove} className={cn(smallButton, 'bg-[#0d5c3a] text-white hover:bg-[#0a4a2f]')}>
                  {approving ? 'Approving…' : 'Approve and send'}
                </button>
              ) : (
                <button type="button" disabled={busy} onClick={onReject} className={cn(smallButton, 'bg-[#b42318] text-white hover:bg-[#9b1c13]')}>
                  {rejecting ? 'Rejecting…' : 'Reject request'}
                </button>
              )}
            </div>
          </td>
        </tr>
      )}
    </Fragment>
  );
}

/**
 * /admin/payouts — instructors' withdrawal requests (GET /admin/payouts) with status filters, real counts and
 * search. A waiting request can be approved (the API sends it with Paystack) or rejected (the amount goes back to
 * the instructor's balance), each after a confirmation. Approving needs the instructor's bank account linked.
 */
export default function AdminPayoutsPage() {
  return (
    <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-12 pt-7 sm:px-6 lg:px-10 lg:pt-9">
      <Suspense>
        <PayoutsTable />
      </Suspense>
    </main>
  );
}
