/** Labels and helpers for the admin pages. */

/** How the admin pages label a role and an account status. */
export type AdminRole = 'Learner' | 'Instructor' | 'Admin';
export type AdminUserStatus = 'Active' | 'Suspended' | 'Pending';

/** "just now", "2h ago", "1d ago" from an ISO date. */
export function ago(iso: string, now = Date.now()) {
  const hours = Math.floor((now - new Date(iso).getTime()) / 3_600_000);
  if (!(hours >= 1)) return 'just now';
  return hours < 24 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`;
}

/** "8h 30m" from minutes. */
export const length = (minutes: number) => (minutes >= 60 ? `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m` : `${minutes}m`);
