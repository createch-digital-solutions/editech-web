/**
 * Offline lessons (SCRUM-65), from the API contract `api-contracts-offline-pwa.md` (editech-docs).
 * GET /learner/lessons/:lessonId/offline-manifest?quality=480p lists every file a lesson needs offline.
 */

export interface OfflineAsset {
  /** The URL the player will ask for; the file is stored in the Cache API under this key. */
  cacheKey: string;
  /** Where to fetch it now (may be a signed URL that expires). */
  downloadUrl: string;
}

export interface OfflineQuality {
  label: string;
  height: number;
  bandwidth: number;
}

export interface OfflineMaterial {
  id: string;
  title: string;
  fileName: string;
  mimeType: string;
  fileSize: number | null;
  url: string;
}

export interface OfflineManifest {
  lesson: {
    id: string;
    courseId: string;
    courseTitle: string;
    sectionId: string;
    sectionTitle: string;
    title: string;
    type: string;
    /** Lesson notes, HTML. */
    content: string | null;
    /** Seconds. */
    videoDuration: number | null;
    videoStatus: string | null;
  };
  video: {
    /** HLS: a playlist and its pieces; MP4: one file; NONE: no video (text or quiz lesson). */
    type: 'HLS' | 'MP4' | 'NONE';
    /** "480p", or "Original" for an MP4. */
    selectedQuality: string | null;
    availableQualities: OfflineQuality[];
    /** The single-quality playlist (or the MP4) to play offline; null without a video. */
    playbackUrl: string | null;
    assets: OfflineAsset[];
    assetUrls?: string[];
    /** Null when the size of an MP4 isn't known. */
    estimatedBytes: number | null;
  };
  materials: OfflineMaterial[];
  materialsEstimatedBytes: number;
  totalAssetsCount: number;
  /** Null when the video's size isn't known. */
  estimatedTotalBytes: number | null;
  generatedAt: string;
}

/** A downloaded lesson as saved on this device (IndexedDB): what the Downloads page lists and plays. */
export interface SavedLesson {
  lessonId: string;
  courseId: string;
  courseTitle: string;
  /** For "Open in the course" when back online. */
  courseSlug: string | null;
  sectionTitle: string;
  title: string;
  content: string | null;
  videoDuration: number | null;
  video: { type: OfflineManifest['video']['type']; playbackUrl: string | null; quality: string | null };
  materials: OfflineMaterial[];
  /** Bytes actually stored. */
  bytes: number;
  downloadedAt: string;
  /** Set when the learner marked it complete on this device (sent to the API with the rest of the progress). */
  completedAt?: string;
}

/**
 * Progress on a lesson that the API hasn't had yet (watched or finished while offline). One entry per lesson:
 * a later position replaces an earlier one, and a completion is never undone.
 */
export interface QueuedProgress {
  lessonId: string;
  /** Furthest position watched, in whole seconds. */
  watchTime?: number;
  completed?: boolean;
  updatedAt: string;
}

/** POST /learner/progress/sync: 1 to 50 events, applied in order. Each needs watchTime and/or completed: true. */
export interface ProgressSyncRequest {
  events: { lessonId: string; watchTime?: number; completed?: true }[];
}

export interface ProgressSyncResponse {
  syncedCount: number;
  failedCount: number;
  totalXpAwarded: number;
  newlyAwardedBadges: { id: string; name: string; description: string; iconUrl: string | null; triggerType: string; xpBonus: number; earnedAt: string }[];
  certificates: { id: string; certificateUid: string; courseTitle: string; issuedAt: string }[];
  results: (
    | { lessonId: string; synced: true; isCompleted: boolean; courseProgressPercentage: number; enrolmentStatus: string; xpAwarded: number }
    | { lessonId: string; synced: false; errorCode: string; message: string }
  )[];
}

/** What a sync brought in, for the "Progress synced" message. */
export interface SyncOutcome {
  synced: number;
  xp: number;
  badges: string[];
  certificates: { id: string; courseTitle: string }[];
}
