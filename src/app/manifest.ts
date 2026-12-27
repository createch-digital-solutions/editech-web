import type { MetadataRoute } from 'next';

/** Lets learners install Createch as an app (SCRUM-65); it opens on their dashboard, or on Downloads when offline. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Createch Elevate',
    short_name: 'Createch',
    description: 'AI-powered learning marketplace. Download lessons and learn offline.',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#fbf6ef',
    theme_color: '#1c0e04',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
