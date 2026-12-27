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
}
