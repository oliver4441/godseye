const { useState } = React;

const HEALTH_CONFIG = {
  good: { label: 'Good', text: 'text-status-good', bg: 'bg-status-good-bg', border: 'border-status-good-border', color: '#10B981' },
  warning: { label: 'Fair', text: 'text-status-warning', bg: 'bg-status-warning-bg', border: 'border-status-warning-border', color: '#F59E0B' },
  critical: { label: 'Critical', text: 'text-status-critical', bg: 'bg-status-critical-bg', border: 'border-status-critical-border', color: '#DC2626' }
};

const TABS = [
  { id: 'overview', label: 'Overview', icon: 'icon-info' },
  { id: 'staffing', label: 'Staffing', icon: 'icon-users' },
  { id: 'contact', label: 'Contact', icon: 'icon-phone' },
];

const SOURCE_STYLES = {
  'Census 2010': 'bg-slate-500/10 text-slate-400 border-slate-500/20',
  'MOE 2016': 'bg-amber-500/10 text-amber-300 border-amber-500/25',
  'OSM 2026': 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25',
};

function RightDrawer({ school, onClose }) {
  const [tab, setTab] = useState('overview');
  const [expanded, setExpanded] = useState(true);
  if (!school) return null;

  const hc = HEALTH_CONFIG[school.health] || HEALTH_CONFIG.warning;

  return (
    <div className={`
      w-full lg:w-80 bg-surface-base/95 lg:bg-surface-base/90 backdrop-blur-md
      border-t lg:border-l border-surface-border flex flex-col shrink-0
      overflow-y-auto
      fixed bottom-0 left-0 right-0 z-20 lg:relative
      shadow-elevation-lg lg:shadow-none
      transition-all duration-300 ease-out-expo
      ${expanded ? 'max-h-[65vh] lg:max-h-none' : 'max-h-[52px] lg:max-h-none'}
      rounded-t-3xl lg:rounded-none
       animate-slide-right
       pb-safe-bottom
     `}>
       {/* Mobile drag handle + header */}
       <div
          className="lg:hidden flex items-center justify-between p-3 border-b border-surface-border cursor-pointer"
          onClick={() => setExpanded(e => !e)}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex flex-col items-center gap-0.5 shrink-0">
              <div className="w-8 h-1 rounded-full bg-surface-hover"></div>
              <div className="w-5 h-1 rounded-full bg-surface-hover"></div>
            </div>
            <span className="text-xs text-text-tertiary font-medium truncate">{school.name}</span>
          </div>
          <button onClick={(e) => { e.stopPropagation(); onClose(); }} className="icon-btn shrink-0">
            <i className="icon-x text-base"></i>
          </button>
        </div>

        {/* Desktop header */}
        <div className="hidden lg:flex p-4 border-b border-surface-border items-center justify-between">
          <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
            <i className="icon-building-2 text-brand-blue text-sm"></i>
            School Details
          </h3>
          <button onClick={onClose} className="icon-btn"><i className="icon-x text-base"></i></button>
        </div>

        {/* School name + status row */}
        <div className="px-4 pt-4 pb-2 border-b border-surface-border">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-base font-bold text-text-primary mb-1 truncate">{school.name}</div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`inline-flex text-[10px] font-medium px-2 py-0.5 rounded-full ${hc.bg} ${hc.text} ${hc.border}`}>
                  <div className="w-1.5 h-1.5 rounded-full mr-1 mt-0.5 shrink-0" style={{ background: hc.color }}></div>
                  {hc.label} — {school.score}%
                </span>
                <span className="text-[10px] text-text-tertiary">{school.phase}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs — full width tap targets on mobile, icon + label */}
        <div className="flex border-b border-surface-border px-2 sm:px-4 overflow-x-auto scrollbar-none">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`flex flex-col items-center gap-1.5 px-3 py-2.5 min-w-[64px] text-[9px] sm:text-[10px] font-medium transition-colors touch-target ${
                tab === t.id
                  ? 'text-brand-blue border-b-2 border-brand-gold -mb-[1px]'
                  : 'text-text-tertiary hover:text-text-secondary'
              }`}>
              <i className={`${t.icon} text-sm`}></i>
              {t.label}
            </button>
          ))}
        </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 animate-fade-in">
        {tab === 'overview' && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div className="glass-panel p-3 text-center">
                <div className="text-lg font-bold text-text-primary font-mono">{school.capacity?.students || 0}</div>
                <div className="text-[10px] text-text-tertiary mt-0.5">Students</div>
              </div>
              <div className="glass-panel p-3 text-center">
                <div className="text-lg font-bold text-text-primary font-mono">{school.capacity?.teachers || 0}</div>
                <div className="text-[10px] text-text-tertiary mt-0.5">Teachers</div>
              </div>
            </div>
            <div className="glass-panel p-3">
              <div className="flex justify-between items-center">
                <span className="text-[10px] text-text-tertiary uppercase tracking-wider">Student:Teacher Ratio</span>
                <span className="text-sm font-bold text-text-primary font-mono">{school.capacity?.ratio || 'N/A'}</span>
              </div>
            </div>
            {school.constituency && (
              <div className="glass-panel p-3">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] text-text-tertiary uppercase tracking-wider">Constituency</span>
                  <span className="text-xs text-text-primary font-medium">{school.constituency}</span>
                </div>
              </div>
            )}
            {school.source && (
              <div className="glass-panel p-3">
                <div className="flex justify-between items-center gap-2">
                  <span className="text-[10px] text-text-tertiary uppercase tracking-wider">Data Source</span>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-medium ${SOURCE_STYLES[school.source] || 'bg-surface-hover text-text-tertiary border-surface-border'}`}>
                    <i className="icon-database text-[10px] mr-1"></i>
                    {school.source}
                  </span>
                </div>
              </div>
            )}
            <div className="glass-panel p-3">
              <div className="flex justify-between items-center">
                <span className="text-[10px] text-text-tertiary uppercase tracking-wider">Coordinates</span>
                <span className="text-[10px] text-text-secondary font-mono">{school.lat.toFixed(4)}, {school.lng.toFixed(4)}</span>
              </div>
            </div>
          </>
        )}

        {tab === 'staffing' && (
          <>
            <div className="glass-panel p-3">
              <div className="text-[10px] text-text-tertiary uppercase tracking-wider mb-2">Staff Distribution</div>
              <div className="space-y-2">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-text-tertiary">Teachers</span>
                    <span className="text-text-primary font-semibold">{school.capacity?.teachers || 0}</span>
                  </div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-text-tertiary">Students</span>
                    <span className="text-text-primary font-semibold">{school.capacity?.students || 0}</span>
                  </div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-text-tertiary">Ratio</span>
                    <span className={`font-semibold font-mono ${(school.capacity?.ratio || 0) > 40 ? 'text-status-critical' : (school.capacity?.ratio || 0) > 30 ? 'text-status-warning' : 'text-status-good'}`}>
                      {school.capacity?.ratio || 'N/A'}:1
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {tab === 'contact' && (
          <>
            {school.address && (
              <div className="glass-panel p-3">
                <span className="text-[10px] text-text-tertiary uppercase tracking-wider block mb-1">Address</span>
                <span className="text-xs text-text-primary">{school.address}</span>
              </div>
            )}
            {school.contact && (
              <div className="glass-panel p-3">
                <span className="text-[10px] text-text-tertiary uppercase tracking-wider block mb-1">Contact</span>
                <span className="text-xs text-text-primary">{school.contact}</span>
              </div>
            )}
            {!school.address && !school.contact && (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <i className="icon-phone-off text-2xl text-text-muted mb-2"></i>
                <p className="text-xs text-text-tertiary">No contact information available</p>
              </div>
            )}
          </>
        )}

        {/* Actions */}
        <div className="pt-2 space-y-2">
          <a href={`/school.html?id=${school.id}`}
            className="flex items-center justify-center gap-2 w-full px-4 py-2.5 bg-brand-blue hover:bg-brand-blue-deep text-white rounded-xl text-xs font-semibold transition-all shadow-glow-primary">
            <i className="icon-eye text-sm"></i>
            View Full Profile
          </a>
        </div>
      </div>
    </div>
  );
}
