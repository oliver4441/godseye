/* KEDIS School Search — floating search bar for quick school lookup and zoom */
const { useState, useMemo, useRef, useEffect } = React;

function SchoolSearch({ schools = [], onSelectSchool }) {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef(null);

  // Keyboard shortcut: / to focus search
  useEffect(() => {
    const handler = e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;
      if (e.key === '/' && !focused) { e.preventDefault(); inputRef.current?.focus(); }
      if (e.key === 'Escape' && focused) { inputRef.current?.blur(); setQuery(''); setFocused(false); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [focused]);

  const results = useMemo(() => {
    if (!query || query.length < 2) return [];
    const q = query.toLowerCase();
    return schools
      .filter(s => {
        const name = (s.name || '').toLowerCase();
        const constituency = (s.constituency || '').toLowerCase();
        return name.includes(q) || constituency.includes(q);
      })
      .slice(0, 8);
  }, [query, schools]);

  const handleSelect = school => {
    setQuery('');
    setFocused(false);
    inputRef.current?.blur();
    onSelectSchool?.(school);
  };

  return (
    <div className="hidden sm:block fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-[60] w-[min(360px,calc(100vw-2rem))] pointer-events-auto">
      <div className={`relative bg-slate-950/80 backdrop-blur-2xl border rounded-2xl shadow-2xl transition-all duration-200 ${
        focused ? 'border-blue-500/40 shadow-blue-500/10' : 'border-white/[0.08]'
      }`}>
        {/* Search input */}
        <div className="flex items-center gap-2.5 px-4 py-2.5">
          <i className="icon-search text-[11px] text-slate-500 shrink-0"></i>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 200)}
            placeholder="Search schools…"
            className="flex-1 bg-transparent text-xs text-white placeholder-slate-500 outline-none font-medium"
          />
          {query ? (
            <button onClick={() => { setQuery(''); inputRef.current?.focus(); }}
              className="w-5 h-5 rounded-md flex items-center justify-center text-slate-500 hover:text-white hover:bg-white/5 transition-all">
              <i className="icon-x text-[9px]"></i>
            </button>
          ) : (
            <kbd className="hidden lg:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.06] text-[8px] text-slate-600 font-mono">/</kbd>
          )}
        </div>

        {/* Results dropdown */}
        {focused && results.length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-slate-950/95 backdrop-blur-2xl border border-white/[0.08] rounded-xl shadow-2xl overflow-hidden max-h-64 overflow-y-auto kedis-scroll">
            {results.map(school => (
              <button key={school.id}
                onClick={() => handleSelect(school)}
                className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-white/[0.04] transition-all text-left group">
                <div className={`w-2 h-2 rounded-full shrink-0 ${
                  school.health === 'critical' ? 'bg-red-400' : school.health === 'warning' ? 'bg-amber-400' : 'bg-emerald-400'
                }`}></div>
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-semibold text-white truncate group-hover:text-blue-300 transition-colors">{school.name}</div>
                  <div className="text-[9px] text-slate-500">{school.constituency} · Score {school.score}%</div>
                </div>
                <i className="icon-chevron-right text-[8px] text-slate-600 group-hover:text-slate-400 transition-colors shrink-0"></i>
              </button>
            ))}
          </div>
        )}

        {/* No results */}
        {focused && query.length >= 2 && results.length === 0 && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-slate-950/95 backdrop-blur-2xl border border-white/[0.08] rounded-xl shadow-2xl p-4 text-center">
            <div className="text-[10px] text-slate-500">No schools found for "{query}"</div>
          </div>
        )}
      </div>
    </div>
  );
}

window.SchoolSearch = SchoolSearch;
