/* KEDIS Global Search HUD — top-left AI command/search bar.
 * Natural language queries, quick actions, school lookup, map navigation.
 */
const { useState, useRef, useEffect, useCallback, useMemo } = React;

function GlobalSearchHUD({ schools = [], constituencies = [], onSelectSchool, onFocusCounty, onFocusSubcounty, onClearContext }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef(null);
  const containerRef = useRef(null);

  const allSearchable = useMemo(() => [
    ...schools.map(s => ({ type: 'school', id: s.id, name: s.name, subtitle: `${s.constituency} · ${s.phase}`, data: s })),
    ...constituencies.map(c => ({ type: 'constituency', id: c.id, name: c.name, subtitle: 'Constituency', data: c })),
    { type: 'action', id: 'county', name: 'Kericho County View', subtitle: 'Reset to county overview', data: null },
    { type: 'action', id: 'terrain', name: 'Toggle Terrain', subtitle: '3D elevation on/off', data: 'terrain' },
    { type: 'action', id: 'aerial', name: 'Aerial View', subtitle: 'Satellite imagery with roads', data: 'aerial' },
    { type: 'action', id: 'standard', name: 'Standard View', subtitle: 'Dark vector map', data: 'standard' },
    { type: 'action', id: 'globe', name: 'Globe View', subtitle: '3D globe projection', data: 'globe' },
  ], [schools, constituencies]);

  useEffect(() => {
    if (!query.trim()) { setResults([]); return; }
    const q = query.toLowerCase();
    const filtered = allSearchable.filter(item =>
      item.name.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q) ||
      (item.data?.constituency && item.data.constituency.toLowerCase().includes(q))
    ).slice(0, 8);
    setResults(filtered);
    setSelectedIdx(0);
  }, [query, allSearchable]);

  useEffect(() => {
    const handler = e => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen(true);
        setTimeout(() => inputRef.current?.focus(), 50);
      }
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
      const onClickOutside = e => { if (!containerRef.current?.contains(e.target)) setOpen(false); };
      document.addEventListener('mousedown', onClickOutside);
      return () => document.removeEventListener('mousedown', onClickOutside);
    }
  }, [open]);

  const handleKeyDown = e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelectedIdx(i => Math.min(results.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSelectedIdx(i => Math.max(0, i - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (results[selectedIdx]) executeResult(results[selectedIdx]); }
    else if (e.key === 'Escape') setOpen(false);
  };

  const executeResult = item => {
    switch (item.type) {
      case 'school':
        onSelectSchool?.(item.data);
        window.kedisMapController?.flyTo?.({ lat: item.data.lat, lng: item.data.lng, zoom: 16, pitch: 60 });
        break;
      case 'constituency':
        onFocusSubcounty?.(item.data);
        break;
      case 'action':
        if (item.id === 'county') { onFocusCounty?.(); onClearContext?.(); }
        else if (item.id === 'terrain') window.kedisMapController?.toggleTerrain?.();
        else window.kedisMapController?.setView?.(item.data);
        break;
    }
    setQuery('');
    setOpen(false);
  };

  if (!open && !query) return null;

  return (
    <FloatingWidget
      id="global-search"
      title="Command"
      icon="icon-sparkles"
      accent="text-cyan-400"
      zone="topLeft"
      defaultSize={{ w: 380, h: 420 }}
      minimized={false}
      onHide={() => setOpen(false)}
    >
      <div className="p-2 space-y-2">
        <div className="relative">
          <i className="icon-search absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary text-[11px]"></i>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => setOpen(true)}
            placeholder="Search schools, constituencies, commands… (⌘K)"
            className="w-full px-9 py-2.5 pl-10 rounded-xl bg-surface-elevated border border-surface-border-medium text-text-primary placeholder-text-tertiary text-[11px] focus:border-cyan-500/50 focus:outline-none transition-all"
            autoComplete="off"
          />
          {query && <button onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-text-tertiary hover:text-text-primary"><i className="icon-x text-[11px]"></i></button>}
        </div>

        {results.length > 0 && (
          <div className="max-h-[280px] overflow-y-auto scrollbar-thin space-y-0.5">
            {results.map((item, i) => (
              <button
                key={`${item.type}-${item.id}`}
                onClick={() => executeResult(item)}
                onMouseEnter={() => setSelectedIdx(i)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-all ${i === selectedIdx ? 'bg-cyan-500/10 border border-cyan-500/25' : 'hover:bg-surface-elevated/50 border border-transparent'}`}
              >
                <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                     style={{ background: item.type === 'school' ? 'rgba(59,130,246,0.15)' : item.type === 'constituency' ? 'rgba(139,92,246,0.15)' : 'rgba(34,211,238,0.15)' }}>
                  <i className={`text-[12px] ${item.type === 'school' ? 'icon-map-pin text-blue-400' : item.type === 'constituency' ? 'icon-map text-purple-400' : 'icon-zap text-cyan-400'}`}></i>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-semibold text-text-primary truncate">{item.name}</div>
                  <div className="text-[9px] text-text-tertiary truncate">{item.subtitle}</div>
                </div>
                {item.type === 'school' && item.data && (
                  <span className={`text-[8px] px-1.5 py-0.5 rounded-full font-medium ${item.data.health === 'critical' ? 'bg-red-500/20 text-red-400 border border-red-500/30' : item.data.health === 'warning' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'}`}>
                    {item.data.health}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        {!results.length && query && (
          <div className="p-4 text-center text-[10px] text-text-muted">
            <i className="icon-search text-[16px] mb-1 block opacity-40"></i>
            No matches for "{query}"
          </div>
        )}

        {!query && (
          <div className="pt-2 border-t border-surface-border-divider space-y-1">
            <div className="text-[8px] text-text-muted uppercase tracking-wider px-2">Quick Actions</div>
            {['county', 'aerial', 'standard', 'globe', 'terrain'].map(id => {
              const item = allSearchable.find(x => x.id === id);
              return item && (
                <button key={id} onClick={() => executeResult(item)}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-surface-elevated/50 transition-all text-left">
                  <i className={`icon-zap text-cyan-400 text-[12px]`}></i>
                  <span className="text-[10px] text-text-secondary">{item.name}</span>
                  <span className="text-[8px] text-text-muted ml-auto">{item.subtitle}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </FloatingWidget>
  );
}

window.GlobalSearchHUD = GlobalSearchHUD;