import type { Metadata } from 'next';
import { DownloadsView } from './downloads-view';

export const metadata: Metadata = { title: 'Downloads — Createch Elevate' };

/**
 * /downloads — lessons downloaded on this device for offline viewing (SCRUM-65). It sits outside the learner area's
 * account check (which needs the internet) because everything on it comes from the device itself.
 */
export default function DownloadsPage() {
  return <DownloadsView />;
}
