/**
 * How long ago a moment was, in the words the Q&A designs use: "12 minutes ago", "2 hours ago",
 * "Yesterday", "3 days ago", "1 week ago". Pass `now` only in tests, to fix the clock.
 */
export function timeAgo(iso: string, now = Date.now()): string {
  const minutes = Math.max(
    0,
    Math.floor((now - new Date(iso).getTime()) / (60 * 1000))
  );
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;

  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;

  const weeks = Math.floor(days / 7);
  return `${weeks} week${weeks === 1 ? '' : 's'} ago`;
}
