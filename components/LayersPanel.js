/* KEDIS Layers Panel — floating HUD layer manager.
 * Supports toggling, opacity adjustment, contextual legends, and lazy layer loading.
 */
const { useState, useEffect, useMemo, useCallback } = React;

const LAYER_DEFS = [
  { id: 'schools', label: 'Schools', group: 'Core', icon: 'icon-graduation-cap', defaultVisible: true, opacity: 1, desc: 'Educational institutions across Kericho County' },
  { id: 'subcounties', label: 'Subcounty Boundaries', group: 'Boundaries', icon: 'icon-map', defaultVisible: true, opacity: 0.75, desc: 'Official administrative constituency boundaries' },
  { id: 'facilities', label: 'Health Facilities', group: 'Infrastructure', icon: 'icon-cross', defaultVisible: false, opacity: 0.9, desc: 'Hospitals, clinics, and dispensaries' },
  { id: 'roads', label: 'Roads Network', group: 'Infrastructure', icon: 'icon-route', defaultVisible: false, opacity: 0.8, desc: 'Tarmac, murram, and secondary access roads' },
  { id: 'rivers', label: 'Rivers & Waterways', group: 'Environment', icon: 'icon-waves', defaultVisible: false, opacity: 0.85, desc: 'Natural waterways and rivers' },
  { id: 'waterbodies', label: 'Water Bodies', group: 'Environment', icon: 'icon-droplets', defaultVisible: false, opacity: 0.6, desc: 'Lakes, reservoirs, and wetlands' },
  { id: 'settlements', label: 'Settlements & Towns', group: 'Human', icon: 'icon-home', defaultVisible: false, opacity: 0.75, desc: 'Urban centers and rural settlement clusters' },
  { id: 'buildings', label: '3D Building Footprints', group: 'Human', icon: 'icon-building', defaultVisible: false, opacity: 0.7, desc: 'Google Open Buildings dataset' },
  { id: 'population', label: 'Population Density', group: 'Demographics', icon: 'icon-users', defaultVisible: false, opacity: 0.65, desc: 'WorldPop 100m high-resolution demographic estimates' },
  { id: 'agents', label: 'Field Agents (Live)', group: 'Operations', icon: 'icon-user-check', defaultVisible: false, opacity: 1, desc: 'Real-time GPS locations and statuses of field inspectors' },
  { id: 'risk_zones', label: 'Risk Zones', group: 'Analytics', icon: 'icon-shield-alert', defaultVisible: false, opacity: 0.7, desc: 'Composite vulnerability and infrastructure risk zones' },
  { id: 'data_quality', label: 'Data Quality Heatmap', group: 'Analytics', icon: 'icon-check-circle-2', defaultVisible: false, opacity: 0.7, desc: 'GPS accuracy and field data completeness mapping' },
  { id: 'accessibility', label: 'Accessibility Corridors', group: 'Infrastructure', icon: 'icon-navigation', defaultVisible: false, opacity: 0.7, desc: '5km / 10km travel buffers to major service hubs' },
];

function LayersPanel({ open, onClose, layerStates = {}, onLayerToggle, onLayerOpacityChange }) {
  const [activeGroup, setActiveGroup] = useState('All');
  const [search, setSearch] = useState('');
  const [layers, setLayers] = useState(() => {
    return LAYER_DEFS.map(l => ({
      ...l,
      visible: layerStates[l.id]?.visible ?? l.defaultVisible,
      opacity: layerStates[l.id]?.opacity ?? l.opacity,
    }));
  });

  // Sync with external state
  useEffect(() => {
    setLayers(prev => prev.map(l => ({
      ...l,
      visible: layerStates[l.id]?.visible ?? l.visible,
      opacity: layerStates[l.id]?.opacity ?? l.opacity,
    })));
  }, [layerStates]);

  const groups = useMemo(() => ['All', ...new Set(LAYER_DEFS.map(l => l.group))], []);

  const filteredLayers = useMemo(() => {
    return layers.filter(l => {
      if (activeGroup !== 'All' && l.group !== activeGroup) return false;
      if (search && !l.label.toLowerCase().includes(search.toLowerCase()) && !l.desc.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [layers, activeGroup, search]);

  const handleToggle = (id) => {
    const next = layers.map(l => l.id === id ? { ...l, visible: !l.visible } : l);
    setLayers(next);
    const target = next.find(l => l.id === id);
    onLayerToggle?.(id, target.visible);
    window.kedisMapController?.setLayerVisibility?.(id, target.visible);
  };

  const handleOpacity = (id, val) => {
    const next = layers.map(l => l.id === id ? { ...l, opacity: val } : l);
    setLayers(next);
    onLayerOpacityChange?.(id, val);
    window.kedisMapController?.setLayerOpacity?.(id, val);
  };

  if (!open) return null;

  return (
    <div className="fixed top-16 right-4 z-[50] w-80 max-h-[82vh] clay-panel rounded-2xl p-3 border border-white/10 backdrop-blur-2xl shadow-2xl flex flex-col pointer-events-auto animate-scale-in">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <i className="icon-layers text-cyan-400 text-sm"></i>
          <span className="text-xs font-bold text-white uppercase tracking-wider">Spatial Layers</span>
          <span className="text-[9px] text-slate-400">({layers.filter(l => l.visible).length} active)</span>
        </div>
        <button
          onClick={onClose}
          className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/5 transition-all"
        >
          <i className="icon-x text-xs"></i>
        </button>
      </div>

      {/* Search & Filter */}
      <div className="space-y-2 mb-2">
        <div className="relative">
          <i className="icon-search absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 text-[10px]"></i>
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search layers…"
            className="w-full pl-7 pr-3 py-1.5 rounded-lg bg-surface-base/60 border border-white/5 text-[10px] text-white placeholder-slate-500 outline-none focus:border-cyan-500/50"
          />
        </div>
        <div className="flex gap-1 overflow-x-auto pb-1 scrollbar-thin">
          {groups.map(g => (
            <button
              key={g}
              onClick={() => setActiveGroup(g)}
              className={`px-2 py-0.5 rounded text-[8.5px] font-semibold shrink-0 transition-all ${
                activeGroup === g ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'text-slate-400 hover:text-white'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {/* Layer List */}
      <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 scrollbar-thin">
        {filteredLayers.map(l => (
          <div
            key={l.id}
            className={`p-2 rounded-xl border transition-all ${
              l.visible ? 'bg-surface-elevated/80 border-white/10' : 'bg-surface-base/30 border-transparent opacity-60 hover:opacity-80'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <i className={`${l.icon} text-xs ${l.visible ? 'text-cyan-400' : 'text-slate-500'}`}></i>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold text-white truncate">{l.label}</div>
                  <div className="text-[7.5px] text-slate-400 truncate">{l.desc}</div>
                </div>
              </div>
              <button
                onClick={() => handleToggle(l.id)}
                className={`w-8 h-4 rounded-full transition-colors relative shrink-0 ${
                  l.visible ? 'bg-cyan-500' : 'bg-slate-700'
                }`}
              >
                <div className={`w-3 h-3 rounded-full bg-white absolute top-0.5 transition-transform ${
                  l.visible ? 'left-4' : 'left-0.5'
                }`}></div>
              </button>
            </div>

            {/* Opacity slider when visible */}
            {l.visible && (
              <div className="mt-2 pt-1.5 border-t border-white/5 flex items-center gap-2">
                <span className="text-[7.5px] text-slate-400 uppercase tracking-wider">Opacity</span>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={l.opacity}
                  onChange={e => handleOpacity(l.id, Number(e.target.value))}
                  className="flex-1 h-1 bg-surface-base rounded-lg appearance-none cursor-pointer accent-cyan-400"
                />
                <span className="text-[8px] font-mono text-cyan-300 w-6 text-right">{Math.round(l.opacity * 100)}%</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

window.LayersPanel = LayersPanel;
