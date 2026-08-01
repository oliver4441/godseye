/* KEDIS Map Controls — bottom-center floating control bar */
const { useState } = React;

function MapControls({ mode, onModeChange, terrain, onTerrainToggle, pitch, onPitchChange, onCompare, compareOpen }) {
  const [showMore, setShowMore] = useState(false);
  const hasCompare = typeof onCompare === 'function';

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[50] pointer-events-auto">
      <div className="bg-slate-950/80 backdrop-blur-2xl border border-white/[0.08] rounded-2xl shadow-2xl overflow-hidden"
           style={{ boxShadow: '0 8px 32px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.02)' }}>

        <div className="flex items-center gap-1.5 px-2.5 py-2">
          {/* Mode Buttons */}
          <div className="flex items-center gap-1 bg-white/[0.03] rounded-xl p-1">
            {[
              { key: 'health', label: 'Health', icon: 'icon-heart-pulse' },
              { key: 'risk', label: 'Risk', icon: 'icon-shield-alert' },
              { key: 'capacity', label: 'Capacity', icon: 'icon-chart-column' },
              { key: 'off', label: 'None', icon: 'icon-eye-off' },
            ].map(m => (
              <button key={m.key} onClick={() => onModeChange?.(m.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-semibold transition-all ${
                  mode === m.key
                    ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/25'
                    : 'text-slate-500 hover:text-white hover:bg-white/5'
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
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-semibold transition-all ${
              terrain
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                : 'text-slate-500 hover:text-white hover:bg-white/5 border border-transparent'
            }`}
            title={terrain ? 'Disable terrain' : 'Enable terrain'}
            aria-label="Toggle terrain"
            aria-pressed={terrain}
          >
            <i className="icon-mountain text-[10px]"></i>
            <span className="hidden sm:inline">Terrain</span>
          </button>

          {/* Compare Constituencies */}
          {hasCompare && (
            <button onClick={onCompare}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-semibold transition-all ${
                compareOpen
                  ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                  : 'text-slate-500 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
              title={compareOpen ? 'Close comparison' : 'Compare constituencies'}
              aria-label="Compare constituencies"
              aria-pressed={compareOpen}
            >
              <i className="icon-git-compare text-[10px]"></i>
              <span className="hidden sm:inline">Compare</span>
            </button>
          )}

          <div className="w-px h-6 bg-white/10"></div>

          {/* Pitch Controls */}
          <div className="flex items-center gap-0.5">
            <button onClick={() => onPitchChange?.(Math.max(0, (pitch || 58) - 10))}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-white hover:bg-white/5 transition-all text-[10px]"
              title="Tilt down"
              aria-label="Tilt map down"
            >
              <i className="icon-minus text-[10px]"></i>
            </button>
            <span className="text-[9px] text-slate-500 font-mono w-7 text-center">{Math.round(pitch || 58)}°</span>
            <button onClick={() => onPitchChange?.(Math.min(80, (pitch || 58) + 10))}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-white hover:bg-white/5 transition-all text-[10px]"
              title="Tilt up"
              aria-label="Tilt map up"
            >
              <i className="icon-plus text-[10px]"></i>
            </button>
          </div>

          {/* More options */}
          <div className="relative">
            <button onClick={() => setShowMore(m => !m)}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-white hover:bg-white/5 transition-all"
              title="More options"
              aria-label="More map options"
              aria-expanded={showMore}
            >
              <i className="icon-ellipsis text-[10px]"></i>
            </button>
            {showMore && (
              <div className="absolute bottom-full mb-2 right-0 w-44 bg-slate-950/95 backdrop-blur-2xl border border-white/[0.08] rounded-xl shadow-2xl py-1 animate-scale-in">
                <button onClick={() => { window.kedisMapController?.reset?.(); setShowMore(false); }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-[10px] text-slate-400 hover:text-white hover:bg-white/5 transition-colors">
                  <i className="icon-rotate-ccw text-[10px]"></i> Reset view
                </button>
                <button onClick={() => { window.kedisMapController?.zoom?.(1); setShowMore(false); }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-[10px] text-slate-400 hover:text-white hover:bg-white/5 transition-colors">
                  <i className="icon-zoom-in text-[10px]"></i> Zoom in
                </button>
                <button onClick={() => { window.kedisMapController?.zoom?.(-1); setShowMore(false); }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-[10px] text-slate-400 hover:text-white hover:bg-white/5 transition-colors">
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
