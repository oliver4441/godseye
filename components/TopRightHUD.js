/* KEDIS Top Right HUD — notifications, profile, settings, live status indicator. */
const { useState, useEffect, useCallback } = React;

function TopRightHUD({ theme, onThemeToggle, onSignOut, onSettings, user, locationStatus, onLocationClick, context }) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [sound, setSound] = useState(() => {
    try { return window.KEDISSounds ? window.KEDISSounds.enabled() : localStorage.getItem('kedis.sound.enabled') !== 'false'; } catch (_) { return true; }
  });
  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    try {
      if (window.KEDISSounds?.setEnabled) window.KEDISSounds.setEnabled(next);
      else localStorage.setItem('kedis.sound.enabled', String(next));
      if (next) try { window.KEDISSounds?.play?.('activate'); } catch (_) {}
    } catch (_) {}
  };
  const [notifications] = useState([
    { id: 1, type: 'critical', title: 'Infrastructure Alert', msg: '3 schools report water supply failure', time: '2m ago' },
    { id: 2, type: 'warning', title: 'Staffing Pressure', msg: 'Kipkelion East ratio exceeds 40:1', time: '15m ago' },
    { id: 3, type: 'info', title: 'Inspection Complete', msg: 'Kabianga Primary - routine passed', time: '1h ago' },
    { id: 4, type: 'success', title: 'New School Registered', msg: 'Cheptenye Secondary added to registry', time: '3h ago' },
  ]);

  const SEV_STYLE = {
    critical: { dot: 'bg-red-400', border: 'border-red-500/30', bg: 'bg-red-500/10', icon: 'icon-triangle-alert', color: 'text-red-400' },
    warning: { dot: 'bg-amber-400', border: 'border-amber-500/30', bg: 'bg-amber-500/10', icon: 'icon-alert-triangle', color: 'text-amber-300' },
    info: { dot: 'bg-blue-400', border: 'border-blue-500/30', bg: 'bg-blue-500/10', icon: 'icon-info', color: 'text-blue-300' },
    success: { dot: 'bg-emerald-400', border: 'border-emerald-500/30', bg: 'bg-emerald-500/10', icon: 'icon-check-circle', color: 'text-emerald-300' },
  };

  const unreadCount = notifications.filter(n => n.type === 'critical' || n.type === 'warning').length;

  /* Human labels for every geolocation state — no bare 'error' text. */
  const LOC_LABEL = {
    idle: 'Location off', locating: 'Locating…', enabled: 'Location live',
    denied: 'Location denied', timeout: 'Location timed out', unavailable: 'Location unavailable',
  };
  const LOC_DOT = {
    idle: 'bg-surface-border', locating: 'bg-amber-400 animate-pulse',
    enabled: 'bg-emerald-400 pulse-dot', denied: 'bg-red-400', timeout: 'bg-amber-400', unavailable: 'bg-red-400',
  };
  const LOC_ICON = {
    idle: 'icon-navigation', locating: 'icon-loader', enabled: 'icon-crosshair',
    denied: 'icon-lock', timeout: 'icon-alert-triangle', unavailable: 'icon-alert-triangle',
  };

  return (
    <div className="fixed top-4 right-4 z-[40] flex flex-col items-end gap-2 pointer-events-auto">
      {/* Live Status + Location */}
      <FloatingWidget
        id="live-status"
        title="Live"
        icon="icon-activity"
        accent="text-emerald-400"
        zone="topRight"
        defaultSize={{ w: 200, h: 140 }}
        minimized={false}
      >
        <div className="p-2 space-y-2">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${LOC_DOT[locationStatus] || 'bg-surface-border'}`}></span>
            <span className="text-[10px] font-medium text-text-secondary">{LOC_LABEL[locationStatus] || 'Location off'}</span>
          </div>
          <button onClick={onLocationClick}
            className="w-full clay-btn px-3 py-1.5 rounded-lg text-[9px] font-semibold flex items-center justify-center gap-1.5"
            title={locationStatus === 'enabled' ? 'Disable location' : 'Enable location'}>
            <i className={`${LOC_ICON[locationStatus] || 'icon-navigation'} text-[10px]`}></i>
            {locationStatus === 'enabled' ? 'Disable' : locationStatus === 'locating' ? 'Locating…' : locationStatus === 'denied' || locationStatus === 'unavailable' ? 'Retry location' : 'Enable'}
          </button>
          <div className="flex items-center gap-2 text-[8px] text-text-muted">
            <i className="icon-map-pin text-[8px]"></i>
            <span>{context?.name || 'Kericho County'}</span>
            {context?.level === 'school' && <span className="text-cyan-400">· School View</span>}
            {context?.level === 'subcounty' && <span className="text-blue-300">· Sub-County</span>}
          </div>
        </div>
      </FloatingWidget>

      {/* Notifications */}
      <FloatingWidget
        id="notifications"
        title={unreadCount > 0 ? `Alerts (${unreadCount})` : 'Alerts'}
        icon="icon-bell"
        accent={unreadCount > 0 ? 'text-red-400' : 'text-cyan-400'}
        zone="topRight"
        defaultSize={{ w: 340, h: 380 }}
        minimized={!notifOpen}
        onHide={() => setNotifOpen(false)}
      >
        <div className="p-2 space-y-1.5 max-h-[300px] overflow-y-auto scrollbar-thin">
          {notifications.map(n => {
            const s = SEV_STYLE[n.type];
            return (
              <button key={n.id} className={`w-full clay-btn p-2.5 rounded-xl ${s.border} ${s.bg} text-left hover:border-cyan-500/25 transition-all`}>
                <div className="flex items-start gap-2">
                  <i className={`${s.icon} ${s.color} text-[11px] mt-0.5 shrink-0`}></i>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] font-bold text-text-primary">{n.title}</span>
                      <span className="text-[7px] text-text-muted">{n.time}</span>
                    </div>
                    <div className="text-[8.5px] text-text-secondary mt-0.5 truncate">{n.msg}</div>
                  </div>
                </div>
              </button>
            );
          })}
          {!notifications.length && <div className="p-4 text-center text-[9px] text-text-muted">No notifications</div>}
        </div>
      </FloatingWidget>

      {/* User Profile */}
      <FloatingWidget
        id="user-profile"
        title="Profile"
        icon="icon-user"
        accent="text-purple-400"
        zone="topRight"
        defaultSize={{ w: 260, h: 280 }}
        minimized={!profileOpen}
        onHide={() => setProfileOpen(false)}
      >
        <div className="p-2 space-y-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center text-white font-bold text-sm">
              {user?.name?.charAt(0) || 'A'}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[11px] font-bold text-text-primary truncate">{user?.name || 'Administrator'}</div>
              <div className="text-[8px] text-text-tertiary truncate">{user?.email || 'admin@gov.ke'}</div>
              <div className="text-[7px] text-cyan-400 mt-0.5 uppercase tracking-wider">Management Role</div>
            </div>
          </div>
          <div className="border-t border-surface-border-divider pt-2 space-y-1.5">
            {[
              { label: 'Theme', icon: 'icon-sun', action: onThemeToggle, badge: theme },
              { label: 'Sound', icon: sound ? 'icon-volume-2' : 'icon-volume-x', action: toggleSound, badge: sound ? 'On' : 'Off' },
              { label: 'Settings', icon: 'icon-settings', action: onSettings, close: true },
              { label: 'Sign Out', icon: 'icon-log-out', action: onSignOut, danger: true },
            ].map((item, i) => (
              <button key={i} onClick={() => { item.action?.(); if (item.close) setProfileOpen(false); }}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[9px] font-medium transition-all ${item.danger ? 'text-red-300 hover:bg-red-500/10' : 'text-text-secondary hover:text-text-primary hover:bg-surface-elevated/50'}`}>
                <i className={`${item.icon} text-[11px] ${item.danger ? 'text-red-400' : 'text-text-tertiary'}`}></i>
                <span className="flex-1">{item.label}</span>
                {item.badge && <span className="text-[7px] px-1.5 py-0.5 rounded-full bg-surface-elevated border border-surface-border-medium text-text-tertiary">{item.badge}</span>}
              </button>
            ))}
          </div>
        </div>
      </FloatingWidget>
    </div>
  );
}

window.TopRightHUD = TopRightHUD;