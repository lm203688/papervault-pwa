/* PaperVault Service Worker — offline cache (app shell + lazy libs).
   Zero-outbound guarantee: this worker only caches same-origin app assets.
   No network requests to third-party servers are ever made by the app. */

const CACHE = 'papervault-v1';
const SHELL = [
  './',
  'index.html',
  'css/styles.css',
  'js/app.js',
  'js/state.js',
  'js/ocr.js',
  'js/license.js',
  'js/modes/imageToPdf.js',
  'js/modes/pdfToImages.js',
  'js/modes/searchablePdf.js',
  'js/modes/batch.js',
  'js/modes/ocrText.js',
  'manifest.webmanifest',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Cache-first for same-origin; fall back to network then cache.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match('index.html')))
  );
});
