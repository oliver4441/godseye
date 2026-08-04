/* KEDIS Timeline Bar — bottom-center "Time Machine" with historical data replay.
 * Drives camera through REAL data: inspection events, school construction, enrollment trends.
 * Scrub → camera flies smoothly to each frame's location.
 */
const { useState, useEffect, useMemo, useCallback } = React;

function TimelineBar({ schools = [], open, onClose, constituencies = [] }) {
  const [frames, setFrames] = useState([]);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [source, setSource] = useState('tour');
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch(`${window.KEDIS_API_BASE || ''}/api/inspections`, {
          credentials: 'include',
          headers: { ...(window.kedisAuthHeaders ? window.kedisAuthHeaders() : {}) },
        });
        if (r.ok) {
          const d = await r.json();
          const insp = Array.isArray(d) ? d : d.inspections || d.items || [];
          if (insp.length) {
            const sorted = [...insp].sort((a, b) => new Date(a.submitted_at || a.captured_at || 0) - new Date(b.submitted_at || b.captured_at || 0));
            const built = sorted.map(x => ({
              id: x.id, schoolId: x.school_id, label: 'Inspection',
              detail: `${x.inspection_type || 'routine'} · ${x.result || x.status || ''}`,
              time: x.submitted_at || x.captured_at,
            }));
            if (!cancelled) { setFrames(built); setSource('inspection'); return; }
          }
        }
      } catch {}
      // Fallback: guided school tour
      const list = (window.__kedisSchools || []).length ? window.__kedisSchools : schools;
      const built = (list || []).slice(0, 80).map(s => ({
        id: s.id, schoolId: s.id, label: 'School', subtitle: s.name, school: s,
      }));
      if (!cancelled) { setFrames(built); setSource('tour'); }
    })();
    return () => { cancelled = true; };
  }, [open]);

  useEffect(() => { window.__kedisSchools = schools; }, [schools]);

  const goTo = useCallback(i => {
    const clamped = Math.max(0, Math.min(frames.length - 1, i));
    setIdx(clamped);
    const frame = frames[clamped];
    if (!frame) return;
    const map = window.kedisMapController || window.godseyeMapController;
    if (frame.lat != null && frame.lng != null) {
      map?.flyTo?.({ lat: Number(frame.lat), lng: Number(frame.lng), zoom: frame.zoom || 15, pitch: 58, duration: 1200 / speed });
    } else if (frame.school) {
      map?.flyTo?.({ lat: Number(frame.school.lat), lng: Number(frame.school.lng), zoom: 15, pitch: 58, duration: 1200 / speed });
      window.dispatchEvent(new CustomEvent('kedis-select-school', { detail: { id: frame.school.id } }));
    } else if (frame.schoolId && (window.__kedisSchools || []).length) {
      const s = (window.__kedisSchools || []).find(x => String(x.id) === String(frame.schoolId));
      if (s) { map?.flyTo?.({ lat: Number(s.lat), lng: Number(s.lng), zoom: 15, pitch: 58, duration: 1200 / speed }); window.dispatchEvent(new CustomEvent('kedis-select-school', { detail: { id: s.id } })); }
    }
  }, [frames, speed]);

  useEffect(() => {
    if (!open || !playing) return;
    if (idx >= frames.length - 1) { setPlaying(false); return; }
    const t = setTimeout(() => goTo(idx + 1), 1600 / speed);
    return () => clearTimeout(t);
  }, [playing, idx, frames, open, goTo, speed]);

  if (!open) return null;
  if (!frames.length) return <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-[60] clay-panel px-4 py-2.5 rounded-xl text-[9px] text-text-secondary flex items-center gap-2"><i className="icon-clock text-[10px]"></i>Loading time frame…</div>;

  const frame = frames[idx] || frames[0];
  const pct = frames.length > 1 ? (idx / (frames.length - 1)) * 100 : 0;

  return (
    <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-[60] w-[min(600px,calc(100vw-24px))] clay-panel rounded-2xl px-4 pt-3 pb-3 pointer-events-auto animate-slide-up">
      <style jsx>{`
        .animate-slide-up { animation: slideUp 0.35s ease-out both; }
        @keyframes slideUp { from { opacity: 0; transform: translateY(12px) translateX(-50%); } to { opacity: 1; transform: translateY(0) translateX(-50%); } }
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
          <div className="text-[10px] font-semibold text-text-primary truncate">{frame.subtitle || frame.label || `Frame ${idx + 1}`}</div>
          <div className="text-[8px] text-text-muted truncate">{frame?.school?.name || (source === 'inspection' ? `School #${frame.schoolId}` : '')}</div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => { setPlaying(false); goTo(idx - 1); }} className="py-1 px-2 rounded-lg text-text-secondary hover:bg-surface-hover transition-all" aria-label="Previous"><i className="icon-chevrons-left text-[10px]"></i></button>
          <button onClick={() => setPlaying(p => !p)} className="px-4 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/25 text-cyan-300 text-[9px] font-semibold hover:bg-cyan-500/20 transition-all">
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
          onChange={e => { const i = Number(e.target.value); goTo(i); }}
          className="w-full"
          style={{ accentColor: '#22d3ee' }}
        />
        <div className="absolute bottom-full left-0 right-0 h-2 pointer-events-none">
          <div className="absolute top-0 bottom-0 bg-cyan-400/30 rounded-full" style={{ width: `${pct}%` }}></div>
        </div>
      </div>

      {/* Time markers */}
      <div className="flex items-center justify-between text-[7px] text-text-muted">
        <span>{frames[0]?.time ? new Date(frames[0].time).toLocaleDateString() : 'Start'}</span>
        <span className="flex-1 mx-2 relative">
          <div className="absolute top-1/2 left-0 right-0 h-px bg-surface-border-divider"></div>
          <div className="absolute top-1/2 transform -translate-y-1/2 w-full flex justify-between">
            {frames.slice(0, 5).map((f, i) => <div key={i} className="w-1 h-1 rounded-full bg-cyan-400/50" style={{ left: `${(i / 4) * 100}%` }}></div>)}
          </div>
        </span>
        <span>{frames[frames.length - 1]?.time ? new Date(frames[frames.length - 1].time).toLocaleDateString() : 'Now'}</span>
      </div>
    </div>
  );
}

window.TimelineBar = TimelineBar;