import { ApiClientError, apiClient } from '@/lib/api-client';
import type {
  CourseDetailsInput,
  CourseOutlineRequest,
  CourseOutlineSuggestion,
  CreatedCourse,
  CreatedLesson,
  CreatedSection,
  GeneratedQuiz,
  GenerateQuizInput,
  LessonInput,
  LessonMaterialRecord,
  LessonUploadUrl,
  MaterialUploadUrl,
  SavedQuiz,
  SaveQuizInput,
  SubmittedCourse,
} from '@/types/instructor';

/** Course authoring calls (instructor role; the browser's Clerk session supplies the token). */
export const courseBuilderApi = {
  createCourse: (details: CourseDetailsInput) => apiClient.post<CreatedCourse>('/instructor/courses', details),
  updateCourse: (courseId: string, details: CourseDetailsInput) => apiClient.patch<CreatedCourse>(`/instructor/courses/${courseId}`, details),
  addSection: (courseId: string, title: string) => apiClient.post<CreatedSection>(`/instructor/courses/${courseId}/sections`, { title }),
  addLesson: (sectionId: string, lesson: LessonInput) => apiClient.post<CreatedLesson>(`/instructor/sections/${sectionId}/lessons`, lesson),
  submitCourse: (courseId: string) => apiClient.post<SubmittedCourse>(`/instructor/courses/${courseId}/submit`),
  /** Asks the AI for a course outline from a description; takes 10–30 seconds. */
  generateOutline: (input: CourseOutlineRequest) => apiClient.post<CourseOutlineSuggestion>('/ai/course-scaffold', input),
  deleteMaterial: (lessonId: string, materialId: string) => apiClient.delete(`/instructor/lessons/${lessonId}/materials/${materialId}`),
  /** Asks the AI for quiz questions on a lesson; takes 10–30 seconds. Nothing is saved until saveQuiz. */
  generateQuiz: (lessonId: string, input: GenerateQuizInput) => apiClient.post<GeneratedQuiz>(`/ai/lessons/${lessonId}/quiz`, input),
  /** The lesson's quiz with its answers (the course owner's view), or null when it has none. */
  getQuiz: (lessonId: string) => apiClient.get<SavedQuiz | null>(`/quizzes/lessons/${lessonId}`),
  saveQuiz: (lessonId: string, quiz: SaveQuizInput) => apiClient.put<SavedQuiz>(`/quizzes/lessons/${lessonId}`, quiz),
  deleteQuiz: (quizId: string) => apiClient.delete(`/quizzes/${quizId}`),
};

/** Why an upload failed before or while the file went to storage (API refusals are ApiClientErrors). */
export class UploadError extends Error {
  constructor(public reason: 'format' | 'network' | 'storage') {
    super(`Upload failed (${reason})`);
    this.name = 'UploadError';
  }
}

/** PUTs a file to a signed storage link, reporting progress from 0 to 1. */
function putToStorage(uploadUrl: string, file: File, contentType: string, onProgress: (fraction: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new UploadError('storage')));
    xhr.onerror = () => reject(new UploadError('network'));
    xhr.send(file);
  });
}

/** Video formats the API accepts, by extension (it refuses any other type). */
const VIDEO_TYPES: Record<string, string> = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  mkv: 'video/x-matroska',
};
/** For a file input's `accept`: only the formats the API takes. */
export const VIDEO_ACCEPT = [...Object.keys(VIDEO_TYPES).map((e) => `.${e}`), ...new Set(Object.values(VIDEO_TYPES))].join(',');
export const VIDEO_FORMATS_TEXT = 'MP4, MOV, WebM or MKV';

/** The API's name for a video file's type, or null when it isn't a format it accepts. */
export function videoType(file: File): string | null {
  if (Object.values(VIDEO_TYPES).includes(file.type)) return file.type;
  return VIDEO_TYPES[file.name.split('.').pop()?.toLowerCase() ?? ''] ?? null;
}

/**
 * Uploads a lesson's video straight to storage: asks the API for a signed upload link, PUTs the file
 * there (reporting progress from 0 to 1), then tells the API the upload is done. Resolves with the
 * stored video's key. A format the API doesn't take is refused before anything is sent.
 */
export async function uploadLessonVideo(lessonId: string, file: File, onProgress: (fraction: number) => void): Promise<string> {
  const contentType = videoType(file);
  if (!contentType) throw new UploadError('format');
  const { uploadUrl, key } = await apiClient.post<LessonUploadUrl>(`/instructor/lessons/${lessonId}/upload-url`, { contentType });
  await putToStorage(uploadUrl, file, contentType, onProgress);
  await apiClient.post(`/instructor/lessons/${lessonId}/upload-complete`, { key });
  return key;
}

/** File types the API accepts as lesson resources, by extension, and the size limit. */
export const MATERIAL_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  zip: 'application/zip',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
};
export const MATERIAL_MAX_BYTES = 50 * 1024 * 1024;

/** The API's name for a file's type, or null when it isn't one it accepts. */
export function materialType(file: File): string | null {
  const byType = Object.values(MATERIAL_TYPES).includes(file.type) ? file.type : null;
  return byType ?? MATERIAL_TYPES[file.name.split('.').pop()?.toLowerCase() ?? ''] ?? null;
}

/** Uploads a resource file (slides, worksheet) the same way as a video, then attaches it to the lesson. */
export async function uploadLessonMaterial(lessonId: string, file: File, title: string, onProgress: (fraction: number) => void): Promise<LessonMaterialRecord> {
  const contentType = materialType(file) ?? file.type;
  const { uploadUrl, key } = await apiClient.post<MaterialUploadUrl>(`/instructor/lessons/${lessonId}/materials/upload-url`, {
    fileName: file.name,
    contentType,
    fileSize: file.size,
  });
  await putToStorage(uploadUrl, file, contentType, onProgress);
  return apiClient.post<LessonMaterialRecord>(`/instructor/lessons/${lessonId}/materials`, {
    title,
    fileName: file.name,
    key,
    mimeType: contentType,
    fileSize: file.size,
  });
}

/** A video file's length in whole seconds, read in the browser; 0 when it can't be read. */
export function videoFileDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    const done = (seconds: number) => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(seconds) ? Math.round(seconds) : 0);
    };
    video.onloadedmetadata = () => done(video.duration);
    video.onerror = () => done(0);
    video.src = url;
  });
}

/** Plain words for the API's authoring errors. */
export function builderErrorText(err: unknown): string {
  if (err instanceof ApiClientError) {
    switch (err.code) {
      case 'INSTRUCTOR_NOT_APPROVED':
        return 'Your instructor account has not been approved yet. You can create courses once it is.';
      case 'PRICE_BELOW_MINIMUM':
        return 'The price must be at least ₦1,000, or make the course free.';
      case 'PRICE_ABOVE_MAXIMUM':
        return "The price can't be more than ₦50,000.";
      case 'COURSE_MISSING_THUMBNAIL':
        return 'Add a cover image before submitting.';
      case 'COURSE_HAS_NO_LESSONS':
        return 'Add at least one lesson before submitting.';
      case 'COURSE_ALREADY_SUBMITTED':
        return 'This course has already been submitted for review.';
      case 'NOT_COURSE_OWNER':
      case 'FORBIDDEN':
        return "You don't have permission to change this course.";
      case 'LESSON_CONTENT_REQUIRED':
        return 'Add a few sentences about what this lesson teaches, so the AI has something to write questions from.';
      case 'AI_RATE_LIMIT_EXCEEDED':
      case 'DAILY_LIMIT_REACHED':
        return "You've used today's AI allowance. It resets at midnight (UTC).";
      case 'AI_PROVIDER_NOT_CONFIGURED':
      case 'AI_GENERATION_FAILED':
        return "The AI couldn't write questions just now. Try again in a moment.";
      case 'UPLOAD_NOT_FOUND_IN_STORAGE':
        return "The file didn't finish uploading. Please try again.";
    }
    if (err.status === 429) return "You've asked the AI for a lot just now. Wait a minute, then try again.";
    if (err.status === 401) return 'Your session has ended. Please sign in again.';
    if (err.status >= 500) return 'Our server had a problem. Please try again in a moment.';
    return err.message;
  }
  return err instanceof Error && err.message ? err.message : 'Something went wrong. Please try again.';
}

/** Plain words for why a lesson video didn't upload. */
export function videoUploadErrorText(err: unknown): string {
  if (err instanceof UploadError) {
    if (err.reason === 'format') return `This video format isn't supported. Use ${VIDEO_FORMATS_TEXT}.`;
    if (err.reason === 'network') return 'The upload was cut off. Check your connection and try again.';
    return 'Storage refused the file. Please try again.';
  }
  if (err instanceof ApiClientError) {
    // The file reached storage, but the server couldn't queue it for processing.
    if (err.code === 'TRANSCODE_QUEUE_UNAVAILABLE') return "The video uploaded, but our server couldn't start processing it. Try again in a few minutes.";
    if (err.status === 400 && !err.code?.startsWith('UPLOAD_')) return `This video couldn't be accepted. Use ${VIDEO_FORMATS_TEXT}.`;
  }
  return builderErrorText(err);
}
