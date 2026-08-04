/* KEDIS Camera Cluster — bottom-right cinematic navigation & layers widget.
 * Zoom in/out · Compass/reset · Layer toggles (smooth fades) · Camera presets · Orbit/guided tours.
 */
const { useState, useEffect, useCallback } = React;

const C = () => window.kedisMapController || window.godseyeMapController;

const LAYER_DEFS = [
  { key: 'subcounties', label: 'Sub-Counties', icon: 'icon-map-pin', color: 'text-cyan-300' },
  { key: 'facilities', label: 'Health Facilities', icon: 'icon-plus-square', color: 'text-emerald-300' },
  { key: 'rivers', label: 'Rivers', icon: 'icon-waves', color: 'text-blue-300' },
  { key: 'waterbodies', label: 'Water Bodies', icon: 'icon-droplets', color: 'text-sky-300' },
  { key: 'roads', label: 'Roads', icon: 'icon-route', color: 'text-amber-300' },
  { key: 'settlements', label: 'Settlements', icon: 'icon-home', color: 'text-purple-300' },
  { key: 'population', label: 'Population Density', icon: 'icon-users', color: 'text-orange-300' },
  { key: 'heatmap', label: 'Performance Heatmap', icon: 'icon-activity', color: 'text-red-300' },
];

const CAMERA_PRESETS = [
  { label: 'County Overview', icon: 'icon-globe', act: () => C()?.reset?.() },
  { label: 'Globe View', icon: 'icon-globe', act: () => C()?.setView?.('globe') },
  { label: 'Aerial View', icon: 'icon-satellite', act: () => C()?.setView?.('aerial') },
  { label: 'Standard View', icon: 'icon-map', act: () => C()?.setView?.('standard') },
  { label: 'Terrain View', icon: 'icon-mountain', act: () => C()?.setView?.('terrain') },
];

function CameraCluster() {
  const [layers, setLayers] = useState({});
  const [menu, setMenu] = useState(null);
  const [state, setState] = useState(null);
  const [orbiting, setOrbiting] = useState(false);

  const refresh = useCallback(() => {
    const c = C();
    let sl = {};
    if (c?.getSpatialLayers) {
      const r = c.getSpatialLayers();
      if (r?.ok && r.layers) sl = r.layers;
    }
    if (c?.getPopulationLayer) {
      const pl = c.getPopulationLayer();
      if (pl?.ok) sl.population = { visible: pl.visible, loaded: pl.loaded, count: pl.count };
    }
    if (c?.getHeatmapLayer) {
      const hl = c.getHeatmapLayer();
      if (hl?.ok) sl.heatmap = { visible: hl.visible, loaded: hl.loaded };
    }
    setLayers(sl);
    if (c?.getState) {
      try {
        const s = c.getState();
        setState({ zoom: s?.zoom, pitch: s?.pitch, bearing: s?.bearing, mode: s?.mode, view: s?.view });
      } catch {}
    }
  }, []);

  useEffect(() => {
    refresh();
    const h = () => refresh();
    window.addEventListener('kedis-spatial-layers-changed', h);
    window.addEventListener('kedis-map-state-changed', h);
    window.addEventListener('kedis-selected-school', h);
    const iv = setInterval(refresh, 3000);
    return () => { window.removeEventListener('kedis-spatial-layers-changed', h); window.removeEventListener('kedis-map-state-changed', h); window.removeEventListener('kedis-selected-school', h); clearInterval(iv); };
  }, [refresh]);

  const toggleLayer = useCallback(key => {
    const c = C();
    if (!c?.toggleSpatialLayer && key !== 'population' && key !== 'heatmap') return;
    const on = !layers[key]?.visible;
    try { window.dispatchEvent(new CustomEvent('kedis-layer-toggle')); } catch (_) {}
    if (key === 'population') c?.togglePopulationLayer?.(on).then(r => { if (r?.ok) refresh(); }).catch(() => refresh());
    else if (key === 'heatmap') c?.toggleHeatmapLayer?.(on).then(r => { if (r?.ok) refresh(); }).catch(() => refresh());
    else c?.toggleSpatialLayer(key, on, { silent: false }).then(r => { if (r?.ok) refresh(); }).catch(() => refresh());
  }, [layers, refresh]);

  const startOrbit = useCallback(() => {
    const c = C();
    if (c?.startOrbit) { c.startOrbit(); setOrbiting(true); }
  }, []);

  const stopOrbit = useCallback(() => {
    const c = C();
    if (c?.stopOrbit) { c.stopOrbit(); setOrbiting(false); }
  }, []);

  const pitchDisplay = state?.pitch != null ? `${Math.round(state.pitch)}°` : '—';

  const menuBtn = (m, icon, label, active) => (
    <button key={m} onClick={() => setMenu(m === menu ? null : m)}
      className={`clay-btn w-9 h-9 rounded-xl flex items-center justify-center text-slate-300 transition-all ${active ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'hover:text-white hover:bg-white/5 border border-transparent'}`}
      title={label} aria-label={label} aria-expanded={menu === m}>
      <i className={`${icon} text-[13px]`}></i>
    </button>
  );

  return (
    <div className="absolute bottom-12 right-4 z-[45] flex flex-col items-end gap-2 pointer-events-auto">
      {/* Expandable menu panels */}
      {menu === 'layers' && (
        <div className="clay-panel rounded-2xl p-2 w-56 animate-scale-in origin-bottom-right">
          <div className="px-2 pt-1 pb-1.5 text-[8px] text-slate-500 uppercase tracking-wider flex items-center gap-1">
            <i className="icon-layers text-[8px]"></i>Overlay Layers
            <span className="ml-auto font-mono text-cyan-400/70">{Object.values(layers).filter(l => l.visible).length}/{LAYER_DEFS.length}</span>
          </div>
          <div className="space-y-0.5 max-h-[280px] overflow-y-auto scrollbar-thin">
            {LAYER_DEFS.map(def => {
              const st = layers[def.key] || {};
              return (
                <button key={def.key} onClick={() => toggleLayer(def.key)}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-[10px] transition-all ${st.visible ? 'bg-cyan-500/10 text-cyan-200 border border-cyan-500/25' : 'text-slate-300 hover:bg-white/5 border border-transparent'}`}>
                  <i className={`${def.icon} text-[10px] ${st.visible ? def.color : 'text-slate-500'}`}></i>
                  <span className="flex-1 text-left">{def.label}</span>
                  <span className={`text-[7px] font-semibold uppercase ${st.visible ? def.color : 'text-slate-600'} ${st.loaded ? '' : 'hidden'}`}>{st.count || ''}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {menu === 'camera' && (
        <div className="clay-panel rounded-2xl p-2 w-52 animate-scale-in origin-bottom-right">
          <div className="px-2 pt-1 pb-1.5 text-[8px] text-slate-500 uppercase tracking-wider flex items-center gap-1">
            <i className="icon-camera text-[8px]"></i>Camera Presets
          </div>
          <div className="space-y-0.5">
            {CAMERA_PRESETS.map(p => (
              <button key={p.label} onClick={() => { p.act(); setMenu(null); }}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-[10px] text-slate-300 hover:text-white hover:bg-white/5 transition-all">
                <i className={`${p.icon} text-[10px] text-slate-400`}></i>{p.label}
              </button>
            ))}
            <div className="border-t border-surface-border-divider pt-1.5 mt-1.5">
              <button onClick={orbiting ? stopOrbit : startOrbit}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-[10px] transition-all ${orbiting ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/25' : 'text-slate-300 hover:text-white hover:bg-white/5'}`}>
                <i className={`icon-${orbiting ? 'pause' : 'rotate-cw'} text-[10px] ${orbiting ? 'text-cyan-400' : 'text-slate-400'}`}></i>
                {orbiting ? 'Stop Orbit' : 'Start Orbit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cluster buttons column */}
      <div className="clay-panel rounded-2xl p-1 flex flex-col items-center gap-1">
        {menuBtn('layers', 'icon-layers', 'Overlay layers', menu === 'layers')}
        <div className="w-6 h-px bg-white/10"></div>
        <button onClick={() => C()?.zoom?.(1)} className="clay-btn w-9 h-9 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/5 transition-all" title="Zoom in" aria-label="Zoom in"><i className="icon-zoom-in text-[13px]"></i></button>
        <div className="text-[8px] text-slate-400 font-mono select-none">{state?.zoom != null ? state.zoom.toFixed(1) : ''}</div>
        <button onClick={() => C()?.zoom?.(-1)} className="clay-btn w-9 h-9 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/5 transition-all" title="Zoom out" aria-label="Zoom out"><i className="icon-zoom-out text-[13px]"></i></button>
        <div className="w-6 h-px bg-white/10"></div>
        <button onClick={() => { const c = C(); if (c?.rotate) { c.rotate(c.getState?.()?.bearing != null ? -c.getState().bearing : 0, true); } else c?.reset?.(); }} className="clay-btn w-9 h-9 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/5 transition-all" title="Reset north" aria-label="Reset north"><i className="icon-compass text-[13px]"></i></button>
        {menuBtn('camera', 'icon-camera', 'Camera presets', menu === 'camera')}
        <div className="w-6 h-px bg-white/10"></div>
        <div className="flex items-center gap-1 px-1 py-0.5">
          <span className="text-[7px] text-slate-500">Pitch</span>
          <span className="text-[9px] font-mono text-cyan-300">{pitchDisplay}</span>
        </div>
      </div>
    </div>
  );
}

window.CameraCluster = CameraCluster;