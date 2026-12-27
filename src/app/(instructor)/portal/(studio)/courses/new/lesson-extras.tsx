'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { Check, FileText, Loader2, Plus, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FormError } from '@/components/auth/form-controls';
import { primaryButton } from '@/components/instructor/studio-parts';
import {
  builderErrorText,
  courseBuilderApi,
  MATERIAL_MAX_BYTES,
  MATERIAL_TYPES,
  materialType,
  uploadLessonMaterial,
} from '@/lib/course-builder-api';
import type { QuizQuestionInput } from '@/types/instructor';
import { hintClass, inputClass, labelClass, secondaryButton, type DraftLesson, type DraftMaterial } from './draft';

/** 2450120 → "2.3 MB". */
const formatFileSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} MB`;

const accept = Object.keys(MATERIAL_TYPES)
  .map((ext) => `.${ext}`)
  .join(',');

/**
 * SCRUM-36 — files learners can download with a lesson (slides, worksheets, a zip of starter code). Each
 * goes straight to storage (POST /instructor/lessons/:id/materials/upload-url, then PUT) and is then
 * attached (POST /instructor/lessons/:id/materials); the bin removes it again.
 */
export function LessonMaterials({
  lesson,
  onChange,
}: {
  lesson: DraftLesson;
  onChange: (update: (materials: DraftMaterial[]) => DraftMaterial[]) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ name: string; fraction: number } | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const materials = lesson.materials ?? [];

  async function add(file: File) {
    setProblem(null);
    if (!materialType(file)) return setProblem('Use a PDF, PowerPoint, Word, ZIP, PNG or JPG file.');
    if (file.size > MATERIAL_MAX_BYTES) return setProblem('Files can be up to 50 MB.');
    setProgress({ name: file.name, fraction: 0 });
    try {
      const title = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || file.name;
      const saved = await uploadLessonMaterial(lesson.id, file, title, (fraction) => setProgress({ name: file.name, fraction }));
      onChange((all) => [...all, { id: saved.id, title: saved.title, fileName: saved.fileName, size: saved.fileSize ?? file.size }]);
    } catch (err) {
      setProblem(builderErrorText(err));
    } finally {
      setProgress(null);
    }
  }

  async function remove(material: DraftMaterial) {
    setProblem(null);
    setRemoving(material.id);
    try {
      await courseBuilderApi.deleteMaterial(lesson.id, material.id);
      onChange((all) => all.filter((m) => m.id !== material.id));
    } catch (err) {
      setProblem(builderErrorText(err));
    } finally {
      setRemoving(null);
    }
  }

  return (
    <div className="rounded-xl border border-[#efe2d0] bg-[#fdf9f3] p-4">
      <p className={labelClass}>Lesson resources</p>
      <p className={cn(hintClass, 'mt-0.5')}>Slides, worksheets or starter files learners can download. Up to 50 MB each.</p>

      {materials.length > 0 && (
        <ul className="mt-3 space-y-2">
          {materials.map((m) => (
            <li key={m.id} className="flex items-center gap-3 rounded-lg border border-[#efe2d0] bg-white px-3 py-2">
              <FileText className="h-4 w-4 shrink-0 text-brand" strokeWidth={2} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-body text-[14px] font-semibold text-[#1c0e04]">{m.title}</span>
                <span className="block truncate font-body text-[12px] text-[#a08a78]">
                  {m.fileName}
                  {m.size ? ` · ${formatFileSize(m.size)}` : ''}
                </span>
              </span>
              <button
                type="button"
                onClick={() => remove(m)}
                disabled={removing === m.id}
                aria-label={`Remove ${m.title}`}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#a08a78] transition-colors hover:bg-[#fbebe2] hover:text-red-600 disabled:cursor-wait disabled:opacity-60"
              >
                {removing === m.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              </button>
            </li>
          ))}
        </ul>
      )}

      {progress ? (
        <div className="mt-3" role="status" aria-label={`Uploading ${progress.name}, ${Math.round(progress.fraction * 100)}%`}>
          <div className="h-2 overflow-hidden rounded-full bg-[#f3e6d6]">
            <div className="h-full rounded-full bg-brand-gradient transition-[width]" style={{ width: `${Math.round(progress.fraction * 100)}%` }} />
          </div>
          <p className="mt-1 truncate font-body text-[12px] text-[#7a6655]">
            Uploading {progress.name}… {Math.round(progress.fraction * 100)}%
          </p>
        </div>
      ) : (
        <button type="button" onClick={() => fileRef.current?.click()} className={cn(secondaryButton, 'mt-3 h-9 px-3')}>
          <Upload className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
          {materials.length ? 'Add another file' : 'Add a file'}
        </button>
      )}
      <input
        ref={fileRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void add(file);
        }}
      />

      {problem && (
        <div className="mt-3">
          <FormError message={problem} />
        </div>
      )}
    </div>
  );
}

interface EditorState {
  title: string;
  passMark: string;
  questions: QuizQuestionInput[];
}

/** The API needs at least this many characters of notes to write questions for a lesson with no text. */
const MIN_NOTES = 20;

/**
 * A text box that grows with its text, so a long question, answer or explanation from the AI can be read in
 * full before saving. `singleLine` keeps it to one paragraph (Enter doesn't add a line).
 */
function GrowingText({ singleLine, className, onChange, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { singleLine?: boolean; value: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [props.value]);
  return (
    <textarea
      ref={ref}
      rows={1}
      {...props}
      onChange={(e) => {
        if (singleLine) e.target.value = e.target.value.replace(/\s*\n\s*/g, ' ');
        onChange?.(e);
      }}
      onKeyDown={(e) => singleLine && e.key === 'Enter' && e.preventDefault()}
      className={cn(className, 'resize-none overflow-hidden')}
    />
  );
}

const blankQuestion = (): QuizQuestionInput => ({ questionText: '', options: ['', '', '', ''], correctOptionIndex: 0, explanation: '' });

/**
 * SCRUM-45 — the lesson's quiz. The AI writes 5–10 multiple-choice questions from the lesson's text plus
 * any notes (POST /ai/lessons/:id/quiz), or the instructor writes their own; either way they review and
 * edit every question before saving (PUT /quizzes/lessons/:id). A saved quiz can be opened again (GET
 * /quizzes/lessons/:id) or removed (DELETE /quizzes/:id).
 */
export function LessonQuiz({ lesson, onSaved }: { lesson: DraftLesson; onSaved: (quiz: DraftLesson['quiz']) => void }) {
  const [notes, setNotes] = useState('');
  const [count, setCount] = useState(5);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [busy, setBusy] = useState<'generating' | 'loading' | 'saving' | 'removing' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // The notes box is highlighted after Generate was pressed on a video lesson without enough notes.
  const [notesWanted, setNotesWanted] = useState(false);
  const notesRef = useRef<HTMLTextAreaElement>(null);

  async function generate() {
    const extra = notes.trim();
    // The AI can't watch a video: without notes the API refuses (LESSON_CONTENT_REQUIRED), so ask for them first.
    if (lesson.type === 'VIDEO' && extra.length < MIN_NOTES) {
      setNotesWanted(true);
      notesRef.current?.focus();
      return setProblem(
        extra
          ? 'Write a little more about what this video teaches (at least a sentence or two).'
          : "Write a sentence or two about what this video teaches first. The AI can't watch the video, so it writes the questions from your notes."
      );
    }
    if (extra && extra.length < MIN_NOTES) return setProblem('Write a little more about the lesson (at least a sentence or two).');
    setNotesWanted(false);
    setProblem(null);
    setBusy('generating');
    try {
      const quiz = await courseBuilderApi.generateQuiz(lesson.id, { lessonContent: extra || undefined, questionCount: count });
      setEditor({ title: quiz.title, passMark: '70', questions: quiz.questions.map((q) => ({ ...q, explanation: q.explanation ?? '' })) });
    } catch (err) {
      setProblem(builderErrorText(err));
    } finally {
      setBusy(null);
    }
  }

  async function openSaved() {
    setProblem(null);
    setBusy('loading');
    try {
      const quiz = await courseBuilderApi.getQuiz(lesson.id);
      if (!quiz) {
        onSaved(undefined);
        return;
      }
      setEditor({
        title: quiz.title,
        passMark: String(quiz.passMark),
        questions: quiz.questions.map((q) => ({ questionText: q.questionText, options: q.options, correctOptionIndex: q.correctOptionIndex, explanation: q.explanation ?? '' })),
      });
    } catch (err) {
      setProblem(builderErrorText(err));
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    if (!editor) return;
    const questions = editor.questions.map((q) => ({
      questionText: q.questionText.trim(),
      options: q.options.map((o) => o.trim()),
      correctOptionIndex: q.correctOptionIndex,
      explanation: q.explanation?.trim() || undefined,
    }));
    const passMark = Math.round(Number(editor.passMark));
    if (questions.length === 0) return setProblem('Add at least one question.');
    const incomplete = questions.findIndex((q) => !q.questionText || q.options.some((o) => !o));
    if (incomplete >= 0) return setProblem(`Question ${incomplete + 1} needs its question and every answer filled in.`);
    if (!(passMark >= 1 && passMark <= 100)) return setProblem('The pass mark should be between 1 and 100%.');
    setProblem(null);
    setBusy('saving');
    try {
      const saved = await courseBuilderApi.saveQuiz(lesson.id, { title: editor.title.trim() || undefined, passMark, questions });
      onSaved({ id: saved.id, questions: saved.questionsCount });
      setEditor(null);
      setNotes('');
    } catch (err) {
      setProblem(builderErrorText(err));
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!lesson.quiz) return;
    setProblem(null);
    setBusy('removing');
    try {
      await courseBuilderApi.deleteQuiz(lesson.quiz.id);
      onSaved(undefined);
    } catch (err) {
      setProblem(builderErrorText(err));
    } finally {
      setBusy(null);
    }
  }

  const editQuestion = (i: number, change: Partial<QuizQuestionInput>) =>
    setEditor((e) => (e ? { ...e, questions: e.questions.map((q, j) => (j === i ? { ...q, ...change } : q)) } : e));

  return (
    <div className="rounded-xl border border-[#efe2d0] bg-[#fdf9f3] p-4">
      {editor ? (
        <>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_120px]">
            <div>
              <label htmlFor={`${lesson.id}-quiz-title`} className={labelClass}>
                Quiz title
              </label>
              <input
                id={`${lesson.id}-quiz-title`}
                value={editor.title}
                onChange={(e) => setEditor({ ...editor, title: e.target.value })}
                maxLength={120}
                placeholder={`${lesson.title} Quiz`}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor={`${lesson.id}-quiz-pass`} className={labelClass}>
                Pass mark
              </label>
              <div className="relative">
                <input
                  id={`${lesson.id}-quiz-pass`}
                  inputMode="numeric"
                  value={editor.passMark}
                  onChange={(e) => setEditor({ ...editor, passMark: e.target.value.replace(/\D/g, '').slice(0, 3) })}
                  className={cn(inputClass, 'pr-8')}
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 mt-1 -translate-y-1/2 font-body text-[14px] text-[#a08a78]">%</span>
              </div>
            </div>
          </div>

          <p className={cn(hintClass, 'mt-3')}>Check every question. Choose the correct answer with the circle beside it.</p>

          <ol className="mt-3 space-y-3">
            {editor.questions.map((q, i) => (
              <li key={i} className="rounded-xl border border-[#efe2d0] bg-white p-3.5 sm:p-4">
                <div className="flex items-start gap-2">
                  <span className="mt-2.5 font-body text-[13px] font-bold text-[#a08a78]">{i + 1}.</span>
                  <label htmlFor={`${lesson.id}-q${i}`} className="sr-only">
                    Question {i + 1}
                  </label>
                  <GrowingText
                    id={`${lesson.id}-q${i}`}
                    value={q.questionText}
                    onChange={(e) => editQuestion(i, { questionText: e.target.value })}
                    placeholder="Write the question"
                    className={cn(inputClass, 'mt-0 h-auto min-h-[44px] flex-1 py-2.5 font-semibold')}
                  />
                  <button
                    type="button"
                    onClick={() => setEditor({ ...editor, questions: editor.questions.filter((_, j) => j !== i) })}
                    aria-label={`Remove question ${i + 1}`}
                    className="mt-1.5 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#a08a78] transition-colors hover:bg-[#fbebe2] hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <fieldset className="mt-3 space-y-2 sm:pl-5">
                  <legend className="sr-only">Answers to question {i + 1}</legend>
                  {q.options.map((option, k) => (
                    <div key={k} className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name={`${lesson.id}-q${i}-correct`}
                        checked={q.correctOptionIndex === k}
                        onChange={() => editQuestion(i, { correctOptionIndex: k })}
                        aria-label={`Answer ${k + 1} is correct`}
                        className="h-4 w-4 shrink-0 cursor-pointer accent-[#0d5c3a]"
                      />
                      <GrowingText
                        singleLine
                        value={option}
                        onChange={(e) => editQuestion(i, { options: q.options.map((o, m) => (m === k ? e.target.value : o)) })}
                        placeholder={`Answer ${k + 1}`}
                        aria-label={`Answer ${k + 1} to question ${i + 1}`}
                        className={cn(
                          inputClass,
                          'mt-0 h-auto min-h-10 flex-1 py-2 text-[14px] leading-5',
                          q.correctOptionIndex === k && 'border-[#7cc4a3] bg-[#f1f8f4]'
                        )}
                      />
                      {q.options.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            editQuestion(i, {
                              options: q.options.filter((_, m) => m !== k),
                              correctOptionIndex: q.correctOptionIndex === k ? 0 : q.correctOptionIndex > k ? q.correctOptionIndex - 1 : q.correctOptionIndex,
                            })
                          }
                          aria-label={`Remove answer ${k + 1}`}
                          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#a08a78] transition-colors hover:bg-[#fbebe2] hover:text-red-600"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                  {q.options.length < 5 && (
                    <button
                      type="button"
                      onClick={() => editQuestion(i, { options: [...q.options, ''] })}
                      className="ml-[26px] inline-flex cursor-pointer items-center gap-1 font-body text-[13px] font-semibold text-brand hover:text-brand-light"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden="true" />
                      Add an answer
                    </button>
                  )}
                </fieldset>

                <div className="mt-3 sm:pl-5">
                  <label htmlFor={`${lesson.id}-q${i}-why`} className="font-body text-[13px] font-semibold text-[#7a6655]">
                    Explanation <span className="font-normal text-[#a08a78]">(shown after answering)</span>
                  </label>
                  <GrowingText
                    id={`${lesson.id}-q${i}-why`}
                    value={q.explanation ?? ''}
                    onChange={(e) => editQuestion(i, { explanation: e.target.value })}
                    placeholder="Why the correct answer is right"
                    className={cn(inputClass, 'mt-1.5 h-auto min-h-10 py-2 text-[14px] leading-5')}
                  />
                </div>
              </li>
            ))}
          </ol>

          <button type="button" onClick={() => setEditor({ ...editor, questions: [...editor.questions, blankQuestion()] })} className={cn(secondaryButton, 'mt-3 h-9 px-3')}>
            <Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
            Add a question
          </button>

          {problem && (
            <div className="mt-3">
              <FormError message={problem} />
            </div>
          )}

          <div className="mt-4 flex flex-wrap justify-end gap-3 border-t border-[#efe2d0] pt-4">
            <button type="button" onClick={() => {
                setEditor(null);
                setProblem(null);
              }} disabled={busy === 'saving'} className={secondaryButton}>
              Cancel
            </button>
            <button type="button" onClick={save} disabled={busy === 'saving'} className={cn(primaryButton, 'cursor-pointer disabled:cursor-not-allowed disabled:opacity-70')}>
              {busy === 'saving' ? 'Saving…' : `Save ${editor.questions.length} ${editor.questions.length === 1 ? 'question' : 'questions'}`}
            </button>
          </div>
        </>
      ) : lesson.quiz ? (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5 font-body text-[14px] font-semibold text-[#0d5c3a]">
              <Check className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" />
              Quiz saved · {lesson.quiz.questions} {lesson.quiz.questions === 1 ? 'question' : 'questions'}
            </span>
            <span className="ml-auto flex gap-2">
              <button type="button" onClick={openSaved} disabled={!!busy} className={cn(secondaryButton, 'h-9 px-3')}>
                {busy === 'loading' ? 'Opening…' : 'Edit questions'}
              </button>
              <button type="button" onClick={remove} disabled={!!busy} className={cn(secondaryButton, 'h-9 px-3 text-red-700 hover:bg-red-50')}>
                {busy === 'removing' ? 'Removing…' : 'Remove quiz'}
              </button>
            </span>
          </div>
          {problem && (
            <div className="mt-3">
              <FormError message={problem} />
            </div>
          )}
        </>
      ) : (
        <>
          <p className={labelClass}>Quiz</p>
          <p className={cn(hintClass, 'mt-0.5')}>
            Let the AI write questions from this lesson, then check them before saving. Learners take the quiz after the lesson.
          </p>

          <label htmlFor={`${lesson.id}-quiz-notes`} className={cn(labelClass, 'mt-4 font-medium')}>
            What does this lesson teach?{' '}
            <span className="font-normal text-[#a08a78]">{lesson.type === 'VIDEO' ? '(needed for a video lesson)' : '(optional)'}</span>
          </label>
          <textarea
            ref={notesRef}
            id={`${lesson.id}-quiz-notes`}
            rows={3}
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              if (notesWanted && e.target.value.trim().length >= MIN_NOTES) {
                setNotesWanted(false);
                setProblem(null);
              }
            }}
            disabled={busy === 'generating'}
            aria-invalid={notesWanted || undefined}
            placeholder="The main points, terms and examples covered. The more detail, the better the questions."
            className={cn(inputClass, 'h-auto resize-y py-2.5 text-[14px]', notesWanted && 'border-red-400 ring-2 ring-red-100')}
          />

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 font-body text-[14px] text-[#3d2b1f]">
              Questions
              <select
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                disabled={busy === 'generating'}
                className="h-10 cursor-pointer rounded-xl border border-[#e8d5bb] bg-[#fffdf9] px-3 font-body text-[14px] text-[#1c0e04] focus:border-brand focus:outline-none"
              >
                {[5, 6, 7, 8, 9, 10].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <span className="ml-auto flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setEditor({ title: '', passMark: '70', questions: [blankQuestion()] })}
                disabled={busy === 'generating'}
                className={cn(secondaryButton, 'h-10')}
              >
                Write my own
              </button>
              <button type="button" onClick={generate} disabled={busy === 'generating'} className={cn(primaryButton, 'h-10 cursor-pointer disabled:cursor-wait disabled:opacity-80')}>
                {busy === 'generating' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
                {busy === 'generating' ? 'Writing questions…' : 'Generate with AI'}
              </button>
            </span>
          </div>
          {busy === 'generating' && <p className={cn(hintClass, 'mt-2')}>This usually takes 10 to 30 seconds.</p>}

          {problem && (
            <div className="mt-3">
              <FormError message={problem} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
