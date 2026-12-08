import { apiClient } from '@/lib/api-client';

/** What the API answers after saving progress or finishing a lesson. */
export interface LessonProgressResult {
  lessonId: string;
  isCompleted: boolean;
  /** 0–100, rounded. */
  courseProgressPercentage: number;
  /** ACTIVE, or COMPLETED once every lesson is finished. */
  enrolmentStatus: string;
}

/** Saving where an enrolled learner is in a course (learner module; the browser's Clerk session signs it). */
export const lessonProgressApi = {
  /**
   * POST /learner/lessons/:id/progress — how far into the video they are, in whole seconds. The API
   * marks the lesson finished by itself once 90% of the video has been watched.
   */
  saveWatchTime: (lessonId: string, watchTime: number) =>
    apiClient.post<LessonProgressResult>(`/learner/lessons/${lessonId}/progress`, { watchTime: Math.max(0, Math.floor(watchTime)) }),
  /** POST /learner/lessons/:id/complete — finished; the course progress is recalculated. */
  complete: (lessonId: string) => apiClient.post<LessonProgressResult>(`/learner/lessons/${lessonId}/complete`),
};
