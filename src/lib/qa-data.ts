import type {
  NewQuestionInput,
  QaAuthor,
  QaInbox,
  QaInboxCourse,
  QaInboxFilter,
  QaInboxSort,
  QaLecture,
  QaQuestion,
  QaReply,
} from '@/types/qa';
/**
 * Example questions for the course Q&A (SCRUM-81), which isn't connected to the API yet because the
 * backend has no Q&A endpoints. Names and posts are examples. Each question follows the shape in
 * src/types/qa.ts, so when the API arrives the screens keep working and only the file that fetches
 * the data changes.
 */

/** A moment this many hours ago, as text like the API sends it, so "2 hours ago" stays true. */
const hoursAgo = (hours: number) =>
  new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

const author = (
  id: string,
  name: string,
  role: QaAuthor['role'] = 'LEARNER'
): QaAuthor => ({ id, name, role });

const TUNDE = author('u-tunde', 'Tunde Bello');
const CHIOMA = author('u-chioma', 'Chioma Eze');
const DAVID = author('u-david', 'David Okafor');
const FATIMA = author('u-fatima', 'Fatima Adamu');
const SAMUEL = author('u-samuel', 'Samuel Ige');
const NGOZI = author('u-ngozi', 'Ngozi Adeyemi');
const AMINA = author('u-amina', 'Amina Bello');
export const KOFI = author('u-kofi', 'Kofi Mensah', 'INSTRUCTOR');
/** The signed-in learner in these examples. */
export const ME = author('u-me', 'Ada Okoro');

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
      "I'm passing `count` into a `Counter` component and increasing it when the button is clicked, but the number on screen never changes.\n\n```\nfunction Counter(props) {\n  return <button onClick={() => props.count++}>{props.count}</button>;\n}\n```\n\nWhat am I missing?",
    author: TUNDE,
    lecture: { id: 'lec-12', number: 12 },
    createdAt: hoursAgo(2),
    upvotes: 8,
    hasUpvoted: false,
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
    hasUpvoted: false,
    replyCount: 1,
    instructorReplied: false,
    isFollowing: false,
    isMine: false,
    isUnread: true,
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
    hasUpvoted: false,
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
    hasUpvoted: false,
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
    hasUpvoted: false,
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
    hasUpvoted: false,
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
    hasUpvoted: false,
    replyCount: 0,
    instructorReplied: false,
    isFollowing: false,
    isMine: false,
    isUnread: true,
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
    hasUpvoted: false,
    replyCount: 0,
    instructorReplied: false,
    isFollowing: false,
    isMine: true,
  },
];

const REPLIES: Record<string, QaReply[]> = {
  q1: [
    {
      id: 'r1',
      author: KOFI,
      content:
        "Props are read-only: changing them inside the child does nothing. Keep `count` in the parent's state and pass down a function that changes it.\n\n```\nconst [count, setCount] = useState(0);\n<Counter count={count} onAdd={() => setCount(count + 1)} />\n```\n\nWe build exactly this at 9:40 in Lecture 12.",
      createdAt: hoursAgo(1),
      upvotes: 21,
      hasUpvoted: false,
      isTopAnswer: true,
    },
    {
      id: 'r2',
      author: AMINA,
      content:
        'Had the same issue. Lifting the state up to the parent fixed it for me.',
      createdAt: hoursAgo(0.75),
      upvotes: 3,
      hasUpvoted: false,
      isTopAnswer: false,
    },
    {
      id: 'r3',
      author: TUNDE,
      content:
        'That worked, thank you! I moved the state up and it updates now.',
      createdAt: hoursAgo(0.5),
      upvotes: 1,
      hasUpvoted: false,
      isTopAnswer: false,
    },
  ],
  q2: [
    {
      id: 'r4',
      author: DAVID,
      content:
        'Passing the object is fine. Split it only when the child needs just one or two fields.',
      createdAt: hoursAgo(20),
      upvotes: 0,
      hasUpvoted: false,
      isTopAnswer: false,
    },
  ],
};

// A copy of the examples as they start, so tests can put them back after changing them.
const SEED = {
  questions: structuredClone(QUESTIONS),
  replies: structuredClone(REPLIES),
};

/** Puts the examples back as they started. For tests. */
export function resetQaData() {
  QUESTIONS.splice(0, QUESTIONS.length, ...structuredClone(SEED.questions));
  for (const key of Object.keys(REPLIES)) delete REPLIES[key];
  Object.assign(REPLIES, structuredClone(SEED.replies));
}

const find = (questionId: string) => QUESTIONS.find((q) => q.id === questionId);

/** One question with its replies, the top answer first. */
export function getQuestion(questionId: string): QaQuestion | undefined {
  const question = find(questionId);
  if (!question) return undefined;
  const replies = [...(REPLIES[questionId] ?? [])].sort(
    (a, b) => Number(b.isTopAnswer) - Number(a.isTopAnswer)
  );
  return { ...question, replies };
}

// What a person does on a question. The API will keep these for real; here they change the examples
// until the page is reloaded.

let newReplies = 0;

/** Adds a reply to a question, as the signed-in learner unless told otherwise. */
export function addReply(
  questionId: string,
  content: string,
  replyAuthor: QaAuthor = ME
): QaReply | undefined {
  const question = find(questionId);
  if (!question) return undefined;
  const reply: QaReply = {
    id: `reply-new-${++newReplies}`,
    author: replyAuthor,
    content,
    createdAt: new Date().toISOString(),
    upvotes: 0,
    hasUpvoted: false,
    isTopAnswer: false,
  };
  REPLIES[questionId] = [...(REPLIES[questionId] ?? []), reply];
  question.replyCount += 1;
  if (replyAuthor.role === 'INSTRUCTOR') {
    question.instructorReplied = true;
    question.isUnread = false;
  }
  return reply;
}

/** Adds or takes back the signed-in learner's upvote on a question, or on one of its replies. */
export function toggleUpvote(questionId: string, replyId?: string) {
  const target = replyId
    ? REPLIES[questionId]?.find((r) => r.id === replyId)
    : find(questionId);
  if (!target) return;
  target.hasUpvoted = !target.hasUpvoted;
  target.upvotes += target.hasUpvoted ? 1 : -1;
}

/** Follows a question to hear about new replies, or stops following it. */
export function toggleFollow(questionId: string) {
  const question = find(questionId);
  if (question) question.isFollowing = !question.isFollowing;
}

let newQuestions = 0;

/** Adds a question to the top of the list, as the signed-in learner unless told otherwise. */
export function addQuestion(
  courseId: string,
  input: NewQuestionInput,
  questionAuthor: QaAuthor = ME
): QaQuestion {
  const question: QaQuestion = {
    id: `q-new-${++newQuestions}`,
    courseId,
    title: input.title,
    content: input.content,
    author: questionAuthor,
    lecture: QA_LECTURES.find((l) => l.id === input.lectureId),
    createdAt: new Date().toISOString(),
    upvotes: 0,
    hasUpvoted: false,
    replyCount: 0,
    instructorReplied: false,
    isFollowing: false,
    isMine: questionAuthor.id === ME.id,
  };
  QUESTIONS.unshift(question);
  return question;
}

/** Everyday words that say nothing about what a question is about. */
const COMMON_WORDS = new Set([
  'about',
  'does',
  'from',
  'have',
  'into',
  'should',
  'that',
  'their',
  'there',
  'this',
  'what',
  'when',
  'where',
  'which',
  'with',
  'would',
  'your',
]);

/**
 * Up to three questions whose titles share the most words with a draft title, for "Similar questions"
 * on the ask form. The API will do this search for real.
 */
export function findSimilar(title: string, limit = 3): QaQuestion[] {
  const words = [
    ...new Set(title.toLowerCase().match(/[a-z0-9]{4,}/g) ?? []),
  ].filter((word) => !COMMON_WORDS.has(word));
  if (words.length === 0) return [];

  return QUESTIONS.map((question) => ({
    question,
    score: words.filter((w) => question.title.toLowerCase().includes(w)).length,
  }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ question }) => question);
}

/** The instructor's courses in the inbox tabs. Examples until the API lists the instructor's own. */
export const INBOX_COURSES: QaInboxCourse[] = [
  { id: 'course-react', title: 'React for Beginners' },
  { id: 'course-node', title: 'Node.js Bootcamp' },
];

const hasTopAnswer = (questionId: string) =>
  REPLIES[questionId]?.some((r) => r.isTopAnswer) ?? false;

/**
 * The instructor inbox: the questions for a chip (pinned ones first, then newest or oldest), and the
 * numbers shown in the banner and on the chips.
 */
export function getInbox(filter: QaInboxFilter, sort: QaInboxSort): QaInbox {
  const unanswered = QUESTIONS.filter((q) => !q.instructorReplied);
  const oldest = Math.min(...unanswered.map((q) => Date.parse(q.createdAt)));

  const matches = QUESTIONS.filter((q) =>
    filter === 'unread'
      ? q.isUnread
      : filter === 'no-answer'
        ? !q.instructorReplied
        : !hasTopAnswer(q.id)
  ).sort((a, b) => {
    const byPin = Number(!!b.isPinned) - Number(!!a.isPinned);
    const byTime = Date.parse(b.createdAt) - Date.parse(a.createdAt);
    return byPin || (sort === 'newest' ? byTime : -byTime);
  });

  return {
    questions: matches.map((q) => ({ ...q })),
    counts: {
      unread: QUESTIONS.filter((q) => q.isUnread).length,
      noAnswer: unanswered.length,
      noTopAnswer: QUESTIONS.filter((q) => !hasTopAnswer(q.id)).length,
    },
    oldestWaitingDays: unanswered.length
      ? Math.floor((Date.now() - oldest) / (24 * 60 * 60 * 1000))
      : 0,
  };
}

/** Marks one reply as the question's top answer; any other reply stops being it. */
export function markTopAnswer(questionId: string, replyId: string) {
  const replies = REPLIES[questionId];
  if (!replies?.some((r) => r.id === replyId)) return;
  for (const reply of replies) reply.isTopAnswer = reply.id === replyId;
}

/** Pins a question to the top of the instructor inbox, or unpins it. */
export function togglePin(questionId: string) {
  const question = find(questionId);
  if (question) question.isPinned = !question.isPinned;
}
