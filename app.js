/* KEDIS Immersive Spatial Dashboard — App entry point
 * Full-screen 3D map with floating glass panels.
 * No sidebar, no topbar, no KPI bar — everything floats over the map.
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
    @keyframes shimmer {
      0% { transform: translateX(-100%); }
      100% { transform: translateX(300%); }
    }
    @keyframes pulse {
      0%, 100% { opacity: 0.3; transform: scale(1); }
      50% { opacity: 1; transform: scale(1.5); }
    }
    @media (prefers-reduced-motion: reduce){
      *,*::before,*::after{scroll-behavior:auto!important;animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
    }
  `;
  document.head.appendChild(style);
})();

/* ── Filter Babel + MapLibre noise ──────────────────────────────────── */
(function () {
  try {
    var __warn = console.warn.bind(console);
    var noise = [
      'in-browser Babel transformer',
      'calculateFogMatrix is not supported on globe projection',
      'GPU stall due to ReadPixels',
      'Alpha-premult and y-flip are deprecated',
    ];
    console.warn = function () {
      var msg = String(arguments[0] || '');
      for (var i = 0; i < noise.length; i++) {
        if (msg.indexOf(noise[i]) !== -1) return;
      }
      __warn.apply(console, arguments);
    };
  } catch (e) {}
})();

/* ── Theme persistence ────────────────────────────────────────────────── */
(function () {
  try {
    var t = localStorage.getItem('kedis-theme') || 'dark';
    document.documentElement.setAttribute('data-theme', t);
  } catch (e) {}
})();

/* ── Main App ─────────────────────────────────────────────────────────── */
function App() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [mode, setMode] = useState('health');
  const [terrain, setTerrain] = useState(false);
  const [pitch, setPitch] = useState(50);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(false);
  /* Spatial view context — county | subcounty | school. Drives context-aware HUD widgets. */
  const [viewContext, setViewContext] = useState({ level: 'county', id: null, name: 'Kericho County' });

  /* VIA whiteboard panels: null = default panel; set = VIA widget (sticky until reset/reload) */
  const [widgets, setWidgets] = useState({ left: null, right: null });
  /* VIA widget visibility: null = default; { hidden?, minimized? } per side (kedis-widget-control) */
  const [widgetState, setWidgetState] = useState({ left: null, right: null });
  const [locationStatus, setLocationStatus] = useState('idle'); // idle | locating | enabled | error

  const getInitialTheme = () => { try { return localStorage.getItem('kedis-theme') || 'dark'; } catch { return 'dark'; } };
  const [theme, setTheme] = useState(getInitialTheme);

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
      .then(d => { setData(d); setLoading(false); })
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

  /* VIA whiteboard event bus: kedis-widget-update → panel content (sticky until reset) */
  useEffect(() => {
    const handler = e => {
      const d = e.detail || {};
      const panel = d.panel === 'right' ? 'right' : 'left';
      const content = d.content;
      if (!content || typeof content !== 'object') return;
      setWidgets(w => ({ ...w, [panel]: content }));
    };
    window.addEventListener('kedis-widget-update', handler);
    return () => window.removeEventListener('kedis-widget-update', handler);
  }, []);

  /* VIA widget-control bus: manage_widgets tool → minimize/maximize/hide/show/reset the
   * left (metrics) and right (feed) floating panels. 'via'/'all'/'none' sweeps are
   * handled inside VIAImpl for her own panel. */
  useEffect(() => {
    const handler = e => {
      const d = e.detail || {};
      const target = String(d.target || 'all').toLowerCase();
      const action = String(d.action || 'toggle').toLowerCase();
      const apply = (prev, side) => {
        const cur = prev[side] || {};
        switch (action) {
          case 'minimize': return { ...prev, [side]: { hidden: cur.hidden, minimized: true } };
          case 'maximize': return { ...prev, [side]: { hidden: false, minimized: false } };
          case 'toggle': return { ...prev, [side]: { hidden: false, minimized: !cur.minimized } };
          case 'hide': return { ...prev, [side]: { hidden: true, minimized: cur.minimized } };
          case 'show': return { ...prev, [side]: { hidden: false, minimized: cur.minimized } };
          case 'reset': return { ...prev, [side]: null };
          default: return prev;
        }
      };
      setWidgetState(prev => {
        if (action === 'reset') return { left: null, right: null };
        let next = { ...prev };
        if (target === 'metrics' || target === 'left') next = apply(next, 'left');
        if (target === 'feed' || target === 'right') next = apply(next, 'right');
        if (target === 'both' || target === 'all' || target === 'none') {
          next = apply(next, 'left');
          next = apply(next, 'right');
        }
        return next;
      });
    };
    window.addEventListener('kedis-widget-control', handler);
    return () => window.removeEventListener('kedis-widget-control', handler);
  }, []);

  /* On-demand geolocation — never auto-prompts; driven by the header crosshair button */
  const handleLocationClick = useCallback(() => {
    const map = window.kedisMapController || window.godseyeMapController;
    if (window.kedisUserLocation) {
      map?.clearUserLocation?.();
      setLocationStatus('idle');
      return;
    }
    if (!navigator.geolocation) { setLocationStatus('error'); return; }
    setLocationStatus('locating');
    navigator.geolocation.getCurrentPosition(
      pos => {
        const r = map?.setUserLocation?.({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy });
        setLocationStatus(r?.ok ? 'enabled' : 'error');
      },
      () => setLocationStatus('error'),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  }, []);

  /* Sync location status if VIA turns the dot on/off via controller */
  useEffect(() => {
    const h = () => setLocationStatus(window.kedisUserLocation ? 'enabled' : 'idle');
    window.addEventListener('kedis-via-response', h);
    return () => window.removeEventListener('kedis-via-response', h);
  }, []);

  /* Map mode sync */
  useEffect(() => {
    window.kedisMapController?.setMode?.(mode);
  }, [mode]);

  /* Keyboard shortcuts for map controls */
  useEffect(() => {
    const handler = e => {
      // Skip if user is typing in an input/textarea
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;
      const key = e.key.toLowerCase();
      if (key === 't') { setTerrain(v => !v); e.preventDefault(); }
      else if (key === '1') { setMode('health'); e.preventDefault(); }
      else if (key === '2') { setMode('risk'); e.preventDefault(); }
      else if (key === '3') { setMode('capacity'); e.preventDefault(); }
      else if (key === '4') { setMode('off'); e.preventDefault(); }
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
    if (school) setViewContext({ level: 'school', id: school.id, name: school.name, lat: school.lat, lng: school.lng });
  }, []);

  const handleClearContext = useCallback(() => setViewContext({ level: 'county', id: null, name: 'Kericho County' }), []);

  const handleFocusCounty = useCallback(() => {
    window.kedisMapController?.reset?.();
    handleClearContext();
  }, [handleClearContext]);

  const handleFocusSubcounty = useCallback(c => {
    const r = window.kedisMapController?.focusConstituency?.(c.id || c.slug || c.name);
    const center = c.center || c.center_lat != null ? [Number(c.center_lat ?? c.center?.[0] ?? -0.37), Number(c.center_lng ?? c.center?.[1] ?? 35.28)] : null;
    setViewContext({ level: 'subcounty', id: c.id, name: c.name, center, bounds: c.bounds });
    return r;
  }, []);

  const { schools = [], constituencies = [], nationalBenchmarkRatio = 25 } = data || {};
  const totalStudents = useMemo(() => schools.reduce((a, s) => a + Number(s.capacity?.students || 0), 0), [schools]);
  const criticalCount = useMemo(() => schools.filter(s => s.health === 'critical').length, [schools]);

  /* ── Loading State ─────────────────────────────────────────────── */
  if (loading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-surface-deepest text-text-primary overflow-hidden">
        <div className="relative w-16 h-16 mb-6">
          <div className="absolute inset-0 rounded-full border-2 border-blue-500/20"></div>
          <div className="absolute inset-0 rounded-full border-2 border-blue-500 border-t-transparent animate-spin"></div>
          <div className="absolute inset-3 rounded-full bg-blue-500/5 flex items-center justify-center">
            <span className="text-[10px] font-bold text-blue-400 tracking-[0.2em]">3D</span>
          </div>
        </div>
        <div className="text-sm text-text-secondary font-medium">Initializing spatial intelligence</div>
        <div className="text-[10px] text-text-muted mt-2 font-mono">KEDIS · Kericho County</div>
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
          <button onClick={() => window.location.reload()}
            className="px-5 py-2.5 bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/30 text-blue-300 rounded-xl text-xs font-semibold transition-all">
            <i className="icon-refresh-cw mr-1.5 inline-block text-[10px]"></i>Retry
          </button>
          <a href="/login.html"
            className="px-5 py-2.5 bg-surface-elevated hover:bg-surface-hover border border-surface-border-medium text-text-secondary rounded-xl text-xs font-semibold transition-all">
            Back to Login
          </a>
        </div>
      </div>
    );
  }

  /* ── Immersive Spatial View ────────────────────────────────────── */
  return (
    <div className="h-screen w-screen relative overflow-hidden bg-surface-deepest">
      {/* Full-screen 3D map */}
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

      {/* Vignette overlay */}
      <div className="absolute inset-0 z-[5] pointer-events-none"
           style={{ background: 'radial-gradient(ellipse at center, transparent 40%, var(--map-vignette) 100%)' }}></div>

      {/* ── Desktop Floating Panels ──────────────────────────────── */}

      {/* Floating Header */}
      <ImmersiveHeader
        stats={{ schools: schools.length, students: totalStudents, critical: criticalCount, schoolsList: schools }}
        theme={theme}
        onThemeToggle={toggleTheme}
        onSignOut={handleSignOut}
        onSettings={() => setSettingsOpen(true)}
        onToggleSidebar={() => setSidebarOpen(o => !o)}
        sidebarOpen={sidebarOpen}
        locationStatus={locationStatus}
        onLocationClick={handleLocationClick}
        context={viewContext}
      />

      {/* Floating Metrics Panel (left) — desktop only; VIA can replace or hide/minimize it */}
      {!widgetState.left?.hidden && (
        widgets.left ? (
          <VIAWidgetPanel side="left" content={widgets.left} minimized={widgetState.left?.minimized} onReset={() => setWidgets(w => ({ ...w, left: null }))} />
        ) : (
          <FloatingMetrics
            schools={schools}
            nationalBenchmarkRatio={nationalBenchmarkRatio}
            mode={mode}
            onModeChange={setMode}
            minimized={widgetState.left?.minimized}
          />
        )
      )}

      {/* Activity Feed (right) — desktop only; VIA can replace or hide/minimize it */}
      {!widgetState.right?.hidden && (
        widgets.right ? (
          <VIAWidgetPanel side="right" content={widgets.right} minimized={widgetState.right?.minimized} onReset={() => setWidgets(w => ({ ...w, right: null }))} />
        ) : (
          <ActivityFeed
            schools={schools}
            onSelectSchool={handleSelectSchool}
            minimized={widgetState.right?.minimized}
          />
        )
      )}

      {/* AI Command HUD (right, below Activity Feed) — draggable/dockable/minimizable */}
      {!widgetState.right?.hidden && !widgets.right && (
        <HudWindow
          id="intelligence"
          title="Command Center"
          icon="icon-sparkles"
          accent="text-cyan-400"
          right
          defaultY={210}
          z={51}
          onHide={() => {}}
        >
          <IntelligenceWidgets
            schools={schools}
            constituencies={constituencies}
            onSelectSchool={handleSelectSchool}
            open
            context={viewContext}
            onFocusCounty={handleFocusCounty}
            onFocusSubcounty={handleFocusSubcounty}
            onClearContext={handleClearContext}
          />
        </HudWindow>
      )}

      {/* Camera Cluster (bottom right) — zoom / compass / layers / camera presets */}
      <CameraCluster />

      {/* Time Machine (bottom center) — toggle via MapControls */}
      <TimelineBar schools={schools} open={timelineOpen} onClose={() => setTimelineOpen(false)} />

      {/* Constituency Compare (right) — toggled */}
      <ConstituencyCompare
        schools={schools}
        constituencies={constituencies}
        visible={compareOpen}
        onClose={() => setCompareOpen(false)}
      />

      {/* ── Mobile Drawers ──────────────────────────────────────── */}
      <MobileDrawer title="System Metrics" icon="icon-chart-column" defaultOpen={false}>
        <FloatingMetricsInline schools={schools} nationalBenchmarkRatio={nationalBenchmarkRatio} mode={mode} onModeChange={setMode} />
      </MobileDrawer>
      <MobileDrawer title="Intelligence Feed" icon="icon-bell" badge={criticalCount} badgeColor="bg-red-400" defaultOpen={false}>
        <ActivityFeedInline schools={schools} onSelectSchool={handleSelectSchool} />
      </MobileDrawer>

      {/* Map Controls (bottom center) */}
      <MapControls
        mode={mode}
        onModeChange={setMode}
        terrain={terrain}
        onTerrainToggle={() => setTerrain(v => !v)}
        pitch={pitch}
        onPitchChange={setPitch}
        onCompare={() => setCompareOpen(o => !o)}
        compareOpen={compareOpen}
        onTimeline={() => setTimelineOpen(o => !o)}
        timelineOpen={timelineOpen}
      />

      {/* School Popup (bottom left, on selection) — desktop only */}
      <SchoolPopup
        school={selected}
        onClose={() => setSelected(null)}
      />

      {/* VIA (bottom right) */}
      <VIA
        schools={schools}
        constituencies={constituencies}
        currentView="spatial_view"
        selectedSchool={selected}
        onNavigate={() => {}}
      />

      {/* Command Center (Ctrl+K palette) */}
      <CommandCenter
        schools={schools}
        constituencies={constituencies}
      />

      {/* Settings Modal */}
      {settingsOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm"
             onClick={() => setSettingsOpen(false)}>
          <div className="bg-surface-base border border-surface-border-medium rounded-2xl shadow-2xl w-[min(400px,calc(100vw-2rem))] p-6 animate-scale-in"
               onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-text-primary">Settings</h3>
              <button onClick={() => setSettingsOpen(false)}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover transition-all">
                <i className="icon-x text-sm"></i>
              </button>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-xl bg-surface-elevated border border-surface-border-divider">
                <div>
                  <div className="text-xs text-text-primary font-medium">Theme</div>
                  <div className="text-[10px] text-text-tertiary">Switch between dark and light mode</div>
                </div>
                <button onClick={toggleTheme}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-semibold transition-all ${
                    theme === 'dark' ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30' : 'bg-surface-elevated text-text-secondary border border-surface-border-medium'
                  }`}>
                  {theme === 'dark' ? 'Dark' : 'Light'}
                </button>
              </div>
              <div className="flex items-center justify-between p-3 rounded-xl bg-surface-elevated border border-surface-border-divider">
                <div>
                  <div className="text-xs text-text-primary font-medium">Terrain</div>
                  <div className="text-[10px] text-text-tertiary">3D terrain elevation on the map</div>
                </div>
                <button onClick={() => setTerrain(v => !v)}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-semibold transition-all ${
                    terrain ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'bg-surface-elevated text-text-secondary border border-surface-border-medium'
                  }`}>
                  {terrain ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="flex items-center justify-between p-3 rounded-xl bg-surface-elevated border border-surface-border-divider">
                <div>
                  <div className="text-xs text-text-primary font-medium">Compare</div>
                  <div className="text-[10px] text-text-tertiary">Constituency comparison panel</div>
                </div>
                <button onClick={() => { setCompareOpen(o => !o); setSettingsOpen(false); }}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-semibold transition-all ${
                    compareOpen ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30' : 'bg-surface-elevated text-text-secondary border border-surface-border-medium'
                  }`}>
                  {compareOpen ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="pt-2 border-t border-surface-border-divider">
                <a href="/school.html"
                  className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-surface-elevated border border-surface-border-medium text-[10px] font-semibold text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-all">
                  <i className="icon-external-link text-[10px]"></i>
                  School Directory
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Inline versions of panels for mobile drawers (using shared hooks) ── */
const FloatingMetricsInline = React.memo(function FloatingMetricsInline({ schools = [], nationalBenchmarkRatio = 25, onModeChange, mode }) {
  const metrics = useSchoolMetrics(schools);

  const kpiCards = [
    { label: 'Schools', value: metrics.total, color: 'text-blue-400', bg: 'bg-blue-500/10' },
    { label: 'Students', value: metrics.students.toLocaleString(), color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { label: 'Teachers', value: metrics.teachers.toLocaleString(), color: 'text-purple-400', bg: 'bg-purple-500/10' },
    { label: 'Ratio', value: `${metrics.ratio}:1`, color: metrics.ratio > 30 ? 'text-amber-400' : 'text-cyan-400', bg: metrics.ratio > 30 ? 'bg-amber-500/10' : 'bg-cyan-500/10' },
    { label: 'Score', value: `${metrics.avgScore}%`, color: metrics.avgScore >= 75 ? 'text-emerald-400' : metrics.avgScore >= 50 ? 'text-amber-400' : 'text-red-400', bg: metrics.avgScore >= 75 ? 'bg-emerald-500/10' : metrics.avgScore >= 50 ? 'bg-amber-500/10' : 'bg-red-500/10' },
  ];

  return (
    <div className="grid grid-cols-3 gap-2 mb-3">
      {kpiCards.map(kpi => (
        <div key={kpi.label} className={`text-center py-2 rounded-xl ${kpi.bg} border border-surface-border-divider`}>
          <div className={`text-sm font-bold ${kpi.color}`}>{kpi.value}</div>
          <div className="text-[8px] text-text-tertiary">{kpi.label}</div>
        </div>
      )      )}
    </div>
  );
});

const ActivityFeedInline = React.memo(function ActivityFeedInline({ schools = [], onSelectSchool }) {
  const feed = useActivityFeed(schools);
  const critical = useMemo(() => feed.filter(f => f.type === 'critical').slice(0, 5), [feed]);
  const warnings = useMemo(() => feed.filter(f => f.type === 'warning').slice(0, 3), [feed]);

  return (
    <div className="space-y-1.5">
      {critical.map(item => (
        <button key={item.id} onClick={() => item.schoolId && onSelectSchool?.(schools.find(s => String(s.id) === String(item.schoolId)))}
          className="w-full text-left px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/20 hover:bg-surface-hover transition-all">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0"></div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-semibold text-red-300 truncate">{item.title}</div>
              <div className="text-[9px] text-text-tertiary">{item.message}</div>
            </div>
          </div>
        </button>
      ))}
      {warnings.map(item => (
        <button key={item.id} onClick={() => item.schoolId && onSelectSchool?.(schools.find(s => String(s.id) === String(item.schoolId)))}
          className="w-full text-left px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/20 hover:bg-surface-hover transition-all">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0"></div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-semibold text-amber-300 truncate">{item.title}</div>
              <div className="text-[9px] text-text-tertiary">{item.message}</div>
            </div>
          </div>
        </button>
      ))}
      {critical.length === 0 && warnings.length === 0 && (
        <div className="py-4 text-center text-[10px] text-text-muted">No alerts</div>
      )}
    </div>
  );
});

/* ── Mount ────────────────────────────────────────────────────────────── */
const root = createRoot(document.getElementById('root'));
root.render(<App />);
