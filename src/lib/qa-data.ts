import type { QaAuthor, QaLecture, QaQuestion } from '@/types/qa';

/**
 * Example questions for the course Q&A (SCRUM-81), which isn't connected to the API yet because the
 * backend has no Q&A endpoints. Names and posts are examples. Each question follows the shape in
 * src/types/qa.ts, so when the API arrives the screens keep working and only the file that fetches
 * the data changes.
 */

/** A moment this many hours ago, as text like the API sends it, so "2 hours ago" stays true. */
const hoursAgo = (hours: number) =>
  new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

const author = (id: string, name: string): QaAuthor => ({
  id,
  name,
  role: 'LEARNER',
});

const TUNDE = author('u-tunde', 'Tunde Bello');
const CHIOMA = author('u-chioma', 'Chioma Eze');
const DAVID = author('u-david', 'David Okafor');
const FATIMA = author('u-fatima', 'Fatima Adamu');
const SAMUEL = author('u-samuel', 'Samuel Ige');
const NGOZI = author('u-ngozi', 'Ngozi Adeyemi');
/** The signed-in learner in these examples. */
const ME = author('u-me', 'Ada Okoro');

/** The course's lectures, for the lecture filter. Examples until the API sends the course's own. */
export const QA_LECTURES: QaLecture[] = [11, 12, 13, 14, 15].map((number) => ({
  id: `lec-${number}`,
  number,
}));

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
    isFollowing: false,
    isMine: false,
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
    isFollowing: false,
    isMine: false,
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
    isFollowing: true,
    isMine: false,
  },
  {
    id: 'q4',
    courseId: 'sample-course',
    title: 'Do I need a key on every list item even if the list never changes?',
    content: 'React warns me about keys but my list is static.',
    author: FATIMA,
    lecture: { id: 'lec-15', number: 15 },
    createdAt: hoursAgo(96),
    upvotes: 6,
    replyCount: 2,
    instructorReplied: true,
    isFollowing: false,
    isMine: false,
  },
  {
    id: 'q5',
    courseId: 'sample-course',
    title: 'Can a child component pass data back up to its parent?',
    content:
      'I want the form in the child to update a summary shown in the parent.',
    author: SAMUEL,
    lecture: { id: 'lec-13', number: 13 },
    createdAt: hoursAgo(24 * 7),
    upvotes: 2,
    replyCount: 0,
    instructorReplied: false,
    isFollowing: false,
    isMine: false,
  },
  {
    id: 'q6',
    courseId: 'sample-course',
    title: 'The starter code for Section 3 does not run on Windows',
    content:
      'npm start fails with an error about the PORT variable. Has anyone fixed this?',
    author: NGOZI,
    lecture: { id: 'lec-14', number: 14 },
    createdAt: hoursAgo(24 * 7),
    upvotes: 5,
    replyCount: 3,
    instructorReplied: true,
    isFollowing: false,
    isMine: false,
  },
  {
    id: 'q7',
    courseId: 'sample-course',
    title: 'The quiz says B, but I think C is also correct',
    content: 'Question 4 of the Lists and Keys quiz. Is C not valid too?',
    author: FATIMA,
    lecture: { id: 'lec-15', number: 15 },
    createdAt: hoursAgo(5),
    upvotes: 1,
    replyCount: 0,
    instructorReplied: false,
    isFollowing: false,
    isMine: false,
  },
  {
    id: 'q8',
    courseId: 'sample-course',
    title: 'How do I share state between two sibling components?',
    content:
      'Both need the same selectedId, but neither is the parent of the other.',
    author: ME,
    lecture: { id: 'lec-13', number: 13 },
    createdAt: hoursAgo(24 * 3),
    upvotes: 1,
    replyCount: 0,
    instructorReplied: false,
    isFollowing: false,
    isMine: true,
  },
];
