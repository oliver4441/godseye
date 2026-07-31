const { useState, useEffect, useCallback } = React;
const { createRoot } = ReactDOM;

const VIEW_LABELS = {
  spatial_view: 'Spatial View', directory: 'School Directory',
  analytics: 'Analytics & Intelligence', human_resources: 'Human Resources',
  inspections: 'Inspections', reports: 'Reports',
  alerts: 'Alerts', user_management: 'User Management',
};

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

  // Theme toggle
  const getInitialTheme = () => {
    try { return localStorage.getItem('kedis-theme') || 'dark'; } catch { return 'dark'; }
  };
  const [theme, setTheme] = useState(getInitialTheme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem('kedis-theme', theme); } catch {}
    // Also update meta theme-color
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'dark' ? '#080C14' : '#F1F5F9';
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme(t => t === 'dark' ? 'light' : 'dark');
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed(c => {
      const next = !c;
      try { localStorage.setItem('kedis-sidebar-collapsed', next ? '1' : '0'); } catch {}
      return next;
    });
  }, []);

  // Stable callback — avoids re-running SpatialView's map redraw effect
  // on every parent render (inline arrows change identity each render).
  const handleSelectSchool = useCallback((school) => setSelected(school), []);

  // Fetch schools data
  useEffect(() => {
    fetch('/api/schools')
      .then(r => {
        if (!r.ok) throw new Error('API returned ' + r.status);
        return r.json();
      })
      .then(d => { setData(d); setLoading(false); })
      .catch(e => { setError(e.message); setLoading(false); });
  }, []);

  // Listen for custom event from map popup "View details →"
  useEffect(() => {
    const handler = (e) => {
      const school = data?.schools?.find(s => s.id === e.detail?.id);
      if (school) setSelected(school);
    };
    window.addEventListener('kedis-select-school', handler);
    return () => window.removeEventListener('kedis-select-school', handler);
  }, [data]);

  // Show notification banner on critical schools or errors
  useEffect(() => {
    if (!data) return;
    const critical = data.schools?.filter(s => s.health === 'critical').length || 0;
    if (critical > 0) {
      setNotification({
        type: 'warning',
        message: `${critical} school${critical > 1 ? 's' : ''} require${critical > 1 ? '' : 's'} immediate attention — health status is critical.`,
        icon: 'icon-triangle-alert'
      });
    }
  }, [data]);

  // Sign out
  const handleSignOut = useCallback(() => {
    fetch('/api/auth/logout', { method: 'POST' })
      .then(() => { window.location.href = '/login.html'; })
      .catch(() => { window.location.href = '/login.html'; });
  }, []);

  const { schools = [], constituencies = [], nationalBenchmarkRatio = 25 } = data || {};
  const totalStudents = schools.reduce((a, s) => a + (s.capacity?.students || 0), 0);
  const criticalCount = schools.filter(s => s.health === 'critical').length;

  // Loading state
  if (loading) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-surface-deepest text-text-primary">
        <div className="relative w-12 h-12 mb-4">
          <div className="absolute inset-0 rounded-full border-2 border-brand-blue/20"></div>
          <div className="absolute inset-0 rounded-full border-2 border-brand-blue border-t-transparent animate-spin"></div>
          <div className="absolute inset-2 rounded-full bg-brand-blue/5"></div>
        </div>
        <div className="text-sm text-text-secondary font-medium">Loading KEDIS dashboard</div>
        <div className="text-xs text-text-muted mt-1">Kericho County Education Data & Information System</div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-surface-deepest text-text-primary p-8">
        <div className="w-16 h-16 rounded-full bg-status-critical-bg border border-status-critical-border flex items-center justify-center mb-4">
          <i className="icon-triangle-alert text-3xl text-status-critical"></i>
        </div>
        <h2 className="text-xl font-bold mb-2">Connection Error</h2>
        <p className="text-sm text-text-tertiary mb-4 text-center max-w-md">{error}</p>
        <p className="text-xs text-text-muted mb-6 text-center max-w-md">
          Could not reach the API. Make sure the backend is deployed with a valid DATABASE_URL.
        </p>
        <div className="flex gap-3">
          <button onClick={() => window.location.reload()}
            className="px-5 py-2.5 bg-brand-blue hover:bg-brand-blue-deep text-white rounded-xl text-sm font-semibold transition-colors shadow-glow-primary">
            <i className="icon-refresh-cw mr-1.5 inline-block text-xs"></i>
            Retry Connection
          </button>
          <a href="/login.html"
            className="px-5 py-2.5 bg-surface-hover hover:bg-surface-elevated text-text-tertiary rounded-xl text-sm font-semibold transition-colors">
            Back to Login
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-surface-deepest text-text-primary">
      {/* Notification banner */}
      {notification && (
        <div className={`flex items-center gap-3 px-5 py-2.5 text-xs font-medium shrink-0 animate-slide-up ${
          notification.type === 'warning'
            ? 'bg-amber-500/10 border-b border-amber-500/20 text-amber-300'
            : notification.type === 'error'
            ? 'bg-red-500/10 border-b border-red-500/20 text-red-300'
            : 'bg-blue-500/10 border-b border-blue-500/20 text-blue-300'
        }`}>
          <i className={`${notification.icon || 'icon-info'} text-sm shrink-0`}></i>
          <span className="flex-1">{notification.message}</span>
          <button onClick={() => setNotification(null)} className="text-current/60 hover:text-current transition-colors">
            <i className="icon-x text-xs"></i>
          </button>
        </div>
      )}

      <Topbar
        view={view}
        stats={{ schools: schools.length, students: totalStudents, critical: criticalCount }}
        fetchedAt={data?.fetchedAt}
        onMenu={() => setMenu(m => !m)}
        onSearch={setSearchQuery}
        onThemeToggle={toggleTheme}
        theme={theme}
        onSettings={() => setSettingsOpen(true)}
      />

      {/* Account settings modal */}
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      <div className="flex flex-1 overflow-hidden">
        {/* Mobile overlay backdrop */}
        {menu && (
          <div className="fixed inset-0 bg-black/60 z-30 lg:hidden" onClick={() => setMenu(false)}></div>
        )}

        {/* Sidebar */}
        {menu && (
          <div className="fixed left-0 top-14 bottom-0 z-40 lg:hidden">
            <Sidebar active={view} collapsed={sidebarCollapsed} onToggleCollapsed={toggleSidebar} onNav={(v) => { setView(v); setMenu(false); setSelected(null); }} onSignOut={handleSignOut} userRole="management" />
          </div>
        )}
        <div className="hidden lg:flex">
          <Sidebar active={view} collapsed={sidebarCollapsed} onToggleCollapsed={toggleSidebar} onNav={(v) => { setView(v); setSelected(null); }} onSignOut={handleSignOut} userRole="management" />
        </div>

        {/* Main area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 flex flex-col lg:flex-row gap-3 p-3 overflow-hidden">
            <div className="flex flex-col flex-1 relative min-h-0 animate-fade-in" key={view}>
              {view === 'spatial_view' && (
                <SpatialView schools={schools} constituencies={constituencies} onSelectSchool={handleSelectSchool} />
              )}
              {view === 'directory' && (
                <SchoolList schools={schools} onSelect={handleSelectSchool} searchQuery={searchQuery} />
              )}
              {view === 'analytics' && (
                <AnalyticsView schools={schools} constituencies={constituencies} />
              )}
              {view === 'human_resources' && (
                <HRView schools={schools} />
              )}
              {view === 'inspections' && (
                <InspectionsView schools={schools} />
              )}
              {view === 'reports' && (
                <ReportsView schools={schools} />
              )}
              {view === 'alerts' && (
                <AlertsView schools={schools} onSelectSchool={handleSelectSchool} />
              )}
              {view === 'user_management' && (
                <UserManagementView />
              )}
            </div>
            {selected && (
              <RightDrawer school={selected} onClose={() => setSelected(null)} />
            )}
          </div>
        </div>
      </div>

      {/* Bottom KPI bar */}
      <KPIWidgets schools={schools} nationalBenchmarkRatio={nationalBenchmarkRatio} />
    </div>
  );
}

// Placeholder for unimplemented views
function PlaceholderView({ view }) {
  const config = {
    alerts: { icon: 'icon-bell', label: 'Notifications & Alerts', desc: 'System-wide alerts and notifications' },
    user_management: { icon: 'icon-shield', label: 'User Management', desc: 'Manage system users and permissions' },
  };
  const c = config[view] || { icon: 'icon-package', label: view, desc: 'Module coming soon' };

  return (
    <div className="h-full flex flex-col items-center justify-center text-gray-500 animate-fade-in">
      <div className="w-16 h-16 rounded-xl bg-gray-800/30 border border-gray-700/30 flex items-center justify-center mb-4">
        <i className={`${c.icon} text-3xl text-gray-600`}></i>
      </div>
      <h3 className="text-sm font-semibold text-gray-400 mb-1">{c.label}</h3>
      <p className="text-xs text-gray-600 mb-6 max-w-xs text-center">{c.desc}</p>
      <div className="flex items-center gap-2 text-[10px] text-gray-600">
        <div className="w-1.5 h-1.5 rounded-full bg-blue-500/40 pulse-dot"></div>
        Module under development
      </div>
    </div>
  );
}

const root = createRoot(document.getElementById('root'));
root.render(<App />);
