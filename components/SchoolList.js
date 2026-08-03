const { useState, useMemo, useRef, useCallback, useEffect } = React;

const STATUS_COLORS = { good: '#10B981', warning: '#F59E0B', critical: '#DC2626' };
const STATUS_LABELS = { good: 'Good', warning: 'Fair', critical: 'Critical' };
const PAGE_SIZES = [10, 20, 50];
const SOURCE_STYLES = {
  'Census 2010': 'bg-slate-500/10 text-slate-400 border-slate-500/20',
  'MOE 2016': 'bg-amber-500/10 text-amber-300 border-amber-500/25',
  'OSM 2026': 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25',
};

// Virtualization constants - render only visible rows
const VIRTUAL_BUFFER = 20;
const MAX_RENDERED_ROWS = 500;
const ROW_HEIGHT = 56; // approximate row height in pixels (including border)

function SchoolList({ schools = [], onSelect, searchQuery: externalSearch = '' }) {
  const [sortKey, setSortKey] = useState('name');
  const [sortDir, setSortDir] = useState('asc');
  const [search, setSearch] = useState(externalSearch);
  const [filterConst, setFilterConst] = useState('');
  const [filterHealth, setFilterHealth] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);

  // Sync external search
  if (externalSearch && externalSearch !== search) setSearch(externalSearch);

  const constituencies = useMemo(() => [...new Set(schools.map(s => s.constituency).filter(Boolean))].sort(), [schools]);
  const healthOptions = useMemo(() => [...new Set(schools.map(s => s.health).filter(Boolean))], [schools]);

  // Filter + sort
  const filtered = useMemo(() => {
    let items = schools.filter(s => {
      if (search && !s.name.toLowerCase().includes(search.toLowerCase())) return false;
      if (filterConst && s.constituency !== filterConst) return false;
      if (filterHealth && s.health !== filterHealth) return false;
      return true;
    });
    items.sort((a, b) => {
      let va, vb;
      switch (sortKey) {
        case 'name': va = a.name; vb = b.name; break;
        case 'phase': va = a.phase || ''; vb = b.phase || ''; break;
        case 'constituency': va = a.constituency || ''; vb = b.constituency || ''; break;
        case 'students': va = a.capacity?.students || 0; vb = b.capacity?.students || 0; break;
        case 'score': va = a.score || 0; vb = b.score || 0; break;
        case 'health': va = a.health || ''; vb = b.health || ''; break;
        default: va = a.name; vb = b.name;
      }
      if (va < vb) return sortDir === 'asc' ? -1 : 1;
      if (va > vb) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return items;
  }, [schools, search, filterConst, filterHealth, sortKey, sortDir]);

  const totalPages = Math.ceil(filtered.length / pageSize) || 1;
  const paged = filtered.slice(page * pageSize, (page + 1) * pageSize);
  const hasFilters = search || filterConst || filterHealth;

  // Virtualization: track scroll to render only visible rows
  const [scrollTop, setScrollTop] = useState(0);
  const listRef = useRef(null);
  const handleScroll = useCallback((e) => {
    setScrollTop(e.target.scrollTop);
  }, []);

  const { startIndex, endIndex } = useMemo(() => {
    const start = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - VIRTUAL_BUFFER);
    const end = Math.min(filtered.length, start + Math.ceil(MAX_RENDERED_ROWS / ROW_HEIGHT) + VIRTUAL_BUFFER);
    return { startIndex: start, endIndex: end };
  }, [scrollTop, filtered.length]);

  const visibleRows = useMemo(() => filtered.slice(startIndex, endIndex), [filtered, startIndex, endIndex]);

  const toggleSort = useCallback((key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('asc'); }
    setPage(0);
  }, [sortKey, setSortDir, setSortKey, setPage]);

  const sortIndicator = (key) => {
    if (sortKey !== key) return '';
    return sortDir === 'asc' ? ' \u2191' : ' \u2193';
  };

  const exportCSV = () => {
    const headers = ['Name','Phase','Constituency','Students','Teachers','Ratio','Score','Health'];
    const rows = filtered.map(s => [
      `"${s.name}"`, s.phase || '', s.constituency || '',
      s.capacity?.students || 0, s.capacity?.teachers || 0,
      s.capacity?.ratio || '', s.score || 0, s.health || ''
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'kedis_schools_export.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  const exportPDF = () => {
    const headers = ['Name','Phase','Constituency','Students','Teachers','Ratio','Score','Health'];
    const rows = filtered.map(s => [
      s.name, s.phase || '', s.constituency || '',
      s.capacity?.students || 0, s.capacity?.teachers || 0,
      s.capacity?.ratio || '', s.score || 0, STATUS_LABELS[s.health] || s.health || ''
    ]);
    exportToPDF({
      title: 'School Directory — Kericho County',
      subtitle: `${filtered.length} schools`, headers, rows,
      filename: 'kedis_school_directory',
    });
  };

  const clearFilters = () => { setSearch(''); setFilterConst(''); setFilterHealth(''); setPage(0); };

  // Header cell component
  const Th = ({ k, label, className = '' }) => (
    <th
      onClick={() => toggleSort(k)}
      className={`text-left py-2.5 px-2 font-semibold text-[10px] text-text-tertiary uppercase tracking-wider cursor-pointer hover:text-text-secondary select-none whitespace-nowrap transition-colors ${className}`}
    >
      {label}{sortIndicator(k)}
    </th>
  );

  return (
    <div className="glass-panel p-0 h-full flex flex-col overflow-hidden animate-fade-in">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-2 border-b border-surface-border shrink-0 flex-wrap">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-text-primary">School Directory</h3>
          <span className="text-[10px] bg-brand-blue/10 text-brand-blue px-2 py-0.5 rounded-full font-medium">{filtered.length} / {schools.length}</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={exportCSV} className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-text-tertiary hover:text-text-primary bg-surface-hover hover:bg-surface-elevated rounded-lg transition-colors">
            <i className="icon-download text-xs"></i>
            Export CSV
          </button>
          <button onClick={exportPDF} className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-text-tertiary hover:text-text-primary bg-surface-hover hover:bg-surface-elevated rounded-lg transition-colors">
            <i className="icon-file-text text-xs"></i>
            Export PDF
          </button>
          <select value={pageSize} onChange={e => { setPageSize(Number(e.target.value)); setPage(0); }}
            className="bg-surface-hover/40 border border-surface-border rounded-lg px-2 py-1.5 text-[11px] text-text-tertiary focus:outline-none focus:border-brand-blue/40 w-16">
            {PAGE_SIZES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap px-4 py-2 border-b border-surface-divider shrink-0">
        <div className="relative flex-1 max-w-xs">
          <i className="icon-search absolute left-2.5 top-1/2 -translate-y-1/2 text-text-tertiary text-xs pointer-events-none"></i>
          <input value={search} onChange={e => { setSearch(e.target.value); setPage(0); }}
            placeholder="Search by name..." className="w-full h-8 pl-8 pr-7 bg-surface-inset/60 border border-surface-border rounded-lg text-xs text-text-primary placeholder-text-tertiary focus:outline-none focus:border-brand-blue/40 transition-colors" />
          {search && <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-text-tertiary hover:text-text-secondary"><i className="icon-x text-xs"></i></button>}
        </div>
        <select value={filterConst} onChange={e => { setFilterConst(e.target.value); setPage(0); }}
          className="bg-surface-inset/60 border border-surface-border rounded-lg px-3 py-1.5 text-xs text-text-tertiary focus:outline-none focus:border-brand-blue/40">
          <option value="">All Constituencies</option>
          {constituencies.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={filterHealth} onChange={e => { setFilterHealth(e.target.value); setPage(0); }}
          className="bg-surface-inset/60 border border-surface-border rounded-lg px-3 py-1.5 text-xs text-text-tertiary focus:outline-none focus:border-brand-blue/40">
          <option value="">All Health</option>
          {healthOptions.map(h => <option key={h} value={h}>{STATUS_LABELS[h] || h}</option>)}
        </select>
        {hasFilters && (
          <button onClick={clearFilters} className="px-3 py-1.5 text-xs text-text-tertiary hover:text-text-primary hover:bg-surface-hover rounded-lg transition-colors">
            Clear
          </button>
        )}
      </div>

      {/* Table */}
      <div className="flex-1 overflow-x-auto overflow-y-auto scrollbar-thin" ref={listRef} onScroll={handleScroll}>
        {paged.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-16">
            <i className="icon-search-x text-4xl text-text-muted mb-3"></i>
            <p className="text-sm text-text-tertiary mb-1">No schools match your search</p>
            <p className="text-xs text-text-muted mb-4">Try adjusting your filters</p>
            <button onClick={clearFilters} className="px-4 py-2 bg-surface-hover/60 hover:bg-surface-elevated/60 rounded-lg text-xs text-text-tertiary transition-colors">Clear all filters</button>
          </div>
        ) : (
          <table className="w-full text-sm min-w-[540px] md:min-w-0">
            <thead className="sticky top-0 bg-surface-deepest z-10">
              <tr className="border-b border-surface-border">
                <Th k="name" label="School Name" />
                <Th k="phase" label="Phase" className="hidden lg:table-cell" />
                <Th k="constituency" label="Constituency" className="hidden md:table-cell" />
                <Th k="students" label="Students" className="text-right" />
                <Th k="score" label="Score" className="text-right hidden sm:table-cell" />
                <Th k="health" label="Status" className="text-right" />
              </tr>
            </thead>
            <tbody>
              {/* Virtual spacer to maintain scroll height */}
              {startIndex > 0 && (
                <tr style={{ height: startIndex * ROW_HEIGHT }}><td colSpan="6" /></tr>
              )}
              {visibleRows.map(s => {
                const hc = STATUS_COLORS[s.health] || '#6B7280';
                return (
                  <tr key={s.id}
                    onClick={() => onSelect(s)}
                    className="border-b border-surface-divider hover:bg-surface-hover cursor-pointer transition-colors group"
                  >
                    <td className="py-2.5 px-2">
                      <div className="text-xs text-text-primary group-hover:text-white transition-colors font-medium truncate max-w-[200px]">{s.name}</div>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        <span className="text-[10px] text-text-tertiary">{s.phase} &middot; {s.capacity?.students || 0} students</span>
                        {s.source && (
                          <span className={`inline-flex items-center px-1.5 py-px rounded border text-[9px] font-medium ${SOURCE_STYLES[s.source] || 'bg-surface-hover text-text-tertiary border-surface-border'}`} title={`Data source: ${s.source}`}>
                            <i className="icon-database text-[9px] mr-1"></i>
                            {s.source}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-xs text-text-tertiary hidden lg:table-cell">{s.phase || '-'}</td>
                    <td className="py-2.5 px-2 text-xs text-text-tertiary hidden md:table-cell">{s.constituency || '-'}</td>
                    <td className="py-2.5 px-2 text-xs text-text-secondary text-right font-mono">{s.capacity?.students || 0}</td>
                    <td className="py-2.5 px-2 text-xs text-right hidden sm:table-cell">
                      <span className="font-mono" style={{ color: hc }}>{s.score || 0}%</span>
                    </td>
                    <td className="py-2.5 px-2 text-right">
                      <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-medium
                        ${s.health === 'good' ? 'badge-good' : s.health === 'warning' ? 'badge-warning' : s.health === 'critical' ? 'badge-critical' : 'badge-neutral'}`}>
                        <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: hc }}></div>
                        {STATUS_LABELS[s.health] || s.health}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {/* End spacer */}
              {endIndex < filtered.length && (
                <tr style={{ height: (filtered.length - endIndex) * ROW_HEIGHT }}><td colSpan="6" /></tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {filtered.length > 0 && (
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-surface-border shrink-0">
          <span className="text-[10px] text-text-tertiary">
            Showing {page * pageSize + 1}–{Math.min((page + 1) * pageSize, filtered.length)} of {filtered.length}
          </span>
          <div className="flex items-center gap-1">
            <button disabled={page === 0} onClick={() => setPage(p => p - 1)}
              className="px-2.5 py-1.5 text-xs text-text-tertiary hover:text-text-primary disabled:text-text-muted disabled:cursor-default bg-surface-hover hover:bg-surface-elevated disabled:bg-transparent rounded-lg transition-colors">
              <i className="icon-chevron-left text-xs"></i>
            </button>
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
              const start = Math.max(0, Math.min(page - 2, totalPages - 5));
              const p = start + i;
              return (
                <button key={p} onClick={() => setPage(p)}
                  className={`w-7 h-7 text-xs rounded-lg transition-colors ${p === page ? 'bg-brand-blue/15 text-brand-blue font-semibold' : 'text-text-tertiary hover:text-text-secondary hover:bg-surface-hover'}`}>
                  {p + 1}
                </button>
              );
            })}
            <button disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}
              className="px-2.5 py-1.5 text-xs text-text-tertiary hover:text-text-primary disabled:text-text-muted disabled:cursor-default bg-surface-hover hover:bg-surface-elevated disabled:bg-transparent rounded-lg transition-colors">
              <i className="icon-chevron-right text-xs"></i>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
