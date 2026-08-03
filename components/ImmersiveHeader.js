/* KEDIS Immersive Header — floating glass bar over the 3D map */
const { useState, useEffect, useCallback } = React;

function ImmersiveHeader({ stats = {}, theme, onThemeToggle, onSignOut, onSettings, onToggleSidebar, sidebarOpen, locationStatus = 'idle', onLocationClick }) {
  const [time, setTime] = useState(() => new Date());
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const i = setInterval(() => { setTime(new Date()); setNow(Date.now()); }, 30000);
    return () => clearInterval(i);
  }, []);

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
              className="w-8 h-8 rounded-xl flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-all"
              title="Settings"
              aria-label="Settings"
            >
              <i className="icon-settings text-sm"></i>
            </button>
            <button
              onClick={onSignOut}
              className="w-8 h-8 rounded-xl flex items-center justify-center text-text-secondary hover:text-red-400 hover:bg-red-500/10 transition-all"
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
