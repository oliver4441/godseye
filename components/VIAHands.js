/* VIA Hands — a visible actor for VIA on the KEDIS map.
 * ------------------------------------------------------
 * Two SVG hands overlay the Mapbox canvas and perform choreographed
 * gestures (point, tap, pinch-zoom, frame, trace, swipe, press) so VIA
 * "physically" drives the map. Hands are positioned in screen space via
 * map.project() and re-projected every frame, so they stay glued to real
 * coordinates while the camera flies. While VIA is acting, the map cursor
 * becomes a hand cursor.
 *
 * Self-contained: injects its own <style>, registers on window.VIAHands.
 * Load this module BEFORE VIA.js in every bundle that uses it.
 */
(function () {
  if (window.VIAHands) return;

  const HAND_CURSOR =
    "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 28 28'><g fill='white' stroke='black' stroke-width='1.4'><rect x='3' y='2' width='5' height='12' rx='2.5'/><rect x='9' y='1' width='5' height='13' rx='2.5'/><rect x='15' y='2' width='5' height='12' rx='2.5'/><rect x='21' y='4' width='4.5' height='10' rx='2.25'/><path d='M3 11 h20 v8 a6 6 0 0 1 -6 6 h-8 a6 6 0 0 1 -6 -6 z'/><path d='M2.5 12 h-2.5 v9 a6 6 0 0 0 4 5.5 v-3.5 z'/></g></svg>\") 6 6, auto";

  let styleInjected = false;
  function injectStyle() {
    if (styleInjected) return;
    styleInjected = true;
    const s = document.createElement('style');
    s.textContent = [
      '#via-hands-layer{position:fixed;inset:0;pointer-events:none;z-index:2999;overflow:hidden}',
      '.vh-hand{position:absolute;left:0;top:0;opacity:0;will-change:transform,opacity;transition:opacity .16s ease}',
      '.vh-hand.vh-visible{opacity:1}',
      '.vh-hand svg{display:block}',
      '.vh-hand.vh-mirror svg{transform:scaleX(-1)}',
      '.vh-ripple{position:absolute;left:0;top:0;width:18px;height:18px;margin:-9px 0 0 -9px;border:2px solid rgba(125,211,252,.9);border-radius:50%;opacity:0;animation:vhRipple .7s ease-out forwards}',
      '@keyframes vhRipple{0%{transform:scale(.3);opacity:.95}100%{transform:scale(4.2);opacity:0}}',
    ].join('\n');
    (document.head || document.documentElement).appendChild(s);
  }

  function handSVG(id) {
    return (
      '<svg viewBox="0 0 64 64" width="52" height="52" style="filter:drop-shadow(0 2px 7px rgba(2,6,23,.65))" aria-hidden="true">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#7dd3fc"/><stop offset="1" stop-color="#2563eb"/>' +
      '</linearGradient></defs>' +
      '<g fill="url(#' + id + ')" stroke="#0b1220" stroke-width="2">' +
      '<rect x="6" y="5" width="11" height="26" rx="5.5"/>' +
      '<rect x="19" y="2" width="11" height="29" rx="5.5"/>' +
      '<rect x="32" y="5" width="11" height="26" rx="5.5"/>' +
      '<rect x="45" y="10" width="11" height="21" rx="5.5"/>' +
      '<path d="M6 27 h48 v14 a9 9 0 0 1 -9 9 h-30 a9 9 0 0 1 -9 -9 z"/>' +
      '<path d="M5 29 h-7 v13 a9 9 0 0 0 8 8.8 v-4.4 a5 5 0 0 1 -1 -8.4 z"/>' +
      '</g></svg>'
    );
  }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function makeLayer() {
    const layer = document.createElement('div');
    layer.id = 'via-hands-layer';
    const A = document.createElement('div');
    A.className = 'vh-hand';
    A.innerHTML = handSVG('vhGradA');
    const B = document.createElement('div');
    B.className = 'vh-hand vh-mirror';
    B.innerHTML = handSVG('vhGradB');
    layer.appendChild(A);
    layer.appendChild(B);
    document.body.appendChild(layer);
    return { layer, A, B };
  }

  const api = {
    _map: null,
    _raf: null,
    _hands: null,
    _done: null,

    ensureMap(map) {
      if (!map || this._map === map) return;
      this._map = map;
    },

    _requireMap() {
      const m = this._map;
      if (!m || typeof m.project !== 'function') return null;
      try {
        if (!m.getCanvas || !m.getCanvas().width) return null;
      } catch (_) {}
      return m;
    },

    _show(h) { h.classList.add('vh-visible'); },
    _hide(h) { h.classList.remove('vh-visible'); },
    _fade(h, e) { h.style.opacity = String(1 - e); },
    _place(h, x, y, scale, rot) {
      h.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%) scale(' + scale + ') rotate(' + rot + 'deg)';
    },
    _ripple(pt) {
      if (!pt) return;
      const r = document.createElement('div');
      r.className = 'vh-ripple';
      r.style.left = pt.x + 'px';
      r.style.top = pt.y + 'px';
      const layer = this._hands ? this._hands.layer : document.getElementById('via-hands-layer');
      if (!layer) return;
      layer.appendChild(r);
      setTimeout(() => r.remove(), 800);
    },

    _cursor(on) {
      const m = this._map;
      if (!m || !m.getCanvas) return;
      try { m.getCanvas().style.cursor = on ? HAND_CURSOR : ''; } catch (_) {}
    },

    _emit(action, label) {
      try {
        window.dispatchEvent(new CustomEvent('via-gesture', { detail: { action: action || '', label: label || '' } }));
      } catch (_) {}
    },

    cancel() {
      if (this._raf) { cancelAnimationFrame(this._raf); this._raf = null; }
      if (this._hands) { this._hide(this._hands.A); this._hide(this._hands.B); }
      this._cursor(false);
      if (this._done) { const d = this._done; this._done = null; d(); }
    },

    _runPhases(phases, done) {
      this.cancel();
      this._cursor(true);
      if (!this._hands) this._hands = makeLayer();
      const self = this;
      let i = 0;
      const step = () => {
        if (i >= phases.length) { self._cursor(false); self._done = null; if (done) done(); return; }
        const ph = phases[i++];
        const dur = ph.dur;
        const t0 = performance.now();
        const loop = now => {
          const t = Math.min(1, (now - t0) / dur);
          try { ph.step(t, easeInOutCubic(t)); } catch (_) {}
          if (t < 1) { self._raf = requestAnimationFrame(loop); }
          else { self._raf = null; if (ph.end) ph.end(); step(); }
        };
        self._raf = requestAnimationFrame(loop);
      };
      this._done = done || null;
      step();
    },

    /* ── Gestures ─────────────────────────────────────────────── */

    pointAt(lat, lng, label) {
      const map = this._requireMap();
      if (!map || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
      this._emit('point', label);
      const H = this._hands ? this._hands.A : null;
      const self = this;
      const target = () => { try { const p = map.project([lng, lat]); return { x: p.x, y: p.y }; } catch (_) { return { x: innerWidth / 2, y: innerHeight / 2 }; } };
      const t0 = target();
      const from = { x: t0.x > innerWidth / 2 ? innerWidth + 44 : -44, y: clamp(t0.y, 50, innerHeight - 50) };
      this._runPhases([
        { dur: 250, step: (t, e) => { self._show(H); self._place(H, lerp(from.x, t0.x, e), lerp(from.y, t0.y, e), 0.55 + 0.45 * e, 12 * (1 - e)); } },
        { dur: 430, step: (t, e) => { const p = target(); const poke = Math.sin(t * Math.PI * 3) * 5 * (1 - t); if (t === 0) self._ripple(p); self._place(H, p.x, p.y - poke, 1, 0); } },
        { dur: 230, step: (t, e) => { const p = target(); self._place(H, p.x, p.y, 1 - t * 0.25, 0); self._fade(H, e); } },
      ], () => self._hide(H));
    },

    tap(lat, lng, label) {
      const map = this._requireMap();
      if (!map || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
      this._emit('tap', label);
      const H = this._hands ? this._hands.A : null;
      const self = this;
      const target = () => { try { const p = map.project([lng, lat]); return { x: p.x, y: p.y }; } catch (_) { return { x: innerWidth / 2, y: innerHeight / 2 }; } };
      const t0 = target();
      const from = { x: t0.x > innerWidth / 2 ? innerWidth + 44 : -44, y: clamp(t0.y, 50, innerHeight - 50) };
      this._runPhases([
        { dur: 200, step: (t, e) => { self._show(H); self._place(H, lerp(from.x, t0.x, e), lerp(from.y, t0.y, e), 0.55 + 0.45 * e, 12 * (1 - e)); } },
        { dur: 260, step: (t, e) => { const p = target(); const press = Math.sin(t * Math.PI) * 7; if (t === 0) self._ripple(p); self._place(H, p.x, p.y + press, 0.94, 0); } },
        { dur: 180, step: (t, e) => { const p = target(); self._place(H, p.x, p.y, 1 - t * 0.2, 0); self._fade(H, e); } },
      ], () => self._hide(H));
    },

    pinch(dir, label) {
      /* dir > 0 → hands together (zoom in); dir < 0 → hands apart (zoom out) */
      const map = this._requireMap();
      if (!map) return;
      this._emit('pinch', label);
      const A = this._hands ? this._hands.A : null;
      const B = this._hands ? this._hands.B : null;
      const self = this;
      const cx = innerWidth / 2, cy = innerHeight / 2;
      const start = dir > 0 ? 115 : 32, end = dir > 0 ? 34 : 115;
      this._runPhases([
        { dur: 210, step: (t, e) => { self._show(A); self._show(B); const s = lerp(start, end, e); self._place(A, cx - s, cy, 0.8, 0); self._place(B, cx + s, cy, 0.8, 0); } },
        { dur: 390, step: (t, e) => { const s = lerp(start, end, e); self._place(A, cx - s, cy, 0.96, 0); self._place(B, cx + s, cy, 0.96, 0); } },
        { dur: 200, step: (t, e) => { const s = end; self._place(A, cx - s, cy, 1, 0); self._place(B, cx + s, cy, 1, 0); self._fade(A, e); self._fade(B, e); } },
      ], () => { self._hide(A); self._hide(B); });
    },

    frame(bounds, label) {
      /* bounds: [[swLat, swLng], [neLat, neLng]] — two hands sweep in from the corners */
      const map = this._requireMap();
      if (!map || !bounds || bounds.length < 2) return;
      this._emit('frame', label);
      const A = this._hands ? this._hands.A : null;
      const B = this._hands ? this._hands.B : null;
      const self = this;
      const [[swLat, swLng], [neLat, neLng]] = bounds;
      let sw, ne;
      try {
        sw = map.project([swLng, swLat]);
        ne = map.project([neLng, neLat]);
      } catch (_) { return; }
      const c = { x: (sw.x + ne.x) / 2, y: (sw.y + ne.y) / 2 };
      this._runPhases([
        { dur: 250, step: (t, e) => {
            self._show(A); self._show(B);
            self._place(A, lerp(-44, sw.x, e), lerp(sw.y, c.y, e * 0.5), 0.5 + 0.5 * e, 16);
            self._place(B, lerp(innerWidth + 44, ne.x, e), lerp(ne.y, c.y, e * 0.5), 0.5 + 0.5 * e, -16);
          } },
        { dur: 400, step: (t, e) => {
            self._place(A, lerp(sw.x, c.x, e), lerp(sw.y, c.y, e), 1, 0);
            self._place(B, lerp(ne.x, c.x, e), lerp(ne.y, c.y, e), 1, 0);
            if (t === 0) self._ripple(c);
          } },
        { dur: 200, step: (t, e) => { self._fade(A, e); self._fade(B, e); } },
      ], () => { self._hide(A); self._hide(B); });
    },

    trace(pts, label) {
      const map = this._requireMap();
      if (!map || !pts || pts.length < 1) return;
      this._emit('trace', label);
      const H = this._hands ? this._hands.A : null;
      const self = this;
      let screen;
      try { screen = pts.map(p => map.project([p.lng, p.lat])); } catch (_) { return; }
      const start = screen[0] || { x: innerWidth / 2, y: innerHeight / 2 };
      const from = { x: start.x > innerWidth / 2 ? innerWidth + 44 : -44, y: clamp(start.y, 50, innerHeight - 50) };
      const dur = Math.max(520, Math.min(1500, screen.length * 240));
      this._runPhases([
        { dur: 220, step: (t, e) => { self._show(H); self._place(H, lerp(from.x, start.x, e), lerp(from.y, start.y, e), 0.55 + 0.45 * e, 10 * (1 - e)); } },
        { dur: dur, step: (t, e) => {
            const idx = Math.min(screen.length - 1, Math.floor(t * screen.length));
            const p = screen[idx];
            const nx = screen[Math.min(screen.length - 1, idx + 1)] || p;
            const f = t * screen.length - idx;
            self._place(H, lerp(p.x, nx.x, f), lerp(p.y, nx.y, f), 1, 0);
          } },
        { dur: 220, step: (t, e) => { const p = screen[screen.length - 1]; self._place(H, p.x, p.y, 1 - t * 0.2, 0); self._fade(H, e); } },
      ], () => self._hide(H));
    },

    swipe(label) {
      const map = this._requireMap();
      if (!map) return;
      this._emit('swipe', label);
      const H = this._hands ? this._hands.A : null;
      const self = this;
      const y = innerHeight * 0.5;
      this._runPhases([
        { dur: 180, step: (t, e) => { self._show(H); self._place(H, lerp(-44, innerWidth * 0.35, e), y, 0.6 + 0.4 * e, -8 * (1 - e)); } },
        { dur: 420, step: (t, e) => { self._place(H, lerp(innerWidth * 0.35, innerWidth * 0.75, e), y + Math.sin(t * Math.PI) * 14, 1, 0); } },
        { dur: 200, step: (t, e) => { self._place(H, lerp(innerWidth * 0.75, innerWidth + 44, e), y, 1 - t * 0.2, 0); self._fade(H, e); } },
      ], () => self._hide(H));
    },

    press(label) {
      const map = this._requireMap();
      if (!map) return;
      this._emit('press', label);
      const H = this._hands ? this._hands.A : null;
      const self = this;
      const pt = { x: innerWidth * 0.5, y: innerHeight * 0.42 };
      this._runPhases([
        { dur: 170, step: (t, e) => { self._show(H); self._place(H, lerp(-44, pt.x, e), lerp(pt.y + 60, pt.y, e), 0.6 + 0.4 * e, 12 * (1 - e)); } },
        { dur: 220, step: (t, e) => { const press = Math.sin(t * Math.PI) * 8; if (t === 0) self._ripple(pt); self._place(H, pt.x, pt.y + press, 0.92, 0); } },
        { dur: 180, step: (t, e) => { self._place(H, pt.x, pt.y, 1 - t * 0.2, 0); self._fade(H, e); } },
      ], () => self._hide(H));
    },

    reset() { this.cancel(); },
  };

  injectStyle();
  window.VIAHands = api;
})();
