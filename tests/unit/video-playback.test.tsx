import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { PlayerView } from '@/app/(learner)/learn/[slug]/player-view';
import type { CourseDetail } from '@/lib/learner-data';

// The Download button has its own tests (offline-downloads.test.tsx).
vi.mock('@/components/learner/download-lesson-button', () => ({ DownloadLessonButton: () => null }));
vi.mock('@/lib/lesson-progress-api', () => ({ lessonProgressApi: { saveWatchTime: vi.fn().mockResolvedValue(undefined), complete: vi.fn() } }));
// Aria isn't under test here.
vi.mock('@/app/(learner)/learn/[slug]/aria-panel', () => ({ AriaPanel: () => null }));

const course = {
  id: 'course_1',
  slug: 'react',
  title: 'React for Beginners',
  image: '/learner/course-placeholder.svg',
  duration: '20m',
  curriculum: [{ title: 'Getting started', summary: '1 lesson', lessons: [{ id: 'l1', title: 'What is React?', duration: '10:00', seconds: 600, videoUrl: 'https://cdn.example.com/l1.mp4' }] }],
} as unknown as CourseDetail;

const video = () => document.querySelector('video');
let load: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.useFakeTimers();
  load = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  load.mockRestore();
});

/** The video fails to load, and the player waits out its pause before reloading. */
function failOnce() {
  fireEvent.error(video()!);
  act(() => vi.advanceTimersByTime(10_000));
}

describe('Video playback when loading goes wrong', () => {
  it('reloads a video that failed, carrying on from where it was, instead of giving up at once', () => {
    render(<PlayerView course={course} startLessonId="l1" />);
    video()!.currentTime = 240;
    failOnce();
    expect(load).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/couldn.t be loaded/)).not.toBeInTheDocument();

    Object.defineProperty(video(), 'duration', { value: 600, configurable: true });
    video()!.currentTime = 0;
    fireEvent.loadedMetadata(video()!);
    expect(video()!.currentTime).toBe(240);
  });

  it('says so after a few failed reloads, and Try again starts the video over', () => {
    render(<PlayerView course={course} startLessonId="l1" />);
    for (let i = 0; i < 4; i++) failOnce();
    expect(load).toHaveBeenCalledTimes(3);
    expect(video()).toBeNull();
    expect(screen.getByText("This video couldn't be loaded")).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(video()).toHaveAttribute('src', 'https://cdn.example.com/l1.mp4');
    failOnce();
    expect(screen.queryByText(/couldn.t be loaded/)).not.toBeInTheDocument();
  });

  it('explains a video the browser can only play as sound, instead of showing a black screen', () => {
    render(<PlayerView course={course} startLessonId="l1" />);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    Object.defineProperty(video(), 'videoWidth', { value: 0, configurable: true });
    fireEvent.loadedData(video()!);
    expect(video()).toBeNull();
    expect(screen.getByText("This video can't play in your browser")).toBeInTheDocument();
  });

  it('keeps playing a video that has a picture', () => {
    render(<PlayerView course={course} startLessonId="l1" />);
    Object.defineProperty(video(), 'videoWidth', { value: 1280, configurable: true });
    fireEvent.loadedData(video()!);
    expect(video()).not.toBeNull();
  });
});
