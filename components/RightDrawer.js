const healthConfig = {
  good: { label: 'Good', text: 'text-green-400', bg: 'bg-green-500/10', border: 'border-green-500/30', color: '#22C55E' },
  warning: { label: 'Fair', text: 'text-yellow-400', bg: 'bg-yellow-500/10', border: 'border-yellow-500/30', color: '#F59E0B' },
  critical: { label: 'Critical', text: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/30', color: '#EF4444' }
};

function RightDrawer({ school, onClose }) {
  const [expanded, setExpanded] = React.useState(true);
  if (!school) return null;

  const hc = healthConfig[school.health] || healthConfig.warning;

  return (
    <div className={`
      w-full lg:w-80 bg-[#0F172A]/95 lg:bg-[#0F172A]/90 backdrop-blur-md
      border-t lg:border-l border-gray-800/50 flex flex-col shrink-0
      overflow-y-auto
      fixed bottom-0 left-0 right-0 z-20 lg:relative
      shadow-2xl lg:shadow-none
      transition-all duration-300 ease-in-out
      ${expanded ? 'max-h-[60vh] lg:max-h-none' : 'max-h-[52px] lg:max-h-none'}
      rounded-t-2xl lg:rounded-none
    `}>
      {/* Mobile drag handle + header */}
      <div
        className="lg:hidden flex items-center justify-between p-3 border-b border-gray-800/50 cursor-pointer"
        onClick={() => setExpanded(e => !e)}
      >
        <div className="flex items-center gap-3">
          {/* Drag indicator */}
          <div className="flex flex-col items-center gap-0.5">
            <div className="w-8 h-1 rounded-full bg-gray-700"></div>
            <div className="w-5 h-1 rounded-full bg-gray-700"></div>
          </div>
          <span className="text-xs text-gray-400 font-medium">
            {school.name}
          </span>
        </div>
        <button onClick={(e) => { e.stopPropagation(); onClose(); }} className="icon-btn">
          <div className="icon-x text-base"></div>
        </button>
      </div>

      {/* Desktop header */}
      <div className="hidden lg:flex p-4 border-b border-gray-800/50 items-center justify-between">
        <h3 className="text-sm font-semibold text-white">School Details</h3>
        <button onClick={onClose} className="icon-btn"><div className="icon-x text-base"></div></button>
      </div>

      {/* Content */}
      <div className="p-4 space-y-4">
        <div>
          <div className="text-base font-bold text-white mb-1">{school.name}</div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`inline-flex text-xs px-2 py-0.5 rounded-full ${hc.bg} ${hc.text} ${hc.border}`}>{hc.label} — {school.score}%</span>
            <span className="text-xs text-gray-500">{school.phase}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs text-gray-400">
          <div className="glass-panel p-3">
            <div className="text-white font-bold text-base">{school.capacity?.students || 0}</div>
            Students
          </div>
          <div className="glass-panel p-3">
            <div className="text-white font-bold text-base">{school.capacity?.teachers || 0}</div>
            Teachers
          </div>
        </div>

        <div className="glass-panel p-3 text-xs text-gray-400">
          <div className="text-gray-500 mb-1">Student:Teacher Ratio</div>
          <div className="text-white font-bold text-base">{school.capacity?.ratio || 'N/A'}</div>
        </div>

        {school.constituency && (
          <div className="glass-panel p-3 text-xs text-gray-400">
            <div className="text-gray-500 mb-1">Constituency</div>
            <div className="text-white font-medium text-xs">{school.constituency}</div>
          </div>
        )}

        {school.address && (
          <div className="glass-panel p-3 text-xs text-gray-400">
            <div className="text-gray-500 mb-1">Address</div>
            <div className="text-white font-medium text-xs">{school.address}</div>
          </div>
        )}

        {school.contact && (
          <div className="glass-panel p-3 text-xs text-gray-400">
            <div className="text-gray-500 mb-1">Contact</div>
            <div className="text-white font-medium text-xs">{school.contact}</div>
          </div>
        )}

        <div className="glass-panel p-3 text-xs text-gray-400">
          <div className="text-gray-500 mb-1">Coordinates</div>
          <div className="text-white font-mono text-xs">{school.lat.toFixed(4)}, {school.lng.toFixed(4)}</div>
        </div>

        {/* View Full Profile button */}
        <a
          href={`/school.html?id=${school.id}`}
          className="block w-full text-center px-4 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold transition-colors"
        >
          <div className="icon-eye mr-1.5 inline-block"></div>
          View Full Profile
        </a>
      </div>
    </div>
  );
}
