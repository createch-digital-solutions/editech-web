import { afterEach, describe, expect, it } from 'vitest';
import { qaApi } from '@/lib/qa-api';
import { QUESTIONS, resetQaData } from '@/lib/qa-data';

afterEach(() => resetQaData());

const ids = (page: Awaited<ReturnType<typeof qaApi.list>>) =>
  page.data.map((q) => q.id);

describe('Course Q&A — the questions door (SCRUM-81)', () => {
  it('gives the first six questions, and says there are more', async () => {
    const page = await qaApi.list('course-1');
    expect(page.data).toHaveLength(6);
    expect(page.pagination).toMatchObject({
      page: 1,
      limit: 6,
      total: QUESTIONS.length,
      hasNext: true,
      hasPrev: false,
    });
  });

  it('gives the rest on the next page, and says there are no more', async () => {
    const page = await qaApi.list('course-1', { page: 2 });
    expect(page.data).toHaveLength(QUESTIONS.length - 6);
    expect(page.pagination).toMatchObject({
      page: 2,
      hasNext: false,
      hasPrev: true,
    });
  });

  it('marks every question with the course that asked', async () => {
    const page = await qaApi.list('course-abc');
    expect(page.data.every((q) => q.courseId === 'course-abc')).toBe(true);
  });

  it('keeps the questions in the same order across pages', async () => {
    const first = await qaApi.list('course-1', { page: 1, limit: 3 });
    const second = await qaApi.list('course-1', { page: 2, limit: 3 });
    expect([...ids(first), ...ids(second)]).toEqual([
      'q1',
      'q2',
      'q3',
      'q4',
      'q5',
      'q6',
    ]);
  });

  it('searches the title and the details, ignoring capital letters', async () => {
    expect(ids(await qaApi.list('c', { search: 'WINDOWS' }))).toEqual(['q6']);
    expect(ids(await qaApi.list('c', { search: 'summary shown' }))).toEqual([
      'q5',
    ]);
    expect((await qaApi.list('c', { search: 'zzzz' })).pagination.total).toBe(
      0
    );
  });

  it('keeps only the questions about one lecture', async () => {
    expect(ids(await qaApi.list('c', { lectureId: 'lec-12' }))).toEqual([
      'q1',
      'q2',
    ]);
  });

  it('keeps the ones you follow, the ones you asked, or the ones without replies', async () => {
    expect(ids(await qaApi.list('c', { filter: 'following' }))).toEqual(['q3']);
    expect(ids(await qaApi.list('c', { filter: 'mine' }))).toEqual(['q8']);
    expect(ids(await qaApi.list('c', { filter: 'no-replies' }))).toEqual([
      'q5',
      'q7',
      'q8',
    ]);
  });

  it('sorts by newest or by most upvotes', async () => {
    const newest = ids(await qaApi.list('c', { sort: 'newest' }));
    expect(newest.slice(0, 2)).toEqual(['q1', 'q7']);
    const upvotes = ids(await qaApi.list('c', { sort: 'upvotes' }));
    expect(upvotes[0]).toBe('q3');
  });

  it('counts only the matching questions in the total', async () => {
    const page = await qaApi.list('c', { search: 'props' });
    expect(page.pagination.total).toBe(page.data.length);
  });
});

describe('Course Q&A — one question and what learners do on it (SCRUM-81)', () => {
  it('opens a question with its replies, the instructor’s top answer first', async () => {
    const question = await qaApi.get('q1');
    expect(question.replies).toHaveLength(3);
    expect(question.replies?.[0]).toMatchObject({
      isTopAnswer: true,
      author: { name: 'Kofi Mensah', role: 'INSTRUCTOR' },
    });
  });

  it('opens a question that has no replies', async () => {
    expect((await qaApi.get('q5')).replies).toEqual([]);
  });

  it('says so when the question does not exist', async () => {
    await expect(qaApi.get('nope')).rejects.toThrow('Question not found');
  });

  it('adds a reply and counts it', async () => {
    await qaApi.reply('q2', 'Pass the object when the child needs most of it.');
    const question = await qaApi.get('q2');
    expect(question.replies).toHaveLength(2);
    expect(question.replyCount).toBe(2);
    expect(question.replies?.[1]).toMatchObject({
      content: 'Pass the object when the child needs most of it.',
      author: { name: 'Ada Okoro' },
    });
  });

  it('adds and takes back an upvote, on a question and on a reply', async () => {
    await qaApi.upvote('q1');
    expect(await qaApi.get('q1')).toMatchObject({
      upvotes: 9,
      hasUpvoted: true,
    });
    await qaApi.upvote('q1');
    expect(await qaApi.get('q1')).toMatchObject({
      upvotes: 8,
      hasUpvoted: false,
    });

    await qaApi.upvote('q1', 'r2');
    const reply = (await qaApi.get('q1')).replies?.find((r) => r.id === 'r2');
    expect(reply).toMatchObject({ upvotes: 4, hasUpvoted: true });
  });

  it('follows and stops following a question', async () => {
    await qaApi.follow('q2');
    expect((await qaApi.get('q2')).isFollowing).toBe(true);
    await qaApi.follow('q2');
    expect((await qaApi.get('q2')).isFollowing).toBe(false);
  });
});

describe('Course Q&A — asking a question (SCRUM-81)', () => {
  it('puts the new question at the top of the list, as yours', async () => {
    const asked = await qaApi.ask('course-1', {
      title: 'How do hooks work?',
      content: 'I am new to them.',
      lectureId: 'lec-12',
    });
    expect(asked).toMatchObject({
      title: 'How do hooks work?',
      isMine: true,
      replyCount: 0,
      lecture: { number: 12 },
    });

    const page = await qaApi.list('course-1');
    expect(page.data[0].id).toBe(asked.id);
    expect(page.pagination.total).toBe(QUESTIONS.length);
  });

  it('asks a question that is not about a lecture', async () => {
    const asked = await qaApi.ask('course-1', {
      title: 'Is there a certificate?',
      content: '',
    });
    expect(asked.lecture).toBeUndefined();
  });

  it('finds the questions that share the most words with a draft title', async () => {
    const found = await qaApi.similar(
      'course-1',
      'When should state live in the child instead of the parent?'
    );
    expect(found.map((q) => q.id)).toEqual(['q5', 'q1', 'q3']);
  });

  it('finds nothing for a title with no useful words', async () => {
    expect(await qaApi.similar('course-1', 'Hi')).toEqual([]);
  });
});

describe('Course Q&A — the instructor inbox (SCRUM-81)', () => {
  it('lists the unread questions newest first, with the numbers for the banner and chips', async () => {
    const inbox = await qaApi.inbox('all');
    expect(inbox.questions.map((q) => q.id)).toEqual(['q7', 'q2']);
    expect(inbox.counts).toEqual({ unread: 2, noAnswer: 4, noTopAnswer: 7 });
    expect(inbox.oldestWaitingDays).toBe(7);
  });

  it('lists the questions without an answer, newest or oldest first', async () => {
    const newest = await qaApi.inbox('all', { filter: 'no-answer' });
    expect(newest.questions.map((q) => q.id)).toEqual(['q7', 'q2', 'q8', 'q5']);
    const oldest = await qaApi.inbox('all', {
      filter: 'no-answer',
      sort: 'oldest',
    });
    expect(oldest.questions[0].id).toBe('q5');
  });

  it('marks the questions with the course being looked at', async () => {
    const inbox = await qaApi.inbox('course-react');
    expect(inbox.questions.every((q) => q.courseId === 'course-react')).toBe(
      true
    );
  });

  it('answers as the instructor, which clears unread and counts as an instructor reply', async () => {
    await qaApi.answer('q2', 'Passing the whole object is fine.');
    const question = await qaApi.get('q2');
    expect(question.instructorReplied).toBe(true);
    expect(question.replies?.at(-1)).toMatchObject({
      content: 'Passing the whole object is fine.',
      author: { name: 'Kofi Mensah', role: 'INSTRUCTOR' },
    });
    const inbox = await qaApi.inbox('all');
    expect(inbox.questions.map((q) => q.id)).toEqual(['q7']);
  });

  it('marks one reply as the top answer, and only one', async () => {
    await qaApi.markTopAnswer('q1', 'r2');
    const replies = (await qaApi.get('q1')).replies ?? [];
    expect(replies.filter((r) => r.isTopAnswer).map((r) => r.id)).toEqual([
      'r2',
    ]);
  });

  it('pins a question to the top, and unpins it', async () => {
    await qaApi.pin('q5');
    const pinned = await qaApi.inbox('all', { filter: 'no-answer' });
    expect(pinned.questions[0].id).toBe('q5');
    await qaApi.pin('q5');
    const unpinned = await qaApi.inbox('all', { filter: 'no-answer' });
    expect(unpinned.questions[0].id).toBe('q7');
  });
});
