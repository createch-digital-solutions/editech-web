'use client';

import { Logo } from '@/components/landing/logo';
import { useSignOut } from '@/hooks/auth';
import type { AccountBlock } from '@/types/auth';

const COPY: Record<AccountBlock, { title: string; text: string }> = {
  deleted: {
    title: 'This account has been deleted',
    text: 'You can sign out and create a new account, even with the same email address.',
  },
  suspended: {
    title: 'Your account has been suspended',
    text: "You can't use Createch Elevate while it's suspended. If you think this is a mistake, please contact the Createch team.",
  },
};

/** Full-screen notice for a signed-in account the API refuses (USER_DELETED or USER_SUSPENDED), with Sign out. */
export function AccountBlocked({ reason }: { reason: AccountBlock }) {
  const { signOut } = useSignOut();
  const { title, text } = COPY[reason];
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#fdf6ec] px-4 font-body">
      <Logo size="app" />
      <div className="mt-8 w-full max-w-[420px] rounded-2xl border border-[#e8d5bb] bg-[#fffdf9] px-6 py-8 text-center shadow-sm" role="alert">
        <h1 className="type-page-title text-[#1c0e04]">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-[#7a6655]">{text}</p>
        <button
          type="button"
          onClick={() => signOut()}
          className="mt-6 h-10 cursor-pointer rounded-lg bg-brand-gradient px-5 text-sm font-semibold text-white shadow-md shadow-brand/30 hover:opacity-90"
        >
          Sign out
        </button>
      </div>
    </main>
  );
}
