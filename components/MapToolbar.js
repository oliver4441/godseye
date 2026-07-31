/* ─── KEDIS MapToolbar — Control Suite ────────────────────────────────────
 *  Extracted from SpatialView.js. Vertical toolbar positioned at top-left
 *  of the map area. Provides: search, fullscreen, basemap switching,
 *  layer visibility toggles, measure tool, export to PNG, clear all.
 *  Dropdown menus are tap/click toggled (state-driven) so they work on
 *  touch devices — no hover-only controls.
 * ───────────────────────────────────────────────────────────────────────*/

function MapToolbar({
  onSearchToggle,
  onFullscreenToggle,
  fullscreen,
  basemap,
  basemaps,
  onBasemapChange,
  layerVisibility,
  onLayerToggle,
  measuring,
  onMeasureToggle,
  exporting,
  onExport,
  onClear,
}) {
  // Which dropdown is open: null | 'basemap' | 'layers'
  const [openMenu, setOpenMenu] = React.useState(null);
  const rootRef = React.useRef(null);

  // Close dropdown on outside click / Escape
  React.useEffect(() => {
    if (!openMenu) return;
    const close = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpenMenu(null);
    };
    const esc = (e) => { if (e.key === 'Escape') setOpenMenu(null); };
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('touchstart', close);
      document.removeEventListener('keydown', esc);
    };
  }, [openMenu]);

  // Additional layers for Phase 2
  const layerItems = [
    { key: 'boundaries', label: 'Constituency Boundaries' },
    { key: 'markers', label: 'School Markers' },
    { key: 'labels', label: 'Labels & Stats' },
    { key: 'heatmap', label: 'Student Density Heatmap' },
    { key: 'buffers', label: 'Buffer Zones (1km/5km)' },
  ];

  const toolBtn = (extra = '') => `w-10 h-10 bg-surface-base/90 backdrop-blur-md border border-surface-border-medium rounded-lg flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover transition-all shadow-lg ${extra}`;

  return (
    <div ref={rootRef} className="absolute top-3 left-3 z-[1000] flex flex-col gap-1.5">
      {/* Search */}
      <button onClick={onSearchToggle}
        className={toolBtn()}
        title="Search (Ctrl+K)" aria-label="Search map">
        <i className="icon-search text-sm"></i>
      </button>

      {/* Fullscreen */}
      <button onClick={onFullscreenToggle}
        className={toolBtn()}
        title={fullscreen ? 'Exit fullscreen' : 'Fullscreen'} aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}>
        <i className={`text-sm ${fullscreen ? 'icon-minimize-2' : 'icon-maximize-2'}`}></i>
      </button>

      {/* Basemap toggle */}
      <div className="relative">
        <button
          onClick={() => setOpenMenu(openMenu === 'basemap' ? null : 'basemap')}
          aria-expanded={openMenu === 'basemap'}
          className={toolBtn(openMenu === 'basemap' ? 'border-brand-blue/40 text-brand-blue' : '')}
          title="Change basemap" aria-label="Change basemap">
          <i className="icon-layers text-sm"></i>
        </button>
        {openMenu === 'basemap' && (
          <div className="absolute left-12 top-0 z-50">
            <div className="glass-panel py-1 min-w-[130px] animate-scale-in">
              {Object.entries(basemaps || BASEMAPS_FALLBACK).map(([key, bm]) => (
                <button
                  key={key}
                  onClick={() => { onBasemapChange(key); setOpenMenu(null); }}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-xs transition-colors ${
                    basemap === key ? 'text-brand-blue bg-brand-blue/10' : 'text-text-secondary hover:text-text-primary hover:bg-surface-hover'
                  }`}>
                  <div className={`w-1.5 h-1.5 rounded-full ${basemap === key ? 'bg-brand-blue' : 'bg-text-muted'}`}></div>
                  {bm.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Layers toggle */}
      <div className="relative">
        <button
          onClick={() => setOpenMenu(openMenu === 'layers' ? null : 'layers')}
          aria-expanded={openMenu === 'layers'}
          className={toolBtn(openMenu === 'layers' ? 'border-brand-blue/40 text-brand-blue' : '')}
          title="Toggle layers" aria-label="Toggle layers">
          <i className="icon-sliders-horizontal text-sm"></i>
        </button>
        {openMenu === 'layers' && (
          <div className="absolute left-12 top-0 z-50">
            <div className="glass-panel py-1 min-w-[180px] animate-scale-in">
              {layerItems.map(l => (
                <label key={l.key} className="flex items-center gap-2.5 px-3 py-2 text-xs text-text-secondary hover:text-text-primary hover:bg-surface-hover cursor-pointer transition-colors">
                  <input
                    type="checkbox"
                    checked={layerVisibility[l.key] !== false}
                    onChange={() => onLayerToggle(l.key)}
                    className="w-3 h-3 rounded border-surface-border-medium bg-surface-base accent-brand-blue"
                  />
                  {l.label}
                </label>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Measure */}
      <button onClick={onMeasureToggle}
        className={`w-10 h-10 backdrop-blur-md border rounded-lg flex items-center justify-center transition-all shadow-lg ${
          measuring
            ? 'bg-brand-blue/20 border-brand-blue/40 text-brand-blue'
            : 'bg-surface-base/90 border-surface-border-medium text-text-tertiary hover:text-text-primary hover:bg-surface-hover'
        }`}
        title={measuring ? 'Stop measuring' : 'Measure distance'} aria-label={measuring ? 'Stop measuring' : 'Measure distance'}>
        <i className="icon-ruler text-sm"></i>
      </button>

      {/* Export */}
      <button onClick={onExport}
        disabled={exporting}
        className={toolBtn('disabled:opacity-50')}
        title="Export as PNG" aria-label="Export as PNG">
        <i className={`text-sm ${exporting ? 'icon-loader animate-spin' : 'icon-download'}`}></i>
      </button>

      {/* Clear all */}
      <button onClick={onClear}
        className={toolBtn('hover:text-status-critical hover:border-status-critical-border')}
        title="Clear filters & reset view" aria-label="Clear filters & reset view">
        <i className="icon-rotate-ccw text-sm"></i>
      </button>
    </div>
  );
}

/* ── Fallback basemap definitions (used when basemaps prop not passed) ── */
var BASEMAPS_FALLBACK = {
  dark:      { url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',        label: 'Dark' },
  satellite: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', label: 'Satellite' },
  light:     { url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',       label: 'Light' },
  terrain:   { url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',                  label: 'Terrain' },
};
