/*
 * Godseye Field Mobile Command Center
 * --------------------------------------------------------------------------
 * A purpose-built Android/PWA interaction model. It deliberately shares the
 * existing KEDIS APIs, sessions, permissions and assessment workflow instead
 * of duplicating any business logic in a separate mobile backend.
 *
 * Offline data is held in IndexedDB. A queued inspection is never removed
 * until the server acknowledges it; HTTP 409 responses are retained as an
 * explicit conflict for the officer to resolve.
 */
(function () {
  'use strict';

  const root = document.getElementById('mobileApp');
  if (!root) return;

  const API = window.KEDIS_API_BASE || '';
  const DB_NAME = 'godseye-field-mobile-v2';
  const DB_VERSION = 1;
  const STORES = { meta: 'meta', queue: 'queue', evidence: 'evidence', packs: 'packs' };
  const QUALITY_OPTIONS = ['auto', 'high', 'balanced', 'battery'];
  const LAYER_DEFAULTS = {
    schools: true,
    infrastructure: false,
    risk: true,
    fieldAgents: true,
    roads: false,
    population: false,
    satellite: false,
    predictions: false,
    inspections: false,
  };
  const EVIDENCE_TYPES = ['Infrastructure', 'Classroom', 'Water', 'Sanitation', 'Accessibility', 'Safety', 'Electricity', 'Equipment', 'Environment', 'Other'];

  const runtime = {
    db: null,
    dbFailed: false,
    map: null,
    mapReady: false,
    mapLoading: false,
    mapboxPromise: null,
    mapRestore: null,
    mapLayers: {},
    layerData: {},
    locationWatch: null,
    toastTimer: null,
    searchTimer: null,
    syncAbort: false,
    historyReady: false,
  };

  const app = {
    ready: false,
    loading: true,
    error: null,
    user: null,
    role: null,
    online: navigator.onLine,
    connection: connectionInfo(),
    device: detectCapabilities(),
    qualityPreference: getStored('godseye-mobile-quality', 'auto'),
    activeTab: 'map',
    mapFilter: 'all',
    mapRadiusKm: null,
    mapView: { center: [35.20, -0.38], zoom: 9.5 },
    layers: { ...LAYER_DEFAULTS, ...readJson('godseye-mobile-layers', {}) },
    schools: [],
    constituencies: [],
    inspections: [],
    fetchedAt: null,
    stale: false,
    location: null,
    queue: [],
    packs: [],
    syncing: false,
    syncProgress: 0,
    overlay: null,
    selectedSchool: null,
    searchQuery: '',
    searchScope: 'all',
    viaMessages: [],
    viaBusy: false,
    wizard: null,
    predictions: null,
    notificationPreference: readJson('godseye-mobile-notifications', { enabled: false, nearby: false, assignments: true, sync: true }),
  };

  /* ---------------------------------------------------------------------- */
  /* Icons                                                                  */
  /* ---------------------------------------------------------------------- */
  const paths = {
    map: '<path d="m9 18-6-3V5l6 3 6-3 6 3v10l-6-3z"/><path d="M9 8v10M15 5v10"/>',
    tasks: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM8 12l2 2 4-4M8 17h7"/>',
    via: '<path d="M12 3a8 8 0 0 0-8 8v2a8 8 0 0 0 8 8h1l4 0a3 3 0 0 0 3-3v-5a10 10 0 0 0-8-10Z"/><path d="M8.5 13h.01M12 13h.01M15.5 13h.01"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
    more: '<circle cx="5" cy="12" r="1.25"/><circle cx="12" cy="12" r="1.25"/><circle cx="19" cy="12" r="1.25"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.2 4.2"/>',
    locate: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    pin: '<path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    refresh: '<path d="M20 11a8 8 0 1 0 1 5.5"/><path d="M20 4v7h-7"/>',
    warning: '<path d="m10.3 3.3-8.1 14A2 2 0 0 0 3.9 20h16.2a2 2 0 0 0 1.7-2.7l-8.1-14a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
    check: '<path d="m5 12 4.2 4L19 6.5"/>',
    camera: '<path d="M4 7h3l1.4-2h7.2L17 7h3v12H4z"/><circle cx="12" cy="13" r="3.5"/>',
    microphone: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/>',
    send: '<path d="m21 3-7.2 18-3.3-7.7L3 10.2z"/><path d="m10.5 13.5 4-4"/>',
    sync: '<path d="M20 7h-5V2M4 17h5v5M20 7a8 8 0 0 0-13.5-2M4 17a8 8 0 0 0 13.5 2"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
    battery: '<rect x="3" y="7" width="17" height="10" rx="2"/><path d="M21 10v4M7 10v4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.1 2.1-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5v.2h-3v-.2a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1-2.1-2.1.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H5v-3h.2a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1L8.4 6l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.5V4.7h3v.2a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1 2.1 2.1-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1h.2v3h-.2a1.7 1.7 0 0 0-1.5 1Z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    report: '<path d="M6 3h9l3 3v15H6z"/><path d="M15 3v4h4M9 12h6M9 16h6"/>',
    chart: '<path d="M4 19V5M4 19h17M8 16v-5M13 16V7M18 16v-9"/>',
    navigation: '<path d="m20 4-6.4 16-3.1-7.5L3 9.4z"/><path d="m10.5 12 3.5-3.5"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
    wifiOff: '<path d="M2 2l20 20M4.9 8.2A12 12 0 0 1 20 9M2 12c1.1-1.2 2.4-2.2 3.8-3M6 16c.8-.8 1.8-1.3 3-1.5M12 20h.01"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
    building: '<path d="M4 21V5l8-3 8 3v16M9 21v-5h6v5M7 8h2M15 8h2M7 12h2M15 12h2"/>',
    route: '<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h3a3 3 0 0 0 3-3v-3a3 3 0 0 1 3-3"/>',
    offline: '<path d="M4 4h16v16H4z"/><path d="M8 8h8M8 12h5M8 16h3"/>',
    shield: '<path d="M12 3 20 6v5c0 5-3.5 8.3-8 10-4.5-1.7-8-5-8-10V6z"/><path d="m8.5 12 2.2 2.2 4.8-5"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>',
    eye: '<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.5"/>',
    calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 11v6M14 11v6"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M17 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    arrowLeft: '<path d="m14 6-6 6 6 6"/>',
    star: '<path d="m12 3 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
  };

  function icon(name, cls) {
    const body = paths[name] || paths.info;
    return '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  }

  /* ---------------------------------------------------------------------- */
  /* Basic helpers                                                           */
  /* ---------------------------------------------------------------------- */
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function attr(value) { return esc(value).replace(/`/g, '&#96;'); }
  function n(value, fallback) {
    const x = Number(value);
    return Number.isFinite(x) ? x : (fallback == null ? 0 : fallback);
  }
  function getStored(key, fallback) {
    try { return localStorage.getItem(key) || fallback; } catch (_) { return fallback; }
  }
  function setStored(key, value) { try { localStorage.setItem(key, value); } catch (_) {} }
  function readJson(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (_) { return fallback; }
  }
  function writeJson(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {} }
  function apiHeaders(extra) {
    return Object.assign({}, window.kedisAuthHeaders ? window.kedisAuthHeaders() : {}, extra || {});
  }
  function formatNum(value) { return n(value).toLocaleString(); }
  function shortName(name) {
    const bits = String(name || '').trim().split(/\s+/).filter(Boolean);
    return bits.slice(0, 2).map(function (x) { return x[0]; }).join('').toUpperCase() || 'GO';
  }
  function connectionInfo() {
    const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    return {
      type: c && c.effectiveType ? c.effectiveType : '',
      saveData: !!(c && c.saveData),
      downlink: c && Number.isFinite(c.downlink) ? c.downlink : null,
    };
  }
  function detectCapabilities() {
    let webgl = false;
    try {
      const canvas = document.createElement('canvas');
      webgl = !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
    } catch (_) {}
    const motion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const memory = Number(navigator.deviceMemory || 0) || null;
    const cores = Number(navigator.hardwareConcurrency || 0) || null;
    const screenClass = Math.max(window.innerWidth || 0, window.innerHeight || 0) >= 900 ? 'large phone' : 'phone';
    return { webgl, reducedMotion: motion, memory, cores, screenClass };
  }
  function effectiveQuality() {
    const p = QUALITY_OPTIONS.includes(app.qualityPreference) ? app.qualityPreference : 'auto';
    if (p !== 'auto') return p;
    const d = app.device;
    const c = app.connection;
    if (c.saveData || /(^|-)2g/.test(c.type || '') || d.reducedMotion || !d.webgl || (d.memory && d.memory <= 2)) return 'battery';
    if (d.memory != null && d.memory >= 6 && d.cores != null && d.cores >= 6 && !d.reducedMotion && /(4g|5g|wifi)/.test((c.type || '4g').toLowerCase())) return 'high';
    return 'balanced';
  }
  function qualityLabel(mode) {
    return { auto: 'Auto', high: 'High', balanced: 'Balanced', battery: 'Battery saver' }[mode] || 'Auto';
  }
  function healthMeta(value) {
    const key = String(value || 'warning').toLowerCase();
    if (key === 'critical') return { key, label: 'High risk', color: '#ff7777', short: 'Critical' };
    if (key === 'good') return { key, label: 'Stable', color: '#4bd89d', short: 'Good' };
    return { key: 'warning', label: 'Needs attention', color: '#ffc45b', short: 'Warning' };
  }
  function priorityFor(school, task) {
    const overdue = !!(task && task.scheduledAt && new Date(task.scheduledAt).getTime() < Date.now());
    if (overdue || school && school.health === 'critical') return 'critical';
    if (school && school.health === 'warning') return 'warning';
    return 'good';
  }
  function distanceKm(a, b) {
    if (!a || !b || !Number.isFinite(Number(a.lat)) || !Number.isFinite(Number(a.lng)) || !Number.isFinite(Number(b.lat)) || !Number.isFinite(Number(b.lng))) return null;
    const rad = Math.PI / 180;
    const lat1 = Number(a.lat) * rad;
    const lat2 = Number(b.lat) * rad;
    const dLat = (Number(b.lat) - Number(a.lat)) * rad;
    const dLng = (Number(b.lng) - Number(a.lng)) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  }
  function distanceLabel(km) {
    if (km == null || !Number.isFinite(km)) return 'Distance unavailable';
    if (km < 1) return Math.max(1, Math.round(km * 1000)) + ' m';
    return km.toFixed(km < 10 ? 1 : 0) + ' km';
  }
  function dateLabel(input) {
    if (!input) return 'No deadline';
    const date = new Date(input);
    if (Number.isNaN(date.getTime())) return 'No deadline';
    const today = new Date();
    const diff = Math.floor((new Date(date.getFullYear(), date.getMonth(), date.getDate()) - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000);
    if (diff < 0) return Math.abs(diff) + 'd overdue';
    if (diff === 0) return 'Due today';
    if (diff === 1) return 'Due tomorrow';
    return 'Due ' + date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }
  function todayKey() { return new Date().toISOString().slice(0, 10); }
  function schoolById(id) { return app.schools.find(function (s) { return String(s.id) === String(id); }) || null; }
  function currentLocationPoint() { return app.location && Number.isFinite(app.location.lat) ? { lat: app.location.lat, lng: app.location.lng } : null; }
  function mapSchools() {
    const location = currentLocationPoint();
    return app.schools.filter(function (s) {
      if (!Number.isFinite(Number(s.lat)) || !Number.isFinite(Number(s.lng))) return false;
      if (app.mapFilter !== 'all' && s.health !== app.mapFilter) return false;
      if (app.mapRadiusKm != null && location) {
        const distance = distanceKm(location, s);
        if (distance == null || distance > app.mapRadiusKm) return false;
      }
      return true;
    });
  }
  function schoolWarnings(school) {
    const warnings = [];
    if (!school) return warnings;
    if (school.health === 'critical') warnings.push({ level: 'critical', text: 'Critical risk classification in the KEDIS registry.' });
    else if (school.health === 'warning') warnings.push({ level: 'warning', text: 'This school needs an operational review.' });
    const cls = school.facilities && school.facilities.classrooms;
    const wash = school.facilities && school.facilities.washrooms;
    if (cls && cls.water_source && String(cls.water_source).toLowerCase() !== 'unknown') warnings.push({ level: cls.rating === 'critical' ? 'critical' : 'warning', text: 'Water source recorded: ' + cls.water_source + '.' });
    if (wash && wash.rating === 'critical') warnings.push({ level: 'critical', text: 'Sanitation condition is marked critical.' });
    const task = tasks().find(function (x) { return String(x.schoolId) === String(school.id); });
    if (task && task.scheduledAt) warnings.push({ level: priorityFor(school, task), text: dateLabel(task.scheduledAt) + ' inspection assignment.' });
    if (!warnings.length) warnings.push({ level: 'warning', text: 'Review current field evidence before confirming status.' });
    return warnings.slice(0, 3);
  }

  /* ---------------------------------------------------------------------- */
  /* IndexedDB                                                              */
  /* ---------------------------------------------------------------------- */
  function openDb() {
    if (runtime.db) return Promise.resolve(runtime.db);
    if (runtime.dbFailed || !('indexedDB' in window)) return Promise.resolve(null);
    return new Promise(function (resolve) {
      let request;
      try { request = indexedDB.open(DB_NAME, DB_VERSION); } catch (_) { runtime.dbFailed = true; resolve(null); return; }
      request.onupgradeneeded = function () {
        const db = request.result;
        Object.keys(STORES).forEach(function (key) {
          if (!db.objectStoreNames.contains(STORES[key])) db.createObjectStore(STORES[key], { keyPath: 'id' });
        });
      };
      request.onsuccess = function () { runtime.db = request.result; resolve(runtime.db); };
      request.onerror = function () { runtime.dbFailed = true; resolve(null); };
      request.onblocked = function () { runtime.dbFailed = true; resolve(null); };
    });
  }
  async function idbGet(store, id) {
    const db = await openDb();
    if (!db) return null;
    return new Promise(function (resolve) {
      try {
        const r = db.transaction(store, 'readonly').objectStore(store).get(id);
        r.onsuccess = function () { resolve(r.result || null); };
        r.onerror = function () { resolve(null); };
      } catch (_) { resolve(null); }
    });
  }
  async function idbGetAll(store) {
    const db = await openDb();
    if (!db) return [];
    return new Promise(function (resolve) {
      try {
        const r = db.transaction(store, 'readonly').objectStore(store).getAll();
        r.onsuccess = function () { resolve(r.result || []); };
        r.onerror = function () { resolve([]); };
      } catch (_) { resolve([]); }
    });
  }
  async function idbPut(store, value) {
    const db = await openDb();
    if (!db) return false;
    return new Promise(function (resolve) {
      try {
        const r = db.transaction(store, 'readwrite').objectStore(store).put(value);
        r.onsuccess = function () { resolve(true); };
        r.onerror = function () { resolve(false); };
      } catch (_) { resolve(false); }
    });
  }
  async function idbDelete(store, id) {
    const db = await openDb();
    if (!db) return false;
    return new Promise(function (resolve) {
      try {
        const r = db.transaction(store, 'readwrite').objectStore(store).delete(id);
        r.onsuccess = function () { resolve(true); };
        r.onerror = function () { resolve(false); };
      } catch (_) { resolve(false); }
    });
  }
  async function saveMeta(id, value) { return idbPut(STORES.meta, { id: id, value: value, savedAt: Date.now() }); }
  async function loadMeta(id) { const item = await idbGet(STORES.meta, id); return item && item.value; }

  /* ---------------------------------------------------------------------- */
  /* Data loading                                                            */
  /* ---------------------------------------------------------------------- */
  async function fetchJson(path, options) {
    const res = await fetch(API + path, Object.assign({ credentials: 'include', headers: apiHeaders() }, options || {}));
    let data = null;
    try { data = await res.json(); } catch (_) {}
    if (!res.ok) {
      const error = new Error((data && data.error) || ('Request failed (' + res.status + ')'));
      error.status = res.status;
      error.data = data;
      throw error;
    }
    return data;
  }
  async function hydrateOfflineSnapshot() {
    const snapshot = await loadMeta('snapshot');
    if (snapshot && Array.isArray(snapshot.schools)) {
      app.schools = snapshot.schools;
      app.constituencies = snapshot.constituencies || [];
      app.inspections = snapshot.inspections || [];
      app.fetchedAt = snapshot.fetchedAt || null;
      app.stale = true;
    }
    app.queue = (await idbGetAll(STORES.queue)).sort(function (a, b) { return Number(a.createdAt || 0) - Number(b.createdAt || 0); });
    app.packs = (await idbGetAll(STORES.packs)).sort(function (a, b) { return Number(b.savedAt || 0) - Number(a.savedAt || 0); });
  }
  async function refreshData(options) {
    const quiet = options && options.quiet;
    if (!app.online) {
      if (!quiet) showToast('You are offline. Showing records saved on this device.', 'warning');
      return false;
    }
    try {
      const schoolRequest = fetchJson('/api/schools?view=map&limit=5000');
      const inspectionRequest = fetchJson('/api/inspections?limit=500').catch(function () { return { inspections: [] }; });
      const results = await Promise.all([schoolRequest, inspectionRequest]);
      const schoolPayload = results[0] || {};
      const inspectionPayload = results[1] || {};
      app.schools = Array.isArray(schoolPayload.schools) ? schoolPayload.schools : [];
      app.constituencies = Array.isArray(schoolPayload.constituencies) ? schoolPayload.constituencies : [];
      app.inspections = Array.isArray(inspectionPayload.inspections) ? inspectionPayload.inspections : [];
      app.fetchedAt = schoolPayload.fetchedAt || new Date().toISOString();
      app.stale = false;
      await saveMeta('snapshot', { schools: app.schools, constituencies: app.constituencies, inspections: app.inspections, fetchedAt: app.fetchedAt });
      return true;
    } catch (error) {
      app.stale = true;
      if (!quiet) showToast(error.message || 'Could not refresh data. Local records remain available.', 'warning');
      return false;
    }
  }
  async function loadSchoolDetail(id) {
    const existing = schoolById(id);
    if (!app.online) return existing;
    try {
      const data = await fetchJson('/api/schools?id=' + encodeURIComponent(id) + '&limit=1');
      const detail = data && data.schools && data.schools[0];
      if (detail) {
        const i = app.schools.findIndex(function (s) { return String(s.id) === String(detail.id); });
        if (i >= 0) app.schools[i] = Object.assign({}, app.schools[i], detail);
        else app.schools.push(detail);
        await saveMeta('snapshot', { schools: app.schools, constituencies: app.constituencies, inspections: app.inspections, fetchedAt: app.fetchedAt });
        return schoolById(id);
      }
    } catch (_) {}
    return existing;
  }

  /* ---------------------------------------------------------------------- */
  /* Derivations                                                             */
  /* ---------------------------------------------------------------------- */
  function tasks() {
    const location = currentLocationPoint();
    return app.inspections
      .filter(function (item) { return item && (item.status === 'planned' || item.status === 'in_progress' || item.status === 'rescheduled'); })
      .map(function (item) {
        const school = schoolById(item.schoolId);
        const distance = school && location ? distanceKm(location, school) : null;
        const priority = priorityFor(school, item);
        return Object.assign({}, item, { school: school, distance: distance, priority: priority });
      })
      .filter(function (item) { return !!item.school; })
      .sort(function (a, b) {
        const rank = { critical: 0, warning: 1, good: 2 };
        const r = rank[a.priority] - rank[b.priority];
        if (r) return r;
        const ad = a.distance == null ? Infinity : a.distance;
        const bd = b.distance == null ? Infinity : b.distance;
        if (ad !== bd) return ad - bd;
        return new Date(a.scheduledAt || 0).getTime() - new Date(b.scheduledAt || 0).getTime();
      });
  }
  function nearbySchools(limit, health) {
    const loc = currentLocationPoint();
    if (!loc) return [];
    return app.schools
      .filter(function (school) { return !health || school.health === health; })
      .map(function (school) { return { school: school, distance: distanceKm(loc, school) }; })
      .filter(function (item) { return item.distance != null; })
      .sort(function (a, b) { return a.distance - b.distance; })
      .slice(0, limit || 5);
  }
  function stats() {
    const out = { total: app.schools.length, critical: 0, warning: 0, good: 0, due: 0, assignments: 0, completedToday: 0, dataQuality: 0 };
    app.schools.forEach(function (school) {
      if (school.health === 'critical') out.critical++;
      else if (school.health === 'good') out.good++;
      else out.warning++;
      if (!Number.isFinite(Number(school.lat)) || !Number.isFinite(Number(school.lng)) || school.score == null) out.dataQuality++;
    });
    const taskList = tasks();
    out.assignments = taskList.length;
    out.due = taskList.filter(function (t) { return t.scheduledAt && new Date(t.scheduledAt).getTime() <= Date.now(); }).length;
    out.completedToday = app.inspections.filter(function (i) { return i.status === 'completed' && String(i.date || '').slice(0, 10) === todayKey(); }).length;
    return out;
  }
  function alerts() {
    const s = stats();
    const list = [];
    if (s.critical) list.push({ category: 'critical', type: 'critical', title: s.critical + ' schools require attention', copy: 'Critical risk classifications are visible on the map.', action: 'filter-map', filter: 'critical' });
    if (s.due) list.push({ category: 'inspections', type: 'warning', title: s.due + ' assignments are due', copy: 'Open Field Mode to prioritize scheduled work.', action: 'tab', tab: 'tasks' });
    if (s.assignments && !s.due) list.push({ category: 'assignments', type: 'info', title: s.assignments + ' field assignments active', copy: 'Assignments are ordered by priority and distance.', action: 'tab', tab: 'tasks' });
    if (s.dataQuality) list.push({ category: 'data', type: 'info', title: s.dataQuality + ' records need a data check', copy: 'Missing coordinates or registry values lower confidence.', action: 'filter-data' });
    const pending = app.queue.filter(function (q) { return q.status !== 'conflict'; }).length;
    const conflicts = app.queue.filter(function (q) { return q.status === 'conflict'; }).length;
    if (pending) list.push({ category: 'sync', type: app.online ? 'info' : 'warning', title: pending + ' record' + (pending === 1 ? '' : 's') + ' waiting to sync', copy: app.online ? 'Tap to review the local sync queue.' : 'Connectivity is required before these records can upload.', action: 'open-sync' });
    if (conflicts) list.push({ category: 'sync', type: 'critical', title: conflicts + ' sync conflict' + (conflicts === 1 ? '' : 's') + ' need review', copy: 'No local record has been overwritten.', action: 'open-conflict', id: app.queue.find(function (q) { return q.status === 'conflict'; }).id });
    if (!list.length) list.push({ category: 'system', type: 'good', title: 'No urgent mobile alerts', copy: 'Keep location on to receive nearby operational context.', action: 'tab', tab: 'map' });
    return list;
  }
  function predictionData() {
    if (app.predictions && app.predictions.sourceSize === app.schools.length) return app.predictions.data;
    let data = null;
    try {
      if (window.KEDISPredictiveEngine && typeof window.KEDISPredictiveEngine.predictCountyRisk === 'function') {
        data = window.KEDISPredictiveEngine.predictCountyRisk(app.schools, '90d');
      }
    } catch (_) {}
    app.predictions = { sourceSize: app.schools.length, data: data };
    return data;
  }

  /* ---------------------------------------------------------------------- */
  /* Renderer                                                                */
  /* ---------------------------------------------------------------------- */
  function bootHtml(copy) {
    return '<div class="mobile-boot"><div><div class="boot-mark">GO</div><div class="boot-title">Godseye Field</div><p class="boot-copy">' + esc(copy || 'Preparing your mobile command center…') + '</p><div class="boot-loader" aria-label="Loading"></div></div></div>';
  }
  function render() {
    if (!app.ready) {
      root.className = '';
      root.innerHTML = bootHtml(app.error || undefined);
      return;
    }
    destroyMap();
    root.className = 'mobile-app';
    root.setAttribute('aria-busy', 'false');
    root.innerHTML = headerHtml() + '<main class="m-content">' + viewHtml() + '</main>' + navHtml() + overlayHtml();
    if (app.activeTab === 'map') setTimeout(initMap, 0);
    afterRender();
  }
  function headerHtml() {
    const onlineCopy = app.syncing ? 'Syncing' : (app.online ? 'Online' : 'Offline');
    const connectionClass = app.syncing ? ' syncing' : (!app.online ? ' offline' : '');
    const pending = app.queue.length;
    return '<header class="m-topbar">' +
      '<div class="m-brand"><div class="m-brand-mark">GO</div><div class="m-brand-copy"><span class="m-brand-name">GODSEYE</span><span class="m-brand-context">' + esc(app.role === 'field-agent' ? 'Field command center' : 'Mobile command center') + '</span></div></div>' +
      '<div class="topbar-actions"><button class="connection-pill' + connectionClass + '" type="button" data-action="open-sync" aria-label="Open Sync Center"><span class="connection-dot"></span><span>' + esc(onlineCopy) + '</span></button>' +
      '<button class="icon-button' + (pending ? ' has-badge' : '') + '" type="button" data-action="open-more" aria-label="Open more options">' + icon('menu') + (pending ? '<i class="mini-dot"></i>' : '') + '</button></div></header>';
  }
  function viewHtml() {
    if (app.activeTab === 'tasks') return tasksViewHtml();
    if (app.activeTab === 'via') return viaViewHtml();
    if (app.activeTab === 'alerts') return alertsViewHtml();
    if (app.activeTab === 'more') return moreViewHtml();
    return mapViewHtml();
  }
  function mapViewHtml() {
    const s = stats();
    const nearby = nearbySchools(4);
    const count = mapSchools().length;
    const filterName = app.mapFilter === 'all' ? 'Schools in view' : healthMeta(app.mapFilter).short + ' schools';
    return '<section class="map-view" aria-label="Mobile map">' +
      '<div class="map-shell">' +
      '<div id="fieldMobileMap" class="map-canvas" aria-label="KEDIS schools map"><div class="map-loading"><div class="boot-loader"></div><span>Loading lightweight map…</span></div></div>' +
      '<div class="map-overlay-top"><div class="map-place-label">' + icon('pin') + '<span>' + esc(app.mapRadiusKm != null && app.location ? ('Within ' + app.mapRadiusKm + ' km · ' + locationAccuracyLabel()) : (app.location ? ('Location ' + locationAccuracyLabel()) : 'Kericho County')) + '</span></div><button type="button" class="map-search-button icon-button" data-action="open-search" aria-label="Search KEDIS">' + icon('search') + '</button></div>' +
      '<div class="map-controls"><button class="map-control location" type="button" data-action="locate" aria-label="Locate me">' + icon('locate') + '</button><button class="map-control layers" type="button" data-action="open-layers" aria-label="Map layers">' + icon('layers') + '</button><button class="map-control" type="button" data-action="map-zoom-in" aria-label="Zoom in">' + icon('plus') + '</button><button class="map-control" type="button" data-action="map-zoom-out" aria-label="Zoom out">' + icon('minus') + '</button></div>' +
      '<button class="map-summary" type="button" data-action="open-search"><span class="map-summary-text"><span class="map-summary-title">' + formatNum(count) + ' ' + esc(filterName) + '</span><span class="map-summary-sub">' + formatNum(s.critical) + ' critical · ' + formatNum(s.warning) + ' warning · ' + esc(qualityLabel(effectiveQuality())) + ' mode</span></span><span class="status-chip ' + (app.mapFilter === 'critical' ? 'critical' : 'info') + '">' + (app.mapFilter === 'all' ? 'Explore' : esc(healthMeta(app.mapFilter).short)) + '</span></button>' +
      '</div>' +
      '<div class="map-brief-grid">' +
      '<button class="map-brief critical" type="button" data-action="filter-map" data-filter="critical"><b>' + formatNum(s.critical) + '</b><span>Critical</span></button>' +
      '<button class="map-brief warning" type="button" data-action="filter-map" data-filter="warning"><b>' + formatNum(s.warning) + '</b><span>High attention</span></button>' +
      '<button class="map-brief info" type="button" data-action="tab" data-tab="tasks"><b>' + formatNum(s.assignments) + '</b><span>Assignments</span></button>' +
      '</div>' +
      (app.location ? nearbyStripHtml(nearby) : locateStripHtml()) +
      '</section>';
  }
  function locateStripHtml() {
    return '<section class="mobile-card nearby-strip"><div class="nearby-strip-top"><div class="nearby-strip-title">' + icon('locate') + '<span>Near you</span></div><button class="text-link" type="button" data-action="locate">Locate me</button></div><p class="sheet-text">Turn on location to sort nearby schools, critical records, and your assigned work by distance.</p></section>';
  }
  function nearbyStripHtml(items) {
    if (!items.length) return '<section class="mobile-card nearby-strip"><div class="nearby-strip-top"><div class="nearby-strip-title">' + icon('locate') + '<span>Near you</span></div></div><p class="sheet-text">No school coordinates are available near this GPS position.</p></section>';
    return '<section class="mobile-card nearby-strip"><div class="nearby-strip-top"><div class="nearby-strip-title">' + icon('locate') + '<span>Near you</span></div><button class="text-link" type="button" data-action="via-query" data-query="What is near me?">Ask VIA</button></div><div class="nearby-strip-scroll">' + items.map(function (item) {
      const school = item.school;
      return '<button class="nearby-school" type="button" data-action="open-school" data-school-id="' + attr(school.id) + '"><span class="nearby-school-name">' + esc(school.name) + '</span><span class="nearby-school-meta"><span>' + esc(distanceLabel(item.distance)) + '</span><span class="risk-chip ' + healthMeta(school.health).key + '">' + esc(healthMeta(school.health).short) + '</span></span></button>';
    }).join('') + '</div></section>';
  }
  function tasksViewHtml() {
    const list = tasks();
    const s = stats();
    const recommended = !list.length ? nearbySchools(4, 'critical') : [];
    return '<section>' +
      '<div class="view-intro"><p class="eyebrow">Field mode</p><h1 class="view-title">Today’s operations</h1><p class="view-description">Assignments are ordered by priority, deadline, and distance. Starting an inspection always requires your confirmation.</p></div>' +
      '<section class="field-hero"><div class="field-hero-content"><p class="field-kicker">Assigned today</p><h1>' + (list.length ? formatNum(list.length) + ' field assignment' + (list.length === 1 ? '' : 's') : 'Ready for field work') + '</h1><p>' + (app.location ? 'Location is available for distance-aware routing.' : 'Use Locate Me before travel to see distance-aware routing.') + '</p><span class="field-count"><b>' + formatNum(s.completedToday) + '</b> completed today</span>' + (list.length ? '<button class="primary-button green field-start" type="button" data-action="open-task" data-task-id="' + attr(list[0].id) + '">' + icon('tasks') + ' Start next</button>' : '<button class="primary-button green field-start" type="button" data-action="locate">' + icon('locate') + ' Locate me</button>') + '</div></section>' +
      '<section class="mobile-card section-card"><div class="card-heading"><h2>Assignments</h2><span class="subtle">' + (list.length ? 'Priority order' : 'No scheduled work') + '</span></div>' +
      (list.length ? '<div class="task-list">' + list.map(taskCardHtml).join('') + '</div>' : '<div class="assignment-note"><strong>No assignment is currently scheduled.</strong><br>Critical nearby schools may still need attention, but they are not automatically assigned to you.</div>') +
      '</section>' +
      (recommended.length ? '<section class="mobile-card section-card"><div class="card-heading"><h2>Nearby critical schools</h2><button class="text-link" type="button" data-action="filter-map" data-filter="critical">Map</button></div><div class="task-list">' + recommended.map(function (item, index) { return suggestedSchoolCardHtml(item, index); }).join('') + '</div></section>' : '') +
      '<section class="mobile-card section-card"><div class="card-heading"><h2>Field readiness</h2><button class="text-link" type="button" data-action="open-sync">Sync Center</button></div><div class="button-row"><button class="secondary-button" type="button" data-action="open-pack">' + icon('download') + ' Offline pack</button><button class="secondary-button" type="button" data-action="open-via-field">' + icon('via') + ' Ask VIA</button></div></section>' +
      '</section>';
  }
  function taskCardHtml(task, index) {
    const school = task.school;
    const p = task.priority;
    return '<button class="task-card" type="button" data-action="open-task" data-task-id="' + attr(task.id) + '"><span class="task-order">' + (index + 1) + '</span><span class="task-main"><span class="task-name"><i class="priority-dot ' + p + '"></i>' + esc(school.name) + '</span><span class="task-reason">' + esc(task.status === 'in_progress' ? 'Inspection in progress' : (task.type || 'Scheduled inspection').replace(/_/g, ' ')) + '</span></span><span class="task-right"><span class="task-distance">' + esc(distanceLabel(task.distance)) + '</span><span class="task-due">' + esc(dateLabel(task.scheduledAt)) + '</span></span></button>';
  }
  function suggestedSchoolCardHtml(item, index) {
    const school = item.school;
    return '<button class="task-card" type="button" data-action="open-school" data-school-id="' + attr(school.id) + '"><span class="task-order">' + (index + 1) + '</span><span class="task-main"><span class="task-name"><i class="priority-dot critical"></i>' + esc(school.name) + '</span><span class="task-reason">Suggested nearby attention · not assigned</span></span><span class="task-right"><span class="task-distance">' + esc(distanceLabel(item.distance)) + '</span><span class="task-due">Critical</span></span></button>';
  }
  function viaViewHtml() {
    const suggestions = ['What’s near me?', 'What needs attention?', 'Show critical schools', 'Start my next inspection', 'What changed today?', 'Which records have not synced?'];
    return '<section>' +
      '<section class="via-hero"><div class="via-hero-top"><div class="via-orb">' + icon('via') + '</div><div><h1>VIA</h1><p>What do you need?</p></div></div><div class="via-status"><span class="via-status-dot"></span>' + (app.online ? 'Mobile actions are ready' : 'Offline commands use downloaded records') + '</div></section>' +
      '<section class="via-thread" aria-label="VIA conversation">' + app.viaMessages.map(viaMessageHtml).join('') + (app.viaBusy ? '<div class="via-message assistant">VIA is checking the available KEDIS context…</div>' : '') + '</section>' +
      '<div class="via-suggestions">' + suggestions.map(function (query) { return '<button type="button" class="via-suggestion" data-action="via-query" data-query="' + attr(query) + '">' + esc(query) + '</button>'; }).join('') + '</div>' +
      '<form class="via-input-bar" id="viaForm"><button class="via-voice" type="button" data-action="via-voice" aria-label="Speak to VIA">' + icon('microphone') + '</button><input id="viaInput" autocomplete="off" enterkeyhint="send" placeholder="Ask VIA or type a field command" aria-label="Ask VIA"><button class="via-send" type="submit" aria-label="Send to VIA">' + icon('send') + '</button></form>' +
      '</section>';
  }
  function viaMessageHtml(message) {
    return '<div class="via-message ' + esc(message.role) + '">' + esc(message.text) + (message.time ? '<small>' + esc(message.time) + '</small>' : '') + (message.actions && message.actions.length ? '<div class="via-message-actions">' + message.actions.map(function (a) {
      const shared = (a.value != null ? ' data-value="' + attr(a.value) + '"' : '') +
        (a.action === 'tab' && a.value != null ? ' data-tab="' + attr(a.value) + '"' : '') +
        (a.action === 'filter-map' && a.value != null ? ' data-filter="' + attr(a.value) + '"' : '') +
        (a.taskId != null ? ' data-task-id="' + attr(a.taskId) + '"' : '') +
        (a.schoolId != null ? ' data-school-id="' + attr(a.schoolId) + '"' : '');
      return '<button type="button" class="via-inline-action" data-action="' + attr(a.action) + '"' + shared + '>' + esc(a.label) + '</button>';
    }).join('') + '</div>' : '') + '</div>';
  }
  function alertsViewHtml() {
    const s = stats();
    const list = alerts();
    return '<section><div class="view-intro"><p class="eyebrow">Operational feed</p><h1 class="view-title">Alerts</h1><p class="view-description">Open an alert to move directly to its map, assignment, or sync context.</p></div>' +
      '<div class="alert-summary-grid"><button class="alert-summary critical" type="button" data-action="filter-map" data-filter="critical"><b>' + formatNum(s.critical) + '</b><span>Critical</span></button><button class="alert-summary inspection" type="button" data-action="tab" data-tab="tasks"><b>' + formatNum(s.due) + '</b><span>Inspections due</span></button><button class="alert-summary data" type="button" data-action="filter-data"><b>' + formatNum(s.dataQuality) + '</b><span>Data quality</span></button><button class="alert-summary sync" type="button" data-action="open-sync"><b>' + formatNum(app.queue.length) + '</b><span>Waiting to sync</span></button></div>' +
      '<section class="mobile-card section-card"><div class="card-heading"><h2>Now</h2><button class="text-link" type="button" data-action="refresh">Refresh</button></div><div class="alert-list">' + list.map(alertRowHtml).join('') + '</div></section></section>';
  }
  function alertRowHtml(item) {
    return '<button class="alert-row" type="button" data-action="alert-action" data-alert-action="' + attr(item.action) + '" data-filter="' + attr(item.filter || '') + '" data-tab="' + attr(item.tab || '') + '" data-value="' + attr(item.id || '') + '"><span class="alert-row-icon ' + esc(item.type) + '">' + icon(item.type === 'critical' ? 'warning' : item.type === 'good' ? 'check' : item.type === 'warning' ? 'clock' : 'info') + '</span><span><span class="alert-row-title">' + esc(item.title) + '</span><span class="alert-row-copy">' + esc(item.copy) + '</span></span>' + icon('chevron') + '</button>';
  }
  function moreViewHtml() {
    const s = stats();
    const management = app.role === 'management';
    const prediction = predictionData();
    const predictedNear = app.location && prediction ? prediction.all.filter(function (p) {
      const school = schoolById(p.schoolId);
      return school && distanceKm(currentLocationPoint(), school) != null && distanceKm(currentLocationPoint(), school) <= 5 && (p.predictedRisk === 'HIGH' || p.predictedRisk === 'CRITICAL');
    }).length : null;
    return '<section><div class="view-intro"><p class="eyebrow">Mobile command</p><h1 class="view-title">More</h1><p class="view-description">Your offline readiness, intelligent summaries, and authorized mobile tools.</p></div>' +
      '<section class="mobile-card more-user"><div class="user-avatar">' + esc(shortName(app.user && app.user.displayName)) + '</div><div class="more-row-main"><span class="user-name">' + esc((app.user && app.user.displayName) || 'KEDIS officer') + '</span><span class="user-role">' + esc(app.role === 'field-agent' ? 'Field agent' : 'Management') + '</span></div><span class="user-sync">' + (app.online ? 'Online' : 'Offline') + '</span></section>' +
      (management ? '<section class="mobile-card section-card"><div class="card-heading"><h2>Management snapshot</h2><span class="subtle">Tap to map</span></div><div class="kpi-grid"><button class="kpi-card blue" type="button" data-action="filter-map" data-filter="all"><b>' + formatNum(s.total) + '</b><span>Schools</span></button><button class="kpi-card critical" type="button" data-action="filter-map" data-filter="critical"><b>' + formatNum(s.critical) + '</b><span>Critical</span></button><button class="kpi-card warning" type="button" data-action="filter-map" data-filter="warning"><b>' + formatNum(s.warning) + '</b><span>High risk</span></button><button class="kpi-card blue" type="button" data-action="tab" data-tab="tasks"><b>' + formatNum(s.due) + '</b><span>Due</span></button><button class="kpi-card good" type="button" data-action="filter-data"><b>' + Math.max(0, Math.round(((s.total - s.dataQuality) / Math.max(1, s.total)) * 100)) + '%</b><span>Verified</span></button></div></section>' : '') +
      '<section class="mobile-card section-card"><div class="card-heading"><h2>Mobile analytics</h2><button class="text-link" type="button" data-action="open-analytics">View</button></div><div class="analytics-strip"><article class="analytics-card"><span class="analytics-label">Infrastructure</span><b class="analytics-value ' + (s.critical ? 'down' : 'up') + '">' + formatNum(s.critical) + '</b><span class="analytics-copy">Critical registry records<br>Current snapshot</span></article><article class="analytics-card"><span class="analytics-label">Water & WASH</span><b class="analytics-value neutral">' + formatNum(app.schools.filter(function (x) { return x.facilities && x.facilities.washrooms && x.facilities.washrooms.rating === 'critical'; }).length) + '</b><span class="analytics-copy">Known critical sanitation<br>Current registry</span></article><article class="analytics-card"><span class="analytics-label">Capacity</span><b class="analytics-value up">' + formatNum(app.schools.filter(function (x) { return n(x.capacity && x.capacity.students) && n(x.capacity && x.capacity.teachers) && n(x.capacity.students) / Math.max(1, n(x.capacity.teachers)) > 35; }).length) + '</b><span class="analytics-copy">Above 35:1 ratio<br>Needs review</span></article></div></section>' +
      '<section class="mobile-card section-card"><div class="card-heading"><h2>Predictive intelligence</h2><span class="status-chip info">Prediction</span></div><p class="sheet-text">' + (prediction ? (predictedNear != null ? (predictedNear + ' higher-risk prediction' + (predictedNear === 1 ? '' : 's') + ' within 5 km. Predictions are not confirmed facts.') : (prediction.highCount + prediction.criticalCount + ' schools have a high or critical 90-day risk signal.')) : 'Predictions are unavailable until current school records load.') + '</p><div class="button-row" style="margin-top:12px"><button class="secondary-button soft" type="button" data-action="show-predictions">' + icon('chart') + ' Show on map</button><button class="secondary-button" type="button" data-action="open-predictions">' + icon('via') + ' Why?</button></div></section>' +
      '<section class="mobile-card section-card"><div class="card-heading"><h2>Tools</h2><span class="subtle">On this device</span></div><div class="more-list">' +
      moreRow('open-sync', 'sync', 'Sync Center', app.queue.length ? app.queue.length + ' record' + (app.queue.length === 1 ? '' : 's') + ' queued' : 'Everything on this device is synced', 'green', '') +
      moreRow('open-pack', 'download', 'Offline assignment packs', app.packs.length ? app.packs.length + ' saved pack' + (app.packs.length === 1 ? '' : 's') : 'Download records before travel', 'blue', '') +
      moreRow('open-performance', 'battery', 'Map performance', qualityLabel(app.qualityPreference) + ' · ' + qualityLabel(effectiveQuality()) + ' active', 'amber', '') +
      moreRow('open-notifications', 'bell', 'Notifications', app.notificationPreference.enabled ? 'Enabled on this device' : 'Configure alerts', 'purple', '') +
      moreRow('open-reports', 'report', 'Mobile reports', management ? 'Export an approved summary' : 'Export your field records', 'blue', '') +
      moreRow('open-device', 'phone', 'Device readiness', app.device.webgl ? 'Map-compatible device' : 'Lightweight map fallback active', 'green', '') +
      '</div></section>' +
      '<section class="mobile-card section-card"><div class="button-row"><button class="secondary-button" type="button" data-action="install">' + icon('download') + ' Install app</button><button class="secondary-button" type="button" data-action="open-desktop">' + icon('external') + ' Desktop</button></div></section>' +
      '</section>';
  }
  function moreRow(action, ico, title, copy, color, value) {
    return '<button class="more-row" type="button" data-action="' + attr(action) + '"><span class="more-row-icon ' + esc(color) + '">' + icon(ico) + '</span><span class="more-row-main"><span class="more-row-title">' + esc(title) + '</span><span class="more-row-copy">' + esc(copy) + '</span></span>' + (value ? '<span class="more-row-value">' + esc(value) + '</span>' : '') + icon('chevron') + '</button>';
  }
  function navHtml() {
    const labels = [
      ['map', 'map', 'Map'], ['tasks', 'tasks', 'Tasks'], ['via', 'via', 'VIA'], ['alerts', 'bell', 'Alerts'], ['more', 'more', 'More']
    ];
    const alertCount = alerts().filter(function (a) { return a.type === 'critical' || a.type === 'warning'; }).length;
    return '<nav class="bottom-nav" aria-label="Primary mobile navigation"><div class="bottom-nav-inner">' + labels.map(function (item) {
      const active = app.activeTab === item[0];
      const badge = item[0] === 'alerts' && alertCount ? '<i class="nav-count">' + (alertCount > 9 ? '9+' : alertCount) + '</i>' : '';
      return '<button class="nav-button' + (active ? ' active' : '') + '" type="button" data-action="tab" data-tab="' + item[0] + '" aria-current="' + (active ? 'page' : 'false') + '"><span class="nav-icon">' + icon(item[1]) + '</span><span>' + item[2] + '</span>' + badge + '</button>';
    }).join('') + '</div></nav>';
  }

  /* ---------------------------------------------------------------------- */
  /* Overlay renderer                                                        */
  /* ---------------------------------------------------------------------- */
  function overlayHtml() {
    if (!app.overlay) return '';
    const type = app.overlay.type;
    let content = '';
    let wide = '';
    if (type === 'school') content = schoolSheetHtml(app.overlay.school || app.selectedSchool);
    else if (type === 'task') content = taskSheetHtml(app.overlay.task);
    else if (type === 'start-confirm') content = startConfirmHtml(app.overlay.school, app.overlay.task);
    else if (type === 'search') { content = searchSheetHtml(); wide = ' wide search-sheet'; }
    else if (type === 'layers') content = layersSheetHtml();
    else if (type === 'wizard') { content = wizardHtml(); wide = ' wide wizard-sheet'; }
    else if (type === 'sync') content = syncSheetHtml();
    else if (type === 'pack') content = packSheetHtml();
    else if (type === 'performance') content = performanceSheetHtml();
    else if (type === 'notifications') content = notificationSheetHtml();
    else if (type === 'device') content = deviceSheetHtml();
    else if (type === 'reports') content = reportsSheetHtml();
    else if (type === 'analytics') content = analyticsSheetHtml();
    else if (type === 'predictions') content = predictionsSheetHtml();
    else if (type === 'conflict') content = conflictSheetHtml(app.overlay.queueId);
    else if (type === 'via-observation') content = observationSheetHtml();
    else content = '<div class="sheet-handle"></div><div class="sheet-heading"><div><h2>Godseye Field</h2><p>This view is not available.</p></div><button class="sheet-close" type="button" data-action="close-overlay">' + icon('close') + '</button></div>';
    return '<div class="m-backdrop" data-action="close-overlay" aria-hidden="true"></div><section class="m-sheet' + wide + '" role="dialog" aria-modal="true">' + content + '</section>';
  }
  function sheetHeader(title, copy) {
    return '<div class="sheet-handle"></div><div class="sheet-heading"><div><h2>' + esc(title) + '</h2>' + (copy ? '<p>' + esc(copy) + '</p>' : '') + '</div><button class="sheet-close" type="button" data-action="close-overlay" aria-label="Close">' + icon('close') + '</button></div>';
  }
  function schoolSheetHtml(school) {
    if (!school) return sheetHeader('School unavailable', 'This school record is no longer available on this device.');
    const meta = healthMeta(school.health);
    const cap = school.capacity || {};
    const warnings = schoolWarnings(school);
    const arrival = school && app.location ? distanceKm(currentLocationPoint(), school) : null;
    const expanded = !!app.overlay.expanded;
    return '<div class="sheet-handle"></div><div class="sheet-heading"><div><span class="risk-chip ' + meta.key + '">' + esc(meta.short) + '</span><div class="school-hero"><div class="school-title-row"><div><h2 class="school-title">' + esc(school.name) + '</h2><p class="school-meta">' + esc(constituencyName(school.constituency)) + (school.phase ? ' · ' + esc(school.phase) : '') + '</p></div></div></div></div><button class="sheet-close" type="button" data-action="close-overlay" aria-label="Close">' + icon('close') + '</button></div>' +
      '<div class="school-stat-grid"><div class="school-stat"><b>' + formatNum(cap.students) + '</b><span>Students</span></div><div class="school-stat"><b>' + formatNum(cap.teachers) + '</b><span>Teachers</span></div><div class="school-stat"><b>' + esc(cap.ratio || (cap.teachers ? Math.round(n(cap.students) / Math.max(1, n(cap.teachers))) + ':1' : '—')) + '</b><span>Ratio</span></div></div>' +
      '<h3 class="sheet-section-title">Warnings</h3><div class="warning-list">' + warnings.map(function (w) { return '<div class="warning-line ' + (w.level === 'critical' ? 'critical' : '') + '">' + icon('warning') + '<span>' + esc(w.text) + '</span></div>'; }).join('') + '</div>' +
      (arrival != null ? '<p class="prefill-note">' + icon('locate') + (arrival <= .15 ? ' Arrival detected. You appear to be near this school.' : esc(distanceLabel(arrival)) + ' away from your current GPS position.') + '</p>' : '') +
      '<div class="button-row three" style="margin-top:15px"><button class="secondary-button" type="button" data-action="via-school" data-school-id="' + attr(school.id) + '">' + icon('via') + ' VIA</button><button class="primary-button" type="button" data-action="confirm-inspect" data-school-id="' + attr(school.id) + '">' + icon('tasks') + ' Inspect</button><button class="secondary-button" type="button" data-action="navigate-school" data-school-id="' + attr(school.id) + '">' + icon('navigation') + ' Navigate</button></div>' +
      '<div class="expand-list"><button class="expand-row" type="button" data-action="expand-school"><span>' + (expanded ? 'Hide school profile' : 'School profile') + '</span>' + icon(expanded ? 'minus' : 'chevron') + '</button>' + (expanded ? schoolExpandedHtml(school) : '') + '</div>';
  }
  function schoolExpandedHtml(school) {
    const fac = school.facilities || {};
    const history = app.inspections.filter(function (i) { return String(i.schoolId) === String(school.id); })
      .sort(function (a, b) { return new Date(b.submittedAt || b.date || 0) - new Date(a.submittedAt || a.date || 0); })
      .slice(0, 5);
    const items = [
      ['Overview', school.address || 'No address recorded'],
      ['Infrastructure', fac.classrooms ? (fac.classrooms.rating || 'Unknown') : 'No field condition recorded'],
      ['Water', fac.classrooms && fac.classrooms.water_source ? fac.classrooms.water_source : 'No water source recorded'],
      ['Safety', fac.sportsFields ? (fac.sportsFields.rating || 'Unknown') : 'No safety record'],
      ['Evidence', 'Captured evidence is linked to each inspection'],
      ['Predictions', 'Open Predictive intelligence for clearly labeled estimates'],
      ['Assignments', tasks().filter(function (t) { return String(t.schoolId) === String(school.id); }).length + ' active'],
    ];
    const timeline = history.length
      ? '<p class="sheet-section-title">History</p><div class="warning-list">' + history.map(function (entry) {
        const when = entry.date || (entry.submittedAt && String(entry.submittedAt).slice(0, 10)) || 'Recorded visit';
        return '<div class="warning-line"><span>' + icon('clock') + '</span><span><strong>' + esc(String(entry.status || 'inspection').replace(/_/g, ' ')) + '</strong><br>' + esc(when) + (entry.result ? ' · ' + esc(entry.result) : '') + (entry.score != null ? ' · score ' + esc(entry.score) + '%' : '') + '</span></div>';
      }).join('') + '</div>'
      : '<p class="sheet-section-title">History</p><p class="sheet-text">No inspection history is available in the downloaded records.</p>';
    return '<div class="expand-list">' + items.map(function (it) { return '<div class="expand-row"><span>' + esc(it[0]) + '</span><small class="faint">' + esc(it[1]) + '</small></div>'; }).join('') + '</div>' + timeline;
  }
  function taskSheetHtml(task) {
    if (!task || !task.school) return sheetHeader('Assignment unavailable', 'The assignment is not available in your current local records.');
    const school = task.school;
    const p = task.priority;
    const arrival = app.location ? distanceKm(currentLocationPoint(), school) : null;
    return sheetHeader(school.name, (task.type || 'Inspection assignment').replace(/_/g, ' ')) +
      '<div style="margin-top:13px"><span class="risk-chip ' + p + '">' + (p === 'critical' ? 'High priority' : p === 'warning' ? 'Priority' : 'Standard') + '</span></div>' +
      '<h3 class="sheet-section-title">Why this needs attention</h3><div class="warning-list">' + schoolWarnings(school).map(function (w) { return '<div class="warning-line ' + (w.level === 'critical' ? 'critical' : '') + '">' + icon('warning') + '<span>' + esc(w.text) + '</span></div>'; }).join('') + '</div>' +
      '<div class="sync-connection" style="margin-top:14px"><span class="sync-connection-label">Distance and arrival</span><b class="sync-connection-value">' + esc(arrival != null ? distanceLabel(arrival) : 'Locate first') + '</b></div>' +
      (arrival != null && arrival <= .15 ? '<div class="gps-accuracy-notice">' + icon('locate') + '<span><strong>Arrival detected</strong><br>You appear to be near ' + esc(school.name) + '. Starting the inspection still needs your confirmation.</span></div>' : '') +
      '<div class="button-row" style="margin-top:15px"><button class="primary-button green" type="button" data-action="confirm-inspect" data-school-id="' + attr(school.id) + '" data-task-id="' + attr(task.id) + '">' + icon('tasks') + ' Start</button><button class="secondary-button" type="button" data-action="navigate-school" data-school-id="' + attr(school.id) + '">' + icon('navigation') + ' Navigate</button></div><div class="button-row one" style="margin-top:9px"><button class="secondary-button" type="button" data-action="contact-supervisor" data-school-id="' + attr(school.id) + '">' + icon('phone') + ' Contact supervisor</button></div>';
  }
  function startConfirmHtml(school, task) {
    if (!school) return sheetHeader('Inspection unavailable', 'Choose a school first.');
    return sheetHeader('Start inspection?', school.name) +
      '<p class="sheet-text" style="margin-top:15px">Godseye will open an eight-step field wizard. Nothing is submitted or changed until you review and explicitly submit the inspection.</p>' +
      '<div class="pack-includes"><span>' + icon('check') + ' GPS is captured only with your device permission</span><span>' + icon('check') + ' Evidence stays associated with this school and visit</span><span>' + icon('check') + ' Offline work remains on this device until sync succeeds</span></div>' +
      '<div class="button-row"><button class="secondary-button" type="button" data-action="close-overlay">Not now</button><button class="primary-button green" type="button" data-action="begin-wizard" data-school-id="' + attr(school.id) + '"' + (task ? ' data-task-id="' + attr(task.id) + '"' : '') + '>' + icon('tasks') + ' Start inspection</button></div>';
  }
  function searchSheetHtml() {
    const results = searchResults();
    const scopes = [['all', 'All'], ['school', 'Schools'], ['county', 'County'], ['agent', 'Assignments']];
    return sheetHeader('Search KEDIS', 'Search a school, code, constituency, agent, or ask in natural language.') +
      '<div class="search-input-wrap">' + icon('search') + '<input id="mobileSearch" type="search" value="' + attr(app.searchQuery) + '" placeholder="Search schools and operations" autocomplete="off" enterkeyhint="search"><button class="search-clear" type="button" data-action="clear-search" aria-label="Clear search">' + icon('close') + '</button></div>' +
      '<div class="search-scope">' + scopes.map(function (scope) { return '<button type="button" class="' + (app.searchScope === scope[0] ? 'active' : '') + '" data-action="search-scope" data-value="' + scope[0] + '">' + scope[1] + '</button>'; }).join('') + '</div>' +
      '<div class="search-results" data-search-results>' + searchResultsHtml(results) + '</div>';
  }
  function searchResults() {
    const q = String(app.searchQuery || '').trim().toLowerCase();
    if (!q) return [];
    const looksNatural = /near|overdue|critical|assignment|inspect|risk|show|find|what/i.test(q) && q.split(/\s+/).length > 2;
    if (looksNatural) return [{ kind: 'via', name: 'Ask VIA: “' + app.searchQuery + '”', meta: 'Use VIA to search KEDIS with this natural-language request.' }];
    const schools = app.schools.filter(function (school) {
      const hay = [school.name, school.id, school.constituency, school.constituencyName, school.phase, school.address].join(' ').toLowerCase();
      return hay.indexOf(q) !== -1;
    }).slice(0, 18).map(function (school) { return { kind: 'school', school: school }; });
    const assigned = tasks().filter(function (t) { return [t.school && t.school.name, t.inspector, t.type, t.status].join(' ').toLowerCase().indexOf(q) !== -1; }).slice(0, 8).map(function (task) { return { kind: 'task', task: task }; });
    if (app.searchScope === 'school') return schools;
    if (app.searchScope === 'agent') return assigned;
    return schools.concat(assigned).slice(0, 20);
  }
  function searchResultsHtml(results) {
    if (!app.searchQuery.trim()) return '<div class="empty-state"><strong>Start with a place or school</strong>Try a school name, school code, county, constituency, agent, or a natural-language request.</div>';
    if (!results.length) return '<div class="empty-state"><strong>No local match</strong>Try a shorter search or ask VIA to look at downloaded KEDIS records.</div>';
    return results.map(function (result) {
      if (result.kind === 'via') return '<button class="search-result" type="button" data-action="via-query" data-query="' + attr(app.searchQuery) + '"><span class="search-result-dot"></span><span><span class="search-result-name">' + esc(result.name) + '</span><span class="search-result-meta">' + esc(result.meta) + '</span></span>' + icon('via') + '</button>';
      if (result.kind === 'task') return '<button class="search-result" type="button" data-action="open-task" data-task-id="' + attr(result.task.id) + '"><span class="search-result-dot warning"></span><span><span class="search-result-name">' + esc(result.task.school.name) + '</span><span class="search-result-meta">' + esc((result.task.type || 'Inspection').replace(/_/g, ' ')) + '</span></span>' + icon('chevron') + '</button>';
      const school = result.school;
      return '<button class="search-result" type="button" data-action="open-school" data-school-id="' + attr(school.id) + '"><span class="search-result-dot ' + healthMeta(school.health).key + '"></span><span><span class="search-result-name">' + esc(school.name) + '</span><span class="search-result-meta">' + esc(constituencyName(school.constituency)) + (school.id ? ' · #' + esc(school.id) : '') + '</span></span>' + icon('chevron') + '</button>';
    }).join('');
  }
  function layersSheetHtml() {
    const base = [
      ['schools', 'Schools', 'building'], ['infrastructure', 'Infrastructure', 'building'], ['risk', 'Risk', 'warning'], ['fieldAgents', 'Field agents', 'user'], ['roads', 'Roads', 'route']
    ];
    const advanced = [['population', 'Population', 'chart'], ['satellite', 'Satellite', 'map'], ['predictions', 'Predictions', 'star'], ['inspections', 'Inspections', 'tasks']];
    const row = function (entry) { const key = entry[0]; return '<div class="layer-toggle"><span class="layer-name">' + icon(entry[2]) + esc(entry[1]) + '</span><button class="switch' + (app.layers[key] ? ' on' : '') + '" type="button" role="switch" aria-checked="' + !!app.layers[key] + '" data-action="toggle-layer" data-value="' + key + '"><i></i></button></div>'; };
    return sheetHeader('Map layers', 'Keep the map focused. Advanced layers load only when you choose them.') +
      '<p class="layer-group-title">Core layers</p>' + base.map(row).join('') + '<p class="layer-group-title">More layers</p>' + advanced.map(row).join('') +
      '<div class="divider"></div><button class="secondary-button" type="button" data-action="open-performance" style="width:100%">' + icon('battery') + ' Rendering: ' + esc(qualityLabel(effectiveQuality())) + '</button>';
  }
  function wizardHtml() {
    const w = app.wizard;
    if (!w || !w.school) return sheetHeader('Inspection unavailable', 'Start an inspection from a school or assignment.');
    const steps = ['Location', 'Classrooms', 'Water', 'Sanitation', 'Safety', 'Evidence', 'Notes', 'Review'];
    const step = Math.max(0, Math.min(steps.length - 1, w.step));
    const body = wizardStepHtml(w, step);
    return '<div class="sheet-handle"></div><div class="wizard-progress-top"><span class="wizard-step-count">Inspection ' + (step + 1) + ' / ' + steps.length + '</span><span class="wizard-school-mini">' + esc(w.school.name) + '</span></div><div class="wizard-progress"><i style="width:' + (((step + 1) / steps.length) * 100) + '%"></i></div><div class="wizard-content">' + body + '</div><div class="wizard-footer">' + (step ? '<button class="icon-button" type="button" data-action="wizard-prev" aria-label="Previous step">' + icon('arrowLeft') + '</button>' : '<button class="icon-button" type="button" data-action="close-wizard" aria-label="Save and close">' + icon('close') + '</button>') + '<button class="primary-button' + (step === steps.length - 1 ? ' green' : '') + '" type="button" data-action="' + (step === steps.length - 1 ? 'submit-wizard' : 'wizard-next') + '">' + (step === steps.length - 1 ? icon('sync') + ' Submit & sync' : 'Continue ' + icon('chevron')) + '</button></div>';
  }
  function wizardStepHtml(w, step) {
    const d = w.data;
    if (step === 0) {
      const loc = d.location;
      const accuracy = loc && loc.accuracy != null ? Math.round(loc.accuracy) : null;
      const accuracyClass = !loc ? 'bad' : accuracy > 100 ? 'warning' : 'good';
      return '<h2>Location</h2><p>Use a current GPS reading to verify this field visit. Godseye records accuracy and time; it never treats a weak fix as verified.</p><div class="gps-panel"><div class="gps-line"><span>GPS status</span><b class="' + accuracyClass + '">' + (loc ? 'Location available' : 'Not acquired') + '</b></div><div class="gps-line"><span>Accuracy</span><b class="' + accuracyClass + '">' + (accuracy != null ? '± ' + accuracy + ' m' : '—') + '</b></div><div class="gps-line"><span>Captured</span><b>' + (loc && loc.timestamp ? esc(new Date(loc.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })) : '—') + '</b></div></div>' +
        (loc && accuracy > 100 ? '<div class="gps-accuracy-notice">' + icon('warning') + '<span><strong>GPS accuracy is low.</strong><br>Move to a clearer location before treating this school visit as verified.</span></div>' : '') +
        '<button class="secondary-button wizard-verify" type="button" data-action="wizard-gps">' + icon('locate') + (loc ? ' Refresh GPS' : ' Acquire GPS') + '</button>';
    }
    if (step === 1) return '<h2>Classrooms</h2><p>Use the controls instead of typing. Existing registry values are shown as a starting point when available.</p><label class="form-label">Permanent classrooms</label><div class="number-stepper"><button type="button" data-action="stepper" data-field="permanent" data-delta="-1">−</button><input type="number" inputmode="numeric" min="0" value="' + attr(d.permanent) + '" data-wizard-field="permanent" aria-label="Permanent classrooms"><button type="button" data-action="stepper" data-field="permanent" data-delta="1">+</button></div><label class="form-label">Temporary classrooms</label><div class="number-stepper"><button type="button" data-action="stepper" data-field="temporary" data-delta="-1">−</button><input type="number" inputmode="numeric" min="0" value="' + attr(d.temporary) + '" data-wizard-field="temporary" aria-label="Temporary classrooms"><button type="button" data-action="stepper" data-field="temporary" data-delta="1">+</button></div><label class="form-label">Condition</label><div class="choice-grid">' + choice('classroomCondition', 'good', 'Good', d.classroomCondition, 'good') + choice('classroomCondition', 'warning', 'Needs repair', d.classroomCondition, 'warning') + choice('classroomCondition', 'critical', 'Critical', d.classroomCondition, 'critical') + '</div><p class="prefill-note">' + icon('info') + 'Prefilled count: ' + esc(w.prefillClassrooms || 'not recorded') + '</p>';
    if (step === 2) return '<h2>Water</h2><p>Choose the observed availability. VIA can suggest a category, but the field officer confirms it.</p><label class="form-label">Is water functional today?</label><div class="choice-grid">' + choice('water', 'functional', 'Yes', d.water, 'good') + choice('water', 'non-functional', 'No', d.water, 'critical') + choice('water', 'intermittent', 'Intermittent', d.water, 'warning') + '</div><label class="form-label">Water source</label><select class="select-input" data-wizard-field="waterSource"><option value="unknown">Select if known</option>' + ['Piped water', 'Borehole', 'Rainwater', 'River / stream', 'Vendor / tanker', 'No source'].map(function (v) { return '<option value="' + attr(v) + '"' + (d.waterSource === v ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('') + '</select>';
    if (step === 3) return '<h2>Sanitation</h2><p>Record an observed condition. You can add a photo in the next evidence step.</p><label class="form-label">Condition</label><div class="choice-grid">' + choice('sanitation', 'good', 'Good', d.sanitation, 'good') + choice('sanitation', 'warning', 'Needs repair', d.sanitation, 'warning') + choice('sanitation', 'critical', 'Critical', d.sanitation, 'critical') + '</div><label class="form-label">Functional toilet units</label><div class="number-stepper"><button type="button" data-action="stepper" data-field="toilets" data-delta="-1">−</button><input type="number" inputmode="numeric" min="0" value="' + attr(d.toilets) + '" data-wizard-field="toilets" aria-label="Functional toilet units"><button type="button" data-action="stepper" data-field="toilets" data-delta="1">+</button></div>';
    if (step === 4) return '<h2>Safety & access</h2><p>Keep observations structured and use optional notes for anything unusual.</p><label class="form-label">Compound safety</label><div class="choice-grid">' + choice('safety', 'good', 'Good', d.safety, 'good') + choice('safety', 'warning', 'Concern', d.safety, 'warning') + choice('safety', 'critical', 'Critical', d.safety, 'critical') + '</div><label class="form-label">Accessibility</label><div class="choice-grid two">' + choice('accessibility', 'accessible', 'Accessible', d.accessibility, 'good') + choice('accessibility', 'limited', 'Limited access', d.accessibility, 'warning') + '</div>';
    if (step === 5) return evidenceStepHtml(w);
    if (step === 6) return '<h2>Notes</h2><p>Optional notes are useful for context, but Godseye minimizes field typing.</p><label class="form-label">Observation</label><textarea class="note-input" data-wizard-field="notes" placeholder="Optional field observation">' + esc(d.notes || '') + '</textarea><p class="prefill-note">' + icon('microphone') + 'Use VIA voice input to dictate a short observation where supported.</p>';
    return reviewStepHtml(w);
  }
  function choice(field, value, label, selected, tone) {
    return '<button type="button" class="choice-button ' + tone + (selected === value ? ' active' : '') + '" data-action="wizard-choice" data-field="' + attr(field) + '" data-value="' + attr(value) + '">' + esc(label) + '</button>';
  }
  function evidenceStepHtml(w) {
    const active = w.data.evidenceCategory || 'Infrastructure';
    return '<h2>Evidence</h2><p>Capture photos with the camera. Each one is attached to this school, inspection, agent, GPS reading, timestamp, and confirmed evidence type.</p><div class="evidence-capture" data-action="capture-evidence">' + icon('camera') + '<b>Capture evidence</b><span>Camera or photo library · stored locally if offline</span></div><input id="evidenceInput" type="file" accept="image/*" capture="environment" multiple hidden><div class="evidence-category">' + EVIDENCE_TYPES.map(function (kind) { return '<button type="button" class="' + (active === kind ? 'active' : '') + '" data-action="evidence-category" data-value="' + attr(kind) + '">' + esc(kind) + '</button>'; }).join('') + '</div>' + (w.photos.length ? '<div class="evidence-list">' + w.photos.map(function (photo) { return '<div class="evidence-thumb"><img src="' + attr(photo.preview) + '" alt="Captured evidence"><span class="evidence-tag">' + esc(photo.category) + '</span><button class="evidence-remove" type="button" data-action="remove-evidence" data-value="' + attr(photo.id) + '" aria-label="Remove evidence">' + icon('close') + '</button></div>'; }).join('') + '</div>' : '<p class="prefill-note">' + icon('info') + 'No photo yet. You may continue without evidence when appropriate.</p>');
  }
  function reviewStepHtml(w) {
    const d = w.data;
    const gps = d.location && d.location.accuracy != null ? '± ' + Math.round(d.location.accuracy) + ' m' : 'Not acquired';
    return '<h2>Review inspection</h2><p>Review the captured facts before submitting. The server will apply normal KEDIS permissions and validation.</p><div class="wizard-review">' +
      reviewRow('Location', gps) + reviewRow('Classrooms', d.permanent + ' permanent · ' + d.temporary + ' temporary · ' + labelValue(d.classroomCondition)) + reviewRow('Water', labelValue(d.water) + (d.waterSource && d.waterSource !== 'unknown' ? ' · ' + d.waterSource : '')) + reviewRow('Sanitation', labelValue(d.sanitation) + ' · ' + d.toilets + ' units') + reviewRow('Safety', labelValue(d.safety) + ' · ' + labelValue(d.accessibility)) + reviewRow('Evidence', w.photos.length + ' photo' + (w.photos.length === 1 ? '' : 's')) + reviewRow('Sync', app.online ? 'Will sync now when possible' : 'Will remain in local queue') +
      '</div><div class="gps-accuracy-notice">' + icon('shield') + '<span><strong>Submission is deliberate.</strong><br>Tap Submit & sync only when this review is correct. No record is submitted automatically.</span></div>';
  }
  function reviewRow(label, value) { return '<div class="review-row"><span>' + esc(label) + '</span><b>' + esc(value || 'Not recorded') + '</b></div>'; }
  function labelValue(value) { return String(value || 'Not recorded').replace(/-/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }

  function syncSheetHtml() {
    const queue = app.queue;
    const evidenceCount = queue.reduce(function (sum, item) { return sum + ((item.evidenceIds && item.evidenceIds.length) || 0); }, 0);
    const pending = queue.filter(function (q) { return q.status !== 'conflict'; }).length;
    const conflictCount = queue.length - pending;
    return sheetHeader('Sync Center', 'Records and evidence remain on this device until acknowledged by KEDIS.') +
      '<div class="sync-connection"><span class="sync-connection-label">Connection</span><b class="sync-connection-value' + (!app.online ? ' offline' : '') + '">' + (app.online ? (app.connection.type || 'Online') : 'Offline') + '</b></div><div class="sync-stat-grid"><div class="sync-stat"><b>' + pending + '</b><span>Pending records</span></div><div class="sync-stat"><b>' + evidenceCount + '</b><span>Stored photos</span></div></div>' +
      '<div class="sync-progress"><i style="width:' + (app.syncing ? Math.max(4, app.syncProgress) : (queue.length ? 0 : 100)) + '%"></i></div><p class="prefill-note">' + icon(app.syncing ? 'sync' : queue.length ? 'clock' : 'check') + (app.syncing ? 'Syncing securely…' : queue.length ? (app.online ? 'Ready to retry when you choose.' : 'Waiting for connectivity.') : 'No pending mobile records.') + '</p>' +
      '<div class="button-row" style="margin-top:13px"><button class="primary-button" type="button" data-action="retry-sync"' + (!queue.length || app.syncing ? ' disabled' : '') + '>' + icon('sync') + ' Retry</button><button class="secondary-button" type="button" data-action="toggle-queue">' + icon('eye') + ' View queue</button></div>' +
      (conflictCount ? '<div class="gps-accuracy-notice">' + icon('warning') + '<span>' + conflictCount + ' conflict' + (conflictCount === 1 ? '' : 's') + ' need a deliberate decision. Nothing has been overwritten.</span></div>' : '') +
      (app.overlay.showQueue ? '<div class="queue-list">' + (queue.length ? queue.map(queueRowHtml).join('') : '<div class="empty-state"><strong>Queue is clear</strong>Completed uploads are not silently retained here.</div>') + '</div>' : '');
  }
  function queueRowHtml(item) {
    const conflict = item.status === 'conflict';
    const failed = item.status === 'failed';
    const state = conflict ? 'Conflict' : failed ? 'Retry needed' : item.status === 'syncing' ? 'Syncing' : 'Queued';
    const action = conflict ? 'open-conflict' : 'noop';
    return '<button class="queue-row" type="button" data-action="' + action + '" data-value="' + attr(item.id) + '"><span class="queue-row-icon ' + (conflict ? 'danger' : failed ? 'warning' : '') + '">' + icon(conflict ? 'warning' : failed ? 'clock' : 'offline') + '</span><span><span class="queue-row-name">' + esc(item.schoolName || 'Inspection') + '</span><span class="queue-row-copy">' + esc(new Date(item.createdAt || Date.now()).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })) + (item.lastError ? ' · ' + esc(item.lastError) : '') + '</span></span><span class="queue-row-state">' + state + '</span></button>';
  }
  function packSheetHtml() {
    const choices = packChoices();
    const selected = app.overlay.selectedPackIds || [];
    const selectedItems = choices.filter(function (c) { return selected.indexOf(String(c.school.id)) !== -1; });
    const estimate = Math.max(2, 4 + selectedItems.length * 1.4).toFixed(1);
    return sheetHeader('Offline assignment pack', 'Choose records to keep available before entering poor coverage.') +
      '<div class="pack-includes"><span>' + icon('check') + ' School information and known inspection history</span><span>' + icon('check') + ' Required mobile form and assignment details</span><span>' + icon('check') + ' School coordinates for the lightweight offline map</span></div><div class="pack-list">' + choices.map(function (item) {
      const selectedClass = selected.indexOf(String(item.school.id)) !== -1 ? ' selected' : '';
      return '<button type="button" class="pack-school' + selectedClass + '" data-action="toggle-pack-school" data-school-id="' + attr(item.school.id) + '"><span class="pack-check">' + icon('check') + '</span><span class="pack-school-main"><span class="pack-school-name">' + esc(item.school.name) + '</span><span class="pack-school-copy">' + esc(item.copy) + '</span></span><span class="pack-size">~1.4 MB</span></button>';
    }).join('') + '</div><div class="sync-connection"><span class="sync-connection-label">Approx. download</span><b class="sync-connection-value">' + estimate + ' MB</b></div><p class="prefill-note">' + icon('info') + 'Recently viewed map tiles are cached by the installed app; downloaded school locations remain available even without tiles.</p><div class="button-row" style="margin-top:12px"><button class="secondary-button" type="button" data-action="close-overlay">Cancel</button><button class="primary-button green" type="button" data-action="download-pack"' + (!selectedItems.length ? ' disabled' : '') + '>' + icon('download') + ' Download for offline</button></div>';
  }
  function performanceSheetHtml() {
    const effective = effectiveQuality();
    const choices = [
      ['auto', 'Auto', 'Adapts to battery saving, network, motion, and device capability.', effective === 'auto' ? 'Active' : 'Using ' + qualityLabel(effective)],
      ['high', 'High', '3D terrain and richer map effects when this device can support them.', effective === 'high' ? 'Active' : 'Manual'],
      ['balanced', 'Balanced', '2D-first map, clustered schools, and reduced effects.', effective === 'balanced' ? 'Active' : 'Manual'],
      ['battery', 'Battery saver', 'Minimal effects, 2D rendering, and aggressive clustering.', effective === 'battery' ? 'Active' : 'Manual'],
    ];
    return sheetHeader('Map performance', 'A slow phone should get a useful map, not a frozen canvas.') + '<div class="performance-mode-list">' + choices.map(function (row) {
      const selected = app.qualityPreference === row[0];
      return '<button class="performance-choice' + (selected ? ' active' : '') + '" type="button" data-action="set-quality" data-value="' + row[0] + '"><span class="performance-radio"></span><span><span class="performance-name">' + esc(row[1]) + '</span><span class="performance-copy">' + esc(row[2]) + '</span></span><span class="performance-value">' + esc(row[3]) + '</span></button>';
    }).join('') + '</div><p class="sheet-section-title">Detected capability</p><div class="capability-grid">' + capabilityHtml('WebGL', app.device.webgl ? 'Available' : 'Not available') + capabilityHtml('Memory', app.device.memory ? app.device.memory + ' GB reported' : 'Not reported') + capabilityHtml('Connection', app.connection.type || 'Unknown') + capabilityHtml('Motion', app.device.reducedMotion ? 'Reduced motion' : 'Normal') + '</div>';
  }
  function capabilityHtml(label, value) { return '<div class="capability"><b>' + esc(label) + '</b><span>' + esc(value) + '</span></div>'; }
  function notificationSheetHtml() {
    const enabled = app.notificationPreference.enabled;
    return sheetHeader('Notifications', 'Choose useful operational notifications. Godseye never auto-submits a record from a notification.') +
      '<div class="layer-toggle"><span class="layer-name">' + icon('bell') + 'Device notifications</span><button class="switch' + (enabled ? ' on' : '') + '" type="button" data-action="toggle-notifications" role="switch" aria-checked="' + enabled + '"><i></i></button></div>' +
      '<div class="layer-toggle"><span class="layer-name">' + icon('tasks') + 'New assignments</span><button class="switch' + (app.notificationPreference.assignments ? ' on' : '') + '" type="button" data-action="toggle-notification-pref" data-value="assignments"><i></i></button></div>' +
      '<div class="layer-toggle"><span class="layer-name">' + icon('locate') + 'Nearby critical school</span><button class="switch' + (app.notificationPreference.nearby ? ' on' : '') + '" type="button" data-action="toggle-notification-pref" data-value="nearby"><i></i></button></div>' +
      '<div class="layer-toggle"><span class="layer-name">' + icon('sync') + 'Sync complete</span><button class="switch' + (app.notificationPreference.sync ? ' on' : '') + '" type="button" data-action="toggle-notification-pref" data-value="sync"><i></i></button></div>' +
      '<p class="prefill-note">' + icon('info') + 'Push messages are shown when delivery is configured by the KEDIS service. Permission is controlled by this device.</p>';
  }
  function deviceSheetHtml() {
    return sheetHeader('Device readiness', 'Godseye checks capability before enabling heavier map features.') +
      '<div class="capability-grid">' + capabilityHtml('Screen', app.device.screenClass) + capabilityHtml('WebGL', app.device.webgl ? 'Ready for map rendering' : 'List fallback enabled') + capabilityHtml('Network', app.online ? (app.connection.type || 'Online') : 'Offline') + capabilityHtml('Offline storage', runtime.dbFailed ? 'Unavailable' : 'IndexedDB ready') + capabilityHtml('GPS', 'geolocation' in navigator ? 'Available with permission' : 'Not supported') + capabilityHtml('Camera', 'mediaDevices' in navigator || 'capture' in document.createElement('input') ? 'Available with permission' : 'Use file picker') + '</div><div class="gps-accuracy-notice">' + icon('shield') + '<span><strong>Privacy by design.</strong><br>GPS and evidence stay on the device until you choose to submit or synchronize the inspection.</span></div>';
  }
  function reportsSheetHtml() {
    const isManager = app.role === 'management';
    return sheetHeader('Mobile reporting', isManager ? 'Export a simple approved view from the current KEDIS records.' : 'Export a simple summary of field records available to you.') +
      '<div class="more-list">' +
      moreRow('export-schools', 'report', isManager ? 'Export school snapshot' : 'Export field school snapshot', 'CSV from currently downloaded records', 'blue', '') +
      moreRow('export-inspections', 'tasks', 'Export inspection records', 'CSV for the records visible to this account', 'green', '') +
      moreRow('share-report', 'external', 'Share a mobile summary', 'Uses the device share sheet where supported', 'purple', '') +
      '</div><p class="prefill-note">' + icon('info') + 'For complex report construction and broad cross-county analysis, continue on desktop.</p><button class="secondary-button" style="width:100%;margin-top:12px" type="button" data-action="open-desktop">' + icon('external') + ' Continue on desktop</button>';
  }
  function analyticsSheetHtml() {
    const s = stats();
    return sheetHeader('Mobile analytics', 'Compact, map-first indicators based on the current KEDIS registry.') +
      '<div class="analytics-strip" style="margin-top:14px"><article class="analytics-card"><span class="analytics-label">Risk</span><b class="analytics-value down">' + s.critical + '</b><span class="analytics-copy">Critical records<br>Tap map to investigate</span></article><article class="analytics-card"><span class="analytics-label">Assignments</span><b class="analytics-value neutral">' + s.assignments + '</b><span class="analytics-copy">Active field work<br>Prioritized by distance</span></article><article class="analytics-card"><span class="analytics-label">Completion</span><b class="analytics-value up">' + s.completedToday + '</b><span class="analytics-copy">Completed today<br>Current account scope</span></article></div><div class="button-row" style="margin-top:14px"><button class="secondary-button" type="button" data-action="filter-map" data-filter="critical">' + icon('map') + ' Critical map</button><button class="secondary-button" type="button" data-action="tab" data-tab="tasks">' + icon('tasks') + ' Field Mode</button></div>';
  }
  function predictionsSheetHtml() {
    const data = predictionData();
    if (!data) return sheetHeader('Predicted risks', 'Predictions need downloaded school records.');
    const rows = data.topRisks.slice(0, 6);
    return sheetHeader('Predicted risks', 'These are model estimates based on registry conditions, capacity, and inspection signals. They are not confirmed facts.') +
      '<div class="queue-list">' + rows.map(function (p) { const school = schoolById(p.schoolId); return '<button class="queue-row" type="button" data-action="open-school" data-school-id="' + attr(p.schoolId) + '"><span class="queue-row-icon ' + (p.predictedRisk === 'CRITICAL' ? 'danger' : 'warning') + '">' + icon('star') + '</span><span><span class="queue-row-name">' + esc(p.schoolName) + '</span><span class="queue-row-copy">Prediction: ' + esc(p.predictedRisk) + ' · confidence ' + esc(p.confidence) + '%</span></span><span class="queue-row-state">' + esc(school ? healthMeta(school.health).short : '') + '</span></button>'; }).join('') + '</div><div class="button-row" style="margin-top:13px"><button class="secondary-button" type="button" data-action="show-predictions">' + icon('map') + ' Show on map</button><button class="secondary-button" type="button" data-action="via-query" data-query="Why are these schools predicted to be at risk?">' + icon('via') + ' Ask VIA why</button></div>';
  }
  function conflictSheetHtml(queueId) {
    const item = app.queue.find(function (q) { return String(q.id) === String(queueId); });
    if (!item) return sheetHeader('Conflict resolved', 'This queued record is no longer on the device.');
    const c = item.conflict || {};
    const server = c.server || {};
    const local = c.local || item.payload || {};
    return sheetHeader('Sync conflict', item.schoolName || 'Inspection') +
      '<p class="sheet-text" style="margin-top:14px">A server record changed after this local inspection was prepared. Godseye has preserved both versions and will not overwrite either without your choice.</p><div class="conflict-diff"><div class="conflict-side server"><b>Server version</b><span>Score: ' + esc(server.score == null ? 'Not supplied' : server.score + '%') + '<br>Status: ' + esc(server.status || server.health || 'Current') + '</span></div><div class="conflict-side local"><b>Local version</b><span>Base score: ' + esc(local.baseScore == null ? 'Not supplied' : local.baseScore + '%') + '<br>Inspection: ' + esc(local.inspection && local.inspection.status || 'Completed') + '</span></div></div><p class="sheet-section-title">Choose deliberately</p><div class="button-row"><button class="secondary-button" type="button" data-action="keep-server" data-value="' + attr(item.id) + '">Keep server</button><button class="primary-button" type="button" data-action="keep-local" data-value="' + attr(item.id) + '">Keep local</button></div><button class="secondary-button" style="width:100%;margin-top:9px" type="button" data-action="review-conflict" data-value="' + attr(item.id) + '">' + icon('eye') + ' Review differences</button>';
  }
  function observationSheetHtml() {
    return sheetHeader('Save observation', 'VIA will prepare an observation, but you confirm before it becomes part of an inspection.') +
      '<label class="form-label">Observation</label><textarea id="viaObservationText" class="note-input" placeholder="For example: Water source is not functional.">' + esc(app.overlay.text || '') + '</textarea><p class="prefill-note">' + icon('shield') + 'This does not change a school record. It is added only to an inspection you explicitly start and submit.</p><div class="button-row" style="margin-top:12px"><button class="secondary-button" type="button" data-action="close-overlay">Cancel</button><button class="primary-button" type="button" data-action="observation-to-wizard">Choose inspection</button></div>';
  }

  /* ---------------------------------------------------------------------- */
  /* Map                                                                     */
  /* ---------------------------------------------------------------------- */
  function destroyMap() {
    if (!runtime.map) return;
    try {
      const center = runtime.map.getCenter && runtime.map.getCenter();
      if (center) app.mapView = { center: [center.lng, center.lat], zoom: runtime.map.getZoom() };
    } catch (_) {}
    try { runtime.map.remove(); } catch (_) {}
    runtime.map = null;
    runtime.mapReady = false;
  }
  function ensureMapbox() {
    if (window.mapboxgl) return Promise.resolve(window.mapboxgl);
    if (runtime.mapboxPromise) return runtime.mapboxPromise;
    runtime.mapboxPromise = new Promise(function (resolve, reject) {
      const finish = function () { if (window.mapboxgl) resolve(window.mapboxgl); else reject(new Error('Map engine unavailable')); };
      if (!document.querySelector('link[data-mobile-mapbox]')) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/mapbox-gl@3.7.0/dist/mapbox-gl.css';
        link.setAttribute('data-mobile-mapbox', '1');
        document.head.appendChild(link);
      }
      const urls = ['https://unpkg.com/mapbox-gl@3.7.0/dist/mapbox-gl.js', 'https://cdn.jsdelivr.net/npm/mapbox-gl@3.7.0/dist/mapbox-gl.js'];
      let i = 0;
      const next = function () {
        if (window.mapboxgl) { finish(); return; }
        if (i >= urls.length) { reject(new Error('Map engine could not load')); return; }
        const script = document.createElement('script');
        script.src = urls[i++];
        script.async = true;
        script.onload = finish;
        script.onerror = next;
        document.head.appendChild(script);
      };
      next();
    });
    return runtime.mapboxPromise;
  }
  function mapStyle() {
    return app.layers.satellite ? 'mapbox://styles/mapbox/satellite-streets-v12' : 'mapbox://styles/mapbox/dark-v11';
  }
  async function initMap() {
    if (app.activeTab !== 'map' || !document.getElementById('fieldMobileMap')) return;
    if (!app.device.webgl) { showMapFallback('This device does not expose WebGL, so Godseye is keeping the nearby school list responsive.'); return; }
    try {
      const mapboxgl = await ensureMapbox();
      const cfg = window.KEDIS_MAP_CONFIG || {};
      if (cfg.mapboxToken) mapboxgl.accessToken = cfg.mapboxToken;
      const start = app.mapView || { center: [35.2, -0.38], zoom: 9.5 };
      const map = new mapboxgl.Map({
        container: 'fieldMobileMap', style: mapStyle(), center: start.center, zoom: start.zoom,
        attributionControl: true, cooperativeGestures: false, pitchWithRotate: effectiveQuality() === 'high', maxPitch: effectiveQuality() === 'high' ? 52 : 0,
      });
      runtime.map = map;
      map.on('error', function (event) {
        if (event && event.error && /webgl|context|style/i.test(String(event.error.message || event.error))) showMapFallback('The map renderer could not start. Nearby schools remain available in the mobile list.');
      });
      map.on('load', function () {
        if (runtime.map !== map) return;
        runtime.mapReady = true;
        installMobileMapSources();
        map.on('moveend', updateMapSummary);
        map.on('click', function (event) { handleMapClick(event); });
        bindLongPress(map);
        applyTerrainMode();
      });
    } catch (error) {
      showMapFallback('The lightweight map could not load. Your downloaded school records and field forms still work.');
    }
  }
  function showMapFallback(message) {
    const el = document.getElementById('fieldMobileMap');
    if (!el) return;
    el.innerHTML = '<div class="map-fallback"><div class="map-fallback-inner"><div class="map-fallback-icon">' + icon('map') + '</div><h2>Lightweight map fallback</h2><p>' + esc(message) + '</p><button class="secondary-button" type="button" data-action="locate">' + icon('locate') + ' Find nearby schools</button></div></div>';
  }
  function installMobileMapSources() {
    const map = runtime.map;
    if (!map || !runtime.mapReady) return;
    const quality = effectiveQuality();
    const cluster = quality !== 'high';
    const features = mapSchools().map(function (school) {
      return { type: 'Feature', properties: { id: String(school.id), health: school.health || 'warning', score: n(school.score), name: school.name || '' }, geometry: { type: 'Point', coordinates: [n(school.lng), n(school.lat)] } };
    });
    const data = { type: 'FeatureCollection', features: features };
    if (map.getSource('mobile-schools')) map.getSource('mobile-schools').setData(data);
    else map.addSource('mobile-schools', { type: 'geojson', data: data, cluster: cluster, clusterRadius: quality === 'battery' ? 62 : 45, clusterMaxZoom: 13 });
    removeMapLayer('mobile-clusters'); removeMapLayer('mobile-cluster-count'); removeMapLayer('mobile-school-points');
    if (cluster) {
      map.addLayer({ id: 'mobile-clusters', type: 'circle', source: 'mobile-schools', filter: ['has', 'point_count'], paint: { 'circle-color': '#2b79d8', 'circle-radius': ['step', ['get', 'point_count'], 18, 20, 23, 70, 28], 'circle-stroke-color': 'rgba(230,246,255,.76)', 'circle-stroke-width': 1.2, 'circle-opacity': .90 } });
      map.addLayer({ id: 'mobile-cluster-count', type: 'symbol', source: 'mobile-schools', filter: ['has', 'point_count'], layout: { 'text-field': '{point_count_abbreviated}', 'text-font': ['DIN Offc Pro Medium', 'Arial Unicode MS Bold'], 'text-size': 12 }, paint: { 'text-color': '#ffffff' } });
    }
    const risk = app.layers.risk;
    map.addLayer({ id: 'mobile-school-points', type: 'circle', source: 'mobile-schools', filter: ['!', ['has', 'point_count']], layout: { visibility: app.layers.schools ? 'visible' : 'none' }, paint: { 'circle-radius': quality === 'battery' ? 4 : ['case', ['==', ['get', 'health'], 'critical'], 7, ['==', ['get', 'health'], 'warning'], 5.5, 4.5], 'circle-color': risk ? ['case', ['==', ['get', 'health'], 'critical'], '#ff7777', ['==', ['get', 'health'], 'warning'], '#ffc45b', '#4bd89d'] : '#62a8ff', 'circle-stroke-color': '#06111c', 'circle-stroke-width': 1.4, 'circle-opacity': .94 } });
    installLocationSource();
    installTaskSource();
    installPredictionSource();
    Object.keys(runtime.layerData).forEach(function (key) { installReferenceLayer(key, runtime.layerData[key]); });
    updateMapSummary();
  }
  function removeMapLayer(id) { try { if (runtime.map && runtime.map.getLayer(id)) runtime.map.removeLayer(id); } catch (_) {} }
  function removeMapSource(id) { try { if (runtime.map && runtime.map.getSource(id)) runtime.map.removeSource(id); } catch (_) {} }
  function applyTerrainMode() {
    const map = runtime.map;
    if (!map || !runtime.mapReady) return;
    try {
      if (effectiveQuality() === 'high') {
        if (!map.getSource('mobile-terrain')) map.addSource('mobile-terrain', { type: 'raster-dem', url: 'mapbox://mapbox.mapbox-terrain-dem-v1', tileSize: 512, maxzoom: 14 });
        map.setTerrain({ source: 'mobile-terrain', exaggeration: 1.15 });
        map.setPitch(38);
      } else {
        map.setTerrain(null);
        map.setPitch(0);
      }
    } catch (_) {
      try { map.setPitch(0); } catch (_) {}
    }
  }
  function bindLongPress(map) {
    // Preserve normal pan/pinch gestures while giving a single-finger hold a
    // useful field affordance: a temporary coordinate pin for discussion or
    // a follow-up VIA request. It never changes an official school record.
    const canvas = map && map.getCanvas && map.getCanvas();
    if (!canvas || canvas.dataset.godseyeLongPress) return;
    canvas.dataset.godseyeLongPress = '1';
    let timer = null;
    let start = null;
    const cancel = function () { if (timer) clearTimeout(timer); timer = null; start = null; };
    canvas.addEventListener('touchstart', function (event) {
      if (!event.touches || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const rect = canvas.getBoundingClientRect();
      start = { x: touch.clientX - rect.left, y: touch.clientY - rect.top };
      timer = setTimeout(function () {
        if (!start || runtime.map !== map) return;
        try { setLongPressPin(map.unproject([start.x, start.y])); } catch (_) {}
        cancel();
      }, 620);
    }, { passive: true });
    canvas.addEventListener('touchmove', function (event) {
      if (!start || !event.touches || !event.touches[0]) return;
      const rect = canvas.getBoundingClientRect();
      const dx = event.touches[0].clientX - rect.left - start.x;
      const dy = event.touches[0].clientY - rect.top - start.y;
      if ((dx * dx + dy * dy) > 64) cancel();
    }, { passive: true });
    canvas.addEventListener('touchend', cancel, { passive: true });
    canvas.addEventListener('touchcancel', cancel, { passive: true });
  }
  function setLongPressPin(lngLat) {
    app.longPressPin = { lat: lngLat.lat, lng: lngLat.lng, timestamp: new Date().toISOString() };
    const map = runtime.map;
    if (!map || !runtime.mapReady) return;
    const data = { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [lngLat.lng, lngLat.lat] }, properties: {} }] };
    if (map.getSource('mobile-long-press')) map.getSource('mobile-long-press').setData(data);
    else map.addSource('mobile-long-press', { type: 'geojson', data: data });
    removeMapLayer('mobile-long-press');
    map.addLayer({ id: 'mobile-long-press', type: 'circle', source: 'mobile-long-press', paint: { 'circle-radius': 8, 'circle-color': '#b59cff', 'circle-stroke-color': '#f3ecff', 'circle-stroke-width': 2 } });
    showToast('Temporary coordinate pin placed. It has not changed any KEDIS record.', 'info');
  }
  function installLocationSource() {
    const map = runtime.map;
    if (!map || !runtime.mapReady) return;
    const loc = currentLocationPoint();
    const geo = { type: 'FeatureCollection', features: loc && app.layers.fieldAgents ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: [loc.lng, loc.lat] }, properties: { accuracy: app.location.accuracy || 0 } }] : [] };
    if (map.getSource('mobile-user-location')) map.getSource('mobile-user-location').setData(geo);
    else map.addSource('mobile-user-location', { type: 'geojson', data: geo });
    removeMapLayer('mobile-location-ring'); removeMapLayer('mobile-location-dot');
    map.addLayer({ id: 'mobile-location-ring', type: 'circle', source: 'mobile-user-location', paint: { 'circle-radius': 15, 'circle-color': '#62a8ff', 'circle-opacity': .20, 'circle-stroke-color': '#a7d2ff', 'circle-stroke-width': 1 } });
    map.addLayer({ id: 'mobile-location-dot', type: 'circle', source: 'mobile-user-location', paint: { 'circle-radius': 6, 'circle-color': '#e8f4ff', 'circle-stroke-color': '#287be3', 'circle-stroke-width': 4 } });
  }
  function installTaskSource() {
    const map = runtime.map;
    if (!map || !runtime.mapReady) return;
    const features = app.layers.inspections ? tasks().map(function (task) { return { type: 'Feature', geometry: { type: 'Point', coordinates: [n(task.school.lng), n(task.school.lat)] }, properties: { id: String(task.school.id) } }; }) : [];
    const geo = { type: 'FeatureCollection', features: features };
    if (map.getSource('mobile-inspections')) map.getSource('mobile-inspections').setData(geo);
    else map.addSource('mobile-inspections', { type: 'geojson', data: geo });
    removeMapLayer('mobile-inspection-rings');
    map.addLayer({ id: 'mobile-inspection-rings', type: 'circle', source: 'mobile-inspections', paint: { 'circle-radius': 12, 'circle-color': 'rgba(255,196,91,.1)', 'circle-stroke-color': '#ffc45b', 'circle-stroke-width': 2 } });
  }
  function installPredictionSource() {
    const map = runtime.map;
    if (!map || !runtime.mapReady) return;
    const prediction = predictionData();
    const features = app.layers.predictions && prediction ? prediction.all.filter(function (p) { return p.predictedRisk === 'HIGH' || p.predictedRisk === 'CRITICAL'; }).map(function (p) { const s = schoolById(p.schoolId); return s ? { type: 'Feature', properties: { risk: p.predictedRisk }, geometry: { type: 'Point', coordinates: [n(s.lng), n(s.lat)] } } : null; }).filter(Boolean) : [];
    const geo = { type: 'FeatureCollection', features: features };
    if (map.getSource('mobile-predictions')) map.getSource('mobile-predictions').setData(geo);
    else map.addSource('mobile-predictions', { type: 'geojson', data: geo });
    removeMapLayer('mobile-prediction-halo');
    map.addLayer({ id: 'mobile-prediction-halo', type: 'circle', source: 'mobile-predictions', paint: { 'circle-radius': ['case', ['==', ['get', 'risk'], 'CRITICAL'], 15, 11], 'circle-color': 'rgba(181,156,255,.18)', 'circle-stroke-color': '#b59cff', 'circle-stroke-width': 1.3 } });
  }
  function installReferenceLayer(key, data) {
    const map = runtime.map;
    if (!map || !runtime.mapReady || !data || !data.geojson) return;
    const id = 'mobile-reference-' + key;
    if (map.getSource(id)) map.getSource(id).setData(data.geojson);
    else map.addSource(id, { type: 'geojson', data: data.geojson });
    ['-line', '-fill', '-point'].forEach(function (s) { removeMapLayer(id + s); });
    const visible = !!app.layers[key];
    const sample = (data.geojson.features || []).find(function (f) { return f && f.geometry; });
    if (!sample) return;
    const type = sample.geometry.type;
    try {
      if (/LineString/.test(type)) map.addLayer({ id: id + '-line', type: 'line', source: id, layout: { visibility: visible ? 'visible' : 'none' }, paint: { 'line-color': key === 'roads' ? '#8da4b8' : '#67c8e8', 'line-width': key === 'roads' ? 1.4 : 1.8, 'line-opacity': .65 } });
      else if (/Polygon/.test(type)) map.addLayer({ id: id + '-fill', type: 'fill', source: id, layout: { visibility: visible ? 'visible' : 'none' }, paint: { 'fill-color': key === 'population' ? ['interpolate', ['linear'], ['coalesce', ['get', 'densityKm2'], 0], 0, '#355f85', 100, '#5d83cf', 600, '#b276b6'] : '#477da7', 'fill-opacity': .24, 'fill-outline-color': '#89b9e3' } });
      else map.addLayer({ id: id + '-point', type: 'circle', source: id, layout: { visibility: visible ? 'visible' : 'none' }, paint: { 'circle-radius': key === 'infrastructure' ? 4 : 3, 'circle-color': key === 'infrastructure' ? '#67d9d4' : '#b8a2ff', 'circle-stroke-color': '#06111c', 'circle-stroke-width': 1 } });
    } catch (_) {}
  }
  function updateMapSummary() {
    const map = runtime.map;
    const title = root.querySelector('.map-summary-title');
    const subtitle = root.querySelector('.map-summary-sub');
    if (!title || !subtitle) return;
    let count = mapSchools().length;
    if (map && map.getBounds) {
      try {
        const bounds = map.getBounds();
        count = mapSchools().filter(function (s) { return bounds.contains([n(s.lng), n(s.lat)]); }).length;
      } catch (_) {}
    }
    title.textContent = formatNum(count) + ' ' + (app.mapFilter === 'all' ? 'schools visible' : healthMeta(app.mapFilter).short.toLowerCase() + ' schools');
    subtitle.textContent = formatNum(stats().critical) + ' critical · ' + formatNum(stats().warning) + ' warning · ' + qualityLabel(effectiveQuality()) + ' mode';
  }
  function handleMapClick(event) {
    const map = runtime.map;
    if (!map) return;
    try {
      if (map.getLayer('mobile-clusters')) {
        const clusters = map.queryRenderedFeatures(event.point, { layers: ['mobile-clusters'] });
        if (clusters.length) {
          const clusterId = clusters[0].properties.cluster_id;
          map.getSource('mobile-schools').getClusterExpansionZoom(clusterId, function (_, zoom) { map.easeTo({ center: clusters[0].geometry.coordinates, zoom: zoom }); });
          return;
        }
      }
      const point = map.getLayer('mobile-school-points') ? map.queryRenderedFeatures(event.point, { layers: ['mobile-school-points'] }) : [];
      if (point.length) openSchool(point[0].properties.id);
    } catch (_) {}
  }
  async function toggleLayer(key) {
    app.layers[key] = !app.layers[key];
    writeJson('godseye-mobile-layers', app.layers);
    if (['infrastructure', 'roads', 'population'].indexOf(key) >= 0 && app.layers[key]) await loadMobileLayer(key);
    if (key === 'satellite') {
      render();
      return;
    }
    if (runtime.map && runtime.mapReady) {
      if (key === 'schools' || key === 'risk') installMobileMapSources();
      else if (key === 'fieldAgents') installLocationSource();
      else if (key === 'inspections') installTaskSource();
      else if (key === 'predictions') installPredictionSource();
      else if (runtime.layerData[key]) installReferenceLayer(key, runtime.layerData[key]);
    }
    if (app.overlay && app.overlay.type === 'layers') render();
  }
  async function loadMobileLayer(key) {
    if (runtime.layerData[key]) return runtime.layerData[key];
    if (!app.online) { showToast('That reference layer has not been downloaded on this device.', 'warning'); return null; }
    try {
      let data;
      if (key === 'infrastructure') data = await fetchJson('/api/spatial-layers?layer=facilities');
      else if (key === 'roads') data = await fetchJson('/api/spatial-layers?layer=roads');
      else if (key === 'population') data = await fetchJson('/api/worldpop?op=choropleth');
      if (key === 'population' && data && data.geojson) data = { geojson: data.geojson, count: (data.geojson.features || []).length };
      runtime.layerData[key] = data;
      await saveMeta('layer-' + key, data);
      return data;
    } catch (error) {
      showToast((error && error.message) || 'Could not load this map layer.', 'warning');
      app.layers[key] = false;
      writeJson('godseye-mobile-layers', app.layers);
      return null;
    }
  }
  function mapZoom(delta) { if (runtime.map) { try { runtime.map.zoomTo(runtime.map.getZoom() + delta, { duration: 250 }); } catch (_) {} } }

  /* ---------------------------------------------------------------------- */
  /* Location                                                                */
  /* ---------------------------------------------------------------------- */
  function locationAccuracyLabel() {
    if (!app.location) return 'unavailable';
    const accuracy = app.location.accuracy;
    return accuracy == null ? 'available' : '±' + Math.round(accuracy) + ' m';
  }
  function locateMe(options) {
    const silent = options && options.silent;
    if (!('geolocation' in navigator)) { if (!silent) showToast('This browser does not provide GPS location.', 'warning'); return; }
    if (!silent) showToast('Acquiring a GPS reading…', 'info');
    navigator.geolocation.getCurrentPosition(function (pos) {
      setLocation(pos.coords);
      if (!silent) {
        const p = currentLocationPoint();
        if (runtime.map && p) runtime.map.easeTo({ center: [p.lng, p.lat], zoom: Math.max(runtime.map.getZoom(), 14), duration: 550 });
        showToast('Location available · accuracy ' + (pos.coords.accuracy ? '±' + Math.round(pos.coords.accuracy) + ' m' : 'not reported'), pos.coords.accuracy > 100 ? 'warning' : 'success');
      }
      if (runtime.locationWatch == null && navigator.geolocation.watchPosition) {
        runtime.locationWatch = navigator.geolocation.watchPosition(function (next) { setLocation(next.coords, true); }, function () {}, { enableHighAccuracy: true, maximumAge: 30000, timeout: 15000 });
      }
    }, function (err) {
      if (!silent) showToast(err && err.code === 1 ? 'Location permission was not granted. You can still work without GPS.' : 'GPS is unavailable. Move to a clearer location and try again.', 'warning');
    }, { enableHighAccuracy: true, timeout: 14000, maximumAge: 30000 });
  }
  function setLocation(coords, quiet) {
    app.location = { lat: Number(coords.latitude), lng: Number(coords.longitude), accuracy: Number.isFinite(Number(coords.accuracy)) ? Number(coords.accuracy) : null, timestamp: new Date().toISOString(), source: 'device-gps' };
    saveMeta('last-location', app.location);
    if (runtime.map && runtime.mapReady) {
      installLocationSource();
      updateMapSummary();
      const label = root.querySelector('.map-place-label span');
      if (label) label.textContent = 'Location ' + locationAccuracyLabel();
    } else if (!quiet && app.activeTab !== 'map') render();
    maybeNearbyNotification();
  }
  function maybeNearbyNotification() {
    if (!app.notificationPreference.enabled || !app.notificationPreference.nearby || !app.location) return;
    const nearbyCritical = nearbySchools(1, 'critical')[0];
    if (nearbyCritical && nearbyCritical.distance <= 1 && Notification.permission === 'granted') {
      try { navigator.serviceWorker && navigator.serviceWorker.ready.then(function (reg) { reg.showNotification('Critical school nearby', { body: nearbyCritical.school.name + ' is ' + distanceLabel(nearbyCritical.distance) + ' away.', icon: '/assets/192.png', data: { url: '/mobile.html?school=' + nearbyCritical.school.id } }); }); } catch (_) {}
    }
  }

  /* ---------------------------------------------------------------------- */
  /* School, task, and inspection workflow                                  */
  /* ---------------------------------------------------------------------- */
  async function openSchool(id) {
    let school = schoolById(id);
    if (!school) { showToast('This school is not in the downloaded records.', 'warning'); return; }
    app.selectedSchool = school;
    app.overlay = { type: 'school', school: school, expanded: false };
    render();
    const detail = await loadSchoolDetail(id);
    if (detail && app.overlay && app.overlay.type === 'school' && String(app.overlay.school.id) === String(id)) {
      app.selectedSchool = detail;
      app.overlay.school = detail;
      render();
    }
  }
  function openTask(id) {
    const task = tasks().find(function (x) { return String(x.id) === String(id); });
    if (!task) { showToast('This assignment is not available in the current queue.', 'warning'); return; }
    app.overlay = { type: 'task', task: task };
    render();
  }
  function confirmInspection(schoolId, taskId) {
    const school = schoolById(schoolId);
    const task = taskId != null ? tasks().find(function (x) { return String(x.id) === String(taskId); }) : null;
    if (!school) return;
    app.overlay = { type: 'start-confirm', school: school, task: task || null };
    render();
  }
  async function beginWizard(schoolId, taskId) {
    const school = await loadSchoolDetail(schoolId) || schoolById(schoolId);
    if (!school) return;
    const task = taskId != null ? tasks().find(function (x) { return String(x.id) === String(taskId); }) : null;
    const fac = school.facilities || {};
    const classrooms = fac.classrooms || {};
    const wash = fac.washrooms || {};
    app.wizard = {
      school: school,
      task: task || null,
      step: 0,
      startedAt: new Date().toISOString(),
      prefillClassrooms: classrooms.count || null,
      data: {
        location: app.location ? Object.assign({}, app.location) : null,
        permanent: n(classrooms.count), temporary: 0,
        classroomCondition: ['good', 'warning', 'critical'].indexOf(classrooms.rating) >= 0 ? classrooms.rating : 'warning',
        water: 'unknown', waterSource: classrooms.water_source || 'unknown',
        sanitation: ['good', 'warning', 'critical'].indexOf(wash.rating) >= 0 ? wash.rating : 'warning',
        toilets: n(wash.count), safety: 'good', accessibility: 'accessible', evidenceCategory: 'Infrastructure', notes: '',
      },
      photos: [],
      baseScore: school.score,
    };
    app.overlay = { type: 'wizard' };
    render();
  }
  function wizardNext() {
    if (!app.wizard) return;
    if (app.wizard.step === 0 && !app.wizard.data.location) showToast('GPS is not available yet. You can continue, but the inspection will be marked without a GPS reading.', 'warning');
    app.wizard.step = Math.min(7, app.wizard.step + 1);
    render();
  }
  function wizardPrev() { if (!app.wizard) return; app.wizard.step = Math.max(0, app.wizard.step - 1); render(); }
  function wizardChoice(field, value) { if (!app.wizard) return; app.wizard.data[field] = value; render(); }
  function wizardStepper(field, delta) { if (!app.wizard) return; app.wizard.data[field] = Math.max(0, n(app.wizard.data[field]) + n(delta)); render(); }
  function wizardGps() {
    if (!app.wizard) return;
    if (!('geolocation' in navigator)) { showToast('GPS is not supported on this device.', 'warning'); return; }
    showToast('Acquiring a fresh GPS reading…', 'info');
    navigator.geolocation.getCurrentPosition(function (pos) {
      const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy, timestamp: new Date().toISOString(), source: 'device-gps' };
      app.wizard.data.location = loc;
      setLocation(pos.coords, true);
      render();
    }, function () { showToast('GPS could not be acquired. Move to a clearer place and retry.', 'warning'); }, { enableHighAccuracy: true, timeout: 14000, maximumAge: 0 });
  }
  async function optimizeEvidenceImage(file) {
    // A field camera can easily create 8–15 MB images. Keep visual evidence
    // useful on low-bandwidth phones without silently changing the original
    // category, timestamp, or GPS metadata. Older browsers simply retain the
    // original blob and the upload endpoint remains the fallback guard.
    if (!file || !/^image\//.test(file.type || '') || file.size <= 1200 * 1024 || !window.createImageBitmap) return file;
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      if (bitmap.close) bitmap.close();
      const compressed = await new Promise(function (resolve) { canvas.toBlob(resolve, 'image/jpeg', .78); });
      return compressed && compressed.size < file.size ? compressed : file;
    } catch (_) { return file; }
  }
  async function captureEvidence(files) {
    if (!app.wizard || !files || !files.length) return;
    const additions = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!/^image\//.test(file.type || '')) { showToast(file.name + ' is not an image.', 'warning'); continue; }
      const blob = await optimizeEvidenceImage(file);
      const id = 'evidence-' + Date.now() + '-' + Math.random().toString(16).slice(2);
      const filename = blob.type === 'image/jpeg' && file.type !== 'image/jpeg'
        ? String(file.name || 'field-evidence').replace(/\.[^.]+$/, '') + '.jpg'
        : (file.name || ('evidence-' + Date.now() + '.jpg'));
      const metadata = { id: id, blob: blob, filename: filename, mimeType: blob.type || file.type || 'image/jpeg', schoolId: app.wizard.school.id, schoolName: app.wizard.school.name, agent: app.user && app.user.displayName || 'Field Agent', category: app.wizard.data.evidenceCategory || 'Other', capturedAt: new Date().toISOString(), gps: app.wizard.data.location || null };
      const saved = await idbPut(STORES.evidence, metadata);
      if (!saved) { showToast('This browser could not store the photo offline.', 'warning'); continue; }
      additions.push({ id: id, preview: URL.createObjectURL(blob), category: metadata.category, filename: metadata.filename });
    }
    if (additions.length) { app.wizard.photos = app.wizard.photos.concat(additions); render(); }
  }
  async function removeEvidence(id) {
    if (!app.wizard) return;
    const photo = app.wizard.photos.find(function (p) { return p.id === id; });
    if (photo && photo.preview) try { URL.revokeObjectURL(photo.preview); } catch (_) {}
    app.wizard.photos = app.wizard.photos.filter(function (p) { return p.id !== id; });
    await idbDelete(STORES.evidence, id);
    render();
  }
  async function discardWizard() {
    const w = app.wizard;
    if (w) {
      for (let i = 0; i < (w.photos || []).length; i++) {
        const photo = w.photos[i];
        if (photo.preview) try { URL.revokeObjectURL(photo.preview); } catch (_) {}
        await idbDelete(STORES.evidence, photo.id);
      }
    }
    app.wizard = null;
    app.overlay = null;
    render();
    showToast('Inspection draft discarded. No record was submitted.', 'info');
  }
  async function submitWizard() {
    const w = app.wizard;
    if (!w) return;
    const d = w.data;
    const worst = [d.classroomCondition, d.sanitation, d.safety].indexOf('critical') >= 0 ? 'critical' : ([d.classroomCondition, d.sanitation, d.safety].indexOf('warning') >= 0 ? 'warning' : 'good');
    const photos = w.photos.map(function (p) { return p.id; });
    const payload = {
      schoolId: w.school.id,
      baseScore: w.baseScore,
      facilities: {
        classrooms: { rating: d.classroomCondition, count: n(d.permanent) + n(d.temporary), capacity: 0, waterSource: d.waterSource || '', electricity: '', notes: 'Water availability: ' + (d.water || 'unknown') + '. ' + (d.notes || '') },
        washrooms: { rating: d.sanitation, count: n(d.toilets), notes: 'Accessibility: ' + (d.accessibility || 'not recorded') + '. ' + (d.notes || '') },
        sportsFields: { rating: d.safety, notes: d.notes || '' },
      },
      capacity: { students: n(w.school.capacity && w.school.capacity.students), teachers: n(w.school.capacity && w.school.capacity.teachers), ratio: w.school.capacity && w.school.capacity.ratio || '' },
      contact: w.school.contact || '',
      address: w.school.address || '',
      inspection: { status: 'completed', type: 'routine', result: worst === 'good' ? 'pass' : 'conditional', scheduledAt: null, assignmentId: w.task && w.task.id || null },
      gps: d.location ? { lat: d.location.lat, lng: d.location.lng, accuracy: d.location.accuracy, timestamp: d.location.timestamp, source: d.location.source || 'device-gps' } : null,
      capturedAt: new Date().toISOString(),
      submittedBy: app.user && app.user.displayName || 'Field Agent',
      evidence: w.photos.map(function (p) { return { evidenceId: p.id, category: p.category, filename: p.filename }; }),
    };
    const record = { id: 'queue-' + Date.now() + '-' + Math.random().toString(16).slice(2), kind: 'assessment', schoolId: w.school.id, schoolName: w.school.name, payload: payload, evidenceIds: photos, createdAt: Date.now(), status: 'queued', attempts: 0, lastError: null };
    const saved = await idbPut(STORES.queue, record);
    if (!saved) { showToast('The device could not queue this inspection. Keep this page open and try again.', 'danger'); return; }
    app.queue.push(record);
    app.wizard = null;
    app.overlay = null;
    app.activeTab = 'tasks';
    render();
    showToast(app.online ? 'Inspection saved locally and ready to sync.' : 'Offline — inspection and evidence are safely queued on this device.', 'success');
    registerBackgroundSync();
    if (app.online) flushQueue(false);
  }

  /* ---------------------------------------------------------------------- */
  /* Offline queue / upload                                                  */
  /* ---------------------------------------------------------------------- */
  function blobToDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
  async function uploadEvidence(evidence) {
    const dataUrl = await blobToDataUrl(evidence.blob);
    const data = await fetchJson('/api/upload', { method: 'POST', headers: apiHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ file: dataUrl, filename: evidence.filename || 'field-evidence.jpg' }) });
    if (!data || !data.url) throw new Error('Evidence upload did not return a file URL');
    return { url: data.url, meta: { category: evidence.category, filename: evidence.filename, capturedAt: evidence.capturedAt, gps: evidence.gps || null } };
  }
  async function syncOne(record) {
    const evidence = [];
    for (let i = 0; i < (record.evidenceIds || []).length; i++) {
      const item = await idbGet(STORES.evidence, record.evidenceIds[i]);
      if (item) evidence.push(item);
    }
    const uploads = [];
    for (let i = 0; i < evidence.length; i++) uploads.push(await uploadEvidence(evidence[i]));
    const payload = Object.assign({}, record.payload, { photos: uploads.map(function (x) { return x.url; }), evidence: uploads.map(function (x) { return x.meta; }) });
    if (record.force) payload.force = true;
    return fetchJson('/api/assessment', { method: 'POST', headers: apiHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify(payload) });
  }
  async function flushQueue(manual) {
    if (app.syncing) return;
    if (!app.online) { if (manual) showToast('Still offline. Your records remain queued and safe.', 'warning'); return; }
    const records = app.queue.filter(function (q) { return q.status !== 'conflict'; });
    if (!records.length) { if (manual) showToast('The sync queue is already clear.', 'success'); return; }
    app.syncing = true;
    app.syncProgress = 0;
    if (app.activeTab !== 'map') render();
    let complete = 0;
    for (let i = 0; i < records.length; i++) {
      const record = records[i];
      record.status = 'syncing';
      await idbPut(STORES.queue, record);
      try {
        const result = await syncOne(record);
        complete++;
        app.syncProgress = Math.round((complete / records.length) * 100);
        app.inspections = app.inspections.filter(function (x) { return String(x.id) !== String(record.payload.inspection && record.payload.inspection.assignmentId); });
        if (result && result.inspection) app.inspections.unshift(Object.assign({}, result.inspection, { schoolId: record.schoolId, schoolName: record.schoolName, date: String(result.inspection.submittedAt || new Date().toISOString()).slice(0, 10) }));
        if (result && result.school) mergeServerSchool(result.school);
        await idbDelete(STORES.queue, record.id);
        for (let e = 0; e < (record.evidenceIds || []).length; e++) await idbDelete(STORES.evidence, record.evidenceIds[e]);
        app.queue = app.queue.filter(function (q) { return q.id !== record.id; });
      } catch (error) {
        record.attempts = n(record.attempts) + 1;
        record.lastError = error.message || 'Sync failed';
        if (error.status === 409) {
          record.status = 'conflict';
          record.conflict = error.data || {};
          showToast('A server change conflicts with ' + record.schoolName + '. Review is required.', 'warning');
        } else {
          record.status = 'failed';
          if (!app.online || error.status === 0) showToast('Connection changed. Remaining records stay queued.', 'warning');
          else showToast('Could not sync ' + record.schoolName + '. It remains safely queued.', 'warning');
        }
        await idbPut(STORES.queue, record);
        const index = app.queue.findIndex(function (q) { return q.id === record.id; });
        if (index >= 0) app.queue[index] = record;
        if (!app.online || error.status !== 409) break;
      }
    }
    app.syncing = false;
    app.syncProgress = 0;
    await saveMeta('snapshot', { schools: app.schools, constituencies: app.constituencies, inspections: app.inspections, fetchedAt: app.fetchedAt });
    if (app.activeTab !== 'map' || app.overlay) render();
    if (complete) {
      showToast(complete + ' inspection' + (complete === 1 ? '' : 's') + ' synced successfully.', 'success');
      notifySyncComplete(complete);
    }
  }
  function mergeServerSchool(server) {
    if (!server) return;
    const normalized = {
      id: server.id, name: server.name, phase: server.phase, constituency: server.constituency_id || server.constituency,
      lat: server.lat, lng: server.lng, health: server.health, score: server.score, address: server.address, contact: server.contact,
      photos: server.photos || '', facilities: server.facilities || {}, capacity: { students: server.students, teachers: server.teachers, ratio: server.student_teacher_ratio != null ? server.student_teacher_ratio + ':1' : (server.capacity && server.capacity.ratio) },
    };
    const idx = app.schools.findIndex(function (s) { return String(s.id) === String(normalized.id); });
    if (idx >= 0) app.schools[idx] = Object.assign({}, app.schools[idx], normalized);
  }
  function registerBackgroundSync() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.ready.then(function (registration) {
      if (registration.sync && registration.sync.register) return registration.sync.register('godseye-field-sync');
    }).catch(function () {});
  }
  function notifySyncComplete(count) {
    if (!app.notificationPreference.enabled || !app.notificationPreference.sync || Notification.permission !== 'granted') return;
    try {
      navigator.serviceWorker.ready.then(function (reg) {
        return reg.showNotification('Godseye sync complete', { body: count + ' record' + (count === 1 ? '' : 's') + ' uploaded.', icon: '/assets/192.png', data: { url: '/mobile.html' } });
      });
    } catch (_) {}
  }
  async function keepServer(queueId) {
    const record = app.queue.find(function (q) { return String(q.id) === String(queueId); });
    if (!record) return;
    for (let i = 0; i < (record.evidenceIds || []).length; i++) await idbDelete(STORES.evidence, record.evidenceIds[i]);
    await idbDelete(STORES.queue, record.id);
    app.queue = app.queue.filter(function (q) { return q.id !== record.id; });
    app.overlay = null;
    render();
    showToast('You chose the server version. The local conflicting record was removed only after your decision.', 'info');
  }
  async function keepLocal(queueId) {
    const record = app.queue.find(function (q) { return String(q.id) === String(queueId); });
    if (!record) return;
    record.force = true;
    record.status = 'queued';
    record.lastError = null;
    record.conflict = null;
    await idbPut(STORES.queue, record);
    app.overlay = null;
    render();
    showToast('Local version selected. It will be submitted after a final retry.', 'info');
    if (app.online) flushQueue(true);
  }

  /* ---------------------------------------------------------------------- */
  /* Offline packs                                                           */
  /* ---------------------------------------------------------------------- */
  function packChoices() {
    const assigned = tasks().map(function (task) { return { school: task.school, copy: 'Assignment · ' + dateLabel(task.scheduledAt) }; });
    if (assigned.length) return assigned.slice(0, 8);
    const selected = app.selectedSchool ? [{ school: app.selectedSchool, copy: 'Selected school record' }] : [];
    const critical = app.schools.filter(function (s) { return s.health === 'critical'; }).slice(0, 5).map(function (school) { return { school: school, copy: 'Priority record · not assigned' }; });
    const seen = {};
    return selected.concat(critical).filter(function (item) { if (seen[item.school.id]) return false; seen[item.school.id] = true; return true; });
  }
  function openPack() {
    const defaults = packChoices().slice(0, Math.min(3, packChoices().length)).map(function (x) { return String(x.school.id); });
    app.overlay = { type: 'pack', selectedPackIds: defaults };
    render();
  }
  async function downloadPack() {
    const ids = app.overlay && app.overlay.selectedPackIds || [];
    const schools = ids.map(schoolById).filter(Boolean);
    if (!schools.length) return;
    const id = 'pack-' + Date.now();
    const pack = { id: id, label: schools.length + ' school' + (schools.length === 1 ? '' : 's') + ' · ' + new Date().toLocaleDateString(), schools: schools, inspections: app.inspections.filter(function (i) { return ids.indexOf(String(i.schoolId)) >= 0; }), mapAreas: schools.map(function (s) { return { lat: s.lat, lng: s.lng, schoolId: s.id }; }), savedAt: Date.now(), approximateMb: Math.max(2, 4 + schools.length * 1.4).toFixed(1) };
    await idbPut(STORES.packs, pack);
    app.packs.unshift(pack);
    app.overlay = null;
    render();
    showToast('Offline pack saved. School records and form data are now available on this device.', 'success');
  }

  /* ---------------------------------------------------------------------- */
  /* VIA                                                                     */
  /* ---------------------------------------------------------------------- */
  function initialViaMessages() {
    return [{ role: 'assistant', text: 'I’m VIA, your field intelligence assistant. Ask what is nearby, what needs attention, where your next assignment is, or what has not synced.', time: 'Ready', actions: [] }];
  }
  async function runVia(query) {
    const text = String(query || '').trim();
    if (!text) return;
    if (!app.viaMessages.length) app.viaMessages = initialViaMessages();
    app.viaMessages.push({ role: 'user', text: text, time: 'You' });
    app.viaBusy = true;
    if (app.activeTab !== 'via') app.activeTab = 'via';
    app.overlay = null;
    render();
    const answer = await localViaAnswer(text);
    app.viaBusy = false;
    app.viaMessages.push(answer);
    render();
  }
  async function localViaAnswer(query) {
    const q = query.toLowerCase();
    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const action = function (label, name, props) { return Object.assign({ label: label, action: name }, props || {}); };
    if (/(near me|nearby).*(inspect|inspection)|(inspect|inspection).*?(near me|nearby)/.test(q)) {
      if (!app.location) {
        locateMe();
        return { role: 'assistant', text: 'I need your device location before I can identify inspections near you. I have requested it; no assignment is changed.', time: stamp, actions: [action('Locate me', 'locate')] };
      }
      const nearbyTasks = tasks().filter(function (task) { return task.distance != null && task.distance <= 5; });
      return { role: 'assistant', text: nearbyTasks.length ? 'There are ' + nearbyTasks.length + ' assigned inspection' + (nearbyTasks.length === 1 ? '' : 's') + ' within 5 km: ' + nearbyTasks.map(function (task) { return task.school.name; }).join(', ') + '.' : 'There are no assigned inspections within 5 km in the downloaded records. I can show critical nearby schools, but I will not label them as assignments.', time: stamp, actions: [action('Open Field Mode', 'tab', { value: 'tasks' })] };
    }
    if (/nearest.*critical|critical.*nearest|take me.*critical/.test(q)) {
      if (!app.location) {
        locateMe();
        return { role: 'assistant', text: 'Allow location and I can find the nearest critical school in downloaded KEDIS records.', time: stamp, actions: [action('Locate me', 'locate')] };
      }
      const closest = nearbySchools(1, 'critical')[0];
      return { role: 'assistant', text: closest ? 'The nearest critical school in the downloaded records is ' + closest.school.name + ', ' + distanceLabel(closest.distance) + ' away.' : 'No critical school coordinate is available near your current location.', time: stamp, actions: closest ? [action('Open school', 'open-school', { schoolId: closest.school.id }), action('Navigate', 'navigate-school', { schoolId: closest.school.id })] : [] };
    }
    if (/near me|nearby|what.?s near/.test(q)) {
      if (!app.location) {
        locateMe();
        return { role: 'assistant', text: 'I need your device location to answer that. I’ve requested it; once you allow location, I can sort nearby schools, critical records, assignments, and agents by distance.', time: stamp, actions: [action('Locate me', 'locate')] };
      }
      const near = nearbySchools(4);
      const lines = near.length ? near.map(function (item) { return distanceLabel(item.distance) + ' · ' + item.school.name + ' · ' + healthMeta(item.school.health).short; }).join('\n') : 'No nearby school coordinates are available in the downloaded records.';
      return { role: 'assistant', text: 'Near you:\n' + lines, time: stamp, actions: [action('Show map', 'tab', { value: 'map' })] };
    }
    if (/(critical|high risk).*within|within.*(critical|high risk)/.test(q)) {
      const match = q.match(/within\s+(\d+(?:\.\d+)?)\s*(km|kilomet(?:er|re)?s?|m(?:eter|etre)?s?)/);
      const radius = match ? (match[2].charAt(0) === 'm' && match[2] !== 'km' ? Number(match[1]) / 1000 : Number(match[1])) : 5;
      if (!app.location) {
        locateMe();
        return { role: 'assistant', text: 'Allow location and I can filter critical schools within ' + radius + ' km.', time: stamp, actions: [action('Locate me', 'locate')] };
      }
      const nearbyCritical = nearbySchools(100, 'critical').filter(function (item) { return item.distance <= radius; });
      app.mapFilter = 'critical';
      app.mapRadiusKm = radius;
      return { role: 'assistant', text: nearbyCritical.length ? nearbyCritical.length + ' critical school' + (nearbyCritical.length === 1 ? '' : 's') + ' are within ' + radius + ' km in the downloaded registry.' : 'No critical school is within ' + radius + ' km in the downloaded registry.', time: stamp, actions: [action('Show filtered map', 'show-radius-critical', { value: radius })] };
    }
    if (/critical.*near|near.*critical|high risk.*near/.test(q)) {
      if (!app.location) locateMe();
      const near = nearbySchools(5, 'critical');
      app.mapFilter = 'critical';
      app.mapRadiusKm = null;
      return { role: 'assistant', text: near.length ? 'I found ' + near.length + ' critical school' + (near.length === 1 ? '' : 's') + ' in the nearby downloaded records. I can show the filtered map; remember that a risk label is a registry classification, not a current on-site confirmation.' : 'I could not find a nearby critical school in the downloaded records. Turn on location or refresh data when connected.', time: stamp, actions: [action('Show critical map', 'filter-map', { value: 'critical' })] };
    }
    if (/next assignment|my next|show.*assignment|assignments?/.test(q)) {
      const next = tasks()[0];
      if (!next) return { role: 'assistant', text: 'There is no scheduled assignment in the records available to this account. I can show nearby critical schools, but I will not present them as assigned work.', time: stamp, actions: [action('Open Field Mode', 'tab', { value: 'tasks' })] };
      return { role: 'assistant', text: 'Your next assignment is ' + next.school.name + '. ' + distanceLabel(next.distance) + ' away; ' + dateLabel(next.scheduledAt) + '. It is prioritized because of ' + (next.priority === 'critical' ? 'critical risk or an overdue deadline.' : 'its current priority and route order.'), time: stamp, actions: [action('Open assignment', 'open-task', { taskId: next.id }), action('Navigate', 'navigate-school', { schoolId: next.school.id })] };
    }
    if (/start.*inspection|start.*next/.test(q)) {
      const next = tasks()[0];
      if (!next) return { role: 'assistant', text: 'There is no scheduled assignment to start. Choose a school from the map if you are authorized to begin an unscheduled inspection.', time: stamp, actions: [action('Field Mode', 'tab', { value: 'tasks' })] };
      return { role: 'assistant', text: 'I found your next assignment: ' + next.school.name + '. I can open the inspection workflow, but starting and submitting remain your decision.', time: stamp, actions: [action('Review before start', 'confirm-inspect', { schoolId: next.school.id, taskId: next.id })] };
    }
    if (/navigate.*next|navigate me|directions/.test(q)) {
      const next = tasks()[0];
      if (!next) return { role: 'assistant', text: 'I need an assignment or selected school before opening navigation.', time: stamp, actions: [action('Open Field Mode', 'tab', { value: 'tasks' })] };
      return { role: 'assistant', text: 'I can hand off navigation to your preferred maps app for ' + next.school.name + '.', time: stamp, actions: [action('Navigate', 'navigate-school', { schoolId: next.school.id })] };
    }
    if (/what changed today|changed today|today.?s changes/.test(q)) {
      const completed = app.inspections.filter(function (item) { return String(item.date || '').slice(0, 10) === todayKey(); });
      return { role: 'assistant', text: completed.length ? completed.length + ' inspection record' + (completed.length === 1 ? ' was' : 's were') + ' captured today in the records available to this account. ' + completed.slice(0, 3).map(function (item) { return item.schoolName + ' · ' + item.status; }).join('; ') + '.' : 'No inspection changes dated today are available in the downloaded records. Syncing may reveal recent work from this account.', time: stamp, actions: [action('Open alerts', 'tab', { value: 'alerts' }), action('Open Sync Center', 'open-sync')] };
    }
    if (/what needs attention|needs attention|attention/.test(q)) {
      const s = stats();
      return { role: 'assistant', text: 'Current KEDIS registry: ' + s.critical + ' critical schools, ' + s.warning + ' warning schools, ' + s.due + ' inspection' + (s.due === 1 ? '' : 's') + ' due, and ' + app.queue.length + ' local sync item' + (app.queue.length === 1 ? '' : 's') + '. I can filter the map to critical records.', time: stamp, actions: [action('Critical map', 'filter-map', { value: 'critical' }), action('View alerts', 'tab', { value: 'alerts' })] };
    }
    if (/not synced|haven.?t synced|sync/.test(q)) {
      const conflicts = app.queue.filter(function (item) { return item.status === 'conflict'; }).length;
      return { role: 'assistant', text: app.queue.length + ' record' + (app.queue.length === 1 ? ' is' : 's are') + ' stored locally. ' + (conflicts ? conflicts + ' require conflict review. ' : '') + (app.online ? 'You can retry sync now.' : 'You are offline, so they will stay queued safely until connectivity returns.'), time: stamp, actions: [action('Open Sync Center', 'open-sync')] };
    }
    if (/completed today|how many.*completed/.test(q)) {
      return { role: 'assistant', text: 'This account has ' + stats().completedToday + ' completed inspection' + (stats().completedToday === 1 ? '' : 's') + ' recorded today in the available inspection data.', time: stamp, actions: [action('View Field Mode', 'tab', { value: 'tasks' })] };
    }
    if (/what.*inspect|need.*inspect/.test(q)) {
      const next = tasks()[0];
      const subject = next && next.school;
      return { role: 'assistant', text: subject ? 'For ' + subject.name + ', the mobile wizard guides you through GPS verification, classrooms, water, sanitation, safety, evidence, notes, and review. It uses touch controls first and keeps notes optional.' : 'The mobile inspection wizard guides GPS verification, classrooms, water, sanitation, safety, evidence, notes, and review.', time: stamp, actions: subject ? [action('Start review', 'confirm-inspect', { schoolId: subject.id, taskId: next.id })] : [] };
    }
    if (/save.*observation|water source.*not functional|observation/.test(q)) {
      return { role: 'assistant', text: 'I can prepare that observation for a field inspection. I will not commit consequential information without your confirmation.', time: stamp, actions: [action('Prepare observation', 'open-observation')] };
    }
    if (/show.*critical|critical schools|high risk/.test(q)) {
      app.mapFilter = 'critical';
      app.mapRadiusKm = null;
      return { role: 'assistant', text: 'I can filter the mobile map to the ' + stats().critical + ' critical records in the downloaded KEDIS registry.', time: stamp, actions: [action('Show critical map', 'filter-map', { value: 'critical' })] };
    }
    if (/predict|why/.test(q) && predictionData()) {
      const p = predictionData();
      return { role: 'assistant', text: 'Predictions are clearly labeled estimates. The 90-day risk model uses current school condition score, staffing pressure, registry health classification, and data confidence. It does not confirm an on-site condition.', time: stamp, actions: [action('View predicted risks', 'open-predictions')] };
    }
    if (app.online) {
      try {
        const response = await fetchJson('/api/via-text', { method: 'POST', headers: apiHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: query }] }], context: { currentView: 'mobile_field', summary: stats(), userLocation: app.location, selectedSchool: app.selectedSchool } }) });
        if (response && response.text) return { role: 'assistant', text: response.text, time: stamp, actions: [] };
      } catch (_) {}
    }
    return { role: 'assistant', text: 'I can help with nearby schools, critical records, assignments, inspections, navigation, sync status, and predictive context. Try “What’s near me?” or “What needs attention?”.', time: stamp, actions: [] };
  }
  function startVoice() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) { showToast('Voice input is not available in this browser. You can still type a command.', 'warning'); return; }
    const button = root.querySelector('.via-voice');
    const recognition = new Recognition();
    recognition.lang = 'en-KE';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    if (button) button.classList.add('listening');
    recognition.onresult = function (event) {
      const text = event.results && event.results[0] && event.results[0][0] && event.results[0][0].transcript;
      if (text) runVia(text);
    };
    recognition.onerror = function () { showToast('Voice input was unavailable. Try typing your command.', 'warning'); };
    recognition.onend = function () { if (button) button.classList.remove('listening'); };
    try { recognition.start(); } catch (_) { if (button) button.classList.remove('listening'); }
  }

  /* ---------------------------------------------------------------------- */
  /* Reports, notifications, navigation                                      */
  /* ---------------------------------------------------------------------- */
  function requestNotifications() {
    if (!('Notification' in window)) { showToast('Notifications are not supported in this browser.', 'warning'); return; }
    if (Notification.permission === 'granted') { app.notificationPreference.enabled = !app.notificationPreference.enabled; saveNotificationPreference(); render(); return; }
    Notification.requestPermission().then(function (permission) {
      app.notificationPreference.enabled = permission === 'granted';
      saveNotificationPreference();
      render();
      showToast(permission === 'granted' ? 'Device notifications enabled.' : 'Notification permission was not granted.', permission === 'granted' ? 'success' : 'warning');
    });
  }
  function saveNotificationPreference() { writeJson('godseye-mobile-notifications', app.notificationPreference); }
  function exportCsv(kind) {
    const records = kind === 'inspections' ? app.inspections : app.schools;
    const head = kind === 'inspections' ? ['School', 'Date', 'Status', 'Type', 'Result', 'Score', 'Inspector'] : ['School', 'Code', 'Constituency', 'Phase', 'Health', 'Score', 'Students', 'Teachers', 'Latitude', 'Longitude'];
    const rows = records.map(function (record) {
      if (kind === 'inspections') return [record.schoolName, record.date, record.status, record.type, record.result, record.score, record.inspector];
      return [record.name, record.id, constituencyName(record.constituency), record.phase, record.health, record.score, record.capacity && record.capacity.students, record.capacity && record.capacity.teachers, record.lat, record.lng];
    });
    const q = function (v) { const x = String(v == null ? '' : v); return /[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
    const blob = new Blob([[head, ...rows].map(function (r) { return r.map(q).join(','); }).join('\n')], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'godseye-' + kind + '-' + todayKey() + '.csv';
    document.body.appendChild(link); link.click(); link.remove(); setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
    showToast('CSV report prepared on this device.', 'success');
  }
  async function shareReport() {
    const s = stats();
    const text = 'Godseye mobile snapshot\n' + s.total + ' schools · ' + s.critical + ' critical · ' + s.due + ' inspections due · ' + app.queue.length + ' records waiting to sync.';
    try {
      if (navigator.share) await navigator.share({ title: 'Godseye mobile snapshot', text: text });
      else { await navigator.clipboard.writeText(text); showToast('Summary copied to the clipboard.', 'success'); }
    } catch (_) {}
  }
  function navigateSchool(id) {
    const school = schoolById(id);
    if (!school || !Number.isFinite(Number(school.lat)) || !Number.isFinite(Number(school.lng))) { showToast('No coordinate is available for navigation to this school.', 'warning'); return; }
    const q = encodeURIComponent(school.name || 'School');
    const url = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(school.lat + ',' + school.lng) + '&destination_place_id=' + q;
    window.open(url, '_blank', 'noopener');
  }
  function contactSupervisor() {
    showToast('Supervisor contact is not stored in this assignment record. Use the approved county directory or desktop CRM.', 'info');
  }
  function openDesktop() {
    try { localStorage.setItem('kedis-device', 'desktop'); } catch (_) {}
    window.location.href = app.role === 'field-agent' ? '/field-dashboard.html?full=1' : '/dashboard.html?full=1';
  }
  function promptInstall() {
    if (window.kedisPromptInstall) {
      window.kedisPromptInstall().then(function (accepted) { if (!accepted) showToast('Install is not available yet. In Android Chrome, use the browser menu and choose Install app.', 'info'); });
    } else showToast('In Android Chrome, open the browser menu and choose Install app for the offline-ready experience.', 'info');
  }

  /* ---------------------------------------------------------------------- */
  /* Events                                                                  */
  /* ---------------------------------------------------------------------- */
  function afterRender() {
    const input = root.querySelector('#mobileSearch');
    if (input) setTimeout(function () { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }, 0);
    const evidence = root.querySelector('#evidenceInput');
    if (evidence) evidence.addEventListener('change', function (event) { captureEvidence(event.target.files); });
  }
  root.addEventListener('click', function (event) {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.getAttribute('data-action');
    if (!action) return;
    if (target.classList.contains('m-backdrop')) { app.overlay = null; render(); return; }
    const value = target.getAttribute('data-value');
    const schoolId = target.getAttribute('data-school-id');
    const taskId = target.getAttribute('data-task-id');
    if (action === 'tab') { setTab(target.getAttribute('data-tab') || value); return; }
    if (action === 'open-more') { setTab('more'); return; }
    if (action === 'close-overlay') { app.overlay = null; render(); return; }
    if (action === 'open-search') { app.overlay = { type: 'search' }; render(); return; }
    if (action === 'clear-search') { app.searchQuery = ''; render(); return; }
    if (action === 'search-scope') { app.searchScope = value; render(); return; }
    if (action === 'open-school') { openSchool(schoolId); return; }
    if (action === 'expand-school') { if (app.overlay) app.overlay.expanded = !app.overlay.expanded; render(); return; }
    if (action === 'open-task') { openTask(taskId); return; }
    if (action === 'confirm-inspect') { confirmInspection(schoolId, taskId); return; }
    if (action === 'begin-wizard') { beginWizard(schoolId, taskId); return; }
    if (action === 'close-wizard') { discardWizard(); return; }
    if (action === 'wizard-next') { wizardNext(); return; }
    if (action === 'wizard-prev') { wizardPrev(); return; }
    if (action === 'wizard-choice') { wizardChoice(target.getAttribute('data-field'), value); return; }
    if (action === 'stepper') { wizardStepper(target.getAttribute('data-field'), target.getAttribute('data-delta')); return; }
    if (action === 'wizard-gps') { wizardGps(); return; }
    if (action === 'capture-evidence') { const input = root.querySelector('#evidenceInput'); if (input) input.click(); return; }
    if (action === 'evidence-category') { if (app.wizard) { app.wizard.data.evidenceCategory = value; render(); } return; }
    if (action === 'remove-evidence') { removeEvidence(value); return; }
    if (action === 'submit-wizard') { submitWizard(); return; }
    if (action === 'locate') { locateMe(); return; }
    if (action === 'map-zoom-in') { mapZoom(1); return; }
    if (action === 'map-zoom-out') { mapZoom(-1); return; }
    if (action === 'open-layers') { app.overlay = { type: 'layers' }; render(); return; }
    if (action === 'toggle-layer') { toggleLayer(value); return; }
    if (action === 'filter-map') { app.mapFilter = target.getAttribute('data-filter') || value || 'all'; app.mapRadiusKm = null; app.overlay = null; setTab('map'); return; }
    if (action === 'show-radius-critical') { app.mapFilter = 'critical'; app.mapRadiusKm = Math.max(.1, n(value, 5)); app.overlay = null; setTab('map'); return; }
    if (action === 'filter-data') { app.searchQuery = ''; app.searchScope = 'all'; app.overlay = { type: 'search', dataQuality: true }; setTab('alerts', false); render(); showToast('Data quality records are identified in Alerts; use desktop for detailed remediation workflows.', 'info'); return; }
    if (action === 'open-sync') { app.overlay = { type: 'sync', showQueue: false }; render(); return; }
    if (action === 'toggle-queue') { if (app.overlay) app.overlay.showQueue = !app.overlay.showQueue; render(); return; }
    if (action === 'retry-sync') { flushQueue(true); return; }
    if (action === 'open-pack') { openPack(); return; }
    if (action === 'toggle-pack-school') { if (app.overlay) { const ids = app.overlay.selectedPackIds || []; const pos = ids.indexOf(String(schoolId)); app.overlay.selectedPackIds = pos >= 0 ? ids.filter(function (id) { return id !== String(schoolId); }) : ids.concat(String(schoolId)); render(); } return; }
    if (action === 'download-pack') { downloadPack(); return; }
    if (action === 'open-performance') { app.overlay = { type: 'performance' }; render(); return; }
    if (action === 'set-quality') { app.qualityPreference = value; setStored('godseye-mobile-quality', value); app.overlay = null; render(); showToast('Map rendering set to ' + qualityLabel(value) + '.', 'success'); return; }
    if (action === 'open-notifications') { app.overlay = { type: 'notifications' }; render(); return; }
    if (action === 'toggle-notifications') { requestNotifications(); return; }
    if (action === 'toggle-notification-pref') { app.notificationPreference[value] = !app.notificationPreference[value]; saveNotificationPreference(); render(); return; }
    if (action === 'open-device') { app.overlay = { type: 'device' }; render(); return; }
    if (action === 'open-reports') { app.overlay = { type: 'reports' }; render(); return; }
    if (action === 'open-analytics') { app.overlay = { type: 'analytics' }; render(); return; }
    if (action === 'open-predictions') { app.overlay = { type: 'predictions' }; render(); return; }
    if (action === 'show-predictions') { app.layers.predictions = true; app.overlay = null; writeJson('godseye-mobile-layers', app.layers); setTab('map'); return; }
    if (action === 'open-conflict') { app.overlay = { type: 'conflict', queueId: value }; render(); return; }
    if (action === 'keep-server') { keepServer(value); return; }
    if (action === 'keep-local') { keepLocal(value); return; }
    if (action === 'review-conflict') { showToast('Compare the server and local values above, then choose Keep server or Keep local.', 'info'); return; }
    if (action === 'navigate-school') { navigateSchool(schoolId); return; }
    if (action === 'contact-supervisor') { contactSupervisor(); return; }
    if (action === 'via-school') { app.overlay = null; app.selectedSchool = schoolById(schoolId); runVia('Tell me about ' + (app.selectedSchool && app.selectedSchool.name || 'this school')); return; }
    if (action === 'open-via-field') { setTab('via'); return; }
    if (action === 'via-query') { runVia(target.getAttribute('data-query') || value || ''); return; }
    if (action === 'via-voice') { startVoice(); return; }
    if (action === 'open-observation') { app.overlay = { type: 'via-observation', text: '' }; render(); return; }
    if (action === 'observation-to-wizard') { const text = (root.querySelector('#viaObservationText') || {}).value || ''; const next = tasks()[0]; if (!next) { app.overlay = null; render(); showToast('Choose a school and start an inspection before attaching this observation.', 'info'); return; } beginWizard(next.school.id, next.id).then(function () { if (app.wizard) { app.wizard.data.notes = text; render(); } }); return; }
    if (action === 'refresh') { refreshData().then(function () { render(); }); return; }
    if (action === 'export-schools') { exportCsv('schools'); return; }
    if (action === 'export-inspections') { exportCsv('inspections'); return; }
    if (action === 'share-report') { shareReport(); return; }
    if (action === 'open-desktop') { openDesktop(); return; }
    if (action === 'install') { promptInstall(); return; }
    if (action === 'alert-action') {
      const alertAction = target.getAttribute('data-alert-action');
      if (alertAction === 'filter-map') { app.mapFilter = target.getAttribute('data-filter') || 'all'; app.mapRadiusKm = null; app.overlay = null; setTab('map'); }
      else if (alertAction === 'tab') setTab(target.getAttribute('data-tab'));
      else if (alertAction === 'open-sync') { app.overlay = { type: 'sync', showQueue: false }; render(); }
      else if (alertAction === 'open-conflict') { app.overlay = { type: 'conflict', queueId: value }; render(); }
      else if (alertAction === 'filter-data') { showToast('Open a school from Search to verify its registry values.', 'info'); }
      return;
    }
  });
  root.addEventListener('input', function (event) {
    const target = event.target;
    if (target.id === 'mobileSearch') {
      app.searchQuery = target.value;
      clearTimeout(runtime.searchTimer);
      runtime.searchTimer = setTimeout(function () {
        const holder = root.querySelector('[data-search-results]');
        if (holder) holder.innerHTML = searchResultsHtml(searchResults());
      }, 100);
      return;
    }
    const field = target.getAttribute('data-wizard-field');
    if (field && app.wizard) app.wizard.data[field] = target.value;
  });
  root.addEventListener('change', function (event) {
    const target = event.target;
    const field = target.getAttribute('data-wizard-field');
    if (field && app.wizard) { app.wizard.data[field] = target.value; if (target.tagName === 'SELECT') render(); }
  });
  root.addEventListener('submit', function (event) {
    if (event.target && event.target.id === 'viaForm') {
      event.preventDefault();
      const input = root.querySelector('#viaInput');
      runVia(input && input.value);
    }
  });

  function setTab(tab, push) {
    if (['map', 'tasks', 'via', 'alerts', 'more'].indexOf(tab) < 0) return;
    app.activeTab = tab;
    app.overlay = null;
    if (push !== false && runtime.historyReady) history.pushState({ godseyeTab: tab }, '', window.location.pathname + window.location.search);
    render();
  }
  function showToast(message, type) {
    const old = root.querySelector('.m-toast');
    if (old) old.remove();
    clearTimeout(runtime.toastTimer);
    const node = document.createElement('div');
    node.className = 'm-toast ' + (type || 'info');
    node.setAttribute('role', 'status');
    node.innerHTML = '<span class="m-toast-icon">' + icon(type === 'success' ? 'check' : type === 'warning' ? 'warning' : type === 'danger' ? 'warning' : 'info') + '</span><span class="m-toast-copy">' + esc(message) + '</span>';
    root.appendChild(node);
    runtime.toastTimer = setTimeout(function () { if (node.parentNode) node.remove(); }, 4500);
  }
  function constituencyName(ref) {
    const found = app.constituencies.find(function (c) { return String(c.id) === String(ref) || String(c.name) === String(ref); });
    return found ? found.name : (ref || 'Kericho County');
  }

  /* ---------------------------------------------------------------------- */
  /* Boot                                                                    */
  /* ---------------------------------------------------------------------- */
  async function boot() {
    root.innerHTML = bootHtml();
    root.setAttribute('aria-busy', 'true');
    try {
      if (typeof requireAuthAsync === 'function') {
        const permitted = await requireAuthAsync(['management', 'field-agent']);
        if (!permitted) return;
      } else if (typeof isAuthenticated === 'function' && !isAuthenticated()) {
        window.location.href = '/login.html?redirect=' + encodeURIComponent('/mobile.html');
        return;
      }
      app.role = typeof getUserRole === 'function' ? getUserRole() : 'field-agent';
      app.user = { displayName: typeof getUserDisplayName === 'function' ? getUserDisplayName() : 'Officer', email: typeof getUserEmail === 'function' ? getUserEmail() : '' };
      app.viaMessages = initialViaMessages();
      await hydrateOfflineSnapshot();
      const savedLocation = await loadMeta('last-location');
      if (savedLocation && Number.isFinite(Number(savedLocation.lat))) app.location = savedLocation;
      ['infrastructure', 'roads', 'population'].forEach(async function (key) { const cached = await loadMeta('layer-' + key); if (cached) runtime.layerData[key] = cached; });
      app.ready = true;
      app.loading = false;
      const launchParams = new URLSearchParams(window.location.search);
      const launchTab = launchParams.get('tab');
      if (['map', 'tasks', 'via', 'alerts', 'more'].indexOf(launchTab) >= 0) app.activeTab = launchTab;
      const initial = launchParams.get('school') || launchParams.get('id');
      await refreshData({ quiet: true });
      if (launchParams.get('sync') === '1') app.overlay = { type: 'sync', showQueue: false };
      render();
      if (initial) openSchool(initial);
      if (app.online && app.queue.length) flushQueue(false);
      if (app.location) locateMe({ silent: true });
      setupRuntimeListeners();
    } catch (error) {
      app.error = 'Godseye Field could not start. ' + (error && error.message ? error.message : 'Please reload or sign in again.');
      root.innerHTML = bootHtml(app.error);
    }
  }
  function setupRuntimeListeners() {
    if (runtime.historyReady) return;
    runtime.historyReady = true;
    history.replaceState({ godseyeTab: app.activeTab }, '', window.location.pathname + window.location.search);
    window.addEventListener('popstate', function (event) {
      if (app.overlay) { app.overlay = null; render(); return; }
      const tab = event.state && event.state.godseyeTab;
      if (tab && tab !== app.activeTab) { app.activeTab = tab; render(); }
    });
    window.addEventListener('online', function () { app.online = true; app.connection = connectionInfo(); render(); showToast('Connection restored. Your queued work can now sync.', 'success'); if (app.queue.length) flushQueue(false); });
    window.addEventListener('offline', function () { app.online = false; app.connection = connectionInfo(); render(); showToast('Offline mode is active. New field work will be queued locally.', 'warning'); });
    const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (c && c.addEventListener) c.addEventListener('change', function () { app.connection = connectionInfo(); if (app.qualityPreference === 'auto' && app.activeTab === 'map') render(); });
    if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', function (event) { if (event.data && event.data.type === 'GODSEYE_SYNC_REQUESTED' && app.online) flushQueue(false); });
  }

  boot();
})();
