/*
 * Createch service worker (SCRUM-65: download lessons for offline viewing).
 *
 * - Downloaded lesson files live in Cache API buckets named `editech-offline-lesson-<lessonId>` (written by
 *   src/lib/offline/downloads.ts). Requests for those files are answered from the device, so a lesson plays
 *   with no internet. Only files that were downloaded are answered here; everything else goes to the network
 *   untouched, so normal playback is not affected.
 * - An MP4 is answered in parts when the player asks for a byte range (206), so seeking works offline.
 * - The Downloads page (/downloads) and the scripts, images and fonts it loads are kept in `editech-shell-v1`, so it
 *   opens offline.
 *   Opening any other page while offline goes to the Downloads page instead.
 */

const SHELL = 'editech-shell-v1';
const LESSON_PREFIX = 'editech-offline-lesson-';
const OFFLINE_PAGE = '/downloads';

/** URLs (without query) of every downloaded file; null until first loaded. */
let index = null;

const strip = (url) => {
  const u = new URL(url);
  return u.origin + u.pathname;
};

async function loadIndex() {
  const next = new Set();
  for (const name of await caches.keys()) {
    if (!name.startsWith(LESSON_PREFIX)) continue;
    const cache = await caches.open(name);
    for (const req of await cache.keys()) next.add(strip(req.url));
  }
  index = next;
  return index;
}

async function fromLessons(url) {
  for (const name of await caches.keys()) {
    if (!name.startsWith(LESSON_PREFIX)) continue;
    const hit = await (await caches.open(name)).match(url, { ignoreSearch: true, ignoreVary: true });
    if (hit) return hit;
  }
  return null;
}

/** Answers a byte-range request from a whole cached file (needed to seek in an MP4 offline). */
async function withRange(request, response) {
  const range = request.headers.get('range');
  const m = range && /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!m) return response;
  const blob = await response.blob();
  const size = blob.size;
  const start = m[1] === '' ? Math.max(0, size - Number(m[2])) : Number(m[1]);
  const end = m[1] !== '' && m[2] !== '' ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': response.headers.get('content-type') || 'video/mp4',
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

async function lessonFile(request) {
  const hit = await fromLessons(request.url);
  return hit ? withRange(request, hit) : fetch(request);
}

/** The Downloads page: from the network when online (and kept), otherwise the kept copy. */
async function page(request) {
  try {
    const res = await fetch(request);
    if (res.ok && !res.redirected && new URL(request.url).pathname.startsWith(OFFLINE_PAGE)) {
      await (await caches.open(SHELL)).put(OFFLINE_PAGE, res.clone());
    }
    return res;
  } catch (err) {
    const kept = await (await caches.open(SHELL)).match(OFFLINE_PAGE);
    if (!kept) throw err;
    // Offline on another page: go to the Downloads page (its own address, so the app routes it normally).
    return new URL(request.url).pathname.startsWith(OFFLINE_PAGE) ? kept : Response.redirect(OFFLINE_PAGE, 302);
  }
}

/** True when the request comes from the Downloads page (only its files are kept, so the shell stays small). */
async function fromDownloadsPage(event) {
  const client = event.clientId ? await self.clients.get(event.clientId) : null;
  return !!client && new URL(client.url).pathname.startsWith(OFFLINE_PAGE);
}

/** Next.js build files never change once built: kept ones are used first; files the Downloads page loads are kept. */
async function staticFile(event) {
  const shell = await caches.open(SHELL);
  const kept = await shell.match(event.request);
  if (kept) return kept;
  const res = await fetch(event.request);
  if (res.ok && (await fromDownloadsPage(event))) await shell.put(event.request, res.clone());
  return res;
}

/** Images and fonts (e.g. the logo): from the network when online, the copy kept from the Downloads page when not. */
async function assetFile(event) {
  try {
    const res = await fetch(event.request);
    if (res.ok && (await fromDownloadsPage(event))) await (await caches.open(SHELL)).put(event.request, res.clone());
    return res;
  } catch (err) {
    const kept = await (await caches.open(SHELL)).match(event.request);
    if (kept) return kept;
    throw err;
  }
}

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Drop shells from older versions of this worker (never the downloaded lessons).
      for (const name of await caches.keys()) if (name.startsWith('editech-shell-') && name !== SHELL) await caches.delete(name);
      await loadIndex();
      await self.clients.claim();
    })()
  );
});

// The app says when a lesson was downloaded or removed.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'offline-lessons-changed') event.waitUntil(loadIndex());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin !== self.location.origin) {
    // A downloaded lesson file (e.g. a video piece on R2).
    if (index === null) {
      // The worker was just restarted: check the caches before deciding.
      event.respondWith(loadIndex().then((idx) => (idx.has(strip(req.url)) ? lessonFile(req) : fetch(req))));
    } else if (index.has(strip(req.url))) {
      event.respondWith(lessonFile(req));
    }
    return;
  }

  if (req.mode === 'navigate') {
    event.respondWith(page(req));
    return;
  }

  if (url.pathname.startsWith('/_next/static/')) event.respondWith(staticFile(event));
  else if (url.pathname.startsWith('/_next/image') || req.destination === 'image' || req.destination === 'font') event.respondWith(assetFile(event));
});
