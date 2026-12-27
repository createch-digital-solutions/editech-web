'use client';

import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Bot, Check, ChevronRight, Download, FileText, ListChecks, Loader2, Lock, Maximize, Pause, Play, SkipBack, SkipForward, VideoOff, Volume1, Volume2, VolumeX } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AppLogo } from '@/components/learner/app-header';
import { DownloadLessonButton } from '@/components/learner/download-lesson-button';
import { clock, formatFileSize, type CourseDetail, type Lesson } from '@/lib/learner-data';
import { lessonProgressApi, type LessonProgressResult } from '@/lib/lesson-progress-api';
import { embedUrl } from '@/lib/video';
import { AriaPanel } from './aria-panel';

const SPEEDS = [1, 1.25, 1.5, 2];

/** Uploaded videos are streamed in several qualities (HLS), from a playlist file. */
const isStream = (url: string) => /\.m3u8(\?|$)/i.test(url);

/** Stages of an uploaded video before it can be watched. */
const PREPARING = ['UPLOADING', 'QUEUED', 'PROCESSING'];

/** While a video plays, its position is saved this often. */
const SAVE_EVERY_MS = 15_000;

/** A video that fails to load (a dropped connection, a busy file host) is reloaded this many times, waiting a little longer each time, before the player gives up and offers Try again. */
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1_500;

/**
 * The course player: the lesson video (with play, seek, speed, volume and full screen), or the text of a
 * reading lesson, the lesson's files to download, Prev / Mark Complete / Next, and the course content
 * list. Lessons with nothing to show say why: locked until the learner enrols, still being prepared, or
 * not uploaded yet.
 *
 * Enrolled learners' progress is saved (SCRUM-59 / 63): where they are in a video, every 15 seconds while
 * it plays and whenever they pause, move on or leave (POST /learner/lessons/:id/progress, which also
 * finishes the lesson at 90% watched); and Mark Complete (POST .../complete). A video picks up where
 * they stopped, and the course content shows how much of the course is done. For someone previewing
 * without enrolling, Mark Complete only lasts for the visit.
 */
export function PlayerView({ course, startLessonId }: { course: CourseDetail; startLessonId: string }) {
  const lessons = useMemo(() => course.curriculum.flatMap((s, si) => s.lessons.map((l, li) => ({ ...l, section: s.title, sectionIndex: si, indexInSection: li, sectionSize: s.lessons.length }))), [course]);
  const [currentId, setCurrentId] = useState(lessons.some((l) => l.id === startLessonId) ? startLessonId : lessons[0]?.id);
  const [done, setDone] = useState<Set<string>>(() => new Set(lessons.filter((l) => l.done).map((l) => l.id)));
  const [position, setPosition] = useState(0);
  const [length, setLength] = useState(0);
  const [playing, setPlaying] = useState(false);
  // Once the learner has pressed play, the next lesson starts on its own.
  const [started, setStarted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [muted, setMuted] = useState(false);
  // 0–1; kept from lesson to lesson.
  const [volume, setVolume] = useState(1);
  // Lessons whose video still failed to load after trying again (a dead or blocked link, or no connection).
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  // Lessons whose video loads but has no picture the browser can show (a format it can't play, e.g. old MPEG-4 Part 2).
  const [noPicture, setNoPicture] = useState<Set<string>>(() => new Set());
  // How often each lesson's video has been reloaded after an error, and where it was when it failed.
  const retries = useRef(new Map<string, number>());
  const retryFrom = useRef(new Map<string, number>());
  const [ariaOpen, setAriaOpen] = useState(false);
  const playerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const enrolled = !!course.enrolment;
  const [courseProgress, setCourseProgress] = useState(course.enrolment ? Math.round(course.enrolment.progress) : 0);
  const [courseComplete, setCourseComplete] = useState(course.enrolment?.status === 'COMPLETED');
  const [completing, setCompleting] = useState(false);
  const [progressProblem, setProgressProblem] = useState<string | null>(null);
  // Where the learner last was in each video (seconds), from the course and then from what we save.
  const watchTimes = useRef(new Map(lessons.map((l) => [l.id, l.watchTime ?? 0])));

  const index = Math.max(0, lessons.findIndex((l) => l.id === currentId));
  const lesson = lessons[index];

  /** Takes in what the API says after saving: the lesson may now be finished, and the course further along. */
  function applyProgress(result: LessonProgressResult) {
    if (result.isCompleted) setDone((d) => (d.has(result.lessonId) ? d : new Set(d).add(result.lessonId)));
    setCourseProgress(result.courseProgressPercentage);
    if (result.enrolmentStatus === 'COMPLETED') setCourseComplete(true);
  }

  /** Saves where the learner is in a video, if it has moved on by a few seconds. Best effort: a failed save is tried again next time. */
  function saveWatchTime(lessonId: string, seconds: number) {
    if (!enrolled || !Number.isFinite(seconds)) return;
    const last = watchTimes.current.get(lessonId) ?? 0;
    if (Math.abs(seconds - last) < 5) return;
    watchTimes.current.set(lessonId, seconds);
    lessonProgressApi.saveWatchTime(lessonId, seconds).then(applyProgress, () => watchTimes.current.set(lessonId, last));
  }

  const embed = lesson?.videoUrl ? embedUrl(lesson.videoUrl) : null;
  // Our own controls drive a <video>; an embedded player brings its own.
  const canPlay = !!lesson?.videoUrl && !embed && !failed.has(lesson.id) && !noPicture.has(lesson.id);

  /** Saves where the learner is in the video that's open now. */
  function saveCurrentVideo() {
    const v = videoRef.current;
    if (v && lesson && canPlay) saveWatchTime(lesson.id, v.currentTime);
  }
  const saveFromEffect = useEffectEvent(saveCurrentVideo);

  // While the video plays, save the position now and then; and when the learner leaves the page or tab.
  useEffect(() => {
    if (!enrolled || !playing) return;
    const timer = setInterval(() => saveFromEffect(), SAVE_EVERY_MS);
    return () => clearInterval(timer);
  }, [enrolled, playing]);
  useEffect(() => {
    if (!enrolled) return;
    const onHide = () => {
      if (document.visibilityState === 'hidden') saveFromEffect();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [enrolled]);

  const streamUrl = canPlay && lesson.videoUrl && isStream(lesson.videoUrl) ? lesson.videoUrl : null;

  // Safari plays a stream by itself; other browsers need hls.js, loaded only when a stream is opened.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !streamUrl || !lesson) return;
    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = streamUrl;
      return;
    }
    const lessonId = lesson.id;
    const fail = () => setFailed((f) => new Set(f).add(lessonId));
    let cancelled = false;
    let destroy = () => {};
    void import('hls.js')
      .then(({ default: Hls }) => {
        if (cancelled) return;
        if (!Hls.isSupported()) return fail();
        const hls = new Hls();
        hls.on(Hls.Events.ERROR, (_event, data) => data.fatal && fail());
        hls.loadSource(streamUrl);
        hls.attachMedia(video);
        destroy = () => hls.destroy();
      })
      .catch(fail);
    return () => {
      cancelled = true;
      destroy();
    };
  }, [streamUrl, lesson]);

  if (!lesson) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#140b05] px-6 text-center font-body text-white">
        <h1 className="type-page-title">No lessons yet</h1>
        <p className="max-w-md text-[#a08a78]">The instructor hasn&apos;t published any lessons for {course.title} yet.</p>
        <Link href={`/courses/${course.slug}`} className="font-semibold text-[#e8a33d] hover:text-[#f2bd61]">
          Back to the course
        </Link>
      </div>
    );
  }

  // A reading lesson (or any open lesson with text but no video) shows its text in place of a video.
  const reading = !embed && !canPlay && !lesson.locked && !failed.has(lesson.id) && !noPicture.has(lesson.id) && lesson.content ? lesson.content : null;
  const preparing = !lesson.locked && !lesson.videoUrl && PREPARING.includes(lesson.videoStatus ?? '');
  const total = length || lesson.seconds;

  function togglePlay() {
    const v = videoRef.current;
    if (!v) return;
    setStarted(true);
    if (v.paused) void v.play();
    else v.pause();
  }

  function go(to: number) {
    const next = lessons[to];
    if (!next) return;
    saveCurrentVideo();
    setProgressProblem(null);
    setCurrentId(next.id);
    setPosition(0);
    setLength(0);
    setPlaying(false);
  }

  /** A video failed to load: reload it a few times (keeping the learner's place) before saying so. */
  function handleVideoError(v: HTMLVideoElement, lessonId: string) {
    setPlaying(false);
    const tries = retries.current.get(lessonId) ?? 0;
    if (tries >= MAX_RETRIES) {
      setFailed((f) => new Set(f).add(lessonId));
      return;
    }
    retries.current.set(lessonId, tries + 1);
    if (v.currentTime > 0) retryFrom.current.set(lessonId, v.currentTime);
    // The element is replaced when the learner opens another lesson; then there's nothing to reload.
    setTimeout(() => {
      if (videoRef.current === v) v.load();
    }, RETRY_DELAY_MS * (tries + 1));
  }

  /** Try again, after the player gave up on a video: start over with a fresh set of retries. */
  function tryAgain(lessonId: string) {
    retries.current.delete(lessonId);
    setFailed((f) => {
      const next = new Set(f);
      next.delete(lessonId);
      return next;
    });
  }

  function seek(seconds: number) {
    if (videoRef.current) videoRef.current.currentTime = seconds;
    setPosition(seconds);
  }

  function changeSpeed() {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    setSpeed(next);
    if (videoRef.current) videoRef.current.playbackRate = next;
  }

  function toggleMute() {
    const next = !muted;
    // Unmuting from a slider dragged to zero brings the sound back at half volume.
    if (!next && volume === 0) changeVolume(0.5);
    setMuted(next);
    if (videoRef.current) videoRef.current.muted = next;
  }

  function changeVolume(value: number) {
    setVolume(value);
    setMuted(value === 0);
    const v = videoRef.current;
    if (v) {
      v.volume = value;
      v.muted = value === 0;
    }
  }

  const silent = muted || volume === 0;
  const VolumeIcon = silent ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  const volumeShown = silent ? 0 : volume;

  async function markComplete() {
    if (!enrolled) {
      setDone((d) => new Set(d).add(lesson.id));
      go(index + 1);
      return;
    }
    setCompleting(true);
    setProgressProblem(null);
    try {
      applyProgress(await lessonProgressApi.complete(lesson.id));
      go(index + 1);
    } catch {
      setProgressProblem("We couldn't save that just now. Please try again.");
    } finally {
      setCompleting(false);
    }
  }

  function fullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void playerRef.current?.requestFullscreen?.();
  }

  const isDone = (l: Lesson) => done.has(l.id);

  return (
    <div className="flex min-h-screen flex-col bg-[#140b05] font-body text-white lg:h-screen">
      {/* Zoomed inside the full-height frame, so the frame itself still fills the screen. */}
      <div className="learner-compact flex min-h-0 flex-1 flex-col">
        <header className="flex h-[80px] shrink-0 items-center gap-6 border-b border-[#3a2a1a] bg-[#120a04] px-4 sm:px-[31px]">
          <Link href="/dashboard" aria-label="Back to your dashboard" className="shrink-0">
            <AppLogo tone="light" />
          </Link>
          <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-[18px] text-[19px] md:ml-[24px] md:flex">
            <Link href={`/courses/${course.slug}`} className="truncate text-[#8a7462] hover:text-white">
              {course.title}
            </Link>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#5d4a3a]" aria-hidden="true" />
            <span className="truncate font-semibold text-[#e8a33d]" aria-current="page">
              {lesson.section}
            </span>
          </nav>
          <button
            type="button"
            onClick={() => setAriaOpen(!ariaOpen)}
            aria-expanded={ariaOpen}
            className="ml-auto flex shrink-0 cursor-pointer items-center gap-2 text-[15px] font-semibold lg:text-[19px] text-[#e8a33d] hover:text-[#f2bd61]"
          >
            <Bot className="h-6 w-6" strokeWidth={1.8} aria-hidden="true" />
            Ask Aria
          </button>
        </header>
        <AriaPanel
          open={ariaOpen}
          onClose={() => setAriaOpen(false)}
          context={{
            courseId: course.id,
            courseSlug: course.slug,
            courseTitle: course.title,
            sectionTitle: lesson.section,
            lessonId: lesson.id,
            lessonTitle: lesson.title,
            lessonNumber: index + 1,
            totalLessons: lessons.length,
            progress: enrolled ? courseProgress : null,
          }}
        />

        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <section className="flex min-w-0 flex-1 flex-col" aria-label="Lesson">
            <div ref={playerRef} className={cn('relative min-h-[260px] flex-1 overflow-hidden bg-black', reading && 'max-lg:min-h-[60vh]')}>
              {reading ? (
                <div className="absolute inset-0 overflow-y-auto bg-[#1a0f07] px-5 py-8 sm:px-12 sm:py-12">
                  <article className="mx-auto max-w-[720px]">
                    <p className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-[#e8a33d]">
                      <FileText className="h-4 w-4" aria-hidden="true" />
                      Reading
                    </p>
                    <div className="mt-4 whitespace-pre-line text-[16px] leading-[1.75] text-[#e8dccf] sm:text-[17px]">{reading}</div>
                  </article>
                </div>
              ) : embed ? (
                <iframe
                  key={lesson.id}
                  src={embed}
                  title={lesson.title}
                  allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                  allowFullScreen
                  className="absolute inset-0 h-full w-full border-0"
                />
              ) : canPlay ? (
                <video
                  key={lesson.id}
                  ref={videoRef}
                  src={streamUrl ? undefined : lesson.videoUrl}
                  autoPlay={started}
                  playsInline
                  preload="metadata"
                  onClick={togglePlay}
                  onPlay={() => setPlaying(true)}
                  onPause={() => {
                    setPlaying(false);
                    saveCurrentVideo();
                  }}
                  onEnded={saveCurrentVideo}
                  onError={(e) => handleVideoError(e.currentTarget, lesson.id)}
                  onLoadedData={(e) => {
                    // Sound but no picture: the browser can't play this video's format, so say so instead of a black screen.
                    if (e.currentTarget.videoWidth === 0) {
                      e.currentTarget.pause();
                      setPlaying(false);
                      setNoPicture((s) => new Set(s).add(lesson.id));
                    }
                  }}
                  onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
                  onLoadedMetadata={(e) => {
                    const duration = e.currentTarget.duration || lesson.seconds;
                    setLength(duration);
                    // After a reload, carry on from where it failed; otherwise pick up where they stopped last
                    // time, unless they'd nearly finished it (then start again).
                    const failedAt = retryFrom.current.get(lesson.id);
                    retryFrom.current.delete(lesson.id);
                    const resumeAt = failedAt ?? (enrolled ? (watchTimes.current.get(lesson.id) ?? 0) : 0);
                    if (resumeAt > 5 && resumeAt < duration * 0.9) {
                      e.currentTarget.currentTime = resumeAt;
                      setPosition(resumeAt);
                    }
                    e.currentTarget.playbackRate = speed;
                    e.currentTarget.muted = muted;
                    e.currentTarget.volume = volume;
                  }}
                  className="absolute inset-0 h-full w-full bg-black object-contain"
                />
              ) : (
                <>
                  <Image src={course.image} alt="" fill unoptimized priority className="object-cover opacity-30" />
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
                    <span className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-white/30 bg-white/10" aria-hidden="true">
                      {lesson.locked ? (
                        <Lock className="h-8 w-8" strokeWidth={1.6} />
                      ) : preparing ? (
                        <Loader2 className="h-8 w-8 animate-spin motion-reduce:animate-none" strokeWidth={1.6} />
                      ) : (
                        <VideoOff className="h-8 w-8" strokeWidth={1.6} />
                      )}
                    </span>
                    {lesson.locked ? (
                      <>
                        <p className="type-section-title max-w-md">This lesson unlocks when you enrol</p>
                        <Link
                          href={`/checkout/${course.slug}`}
                          className="flex h-12 items-center rounded-xl bg-brand-gradient px-6 text-[17px] font-bold text-white shadow-lg shadow-brand/30 transition-opacity hover:opacity-90"
                        >
                          Enroll in this course
                        </Link>
                      </>
                    ) : failed.has(lesson.id) ? (
                      <>
                        <p className="type-section-title max-w-md">This video couldn&apos;t be loaded</p>
                        <p className="type-body max-w-md text-white/70">Check your internet connection, then try again.</p>
                        <button
                          type="button"
                          onClick={() => tryAgain(lesson.id)}
                          className="flex h-11 cursor-pointer items-center rounded-xl border border-white/30 bg-white/10 px-5 text-[15px] font-semibold text-white transition-colors hover:bg-white/20"
                        >
                          Try again
                        </button>
                      </>
                    ) : noPicture.has(lesson.id) ? (
                      <>
                        <p className="type-section-title max-w-md">This video can&apos;t play in your browser</p>
                        <p className="type-body max-w-md text-white/70">It was saved in a format browsers don&apos;t support, so it needs to be uploaded again.</p>
                      </>
                    ) : preparing ? (
                      <>
                        <p className="type-section-title max-w-md">This video is still being prepared</p>
                        <p className="type-body max-w-md text-white/70">It was just uploaded. Check back in a few minutes.</p>
                      </>
                    ) : (
                      <p className="type-section-title max-w-md">This lesson&apos;s video isn&apos;t available yet</p>
                    )}
                  </div>
                </>
              )}

              {canPlay && !playing && (
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label="Play"
                  className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 sm:h-24 sm:w-24 cursor-pointer items-center justify-center rounded-full border-2 border-white/40 bg-white/15 backdrop-blur-sm transition-colors hover:bg-white/25"
                >
                  <Play className="ml-1 h-7 w-7 sm:h-10 sm:w-10" strokeWidth={1.6} />
                </button>
              )}

              {canPlay && (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-4 pb-[24px] pt-12 sm:px-[32px]">
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, Math.floor(total))}
                    step={1}
                    value={Math.floor(position)}
                    onChange={(e) => seek(Number(e.target.value))}
                    aria-label="Seek"
                    aria-valuetext={`${clock(position)} of ${clock(total)}`}
                    className="player-range h-1 w-full cursor-pointer appearance-none rounded-full"
                    style={{ background: `linear-gradient(90deg,#c1440e 0%,#d4920a ${(position / Math.max(1, total)) * 100}%,rgba(255,255,255,0.25) ${(position / Math.max(1, total)) * 100}%)` }}
                  />
                  <div className="mt-[22px] flex items-center gap-3 sm:gap-[24px]">
                    <button type="button" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous lesson" className="cursor-pointer disabled:cursor-not-allowed disabled:opacity-40">
                      <SkipBack className="h-[22px] w-[22px]" strokeWidth={1.8} />
                    </button>
                    <button type="button" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'} className="cursor-pointer">
                      {playing ? <Pause className="h-[26px] w-[26px]" strokeWidth={1.8} /> : <Play className="h-[26px] w-[26px]" strokeWidth={1.8} />}
                    </button>
                    <button type="button" onClick={() => go(index + 1)} disabled={index === lessons.length - 1} aria-label="Next lesson" className="cursor-pointer disabled:cursor-not-allowed disabled:opacity-40">
                      <SkipForward className="h-[22px] w-[22px]" strokeWidth={1.8} />
                    </button>
                    <span className="whitespace-nowrap font-mono text-[14px] text-white/80 sm:text-[18px]">
                      {clock(position)} / {clock(total)}
                    </span>
                    <span className="ml-auto flex items-center gap-3 sm:gap-[24px]">
                      <span className="flex items-center gap-2.5">
                        <button type="button" onClick={toggleMute} aria-label={silent ? 'Unmute' : 'Mute'} className="cursor-pointer">
                          <VolumeIcon className="h-[22px] w-[22px]" strokeWidth={1.8} />
                        </button>
                        {/* Phones use their own volume buttons (and iPhones ignore a page's volume), so the slider shows from tablet up. */}
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={volumeShown}
                          onChange={(e) => changeVolume(Number(e.target.value))}
                          aria-label="Volume"
                          aria-valuetext={`${Math.round(volumeShown * 100)}%`}
                          className="player-range hidden h-1 w-20 cursor-pointer appearance-none rounded-full sm:block lg:w-24"
                          style={{ background: `linear-gradient(90deg,#fff 0%,#fff ${volumeShown * 100}%,rgba(255,255,255,0.25) ${volumeShown * 100}%)` }}
                        />
                      </span>
                      <button type="button" onClick={changeSpeed} aria-label={`Playback speed ${speed}x`} className="min-w-[44px] cursor-pointer font-mono text-[17px] text-white/80">
                        {speed}x
                      </button>
                      <button type="button" onClick={fullscreen} aria-label="Full screen" className="cursor-pointer">
                        <Maximize className="h-[22px] w-[22px]" strokeWidth={1.8} />
                      </button>
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="flex shrink-0 flex-col gap-4 border-t border-[#2a1a0e] bg-[#140b05] px-4 py-4 sm:flex-row sm:gap-5 sm:py-6 sm:items-center sm:justify-between sm:px-[37px] lg:h-[157px] lg:py-0">
              <div className="min-w-0">
                <h1 className="type-section-title line-clamp-2 text-white">{lesson.title}</h1>
                <p className="type-body mt-1 text-[#5d4a3a]">
                  Section {lesson.sectionIndex + 1} · Lesson {lesson.indexInSection + 1} of {lesson.sectionSize} · {lesson.duration} min
                </p>
                {progressProblem && (
                  <p role="alert" className="mt-1.5 text-[14px] font-medium text-[#f08a6b]">
                    {progressProblem}
                  </p>
                )}
                {enrolled && (
                  <div className="mt-3">
                    <DownloadLessonButton key={lesson.id} lessonId={lesson.id} courseSlug={course.slug} />
                  </div>
                )}
              </div>
              <div className="flex gap-2 sm:gap-[13px]">
                <button
                  type="button"
                  onClick={() => go(index - 1)}
                  disabled={index === 0}
                  className="flex h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#fdf3e7] text-[14px] sm:flex-none lg:h-[68px] lg:w-[91px] lg:flex-col lg:gap-0 lg:text-[16px] font-bold text-[#1c0e04] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ArrowLeft className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                  Prev
                </button>
                <button
                  type="button"
                  onClick={markComplete}
                  disabled={(!canPlay && !embed && !reading) || completing}
                  className="flex h-11 flex-[1.7] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-brand-gradient px-3 text-[14px] sm:flex-none sm:px-4 lg:h-[68px] lg:min-w-[168px] lg:flex-col lg:gap-0 lg:text-[16px] font-bold text-white shadow-lg shadow-brand/30 transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {completing ? 'Saving…' : isDone(lesson) ? 'Completed' : 'Mark Complete'}
                  <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => go(index + 1)}
                  disabled={index === lessons.length - 1}
                  className="flex h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#fdf3e7] text-[14px] sm:flex-none lg:h-[68px] lg:w-[93px] lg:flex-col lg:gap-0 lg:text-[16px] font-bold text-[#1c0e04] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                  <ArrowRight className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                </button>
              </div>
            </div>

            {lesson.quiz && (
              <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-3 border-t border-[#2a1a0e] bg-[#140b05] px-4 py-4 sm:px-[37px] sm:py-5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2a1a0e] text-[#e8a33d]" aria-hidden="true">
                  <ListChecks className="h-5 w-5" strokeWidth={2} />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-[15px] font-semibold text-white">{lesson.quiz.title}</h2>
                  <p className="text-[13px] text-[#8a7462]">
                    {lesson.quiz.questions} {lesson.quiz.questions === 1 ? 'question' : 'questions'} · pass mark {lesson.quiz.passMark}%
                  </p>
                </div>
                <Link
                  href={`/learn/${course.slug}/quiz?lesson=${lesson.id}`}
                  className="flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-[#fdf3e7] px-5 text-[14px] font-bold text-[#1c0e04] transition-opacity hover:opacity-90 sm:w-auto"
                >
                  Take the quiz <ArrowRight className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                </Link>
              </div>
            )}

            {lesson.materials && (
              <div className="shrink-0 border-t border-[#2a1a0e] bg-[#140b05] px-4 py-4 sm:px-[37px] sm:py-5">
                <h2 className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#6b5644] lg:text-[13px]">Lesson resources</h2>
                <ul className="mt-3 flex flex-wrap gap-2.5">
                  {lesson.materials.map((m) => (
                    <li key={m.id} className="max-w-full">
                      <a
                        href={m.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        download={m.fileName}
                        className="flex max-w-full items-center gap-2.5 rounded-xl border border-[#3a2a1a] bg-[#1c1108] px-3.5 py-2.5 text-[14px] text-[#e8dccf] transition-colors hover:border-[#e8a33d]/60 hover:bg-[#22140a] sm:max-w-[360px]"
                      >
                        <FileText className="h-4 w-4 shrink-0 text-[#e8a33d]" aria-hidden="true" />
                        <span className="truncate font-medium">{m.title}</span>
                        {m.size ? <span className="shrink-0 text-[12px] text-[#6b5644]">{formatFileSize(m.size)}</span> : null}
                        <Download className="h-4 w-4 shrink-0 text-[#8a7462]" aria-hidden="true" />
                        <span className="sr-only">(download)</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <aside className="relative shrink-0 overflow-y-auto border-t border-[#2a1a0e] bg-[#140b05] lg:w-[442px] lg:border-l lg:border-t-0" aria-label="Course content">
            <div className="px-4 pb-3 pt-4 lg:px-[25px] lg:pb-[17px] lg:pt-[25px]">
              <h2 className="type-section-title text-white">Course Content</h2>
              <p className="type-body mt-[3px] text-[#5d4a3a]">
                {lessons.length} {lessons.length === 1 ? 'lesson' : 'lessons'}
                {course.duration && ` · ${course.duration} total`}
              </p>
              {enrolled && (
                <div className="mt-3">
                  <div className="flex items-center justify-between text-[13px] lg:text-[14px]">
                    <span className={courseComplete ? 'font-semibold text-[#5fd3b5]' : 'text-[#a08a78]'}>
                      {courseComplete ? 'Course complete' : `${lessons.filter(isDone).length} of ${lessons.length} complete`}
                    </span>
                    <span className="font-bold text-[#e8a33d]">{courseProgress}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-[#2a1a0e]" role="progressbar" aria-label="Course progress" aria-valuenow={courseProgress} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full rounded-full bg-[linear-gradient(90deg,#c1440e,#d4920a)] transition-[width] duration-500" style={{ width: `${courseProgress}%` }} />
                  </div>
                </div>
              )}
            </div>
            {course.curriculum.map((section) => (
              <div key={section.title}>
                <h3 className="flex min-h-11 items-center border-y border-[#2a1a0e] bg-[#22140a] px-4 py-2 text-[14px] font-bold leading-5 text-[#6b5644] lg:min-h-14 lg:px-[25px] lg:text-[17px]">{section.title}</h3>
                <ul>
                  {section.lessons.map((l) => {
                    const current = l.id === lesson.id;
                    const complete = isDone(l);
                    return (
                      <li key={l.id}>
                        <button
                          type="button"
                          onClick={() => go(lessons.findIndex((x) => x.id === l.id))}
                          aria-current={current ? 'true' : undefined}
                          className={cn(
                            'flex h-16 w-full cursor-pointer items-center gap-3 border-l-[3px] px-4 text-left transition-colors lg:h-[83px] lg:gap-[15px] lg:px-[25px]',
                            current ? 'border-brand bg-[#2a1a0e]' : 'border-transparent hover:bg-[#1c1108]'
                          )}
                        >
                          <span
                            className={cn(
                              'flex h-8 w-8 shrink-0 items-center justify-center rounded-full lg:h-[34px] lg:w-[34px]',
                              complete ? 'bg-[#0d5c3a] text-[#7ee0c0]' : current ? 'bg-brand text-white' : 'bg-[#2a1a0e] text-[#4a3424]'
                            )}
                            aria-hidden="true"
                          >
                            {complete ? (
                              <Check className="h-4 w-4" strokeWidth={2.5} />
                            ) : l.locked ? (
                              <Lock className="h-3.5 w-3.5" />
                            ) : l.type === 'TEXT' ? (
                              <FileText className="h-3.5 w-3.5" />
                            ) : (
                              <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className={cn('block truncate text-[14px] leading-5 lg:text-[18px] lg:leading-6', complete ? 'text-[#5fd3b5]' : current ? 'font-semibold text-[#e8a33d]' : 'text-[#5d4a3a]')}>
                              {l.title}
                            </span>
                            <span className="block text-[12px] text-[#4a3a2c] lg:text-[14px]">
                              {l.duration}
                              {l.preview && ' · Free preview'}
                              <span className="sr-only">{complete ? ' — completed' : current ? ' — selected' : l.locked ? ' — locked' : ''}</span>
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </aside>
        </div>
      </div>
    </div>
  );
}
