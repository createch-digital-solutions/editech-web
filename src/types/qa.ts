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

export interface QaQuestion {
  id: string;
  /** The course this question was asked in. */
  courseId: string;
  title: string;
  content: string;
  author: QaAuthor;
  lecture?: QaLecture;
  createdAt: string;
  upvotes: number;
  replyCount: number;
  /** An instructor has replied: the green "Instructor replied" label. */
  instructorReplied: boolean;
  /** The signed-in learner follows this question. */
  isFollowing: boolean;
  /** The signed-in learner asked this question. */
  isMine: boolean;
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
