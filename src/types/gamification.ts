/**
 * Gamification responses (editech-api `src/modules/gamification`, SCRUM-73 to SCRUM-78).
 * The contract file in editech-docs is empty, so these mirror the service's return values.
 */

/** What earned the XP. */
export type XpAction =
  | 'LESSON_COMPLETE'
  | 'QUIZ_PASS'
  | 'DAILY_STREAK'
  | 'COURSE_COMPLETE'
  | 'DISCUSSION_POST'
  | 'FIRST_LOGIN'
  | 'BADGE_BONUS';

export type BadgeTrigger = 'FIRST_LESSON' | 'STREAK_7_DAYS' | 'STREAK_14_DAYS' | 'PERFECT_QUIZ' | 'COURSE_COMPLETE';

export interface XpTransaction {
  id: string;
  action: XpAction;
  xpAmount: number;
  /** The lesson, quiz, course or badge the XP was for. */
  referenceId: string | null;
  earnedAt: string;
}

/** GET /gamification/summary. Levels are every 500 XP. */
export interface GamificationSummary {
  totalXp: number;
  currentLevel: number;
  /** XP earned since reaching the current level. */
  xpIntoLevel: number;
  /** XP still needed for the next level. */
  xpForNextLevel: number;
  /** Total XP at which the next level starts. */
  nextLevelXp: number;
  /** The streak as it stands today (0 once it has lapsed). */
  streakDays: number;
  longestStreak: number;
  /** One day missed: learning today keeps the streak. */
  inGracePeriod: boolean;
  freezeAvailable: boolean;
  lastActive: string | null;
  badgesCount: number;
  /** The latest 10 XP awards, newest first. */
  recentXp: XpTransaction[];
}

interface BadgeBase {
  id: string;
  name: string;
  description: string;
  /** A path such as "/badges/quick-starter.svg"; the web app has no such files, so the trigger picks the icon. */
  iconUrl: string | null;
  triggerType: BadgeTrigger | string;
  xpBonus: number;
}

export interface EarnedBadge extends BadgeBase {
  earnedAt: string;
}

export type LockedBadge = BadgeBase;

/** GET /gamification/badges: every active badge, earned (newest first) or still to earn. */
export interface LearnerBadges {
  earnedCount: number;
  totalCount: number;
  earned: EarnedBadge[];
  available: LockedBadge[];
}

/** GET /gamification/xp/history?page&limit (limit at most 100). */
export interface XpHistory {
  items: XpTransaction[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}
