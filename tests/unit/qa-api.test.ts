import { describe, expect, it } from 'vitest';
import { qaApi } from '@/lib/qa-api';
import { QUESTIONS } from '@/lib/qa-data';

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
