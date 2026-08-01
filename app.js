const { useState, useEffect, useCallback, useMemo } = React;
const { createRoot } = ReactDOM;

/* KEDIS performance/mobile guardrails. Keep expensive visual effects off small or low-power devices. */
(function installKEDISUX() {
  if (document.getElementById('kedis-runtime-ux')) return;
  const style = document.createElement('style');
  style.id = 'kedis-runtime-ux';
  style.textContent = `
    html,body,#root{min-height:100%;width:100%;}
    body{overscroll-behavior:none;-webkit-tap-highlight-color:transparent;}
    .kedis-scroll{overscroll-behavior:contain;-webkit-overflow-scrolling:touch;}
    .kedis-glass{backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);}
    @media (max-width: 1023px){
      .kedis-desktop-only{display:none!important}
      .kedis-main-content{min-width:0}
    }
    @media (max-width: 639px){
      .kedis-glass{backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
      .kedis-mobile-stack{flex-direction:column!important}
      .kedis-mobile-full{width:100%!important;max-width:none!important}
      .kedis-mobile-scroll{overflow-x:auto!important;scrollbar-width:none;-ms-overflow-style:none}
      .kedis-mobile-scroll::-webkit-scrollbar{display:none}
      .kedis-mobile-compact{padding:8px!important}
      .kedis-map-surface{border-radius:12px!important}
    }
    @media (prefers-reduced-motion: reduce){
      *,*::before,*::after{scroll-behavior:auto!important;animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
    }
    @media (max-width: 639px), (prefers-reduced-motion: reduce){
      .kedis-no-mobile-motion{animation:none!important;transition:none!important}
    }
  `;
  document.head.appendChild(style);
})();

const VIEW_LABELS = {
  spatial_view: 'School Map', directory: 'School Directory',
  analytics: 'Insights & Charts', human_resources: 'Staff & Teachers', crm: 'Contacts & Partners',
  inspections: 'Inspections', reports: 'Reports',
  alerts: 'Alerts', user_management: 'Users & Access',
};

function KEDISIntelligenceBar({ schools, constituencies, benchmark = 25, view, onFocus }) {
  const metrics = useMemo(() => {
    const critical = schools.filter(s => s.health === 'critical');
    const warning = schools.filter(s => s.health === 'warning');
    const staffing = schools.filter(s => Number(s.capacity?.ratio) > Number(benchmark));
    const students = schools.reduce((a,s) => a + Number(s.capacity?.students || 0), 0);
    const teachers = schools.reduce((a,s) => a + Number(s.capacity?.teachers || 0), 0);
    const ratio = teachers ? (students / teachers).toFixed(1) : '—';
    return { critical: critical.length, warning: warning.length, staffing: staffing.length, ratio, schools: schools.length, constituencies: constituencies.length };
  }, [schools, constituencies, benchmark]);

  const primary = metrics.critical > 0
    ? `${metrics.critical} school${metrics.critical === 1 ? '' : 's'} need immediate attention`
    : metrics.staffing > 0
      ? `${metrics.staffing} schools exceed the staffing benchmark`
      : 'No critical signals detected';

  return <div className="shrink-0 px-2 sm:px-3 pb-2">
    <div className="kedis-glass bg-slate-950/75 border border-white/10 rounded-xl shadow-lg overflow-hidden">
      <div className="flex items-center gap-2 px-3 py-2">
        <div className="flex items-center gap-2 shrink-0">
          <span className={`w-2 h-2 rounded-full ${metrics.critical ? 'bg-red-400 animate-pulse' : 'bg-emerald-400'}`}></span>
          <span className="text-[10px] font-bold tracking-[0.16em] text-white">VIA</span>
          <span className="hidden sm:inline text-[9px] uppercase tracking-[0.12em] text-slate-500">Intelligence</span>
        </div>
        <div className="h-4 w-px bg-white/10 shrink-0"></div>
        <div className="text-[10px] text-slate-300 truncate min-w-0 flex-1">{primary}</div>
        <button onClick={onFocus} className="touch-target shrink-0 px-3 rounded-lg bg-blue-500/10 border border-blue-400/20 text-[10px] font-semibold text-blue-300 hover:bg-blue-500/20 transition-colors">{view === 'spatial_view' ? 'Ask VIA' : 'Open map'}</button>
      </div>
      <div className="kedis-mobile-scroll flex items-center gap-1.5 px-3 pb-2">
        <span className="px-2 py-1 rounded-md bg-red-500/10 text-red-300 text-[9px] whitespace-nowrap">{metrics.critical} critical</span>
        <span className="px-2 py-1 rounded-md bg-amber-500/10 text-amber-300 text-[9px] whitespace-nowrap">{metrics.warning} warning</span>
        <span className="px-2 py-1 rounded-md bg-blue-500/10 text-blue-300 text-[9px] whitespace-nowrap">{metrics.staffing} staffing pressure</span>
        <span className="px-2 py-1 rounded-md bg-white/5 text-slate-400 text-[9px] whitespace-nowrap">{metrics.ratio}:1 student/teacher</span>
        <span className="px-2 py-1 rounded-md bg-white/5 text-slate-400 text-[9px] whitespace-nowrap">{metrics.schools} schools</span>
        <span className="px-2 py-1 rounded-md bg-white/5 text-slate-400 text-[9px] whitespace-nowrap">{metrics.constituencies} constituencies</span>
      </div>
    </div>
  </div>;
}

function App() {
  const [view, setView] = useState('spatial_view');
  const [selected, setSelected] = useState(null);
  const [menu, setMenu] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [notification, setNotification] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try { return localStorage.getItem('kedis-sidebar-collapsed') === '1'; } catch { return false; }
  });
  const [kpiCollapsed, setKpiCollapsed] = useState(() => {
    try { return localStorage.getItem('kedis-kpi-collapsed') === '1'; } catch { return false; }
  });
  const getInitialTheme = () => { try { return localStorage.getItem('kedis-theme') || 'dark'; } catch { return 'dark'; } };
  const [theme, setTheme] = useState(getInitialTheme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem('kedis-theme', theme); } catch {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'dark' ? '#080C14' : '#F1F5F9';
  }, [theme]);
  const toggleTheme = useCallback(() => setTheme(t => t === 'dark' ? 'light' : 'dark'), []);
  const toggleSidebar = useCallback(() => setSidebarCollapsed(c => { const next=!c; try { localStorage.setItem('kedis-sidebar-collapsed', next?'1':'0'); } catch {} return next; }), []);
  const toggleKPI = useCallback(() => setKpiCollapsed(c => { const next=!c; try { localStorage.setItem('kedis-kpi-collapsed', next?'1':'0'); } catch {} return next; }), []);
  const handleSelectSchool = useCallback(school => setSelected(school), []);

  useEffect(() => {
    fetch(`${window.KEDIS_API_BASE||''}/api/schools`, { credentials: 'include', headers: { ...(window.kedisAuthHeaders?window.kedisAuthHeaders():{}) } })
      .then(r => { if (!r.ok) throw new Error('API returned ' + r.status); return r.json(); })
      .then(d => { setData(d); setLoading(false); })
      .catch(e => { setError(e.message); setLoading(false); });
  }, []);
  useEffect(() => {
    const handler = e => { const school=data?.schools?.find(s=>String(s.id)===String(e.detail?.id)); if(school)setSelected(school); };
    window.addEventListener('kedis-select-school', handler); return () => window.removeEventListener('kedis-select-school', handler);
  }, [data]);
  useEffect(() => {
    const handler=e=>{const next=e.detail?.view;if(!next||!Object.prototype.hasOwnProperty.call(VIEW_LABELS,next))return;setView(next);setSelected(null);setMenu(false);};
    window.addEventListener('kedis-navigate',handler); return()=>window.removeEventListener('kedis-navigate',handler);
  }, []);
  useEffect(() => {
    if(!data)return;const critical=data.schools?.filter(s=>s.health==='critical').length||0;
    if(critical>0)setNotification({type:'warning',message:`${critical} school${critical>1?'s':''} require${critical>1?'':'s'} immediate attention — health status is critical.`,icon:'icon-triangle-alert'});
  }, [data]);

  useEffect(() => {
    window.kedisActiveContext = {
      view,
      viewLabel: VIEW_LABELS[view],
      selectedSchool: selected ? { id:String(selected.id), name:selected.name, constituency:selected.constituency, health:selected.health, score:selected.score } : null,
      updatedAt: Date.now()
    };
  }, [view, selected]);

  const handleSignOut=useCallback(()=>{fetch(`${window.KEDIS_API_BASE||''}/api/auth/logout`,{method:'POST',credentials:'include',headers:{...(window.kedisAuthHeaders?window.kedisAuthHeaders():{})}}).then(()=>{window.location.href='/login.html';}).catch(()=>{window.location.href='/login.html';});},[]);
  const {schools=[],constituencies=[],nationalBenchmarkRatio=25}=data||{};
  const totalStudents=useMemo(()=>schools.reduce((a,s)=>a+Number(s.capacity?.students||0),0),[schools]);
  const criticalCount=useMemo(()=>schools.reduce((a,s)=>a+(s.health==='critical'?1:0),0),[schools]);

  if(loading)return <div className="h-screen flex flex-col items-center justify-center bg-surface-deepest text-text-primary"><div className="relative w-12 h-12 mb-4"><div className="absolute inset-0 rounded-full border-2 border-brand-blue/20"></div><div className="absolute inset-0 rounded-full border-2 border-brand-blue border-t-transparent animate-spin"></div><div className="absolute inset-2 rounded-full bg-brand-blue/5"></div></div><div className="text-sm text-text-secondary font-medium">Loading KEDIS dashboard</div><div className="text-xs text-text-muted mt-1">Kericho County Education Data & Information System</div></div>;
  if(error)return <div className="h-screen flex flex-col items-center justify-center bg-surface-deepest text-text-primary p-8"><div className="w-16 h-16 rounded-full bg-status-critical-bg border border-status-critical-border flex items-center justify-center mb-4"><i className="icon-triangle-alert text-3xl text-status-critical"></i></div><h2 className="text-xl font-bold mb-2">Connection Error</h2><p className="text-sm text-text-tertiary mb-4 text-center max-w-md">{error}</p><p className="text-xs text-text-muted mb-6 text-center max-w-md">Could not reach the API. Make sure the backend is deployed with a valid DATABASE_URL.</p><div className="flex gap-3"><button onClick={()=>window.location.reload()} className="px-5 py-2.5 bg-brand-blue hover:bg-brand-blue-deep text-white rounded-xl text-sm font-semibold transition-colors shadow-glow-primary"><i className="icon-refresh-cw mr-1.5 inline-block text-xs"></i>Retry Connection</button><a href="/login.html" className="px-5 py-2.5 bg-surface-hover hover:bg-surface-elevated text-text-tertiary rounded-xl text-sm font-semibold transition-colors">Back to Login</a></div></div>;

  const navigateFromAI=useCallback(nextView=>window.dispatchEvent(new CustomEvent('kedis-navigate',{detail:{view:nextView}})),[]);
  const focusVIA=useCallback(()=>{
    if(view!=='spatial_view'){
      window.dispatchEvent(new CustomEvent('kedis-navigate',{detail:{view:'spatial_view'}}));
      return;
    }
    window.dispatchEvent(new CustomEvent('kedis-open-via'));
  },[view]);

  return <div className="h-screen flex flex-col bg-surface-deepest text-text-primary overflow-hidden">
    {notification&&<div className={`flex items-center gap-3 px-4 sm:px-5 py-2.5 text-xs font-medium shrink-0 animate-slide-up ${notification.type==='warning'?'bg-amber-500/10 border-b border-amber-500/20 text-amber-300':notification.type==='error'?'bg-red-500/10 border-b border-red-500/20 text-red-300':'bg-blue-500/10 border-b border-blue-500/20 text-blue-300'}`}><i className={`${notification.icon||'icon-info'} text-sm shrink-0`}></i><span className="flex-1 min-w-0 truncate">{notification.message}</span><button onClick={()=>setNotification(null)} className="touch-target text-current/60 hover:text-current transition-colors shrink-0 ml-2"><i className="icon-x text-xs"></i></button></div>}
    <Topbar view={view} stats={{schools:schools.length,students:totalStudents,critical:criticalCount}} fetchedAt={data?.fetchedAt} vintage={data?.vintage} onMenu={()=>setMenu(m=>!m)} onSearch={setSearchQuery} onThemeToggle={toggleTheme} theme={theme} onSettings={()=>setSettingsOpen(true)} onSignOut={handleSignOut} onNotifications={()=>{setView('alerts');setMenu(false);setSelected(null);}} kpiCollapsed={kpiCollapsed} onToggleKPI={toggleKPI}/>
    <SettingsModal open={settingsOpen} onClose={()=>setSettingsOpen(false)}/>
    <KEDISIntelligenceBar schools={schools} constituencies={constituencies} benchmark={nationalBenchmarkRatio} view={view} onFocus={focusVIA}/>
    <div className="flex flex-1 min-h-0 overflow-hidden kedis-main-content"><div className={`fixed inset-0 z-40 lg:hidden ${menu?'':'pointer-events-none'}`} aria-hidden={!menu}><div className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${menu?'opacity-100':'opacity-0'}`} onClick={()=>setMenu(false)}></div><div className="absolute inset-y-0 left-0"><Sidebar active={view} collapsed={sidebarCollapsed} onToggleCollapsed={toggleSidebar} onNav={v=>{setView(v);setMenu(false);setSelected(null);}} onSignOut={handleSignOut} userRole="management" mobileOpen={menu} onMobileClose={()=>setMenu(false)}/></div></div><div className="hidden lg:flex"><Sidebar active={view} collapsed={sidebarCollapsed} onToggleCollapsed={toggleSidebar} onNav={v=>{setView(v);setSelected(null);}} onSignOut={handleSignOut} userRole="management"/></div>
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden"><div className="flex-1 flex flex-col lg:flex-row gap-2 sm:gap-3 p-2 sm:p-3 overflow-hidden kedis-scroll"><div className="flex flex-col flex-1 relative min-w-0 min-h-0 animate-fade-in" key={view}>
        {view==='spatial_view'&&<SpatialView schools={schools} constituencies={constituencies} onSelectSchool={handleSelectSchool}/>} {view==='directory'&&<SchoolList schools={schools} onSelect={handleSelectSchool} searchQuery={searchQuery}/>} {view==='analytics'&&<AnalyticsView schools={schools} constituencies={constituencies} vintage={data?.vintage}/>} {view==='crm'&&<CRMView schools={schools}/>} {view==='human_resources'&&<HRView schools={schools}/>} {view==='inspections'&&<InspectionsView schools={schools}/>} {view==='reports'&&<ReportsView schools={schools} vintage={data?.vintage}/>} {view==='alerts'&&<AlertsView schools={schools} onSelectSchool={handleSelectSchool}/>} {view==='user_management'&&<UserManagementView/>}
      </div>{selected&&<RightDrawer school={selected} onClose={()=>setSelected(null)}/>}</div></div></div>
    <div className={`relative shrink-0 transition-all duration-300 ${kpiCollapsed?'max-h-0 overflow-hidden':'max-h-[200px]'}`}>{!kpiCollapsed&&<KPIWidgets schools={schools} nationalBenchmarkRatio={nationalBenchmarkRatio}/>}</div>
    {kpiCollapsed&&<button onClick={toggleKPI} className="h-8 w-full shrink-0 flex items-center justify-center gap-1 text-[10px] text-text-tertiary hover:text-text-primary hover:bg-surface-hover border-t border-surface-border transition-colors touch-target" aria-label="Show stats bar" title="Show stats bar"><i className="icon-chevron-up text-xs"></i><span>Show stats</span></button>}
    <VIA schools={schools} constituencies={constituencies} currentView={view} onNavigate={navigateFromAI}/>
  </div>;
}

const root=createRoot(document.getElementById('root'));root.render(<App/>);