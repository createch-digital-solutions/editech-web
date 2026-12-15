/**
 * Labels and helpers for the admin pages, and sample data for the parts of the overview that aren't
 * connected to the API yet (users, analytics and course reviews are).
 */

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

export const OVERVIEW = {
  totalUsers: 12_480,
  usersTrend: 14,
  activeCourses: 186,
  coursesTrend: 8,
  monthlyRevenue: 4_250_000,
  revenueTrend: 22,
  payoutRequests: 5,
  userReports: 3,
};

/** New sign-ups per month for the last 12 months, oldest first. */
export const MONTHLY_SIGNUPS = [410, 520, 495, 640, 610, 735, 790, 760, 880, 845, 960, 1_080];

export const TOP_CATEGORIES = [
  { label: 'Web Dev', percent: 34, bar: 'bg-brand-gradient', text: 'text-brand', track: 'bg-[#fbebe2]' },
  { label: 'AI & ML', percent: 22, bar: 'bg-[#1e2a78]', text: 'text-[#1e2a78]', track: 'bg-[#ecedf3]' },
  { label: 'Data Science', percent: 18, bar: 'bg-[#0d5c3a]', text: 'text-[#0d5c3a]', track: 'bg-[#e6f0ea]' },
  { label: 'UI/UX', percent: 14, bar: 'bg-[#d4920a]', text: 'text-[#d4920a]', track: 'bg-[#fbf3e0]' },
];
