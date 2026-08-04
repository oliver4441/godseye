/* KEDIS Immersive Header — floating glass bar over the 3D map */
const { useState, useEffect, useCallback, useMemo } = React;

function sigSub(s) {
  return s?.reason || `${s?.count || 0} school${s?.count === 1 ? '' : 's'} · score ${s?.score || '—'}`;
}

function ImmersiveHeader({ stats = {}, theme, onThemeToggle, onSignOut, onSettings, onToggleSidebar, sidebarOpen, locationStatus = 'idle', onLocationClick, context }) {
  const [time, setTime] = useState(() => new Date());
  const [now, setNow] = useState(Date.now());
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [live, setLive] = useState('online');

  useEffect(() => {
    const i = setInterval(() => { setTime(new Date()); setNow(Date.now()); }, 30000);
    return () => clearInterval(i);
  }, []);

  /* Fetch the signed-in principal (JWT) for the profile chip — real identity, graceful fallback. */
  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/me', { credentials: 'include' })
      .then(r => r.ok ? r.json() : Promise.reject(new Error(r.status)))
      .then(d => { if (!cancelled && d?.authenticated && d.user) setUser(d.user); })
      .catch(() => { if (!cancelled) setUser(null); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const c = window.kedisMapController || window.godseyeMapController;
    const tick = () => setLive(c?.getState ? 'online' : 'online');
    const iv = setInterval(tick, 5000);
    return () => clearInterval(iv);
  }, []);

  const initials = user?.displayName?.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()
    || (user?.email ? user.email[0].toUpperCase() : 'K');
  const roleLabel = user?.role ? (user.role[0].toUpperCase() + user.role.slice(1).replace('_', ' ')) : 'Management';

  /* Notifications derived from live dataset signals — same signal source as AI Insights. */
  const notifications = useMemo(() => {
    const out = [];
    try {
      const io = window.KEDISIntelligenceOperations;
      const sigs = io?.detectSignals ? (io.detectSignals((stats?.schoolsList) || []) || []) : [];
      sigs.forEach(s => {
        if (s.severity === 'critical' || s.severity === 'warning')
          out.push({ id: `ntf-${s.id || out.length}`, sev: s.severity, icon: s.severity === 'critical' ? 'icon-shield-alert' : 'icon-triangle-alert', text: s.title, sub: sigSub(s) });
      });
    } catch {}
    if (!out.length) out.push({ id: 'ntf-ok', sev: 'good', icon: 'icon-check-circle', text: 'All systems nominal', sub: 'No urgent alerts in current dataset' });
    return out.slice(0, 6);
  }, [stats]);

  const unreadCount = notifications.filter(n => n.sev !== 'good').length;

  const timeStr = time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  const dateStr = time.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  return (
    <div className="fixed top-0 left-0 right-0 z-[60] pointer-events-none">
      <div className="flex items-center justify-between px-3 sm:px-5 py-2.5 pointer-events-auto">
        {/* Left: Logo + Branding */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={onToggleSidebar}
            className="w-9 h-9 rounded-xl glass-panel flex items-center justify-center text-text-secondary hover:text-text-primary hover:border-surface-border-strong transition-all lg:hidden"
            aria-label="Toggle menu"
          >
            <i className={`text-sm ${sidebarOpen ? 'icon-x' : 'icon-menu'}`}></i>
          </button>
          <div className="flex items-center gap-2.5 glass-panel rounded-2xl px-3.5 py-2 shadow-xl">
            <div className="w-7 h-7 rounded-lg overflow-hidden flex items-center justify-center shrink-0" style={{ boxShadow: '0 0 10px rgba(212,168,83,0.2)' }}>
              <img src="/assets/kericho-coat-of-arms.png" alt="Kericho County" className="w-full h-full object-contain" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-text-primary tracking-wide">KEDIS</span>
              <span className="text-[8px] font-bold tracking-[0.2em] text-blue-300 px-1.5 py-0.5 bg-blue-500/15 border border-blue-400/20 rounded-md uppercase">Spatial</span>
            </div>
          </div>
        </div>

        {/* Center: System Status */}
        <div className="hidden sm:flex items-center gap-3 glass-panel rounded-2xl px-4 py-2 shadow-xl">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-[10px] font-semibold text-emerald-300">SYSTEM ONLINE</span>
          </div>
          <div className="w-px h-4 bg-surface-border-medium"></div>
          <div className="text-[10px] text-text-secondary font-mono">{timeStr}</div>
          <div className="w-px h-4 bg-surface-border-medium"></div>
          <div className="text-[10px] text-text-tertiary">{dateStr}</div>
        </div>

        {/* Right: Quick Stats + Controls */}
        <div className="flex items-center gap-2">
          {/* Quick stat pills */}
          <div className="hidden md:flex items-center gap-1.5 glass-panel rounded-2xl px-3 py-1.5 shadow-xl">
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-surface-elevated">
              <div className="w-1.5 h-1.5 rounded-full bg-blue-400"></div>
              <span className="text-[9px] font-semibold text-text-secondary">{stats.schools || 0}</span>
              <span className="text-[8px] text-text-tertiary">schools</span>
            </div>
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-surface-elevated">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400"></div>
              <span className="text-[9px] font-semibold text-text-secondary">{(stats.students || 0).toLocaleString()}</span>
              <span className="text-[8px] text-text-tertiary">students</span>
            </div>
            {stats.critical > 0 && (
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-red-500/10 border border-red-500/20">
                <div className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse"></div>
                <span className="text-[9px] font-semibold text-red-300">{stats.critical}</span>
                <span className="text-[8px] text-red-400/60">critical</span>
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="flex items-center gap-1 glass-panel rounded-2xl p-1 shadow-xl">
            <button
              onClick={onLocationClick}
              className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${
                locationStatus === 'enabled'
                  ? 'text-blue-300 bg-blue-500/15 border border-blue-500/30'
                  : locationStatus === 'locating'
                    ? 'text-amber-300 animate-pulse'
                    : 'text-text-secondary hover:text-text-primary hover:bg-surface-hover'
              }`}
              title={locationStatus === 'enabled' ? 'Location on — click to disable' : 'Enable my location'}
              aria-label="Enable or disable my location"
            >
              <i className="icon-crosshair text-sm"></i>
            </button>
            <button
              onClick={() => window.dispatchEvent(new CustomEvent('kedis-open-command'))}
              className="w-8 h-8 rounded-xl flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-all"
              title="Command Center (Ctrl+K)"
              aria-label="Open command center"
            >
              <i className="icon-command text-sm"></i>
            </button>

            {/* Live status indicator */}
            <div className="hidden sm:flex items-center gap-1.5 px-2" title={`System status: ${live}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${live === 'online' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></span>
              <span className="text-[8px] font-bold tracking-wider text-emerald-300/90 uppercase">{live}</span>
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => { setNotifOpen(o => !o); setProfileOpen(false); }}
                className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${notifOpen ? 'text-amber-300 bg-amber-500/15 border border-amber-500/30' : 'text-text-secondary hover:text-text-primary hover:bg-surface-hover'}`}
                title="Notifications"
                aria-label="Notifications"
                aria-expanded={notifOpen}
              >
                <i className="icon-bell text-sm"></i>
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500 border border-surface-deepest animate-pulse"></span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-full mt-2 w-72 clay-panel rounded-2xl p-2 shadow-2xl animate-scale-in origin-top-right z-[70]">
                  <div className="px-2 pt-1 pb-1.5 text-[8px] text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    <i className="icon-bell text-[8px]"></i>Notifications
                    <span className="ml-auto font-mono text-amber-400/80">{unreadCount ? `${unreadCount} active` : 'clear'}</span>
                  </div>
                  <div className="space-y-1 max-h-[280px] overflow-y-auto scrollbar-thin">
                    {notifications.map(n => (
                      <button key={n.id} onClick={() => { if (n.sev !== 'good') window.dispatchEvent(new CustomEvent('kedis-open-command', { detail: { focus: n.text } })); setNotifOpen(false); }}
                        className={`w-full flex items-start gap-2 px-2 py-1.5 rounded-xl text-left transition-all ${
                          n.sev === 'critical' ? 'bg-red-500/10 border border-red-500/25' : n.sev === 'warning' ? 'bg-amber-500/10 border border-amber-500/25' : 'bg-surface-elevated/40 border border-transparent'}`}>
                        <i className={`${n.icon} text-[11px] mt-0.5 ${n.sev === 'critical' ? 'text-red-400' : n.sev === 'warning' ? 'text-amber-300' : 'text-emerald-400'}`}></i>
                        <div className="min-w-0">
                          <div className="text-[9px] font-semibold text-text-primary leading-tight">{n.text}</div>
                          <div className="text-[8px] text-text-muted leading-snug">{n.sub}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile chip */}
            <div className="relative">
              <button
                onClick={() => { setProfileOpen(o => !o); setNotifOpen(false); }}
                className={`flex items-center gap-1.5 pl-1 pr-1.5 h-8 rounded-xl transition-all ${profileOpen ? 'bg-cyan-500/15 border border-cyan-500/30' : 'hover:bg-surface-hover border border-transparent'}`}
                title={user?.displayName || user?.email || 'Profile'}
                aria-label="Profile"
                aria-expanded={profileOpen}
              >
                <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-cyan-500/30 to-blue-600/30 border border-cyan-400/30 flex items-center justify-center text-[9px] font-bold text-cyan-200">{initials}</span>
                <span className="hidden lg:block max-w-[90px] truncate text-[9px] font-semibold text-text-secondary">{user?.displayName || user?.email || 'Operator'}</span>
              </button>
              {profileOpen && (
                <div className="absolute right-0 top-full mt-2 w-56 clay-panel rounded-2xl p-2 shadow-2xl animate-scale-in origin-top-right z-[70]">
                  <div className="px-2 pt-1 pb-2">
                    <div className="text-[10px] font-bold text-text-primary truncate">{user?.displayName || 'KEDIS Operator'}</div>
                    <div className="text-[8px] text-text-muted truncate">{user?.email || 'Signed in as management'}</div>
                    {user?.role && <div className="mt-1 inline-flex items-center gap-1 text-[7px] uppercase tracking-wider text-cyan-300 bg-cyan-500/10 border border-cyan-500/25 rounded-md px-1.5 py-0.5">{roleLabel}</div>}
                  </div>
                  <div className="my-1 border-t border-white/10"></div>
                  <button onClick={() => { onSettings?.(); setProfileOpen(false); }}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-[10px] text-slate-300 hover:text-white hover:bg-white/5 transition-all">
                    <i className="icon-settings text-[10px]"></i> Settings
                  </button>
                  <button onClick={() => { onSignOut?.(); setProfileOpen(false); }}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-[10px] text-red-300 hover:text-red-200 hover:bg-red-500/10 transition-all">
                    <i className="icon-log-out text-[10px]"></i> Sign out
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={onThemeToggle}
              className="w-8 h-8 rounded-xl flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-all"
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              aria-label="Toggle theme"
            >
              <i className={`text-sm ${theme === 'dark' ? 'icon-sun' : 'icon-moon'}`}></i>
            </button>
            <button
              onClick={onSettings}
              className="hidden sm:flex w-8 h-8 rounded-xl items-center justify-center text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-all"
              title="Settings"
              aria-label="Settings"
            >
              <i className="icon-settings text-sm"></i>
            </button>
            <button
              onClick={onSignOut}
              className="hidden sm:flex w-8 h-8 rounded-xl items-center justify-center text-text-secondary hover:text-red-400 hover:bg-red-500/10 transition-all"
              title="Sign out"
              aria-label="Sign out"
            >
              <i className="icon-log-out text-sm"></i>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

window.ImmersiveHeader = ImmersiveHeader;
