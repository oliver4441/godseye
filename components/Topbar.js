const { useState, useEffect, useRef, useCallback } = React;
const VN = { home:'Dashboard', map:'School Map', schools:'School Directory', analytics:'Insights & Charts', crm:'Contacts & Partners', hr:'Staff & Teachers', inspections:'Inspections', reports:'Reports', alerts:'Alerts', spatial_view:'School Map', directory:'School Directory', human_resources:'Staff & Teachers', user_management:'Users & Access' };
const VIEW_DESC = {
  spatial_view: 'Every school in Kericho County on one map — tap a pin to open its profile.',
  directory: 'Search and browse all 1,608 schools. Click a row to see full details.',
  analytics: 'Charts and trends that make the county’s education data easy to read.',
  crm: 'School contacts and partners, organised as a simple directory.',
  human_resources: 'Teacher numbers and staffing levels per school.',
  inspections: 'School visits, facility checks and compliance records.',
  reports: 'Build, view and export official reports as CSV or PDF.',
  alerts: 'Schools flagged for urgent attention — see what needs your help.',
  user_management: 'Add or manage the people who can sign in to KEDIS.',
};

function Topbar({ view, stats = {}, onMenu, onSearch, onThemeToggle, theme, fetchedAt, vintage, onSettings, onSignOut, onNotifications, kpiCollapsed, onToggleKPI }) {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [mobileSearch, setMobileSearch] = useState(false);
  const [, tick] = useState(0);
  const ref = useRef(null);
  // Use server-provided fetchedAt when available so "last updated" reflects API freshness
  const t0 = useRef(fetchedAt ? new Date(fetchedAt).getTime() : Date.now());
  const critical = stats.critical || 0;
  const secs = Math.floor((Date.now() - t0.current) / 1000);
  const ago = secs < 5 ? 'just now' : secs < 60 ? `${secs}s ago` : `${Math.floor(secs / 60)}m ago`;

  useEffect(() => {
    const i = setInterval(() => tick(n => n + 1), 30000);
    return () => clearInterval(i);
  }, []);

  useEffect(() => {
    if (!open) return;
    const h = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    addEventListener('mousedown', h);
    return () => removeEventListener('mousedown', h);
  }, [open]);

  const hSearch = useCallback(e => { const v = e.target.value; setSearch(v); onSearch?.(v); }, [onSearch]);
  const clearSearch = useCallback(() => { setSearch(''); onSearch?.(''); }, [onSearch]);

  return (
    <header className="relative h-14 bg-surface-base/80 backdrop-blur-md border-b border-surface-border flex items-center justify-between px-2.5 lg:px-5 shrink-0 gap-2 sm:gap-3">
      <div className="flex items-center gap-2 min-w-0">
        <button onClick={onMenu} className="lg:hidden icon-btn" aria-label="Menu"><i className="icon-menu text-lg"></i></button>
        {/* Mobile search toggle */}
        <button onClick={() => setMobileSearch(s => !s)} className="sm:hidden icon-btn" aria-label="Search schools" aria-expanded={mobileSearch}><i className="icon-search text-lg"></i></button>
        <span className="w-2 h-2 rounded-full bg-status-good pulse-dot shrink-0 hidden lg:block"></span>
        <span className="hidden lg:inline text-[11px] text-text-tertiary whitespace-nowrap">System Online &mdash; last updated {ago}</span>
        {vintage && (
          <span
            title={`Data: ${vintage.baseSource} · ${vintage.mergedSchools} newer-source schools merged (${(vintage.mergedSources || []).join(', ')}) · refreshed ${vintage.lastRefresh}`}
            className="hidden xl:inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-surface-hover/50 border border-surface-border text-[10px] text-text-tertiary whitespace-nowrap cursor-help transition-colors hover:text-text-secondary hover:border-brand-blue/30">
            <i className="icon-database text-[10px] text-brand-gold"></i>
            <span>Census {vintage.baseCensusYear} · {vintage.totalSchools} schools</span>
          </span>
        )}
        <i className="icon-chevron-right text-text-muted text-[10px] shrink-0"></i>
        <div className="min-w-0">
          <span className="block text-sm text-text-primary font-medium truncate max-w-[130px] sm:max-w-[200px]">{VN[view] || view}</span>
          <span className="hidden xl:block text-[10px] text-text-tertiary truncate max-w-[340px]">{VIEW_DESC[view] || ''}</span>
        </div>
      </div>

      <div className="relative flex-1 max-w-xs hidden sm:block">
        <i className="icon-search absolute left-2.5 top-1/2 -translate-y-1/2 text-text-tertiary text-sm pointer-events-none"></i>
        <input value={search} onChange={hSearch} placeholder="Search schools..." className="w-full h-9 pl-8 pr-8 bg-surface-hover/60 border border-surface-border-medium rounded-lg text-sm text-text-primary placeholder-text-tertiary focus:outline-none focus:border-brand-blue/50 focus:ring-1 focus:ring-brand-blue/20 transition-all" />
        {search && <button onClick={clearSearch} className="absolute right-2 top-1/2 -translate-y-1/2 text-text-tertiary hover:text-text-secondary transition-colors"><i className="icon-x text-sm"></i></button>}
      </div>

       <div className="flex items-center gap-1">
         {/* Theme toggle */}
         <button onClick={onThemeToggle} className="icon-btn" aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}>
           <i className={`${theme === 'dark' ? 'icon-sun' : 'icon-moon'} text-lg transition-transform duration-300 ${theme === 'dark' ? 'rotate-0' : 'rotate-180'}`}></i>
         </button>

         {/* KPI toggle — mobile only */}
         <button onClick={onToggleKPI} className="icon-btn lg:hidden" aria-label={kpiCollapsed ? 'Show stats' : 'Hide stats'} title={kpiCollapsed ? 'Show stats' : 'Hide stats'}>
           <i className={`text-lg transition-transform duration-200 ${kpiCollapsed ? 'icon-chevron-up' : 'icon-chevron-down'}`}></i>
         </button>

         <button onClick={onNotifications} className="icon-btn relative" aria-label="Notifications" title="View alerts">
           <i className="icon-bell text-lg"></i>
           {critical > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 flex items-center justify-center text-[10px] font-bold text-white bg-status-critical rounded-full px-1 animate-scale-in">{critical > 99 ? '99+' : critical}</span>}
         </button>

         <div className="relative" ref={ref}>
           <button onClick={() => setOpen(o => !o)} className="icon-btn flex items-center gap-1" aria-label="User menu">
             <div className="w-7 h-7 rounded-full bg-gradient-to-br from-brand-gold to-brand-gold-dark flex items-center justify-center text-surface-deepest text-[11px] font-bold ring-2 ring-brand-gold/30 shrink-0">A</div>
             <i className={`icon-chevron-down text-[10px] text-text-tertiary transition-transform duration-200 ${open ? 'rotate-180' : ''}`}></i>
           </button>

           {open && <div className="absolute right-0 top-full mt-2 w-52 sm:w-48 glass-panel py-1.5 shadow-elevation-lg z-50 animate-scale-in">
             <button onClick={() => { setOpen(false); onSettings?.(); }} className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-text-primary hover:bg-surface-hover transition-colors"><i className="icon-user text-sm text-text-tertiary"></i> Profile</button>
             <button onClick={() => { setOpen(false); onSettings?.(); }} className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-text-primary hover:bg-surface-hover transition-colors"><i className="icon-settings text-sm text-text-tertiary"></i> Settings</button>
             {typeof window !== 'undefined' && typeof window.kedisInstallReady === 'function' && window.kedisInstallReady() && (
               <button onClick={async () => { setOpen(false); if (window.kedisPromptInstall) await window.kedisPromptInstall(); }}
                 className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-text-primary hover:bg-surface-hover transition-colors">
                 <i className="icon-download text-sm text-text-tertiary"></i> Install App
               </button>
             )}
             <div className="border-t border-surface-border my-1"></div>
             <button onClick={onSignOut} className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-text-tertiary hover:text-status-critical hover:bg-status-critical-bg transition-colors"><i className="icon-log-out text-sm"></i> Sign Out</button>
           </div>}
        </div>
      </div>

      {/* Mobile search bar — slides under the header on small screens */}
      {mobileSearch && (
        <div className="absolute left-0 right-0 top-full z-50 px-3 py-2.5 bg-surface-base/95 backdrop-blur-md border-b border-surface-border sm:hidden animate-slide-down">
          <div className="relative">
            <i className="icon-search absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary text-sm pointer-events-none"></i>
            <input autoFocus value={search} onChange={hSearch} placeholder="Search schools..." className="w-full h-10 pl-9 pr-9 bg-surface-hover/60 border border-surface-border-medium rounded-lg text-sm text-text-primary placeholder-text-tertiary focus:outline-none focus:border-brand-blue/50 focus:ring-1 focus:ring-brand-blue/20 transition-all" />
            {search && <button onClick={clearSearch} className="absolute right-3 top-1/2 -translate-y-1/2 text-text-tertiary hover:text-text-secondary transition-colors"><i className="icon-x text-sm"></i></button>}
          </div>
        </div>
      )}
    </header>
  );
}
