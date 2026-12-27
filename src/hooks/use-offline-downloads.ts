'use client';

import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { downloadErrorText, downloadLesson, removeDownload, type DownloadProgress } from '@/lib/offline/downloads';
import { offlineStore, offlineSupported } from '@/lib/offline/store';

const root = ['offline'] as const;
const listKey = [...root, 'lessons'] as const;
const lessonKey = (lessonId: string) => [...root, 'lesson', lessonId] as const;

/** The lessons downloaded on this device. Read from IndexedDB, so it works offline ("always", not paused). */
export function useSavedLessons() {
  return useQuery({
    queryKey: listKey,
    queryFn: async () => (offlineSupported() ? (await offlineStore.list()).sort((a, b) => b.downloadedAt.localeCompare(a.downloadedAt)) : []),
    networkMode: 'always',
    staleTime: Infinity,
  });
}

/**
 * One lesson's download: whether it's saved on this device, and start / cancel / remove.
 * `progress` is set while downloading; `error` says in plain words why the last try failed.
 */
export function useLessonDownload(lessonId: string, courseSlug: string | null) {
  const queryClient = useQueryClient();
  const saved = useQuery({
    queryKey: lessonKey(lessonId),
    queryFn: async () => (offlineSupported() ? ((await offlineStore.get(lessonId)) ?? null) : null),
    networkMode: 'always',
    staleTime: Infinity,
    enabled: !!lessonId,
  });
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [error, setError] = useState('');
  const abort = useRef<AbortController | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: root });

  async function start() {
    setError('');
    abort.current = new AbortController();
    setProgress({ filesDone: 0, filesTotal: 0, bytesDone: 0, bytesTotal: null });
    try {
      await downloadLesson({ lessonId, courseSlug, onProgress: setProgress, signal: abort.current.signal });
    } catch (err) {
      setError(downloadErrorText(err));
    } finally {
      abort.current = null;
      setProgress(null);
      await refresh();
    }
  }

  function cancel() {
    abort.current?.abort();
  }

  async function remove() {
    setError('');
    await removeDownload(lessonId);
    await refresh();
  }

  return {
    supported: offlineSupported(),
    saved: saved.data ?? null,
    checking: saved.isPending,
    downloading: progress !== null,
    progress,
    error,
    start,
    cancel,
    remove,
  };
}

/** Removes a downloaded lesson from this device (Downloads page). */
export function useRemoveDownload() {
  const queryClient = useQueryClient();
  return async (lessonId: string) => {
    await removeDownload(lessonId);
    await queryClient.invalidateQueries({ queryKey: root });
  };
}
