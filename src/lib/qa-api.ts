import {
  QUESTIONS,
  addQuestion,
  addReply,
  KOFI,
  findSimilar,
  getInbox,
  getQuestion,
  markTopAnswer,
  toggleFollow,
  togglePin,
  toggleUpvote,
} from '@/lib/qa-data';
import type { PaginatedResult } from '@/types/api';
import type {
  NewQuestionInput,
  QaInbox,
  QaInboxFilter,
  QaInboxSort,
  QaListQuery,
  QaQuestion,
  QaReply,
} from '@/types/qa';

/**
 * Course Q&A calls (SCRUM-81). The backend has no Q&A endpoints yet, so these answer from the example
 * data in qa-data.ts after a short pause, as a real request would. When the API arrives only this file
 * changes: each function becomes an apiClient call and the screens stay as they are.
 */

const pause = () => new Promise((resolve) => setTimeout(resolve, 300));

const time = (question: QaQuestion) => Date.parse(question.createdAt);

export const qaApi = {
  /**
   * One page of a course's questions, searched, filtered and sorted. Planned:
   * GET /courses/:courseId/discussions with search, lecture, sort, filter, page and limit.
   * Until it exists, every course shows the same examples, marked as that course's.
   */
  list: async (
    courseId: string,
    query: QaListQuery = {}
  ): Promise<PaginatedResult<QaQuestion>> => {
    const {
      search,
      lectureId,
      sort = 'recommended',
      filter = 'all',
      page = 1,
      limit = 6,
    } = query;
    await pause();

    const needle = search?.trim().toLowerCase();
    const matches = QUESTIONS.filter(
      (q) =>
        (!needle ||
          q.title.toLowerCase().includes(needle) ||
          q.content.toLowerCase().includes(needle)) &&
        (!lectureId || q.lecture?.id === lectureId) &&
        (filter === 'all' ||
          (filter === 'following' && q.isFollowing) ||
          (filter === 'mine' && q.isMine) ||
          (filter === 'no-replies' && q.replyCount === 0))
    ).sort((a, b) => {
      if (sort === 'newest') return time(b) - time(a);
      if (sort === 'upvotes') return b.upvotes - a.upvotes || time(b) - time(a);
      return 0; // "Recommended" keeps the order of the examples.
    });

    const totalPages = Math.max(1, Math.ceil(matches.length / limit));
    return {
      data: matches
        .slice((page - 1) * limit, page * limit)
        .map((question) => ({ ...question, courseId })),
      pagination: {
        page,
        limit,
        total: matches.length,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  },

  /**
   * One question with its replies, the top answer first. Planned: the same discussions endpoint, which
   * nests the replies. Throws when there is no such question, as the API's 404 would.
   */
  get: async (questionId: string): Promise<QaQuestion> => {
    await pause();
    const question = getQuestion(questionId);
    if (!question) throw new Error('Question not found');
    return question;
  },

  /** Adds a reply to a question. Planned: POST /discussions/:id/reply. */
  reply: async (questionId: string, content: string): Promise<QaReply> => {
    await pause();
    const reply = addReply(questionId, content);
    if (!reply) throw new Error('Question not found');
    return reply;
  },

  /** Upvotes a question, or one of its replies, or takes the upvote back. No endpoint is planned yet. */
  upvote: async (questionId: string, replyId?: string): Promise<void> => {
    await pause();
    toggleUpvote(questionId, replyId);
  },

  /** Follows a question for new replies, or stops following it. No endpoint is planned yet. */
  follow: async (questionId: string): Promise<void> => {
    await pause();
    toggleFollow(questionId);
  },

  /** Asks a new question in a course. Planned: POST /courses/:courseId/discussions. */
  ask: async (
    courseId: string,
    input: NewQuestionInput
  ): Promise<QaQuestion> => {
    await pause();
    return addQuestion(courseId, input);
  },

  /** Questions that look like a draft title, for "Similar questions". No endpoint is planned yet. */
  similar: async (courseId: string, title: string): Promise<QaQuestion[]> => {
    await pause();
    return findSimilar(title).map((question) => ({ ...question, courseId }));
  },

  /**
   * The instructor inbox for one course (or 'all'): the questions for a chip, with the counts for the
   * banner and chips. Planned: an instructor endpoint over the discussions of the instructor's courses.
   * The examples are the same for every course.
   */
  inbox: async (
    courseId: string,
    {
      filter = 'unread',
      sort = 'newest',
    }: { filter?: QaInboxFilter; sort?: QaInboxSort } = {}
  ): Promise<QaInbox> => {
    await pause();
    const inbox = getInbox(filter, sort);
    return {
      ...inbox,
      questions: inbox.questions.map((question) => ({
        ...question,
        courseId: courseId === 'all' ? question.courseId : courseId,
      })),
    };
  },

  /** Answers a question as its instructor. Planned: POST /discussions/:id/reply. */
  answer: async (questionId: string, content: string): Promise<QaReply> => {
    await pause();
    const reply = addReply(questionId, content, KOFI);
    if (!reply) throw new Error('Question not found');
    return reply;
  },

  /** Marks a reply as the top answer. Planned: PATCH /discussions/:id/answer. */
  markTopAnswer: async (questionId: string, replyId: string): Promise<void> => {
    await pause();
    markTopAnswer(questionId, replyId);
  },

  /** Pins a question to the top of the inbox, or unpins it. No endpoint is planned yet. */
  pin: async (questionId: string): Promise<void> => {
    await pause();
    togglePin(questionId);
  },
};
