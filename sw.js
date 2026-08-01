/**
 * KEDIS — Service Worker v20260801x
 *
 * Cache-first for static assets, network-first for API/navigation.
 * The management shell receives the lightweight sound runtime without
 * changing its large inline dashboard bundle.
 */

const CACHE_NAME = 'kedis-v20260801x';

// Map CDN assets for the mobile dashboard's 2D map (Leaflet + markercluster)
// — precached so the map works offline after first install (unpkg primary,
// jsDelivr fallback).
const LEAFLET_CDN_URLS = [
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css',
  'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js',
  'https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.css',
  'https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js',
  'https://cdn.jsdelivr.net/npm/leaflet.markercluster@1.5.3/dist/MarkerCluster.css',
  'https://cdn.jsdelivr.net/npm/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js',
];

// Basemap tiles (CartoDB dark) are runtime-cached in their own bounded cache so
// previously viewed areas render offline. Tiles are immutable per URL, so a
// cache-first read is safe. The cap keeps storage in check on phones.
const TILE_CACHE_NAME = 'kedis-tiles-v1';
const TILE_MAX = 1500;

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/login.html',
  '/dashboard.html',
  '/mobile.html',
  ...LEAFLET_CDN_URLS,
  '/school.html',
  '/field-dashboard.html',
  '/privacy.html',
  '/terms.html',
  '/app.js',
  '/school-app.js',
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
  '/components/SchoolTopbar.js',
  '/components/SchoolHero.js',
  '/components/sharedHooks.js',
  '/components/SchoolSearch.js',
  '/components/ImmersiveHeader.js',
  '/components/FloatingMetrics.js',
  '/components/ActivityFeed.js',
  '/components/TranscriptionPanel.js',
  '/components/MapControls.js',
  '/components/SchoolPopup.js',
  '/components/MobileDrawer.js',
  '/components/ConstituencyCompare.js',
  '/components/SchoolAIAnalysis.js',
  '/components/SchoolWalkthrough.js',
  '/components/SchoolInfrastructure.js',
  '/components/SchoolTimeline.js',
  '/dist/style.css',
  '/manifest.json',
  '/favicon.ico',
  '/assets/auth.js',
  '/assets/kedis-sounds.js',
  '/assets/kedis-sound-runtime.js',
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

self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await Promise.allSettled(
        PRECACHE_URLS.map(url => cache.add(url).catch(() => {}))
      );
      self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      // Keep the bounded tile cache across SW upgrades — only drop stale app caches.
      await Promise.all(names.filter(n => n !== CACHE_NAME && n !== TILE_CACHE_NAME).map(n => caches.delete(n)));
      await self.clients.claim();
      const clients = await self.clients.matchAll();
      clients.forEach(client => client.postMessage({ type: 'SW_ACTIVATED', cache: CACHE_NAME }));
    })()
  );
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  if (url.pathname.startsWith('/api/')) {
    event.respondWith(networkFirstWithCache(event.request));
    return;
  }

  if (url.pathname === '/management-cyberpunk.html' && event.request.mode === 'navigate') {
    event.respondWith(managementWithSounds(event.request));
    return;
  }

  if (event.request.mode === 'navigate') {
    event.respondWith(networkFirstWithCache(event.request, '/index.html'));
    return;
  }

  // Cross-origin CDN assets (Leaflet for the mobile map) are precached and served
  // cache-first so the map loads offline. Basemap tiles are runtime-cached in a
  // bounded cache so previously viewed areas work offline too. Everything else
  // third-party passes through untouched.
  if (url.origin !== self.location.origin) {
    if (LEAFLET_CDN_URLS.includes(url.href)) {
      event.respondWith(cacheFirst(event.request));
    } else if (url.hostname.endsWith('.basemaps.cartocdn.com')) {
      // Leaflet requests tiles from {s}.basemaps.cartocdn.com (subdomains a-d)
      event.respondWith(tileFirst(event.request));
    }
    return;
  }

  // Same-origin requests (all remaining) — cache-first
  event.respondWith(cacheFirst(event.request));
});

async function managementWithSounds(request) {
  // POST/PUT/etc. must never touch the cache — return them untouched (VIA's
  // /api/gemini-token and /api/via-text are POSTs and Cache.put() rejects them).
  if (request.method !== 'GET') return fetch(request);
  let response;
  try {
    response = await fetch(request);
    if (request.method === 'GET' && response && response.status === 200) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
  } catch (_) {
    response = await caches.match(request);
  }

  if (!response) return new Response('KEDIS management interface unavailable', { status: 503 });

  try {
    const html = await response.text();
    const tag = '<script src="/assets/kedis-sound-runtime.js" defer></script>';
    const output = html.includes('/assets/kedis-sound-runtime.js')
      ? html
      : html.replace('</head>', `${tag}</head>`);
    const headers = new Headers(response.headers);
    headers.set('Content-Type', 'text/html; charset=utf-8');
    headers.delete('Content-Length');
    return new Response(output, {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  } catch (_) {
    return response;
  }
}

async function cacheFirst(request) {
  // Only GET/HEAD are cachable; bypass the whole cache path (incl. cache.match)
  // for POSTs so VIA API calls never trip 'Request method POST is unsupported'.
  if (request.method !== 'GET' && request.method !== 'HEAD') return fetch(request);
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (request.method === 'GET' && response && response.status === 200) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch (err) {
    if (request.mode === 'navigate') {
      const fallback = await caches.match('/index.html');
      if (fallback) return fallback;
    }
    const url = new URL(request.url);
    if (url.pathname.endsWith('.html') || url.pathname === '/') {
      return new Response(
        `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline — KEDIS</title><style>body{background:#0a0f1a;color:#94a3b8;font-family:Inter,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:20px;text-align:center}div{max-width:400px}h1{color:#fff;font-size:1.3rem;margin-bottom:8px}p{font-size:0.85rem;line-height:1.5}</style></head><body><div><h1>You're offline</h1><p>KEDIS requires a network connection to load this page. Please check your connection.</p></div></body></html>`,
        { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
      );
    }
    throw err;
  }
}

async function tileFirst(request) {
  const cache = await caches.open(TILE_CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  // Accept CORS and opaque responses (status 0) — CartoDB may serve either.
  if (response && (response.ok || response.type === 'opaque')) {
    const keys = await cache.keys();
    if (keys.length >= TILE_MAX) {
      // Evict the oldest entries to keep the cache under the cap.
      const excess = keys.length - TILE_MAX + 1;
      await Promise.all(keys.slice(0, excess).map(k => cache.delete(k)));
    }
    // Never let a cache failure (e.g. storage quota) break an already-fetched tile.
    cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

async function networkFirstWithCache(request, fallbackUrl) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return fetch(request);
  try {
    const response = await fetch(request);
    if (request.method === 'GET' && response && response.status === 200) {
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
