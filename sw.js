/**
 * KEDIS — Service Worker
 * Cache-first for static assets, network-first for API calls.
 * Offline fallback for navigation requests.
 */

const CACHE_NAME = 'kedis-v1';

// Assets to pre-cache on install
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/login.html',
  '/dashboard.html',
  '/school.html',
  '/field-dashboard.html',
  '/privacy.html',
  '/terms.html',
  '/manifest.json',
  '/favicon.ico',
  '/assets/auth.js',
  '/assets/icons/icon-192x192.png',
  '/assets/icons/icon-512x512.png',
  '/assets/icons/apple-touch-icon.png',
  '/dist/style.css',
];

// CDN resources (will be cached on first use)
const CDN_CACHE = [
  'https://unpkg.com/lucide-static@0.516.0/font/lucide.css',
  'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=Playfair+Display:wght@600;700;800;900&display=swap',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://unpkg.com/react@18/umd/react.production.min.js',
  'https://unpkg.com/react-dom@18/umd/react-dom.production.min.js',
  'https://unpkg.com/@babel/standalone/babel.min.js',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.9/dist/chart.umd.min.js',
];

// ── Install: pre-cache core assets ───────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(PRECACHE_URLS).catch(err => {
        console.warn('[SW] Pre-cache partial failure:', err);
      });
    })
  );
  self.skipWaiting();
});

// ── Activate: clean old caches ────────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(names => {
      return Promise.all(
        names.filter(n => n !== CACHE_NAME).map(n => caches.delete(n))
      );
    })
  );
  self.clients.claim();
});

// ── Fetch: strategy per resource type ────────────────────────
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // ── API calls: network-first ──
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(networkFirst(event.request));
    return;
  }

  // ── Navigation: network-first with offline fallback ──
  if (event.request.mode === 'navigate') {
    event.respondWith(networkFirst(event.request, '/'));
    return;
  }

  // ── CDN resources: cache-first ──
  if (url.origin !== self.location.origin) {
    event.respondWith(cacheFirst(event.request));
    return;
  }

  // ── Static assets: cache-first ──
  event.respondWith(cacheFirst(event.request));
});

// ── Cache-first: serve from cache, update in background ──────
async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) {
    // Update cache in background for next time
    fetch(request).then(response => {
      if (response && response.status === 200) {
        caches.open(CACHE_NAME).then(cache => cache.put(request, response));
      }
    }).catch(() => {});
    return cached;
  }

  try {
    const response = await fetch(request);
    if (response && response.status === 200) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch (err) {
    // For navigation, return the cached index
    if (request.mode === 'navigate') {
      return caches.match('/');
    }
    throw err;
  }
}

// ── Network-first: try network, fall back to cache ───────────
async function networkFirst(request, fallbackUrl) {
  try {
    const response = await fetch(request);
    if (response && response.status === 200) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch (err) {
    const cached = await caches.match(request);
    if (cached) return cached;
    if (fallbackUrl) return caches.match(fallbackUrl);
    throw err;
  }
}
