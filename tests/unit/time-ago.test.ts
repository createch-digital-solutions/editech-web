import { describe, expect, it } from 'vitest';
import { timeAgo } from '@/lib/time-ago';

// A fixed "now", so these tests give the same answer on any day.
const NOW = new Date('2026-12-12T12:00:00Z').getTime();
const minutesAgo = (minutes: number) =>
  new Date(NOW - minutes * 60 * 1000).toISOString();

describe('timeAgo', () => {
  it('says "Just now" for the last minute', () => {
    expect(timeAgo(minutesAgo(0), NOW)).toBe('Just now');
  });

  it('counts minutes', () => {
    expect(timeAgo(minutesAgo(1), NOW)).toBe('1 minute ago');
    expect(timeAgo(minutesAgo(45), NOW)).toBe('45 minutes ago');
  });

  it('counts hours', () => {
    expect(timeAgo(minutesAgo(60), NOW)).toBe('1 hour ago');
    expect(timeAgo(minutesAgo(2 * 60), NOW)).toBe('2 hours ago');
    expect(timeAgo(minutesAgo(23 * 60 + 59), NOW)).toBe('23 hours ago');
  });

  it('says "Yesterday" for the day before', () => {
    expect(timeAgo(minutesAgo(24 * 60), NOW)).toBe('Yesterday');
    expect(timeAgo(minutesAgo(47 * 60), NOW)).toBe('Yesterday');
  });

  it('counts days up to a week', () => {
    expect(timeAgo(minutesAgo(72 * 60), NOW)).toBe('3 days ago');
    expect(timeAgo(minutesAgo(6 * 24 * 60), NOW)).toBe('6 days ago');
  });

  it('counts weeks', () => {
    expect(timeAgo(minutesAgo(7 * 24 * 60), NOW)).toBe('1 week ago');
    expect(timeAgo(minutesAgo(14 * 24 * 60), NOW)).toBe('2 weeks ago');
  });
});
