function SchoolList({ constituency, schools, selectedSchool, onSelectSchool, onClose }) {
  const [minimized, setMinimized] = React.useState(false);

  if (minimized) {
    return (
      <div className="absolute top-1/2 left-0 -translate-y-1/2 z-20">
        <button onClick={() => setMinimized(false)} className="bg-[#111827] border border-gray-700 rounded-r-lg px-2.5 py-5 text-gray-400 hover:text-white hover:bg-gray-800 transition-colors">
          <div className="icon-chevron-right text-sm"></div>
        </button>
      </div>
    );
  }

  return (
    <div className="absolute top-0 left-0 h-full w-[340px] glass-panel rounded-none border-y-0 border-l-0 z-20 shadow-2xl flex flex-col" data-name="SchoolList">
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
        <div>
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">{constituency.county} County</h3>
          <h2 className="text-lg font-bold text-white mt-0.5">{constituency.name}</h2>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => setMinimized(true)} className="icon-btn">
            <div className="icon-chevron-left text-xs"></div>
          </button>
          <button onClick={onClose} className="icon-btn">
            <div className="icon-x"></div>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {schools.map(school => {
          const hc = healthConfig(school.health);
          const active = selectedSchool && selectedSchool.id === school.id;
          return (
            <button
              key={school.id}
              onClick={() => onSelectSchool(school)}
              className={`w-full flex items-center gap-3 p-3 rounded-xl transition-colors text-left ${active ? 'bg-blue-600/20 border border-blue-500/30' : 'bg-gray-800/30 border border-gray-800 hover:border-gray-600'}`}
            >
              <div className={`w-3 h-3 rounded-full shrink-0 ${active ? 'ring-2 ring-blue-400 ring-offset-1 ring-offset-[#111827]' : ''}`} style={{ backgroundColor: hc.color }}></div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-white truncate">{school.name}</div>
                <div className="text-xs text-gray-400 mt-0.5">{school.phase} &mdash; {school.capacity.students} students</div>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${hc.bg} ${hc.text}`}>{school.score}%</span>
            </button>
          );
        })}
      </div>

      <div className="px-5 py-3 border-t border-gray-800 text-center">
        <span className="text-xs text-gray-500">{schools.length} school{schools.length !== 1 ? 's' : ''} in constituency</span>
      </div>
    </div>
  );
}
