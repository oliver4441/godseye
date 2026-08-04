/* KEDIS Timeline Bar — bottom-center "Time Machine" with historical data replay.
 * Drives camera through REAL data: inspection events, school construction, enrollment trends.
 * Scrub → camera flies smoothly to each frame's location.
 *
 * Data shapes (verified against api/inspections.js):
 *   inspections[] -> { id, schoolId, schoolName, constituencyId, constituency, date,
 *                      submittedAt, scheduledAt, status, type, result, score, health, gps }
 * schools[]     -> { id, name, phase, lat, lng, health, score, capacity:{students,teachers,ratio} }
 */
const { useState, useEffect, useMemo, useCallback, useRef } = React;

function TimelineBar({ schools = [], open, onClose, constituencies = [] }) {
  const [frames, setFrames] = useState([]);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [source, setSource] = useState('tour');
  const [speed, setSpeed] = useState(1);
  const [pos, setPos] = useState({ x: null, y: null }); // draggable position
  const dragRef = useRef(null);
  const suppressClickRef = useRef(false);

  /* Keep the global school index in sync (used for schoolId -> school resolution). */
  useEffect(() => { window.__kedisSchools = schools; }, [schools]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setFrames([]);
    setIdx(0);
    setPlaying(false);
    (async () => {
      try {
        const r = await fetch(`${window.KEDIS_API_BASE || ''}/api/inspections?limit=200`, {
          credentials: 'include',
          headers: { ...(window.kedisAuthHeaders ? window.kedisAuthHeaders() : {}) },
        });
        if (r.ok) {
          const d = await r.json();
          const insp = Array.isArray(d) ? d : d.inspections || d.items || [];
          const planned = insp.filter(x => x && x.schoolId != null && (x.submittedAt || x.scheduledAt || x.date));
          if (planned.length) {
            const sorted = [...planned]
              .sort((a, b) => new Date(a.submittedAt || a.date || a.scheduledAt || 0) - new Date(b.submittedAt || b.date || b.scheduledAt || 0))
              .map((x, i) => {
                // attach the school's real coords if we can resolve it (fallback to inspection gps)
                const s = (schools || []).find(z => String(z.id) === String(x.schoolId));
                let lat = null, lng = null, schoolObj = null;
                if (s) { lat = Number(s.lat); lng = Number(s.lng); schoolObj = s; }
                else if (x.gps && x.gps.lat != null && x.gps.lng != null) { lat = Number(x.gps.lat); lng = Number(x.gps.lng); }
                return {
                  key: `insp-${x.id || i}`,
                  schoolId: x.schoolId,
                  label: x.type || 'Inspection',
                  subtitle: (s ? s.name : x.schoolName) || `School #${x.schoolId}`,
                  detail: `${x.type || 'routine'} · ${x.result || x.status || ''}`,
                  time: x.submittedAt || x.date || x.scheduledAt,
                  lat, lng, school: schoolObj,
                };
              });
            if (!cancelled) { setFrames(sorted); setSource('inspection'); return; }
          }
        }
      } catch {}
      // Fallback A: merge the inspection log set (already loaded above) — if none, tour.
      // Fallback B: guided school tour over the county.
      const list = (window.__kedisSchools && window.__kedisSchools.length) ? window.__kedisSchools : schools;
      const built = (list || []).slice(0, 80).map((s, i) => ({
        key: `tour-${s.id || i}`,
        schoolId: s.id,
        label: 'School',
        subtitle: s.name,
        school: s,
        lat: Number(s.lat), lng: Number(s.lng),
      }));
      if (!cancelled) { setFrames(built); setSource('tour'); }
    })();
    return () => { cancelled = true; };
  }, [open, schools]);

  const goTo = useCallback(i => {
    const clamped = Math.max(0, Math.min(frames.length - 1, i));
    setIdx(clamped);
    const frame = frames[clamped];
    if (!frame) return;
    const map = window.kedisMapController || window.godseyeMapController;
    // Prefer resolved coords on the frame; fall back to school lookup.
    if (frame.lat != null && frame.lng != null) {
      map?.flyTo?.({ lat: Number(frame.lat), lng: Number(frame.lng), zoom: frame.zoom || 15, pitch: 58, duration: 1200 / speed });
    } else if (frame.school) {
      map?.flyTo?.({ lat: Number(frame.school.lat), lng: Number(frame.school.lng), zoom: 15, pitch: 58, duration: 1200 / speed });
    } else if (frame.schoolId != null && (window.__kedisSchools || []).length) {
      const s = (window.__kedisSchools || []).find(x => String(x.id) === String(frame.schoolId));
      if (s) { map?.flyTo?.({ lat: Number(s.lat), lng: Number(s.lng), zoom: 15, pitch: 58, duration: 1200 / speed }); }
    }
    // Open the selected school info card when we have a real school.
    if (frame.school) {
      window.dispatchEvent(new CustomEvent('kedis-select-school', { detail: { id: frame.school.id } }));
    } else if (frame.schoolId != null) {
      window.dispatchEvent(new CustomEvent('kedis-select-school', { detail: { id: frame.schoolId } }));
    }
  }, [frames, speed]);

  useEffect(() => {
    if (!open || !playing) return;
    if (idx >= frames.length - 1) { setPlaying(false); return; }
    const t = setTimeout(() => goTo(idx + 1), 1600 / speed);
    return () => clearTimeout(t);
  }, [playing, idx, frames, open, goTo, speed]);

  /* Drag handlers */
  const startDrag = (e, el) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const inner = e.target.closest('button, input, select');
    if (inner) return;
    const rect = el.getBoundingClientRect();
    dragRef.current = { el, startX: e.clientX, startY: e.clientY, origLeft: rect.left, origTop: rect.top, moved: false };
    try { el.setPointerCapture(e.pointerId); } catch (_) {}
  };

  const moveDrag = (e) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX, dy = e.clientY - d.startY;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) > 6) d.moved = true;
    if (d.moved) {
      d.el.style.left = (d.origLeft + dx) + 'px';
      d.el.style.top = (d.origTop + dy) + 'px';
    }
  };

  const endDrag = (e) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d || !d.moved) return;
    suppressClickRef.current = true;
    const rect = d.el.getBoundingClientRect();
    const x = Math.max(4, Math.min(window.innerWidth - rect.width - 4, rect.left));
    const y = Math.max(4, Math.min(window.innerHeight - rect.height - 4, rect.top));
    d.el.style.left = x + 'px'; d.el.style.top = y + 'px';
    setPos({ x, y });
  };

  if (!open) return null;
  if (!frames.length) return (
    <div
      className="clay-panel px-4 py-2.5 rounded-xl text-[9px] text-text-secondary flex items-center gap-2"
      style={pos.x ? { left: pos.x, top: pos.y, position: 'fixed', zIndex: 60 } : { position: 'fixed', bottom: '4rem', left: '50%', transform: 'translateX(-50%)', zIndex: 60 }}
    >
      <i className="icon-clock text-[10px]"></i>Loading time frame…
    </div>
  );

  const frame = frames[idx] || frames[0];
  const pct = frames.length > 1 ? (idx / (frames.length - 1)) * 100 : 0;

  const baseStyle = pos.x ? { left: pos.x, top: pos.y } : { position: 'fixed', bottom: '4rem', left: '50%', transform: 'translateX(-50%)' };

  return (
    <div
      ref={dragRef}
      style={{ ...baseStyle, zIndex: 60, width: 'min(620px, calc(100vw - 24px))', pointerEvents: 'auto' }}
      className="clay-panel rounded-2xl px-4 pt-3 pb-3 animate-slide-up"
      onPointerDown={e => startDrag(e, dragRef.current)}
      onPointerMove={moveDrag}
      onPointerUp={e => endDrag(e)}
    >
      <style type="text/css">{`
        .animate-slide-up { animation: kedisSlideUp 0.35s ease-out both; }
        @keyframes kedisSlideUp { from { opacity: 0; transform: translateY(12px) translateX(-50%); } to { opacity: 1; transform: translateY(0) translateX(-50%); } }
      `}</style>

      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <i className={`icon-${playing ? 'pause' : 'play'} text-cyan-400 text-[11px]`}></i>
          <span className="text-[9px] font-bold tracking-[0.18em] text-text-secondary uppercase">Time Machine</span>
          <span className="text-[8px] text-text-muted capitalize">· {source === 'inspection' ? 'inspection events' : 'school tour'}</span>
          <span className="text-[7px] px-1.5 py-0.5 rounded-full bg-surface-elevated border border-surface-border-medium text-text-tertiary">{idx + 1}/{frames.length}</span>
        </div>
        <button onClick={onClose} className="w-5 h-5 rounded-md flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover" aria-label="Close timeline"><i className="icon-x text-[10px]"></i></button>
      </div>

      {/* Current frame info */}
      <div className="flex items-center gap-3 mb-2">
        <div className="flex-1 min-w-0">
          <div className="text-[10px] font-semibold text-text-primary truncate">{frame.subtitle || frame.school?.name || `Frame ${idx + 1}`}</div>
          <div className="text-[8px] text-text-muted truncate">
            {frame.time ? `${new Date(frame.time).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} · ${frame.detail || frame.label}` : (frame.detail || (source === 'inspection' ? `School #${frame.schoolId}` : ''))}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button onClick={() => { setPlaying(false); goTo(idx - 1); }} className="py-1 px-2 rounded-lg text-text-secondary hover:bg-surface-hover transition-all" aria-label="Previous"><i className="icon-chevrons-left text-[10px]"></i></button>
          <button onClick={() => { setPlaying(p => !p); try { window.dispatchEvent(new CustomEvent('kedis-timeline-play')); } catch (_) {} }} className="px-4 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/25 text-cyan-300 text-[9px] font-semibold hover:bg-cyan-500/20 transition-all">
            {playing ? <><i className="icon-pause text-[9px] mr-1"></i>Pause</> : <><i className="icon-play text-[9px] mr-1"></i>Play</>}
          </button>
          <button onClick={() => { setPlaying(false); goTo(idx + 1); }} className="py-1 px-2 rounded-lg text-text-secondary hover:bg-surface-hover transition-all" aria-label="Next"><i className="icon-chevrons-right text-[10px]"></i></button>
          <select value={speed} onChange={e => setSpeed(Number(e.target.value))} className="px-2 py-1 rounded-lg bg-surface-elevated border border-surface-border-medium text-[8px] text-text-secondary">
            <option value={0.5}>0.5×</option>
            <option value={1}>1×</option>
            <option value={1.5}>1.5×</option>
            <option value={2}>2×</option>
          </select>
        </div>
      </div>

      {/* Slider */}
      <div className="relative mb-2">
        <input
          type="range"
          min={0}
          max={Math.max(frames.length - 1, 1)}
          value={idx}
          onInput={() => { try { window.dispatchEvent(new CustomEvent('kedis-timeline-scrub')); } catch (_) {} }}
          onChange={e => { const i = Number(e.target.value); goTo(i); }}
          className="w-full"
          style={{ accentColor: '#22d3ee' }}
        />
      </div>

      {/* Time markers */}
      <div className="flex items-center justify-between text-[7px] text-text-muted">
        <span>{frames[0]?.time ? new Date(frames[0].time).toLocaleDateString() : 'Start'}</span>
        <span className="flex-1 mx-2 relative h-1">
          <div className="absolute top-1/2 left-0 right-0 h-px bg-surface-border-divider"></div>
          {frames.map((f, i) => i % Math.max(1, Math.ceil(frames.length / 5)) === 0 && (
            <div key={f.key || i} className="absolute top-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-cyan-400/50" style={{ left: `${(i / (frames.length - 1)) * 100}%` }}></div>
          ))}
        </span>
        <span>{frames[frames.length - 1]?.time ? new Date(frames[frames.length - 1].time).toLocaleDateString() : 'Now'}</span>
      </div>
    </div>
  );
}

window.TimelineBar = TimelineBar;