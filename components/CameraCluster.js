/* KEDIS Camera Cluster — bottom-right floating navigation & layers widget.
 * Zoom in/out · Compass/reset · Layer toggles (smooth fades via controller) · camera presets.
 * Sits above Mapbox attribution (bottom-3 right-3) and clear of the VIA widget.
 */
const { useState, useEffect } = React;

const C = () => window.kedisMapController || window.godseyeMapController;

/* Mirrors the 6 spatial layers exposed by SpatialView3D (SPATIAL_LAYER_META). */
const LAYER_DEFS = [
  { key: 'subcounties', label: 'Sub-Counties', icon: 'icon-map-pin' },
  { key: 'facilities', label: 'Schools', icon: 'icon-plus-square' },
  { key: 'rivers', label: 'Rivers', icon: 'icon-waves' },
  { key: 'waterbodies', label: 'Water Bodies', icon: 'icon-droplets' },
  { key: 'roads', label: 'Roads', icon: 'icon-route' },
  { key: 'settlements', label: 'Settlements', icon: 'icon-home' },
];

function CameraCluster() {
  const [layers, setLayers] = useState({});
  const [menu, setMenu] = useState(null); // 'layers' | 'camera' | null
  const [state, setState] = useState(null);

  const refresh = () => {
    const c = C();
    let sl = {};
    if (c?.getSpatialLayers) {
      const r = c.getSpatialLayers();
      if (r?.ok && r.layers) sl = r.layers;
    }
    setLayers(sl);
    if (c?.getState) {
      try {
        const s = c.getState();
        setState({ zoom: s?.zoom, pitch: s?.pitch, bearing: s?.bearing, mode: s?.mode, view: s?.view });
      } catch {}
    }
  };

  useEffect(() => {
    refresh();
    const h = () => refresh();
    window.addEventListener('kedis-spatial-layers-changed', h);
    window.addEventListener('kedis-map-state-changed', h);
    window.addEventListener('kedis-selected-school', h);
    const iv = setInterval(refresh, 3000);
    return () => { window.removeEventListener('kedis-spatial-layers-changed', h); window.removeEventListener('kedis-map-state-changed', h); window.removeEventListener('kedis-selected-school', h); clearInterval(iv); };
  }, []);

  const toggleLayer = key => {
    const c = C();
    if (!c?.toggleSpatialLayer) return;
    const on = !layers[key]?.visible;
    c.toggleSpatialLayer(key, on, { silent: false }).then(r => { if (r?.ok) refresh(); }).catch(() => refresh());
  };

  const pitchDisplay = state?.pitch != null ? `${Math.round(state.pitch)}°` : '—';

  const menuBtn = (m, icon, label) => (
    <button key={m} onClick={() => setMenu(m === menu ? null : m)}
      className={`clay-btn w-9 h-9 rounded-xl flex items-center justify-center text-slate-300 transition-all ${menu === m ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'hover:text-white hover:bg-white/5 border border-transparent'}`}
      title={label} aria-label={label} aria-expanded={menu === m}>
      <i className={`${icon} text-[13px]`}></i>
    </button>
  );

  return (
    <div className="absolute bottom-12 right-4 z-[45] flex flex-col items-end gap-2 pointer-events-auto">
      {/* Expandable menu panel */}
      {menu === 'layers' && (
        <div className="clay-panel rounded-2xl p-2 w-56 animate-scale-in origin-bottom-right">
          <div className="px-2 pt-1 pb-1.5 text-[8px] text-slate-500 uppercase tracking-wider flex items-center gap-1">
            <i className="icon-layers text-[8px]"></i>Overlay Layers
            <span className="ml-auto font-mono text-cyan-400/70">{Object.values(layers).filter(l => l.visible).length}/{Object.keys(LAYER_DEFS).length}</span>
          </div>
          <div className="space-y-0.5 max-h-[240px] overflow-y-auto scrollbar-thin">
            {LAYER_DEFS.map(def => {
              const st = layers[def.key] || {};
              return (
                <button key={def.key} onClick={() => toggleLayer(def.key)}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-[10px] transition-all ${
                    st.visible ? 'bg-cyan-500/10 text-cyan-200 border border-cyan-500/25' : 'text-slate-300 hover:bg-white/5 border border-transparent'}`}>
                  <i className={`${def.icon} text-[10px] ${st.visible ? 'text-cyan-300' : 'text-slate-500'}`}></i>
                  <span className="flex-1 text-left">{def.label}</span>
                  <span className={`text-[7px] font-semibold uppercase ${st.visible ? 'text-cyan-400' : 'text-slate-600'} ${st.loaded ? '' : 'hidden'}`}>{st.count || ''}</span>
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
            {[
              { label: 'Reset to Kericho', icon: 'icon-rotate-ccw', act: () => C()?.reset?.() },
              { label: 'Globe view', icon: 'icon-globe', act: () => C()?.setView?.('globe') },
              { label: 'Aerial view', icon: 'icon-satellite', act: () => C()?.setView?.('aerial') },
              { label: 'Standard view', icon: 'icon-map', act: () => C()?.setView?.('standard') },
            ].map(p => (
              <button key={p.label} onClick={() => { p.act(); setMenu(null); }}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-[10px] text-slate-300 hover:text-white hover:bg-white/5 transition-all">
                <i className={`${p.icon} text-[10px] text-slate-400`}></i>{p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Cluster buttons column */}
      <div className="clay-panel rounded-2xl p-1 flex flex-col items-center gap-1">
        {menuBtn('layers', 'icon-layers', 'Overlay layers')}
        <div className="w-6 h-px bg-white/10"></div>
        <button onClick={() => C()?.zoom?.(1)}
          className="clay-btn w-9 h-9 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/5 transition-all" title="Zoom in" aria-label="Zoom in">
          <i className="icon-zoom-in text-[13px]"></i>
        </button>
        <div className="text-[8px] text-slate-400 font-mono select-none">{state?.zoom != null ? state.zoom.toFixed(1) : ''}</div>
        <button onClick={() => C()?.zoom?.(-1)}
          className="clay-btn w-9 h-9 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/5 transition-all" title="Zoom out" aria-label="Zoom out">
          <i className="icon-zoom-out text-[13px]"></i>
        </button>
        <div className="w-6 h-px bg-white/10"></div>
        <button onClick={() => { const c = C(); if (c?.rotate) { c.rotate(c.getState?.()?.bearing != null ? -c.getState().bearing : 0, true); } else c?.reset?.(); }}
          className="clay-btn w-9 h-9 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/5 transition-all" title="Reset north" aria-label="Reset north">
          <i className="icon-compass text-[13px]"></i>
        </button>
        {menuBtn('camera', 'icon-camera', 'Camera presets')}
      </div>
    </div>
  );
}

window.CameraCluster = CameraCluster;