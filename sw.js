/**
 * KEDIS — Service Worker v20260813-mobile
 *
 * Cache-first for static assets, network-first for API/navigation. The mobile
 * command center stores field records in IndexedDB and asks this worker for a
 * sync wake-up when Background Sync is available.
 */

const CACHE_NAME = 'kedis-v20260813-mobile';

// Map engine CDN assets (Mapbox GL JS) — precached so every map surface loads
// offline after first install (unpkg primary, jsDelivr fallback).
const MAPBOX_CDN_URLS = [
  'https://unpkg.com/mapbox-gl@3.7.0/dist/mapbox-gl.css',
  'https://unpkg.com/mapbox-gl@3.7.0/dist/mapbox-gl.js',
  'https://cdn.jsdelivr.net/npm/mapbox-gl@3.7.0/dist/mapbox-gl.css',
  'https://cdn.jsdelivr.net/npm/mapbox-gl@3.7.0/dist/mapbox-gl.js',
];

// Basemap tiles (Mapbox vector styles + Mapillary street-imagery coverage) are
// runtime-cached in their own bounded cache so previously viewed areas render
// offline. Tiles are immutable per URL, so cache-first reads are safe. The cap
// keeps storage in check on phones.
const TILE_CACHE_NAME = 'kedis-tiles-v2';
const TILE_MAX = 1500;

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/login.html',
  '/dashboard.html',
  '/mobile.html',
  ...MAPBOX_CDN_URLS,
  '/school.html',
  '/field-dashboard.html',
  '/management-cyberpunk.html',
  '/privacy.html',
  '/terms.html',
  // Prebuilt JS bundles (esbuild — replaces runtime Babel + raw JSX components)
  '/dist/kedis-dashboard.js',
  '/dist/kedis-school.js',
  '/dist/kedis-mgmt.js',
  '/dist/style.css',
  '/manifest.json',
  '/favicon.ico',
  '/assets/auth.js',
  '/assets/mobile-command.css',
  '/assets/mobile-command.js',
  '/components/predictive-engine.js',
  '/assets/map-config.js',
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
    // The installed PWA starts at /mobile.html?source=pwa. Preserve that
    // dedicated field experience offline instead of falling back to desktop
    // landing content when the query string is present.
    const fallback = url.pathname === '/mobile.html' ? '/mobile.html' : '/index.html';
    event.respondWith(networkFirstWithCache(event.request, fallback));
    return;
  }

  // Cross-origin CDN assets (Mapbox GL JS engine) are precached and served
  // cache-first so every map loads offline. Basemap + Mapillary tiles are
  // runtime-cached in a bounded cache so previously viewed areas work offline.
  // Everything else third-party passes through untouched.
  if (url.origin !== self.location.origin) {
    if (MAPBOX_CDN_URLS.includes(url.href)) {
      event.respondWith(cacheFirst(event.request));
    } else if (url.hostname === 'api.mapbox.com' || url.hostname.endsWith('.mapbox.com')) {
      // Mapbox vector tiles / style JSON / glyphs / sprites
      event.respondWith(tileFirst(event.request));
    } else if (url.hostname === 'tiles.mapillary.com') {
      // Mapillary street-imagery coverage tiles (mly1_public vector tiles)
      event.respondWith(tileFirst(event.request));
    }
    return;
  }

  // Same-origin requests (all remaining) — cache-first
  event.respondWith(cacheFirst(event.request));
});

async function managementWithSounds(request) {
  // POST/PUT/etc. must never touch the cache — return them untouched (VIA's
  // /api/via-text is a POST and Cache.put() rejects it).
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
    // PWA start URLs commonly include a source query string. The HTML shell is
    // safe to reuse regardless of that query, while API requests still retain
    // their exact cache key.
    const cached = await caches.match(request, request.mode === 'navigate' ? { ignoreSearch: true } : undefined);
    if (cached) return cached;
    if (fallbackUrl) {
      const fallback = await caches.match(fallbackUrl, { ignoreSearch: true });
      if (fallback) return fallback;
    }
    throw err;
  }
}

// Background Sync cannot read the authenticated IndexedDB queue directly (the
// queue is deliberately owned by the signed-in page), so it wakes open Godseye
// clients. The page then performs its normal authenticated retry and preserves
// failures/conflicts for the officer to review.
self.addEventListener('sync', event => {
  if (event.tag !== 'godseye-field-sync') return;
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    clients.forEach(client => client.postMessage({ type: 'GODSEYE_SYNC_REQUESTED' }));
  })());
});

// Server push is optional; when a KEDIS push sender is configured, installed
// Android PWAs receive the same compact action-oriented notification surface.
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (_) {
    try { data = { body: event.data && event.data.text() }; } catch (_) {}
  }
  const title = data.title || 'Godseye';
  const options = {
    body: data.body || 'There is a new KEDIS operational update.',
    icon: data.icon || '/assets/192.png',
    badge: data.badge || '/assets/192.png',
    tag: data.tag || 'godseye-update',
    renotify: false,
    data: { url: data.url || '/mobile.html', ...(data.data || {}) },
    actions: Array.isArray(data.actions) ? data.actions.slice(0, 2) : [],
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/mobile.html';
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = clients.find(client => new URL(client.url).origin === self.location.origin);
    if (existing) {
      await existing.focus();
      existing.postMessage({ type: 'GODSEYE_NOTIFICATION_OPEN', url });
      return;
    }
    await self.clients.openWindow(url);
  })());
});
