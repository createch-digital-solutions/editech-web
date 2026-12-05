'use client';

import { Fragment, Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CircleCheck, CircleX, Eye, RotateCcw, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ApiClientError } from '@/lib/api-client';
import { card, StudioError, td, th } from '@/components/instructor/studio-parts';
import { chip, outlineButton, Pill } from '@/components/admin/admin-parts';
import { useCurrentUser } from '@/hooks/auth/use-current-user';
import { useAdminUserActions, useAdminUsers } from '@/hooks/use-admin-users';
import type { AdminRole, AdminUserStatus } from '@/lib/admin-data';
import type { AdminUserRecord, AdminUsersQuery, AdminUsersResponse } from '@/types/admin-users';

const FILTERS: { id: string; label: string; query: AdminUsersQuery; count: keyof AdminUsersResponse['counts'] }[] = [
  { id: 'all', label: 'All Users', query: {}, count: 'total' },
  { id: 'learners', label: 'Learners', query: { role: 'LEARNER' }, count: 'learners' },
  { id: 'instructors', label: 'Instructors', query: { role: 'INSTRUCTOR' }, count: 'instructors' },
  { id: 'admins', label: 'Admins', query: { role: 'ADMIN' }, count: 'admins' },
  { id: 'suspended', label: 'Suspended', query: { status: 'SUSPENDED' }, count: 'suspended' },
  { id: 'pending', label: 'Awaiting Approval', query: { status: 'PENDING' }, count: 'pendingInstructors' },
];

const PAGE_SIZE = 20;

const ROLE: Record<AdminUserRecord['role'], AdminRole> = { LEARNER: 'Learner', INSTRUCTOR: 'Instructor', ADMIN: 'Admin' };
const STATUS: Record<AdminUserRecord['displayStatus'], AdminUserStatus> = { ACTIVE: 'Active', SUSPENDED: 'Suspended', PENDING: 'Pending' };

const iconButton = 'flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#7a6655] transition-colors hover:bg-[#fdf6ec] hover:text-[#1c0e04] disabled:cursor-wait disabled:opacity-50';
const smallButton = 'inline-flex h-9 cursor-pointer items-center rounded-lg px-3.5 font-body text-[13px] font-semibold transition-colors disabled:cursor-wait disabled:opacity-60';

const joinedLabel = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });

/** Plain words for the API's errors on these actions. */
function actionError(err: unknown) {
  if (err instanceof ApiClientError) {
    if (err.code === 'CANNOT_SUSPEND_SELF') return "You can't suspend your own account.";
    if (err.code === 'USER_NOT_FOUND' || err.code === 'INSTRUCTOR_NOT_FOUND') return 'That account no longer exists. The list has been refreshed.';
    if (err.status === 403) return 'Only admins can do this. Please sign in again.';
  }
  return "That didn't go through. Please try again.";
}

function UserAvatar({ user }: { user: AdminUserRecord }) {
  if (user.avatarUrl && /^https?:\/\//.test(user.avatarUrl)) {
    // eslint-disable-next-line @next/next/no-img-element -- avatars come from any host (Clerk, Google)
    return <img src={user.avatarUrl} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />;
  }
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#ecedf3] font-display text-[15px] font-bold text-[#1e2a78]" aria-hidden="true">
      {user.name.charAt(0)}
    </span>
  );
}

/** What the admin is about to do to one account, waiting for them to confirm. */
type Pending = { id: string; kind: 'suspend' | 'reject' };

function UsersTable() {
  const initial = useSearchParams().get('filter');
  const [filter, setFilter] = useState(FILTERS.some((f) => f.id === initial) ? (initial as string) : 'all');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<Pending | null>(null);
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const me = useCurrentUser().user;

  // Search as the admin types, once they pause.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(query.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const chosen = FILTERS.find((f) => f.id === filter) ?? FILTERS[0];
  const { data, isPending, isError, isPlaceholderData, refetch } = useAdminUsers({ ...chosen.query, search: search || undefined, page, limit: PAGE_SIZE });
  const { setStatus, approve, reject } = useAdminUserActions();
  const busy = setStatus.isPending || approve.isPending || reject.isPending;

  async function run(action: () => Promise<unknown>, done: string) {
    setNotice(null);
    try {
      await action();
      setNotice({ ok: true, text: done });
    } catch (err) {
      setNotice({ ok: false, text: actionError(err) });
    } finally {
      setConfirming(null);
      setReason('');
    }
  }

  const choose = (id: string) => {
    setFilter(id);
    setPage(1);
    setConfirming(null);
  };

  const rows = data?.items ?? [];
  const p = data?.pagination;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="type-page-title text-[#1c0e04]">User Management</h1>
          {data && (
            <p className="mt-1 font-body text-[15px] text-[#7a6655]">
              {data.counts.total.toLocaleString('en-NG')} {data.counts.total === 1 ? 'account' : 'accounts'}
              {data.counts.pendingInstructors > 0 && ` · ${data.counts.pendingInstructors} waiting for approval`}
            </p>
          )}
        </div>
        <label className="relative w-full sm:w-[320px]">
          <span className="sr-only">Search users</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#a89282]" strokeWidth={1.9} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or email"
            className="h-11 w-full rounded-xl border border-[#e8d5bb] bg-[#fffdf9] pl-10 pr-3 font-body text-[15px] text-[#1c0e04] placeholder:text-[#a89282] focus:border-[#1e2a78]/50 focus:outline-none"
          />
        </label>
      </div>

      <div role="group" aria-label="Filter users" className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        {FILTERS.map((f) => {
          const n = data?.counts[f.count];
          return (
            <button key={f.id} type="button" onClick={() => choose(f.id)} aria-pressed={filter === f.id} className={chip(filter === f.id)}>
              {f.label}
              {n !== undefined && (f.id !== 'pending' || n > 0) && (
                <span
                  className={cn(
                    'ml-1.5 rounded-full px-1.5 text-[12px] font-bold',
                    filter === f.id ? 'bg-white/20' : f.id === 'pending' ? 'bg-[#fdf5e1] text-[#a86f00]' : 'bg-[#f3e6d6] text-[#7a6655]'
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
        <section className={cn(card, 'mt-5 overflow-hidden transition-opacity', isPlaceholderData && 'opacity-60')} aria-label="Users" aria-busy={isPending || isPlaceholderData}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px]">
              <thead className="border-b border-[#efe2d0] bg-[#fdf6ec]">
                <tr>
                  <th scope="col" className={th}>User</th>
                  <th scope="col" className={th}>Email</th>
                  <th scope="col" className={th}>Role</th>
                  <th scope="col" className={th}>Status</th>
                  <th scope="col" className={th}>Joined</th>
                  <th scope="col" className={th}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#efe2d0]">
                {isPending &&
                  Array.from({ length: 5 }, (_, i) => (
                    <tr key={i} aria-hidden="true">
                      <td colSpan={6} className="px-5 py-4">
                        <div className="h-10 animate-pulse rounded-lg bg-[#f6efe6] motion-reduce:animate-none" />
                      </td>
                    </tr>
                  ))}
                {rows.map((u) => {
                  const isMe = me?.id === u.id;
                  const confirm = confirming?.id === u.id ? confirming.kind : null;
                  return (
                    <Fragment key={u.id}>
                      <tr>
                        <th scope="row" className={cn(td, 'text-left')}>
                          <span className="flex items-center gap-3 font-display text-[15px] font-bold text-[#1c0e04]">
                            <UserAvatar user={u} />
                            {u.name}
                            {isMe && <span className="rounded-full bg-[#ecedf3] px-2 py-0.5 font-body text-[11px] font-semibold text-[#1e2a78]">You</span>}
                          </span>
                        </th>
                        <td className={cn(td, 'text-[#7a6655]')}>{u.email}</td>
                        <td className={td}>
                          <Pill value={ROLE[u.role] ?? 'Learner'} />
                        </td>
                        <td className={td}>
                          <Pill value={STATUS[u.displayStatus] ?? 'Active'} />
                        </td>
                        <td className={cn(td, 'text-[#7a6655]')}>{joinedLabel(u.createdAt)}</td>
                        <td className={td}>
                          <div className="flex items-center gap-1">
                            <button type="button" onClick={() => setOpenId(openId === u.id ? null : u.id)} aria-expanded={openId === u.id} aria-label={`Details for ${u.name}`} className={iconButton}>
                              <Eye className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
                            </button>
                            {u.displayStatus === 'PENDING' ? (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => run(() => approve.mutateAsync(u.id), `${u.name} is approved and can now publish courses.`)}
                                  aria-label={`Approve ${u.name}`}
                                  title="Approve"
                                  className={cn(iconButton, 'text-[#0d5c3a] hover:bg-[#e6f0ea] hover:text-[#0d5c3a]')}
                                >
                                  <CircleCheck className="h-[18px] w-[18px]" strokeWidth={1.9} aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => setConfirming({ id: u.id, kind: 'reject' })}
                                  aria-label={`Reject ${u.name}`}
                                  title="Reject"
                                  className={cn(iconButton, 'text-[#b42318] hover:bg-[#fdecea] hover:text-[#b42318]')}
                                >
                                  <CircleX className="h-[18px] w-[18px]" strokeWidth={1.9} aria-hidden="true" />
                                </button>
                              </>
                            ) : u.displayStatus === 'SUSPENDED' ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => run(() => setStatus.mutateAsync({ id: u.id, status: 'ACTIVE' }), `${u.name} can sign in again.`)}
                                aria-label={`Reactivate ${u.name}`}
                                title="Reactivate"
                                className={iconButton}
                              >
                                <RotateCcw className="h-[18px] w-[18px]" strokeWidth={1.9} aria-hidden="true" />
                              </button>
                            ) : (
                              !isMe && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => setConfirming({ id: u.id, kind: 'suspend' })}
                                  aria-label={`Suspend ${u.name}`}
                                  title="Suspend"
                                  className={cn(iconButton, 'hover:bg-[#fdecea] hover:text-[#b42318]')}
                                >
                                  <CircleX className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
                                </button>
                              )
                            )}
                          </div>
                        </td>
                      </tr>

                      {confirm && (
                        <tr className="bg-[#fdf6ec]">
                          <td colSpan={6} className="px-5 py-4 font-body">
                            {confirm === 'suspend' ? (
                              <div className="flex flex-wrap items-center gap-3">
                                <p className="mr-auto text-[14px] text-[#3d2b1f]">
                                  Suspend <strong>{u.name}</strong>? They won&apos;t be able to sign in until you reactivate them.
                                </p>
                                <button type="button" onClick={() => setConfirming(null)} className={cn(smallButton, 'border border-[#e8d5bb] bg-white text-[#3d2b1f]')}>
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => run(() => setStatus.mutateAsync({ id: u.id, status: 'SUSPENDED' }), `${u.name} is suspended.`)}
                                  className={cn(smallButton, 'bg-[#b42318] text-white hover:bg-[#9b1c13]')}
                                >
                                  {setStatus.isPending ? 'Suspending…' : 'Suspend account'}
                                </button>
                              </div>
                            ) : (
                              <div className="space-y-3">
                                <p className="text-[14px] text-[#3d2b1f]">
                                  Reject <strong>{u.name}</strong>&apos;s instructor application? Their account stays, but they can&apos;t publish courses.
                                </p>
                                <label className="block">
                                  <span className="text-[13px] font-semibold text-[#3d2b1f]">
                                    Reason <span className="font-normal text-[#a08a78]">(optional)</span>
                                  </span>
                                  <textarea
                                    rows={2}
                                    maxLength={1000}
                                    value={reason}
                                    onChange={(e) => setReason(e.target.value)}
                                    placeholder="e.g. Please add more detail about your teaching experience."
                                    className="mt-1.5 w-full rounded-xl border border-[#e8d5bb] bg-white px-3 py-2 text-[14px] text-[#1c0e04] placeholder:text-[#a89282] focus:border-[#1e2a78]/50 focus:outline-none"
                                  />
                                </label>
                                <div className="flex justify-end gap-3">
                                  <button type="button" onClick={() => setConfirming(null)} className={cn(smallButton, 'border border-[#e8d5bb] bg-white text-[#3d2b1f]')}>
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => run(() => reject.mutateAsync({ id: u.id, reason: reason.trim() || undefined }), `${u.name}'s application was rejected.`)}
                                    className={cn(smallButton, 'bg-[#b42318] text-white hover:bg-[#9b1c13]')}
                                  >
                                    {reject.isPending ? 'Rejecting…' : 'Reject application'}
                                  </button>
                                </div>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}

                      {openId === u.id && (
                        <tr className="bg-[#fdf9f3]">
                          <td colSpan={6} className="px-5 pb-5 pt-1 font-body text-[14px] leading-6 text-[#3d2b1f]">
                            {u.role === 'INSTRUCTOR' ? (
                              <>
                                <p>
                                  <strong>Teaches:</strong> {u.expertise.length ? u.expertise.join(', ') : '—'} · {u.coursesCount} {u.coursesCount === 1 ? 'course' : 'courses'}
                                </p>
                                <p className="mt-1 max-w-[720px] text-[#7a6655]">{u.bio || 'No bio yet.'}</p>
                              </>
                            ) : u.role === 'LEARNER' ? (
                              <p>
                                <strong>Enrolled in:</strong> {u.enrolmentsCount} {u.enrolmentsCount === 1 ? 'course' : 'courses'}
                              </p>
                            ) : (
                              <p>Platform administrator.</p>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
                {!isPending && rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className={cn(td, 'py-10 text-center text-[#7a6655]')}>
                      {search ? `No users match “${search}”.` : chosen.id === 'pending' ? 'No instructor applications are waiting.' : 'No users here yet.'}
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

/**
 * /admin/users — every account (GET /admin/users) with search, role and status filters and real counts.
 * Approve or reject instructor applications, and suspend or reactivate accounts, each after a
 * confirmation; an admin can't suspend themselves.
 */
export default function UserManagementPage() {
  return (
    <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-12 pt-7 sm:px-6 lg:px-10 lg:pt-9">
      <Suspense>
        <UsersTable />
      </Suspense>
    </main>
  );
}
