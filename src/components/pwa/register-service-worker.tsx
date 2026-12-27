'use client';

import { useEffect } from 'react';

/**
 * Registers the service worker (public/sw.js) that plays downloaded lessons offline. Production builds only:
 * in development its saved copies of build files would go stale with every change.
 */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch((err) => console.warn('Service worker registration failed:', err));
  }, []);
  return null;
}
