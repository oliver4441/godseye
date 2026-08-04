/* KEDIS Timeline Bar — bottom-center "time machine".
 * Because the schools table has no enrollment-history series, this does NOT
 * fabricate trends. It drives the camera through REAL data:
 *   - Live inspection/operational events (calls GET /api/inspections if reachable)
 *   - Otherwise a guided school tour through the live dataset.
 * Scrub → camera flies smoothly to each frame's school.
 */
const { useState, useEffect, useMemo, useCallback } = React;

function TimelineBar({ schools = [], open, onClose }) {
  const [frames, setFrames] = useState([]);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [source, setSource] = useState('tour');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      // Prefer real inspection events with timestamps.
      try {
        const r = await fetch(`${window.KEDIS_API_BASE || ''}/api/inspections`, {
          credentials: 'include',
          headers: { ...(window.kedisAuthHeaders ? window.kedisAuthHeaders() : {}) },
        });
        if (r.ok) {
          const d = await r.json();
          const insp = Array.isArray(d) ? d : d.inspections || [];
          if (insp.length) {
            const sorted = [...insp].sort((a, b) => new Date(a.submitted_at || a.captured_at || 0) - new Date(b.submitted_at || b.captured_at || 0));
            const built = sorted.map(x => ({ id: x.id, schoolId: x.school_id, label: 'Inspection', detail: `${x.inspection_type || 'routine'} · ${x.result || x.status || ''}` }));
            if (!cancelled) { setFrames(built); setSource('inspection'); return; }
          }
        }
      } catch {}
      // Fall back to guided school tour.
      const list = (window.__kedisSchools || []).length ? window.__kedisSchools : schools;
      const built = (list || []).slice(0, 60).map(s => ({
        id: s.id, schoolId: s.id, label: 'School', subtitle: s.name, school: s,
      }));
      if (!cancelled) { setFrames(built); setSource('tour'); }
    })();
    return () => { cancelled = true; };
  }, [open]);

  // Keep list of schools in a ref so tour fallback can read them
  useEffect(() => { window.__kedisSchools = schools; }, [schools]);

  const goTo = useCallback(i => {
    const clamped = Math.max(0, Math.min(frames.length - 1, i));
    setIdx(clamped);
    const frame = frames[clamped];
    if (!frame) return;
    if (frame.lat != null && frame.lng != null) {
      const map = window.kedisMapController || window.godseyeMapController;
      map?.flyTo?.({ lat: Number(frame.lat), lng: Number(frame.lng), zoom: frame.zoom || 15, pitch: 58 });
    } else if (frame.school) {
      const map = window.kedisMapController || window.godseyeMapController;
      map?.flyTo?.({ lat: Number(frame.school.lat), lng: Number(frame.school.lng), zoom: 15, pitch: 58 });
      window.dispatchEvent(new CustomEvent('kedis-select-school', { detail: { id: frame.school.id } }));
    } else if (frame.schoolId && (window.__kedisSchools || []).length) {
      const s = (window.__kedisSchools || []).find(x => String(x.id) === String(frame.schoolId));
      const map = window.kedisMapController || window.godseyeMapController;
      map?.flyTo?.({ lat: Number(s?.lat), lng: Number(s?.lng), zoom: 15, pitch: 58 });
      if (s) window.dispatchEvent(new CustomEvent('kedis-select-school', { detail: { id: s.id } }));
    }
  }, [frames]);

  useEffect(() => {
    if (!open) return;
    if (!playing) return;
    if (idx >= frames.length - 1) { setPlaying(false); return; }
    const t = setTimeout(() => goTo(idx + 1), 1600);
    return () => clearTimeout(t);
  }, [playing, idx, frames, open, goTo]);

  if (!open) return null;
  if (!frames.length) {
    return (
      <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-[60] clay-panel px-4 py-2.5 rounded-xl text-[9px] text-text-secondary flex items-center gap-2">
        <i className="icon-clock text-[10px]"></i>Loading time frame…
      </div>
    );
  }
  const frame = frames[idx] || frames[0];
  const pct = frames.length > 1 ? (idx / (frames.length - 1)) * 100 : 0;

  return (
    <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-[60] w-[min(560px,calc(100vw-24px))] clay-panel rounded-2xl px-4 pt-3 pb-3 pointer-events-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <i className={`el-icon ${playing ? 'icon-pause' : 'icon-play'} text-cyan-400 text-[11px]`}></i>
          <span className="text-[9px] font-bold tracking-[0.18em] text-text-secondary uppercase">Time Machine</span>
          <span className="text-[8px] text-text-muted capitalize">· {source === 'inspection' ? 'inspection events' : 'school tour'}</span>
        </div>
        <button onClick={onClose} className="w-5 h-5 rounded-md flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover" aria-label="Close timeline">
          <i className="el-icon icon-x text-[10px]"></i>
        </button>
      </div>

      {/* Current frame */}
      <div className="flex items-center gap-3 mb-2">
        <div className="flex-1 min-w-0">
          <div className="text-[10px] font-semibold text-text-primary truncate">{frame.subtitle || frame.label || `Frame ${idx + 1}`}</div>
          <div className="text-[8px] text-text-muted truncate">{frame?.school?.name || (source === 'inspection' ? `School #${frame.schoolId}` : '')}</div>
        </div>
        <div className="text-[9px] font-mono text-text-muted">{idx + 1}<span className="text-text-tertiary">/{frames.length}</span></div>
      </div>

      {/* Slider */}
      <input
        type="range"
        min={0}
        max={Math.max(frames.length - 1, 1)}
        value={idx}
        onChange={e => { const i = Number(e.target.value); goTo(i); }}
        className="w-full"
        style={{ accentColor: '#22d3ee' }}
      />

      {/* Controls */}
      <div className="flex items-center justify-between mt-1.5">
        <button onClick={() => { setPlaying(false); goTo(idx - 1); }} className="py-1 px-2 rounded-lg text-text-secondary hover:bg-surface-hover transition-all" aria-label="Previous">
          <i className="el-icon icon-chevrons-left text-[10px]"></i>
        </button>
        <button
          onClick={() => setPlaying(p => !p)}
          className="px-4 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/25 text-cyan-300 text-[9px] font-semibold hover:bg-cyan-500/20 transition-all"
        >
          {playing ? <><i className="el-icon icon-pause text-[9px] mr-1"></i>Pause</> : <><i className="el-icon icon-play text-[9px] mr-1"></i>Play</>}
        </button>
        <button onClick={() => { setPlaying(false); goTo(idx + 1); }} className="py-2 px-2 rounded-md text-text-tertiary hover:bg-white/10 transition-all" aria-label="Next">
          <i className="el-icon icon-chevron-right text-[10px]"></i>
        </button>
      </div>
    </div>
  );
}

window.TimelineBar = TimelineBar;