/** Course Q&A contracts (SCRUM-81), mirrored locally. */

export type QaRole = 'LEARNER' | 'INSTRUCTOR';

export interface QaAuthor {
  id: string;
  name: string;
  role: QaRole;
}

export interface QaQuestion {
  id: string;
  title: string;
  content: string;
  author: QaAuthor;
  createdAt: string;
  upvotes: number;
  replyCount: number;
}
