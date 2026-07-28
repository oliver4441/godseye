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
              <div className="text-xs text-gray-500">{s.students} students</div>
            </div>
            <div className={`w-2 h-2 rounded-full shrink-0 ml-2`}
              style={{ background: { excellent:'#22C55E', good:'#3B82F6', fair:'#F59E0B' }[s.status] }}></div>
          </button>
        ))}
      </div>
    </div>
  );
}
