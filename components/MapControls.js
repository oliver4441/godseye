/* KEDIS Map Controls — bottom-center floating control bar.
 * Connects 9 Map Intelligence Modes, Floating Layers, Map Tools HUD, Basemap Switcher, and Time Machine.
 */
const { useState } = React;

function MapControls({
  mode = 'health',
  onModeChange,
  terrain = false,
  onTerrainToggle,
  pitch = 58,
  onPitchChange,
  onOpenLayers,
  layersOpen = false,
  onOpenTools,
  toolsOpen = false,
  onOpenModes,
  modesOpen = false,
  onCompare,
  compareOpen = false,
  onTimeline,
  timelineOpen = false,
}) {
  const [showMore, setShowMore] = useState(false);

  const MODES_LIST = [
    { key: 'health', label: 'Health', icon: 'icon-heart-pulse' },
    { key: 'infrastructure', label: 'Infra', icon: 'icon-hammer' },
    { key: 'capacity', label: 'Capacity', icon: 'icon-chart-column' },
    { key: 'risk', label: 'Risk', icon: 'icon-shield-alert' },
    { key: 'accessibility', label: 'Access', icon: 'icon-navigation' },
    { key: 'data_quality', label: 'Quality', icon: 'icon-check-circle-2' },
    { key: 'field_operations', label: 'Ops', icon: 'icon-clipboard-check' },
  ];

  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-[50] pointer-events-auto max-w-[96vw]">
      <div className="clay-panel rounded-2xl overflow-hidden p-1.5 border border-white/10 backdrop-blur-2xl shadow-2xl">
        <div className="flex items-center gap-1.5 flex-wrap justify-center">
          {/* Intelligence Modes Selector */}
          <div className="flex items-center gap-1 bg-surface-base/60 rounded-xl p-1 border border-white/5 overflow-x-auto max-w-full">
            {MODES_LIST.map(m => (
              <button
                key={m.key}
                onClick={() => onModeChange?.(m.key)}
                className={`px-2.5 py-1.5 rounded-lg text-[9.5px] font-bold tracking-wider uppercase transition-all flex items-center gap-1.5 ${
                  mode === m.key
                    ? 'bg-blue-500 text-white shadow-md shadow-blue-500/25'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
                title={`${m.label} visualization mode`}
              >
                <i className={`${m.icon} text-[10px]`}></i>
                <span className="hidden sm:inline">{m.label}</span>
              </button>
            ))}

            {/* Mode Details / Explanation Launcher */}
            <button
              onClick={onOpenModes}
              className={`px-2 py-1.5 rounded-lg text-[9px] font-bold uppercase transition-all ${
                modesOpen ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'text-slate-400 hover:text-white'
              }`}
              title="View mode details & legend"
            >
              <i className="icon-info text-[10px]"></i>
            </button>
          </div>

          <div className="w-px h-6 bg-white/10 hidden sm:block"></div>

          {/* Floating Layers Button */}
          <button
            onClick={onOpenLayers}
            className={`clay-btn px-3 py-1.5 rounded-xl text-[9.5px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all ${
              layersOpen ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'text-slate-300 hover:text-white'
            }`}
            title="Toggle Spatial Layers Panel"
          >
            <i className="icon-layers text-[10px]"></i>
            <span className="hidden sm:inline">Layers</span>
          </button>

          {/* Map Tools Button */}
          <button
            onClick={onOpenTools}
            className={`clay-btn px-3 py-1.5 rounded-xl text-[9.5px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all ${
              toolsOpen ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'text-slate-300 hover:text-white'
            }`}
            title="Measurement & Catchment Tools"
          >
            <i className="icon-ruler text-[10px]"></i>
            <span className="hidden sm:inline">Tools</span>
          </button>

          {/* Compare Button */}
          <button
            onClick={onCompare}
            className={`clay-btn px-3 py-1.5 rounded-xl text-[9.5px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all ${
              compareOpen ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40' : 'text-slate-300 hover:text-white'
            }`}
            title="Compare Constituencies"
          >
            <i className="icon-git-compare text-[10px]"></i>
            <span className="hidden sm:inline">Compare</span>
          </button>

          {/* Time Machine Button */}
          <button
            onClick={onTimeline}
            className={`clay-btn px-3 py-1.5 rounded-xl text-[9.5px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all ${
              timelineOpen ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'text-slate-300 hover:text-white'
            }`}
            title="Historical Time Machine"
          >
            <i className="icon-clock text-[10px]"></i>
            <span className="hidden sm:inline">Timeline</span>
          </button>

          <div className="w-px h-6 bg-white/10 hidden sm:block"></div>

          {/* Pitch Tilt Controls */}
          <div className="flex items-center gap-0.5 bg-surface-base/60 rounded-xl p-1 border border-white/5">
            <button
              onClick={() => onPitchChange?.(Math.max(0, (pitch || 58) - 10))}
              className="clay-btn w-6 h-6 rounded-lg flex items-center justify-center text-slate-400 hover:text-white text-[9px]"
              title="Tilt down"
            >
              <i className="icon-minus text-[9px]"></i>
            </button>
            <span className="text-[8.5px] text-slate-300 font-mono w-6 text-center">{Math.round(pitch || 58)}°</span>
            <button
              onClick={() => onPitchChange?.(Math.min(80, (pitch || 58) + 10))}
              className="clay-btn w-6 h-6 rounded-lg flex items-center justify-center text-slate-400 hover:text-white text-[9px]"
              title="Tilt up"
            >
              <i className="icon-plus text-[9px]"></i>
            </button>
          </div>

          {/* Basemap & Quick View More Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowMore(m => !m)}
              className="clay-btn w-8 h-8 rounded-xl flex items-center justify-center text-slate-300 hover:text-white transition-all"
              title="Basemap & Camera views"
            >
              <i className="icon-globe text-xs"></i>
            </button>

            {showMore && (
              <div className="absolute bottom-full mb-2 right-0 w-48 clay-panel rounded-2xl p-2 border border-white/10 backdrop-blur-2xl shadow-2xl space-y-1 animate-scale-in">
                <div className="px-2.5 py-1 text-[7.5px] font-bold text-slate-400 uppercase tracking-wider">
                  Basemap Engine
                </div>
                {[
                  { label: 'Aerial Satellite', icon: 'icon-satellite', view: 'aerial' },
                  { label: 'Dark Vector Map', icon: 'icon-map', view: 'standard' },
                  { label: '3D Elevation Terrain', icon: 'icon-mountain', view: 'terrain' },
                  { label: 'Global 3D Globe', icon: 'icon-globe', view: 'globe' },
                ].map(item => (
                  <button
                    key={item.view}
                    onClick={() => {
                      window.kedisMapController?.setView?.(item.view);
                      setShowMore(false);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[9.5px] font-semibold text-slate-300 hover:text-white hover:bg-white/5 transition-all text-left"
                  >
                    <i className={`${item.icon} text-xs text-cyan-400`}></i>
                    <span>{item.label}</span>
                  </button>
                ))}
                <div className="my-1 border-t border-white/10"></div>
                <button
                  onClick={() => {
                    window.kedisMapController?.reset?.();
                    setShowMore(false);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[9.5px] font-semibold text-slate-300 hover:text-white hover:bg-white/5 transition-all text-left"
                >
                  <i className="icon-rotate-ccw text-xs text-amber-400"></i>
                  <span>Reset County View</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

window.MapControls = MapControls;
