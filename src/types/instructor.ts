/**
 * Instructor course authoring contracts (createch-api `src/modules/courses/instructor-courses.controller.ts`
 * and `src/modules/instructor`), mirrored locally.
 */

export type CourseLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
export type OutcomeTag = 'GET_A_JOB' | 'GET_PROMOTED' | 'START_FREELANCING' | 'CHANGE_CAREERS';
export type LessonType = 'VIDEO' | 'TEXT' | 'QUIZ';
export type AuthoringStatus = 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'REJECTED';

/** POST /instructor/courses and PATCH /instructor/courses/:id. Price is in NGN: 0 (free) or at least 1,000. */
export interface CourseDetailsInput {
  title: string;
  description?: string;
  level?: CourseLevel;
  category?: string;
  outcomeTag?: OutcomeTag;
  price?: number;
  thumbnailUrl?: string;
  tags?: string[];
}

/** POST /instructor/courses → the new draft. */
export interface CreatedCourse {
  id: string;
  slug: string;
  status: AuthoringStatus;
}

/** POST /instructor/courses/:id/sections → the section. */
export interface CreatedSection {
  id: string;
  courseId: string;
  title: string;
  position: number;
}

/** POST /instructor/sections/:id/lessons. `videoDuration` is in seconds. */
export interface LessonInput {
  title: string;
  type?: LessonType;
  videoUrl?: string;
  videoDuration?: number;
  content?: string;
  isPreview?: boolean;
}

/** POST /instructor/sections/:id/lessons → the lesson. */
export interface CreatedLesson {
  id: string;
  sectionId: string;
  title: string;
  position: number;
  type: LessonType;
  videoUrl: string | null;
  videoDuration: number;
  isPreview: boolean;
}

/** POST /instructor/lessons/:id/upload-url → where to PUT the video file (valid for `expiresIn` seconds). */
export interface LessonUploadUrl {
  uploadUrl: string;
  key: string;
  expiresIn: number;
  lessonId: string;
}

/** POST /instructor/lessons/:id/materials/upload-url → where to PUT the file (valid for `expiresIn` seconds). */
export interface MaterialUploadUrl {
  uploadUrl: string;
  key: string;
  expiresIn: number;
}

/** POST /instructor/lessons/:id/materials → the file, now attached to the lesson. */
export interface LessonMaterialRecord {
  id: string;
  title: string;
  fileName: string;
  fileUrl: string;
  mimeType: string;
  fileSize: number | null;
}

/** A multiple-choice question: 2–5 options, `correctOptionIndex` counting from 0. */
export interface QuizQuestionInput {
  questionText: string;
  options: string[];
  correctOptionIndex: number;
  explanation?: string;
}

/** POST /ai/lessons/:lessonId/quiz. `lessonContent` adds notes to (or stands in for) the lesson's text. */
export interface GenerateQuizInput {
  lessonContent?: string;
  /** 5 to 10. */
  questionCount?: number;
}

/** POST /ai/lessons/:lessonId/quiz → questions for the instructor to review; nothing is saved yet. */
export interface GeneratedQuiz {
  lessonId: string | null;
  title: string;
  questions: QuizQuestionInput[];
}

/** PUT /quizzes/lessons/:lessonId: creates the lesson's quiz, or replaces its questions. `passMark` is 1–100%. */
export interface SaveQuizInput {
  title?: string;
  passMark?: number;
  questions: QuizQuestionInput[];
}

/** PUT /quizzes/lessons/:lessonId and (for the course owner) GET /quizzes/lessons/:lessonId. */
export interface SavedQuiz {
  id: string;
  lessonId: string;
  title: string;
  passMark: number;
  questionsCount: number;
  questions: (QuizQuestionInput & { id: string; position: number })[];
}

/** POST /ai/course-scaffold: what the instructor describes, plus any choices already made. */
export interface CourseOutlineRequest {
  /** At least 10 characters. */
  prompt: string;
  level?: CourseLevel;
  outcomeTag?: OutcomeTag;
  category?: string;
}

/** A suggested lesson. `estimatedDuration` is in minutes; quiz lessons come with questions. */
export interface OutlineLessonSuggestion {
  title: string;
  type: LessonType;
  position: number;
  estimatedDuration: number;
  contentSummary: string;
  quizQuestions?: { questionText: string; options: string[]; correctOptionIndex: number; explanation?: string }[];
}

export interface OutlineSectionSuggestion {
  title: string;
  position: number;
  lessons: OutlineLessonSuggestion[];
}

/** POST /ai/course-scaffold → a suggested course: its details and its sections of lessons. */
export interface CourseOutlineSuggestion {
  title: string;
  description: string;
  category: string;
  level: CourseLevel;
  outcomeTag: OutcomeTag;
  tags: string[];
  sections: OutlineSectionSuggestion[];
}

/** POST /instructor/courses/:id/submit → the course is now PENDING admin review. */
export interface SubmittedCourse {
  courseId: string;
  status: AuthoringStatus;
  message: string;
}
