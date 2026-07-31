/**
 * KEDIS — Service Worker v20260801d
 *
 * Cache-first for static assets, network-first for API.
 * On update: immediately takes over all clients (skipWaiting + claim).
 * The page checks for SW updates on load and auto-reloads on takeover.
 */

const CACHE_NAME = 'kedis-v20260801d';

// ── Static assets to pre-cache on install ─────────────────────
const PRECACHE_URLS = [
  // HTML
  '/',
  '/index.html',
  '/login.html',
  '/dashboard.html',
  '/school.html',
  '/field-dashboard.html',
  '/privacy.html',
  '/terms.html',

  // App JS entry points
  '/app.js',
  '/school-app.js',

  // Dashboard components
  '/components/Sidebar.js',
  '/components/Topbar.js',
  '/components/SpatialView.js',
  '/components/Legend.js',
  '/components/MapToolbar.js',
  '/components/ExportUtils.js',
  '/components/SchoolList.js',
  '/components/RightDrawer.js',
  '/components/KPIWidgets.js',
  '/components/AnalyticsView.js',
  '/components/HRView.js',
  '/components/InspectionsView.js',
  '/components/ReportsView.js',
  '/components/CRMView.js',
  '/components/AlertsView.js',
  '/components/UserManagementView.js',
  '/components/SettingsModal.js',

  // School-twin components
  '/components/SchoolTopbar.js',
  '/components/SchoolHero.js',
  '/components/SchoolAIAnalysis.js',
  '/components/SchoolWalkthrough.js',
  '/components/SchoolInfrastructure.js',
  '/components/SchoolTimeline.js',

  // Static assets
  '/dist/style.css',
  '/manifest.json',
  '/favicon.ico',
  '/assets/auth.js',
  '/assets/192.png',
  '/assets/512.png',
  '/assets/180.png',
  '/assets/auth-bg.jpg',
  '/assets/godseye-logo.jpg',
  '/assets/hero-bg.jpg',
  '/assets/icons/apple-touch-icon.png',
  '/assets/icons/icon-192x192.png',
  '/assets/icons/icon-512x512.png',
];

// ── CDN resources (cached on first fetch, served cache-first) ─
const CDN_ORIGINS = [
  'https://unpkg.com',
  'https://cdn.jsdelivr.net',
  'https://fonts.googleapis.com',
  'https://fonts.gstatic.com',
];

// ── Install ───────────────────────────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      // Pre-cache all static assets; individual failures don't block the install
      await Promise.allSettled(
        PRECACHE_URLS.map(url =>
          cache.add(url).catch(() => {
            // Silently skip assets that fail (e.g. dev-only files)
          })
        )
      );
      // Take over immediately so the update applies on next navigation
      self.skipWaiting();
    })()
  );
});

// ── Activate ──────────────────────────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      // Delete any caches that don't match the current version
      const names = await caches.keys();
      await Promise.all(
        names.filter(n => n !== CACHE_NAME).map(n => caches.delete(n))
      );
      // Claim all clients so this SW controls open pages immediately
      await self.clients.claim();
      // Notify all clients that a new version is active
      const clients = await self.clients.matchAll();
      clients.forEach(client =>
        client.postMessage({ type: 'SW_ACTIVATED', cache: CACHE_NAME })
      );
    })()
  );
});

// ── Fetch ─────────────────────────────────────────────────────
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // ── API calls: network-first with cache fallback ──
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(networkFirstWithCache(event.request));
    return;
  }

  // ── Navigation: network-first, fall back to cached /index.html ──
  if (event.request.mode === 'navigate') {
    event.respondWith(networkFirstWithCache(event.request, '/index.html'));
    return;
  }

  // ── CDN resources: cache-first ──
  if (CDN_ORIGINS.some(origin => url.origin.startsWith(origin))) {
    event.respondWith(cacheFirst(event.request));
    return;
  }

  // ── Static assets: cache-first ──
  if (url.origin === self.location.origin) {
    event.respondWith(cacheFirst(event.request));
    return;
  }

  // ── Everything else: network-only ──
  // (don't cache external resources we don't control)
});

// ── Cache-first (static assets & CDN) ────────────────────────
async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response && response.status === 200) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch (err) {
    // For navigation requests that weren't caught above
    if (request.mode === 'navigate') {
      const fallback = await caches.match('/index.html');
      if (fallback) return fallback;
    }
    // Return a minimal offline page for known HTML pages
    const url = new URL(request.url);
    if (url.pathname.endsWith('.html') || url.pathname === '/') {
      return new Response(
        `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline — KEDIS</title><style>body{background:#0a0f1a;color:#94a3b8;font-family:Inter,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:20px;text-align:center}div{max-width:400px}h1{color:#fff;font-size:1.3rem;margin-bottom:8px}p{font-size:0.85rem;line-height:1.5}</style></head><body><div><h1>You're offline</h1><p>KEDIS requires a network connection to load this page. Please check your connection and try again.</p></div></body></html>`,
        { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
      );
    }
    throw err;
  }
}

// ── Network-first (API & navigation) ─────────────────────────
async function networkFirstWithCache(request, fallbackUrl) {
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
    if (fallbackUrl) {
      const fallback = await caches.match(fallbackUrl);
      if (fallback) return fallback;
    }
    throw err;
  }
}
