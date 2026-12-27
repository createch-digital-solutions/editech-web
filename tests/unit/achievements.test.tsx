import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AchievementsView } from '@/app/(learner)/(app)/dashboard/achievements/achievements-view';
import ProfilePage from '@/app/(learner)/(app)/profile/page';
import { ApiClientError, apiClient } from '@/lib/api-client';
import type { GamificationSummary, LearnerBadges, XpHistory, XpTransaction } from '@/types/gamification';

vi.mock('next/navigation', () => ({ usePathname: () => '/dashboard/achievements', useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock('@clerk/nextjs', () => ({
  useAuth: () => ({ isLoaded: true, isSignedIn: true }),
  useUser: () => ({ user: { fullName: 'Ngozi Okafor', createdAt: new Date('2026-10-01') } }),
}));
vi.mock('@/hooks/auth/use-current-user', () => ({
  useCurrentUser: () => ({ user: { firstName: 'Ngozi', learnerProfile: { xpTotal: 0, streakDays: 0 } }, isLoading: false, isSignedIn: true }),
}));
vi.mock('@/hooks/use-my-enrolments', () => ({ useMyEnrolments: () => ({ data: [], isLoading: false }) }));
vi.mock('@/components/learner/app-header', () => ({ LearnerAvatar: () => null }));
vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-client')>();
  return { ...actual, apiClient: { get: vi.fn() } };
});

const SUMMARY: GamificationSummary = {
  totalXp: 1250,
  currentLevel: 3,
  xpIntoLevel: 250,
  xpForNextLevel: 250,
  nextLevelXp: 1500,
  streakDays: 8,
  longestStreak: 12,
  inGracePeriod: false,
  freezeAvailable: true,
  lastActive: '2026-12-22T09:00:00.000Z',
  badgesCount: 2,
  recentXp: [],
};

/** The live badge catalogue, with two of the five earned. */
const BADGES: LearnerBadges = {
  earnedCount: 2,
  totalCount: 5,
  earned: [
    { id: 'b3', name: 'Streak Champion', description: 'Maintained a 7-day continuous learning streak.', iconUrl: '/badges/streak-champion.svg', triggerType: 'STREAK_7_DAYS', xpBonus: 200, earnedAt: '2026-12-20T10:00:00.000Z' },
    { id: 'b1', name: 'Quick Starter', description: 'Completed your first lesson on Createch.', iconUrl: '/badges/quick-starter.svg', triggerType: 'FIRST_LESSON', xpBonus: 50, earnedAt: '2026-12-10T10:00:00.000Z' },
  ],
  available: [
    { id: 'b2', name: 'Quiz Master', description: 'Achieved a perfect score on any lesson quiz.', iconUrl: '/badges/quiz-master.svg', triggerType: 'PERFECT_QUIZ', xpBonus: 150 },
    { id: 'b4', name: 'Consistent Learner', description: 'Studied for 14 consecutive days without breaking streak.', iconUrl: '/badges/consistent.svg', triggerType: 'STREAK_14_DAYS', xpBonus: 350 },
    { id: 'b5', name: 'Certified Graduate', description: 'Successfully finished an entire course and earned an industry certificate.', iconUrl: '/badges/graduate.svg', triggerType: 'COURSE_COMPLETE', xpBonus: 500 },
  ],
};

const tx = (n: number, action: XpTransaction['action'] = 'LESSON_COMPLETE', xpAmount = 50): XpTransaction => ({ id: `t${n}`, action, xpAmount, referenceId: null, earnedAt: '2026-12-21T10:00:00.000Z' });
const page = (items: XpTransaction[], p: number, totalPages: number): XpHistory => ({ items, pagination: { page: p, limit: 10, total: totalPages * 10, totalPages } });

let summary: GamificationSummary | Error = SUMMARY;
let badges: LearnerBadges | Error = BADGES;
let history: Record<number, XpHistory> = {};

function mockApi() {
  vi.mocked(apiClient.get).mockImplementation(async (path: string) => {
    const pageNo = Number(new URLSearchParams(path.split('?')[1]).get('page'));
    const answer =
      path === '/gamification/summary' ? summary
      : path === '/gamification/badges' ? badges
      : path.startsWith('/gamification/xp/history') ? history[pageNo]
      : path === '/certificates' ? []
      : undefined;
    if (answer instanceof Error) throw answer;
    return answer;
  });
}

const withQuery = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

beforeEach(() => {
  summary = SUMMARY;
  badges = BADGES;
  history = { 1: page([tx(1, 'QUIZ_PASS', 100), tx(2, 'BADGE_BONUS', 200)], 1, 1) };
  vi.mocked(apiClient.get).mockReset();
  mockApi();
});

describe('Achievements', () => {
  it('shows the level, XP to the next level, streak and badge count from the summary', async () => {
    withQuery(<AchievementsView />);
    expect(await screen.findByText('Level 3')).toBeInTheDocument();
    expect(screen.getByText('1,250 XP')).toBeInTheDocument();
    expect(screen.getByText('250 XP to Level 4')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Progress to level 4' })).toHaveAttribute('aria-valuenow', '50');
    // Each stat card has a short (phone) and a long label; the card is the nearest div.
    const card = (label: string) => screen.getAllByText(label)[0].closest('div')!;
    expect(card('Day Streak')).toHaveTextContent('8');
    expect(card('Day Streak')).toHaveTextContent('Best: 12 days');
    expect(card('Badges Earned')).toHaveTextContent('2');
    expect(card('Badges Earned')).toHaveTextContent('of 5 badges');
  });

  it('asks the learner to learn today while the streak is in its grace day', async () => {
    summary = { ...SUMMARY, inGracePeriod: true };
    withQuery(<AchievementsView />);
    expect(await screen.findByText('Learn today to keep it')).toBeInTheDocument();
  });

  it('lists earned badges with their date, then the ones still to earn with their XP bonus', async () => {
    withQuery(<AchievementsView />);
    expect(await screen.findByText('2 of 5 earned')).toBeInTheDocument();
    const cards = within(screen.getByRole('region', { name: 'Your Badges' })).getAllByRole('listitem');
    expect(cards.map((c) => c.querySelector('p')?.textContent)).toEqual(['Streak Champion', 'Quick Starter', 'Quiz Master', 'Consistent Learner', 'Certified Graduate']);
    expect(cards[0]).toHaveTextContent('Earned 20 Dec 2026');
    expect(cards[2]).toHaveTextContent('+150 XP when earned');
    expect(cards[2]).toHaveTextContent('Not earned yet');
  });

  it('tells a new learner how to earn the first badge', async () => {
    badges = { ...BADGES, earnedCount: 0, earned: [], available: BADGES.available };
    withQuery(<AchievementsView />);
    expect(await screen.findByText('Finish your first lesson to earn your first badge.')).toBeInTheDocument();
  });

  it('offers to try again when the badges fail to load', async () => {
    badges = new ApiClientError(500, 'Server error', { success: false, error: { code: 'INTERNAL', message: 'x' } });
    withQuery(<AchievementsView />);
    // A server error is asked once more before the message shows.
    expect(await screen.findByText("Your badges couldn't be loaded.", {}, { timeout: 4000 })).toBeInTheDocument();
    badges = BADGES;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('2 of 5 earned')).toBeInTheDocument();
  });

  it('shows the XP history in plain words and loads more on request', async () => {
    history = {
      1: page([tx(1, 'QUIZ_PASS', 100), tx(2, 'BADGE_BONUS', 200)], 1, 2),
      2: page([tx(3, 'COURSE_COMPLETE', 500)], 2, 2),
    };
    withQuery(<AchievementsView />);
    const list = screen.getByRole('region', { name: 'XP History' });
    expect(await within(list).findByText('Passed a quiz')).toBeInTheDocument();
    expect(within(list).getByText('+100 XP')).toBeInTheDocument();
    expect(within(list).getByText('Badge bonus')).toBeInTheDocument();
    fireEvent.click(within(list).getByRole('button', { name: 'Show more' }));
    expect(await within(list).findByText('Finished a course')).toBeInTheDocument();
    await waitFor(() => expect(within(list).queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument());
  });

  it('says how to earn XP when there is none yet', async () => {
    history = { 1: page([], 1, 1) };
    withQuery(<AchievementsView />);
    expect(await screen.findByText('No XP yet. Finish a lesson to earn your first 50 XP.')).toBeInTheDocument();
  });
});

describe('Profile badges', () => {
  it('shows the latest earned badges and XP and streak from the summary', async () => {
    withQuery(<ProfilePage />);
    expect(await screen.findByText('Streak Champion: Maintained a 7-day continuous learning streak. Earned 20 Dec 2026.')).toBeInTheDocument();
    expect(screen.getByText('Quick Starter: Completed your first lesson on Createch. Earned 10 Dec 2026.')).toBeInTheDocument();
    expect(screen.getByText('1,250 XP')).toBeInTheDocument();
    expect(screen.getByText(/8-day Streak/)).toBeInTheDocument();
    expect(screen.queryByText(/No badges yet/)).not.toBeInTheDocument();
  });

  it('keeps the empty message when nothing is earned yet', async () => {
    badges = { ...BADGES, earnedCount: 0, earned: [] };
    withQuery(<ProfilePage />);
    expect(await screen.findByText('No badges yet. Keep learning to earn your first one.')).toBeInTheDocument();
  });
});
