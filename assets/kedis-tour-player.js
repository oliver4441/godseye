/* KEDIS Tour Player — standalone vanilla JS spotlight tour engine.
 * ---------------------------------------------------------------------------
 * Loaded via plain <script src="assets/kedis-tour-player.js"> on every page.
 * No dependencies. Talks to the KEDIS API (/api/tours) for published tours.
 *
 * Features:
 *   - Full-page dark backdrop + rounded spotlight ring (box-shadow technique)
 *   - Wait-for-element targeting (MutationObserver + timeout) — React-safe
 *   - Skip-if-missing: a selector that never resolves is skipped silently
 *   - Auto-play on first login per tour (localStorage flag kedis.tour.<id>.done)
 *   - Replay via window.KEDISTours.start(id) or kedis-tour-start CustomEvent
 *   - Keyboard: ←/→ navigate, Esc skip, Enter next
 *
 * API is down / tour fetch fails -> player silently never shows.
 * NEVER bricks the page: every failure path is a silent no-op or skip.
 */
(function () {
  'use strict';
  if (window.__kedisTourPlayer) return; // guard against double-include
  window.__kedisTourPlayer = true;

  var API_BASE = window.KEDIS_API_BASE || '';
  var PAGE = window.KEDIS_TOUR_PAGE || detectPage();
  var WAIT_TIMEOUT = 9000;   // ms to wait for a selector before skipping
  var WAIT_POLL = 120;       // MutationObserver + interval fallback tick
  var zBase = 2147483000;    // above everything incl. map popups

  var state = null;          // {tour, steps, index, el, els}
  var root = null;           // overlay root element
  var cleanupFns = [];

  /* ----------------------------- page detect ----------------------------- */
  function detectPage() {
    var p = (location.pathname || '').split('/').pop() || '';
    if (p.indexOf('school') === 0) return 'school';
    if (p.indexOf('field') === 0) return 'field';
    if (p.indexOf('inspection') === 0) return 'inspections';
    if (p.indexOf('dashboard') === 0) return 'dashboard';
    if (p === '' || p === 'index.html') return 'dashboard';
    return 'dashboard';
  }

  /* ------------------------------- dom utils ----------------------------- */
  function on(el, ev, fn, opts) {
    el.addEventListener(ev, fn, opts || false);
    return function () { el.removeEventListener(ev, fn, opts || false); };
  }
  function css(el, styles) {
    for (var k in styles) el.style[k] = styles[k];
    return el;
  }
  function waitFor(selector, timeout, cb) {
    var el = document.querySelector(selector);
    if (el) { cb(el); return; }
    var started = Date.now();
    var observer = null;
    var timer = setInterval(function () {
      el = document.querySelector(selector);
      if (el) { finish(); cb(el); }
      else if (Date.now() - started > timeout) { finish(); cb(null); }
    }, WAIT_POLL);
    if (window.MutationObserver) {
      observer = new MutationObserver(function () {
        el = document.querySelector(selector);
        if (el) { finish(); cb(el); }
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }
    function finish() {
      clearInterval(timer);
      if (observer) observer.disconnect();
    }
  }

  /* ------------------------------- overlay ------------------------------- */
  function ensureRoot() {
    if (root) return root;
    root = document.createElement('div');
    root.id = 'kedis-tour-root';
    css(root, {
      position: 'fixed', inset: '0', zIndex: String(zBase),
      pointerEvents: 'none', visibility: 'hidden',
      fontFamily: "var(--mono, ui-monospace, 'JetBrains Mono', monospace)"
    });
    // Single-element spotlight: the spot's huge box-shadow spread IS the dark
    // overlay. The element itself is transparent, so the target shows through
    // bright while everything outside the ring is dimmed. Clicking anywhere on
    // the dim area (i.e. on the spot's shadow) skips the tour.
    root.innerHTML =
      '<div id="kedis-tour-spot" style="position:absolute;border-radius:14px;box-shadow:0 0 0 9999px rgba(4,8,16,0.74),0 0 0 2px rgba(56,189,248,0.9),0 10px 40px rgba(0,0,0,0.6);transition:all 0.28s cubic-bezier(0.22,1,0.36,1);display:none;pointer-events:auto;cursor:pointer" title="Click outside to skip tour"></div>' +
      '<div id="kedis-tour-tip" style="position:absolute;max-width:340px;min-width:240px;background:#0d1526;border:1px solid rgba(56,189,248,0.35);border-radius:12px;padding:14px 16px;box-shadow:0 12px 40px rgba(0,0,0,0.55);pointer-events:auto;display:none">' +
        '<div id="kedis-tour-title" style="font-size:12px;font-weight:700;letter-spacing:0.08em;color:#67e8f9;text-transform:uppercase;margin-bottom:6px"></div>' +
        '<div id="kedis-tour-body" style="font-size:12px;line-height:1.55;color:#cbd5e1;margin-bottom:12px"></div>' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
          '<div id="kedis-tour-progress" style="font-size:10px;color:#64748b;letter-spacing:0.08em"></div>' +
          '<div style="display:flex;gap:6px">' +
            '<button id="kedis-tour-back" style="background:#1e293b;border:1px solid #334155;color:#94a3b8;font:inherit;font-size:10px;padding:5px 10px;border-radius:6px;cursor:pointer">BACK</button>' +
            '<button id="kedis-tour-skip" style="background:transparent;border:1px solid #334155;color:#64748b;font:inherit;font-size:10px;padding:5px 10px;border-radius:6px;cursor:pointer">SKIP</button>' +
            '<button id="kedis-tour-next" style="background:#0ea5e9;border:1px solid #0ea5e9;color:#020617;font:inherit;font-size:10px;font-weight:700;padding:5px 12px;border-radius:6px;cursor:pointer">NEXT →</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(root);
    // last button label morphs to "DONE" on final step via JS
    var backBtn = root.querySelector('#kedis-tour-back');
    var skipBtn = root.querySelector('#kedis-tour-skip');
    var nextBtn = root.querySelector('#kedis-tour-next');
    cleanupFns.push(on(backBtn, 'click', function (e) { e.stopPropagation(); step(-1); }));
    cleanupFns.push(on(skipBtn, 'click', function (e) { e.stopPropagation(); finish(true); }));
    cleanupFns.push(on(nextBtn, 'click', function (e) { e.stopPropagation(); step(1); }));
    // click on the dimmed area (the spot's own shadow) = skip
    cleanupFns.push(on(root.querySelector('#kedis-tour-spot'), 'click', function (e) {
      // only treat clicks landing on the shadow region (outside the ring) as skip;
      // clicks inside the transparent ring pass through to the page underneath
      var r = e.currentTarget.getBoundingClientRect();
      var px = e.clientX, py = e.clientY;
      if (px < r.left || px > r.right || py < r.top || py > r.bottom) finish(true);
    }));
    cleanupFns.push(on(document, 'keydown', function (e) {
      if (!state) return;
      if (e.key === 'Escape') finish(true);
      else if (e.key === 'ArrowRight' || e.key === 'Enter') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
    }));
    return root;
  }

  /* ----------------------------- spotlight ------------------------------- */
  function positionSpot(el, padding) {
    var spot = root.querySelector('#kedis-tour-spot');
    var r = el.getBoundingClientRect();
    var pad = (typeof padding === 'number') ? padding : 8;
    css(spot, {
      display: 'block',
      left: (r.left - pad) + 'px',
      top: (r.top - pad) + 'px',
      width: (r.width + pad * 2) + 'px',
      height: (r.height + pad * 2) + 'px'
    });
    return r;
  }

  function positionTip(rect, position, tip) {
    var vw = window.innerWidth, vh = window.innerHeight;
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    var margin = 14;
    var x, y;

    function clamp() {
      x = Math.max(8, Math.min(x, vw - tw - 8));
      y = Math.max(8, Math.min(y, vh - th - 8));
    }

    switch (position) {
      case 'top':
        x = rect.left + rect.width / 2 - tw / 2; y = rect.top - th - margin; break;
      case 'left':
        x = rect.left - tw - margin; y = rect.top + rect.height / 2 - th / 2; break;
      case 'right':
        x = rect.right + margin; y = rect.top + rect.height / 2 - th / 2; break;
      case 'center':
        x = vw / 2 - tw / 2; y = vh / 2 - th / 2; break;
      default: // bottom
        x = rect.left + rect.width / 2 - tw / 2; y = rect.bottom + margin;
    }
    clamp();
    // flip if off-screen at the primary axis
    if (position === 'top' && y < 8) { y = rect.bottom + margin; clamp(); }
    if (position === 'bottom' && y + th > vh - 8) { y = rect.top - th - margin; clamp(); }
    if (position === 'left' && x < 8) { x = rect.right + margin; clamp(); }
    if (position === 'right' && x + tw > vw - 8) { x = rect.left - tw - margin; clamp(); }
    css(tip, { left: x + 'px', top: y + 'px', display: 'block' });
  }

  function scrollIntoView(el) {
    try {
      if (el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
    } catch (e) { /* noop */ }
  }

  /* ------------------------------ rendering ------------------------------ */
  function renderStep() {
    if (!state || !state.steps[state.index]) return;
    var step = state.steps[state.index];
    var tip = root.querySelector('#kedis-tour-tip');
    var titleEl = root.querySelector('#kedis-tour-title');
    var bodyEl = root.querySelector('#kedis-tour-body');
    var progEl = root.querySelector('#kedis-tour-progress');
    var nextBtn = root.querySelector('#kedis-tour-next');

    titleEl.textContent = step.title || ('STEP ' + (state.index + 1));
    bodyEl.textContent = step.body || '';
    progEl.textContent = (state.index + 1) + ' / ' + state.steps.length;
    nextBtn.textContent = (state.index === state.steps.length - 1) ? 'DONE ✓' : 'NEXT →';

    var el = state.els[state.index];
    if (!el) {
      // selector never resolved -> skip silently (spec: never brick the page)
      tip.style.display = 'none';
      root.querySelector('#kedis-tour-spot').style.display = 'none';
      return;
    }
    scrollIntoView(el);
    var rect = positionSpot(el, step.padding);
    positionTip(rect, step.position || 'bottom', tip);
  }

  function show() {
    ensureRoot();
    root.style.visibility = 'visible';
    renderStep();
  }

  function hide() {
    if (!root) return;
    root.style.visibility = 'hidden';
    root.querySelector('#kedis-tour-spot').style.display = 'none';
    root.querySelector('#kedis-tour-tip').style.display = 'none';
  }

  /* ------------------------------ navigation ----------------------------- */
  // Direction-aware move: resolves the step's element; if the selector never
  // resolves (9s), SKIP SILENTLY in the travel direction (spec: never brick,
  // never stall). Stale callbacks (user moved on meanwhile) are dropped.
  function goTo(index, dir) {
    if (!state) return;
    if (index < 0 || index >= state.steps.length) { finish(false); return; }
    state.index = index;
    resolveStep(state.steps[index], function (el) {
      if (!state || state.index !== index) return; // user moved on meanwhile
      if (el) {
        state.els[index] = el;
        renderStep();
      } else {
        goTo(index + (dir || 1), dir); // missing -> skip in travel direction
      }
    });
  }

  function step(delta) {
    if (!state) return;
    goTo(state.index + delta, delta);
  }

  function resolveStep(step, cb) {
    waitFor(step.selector, WAIT_TIMEOUT, cb);
  }

  function finish(skipped) {
    if (!state) return;
    var tour = state.tour;
    try {
      localStorage.setItem('kedis.tour.' + tour.id + '.done', '1');
      localStorage.setItem('kedis.tour.' + tour.id + '.at', String(skipped ? 'skipped' : 'done'));
    } catch (e) { /* private mode */ }
    state = null;
    hide();
    cleanupFns.forEach(function (fn) { try { fn(); } catch (e) {} });
    cleanupFns = [];
    if (root) { root.remove(); root = null; }
  }

  /* -------------------------------- engine ------------------------------- */
  function play(tour, opts) {
    if (state) finish(true); // replace in-flight tour
    if (!tour || !tour.steps || !tour.steps.length) return;
    state = {
      tour: tour,
      steps: tour.steps,
      index: 0,
      els: []
    };
    show();
    // resolve each step's element, skipping any that never resolve
    goTo(0, 1);
  }

  function fetchTours(page, cb) {
    var url = API_BASE + '/api/tours' + (page ? '?page=' + encodeURIComponent(page) : '');
    fetch(url, {
      credentials: 'include',
      headers: window.kedisAuthHeaders ? window.kedisAuthHeaders() : {}
    })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) { cb(d && d.tours ? d.tours : []); })
      .catch(function () { cb([]); }); // silent — never break the page
  }

  function autoPlay() {
    fetchTours(PAGE, function (tours) {
      if (!tours || !tours.length) return;
      // play the first tour not yet marked done
      var next = null;
      for (var i = 0; i < tours.length; i++) {
        var t = tours[i];
        try {
          if (!localStorage.getItem('kedis.tour.' + t.id + '.done')) { next = t; break; }
        } catch (e) { next = t; break; }
      }
      if (next) play(next);
    });
  }

  /* ------------------------------- public API ----------------------------- */
  window.KEDISTours = {
    start: function (tourOrId) {
      if (typeof tourOrId === 'object') { play(tourOrId); return; }
      fetchTours('all', function (tours) {
        var found = null;
        for (var i = 0; i < tours.length; i++) {
          if (String(tours[i].id) === String(tourOrId)) { found = tours[i]; break; }
        }
        if (found) play(found);
      });
    },
    stop: function () { finish(true); },
    play: play,
    detectPage: detectPage
  };

  window.addEventListener('kedis-tour-start', function (e) {
    var detail = e.detail || {};
    if (detail.tour) window.KEDISTours.start(detail.tour);
    else if (detail.id) window.KEDISTours.start(detail.id);
    else autoPlay();
  });

  /* Auto-play once DOM is ready, with a small delay so React mounts first.
     Support ?kedis-tour=<id> to force-start a specific tour (builder preview). */
  function boot() {
    var param = null;
    try { param = new URLSearchParams(location.search).get('kedis-tour'); } catch (e) {}
    function go() {
      if (param) { window.KEDISTours.start(param); return; }
      autoPlay();
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { setTimeout(go, 1400); });
    } else {
      setTimeout(go, 1400);
    }
  }
  boot();
})();
