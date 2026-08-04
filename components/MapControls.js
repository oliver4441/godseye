/* KEDIS Map Controls — bottom-center floating control bar */
const { useState } = React;

function MapControls({ mode, onModeChange, terrain, onTerrainToggle, pitch, onPitchChange, onCompare, compareOpen, onTimeline, timelineOpen }) {
  const [showMore, setShowMore] = useState(false);
  const hasCompare = typeof onCompare === 'function';
  const hasTimeline = typeof onTimeline === 'function';

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] pointer-events-auto">
      <div className="clay-panel overflow-hidden">
        <div className="flex items-center gap-1.5 px-2.5 py-2">
          {/* Mode Buttons */}
          <div className="flex items-center gap-1 bg-surface-base/50 rounded-xl p-1">
            {[
              { key: 'health', label: 'Health', icon: 'icon-heart-pulse' },
              { key: 'risk', label: 'Risk', icon: 'icon-shield-alert' },
              { key: 'capacity', label: 'Capacity', icon: 'icon-chart-column' },
              { key: 'off', label: 'None', icon: 'icon-eye-off' },
            ].map(m => (
              <button key={m.key} onClick={() => onModeChange?.(m.key)}
                className={`clay-btn flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-semibold transition-all ${
                  mode === m.key
                    ? 'clay-btn-active bg-blue-500/20 text-blue-300'
                    : 'text-slate-400 hover:text-white'
                }`}
                title={`${m.label} visualization`}
                aria-label={`${m.label} visualization`}
                aria-pressed={mode === m.key}
              >
                <i className={`${m.icon} text-[10px]`}></i>
                <span className="hidden sm:inline">{m.label}</span>
              </button>
            ))}
          </div>

          <div className="w-px h-6 bg-white/10"></div>

          {/* Terrain Toggle */}
          <button onClick={onTerrainToggle}
            className={`clay-btn flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-semibold transition-all ${
              terrain
                ? 'clay-btn-active bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                : 'text-slate-400 hover:text-white border border-transparent'
            }`}
            title={terrain ? 'Disable terrain' : 'Enable terrain'}
            aria-label="Toggle terrain"
            aria-pressed={terrain}
          >
            <i className="icon-mountain text-[10px]"></i>
            <span className="hidden sm:inline">Terrain</span>
          </button>

          {/* Globe View — fly out to the 3D globe (~3000 km) without a VIA command */}
          <button onClick={() => window.kedisMapController?.setView?.('globe')}
            className="clay-btn flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-semibold transition-all text-slate-400 hover:text-white border border-transparent"
            title="Switch to 3D globe view"
            aria-label="Switch to 3D globe view"
          >
            <i className="icon-globe text-[10px]"></i>
            <span className="hidden sm:inline">Globe</span>
          </button>

          {/* Compare Constituencies */}
          {hasCompare && (
            <button onClick={onCompare}
              className={`clay-btn flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-semibold transition-all ${
                compareOpen
                  ? 'clay-btn-active bg-purple-500/20 text-purple-300 border border-purple-500/30'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
              title={compareOpen ? 'Close comparison' : 'Compare constituencies'}
              aria-label="Compare constituencies"
              aria-pressed={compareOpen}
            >
              <i className="icon-git-compare text-[10px]"></i>
              <span className="hidden sm:inline">Compare</span>
            </button>
          )}

          {/* Time Machine */}
          {hasTimeline && (
            <button onClick={onTimeline}
              className={`clay-btn flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-semibold transition-all ${
                timelineOpen
                  ? 'clay-btn-active bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
              title={timelineOpen ? 'Close time machine' : 'Open time machine'}
              aria-label="Toggle time machine"
              aria-pressed={timelineOpen}
            >
              <i className="icon-clock text-[10px]"></i>
              <span className="hidden sm:inline">Timeline</span>
            </button>
          )}

          <div className="w-px h-6 bg-white/10"></div>

          {/* Pitch Controls */}
          <div className="flex items-center gap-0.5">
            <button onClick={() => onPitchChange?.(Math.max(0, (pitch || 58) - 10))}
              className="clay-btn w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white transition-all text-[10px]"
              title="Tilt down"
              aria-label="Tilt map down"
            >
              <i className="icon-minus text-[10px]"></i>
            </button>
            <span className="text-[9px] text-slate-300 font-mono w-7 text-center">{Math.round(pitch || 58)}°</span>
            <button onClick={() => onPitchChange?.(Math.min(80, (pitch || 58) + 10))}
              className="clay-btn w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white transition-all text-[10px]"
              title="Tilt up"
              aria-label="Tilt map up"
            >
              <i className="icon-plus text-[10px]"></i>
            </button>
          </div>

          {/* More options */}
          <div className="relative">
            <button onClick={() => setShowMore(m => !m)}
              className="clay-btn w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white transition-all"
              title="More options"
              aria-label="More map options"
              aria-expanded={showMore}
            >
              <i className="icon-ellipsis text-[10px]"></i>
            </button>
            {showMore && (
              <div className="absolute bottom-full mb-2 right-0 w-48 clay-panel rounded-xl py-1 animate-scale-in">
                {/* Base view switcher — no VIA command needed */}
                <div className="px-3 pt-1.5 pb-1 text-[8px] text-slate-500 uppercase tracking-wider">Base view</div>
                {[
                  { label: 'Globe view', icon: 'icon-globe', view: 'globe' },
                  { label: 'Aerial view', icon: 'icon-satellite', view: 'aerial' },
                  { label: 'Standard view', icon: 'icon-map', view: 'standard' },
                  { label: 'Terrain view', icon: 'icon-mountain', view: 'terrain' },
                ].map(item => (
                  <button key={item.view} onClick={() => { window.kedisMapController?.setView?.(item.view); setShowMore(false); }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-[10px] text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                    <i className={`${item.icon} text-[10px]`}></i> {item.label}
                  </button>
                ))}
                <div className="my-1 border-t border-white/10"></div>
                <button onClick={() => { window.kedisMapController?.reset?.(); setShowMore(false); }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-[10px] text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                  <i className="icon-rotate-ccw text-[10px]"></i> Reset view
                </button>
                <button onClick={() => { window.kedisMapController?.zoom?.(1); setShowMore(false); }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-[10px] text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                  <i className="icon-zoom-in text-[10px]"></i> Zoom in
                </button>
                <button onClick={() => { window.kedisMapController?.zoom?.(-1); setShowMore(false); }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-[10px] text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                  <i className="icon-zoom-out text-[10px]"></i> Zoom out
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
