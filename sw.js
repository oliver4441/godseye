/**
 * KEDIS — Service Worker v20260801e
 *
 * Cache-first for static assets, network-first for API/navigation.
 * The management shell receives the lightweight sound runtime without
 * changing its large inline dashboard bundle.
 */

const CACHE_NAME = 'kedis-v20260801o';

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/login.html',
  '/dashboard.html',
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
      await Promise.all(names.filter(n => n !== CACHE_NAME).map(n => caches.delete(n)));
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

  if (url.origin === self.location.origin) {
    event.respondWith(cacheFirst(event.request));
  }
});

async function managementWithSounds(request) {
  let response;
  try {
    response = await fetch(request);
    if (response && response.status === 200) {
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
