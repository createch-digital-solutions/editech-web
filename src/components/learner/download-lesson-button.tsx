'use client';

import Link from 'next/link';
import { CircleCheck, Download, Trash2, X } from 'lucide-react';
import { useLessonDownload } from '@/hooks/use-offline-downloads';
import { formatBytes } from '@/lib/offline/downloads';

const small = 'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold transition-colors disabled:cursor-wait disabled:opacity-60';

/**
 * "Download for offline" for one lesson in the player (enrolled learners). While downloading it shows how far
 * along it is and can be cancelled; once saved it links to Downloads and can be removed from this device.
 */
export function DownloadLessonButton({ lessonId, courseSlug }: { lessonId: string; courseSlug: string }) {
  const d = useLessonDownload(lessonId, courseSlug);
  if (!d.supported || d.checking) return null;

  if (d.downloading && d.progress) {
    const p = d.progress;
    const percent = p.bytesTotal ? Math.min(100, Math.round((p.bytesDone / p.bytesTotal) * 100)) : p.filesTotal ? Math.round((p.filesDone / p.filesTotal) * 100) : 0;
    return (
      <div className="flex flex-wrap items-center gap-3" aria-live="polite">
        <div className="min-w-[180px] flex-1">
          <p className="text-[13px] text-[#e8dccf]">
            Downloading… {percent}%
            {p.bytesDone > 0 && (
              <span className="text-[#8a7462]">
                {' '}
                · {formatBytes(p.bytesDone)}
                {p.bytesTotal ? ` of ${formatBytes(p.bytesTotal)}` : ''}
              </span>
            )}
          </p>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#2a1a0e]" role="progressbar" aria-label="Download progress" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-[linear-gradient(90deg,#c1440e,#d4920a)] transition-[width]" style={{ width: `${Math.max(percent, 3)}%` }} />
          </div>
        </div>
        <button type="button" onClick={d.cancel} className={`${small} border border-[#3a2a1a] text-[#e8dccf] hover:bg-[#22140a]`}>
          <X className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
          Cancel
        </button>
      </div>
    );
  }

  if (d.saved) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/downloads" className={`${small} bg-[#0d5c3a]/25 text-[#7fd3a8] hover:bg-[#0d5c3a]/40`}>
          <CircleCheck className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
          Downloaded{d.saved.bytes > 0 ? ` · ${formatBytes(d.saved.bytes)}` : ''}
        </Link>
        <button type="button" onClick={() => void d.remove()} aria-label="Remove download" title="Remove from this device" className={`${small} px-2 text-[#8a7462] hover:bg-[#22140a] hover:text-[#f08a6b]`}>
          <Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div>
      <button type="button" onClick={() => void d.start()} className={`${small} border border-[#3a2a1a] text-[#e8dccf] hover:border-[#e8a33d]/60 hover:bg-[#22140a]`}>
        <Download className="h-4 w-4 text-[#e8a33d]" strokeWidth={2.2} aria-hidden="true" />
        Download for offline
      </button>
      {d.error && (
        <p role="alert" className="mt-1.5 text-[13px] font-medium text-[#f08a6b]">
          {d.error}
        </p>
      )}
    </div>
  );
}
