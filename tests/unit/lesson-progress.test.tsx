import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PlayerView } from '@/app/(learner)/learn/[slug]/player-view';
import { lessonProgressApi } from '@/lib/lesson-progress-api';
import type { CourseDetail } from '@/lib/learner-data';

// The Download button has its own tests (offline-downloads.test.tsx).
vi.mock('@/components/learner/download-lesson-button', () => ({ DownloadLessonButton: () => null }));
vi.mock('@/lib/lesson-progress-api', () => ({ lessonProgressApi: { saveWatchTime: vi.fn(), complete: vi.fn() } }));
// Aria isn't under test here.
vi.mock('@/app/(learner)/learn/[slug]/aria-panel', () => ({ AriaPanel: () => null }));

const lesson = (id: string, title: string, extra: Partial<CourseDetail['curriculum'][number]['lessons'][number]> = {}) => ({
  id,
  title,
  duration: '10:00',
  seconds: 600,
  videoUrl: `https://cdn.example.com/${id}.mp4`,
  ...extra,
});

const course = (enrolled: boolean): CourseDetail =>
  ({
    id: 'course_1',
    slug: 'react',
    title: 'React for Beginners',
    image: '/learner/course-placeholder.svg',
    duration: '20m',
    curriculum: [
      {
        title: 'Getting started',
        summary: '2 lessons',
        lessons: [lesson('l1', 'What is React?', enrolled ? { done: true, watchTime: 600 } : {}), lesson('l2', 'Components', enrolled ? { watchTime: 125 } : {})],
      },
    ],
    enrolment: enrolled ? { status: 'ACTIVE', progress: 50 } : undefined,
  }) as unknown as CourseDetail;

const video = () => document.querySelector('video')!;

describe('Saving lesson progress (SCRUM-59 / 63)', () => {
  beforeEach(() => {
    vi.mocked(lessonProgressApi.saveWatchTime).mockReset();
    vi.mocked(lessonProgressApi.complete).mockReset();
  });

  it('shows how much of the course is done, and picks the video up where the learner stopped', () => {
    render(<PlayerView course={course(true)} startLessonId="l2" />);
    expect(screen.getByText('1 of 2 complete')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Course progress' })).toHaveAttribute('aria-valuenow', '50');

    Object.defineProperty(video(), 'duration', { value: 600, configurable: true });
    fireEvent.loadedMetadata(video());
    expect(video().currentTime).toBe(125);
  });

  it('saves the position when the learner pauses, and takes in the course progress the API reports', async () => {
    vi.mocked(lessonProgressApi.saveWatchTime).mockResolvedValue({ lessonId: 'l2', isCompleted: false, courseProgressPercentage: 50, enrolmentStatus: 'ACTIVE' });
    render(<PlayerView course={course(true)} startLessonId="l2" />);
    video().currentTime = 300;
    fireEvent.pause(video());
    expect(lessonProgressApi.saveWatchTime).toHaveBeenCalledWith('l2', 300);
  });

  it("doesn't save again for a move of a few seconds", () => {
    render(<PlayerView course={course(true)} startLessonId="l2" />);
    video().currentTime = 127;
    fireEvent.pause(video());
    expect(lessonProgressApi.saveWatchTime).not.toHaveBeenCalled();
  });

  it('marks a lesson complete, updates the progress, and finishes the course on the last one', async () => {
    vi.mocked(lessonProgressApi.complete).mockResolvedValue({ lessonId: 'l2', isCompleted: true, courseProgressPercentage: 100, enrolmentStatus: 'COMPLETED' });
    render(<PlayerView course={course(true)} startLessonId="l2" />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /mark complete/i })));
    expect(lessonProgressApi.complete).toHaveBeenCalledWith('l2');
    expect(screen.getByText('Course complete')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Course progress' })).toHaveAttribute('aria-valuenow', '100');
  });

  it("says so when Mark Complete can't be saved, and leaves the lesson unfinished", async () => {
    vi.mocked(lessonProgressApi.complete).mockRejectedValue(new Error('offline'));
    render(<PlayerView course={course(true)} startLessonId="l2" />);
    fireEvent.click(screen.getByRole('button', { name: /mark complete/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't save that just now");
    await waitFor(() => expect(screen.getByRole('button', { name: /mark complete/i })).toBeEnabled());
    expect(screen.getByText('1 of 2 complete')).toBeInTheDocument();
  });

  it("doesn't save anything for someone previewing without enrolling", () => {
    render(<PlayerView course={course(false)} startLessonId="l1" />);
    expect(screen.queryByRole('progressbar', { name: 'Course progress' })).not.toBeInTheDocument();
    video().currentTime = 300;
    fireEvent.pause(video());
    fireEvent.click(screen.getByRole('button', { name: /mark complete/i }));
    expect(lessonProgressApi.saveWatchTime).not.toHaveBeenCalled();
    expect(lessonProgressApi.complete).not.toHaveBeenCalled();
  });
});
