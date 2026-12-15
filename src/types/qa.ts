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
}
