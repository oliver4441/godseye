/* KEDIS Map Tools HUD — floating spatial measurement and operational tools.
 * Includes: Distance, Area, Radius Catchment, Zone Drawing, Coordinate Dropper, and GeoJSON export.
 */
const { useState, useEffect, useCallback, useRef } = React;

function MapToolsHUD({ open, onClose, schools = [], onExportGeoJSON }) {
  const [activeTool, setActiveTool] = useState(null); // 'distance' | 'area' | 'catchment' | 'pin' | 'zone'
  const [toolState, setToolState] = useState({
    points: [],
    distanceKm: 0,
    areaHa: 0,
    radiusKm: 3,
    catchmentSchools: [],
    droppedPin: null,
  });

  const stopActiveTool = useCallback(() => {
    setActiveTool(null);
    setToolState({ points: [], distanceKm: 0, areaHa: 0, radiusKm: 3, catchmentSchools: [], droppedPin: null });
    window.kedisMapController?.clearLines?.();
    window.kedisMapController?.clearMarkers?.();
    window.kedisMapController?.setToolMode?.(null);
  }, []);

  const handleSelectTool = useCallback((tool) => {
    if (activeTool === tool) {
      stopActiveTool();
      return;
    }
    stopActiveTool();
    setActiveTool(tool);
    window.kedisMapController?.setToolMode?.(tool, (result) => {
      if (!result) return;
      setToolState(prev => ({
        ...prev,
        ...result,
        catchmentSchools: result.catchmentSchools || (result.radiusCenter ? findSchoolsInRadius(schools, result.radiusCenter, result.radiusKm || 3) : [])
      }));
    });
  }, [activeTool, stopActiveTool, schools]);

  // Radius helper
  const findSchoolsInRadius = (schoolList, center, radiusKm) => {
    if (!center) return [];
    return schoolList.filter(s => {
      const d = haversineKm(center.lat, center.lng, Number(s.lat), Number(s.lng));
      return d <= radiusKm;
    });
  };

  const haversineKm = (lat1, lng1, lat2, lng2) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  };

  const handleCopyCoords = (lat, lng) => {
    const text = `${Number(lat).toFixed(6)}, ${Number(lng).toFixed(6)}`;
    navigator.clipboard?.writeText(text);
    alert(`Coordinates copied: ${text}`);
  };

  const handleExportGeoJSON = () => {
    const fc = {
      type: 'FeatureCollection',
      features: schools.map(s => ({
        type: 'Feature',
        id: String(s.id),
        geometry: { type: 'Point', coordinates: [Number(s.lng), Number(s.lat)] },
        properties: {
          name: s.name,
          health: s.health,
          score: s.score,
          constituency: s.constituency,
          phase: s.phase,
          students: s.capacity?.students || 0,
          teachers: s.capacity?.teachers || 0,
        }
      }))
    };
    const blob = new Blob([JSON.stringify(fc, null, 2)], { type: 'application/geo+json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kedis-schools-${new Date().toISOString().slice(0, 10)}.geojson`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!open) return null;

  return (
    <div className="fixed top-16 right-4 z-[50] w-84 clay-panel rounded-2xl p-3 border border-white/10 backdrop-blur-2xl shadow-2xl flex flex-col pointer-events-auto animate-scale-in">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <i className="icon-ruler text-cyan-400 text-sm"></i>
          <span className="text-xs font-bold text-white uppercase tracking-wider">Spatial Map Tools</span>
        </div>
        <button
          onClick={() => { stopActiveTool(); onClose?.(); }}
          className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/5 transition-all"
        >
          <i className="icon-x text-xs"></i>
        </button>
      </div>

      {/* Tool Grid */}
      <div className="grid grid-cols-3 gap-1.5 mb-3">
        {[
          { id: 'distance', label: 'Distance', icon: 'icon-move-horizontal', desc: 'Measure line' },
          { id: 'area', label: 'Area', icon: 'icon-shapes', desc: 'Polygon calc' },
          { id: 'catchment', label: 'Catchment', icon: 'icon-circle-dot', desc: 'Radius tool' },
          { id: 'zone', label: 'Draw Zone', icon: 'icon-shield', desc: 'Ops perimeter' },
          { id: 'pin', label: 'Drop GPS', icon: 'icon-map-pin', desc: 'Drop marker' },
          { id: 'export', label: 'GeoJSON', icon: 'icon-download', desc: 'Export layer', action: handleExportGeoJSON },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => t.action ? t.action() : handleSelectTool(t.id)}
            className={`p-2 rounded-xl border flex flex-col items-center justify-center text-center transition-all ${
              activeTool === t.id
                ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300 shadow-lg shadow-cyan-500/10'
                : 'bg-surface-base/40 border-white/5 text-slate-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            <i className={`${t.icon} text-base mb-1 ${activeTool === t.id ? 'text-cyan-400' : 'text-slate-400'}`}></i>
            <span className="text-[9px] font-bold">{t.label}</span>
            <span className="text-[7.5px] text-slate-500">{t.desc}</span>
          </button>
        ))}
      </div>

      {/* Active Tool Feedback & Readout */}
      {activeTool && (
        <div className="p-2.5 rounded-xl bg-surface-base/60 border border-cyan-500/20 space-y-2 animate-fade-in">
          <div className="flex items-center justify-between text-[9px]">
            <span className="font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse"></span>
              {activeTool === 'distance' && 'Click map points to measure distance'}
              {activeTool === 'area' && 'Click 3+ points to calculate area'}
              {activeTool === 'catchment' && 'Click map to place catchment center'}
              {activeTool === 'zone' && 'Draw operational boundary'}
              {activeTool === 'pin' && 'Click anywhere to drop coordinate pin'}
            </span>
            <button
              onClick={stopActiveTool}
              className="text-slate-400 hover:text-red-400 text-[8px] uppercase font-bold"
            >
              Reset
            </button>
          </div>

          {/* Dynamic tool calculations */}
          {activeTool === 'distance' && (
            <div className="flex items-center justify-between pt-1 border-t border-white/5">
              <span className="text-[8px] text-slate-400">Total Distance:</span>
              <span className="text-sm font-black font-mono text-cyan-300">{toolState.distanceKm ? `${toolState.distanceKm.toFixed(2)} km` : '0.00 km'}</span>
            </div>
          )}

          {activeTool === 'area' && (
            <div className="space-y-1 pt-1 border-t border-white/5">
              <div className="flex items-center justify-between">
                <span className="text-[8px] text-slate-400">Enclosed Area:</span>
                <span className="text-sm font-black font-mono text-emerald-300">
                  {toolState.areaHa ? `${toolState.areaHa.toFixed(2)} ha` : '0.00 ha'}
                </span>
              </div>
              <div className="text-[7.5px] text-slate-500 text-right font-mono">
                {toolState.areaHa ? `(${(toolState.areaHa / 100).toFixed(3)} km²)` : ''}
              </div>
            </div>
          )}

          {activeTool === 'catchment' && (
            <div className="space-y-2 pt-1 border-t border-white/5">
              <div className="flex items-center justify-between">
                <span className="text-[8px] text-slate-400">Radius Slider:</span>
                <span className="text-xs font-mono font-bold text-cyan-300">{toolState.radiusKm || 3} km</span>
              </div>
              <input
                type="range"
                min={1}
                max={15}
                step={0.5}
                value={toolState.radiusKm || 3}
                onChange={e => {
                  const r = Number(e.target.value);
                  setToolState(prev => ({
                    ...prev,
                    radiusKm: r,
                    catchmentSchools: prev.radiusCenter ? findSchoolsInRadius(schools, prev.radiusCenter, r) : []
                  }));
                  window.kedisMapController?.setCatchmentRadius?.(r);
                }}
                className="w-full h-1 bg-surface-base rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
              <div className="flex items-center justify-between text-[9px] pt-1">
                <span className="text-slate-300">Schools in Catchment:</span>
                <span className="font-bold text-white px-2 py-0.5 rounded bg-blue-500/20 text-blue-300">
                  {toolState.catchmentSchools?.length || 0} schools
                </span>
              </div>
            </div>
          )}

          {activeTool === 'pin' && toolState.droppedPin && (
            <div className="space-y-1.5 pt-1 border-t border-white/5">
              <div className="text-[8px] text-slate-400">Dropped Location:</div>
              <div className="font-mono text-[9px] text-white bg-surface-base p-1.5 rounded-lg flex items-center justify-between">
                <span>{toolState.droppedPin.lat.toFixed(6)}, {toolState.droppedPin.lng.toFixed(6)}</span>
                <button
                  onClick={() => handleCopyCoords(toolState.droppedPin.lat, toolState.droppedPin.lng)}
                  className="text-cyan-400 hover:text-cyan-300 text-[8px] font-bold uppercase"
                >
                  Copy
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

window.MapToolsHUD = MapToolsHUD;
