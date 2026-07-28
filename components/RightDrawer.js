function RightDrawer({ school, constituency, onClose, benchmarkRatio }) {
  const hc = healthConfig(school.health);

  return (
    <div className="absolute top-0 right-0 h-full w-[450px] glass-panel rounded-none border-y-0 border-r-0 z-20 shadow-2xl flex flex-col overflow-hidden" data-name="RightDrawer-Report">
      <div className="flex-1 overflow-y-auto">
        <div className="relative h-48 bg-gray-800">
          <img src={"https://picsum.photos/seed/school-" + school.id + "/800/400"} className="w-full h-full object-cover opacity-60" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111827] to-transparent"></div>
          <button onClick={onClose} className="absolute top-4 right-4 icon-btn bg-black/50 backdrop-blur-sm">
            <div className="icon-x"></div>
          </button>
          <div className="absolute bottom-4 left-6 right-6">
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span className={'px-2.5 py-0.5 rounded text-xs font-semibold ' + hc.bg + ' ' + hc.text + ' ' + hc.border}>
                {hc.label} &mdash; {school.score} Health Score
              </span>
              {constituency && (
                <span className="bg-blue-500/20 text-blue-400 px-2.5 py-0.5 rounded text-xs font-semibold">
                  {constituency.name}
                </span>
              )}
              <span className="bg-gray-700 text-gray-300 px-2.5 py-0.5 rounded text-xs font-medium">
                {school.phase}
              </span>
            </div>
            <h2 className="text-2xl font-bold text-white leading-tight">{school.name}</h2>
            <p className="text-gray-300 text-sm flex items-center mt-1">
              <div className="icon-map-pin text-xs mr-1"></div> {school.address}
            </p>
            <p className="text-gray-400 text-xs mt-1">
              <div className="icon-phone text-xs inline mr-1"></div> {school.contact}
            </p>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <details className="group" open>
            <summary className="text-sm font-semibold text-gray-400 uppercase tracking-wider flex items-center cursor-pointer list-none select-none hover:text-gray-300 transition-colors">
              <div className="icon-building-2 mr-2 text-blue-400"></div>
              <span className="flex-1">Facility Condition</span>
              <div className="icon-chevron-down text-xs text-gray-500 group-open:rotate-180 transition-transform"></div>
            </summary>
            <div className="mt-4 grid grid-cols-1 gap-4">
              {[
                { key: 'classrooms', label: 'Classrooms', icon: 'icon-door' },
                { key: 'washrooms', label: 'Washrooms', icon: 'icon-droplets' },
                { key: 'sportsFields', label: 'Sports Fields', icon: 'icon-running' }
              ].map(item => {
                const f = school.facilities[item.key];
                const fhc = healthConfig(f.rating);
                return (
                  <div key={item.key} className="bg-gray-800/40 p-4 rounded-xl border border-gray-700/50">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className={item.icon + ' text-sm ' + fhc.text}></div>
                        <span className="text-sm font-semibold text-white">{item.label}</span>
                      </div>
                      <span className={'px-2 py-0.5 rounded text-[11px] font-semibold ' + fhc.bg + ' ' + fhc.text + ' ' + fhc.border}>
                        {fhc.label}
                      </span>
                    </div>
                    <p className="text-sm text-gray-400 leading-relaxed">{f.notes}</p>
                  </div>
                );
              })}
            </div>
          </details>

          <details className="group" open>
            <summary className="text-sm font-semibold text-gray-400 uppercase tracking-wider flex items-center cursor-pointer list-none select-none hover:text-gray-300 transition-colors">
              <div className="icon-users mr-2 text-blue-400"></div>
              <span className="flex-1">Capacity &amp; Resource Metrics</span>
              <div className="icon-chevron-down text-xs text-gray-500 group-open:rotate-180 transition-transform"></div>
            </summary>
            <div className="mt-4 grid grid-cols-3 gap-4">
              <div className="bg-gray-800/40 p-4 rounded-xl border border-gray-700/50 text-center">
                <div className="icon-user text-gray-400 mb-2 inline-block"></div>
                <div className="text-2xl font-bold text-white">{school.capacity.students}</div>
                <div className="text-xs text-gray-400 mt-1 uppercase tracking-wider">Students</div>
              </div>
              <div className="bg-gray-800/40 p-4 rounded-xl border border-gray-700/50 text-center">
                <div className="icon-user-check text-gray-400 mb-2 inline-block"></div>
                <div className="text-2xl font-bold text-white">{school.capacity.teachers}</div>
                <div className="text-xs text-gray-400 mt-1 uppercase tracking-wider">Teachers</div>
              </div>
              <div className="bg-gray-800/40 p-4 rounded-xl border border-gray-700/50 text-center">
                <div className="icon-scale text-gray-400 mb-2 inline-block"></div>
                <div className={'text-2xl font-bold ' + ratioColor(school.capacity.ratio, benchmarkRatio)}>{school.capacity.ratio}</div>
                <div className="text-xs text-gray-400 mt-1 uppercase tracking-wider">S:T Ratio</div>
                <div className="text-[10px] text-gray-500 mt-1">Benchmark: {benchmarkRatio}:1</div>
              </div>
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}
