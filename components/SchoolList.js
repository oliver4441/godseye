const schoolStatusColors = {
  good: '#22C55E',
  warning: '#F59E0B',
  critical: '#EF4444'
};

function SchoolList({ schools, onSelect }) {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [filterConstituency, setFilterConstituency] = React.useState('');
  const [filterHealth, setFilterHealth] = React.useState('');

  // Derive unique filter options
  const constituencies = [...new Set(schools.map(s => s.constituency).filter(Boolean))].sort();
  const healthStatuses = [...new Set(schools.map(s => s.health).filter(Boolean))];

  // Apply filters
  const filtered = schools.filter(s => {
    if (searchQuery && !s.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (filterConstituency && s.constituency !== filterConstituency) return false;
    if (filterHealth && s.health !== filterHealth) return false;
    return true;
  });

  const hasFilters = searchQuery || filterConstituency || filterHealth;

  return (
    <div className="glass-panel p-4 h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-3 shrink-0">
        <h3 className="text-sm font-semibold text-white">School Directory</h3>
        <span className="text-xs bg-blue-500/10 text-blue-400 px-2 py-0.5 rounded-full">{filtered.length} / {schools.length}</span>
      </div>

      {/* Search */}
      <div className="relative mb-2 shrink-0">
        <div className="icon-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm"></div>
        <input
          type="text"
          placeholder="Search schools..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          className="w-full bg-gray-800/50 border border-gray-700/50 rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500/40 transition-colors"
        />
        {searchQuery && (
          <button onClick={() => setSearchQuery('')} className="icon-x absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white text-xs"></button>
        )}
      </div>

      {/* Filter row */}
      <div className="flex gap-2 mb-3 shrink-0">
        <select
          value={filterConstituency}
          onChange={e => setFilterConstituency(e.target.value)}
          className="flex-1 bg-gray-800/50 border border-gray-700/50 rounded-lg px-3 py-2 text-xs text-gray-300 focus:outline-none focus:border-blue-500/40 appearance-none cursor-pointer"
        >
          <option value="">All Constituencies</option>
          {constituencies.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select
          value={filterHealth}
          onChange={e => setFilterHealth(e.target.value)}
          className="flex-1 bg-gray-800/50 border border-gray-700/50 rounded-lg px-3 py-2 text-xs text-gray-300 focus:outline-none focus:border-blue-500/40 appearance-none cursor-pointer"
        >
          <option value="">All Health Status</option>
          {healthStatuses.map(h => (
            <option key={h} value={h}>{h.charAt(0).toUpperCase() + h.slice(1)}</option>
          ))}
        </select>
        {hasFilters && (
          <button
            onClick={() => { setSearchQuery(''); setFilterConstituency(''); setFilterHealth(''); }}
            className="px-3 py-2 text-xs text-gray-500 hover:text-white hover:bg-gray-800/40 rounded-lg transition-colors"
          >
            Clear
          </button>
        )}
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto scrollbar-thin space-y-1.5">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-12">
            <div className="icon-search-x text-4xl text-gray-700 mb-3"></div>
            <p className="text-sm text-gray-500 mb-1">No schools match your search</p>
            <p className="text-xs text-gray-600 mb-4">Try adjusting your filters</p>
            <button
              onClick={() => { setSearchQuery(''); setFilterConstituency(''); setFilterHealth(''); }}
              className="px-4 py-2 bg-gray-800/60 hover:bg-gray-700/60 rounded-lg text-xs text-gray-400 transition-colors"
            >
              Clear all filters
            </button>
          </div>
        ) : (
          filtered.map(s => (
            <button key={s.id}
              onClick={() => onSelect(s)}
              className="w-full flex items-center justify-between p-2.5 rounded-lg hover:bg-gray-800/40 transition-colors text-left group"
            >
              <div className="min-w-0">
                <div className="text-sm text-gray-200 group-hover:text-white transition-colors truncate">{s.name}</div>
                <div className="text-xs text-gray-500">
                  {s.capacity?.students || 0} students · {s.phase}
                  {s.constituency && ` · ${s.constituency}`}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 ml-3">
                <span className="text-xs text-gray-500">{s.score}%</span>
                <div className="w-2 h-2 rounded-full shrink-0"
                  style={{ background: schoolStatusColors[s.health] || '#6B7280' }}></div>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
