import type { QaAuthor, QaQuestion } from '@/types/qa';

/**
 * Example questions for the course Q&A (SCRUM-81), which isn't connected to the API yet because the
 * backend has no Q&A endpoints. Names and posts are examples. Each question follows the shape in
 * src/types/qa.ts, so when the API arrives the screens keep working and only the file that fetches
 * the data changes.
 */

/** A moment this many hours ago, as text like the API sends it, so "2 hours ago" stays true. */
const hoursAgo = (hours: number) =>
  new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

const TUNDE: QaAuthor = { id: 'u-tunde', name: 'Tunde Bello', role: 'LEARNER' };
const CHIOMA: QaAuthor = {
  id: 'u-chioma',
  name: 'Chioma Eze',
  role: 'LEARNER',
};
const DAVID: QaAuthor = {
  id: 'u-david',
  name: 'David Okafor',
  role: 'LEARNER',
};

export const QUESTIONS: QaQuestion[] = [
  {
    id: 'q1',
    courseId: 'sample-course',
    title:
      "Why doesn't my child component update when I change a prop inside it?",
    content:
      "I'm passing count into a Counter component and increasing it on click, but the number never changes.",
    author: TUNDE,
    lecture: { id: 'lec-12', number: 12 },
    createdAt: hoursAgo(2),
    upvotes: 8,
    replyCount: 4,
    instructorReplied: true,
  },
  {
    id: 'q2',
    courseId: 'sample-course',
    title: 'Is it okay to pass a whole object as a prop?',
    content:
      'Or should I split it into separate props? The lesson does both and I am not sure when to use which.',
    author: CHIOMA,
    lecture: { id: 'lec-12', number: 12 },
    createdAt: hoursAgo(24),
    upvotes: 3,
    replyCount: 1,
    instructorReplied: false,
  },
  {
    id: 'q3',
    courseId: 'sample-course',
    title: "What's the difference between state and props, in one sentence?",
    content:
      'Trying to explain it to a friend and I keep going around in circles.',
    author: DAVID,
    lecture: { id: 'lec-11', number: 11 },
    createdAt: hoursAgo(72),
    upvotes: 12,
    replyCount: 9,
    instructorReplied: true,
  },
];
