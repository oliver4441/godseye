/* KEDIS Activity Feed — right-side glass panel with alerts and AI insights */
const { useState, useMemo } = React;

function ActivityFeed({ schools = [], onSelectSchool, minimized = false }) {
  const [expanded, setExpanded] = useState(!minimized);
  const [filter, setFilter] = useState('all');
  const feed = useActivityFeed(schools);

  /* VIA manage_widgets minimize/maximize drive this panel's collapsed state */
  React.useEffect(() => setExpanded(!minimized), [minimized]);

  const filtered = useMemo(() => {
    if (filter === 'all') return feed;
    return feed.filter(f => f.type === filter);
  }, [feed, filter]);

  const typeColors = {
    critical: { dot: 'bg-red-400', text: 'text-red-300', bg: 'bg-red-500/10', border: 'border-red-500/20' },
    warning: { dot: 'bg-amber-400', text: 'text-amber-300', bg: 'bg-amber-500/10', border: 'border-amber-500/20' },
    info: { dot: 'bg-blue-400', text: 'text-blue-300', bg: 'bg-blue-500/10', border: 'border-blue-500/20' },
    success: { dot: 'bg-emerald-400', text: 'text-emerald-300', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' },
  };

  const counts = useMemo(() => ({
    all: feed.length,
    critical: feed.filter(f => f.type === 'critical').length,
    warning: feed.filter(f => f.type === 'warning').length,
    info: feed.filter(f => f.type === 'info').length,
    success: feed.filter(f => f.type === 'success').length,
  }), [feed]);

  return (
    <div className="hidden sm:block fixed right-3 sm:right-4 top-16 sm:top-20 z-[50] w-[260px] sm:w-[280px] pointer-events-auto">
      <div className="clay-panel overflow-hidden transition-all duration-300">

        {/* Header */}
        <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-surface-border-divider">
          <div className="flex items-center gap-2">
            <div className={`w-1.5 h-1.5 rounded-full ${counts.critical > 0 ? 'bg-red-400 animate-pulse' : 'bg-emerald-400'}`}></div>
            <span className="text-[9px] font-bold tracking-[0.18em] text-text-secondary uppercase">Intelligence Feed</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-[9px] text-text-tertiary font-mono">{counts.all}</span>
            <button
              onClick={() => setExpanded(e => !e)}
              className="w-5 h-5 rounded-md flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover transition-all"
              aria-label={expanded ? 'Collapse feed' : 'Expand feed'}
            >
              <i className={`icon-chevron-down text-[10px] transition-transform duration-200 ${expanded ? '' : 'rotate-180'}`}></i>
            </button>
          </div>
        </div>

        {expanded && (
          <>
            {/* Filter Tabs */}
            <div className="flex items-center gap-1 px-2.5 py-2 border-b border-surface-border-divider overflow-x-auto">
              {[
                { key: 'all', label: 'All' },
                { key: 'critical', label: 'Critical' },
                { key: 'warning', label: 'Warnings' },
                { key: 'success', label: 'Top' },
              ].map(tab => (
                <button key={tab.key} onClick={() => setFilter(tab.key)}
                  className={`clay-btn px-2 py-1 rounded-lg text-[9px] font-semibold whitespace-nowrap transition-all ${
                    filter === tab.key
                      ? 'clay-btn-active bg-blue-500/20 text-blue-300 border border-blue-500/30'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}>
                  {tab.label}
                  {counts[tab.key] > 0 && (
                    <span className="ml-1 text-[8px] opacity-60">{counts[tab.key]}</span>
                  )}
                </button>
              ))}
            </div>

            {/* Feed Items */}
            <div className="max-h-[340px] overflow-y-auto p-2 space-y-1 scrollbar-thin">
              {filtered.length === 0 ? (
                <div className="py-6 text-center text-[10px] text-text-muted">No alerts in this category</div>
              ) : (
                filtered.slice(0, 12).map((item, i) => {
                  const tc = typeColors[item.type] || typeColors.info;
                  return (
                    <button
                      key={item.id}
                      onClick={() => item.schoolId && onSelectSchool?.(schools.find(s => String(s.id) === String(item.schoolId)))}
                      className={`w-full text-left px-3 py-2 rounded-xl ${tc.bg} border ${tc.border} hover:bg-white/[0.04] transition-all group animate-fade-in`}
                      style={{ animationDelay: `${i * 30}ms` }}
                    >
                      <div className="flex items-start gap-2">
                        <div className={`w-1.5 h-1.5 rounded-full ${tc.dot} mt-1.5 shrink-0`}></div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className={`text-[10px] font-semibold ${tc.text} truncate`}>{item.title}</span>
                            <span className="text-[8px] text-text-muted shrink-0">{item.time}</span>
                          </div>
                          <div className="text-[9px] text-text-tertiary truncate">{item.message}</div>
                          {item.constituency && (
                            <div className="text-[8px] text-text-muted mt-0.5">{item.constituency}</div>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

window.ActivityFeed = ActivityFeed;
