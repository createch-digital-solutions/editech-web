'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, Loader2, RotateCw, Trophy, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ApiClientError } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { quizApi, type LearnerQuiz, type QuizAttemptResult } from '@/lib/quiz-api';
import type { LessonQuizInfo } from '@/lib/learner-data';

const letter = (i: number) => String.fromCharCode(65 + i);

const secondaryButton =
  'flex h-[37px] cursor-pointer items-center gap-1 rounded-lg border-2 border-[#efe2d0] bg-[#fdf6ec] px-4 text-[13px] font-semibold text-[#3d2b1f] hover:bg-white disabled:cursor-not-allowed disabled:opacity-50';
const primaryButton =
  'flex h-[37px] cursor-pointer items-center gap-1 rounded-lg bg-brand-gradient px-5 text-[13px] font-bold text-white shadow-md shadow-brand/30 transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60';
const panel = 'relative mt-[27px] overflow-hidden rounded-2xl border-2 border-[#efe2d0] bg-[#fffdf9] px-5 pb-[28px] pt-[29px] sm:px-[27px]';

/** A message in the quiz panel with one way onward (couldn't load, not enrolled, no questions). */
function Notice({ title, message, action }: { title: string; message: string; action: React.ReactNode }) {
  return (
    <section className={cn(panel, 'py-10 text-center')} role="alert">
      <h2 className="text-[17px] font-bold text-[#1c0e04]">{title}</h2>
      <p className="mx-auto mt-1 max-w-sm text-[14px] text-[#7a6655]">{message}</p>
      <div className="mt-5 flex justify-center">{action}</div>
    </section>
  );
}

/** The score, pass or not, and each question with the learner's answer, the right one and why. */
function Results({ quiz, result, onRetake, courseSlug }: { quiz: LearnerQuiz; result: QuizAttemptResult; onRetake: () => void; courseSlug: string }) {
  const options = new Map(quiz.questions.map((q) => [q.id, q.options]));
  return (
    <>
      <section className={cn(panel, 'text-center')} aria-labelledby="score-title">
        <span
          className={cn('mx-auto flex h-14 w-14 items-center justify-center rounded-full', result.passed ? 'bg-[#ecfbf1] text-[#0d5c3a]' : 'bg-[#fdeee4] text-brand')}
          aria-hidden="true"
        >
          {result.passed ? <Trophy className="h-7 w-7" strokeWidth={2} /> : <RotateCw className="h-7 w-7" strokeWidth={2} />}
        </span>
        <h2 id="score-title" className="mt-3 font-display text-[40px] font-extrabold leading-tight text-[#1c0e04]">
          {result.score}%
        </h2>
        <p className="text-[14px] text-[#7a6655]">
          {result.correctCount} of {result.totalQuestions} correct · pass mark {result.passMark}%
        </p>
        <p className={cn('mt-3 text-base font-semibold', result.passed ? 'text-[#0d5c3a]' : 'text-[#3d2b1f]')} role="status">
          {result.score === 100 ? 'Perfect score — brilliant work!' : result.passed ? 'Nicely done — you passed.' : 'Not quite there. Review the lesson and try again.'}
        </p>
        {result.lessonMarkedComplete && (
          <p className="mx-auto mt-3 flex w-fit items-center gap-1.5 rounded-full bg-[#ecfbf1] px-3 py-1 text-[13px] font-semibold text-[#0d5c3a]">
            <Check className="h-3.5 w-3.5" strokeWidth={2.6} aria-hidden="true" />
            Lesson complete · course {result.courseProgressPercentage}% done
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-[13px]">
          <button type="button" onClick={onRetake} className={secondaryButton}>
            <RotateCw className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden="true" />
            Retake quiz
          </button>
          <Link href={`/learn/${courseSlug}`} className={primaryButton}>
            Back to lessons <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="mt-8" aria-labelledby="review-title">
        <h2 id="review-title" className="text-[15px] font-bold text-[#1c0e04]">
          Review your answers
        </h2>
        <ol className="mt-3 space-y-3">
          {result.results.map((r, i) => {
            const opts = options.get(r.questionId) ?? [];
            const picked = r.selectedOptionIndex;
            return (
              <li key={r.questionId} className={cn('rounded-2xl border-2 bg-[#fffdf9] px-5 py-4', r.isCorrect ? 'border-[#cfe9d9]' : 'border-[#f3d2cd]')}>
                <p className="flex items-start gap-2 text-[14px] font-bold leading-6 text-[#1c0e04]">
                  <span
                    className={cn('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white', r.isCorrect ? 'bg-[#0d5c3a]' : 'bg-[#c62828]')}
                    aria-hidden="true"
                  >
                    {r.isCorrect ? <Check className="h-3 w-3" strokeWidth={3} /> : <X className="h-3 w-3" strokeWidth={3} />}
                  </span>
                  <span>
                    <span className="sr-only">{r.isCorrect ? 'Correct. ' : 'Wrong. '}</span>
                    {i + 1}. {r.questionText}
                  </span>
                </p>
                <dl className="mt-2 space-y-1 pl-7 text-[14px]">
                  <div className="flex gap-1.5">
                    <dt className="text-[#7a6655]">Your answer:</dt>
                    <dd className={cn('font-semibold', r.isCorrect ? 'text-[#0d5c3a]' : 'text-[#c62828]')}>
                      {picked === null ? 'Not answered' : `${letter(picked)}. ${opts[picked] ?? ''}`}
                    </dd>
                  </div>
                  {!r.isCorrect && (
                    <div className="flex gap-1.5">
                      <dt className="text-[#7a6655]">Correct answer:</dt>
                      <dd className="font-semibold text-[#0d5c3a]">
                        {letter(r.correctOptionIndex)}. {opts[r.correctOptionIndex] ?? ''}
                      </dd>
                    </div>
                  )}
                </dl>
                {r.explanation && <p className="ml-7 mt-2 rounded-lg bg-[#faf0e2] px-3 py-2 text-[13px] leading-5 text-[#5d4a3a]">{r.explanation}</p>}
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}

/**
 * SCRUM-61 — a lesson's quiz, one question at a time (GET /quizzes/lessons/:id, which leaves the answers
 * out). The learner can go back and change answers; on Submit the API grades it at once
 * (POST /learner/quizzes/:id/attempt) and the results show the score, whether they passed and, for every
 * question, the right answer and why. Passing finishes the lesson. Retakes are unlimited; the best score
 * so far is shown (GET /learner/quizzes/:id/attempts).
 */
export function QuizView({ courseSlug, lessonId, lessonTitle, quiz: info }: { courseSlug: string; lessonId: string; lessonTitle: string; quiz: LessonQuizInfo }) {
  const quizQuery = useQuery({ queryKey: queryKeys.quiz.forLesson(lessonId), queryFn: () => quizApi.forLesson(lessonId),
    // Try once more after a network blip, but not when the API has answered (e.g. not enrolled).
    retry: (count, err) => count < 1 && !(err instanceof ApiClientError && err.status < 500),
  });
  const history = useQuery({ queryKey: queryKeys.quiz.attempts(info.id), queryFn: () => quizApi.attempts(info.id), retry: false });
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});

  const submit = useMutation({
    mutationFn: (quiz: LearnerQuiz) =>
      quizApi.submit(
        quiz.id,
        Object.entries(answers).map(([questionId, selectedOptionIndex]) => ({ questionId, selectedOptionIndex }))
      ),
    onSuccess: () => history.refetch(),
  });

  const quiz = quizQuery.data;
  const questions = quiz ? [...quiz.questions].sort((a, b) => a.position - b.position) : [];
  const total = questions.length || info.questions;
  const result = submit.data;
  const best = history.data?.bestScore;

  function retake() {
    submit.reset();
    setAnswers({});
    setIndex(0);
  }

  let body: React.ReactNode;
  if (quizQuery.isPending) {
    body = (
      <div className={cn(panel, 'animate-pulse motion-reduce:animate-none')} role="status" aria-label="Loading the quiz">
        <div className="h-5 w-3/4 rounded bg-[#f3e6d6]" />
        <div className="mt-6 space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[53px] rounded-xl bg-[#f6ecdf]" />
          ))}
        </div>
      </div>
    );
  } else if (quizQuery.isError) {
    const notEnrolled = quizQuery.error instanceof ApiClientError && quizQuery.error.code === 'ENROLMENT_REQUIRED';
    body = notEnrolled ? (
      <Notice
        title="Enrol to take this quiz"
        message="Quizzes are part of the course. Enrol to take them and track your progress."
        action={
          <Link href={`/courses/${courseSlug}`} className={primaryButton}>
            View the course <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
          </Link>
        }
      />
    ) : (
      <Notice
        title="We couldn't load the quiz"
        message="Check your connection, then try again."
        action={
          <button type="button" onClick={() => quizQuery.refetch()} className={primaryButton}>
            <RotateCw className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden="true" /> Try again
          </button>
        }
      />
    );
  } else if (!quiz || questions.length === 0) {
    body = (
      <Notice
        title="No questions yet"
        message="The instructor hasn't added questions to this quiz yet."
        action={
          <Link href={`/learn/${courseSlug}`} className={primaryButton}>
            Back to lessons
          </Link>
        }
      />
    );
  } else if (result) {
    body = <Results quiz={quiz} result={result} onRetake={retake} courseSlug={courseSlug} />;
  } else {
    const q = questions[Math.min(index, questions.length - 1)];
    const last = index >= questions.length - 1;
    const answered = Object.keys(answers).length;
    const selected = answers[q.id];
    body = (
      <section className={panel}>
        <fieldset>
          <legend className="text-[15px] font-bold leading-6 text-[#1c0e04]">{q.questionText}</legend>
          <div className="mt-[21px] space-y-[12px]" role="radiogroup" aria-label={`Answers to question ${index + 1}`}>
            {q.options.map((option, i) => {
              const isSelected = selected === i;
              return (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setAnswers((a) => ({ ...a, [q.id]: i }))}
                  className={cn(
                    'flex min-h-[53px] w-full cursor-pointer items-center gap-[13px] rounded-xl border-2 px-[17px] py-2 text-left text-[14px] transition-colors',
                    isSelected ? 'border-brand bg-[#fdeee4] font-semibold text-brand' : 'border-[#efe2d0] bg-[#fffdf9] text-[#3d2b1f] hover:border-brand/40'
                  )}
                >
                  <span className={cn('flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-2', isSelected ? 'border-current' : 'border-[#efd9bd]')} aria-hidden="true">
                    {isSelected && <span className="h-[10px] w-[10px] rounded-full bg-current" />}
                  </span>
                  {letter(i)}. {option}
                </button>
              );
            })}
          </div>
        </fieldset>

        {last && answered < questions.length && (
          <p className="mt-4 text-[13px] text-[#7a6655]">
            {questions.length - answered} {questions.length - answered === 1 ? 'question has' : 'questions have'} no answer yet and will count as wrong.
          </p>
        )}
        {submit.isError && (
          <p className="mt-4 text-[14px] font-medium text-[#c62828]" role="alert">
            We couldn&apos;t submit your answers just now. Please try again.
          </p>
        )}

        <div className="mt-[25px] flex flex-wrap gap-[13px]">
          <button type="button" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0} className={secondaryButton}>
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
            Back
          </button>
          {last ? (
            <button type="button" onClick={() => submit.mutate(quiz)} disabled={answered === 0 || submit.isPending} className={primaryButton}>
              {submit.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Checking…
                </>
              ) : (
                <>
                  Submit quiz <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                </>
              )}
            </button>
          ) : (
            <button type="button" onClick={() => setIndex((i) => i + 1)} className={primaryButton}>
              {selected === undefined ? 'Skip' : 'Next question'}
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
            </button>
          )}
        </div>
      </section>
    );
  }

  const inProgress = !!quiz && questions.length > 0 && !result;
  return (
    <main className="mx-auto w-full max-w-[579px] flex-1 px-4 pb-[60px] pt-10 sm:px-0 lg:pt-[96px]">
      <Link href={`/learn/${courseSlug}`} className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#7a6655] hover:text-brand">
        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
        {lessonTitle}
      </Link>
      <div className="mt-3 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="type-section-title text-[#1c0e04]">{quiz?.title ?? info.title}</h1>
          <p className="mt-[2px] text-[13px] text-[#7a6655]">
            {result ? 'Your results' : inProgress ? `Question ${Math.min(index, questions.length - 1) + 1} of ${total}` : `${total} ${total === 1 ? 'question' : 'questions'}`}
          </p>
        </div>
        <p className="mt-[3px] shrink-0 text-right text-[13px] text-[#7a6655]">
          Pass mark <strong className="text-[#d4920a]">{quiz?.passMark ?? info.passMark}%</strong>
          {best != null && (
            <>
              <br />
              Best <strong className="text-[#0d5c3a]">{best}%</strong>
            </>
          )}
        </p>
      </div>

      {(inProgress || result) && (
        <ol className="mt-[23px] grid gap-[6px]" style={{ gridTemplateColumns: `repeat(${questions.length}, minmax(0, 1fr))` }} aria-label="Progress">
          {questions.map((question, i) => {
            const graded = result?.results.find((r) => r.questionId === question.id);
            const answered = answers[question.id] !== undefined;
            return (
              <li
                key={question.id}
                className={cn(
                  'h-[5px] rounded-full',
                  graded ? (graded.isCorrect ? 'bg-[#0d5c3a]' : 'bg-[#c62828]') : i === index ? 'bg-brand' : answered ? 'bg-[#e8a33d]' : 'bg-[#ebdcc4]'
                )}
              >
                <span className="sr-only">
                  Question {i + 1}: {graded ? (graded.isCorrect ? 'correct' : 'wrong') : i === index ? 'current' : answered ? 'answered' : 'not answered'}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {body}
    </main>
  );
}
