const schoolStatusColors = {
  good: '#22C55E',
  warning: '#F59E0B',
  critical: '#EF4444'
};

function SchoolList({ schools, onSelect }) {
  return (
    <div className="glass-panel p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-white">All Schools</h3>
        <span className="text-xs bg-blue-500/10 text-blue-400 px-2 py-0.5 rounded-full">{schools.length}</span>
      </div>
      <div className="space-y-1.5 max-h-[calc(100vh-280px)] overflow-y-auto scrollbar-thin">
        {schools.map(s => (
          <button key={s.id}
            onClick={() => onSelect(s)}
            className="w-full flex items-center justify-between p-2.5 rounded-lg hover:bg-gray-800/40 transition-colors text-left group"
          >
            <div className="min-w-0">
              <div className="text-sm text-gray-200 group-hover:text-white transition-colors truncate">{s.name}</div>
              <div className="text-xs text-gray-500">{s.capacity?.students || 0} students · {s.phase}</div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500">{s.score}%</span>
              <div className="w-2 h-2 rounded-full shrink-0"
                style={{ background: schoolStatusColors[s.health] || '#6B7280' }}></div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
