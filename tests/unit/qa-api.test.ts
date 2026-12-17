import { describe, expect, it } from 'vitest';
import { qaApi } from '@/lib/qa-api';
import { QUESTIONS } from '@/lib/qa-data';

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
    expect([...first.data, ...second.data].map((q) => q.id)).toEqual([
      'q1',
      'q2',
      'q3',
      'q4',
      'q5',
      'q6',
    ]);
  });
});
