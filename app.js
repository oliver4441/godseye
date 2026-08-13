/* KEDIS Immersive Spatial Dashboard — App entry point.
 * Spatial Operating System for KEDIS — Unifying SPATIAL, MANAGEMENT, and FIELD OPERATIONS.
 * Full-screen 3D map with floating glass HUD widgets and seamless Command Strip.
 */
const { useState, useEffect, useCallback, useMemo } = React;
const { createRoot } = ReactDOM;

/* ── KEDIS runtime UX ─────────────────────────────────────────────────── */
(function installKEDISUX() {
  if (document.getElementById('kedis-runtime-ux')) return;
  const style = document.createElement('style');
  style.id = 'kedis-runtime-ux';
  style.textContent = `
    html,body,#root{min-height:100%;width:100%;margin:0;padding:0;}
    body{overscroll-behavior:none;-webkit-tap-highlight-color:transparent;background:var(--surface-deepest);}
    .kedis-scroll{overscroll-behavior:contain;-webkit-overflow-scrolling:touch;}
    @keyframes shimmer { 0% { transform: translateX(-100%); } 100% { transform: translateX(300%); } }
    @keyframes pulse { 0%, 100% { opacity: 0.3; transform: scale(1); } 50% { opacity: 1; transform: scale(1.5); } }
    @media (prefers-reduced-motion: reduce){*, *::before, *::after{scroll-behavior:auto!important;animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}}
  `;
  document.head.appendChild(style);
})();

/* ── Filter Babel + MapLibre noise ──────────────────────────────────── */
(function () {
  try {
    var __warn = console.warn.bind(console);
    var noise = ['in-browser Babel transformer', 'calculateFogMatrix is not supported on globe projection', 'GPU stall due to ReadPixels', 'Alpha-premult and y-flip are deprecated'];
    console.warn = function () {
      var msg = String(arguments[0] || '');
      for (var i = 0; i < noise.length; i++) { if (msg.indexOf(noise[i]) !== -1) return; }
      __warn.apply(console, arguments);
    };
  } catch (e) {}
})();

/* ── Theme persistence ────────────────────────────────────────────────── */
(function () {
  try { var t = localStorage.getItem('kedis-theme') || 'dark'; document.documentElement.setAttribute('data-theme', t); } catch (e) {}
})();

/* ── Main App ─────────────────────────────────────────────────────────── */
function App() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [experience, setExperience] = useState('spatial'); // 'spatial' | 'management' | 'field_ops'
  const [mode, setMode] = useState('health');
  const [terrain, setTerrain] = useState(false);
  const [pitch, setPitch] = useState(50);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [modesOpen, setModesOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [agentsVisible, setAgentsVisible] = useState(false);
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('kedis-theme') || 'dark'; } catch { return 'dark'; } });
  const [locationStatus, setLocationStatus] = useState('idle');
  const [context, setContext] = useState({ level: 'county', id: null, name: 'Kericho County' });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem('kedis-theme', theme); } catch {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'dark' ? '#07101c' : '#F1F5F9';
  }, [theme]);
  const toggleTheme = useCallback(() => setTheme(t => t === 'dark' ? 'light' : 'dark'), []);

  /* Fetch school data */
  useEffect(() => {
    fetch(`${window.KEDIS_API_BASE || ''}/api/schools?view=map`, {
      credentials: 'include',
      headers: { ...(window.kedisAuthHeaders ? window.kedisAuthHeaders() : {}) }
    })
      .then(r => { if (!r.ok) throw new Error('API returned ' + r.status); return r.json(); })
      .then(d => { setData(d); setLoading(false); window.__kedisSchools = d.schools || []; })
      .catch(e => { setError(e.message); setLoading(false); });
  }, []);

  /* Listen for school selection from map */
  useEffect(() => {
    const handler = e => {
      const school = data?.schools?.find(s => String(s.id) === String(e.detail?.id));
      if (school) setSelected(school);
    };
    window.addEventListener('kedis-select-school', handler);
    return () => window.removeEventListener('kedis-select-school', handler);
  }, [data]);

  /* On-demand geolocation */
  const handleLocationClick = useCallback(() => {
    const map = window.kedisMapController || window.godseyeMapController;
    if (window.kedisUserLocation) { map?.clearUserLocation?.(); setLocationStatus('idle'); return; }
    if (!navigator.geolocation) { setLocationStatus('unavailable'); return; }
    setLocationStatus('locating');
    let settled = false;
    const finish = (status) => { if (!settled) { settled = true; setLocationStatus(status); } };
    try {
      navigator.geolocation.getCurrentPosition(
        pos => {
          const r = map?.setUserLocation?.({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy });
          Promise.resolve(r).then(res => finish(res?.ok ? 'enabled' : 'unavailable')).catch(() => finish('unavailable'));
        },
        err => {
          if (err?.code === 1) finish('denied');
          else if (err?.code === 3) finish('timeout');
          else finish('unavailable');
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
      );
    } catch (_) { finish('unavailable'); }
  }, []);

  useEffect(() => {
    const h = () => setLocationStatus(window.kedisUserLocation ? 'enabled' : 'idle');
    window.addEventListener('kedis-via-response', h);
    return () => window.removeEventListener('kedis-via-response', h);
  }, []);

  /* Map mode sync */
  useEffect(() => { window.kedisMapController?.setMode?.(mode); }, [mode]);

  /* Keyboard shortcuts */
  useEffect(() => {
    const handler = e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;
      const key = e.key.toLowerCase();
      if (key === 't') { setTerrain(v => !v); e.preventDefault(); }
      else if (key === '1') { setMode('health'); e.preventDefault(); }
      else if (key === '2') { setMode('infrastructure'); e.preventDefault(); }
      else if (key === '3') { setMode('capacity'); e.preventDefault(); }
      else if (key === '4') { setMode('risk'); e.preventDefault(); }
      else if (key === '5') { setMode('accessibility'); e.preventDefault(); }
      else if (key === '6') { setMode('data_quality'); e.preventDefault(); }
      else if (key === '7') { setMode('field_operations'); e.preventDefault(); }
      else if (key === '8') { setMode('off'); e.preventDefault(); }
      else if (key === 'm') { setExperience(exp => exp === 'spatial' ? 'management' : 'spatial'); e.preventDefault(); }
      else if (key === 'l') { setLayersOpen(o => !o); e.preventDefault(); }
      else if (key === '+' || key === '=') { window.kedisMapController?.zoom?.(1); e.preventDefault(); }
      else if (key === '-') { window.kedisMapController?.zoom?.(-1); e.preventDefault(); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [setTerrain, setMode]);

  const handleSignOut = useCallback(() => {
    fetch(`${window.KEDIS_API_BASE || ''}/api/auth/logout`, {
      method: 'POST', credentials: 'include',
      headers: { ...(window.kedisAuthHeaders ? window.kedisAuthHeaders() : {}) }
    }).finally(() => { window.location.href = '/login.html'; });
  }, []);

  const handleSelectSchool = useCallback(school => {
    setSelected(school);
    if (school) setContext({ level: 'school', id: school.id, name: school.name, lat: school.lat, lng: school.lng });
  }, []);

  const handleClearContext = useCallback(() => setContext({ level: 'county', id: null, name: 'Kericho County' }), []);

  const handleFocusCounty = useCallback(() => {
    window.kedisMapController?.reset?.();
    handleClearContext();
  }, [handleClearContext]);

  const handleFocusSubcounty = useCallback(c => {
    const r = window.kedisMapController?.focusConstituency?.(c.id || c.slug || c.name);
    const center = c.center || c.center_lat != null ? [Number(c.center_lat ?? c.center?.[0] ?? -0.37), Number(c.center_lng ?? c.center?.[1] ?? 35.28)] : null;
    setContext({ level: 'subcounty', id: c.id, name: c.name, center, bounds: c.bounds });
    return r;
  }, []);

  const handleExperienceChange = useCallback((exp) => {
    if (exp === 'field_ops') {
      window.location.href = '/field-dashboard.html';
      return;
    }
    setExperience(exp);
  }, []);

  const { schools = [], constituencies = [] } = data || {};
  const user = useMemo(() => ({ name: 'County Administrator', email: 'admin@kericho.go.ke', role: 'management' }), []);

  /* ── Loading State ─────────────────────────────────────────────── */
  if (loading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-surface-deepest text-text-primary overflow-hidden">
        <div className="relative w-16 h-16 mb-6">
          <div className="absolute inset-0 rounded-full border-2 border-cyan-500/20"></div>
          <div className="absolute inset-0 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin"></div>
          <div className="absolute inset-3 rounded-full bg-cyan-500/5 flex items-center justify-center">
            <span className="text-[10px] font-bold text-cyan-400 tracking-[0.2em]">3D</span>
          </div>
        </div>
        <div className="text-sm text-text-secondary font-medium">Initializing Godseye Spatial OS</div>
        <div className="text-[10px] text-text-muted mt-2 font-mono">KEDIS · Kericho County Geospatial Command</div>
      </div>
    );
  }

  /* ── Error State ───────────────────────────────────────────────── */
  if (error) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-surface-deepest text-text-primary p-8 overflow-hidden">
        <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center mb-4">
          <i className="icon-triangle-alert text-2xl text-red-400"></i>
        </div>
        <h2 className="text-lg font-bold mb-2">Connection Error</h2>
        <p className="text-sm text-text-secondary mb-4 text-center max-w-md">{error}</p>
        <div className="flex gap-3">
          <button onClick={() => window.location.reload()} className="px-5 py-2.5 bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/30 text-blue-300 rounded-xl text-xs font-semibold transition-all"><i className="icon-refresh-cw mr-1.5 inline-block text-[10px]"></i>Retry</button>
          <a href="/login.html" className="px-5 py-2.5 bg-surface-elevated hover:bg-surface-hover border border-surface-border-medium text-text-secondary rounded-xl text-xs font-semibold transition-all">Back to Login</a>
        </div>
      </div>
    );
  }

  /* ── Unified Spatial OS Surface ────────────────────────────────── */
  return (
    <SpatialHUDShell mapElement={
      <div className="absolute inset-0 z-0">
        <SpatialView3D
          schools={schools}
          constituencies={constituencies}
          onSelectSchool={handleSelectSchool}
          mode={mode}
          terrain={terrain}
          pitch={pitch}
          onPitchChange={setPitch}
          onModeChange={setMode}
          onTerrainToggle={() => setTerrain(v => !v)}
        />
      </div>
    }>
      {/* Adaptive Command Strip (Experience Switcher + Contextual Actions) */}
      <CommandStrip
        experience={experience}
        onExperienceChange={handleExperienceChange}
        context={context}
        selectedSchool={selected}
        schools={schools}
        constituencies={constituencies}
        onOpenLayers={() => setLayersOpen(o => !o)}
        onOpenModes={() => setModesOpen(o => !o)}
        onOpenTools={() => setToolsOpen(o => !o)}
        onOpenCompare={() => setCompareOpen(o => !o)}
        onToggleAgents={() => {
          const next = !agentsVisible;
          setAgentsVisible(next);
          window.kedisMapController?.setLayerVisibility?.('agents', next);
        }}
        agentsVisible={agentsVisible}
        onOpenVIA={() => document.querySelector('[data-via-open]')?.click()}
        onInspectSchool={() => {
          setExperience('management');
        }}
        onShowNearby={() => {
          if (selected) {
            window.kedisMapController?.setToolMode?.('catchment', {
              radiusCenter: { lat: Number(selected.lat), lng: Number(selected.lng) },
              radiusKm: 3
            });
          }
        }}
        onSchoolHistory={() => setTimelineOpen(true)}
        onGenerateReport={() => {
          setExperience('management');
        }}
        activeMode={mode}
      />

      {/* Global Search HUD — Top Left */}
      <GlobalSearchHUD
        schools={schools}
        constituencies={constituencies}
        onSelectSchool={handleSelectSchool}
        onFocusCounty={handleFocusCounty}
        onFocusSubcounty={handleFocusSubcounty}
        onClearContext={handleClearContext}
      />

      {/* Top Right HUD — Notifications, Profile, Live Status */}
      <TopRightHUD
        theme={theme}
        onThemeToggle={toggleTheme}
        onSignOut={handleSignOut}
        onSettings={() => {}}
        user={user}
        locationStatus={locationStatus}
        onLocationClick={handleLocationClick}
        context={context}
      />

      {/* Left Widgets — AI Insights + Live Events */}
      <AIInsightsWidget
        schools={schools}
        constituencies={constituencies}
        context={context}
        onSelectSchool={handleSelectSchool}
        onFocusCounty={handleFocusCounty}
        onFocusSubcounty={handleFocusSubcounty}
        onClearContext={handleClearContext}
      />
      <LiveEventsWidget
        schools={schools}
        constituencies={constituencies}
        context={context}
        onSelectSchool={handleSelectSchool}
      />

      {/* Right Widgets — Weather, Performance, Infrastructure */}
      <WeatherWidget schools={schools} context={context} minimized />
      <PerformanceWidget schools={schools} constituencies={constituencies} context={context} onSelectSchool={handleSelectSchool} minimized />
      <InfrastructureWidget schools={schools} constituencies={constituencies} context={context} onSelectSchool={handleSelectSchool} minimized />

      {/* Bottom Left — School Info Card with Root Causes & Nearby Intelligence */}
      <SchoolInfoCard
        school={selected}
        onClose={() => { setSelected(null); handleClearContext(); }}
        onFocusMap={() => {}}
        onAskVia={prompt => window.dispatchEvent(new CustomEvent('kedis-via-ask', { detail: prompt }))}
      />

      {/* Floating Spatial Layers Manager */}
      <LayersPanel
        open={layersOpen}
        onClose={() => setLayersOpen(false)}
      />

      {/* Floating Map Tools HUD (Distance, Area, Catchment, Drop GPS, Export) */}
      <MapToolsHUD
        open={toolsOpen}
        onClose={() => setToolsOpen(false)}
        schools={schools}
      />

      {/* Mode Details & Legends Drawer */}
      <ModeDetailsDrawer
        mode={mode}
        open={modesOpen}
        onClose={() => setModesOpen(false)}
        schools={schools}
        onApplyFilter={f => window.kedisMapController?.setHealthFilter?.(f)}
      />

      {/* Constituency Comparison Modal */}
      <ConstituencyCompare
        schools={schools}
        constituencies={constituencies}
        visible={compareOpen}
        onClose={() => setCompareOpen(false)}
      />

      {/* Bottom Center — Timeline / Historical Time Machine */}
      <TimelineBar
        schools={schools}
        open={timelineOpen}
        onClose={() => setTimelineOpen(false)}
        constituencies={constituencies}
      />

      {/* Bottom Right — Camera Cluster */}
      <CameraCluster />

      {/* Map Controls — Bottom Center (above timeline) */}
      <MapControls
        mode={mode}
        onModeChange={setMode}
        terrain={terrain}
        onTerrainToggle={() => setTerrain(v => !v)}
        pitch={pitch}
        onPitchChange={setPitch}
        onOpenLayers={() => setLayersOpen(o => !o)}
        layersOpen={layersOpen}
        onOpenTools={() => setToolsOpen(o => !o)}
        toolsOpen={toolsOpen}
        onOpenModes={() => setModesOpen(o => !o)}
        modesOpen={modesOpen}
        onCompare={() => setCompareOpen(o => !o)}
        compareOpen={compareOpen}
        onTimeline={() => setTimelineOpen(o => !o)}
        timelineOpen={timelineOpen}
      />

      {/* Management Command Center (when experience === 'management') */}
      {experience === 'management' && (
        <ManagementCommandCenter
          schools={schools}
          constituencies={constituencies}
          onLocateSchool={s => {
            handleSelectSchool(s);
            setExperience('spatial');
            window.kedisMapController?.flyTo?.({ lat: Number(s.lat), lng: Number(s.lng), zoom: 17 });
          }}
          onAskVia={prompt => {
            setExperience('spatial');
            window.dispatchEvent(new CustomEvent('kedis-via-ask', { detail: prompt }));
          }}
          onSwitchToSpatial={() => setExperience('spatial')}
        />
      )}

      {/* VIA Copilot (bottom right) */}
      <VIA
        schools={schools}
        constituencies={constituencies}
        currentView={experience === 'management' ? 'management' : 'spatial_view'}
        selectedSchool={selected}
        onNavigate={view => {
          if (view === 'management' || view === 'crm') setExperience('management');
          else if (view === 'spatial_view') setExperience('spatial');
        }}
      />

      {/* Command Center (Ctrl+K palette) */}
      <CommandCenter schools={schools} constituencies={constituencies} />
    </SpatialHUDShell>
  );
}

/* ── Boot ── */
if (typeof window !== 'undefined') {
  const rootEl = document.getElementById('root');
  if (rootEl) createRoot(rootEl).render(<App />);
}
