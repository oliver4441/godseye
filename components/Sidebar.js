const { useState, useEffect, useRef, useCallback } = React;

// Plain-language navigation — grouped so a non-technical user can find things fast.
// Each item: id (view), icon, label, plain description shown under the label.
const NAV = [
  { id:'spatial_view', icon:'icon-globe', label:'School Map', desc:'See every school on a map of Kericho County', group:'Explore' },
  { id:'directory', icon:'icon-building-2', label:'School Directory', desc:'Search and browse all 1,608 schools', group:'Explore' },
  { id:'analytics', icon:'icon-chart-column-increasing', label:'Insights & Charts', desc:'Trends, scores and comparisons across the county', group:'Analyse' },
  { id:'reports', icon:'icon-file-text', label:'Reports', desc:'Build and export official reports', group:'Analyse' },
  { id:'inspections', icon:'icon-clipboard-check', label:'Inspections', desc:'School visits and facility checks', group:'Operate' },
  { id:'alerts', icon:'icon-bell', label:'Alerts', desc:'Schools that need attention right now', group:'Operate' },
  { id:'crm', icon:'icon-users', label:'Contacts & Partners', desc:'School contacts and partner directory', group:'Operate' },
  { id:'human_resources', icon:'icon-user-check', label:'Staff & Teachers', desc:'Teacher deployment and staffing levels', group:'Operate' },
  { id:'user_management', icon:'icon-shield', label:'Users & Access', desc:'Manage who can sign in', group:'Administration' },
];

const NAV_GROUPS = ['Explore', 'Analyse', 'Operate', 'Administration'];
const VIEW_DESC = Object.fromEntries(NAV.map(n => [n.id, n.desc]));

function Sidebar({ active, onNav, onSignOut, userRole, collapsed, onToggleCollapsed }) {
  const [open, setOpen] = useState(false);
  const [focusIdx, setFocusIdx] = useState(-1);
  const listRef = useRef(null);
  const isMgmt = userRole !== 'field_agent';
  const isCollapsed = !!collapsed;

  useEffect(() => {
    if (!open) return;
    const idx = Math.max(0, NAV.findIndex(n => n.id === active));
    setFocusIdx(idx);
    setTimeout(() => {
      const btns = listRef.current?.querySelectorAll('[role="menuitem"]');
      btns?.[idx]?.focus();
    }, 50);
  }, [open, active]);

  const handleKey = useCallback(e => {
    if (!['ArrowDown','ArrowUp','Enter','Escape'].includes(e.key)) return;
    e.preventDefault();
    if (e.key === 'Escape') { setOpen(false); return; }
    if (e.key === 'Enter' && focusIdx >= 0) { onNav(NAV[focusIdx].id); setOpen(false); return; }
    setFocusIdx(p => {
      const n = Math.max(0, Math.min(NAV.length - 1, p + (e.key === 'ArrowDown' ? 1 : -1)));
      const btns = listRef.current?.querySelectorAll('[role="menuitem"]');
      btns?.[n]?.focus();
      return n;
    });
  }, [focusIdx, onNav]);

  return (
    <>
      {/* Mobile hamburger */}
      <button
        onClick={() => setOpen(true)}
        className="lg:hidden fixed top-3.5 left-2.5 z-50 w-9 h-9 bg-surface-base border border-surface-border rounded-lg flex items-center justify-center text-text-tertiary hover:text-text-primary shadow-lg hover:bg-surface-hover transition-all duration-fast"
        aria-label="Open sidebar"
      >
        <i className="icon-menu text-lg"></i>
      </button>

      {/* Mobile backdrop */}
      {open && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed lg:sticky top-0 left-0 h-full
          ${isCollapsed ? 'w-64 lg:w-16 min-w-[16rem] lg:min-w-[4rem]' : 'w-64 min-w-[16rem]'}
          bg-surface-base/95 backdrop-blur-md border-r border-surface-border
          flex flex-col z-50 lg:z-auto
          transition-all duration-300 ease-out-expo
          shadow-2xl lg:shadow-none
          ${open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
        role="navigation"
        aria-label="KEDIS navigation"
      >
        {/* Mobile close */}
        <button
          onClick={() => setOpen(false)}
          className="lg:hidden absolute top-4 right-4 z-10 w-7 h-7 flex items-center justify-center text-text-tertiary hover:text-text-primary rounded hover:bg-surface-hover transition-colors"
          aria-label="Close menu"
        >
          <i className="icon-x text-sm"></i>
        </button>

        {/* Brand — gold accent for Kericho */}
        <div className={`flex items-center gap-3 border-b border-surface-border shrink-0 ${isCollapsed ? 'px-5 lg:px-2 pt-6 lg:pt-5 pb-4' : 'px-5 pt-6 pb-4'}`}>
          <div className="w-9 h-9 rounded-lg overflow-hidden flex items-center justify-center shrink-0" style={{ boxShadow: '0 0 12px rgba(212,168,83,0.2)' }}>
            <img src="/assets/kericho-coat-of-arms.png" alt="Kericho County" className="w-full h-full object-contain" />
          </div>
          <div className={isCollapsed ? 'lg:hidden' : ''}>
            <h1 className="text-base font-bold text-text-primary tracking-tight">KEDIS</h1>
            <p className="text-[9px] text-text-tertiary uppercase tracking-widest leading-tight">Kericho County</p>
          </div>
        </div>

        {/* Navigation */}
        <nav
          ref={listRef}
          className="flex-1 overflow-y-auto py-3 px-2 scrollbar-thin"
          onKeyDown={handleKey}
          role="menu"
        >
          {NAV_GROUPS.map(group => {
            const items = NAV.filter(n => n.group === group);
            return (
              <div key={group} className="mb-2">
                <div className={`px-3 pt-1.5 pb-1 text-[9px] font-bold uppercase tracking-widest text-text-muted ${isCollapsed ? 'lg:hidden' : ''}`}>{group}</div>
                <div className="space-y-0.5">
                  {items.map((n, j) => {
                    const i = NAV.indexOf(n);
                    return (
                      <button
                        key={n.id}
                        onClick={() => { onNav(n.id); setOpen(false); }}
                        onMouseEnter={() => setFocusIdx(i)}
                        role="menuitem"
                        tabIndex={-1}
                        aria-current={active === n.id ? 'page' : undefined}
                        title={isCollapsed ? n.label : `${n.label} — ${n.desc}`}
                        className={`
                          w-full flex items-start gap-3 ${isCollapsed ? 'px-3 lg:px-2 lg:justify-center lg:items-center' : 'px-3'} py-2.5 text-sm font-medium rounded-lg
                          border-l-2 outline-none transition-all duration-150
                          ${active === n.id
                            ? 'border-brand-gold bg-brand-gold/10 text-text-primary shadow-glow-gold'
                            : 'border-transparent text-text-secondary hover:text-text-primary hover:bg-surface-hover'}
                          ${focusIdx === i ? 'ring-1 ring-brand-gold/30' : ''}
                        `}
                      >
                        <i className={`${n.icon} text-base shrink-0 mt-0.5 ${isCollapsed ? 'lg:mt-0' : ''} ${active === n.id ? 'text-brand-gold' : ''}`}></i>
                        <span className={`flex-1 min-w-0 text-left ${isCollapsed ? 'lg:hidden' : ''}`}>
                          <span className="block truncate">{n.label}</span>
                          <span className="block text-[10px] font-normal text-text-tertiary truncate mt-0.5">{n.desc}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* User area */}
        <div className={`border-t border-surface-border py-4 shrink-0 space-y-3 ${isCollapsed ? 'px-4 lg:px-2' : 'px-4'}`}>
          <div className={`flex items-center gap-3 ${isCollapsed ? 'lg:justify-center' : ''}`}>
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-brand-gold to-brand-gold-dark flex items-center justify-center text-surface-deepest text-xs font-bold ring-2 ring-brand-gold/30 shrink-0">
              A
            </div>
            <div className={`flex-1 min-w-0 ${isCollapsed ? 'lg:hidden' : ''}`}>
              <p className="text-sm text-text-primary font-medium truncate">Administrator</p>
              <span className={`inline-block mt-0.5 text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ring-1 ${
                isMgmt
                  ? 'bg-brand-gold/10 text-brand-gold ring-brand-gold/20'
                  : 'bg-status-good/10 text-status-good ring-status-good/20'
              }`}>
                {isMgmt ? 'Management' : 'Field Agent'}
              </span>
            </div>
          </div>
          <button
            onClick={onSignOut}
            title={isCollapsed ? 'Sign out' : undefined}
            className={`w-full flex items-center gap-2.5 py-2.5 text-sm text-text-tertiary hover:text-status-critical hover:bg-status-critical-bg rounded-lg transition-colors ${isCollapsed ? 'px-3 lg:px-0 lg:justify-center' : 'px-3'}`}
          >
            <i className="icon-log-out text-sm shrink-0"></i>
            <span className={`font-medium ${isCollapsed ? 'lg:hidden' : 'inline'}`}>Sign out</span>
          </button>

          {/* Collapse toggle — desktop only */}
          <button
            onClick={onToggleCollapsed}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`hidden lg:flex w-full items-center gap-2.5 py-2.5 text-sm text-text-tertiary hover:text-text-primary hover:bg-surface-hover rounded-lg transition-colors ${isCollapsed ? 'px-3 lg:px-0 lg:justify-center' : 'px-3'}`}
          >
            <i className={`icon-chevron-left text-sm shrink-0 transition-transform duration-300 ${isCollapsed ? 'rotate-180' : ''}`}></i>
            <span className={`font-medium ${isCollapsed ? 'lg:hidden' : 'inline'}`}>Collapse</span>
          </button>
        </div>
      </aside>
    </>
  );
}
