import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CourseBuilder } from '@/app/(instructor)/portal/(studio)/courses/new/course-builder';
import { courseBuilderApi, uploadLessonVideo, UploadError, videoType } from '@/lib/course-builder-api';
import { ApiClientError } from '@/lib/api-client';

vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({ user: { id: 'user_1', firstName: 'Kofi' }, isLoaded: true, isSignedIn: true }),
}));

vi.mock('@/lib/course-builder-api', async (importOriginal) => ({
  // The real format checks and error wording; every call to the API or storage is a mock.
  ...(await importOriginal<typeof import('@/lib/course-builder-api')>()),
  courseBuilderApi: {
    createCourse: vi.fn().mockResolvedValue({ id: 'course_1', slug: 'pm-101-abcde', status: 'DRAFT' }),
    updateCourse: vi.fn().mockResolvedValue({ id: 'course_1', slug: 'pm-101-abcde', status: 'DRAFT' }),
    addSection: vi.fn().mockResolvedValue({ id: 'section_1', courseId: 'course_1', title: 'Module 1: Basics', position: 1 }),
    addLesson: vi.fn().mockResolvedValue({ id: 'lesson_1', sectionId: 'section_1', title: 'What is a PM?', position: 1, type: 'TEXT', videoUrl: null, videoDuration: 0, isPreview: true }),
    submitCourse: vi.fn().mockResolvedValue({ courseId: 'course_1', status: 'PENDING', message: 'Submitted' }),
    generateOutline: vi.fn(),
    saveQuiz: vi.fn().mockResolvedValue({ id: 'quiz_1', lessonId: 'lesson_3', title: 'Check your understanding', passMark: 70, questionsCount: 1, questions: [] }),
  },
  uploadLessonVideo: vi.fn(),
  uploadLessonMaterial: vi.fn(),
  videoFileDuration: vi.fn().mockResolvedValue(0),
}));

const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('Instructor — Course builder', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  });

  it('creates a draft, adds a section and a lesson, then submits it for review', async () => {
    render(<CourseBuilder />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Create a course');

    // Details: a title is required and paid courses cost at least ₦1,000.
    fireEvent.click(screen.getByRole('button', { name: /create draft and continue/i }));
    expect(await screen.findByText('Give your course a title.')).toBeInTheDocument();
    type('Title', 'PM 101');
    type('Price in naira', '500');
    expect(screen.getByText('The price must be at least ₦1,000.')).toBeInTheDocument();
    // …and at most ₦50,000 (SCRUM-38).
    type('Price in naira', '60000');
    expect(screen.getByText("The price can't be more than ₦50,000.")).toBeInTheDocument();
    type('Price in naira', '15000');
    type('Cover image link', 'https://example.com/cover.jpg');
    type('Tags', 'Agile, Roadmapping');
    fireEvent.click(screen.getByRole('button', { name: /create draft and continue/i }));

    await waitFor(() =>
      expect(courseBuilderApi.createCourse).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'PM 101', price: 15000, thumbnailUrl: 'https://example.com/cover.jpg', tags: ['Agile', 'Roadmapping'] })
      )
    );

    // Curriculum: a section, then a text lesson marked as a free preview.
    type('Add your first section', 'Module 1: Basics');
    fireEvent.click(screen.getByRole('button', { name: /add section/i }));
    await waitFor(() => expect(courseBuilderApi.addSection).toHaveBeenCalledWith('course_1', 'Module 1: Basics'));

    type('Lesson title', 'What is a PM?');
    fireEvent.click(screen.getByRole('radio', { name: 'Text' }));
    type('Lesson text', 'A product manager decides what gets built and why.');
    fireEvent.click(screen.getByRole('checkbox', { name: /free preview/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Add lesson' }));
    await waitFor(() =>
      expect(courseBuilderApi.addLesson).toHaveBeenCalledWith('section_1', expect.objectContaining({ title: 'What is a PM?', type: 'TEXT', isPreview: true }))
    );
    expect(await screen.findByText('1. What is a PM?')).toBeInTheDocument();

    // Review: both required checks pass, so it can be submitted.
    fireEvent.click(screen.getByRole('button', { name: /review and submit/i }));
    expect(screen.getByText('Cover image added')).toBeInTheDocument();
    expect(screen.getByText('1 free preview lesson')).toBeInTheDocument();
    // Preview as Learner opens the course page learners will see, in a new tab (SCRUM-38).
    const preview = screen.getByRole('link', { name: /preview as learner/i });
    expect(preview).toHaveAttribute('href', '/portal/courses/course_1/preview');
    expect(preview).toHaveAttribute('target', '_blank');
    fireEvent.click(screen.getByRole('button', { name: /submit for review/i }));
    await waitFor(() => expect(courseBuilderApi.submitCourse).toHaveBeenCalledWith('course_1'));
    expect(await screen.findByRole('heading', { name: 'Course submitted' })).toBeInTheDocument();
  });

  it('drafts a course with AI, then adds only the lessons the instructor keeps (SCRUM-42, SCRUM-47)', async () => {
    vi.mocked(courseBuilderApi.generateOutline).mockResolvedValue({
      title: 'Full-Stack React',
      description: 'Build and deploy full-stack apps.',
      category: 'Backend Development',
      level: 'BEGINNER',
      outcomeTag: 'GET_A_JOB',
      tags: ['React', 'Node.js'],
      sections: [
        {
          title: 'Foundations',
          position: 1,
          lessons: [
            { title: 'Intro to React', type: 'VIDEO', position: 1, estimatedDuration: 12, contentSummary: 'Components and JSX.' },
            { title: 'Setting up', type: 'TEXT', position: 2, estimatedDuration: 8, contentSummary: 'Install Node and create a project.' },
            {
              title: 'Check your understanding',
              type: 'QUIZ',
              position: 3,
              estimatedDuration: 5,
              contentSummary: 'Quiz.',
              quizQuestions: [{ questionText: 'What is JSX?', options: ['A syntax', 'A database'], correctOptionIndex: 0 }],
            },
          ],
        },
        { title: 'The backend', position: 2, lessons: [{ title: 'Express basics', type: 'VIDEO', position: 1, estimatedDuration: 15, contentSummary: 'Routes.' }] },
      ],
    });
    let n = 0;
    vi.mocked(courseBuilderApi.addLesson).mockImplementation((sectionId, lesson) =>
      Promise.resolve({ id: `lesson_${++n}`, sectionId, title: lesson.title, position: n, type: lesson.type ?? 'VIDEO', videoUrl: null, videoDuration: 0, isPreview: false })
    );

    render(<CourseBuilder />);
    type('What is your course about?', 'Full-stack apps with React and Node for beginners');
    fireEvent.click(screen.getByRole('button', { name: 'Generate outline' }));

    // The details fill in, mapped onto our own choices, for the instructor to check.
    expect(await screen.findByDisplayValue('Full-Stack React')).toBeInTheDocument();
    expect(courseBuilderApi.generateOutline).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'Full-stack apps with React and Node for beginners' }));
    expect(screen.getByLabelText('Category')).toHaveValue('Web Development');
    expect(screen.getByLabelText('Level')).toHaveValue('BEGINNER');
    expect(screen.getByLabelText('Tags')).toHaveValue('React, Node.js');

    type('Price in naira', '15000');
    fireEvent.click(screen.getByRole('button', { name: /create draft and continue/i }));

    // Review: all 4 lessons are on offer, the quiz included. Drop one, rename one.
    expect(await screen.findByRole('heading', { name: 'Review the AI outline' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add 4 lessons to course' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Keep lesson 1 of section 2' }));
    fireEvent.change(screen.getByDisplayValue('Setting up'), { target: { value: 'Set up your machine' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add 3 lessons to course' }));

    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Review the AI outline' })).not.toBeInTheDocument());
    expect(courseBuilderApi.addSection).toHaveBeenCalledTimes(1);
    expect(courseBuilderApi.addSection).toHaveBeenCalledWith('course_1', 'Foundations');
    expect(courseBuilderApi.addLesson).toHaveBeenNthCalledWith(1, 'section_1', { title: 'Intro to React', type: 'VIDEO', content: undefined });
    expect(courseBuilderApi.addLesson).toHaveBeenNthCalledWith(2, 'section_1', { title: 'Set up your machine', type: 'TEXT', content: 'Install Node and create a project.' });
    // The quiz lesson is added, then its suggested questions are saved as its quiz.
    expect(courseBuilderApi.addLesson).toHaveBeenNthCalledWith(3, 'section_1', { title: 'Check your understanding', type: 'QUIZ', content: 'Quiz.' });
    expect(courseBuilderApi.saveQuiz).toHaveBeenCalledWith('lesson_3', {
      title: 'Check your understanding',
      questions: [{ questionText: 'What is JSX?', options: ['A syntax', 'A database'], correctOptionIndex: 0 }],
    });
    expect(await screen.findByRole('button', { name: 'Quiz (1)' })).toBeInTheDocument();
    expect(screen.getByText('1. Intro to React')).toBeInTheDocument();
    expect(screen.getByText('2. Set up your machine')).toBeInTheDocument();
    expect(screen.getByText('No video yet')).toBeInTheDocument();
  });

  describe('uploading lesson videos', () => {
    const videoLesson = (id: string, title: string) => ({ id, title, type: 'VIDEO', seconds: 0, isPreview: false, video: 'none' });
    beforeEach(() => {
      localStorage.setItem(
        'createch:course-draft:user_1',
        JSON.stringify({
          courseId: 'course_1',
          step: 1,
          details: { title: 'PM 101', free: true, price: '', thumbnailUrl: '', tags: '' },
          sections: [1, 2, 3, 4].map((n) => ({ id: `section_${n}`, title: `Module ${n}`, lessons: [videoLesson(`lesson_${n}`, `Lesson ${n}`)] })),
        })
      );
    });
    const pick = (lesson: string, name: string, type = 'video/mp4') =>
      fireEvent.change(screen.getByLabelText(`Video file for ${lesson}`), { target: { files: [new File(['x'], name, { type })] } });

    it('uploads a video to the lesson it was chosen for, in every section', async () => {
      vi.mocked(uploadLessonVideo).mockResolvedValue('key');
      render(<CourseBuilder />);
      fireEvent.click(screen.getByRole('button', { name: /^Curriculum$/ }));
      for (const n of [1, 2, 3, 4]) pick(`Lesson ${n}`, `module-${n}.mp4`);
      await waitFor(() => expect(screen.getAllByText('Video added')).toHaveLength(4));
      for (const n of [1, 2, 3, 4]) expect(uploadLessonVideo).toHaveBeenCalledWith(`lesson_${n}`, expect.any(File), expect.any(Function));
    });

    it('says why an upload failed, and lets the instructor try again', async () => {
      vi.mocked(uploadLessonVideo).mockRejectedValueOnce(new ApiClientError(503, 'Service Unavailable', { error: { code: 'TRANSCODE_QUEUE_UNAVAILABLE', message: 'x' } }));
      render(<CourseBuilder />);
      fireEvent.click(screen.getByRole('button', { name: /^Curriculum$/ }));
      pick('Lesson 2', 'module-2.mp4');
      expect(await screen.findByRole('alert')).toHaveTextContent("The video uploaded, but our server couldn't start processing it");
      expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });

    it("refuses a format the API won't take, with the formats it does", async () => {
      vi.mocked(uploadLessonVideo).mockImplementation(async (_id, file) => {
        if (!videoType(file)) throw new UploadError('format');
        return 'key';
      });
      render(<CourseBuilder />);
      fireEvent.click(screen.getByRole('button', { name: /^Curriculum$/ }));
      pick('Lesson 3', 'module-3.avi', 'video/x-msvideo');
      expect(await screen.findByRole('alert')).toHaveTextContent("This video format isn't supported. Use MP4, MOV, WebM or MKV.");
    });
  });

  it('picks the draft back up after a refresh', () => {
    localStorage.setItem(
      'createch:course-draft:user_1',
      JSON.stringify({ courseId: 'course_1', details: { title: 'PM 101', free: true, price: '', thumbnailUrl: '', tags: '' }, sections: [{ id: 'section_1', title: 'Module 1', lessons: [] }] })
    );
    render(<CourseBuilder />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('PM 101');
    expect(screen.getByRole('heading', { name: 'Module 1' })).toBeInTheDocument();
  });
});
