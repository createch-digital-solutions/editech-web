/** Course Q&A contracts (SCRUM-81), mirrored locally. */

export type QaRole = 'LEARNER' | 'INSTRUCTOR';

export interface QaAuthor {
  id: string;
  name: string;
  role: QaRole;
}

/** The lecture a question is about. */
export interface QaLecture {
  id: string;
  /** Its position in the course, as shown: "Lecture 12". */
  number: number;
}

export interface QaReply {
  id: string;
  author: QaAuthor;
  /** Plain text, with `inline code` and ``` code blocks ```. */
  content: string;
  createdAt: string;
  upvotes: number;
  /** The signed-in learner has upvoted it. */
  hasUpvoted: boolean;
  /** The reply marked as the best answer. */
  isTopAnswer: boolean;
}

export interface QaQuestion {
  id: string;
  /** The course this question was asked in. */
  courseId: string;
  title: string;
  /** Plain text, with `inline code` and ``` code blocks ```. */
  content: string;
  author: QaAuthor;
  lecture?: QaLecture;
  createdAt: string;
  upvotes: number;
  /** The signed-in learner has upvoted it. */
  hasUpvoted: boolean;
  replyCount: number;
  /** An instructor has replied: the green "Instructor replied" label. */
  instructorReplied: boolean;
  /** The signed-in learner follows this question. */
  isFollowing: boolean;
  /** The signed-in learner asked this question. */
  isMine: boolean;
  /** The replies, the top answer first. Only there when one question is opened, not in the list. */
  replies?: QaReply[];
}

/** "Sort by" on the questions list. */
export type QaSort = 'recommended' | 'newest' | 'upvotes';

/** "Filter questions" on the questions list. */
export type QaFilter = 'all' | 'following' | 'mine' | 'no-replies';

/** What the questions list can ask for. Everything is optional. */
export interface QaListQuery {
  search?: string;
  /** A lecture's id; empty or missing means all lectures. */
  lectureId?: string;
  sort?: QaSort;
  filter?: QaFilter;
  page?: number;
  limit?: number;
}

/** What a learner fills in to ask a new question. */
export interface NewQuestionInput {
  title: string;
  /** Plain text, with `inline code` and ``` code blocks ```. May be empty. */
  content: string;
  /** The lecture it is about; missing when it is about something else. */
  lectureId?: string;
}
