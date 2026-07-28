function RightDrawer({ school, onClose }) {
  if (!school) return null;
  const statusBadge = { excellent:'text-green-400 bg-green-500/10', good:'text-blue-400 bg-blue-500/10', fair:'text-amber-400 bg-amber-500/10' };
  return (
    <div className="w-full lg:w-80 bg-[#0F172A]/95 lg:bg-[#0F172A]/90 backdrop-blur-md border-t lg:border-l border-gray-800/50 flex flex-col shrink-0 overflow-y-auto max-h-[50vh] lg:max-h-none rounded-t-2xl lg:rounded-none fixed bottom-0 left-0 right-0 z-20 lg:relative shadow-2xl lg:shadow-none">
      <div className="p-4 border-b border-gray-800/50 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">School Details</h3>
        <button onClick={onClose} className="icon-btn"><div className="icon-x text-base"></div></button>
      </div>
      <div className="p-4 space-y-4">
        <div>
          <div className="text-base font-bold text-white mb-1">{school.name}</div>
          <div className={`inline-flex text-xs px-2 py-0.5 rounded-full ${statusBadge[school.status]}`}>{school.status}</div>
        </div>
        <div className="grid grid-cols-2 gap-3 text-xs text-gray-400">
          <div className="glass-panel p-3"><div className="text-white font-bold text-base">{school.students}</div>Students</div>
          <div className="glass-panel p-3"><div className="text-white font-bold text-base">{school.teachers}</div>Teachers</div>
        </div>
        <div className="glass-panel p-3 text-xs text-gray-400">
          <div className="text-gray-500 mb-1">Student:Teacher Ratio</div>
          <div className="text-white font-bold text-base">{(school.students / school.teachers).toFixed(1)}:1</div>
        </div>
        <div className="glass-panel p-3 text-xs text-gray-400">
          <div className="text-gray-500 mb-1">Coordinates</div>
          <div className="text-white font-mono text-xs">{school.lat.toFixed(4)}, {school.lng.toFixed(4)}</div>
        </div>
      </div>
    </div>
  );
}
