/* KEDIS Floating Metrics — left-side glass panel with live KPIs */
const { useState, useMemo } = React;

function FloatingMetrics({ schools = [], nationalBenchmarkRatio = 25, onModeChange, mode }) {
  const [expanded, setExpanded] = useState(true);
  const metrics = useSchoolMetrics(schools);

  const healthPercent = useMemo(() => {
    const t = Math.max(metrics.total, 1);
    return {
      good: (metrics.good / t) * 100,
      warning: (metrics.warning / t) * 100,
      critical: (metrics.critical / t) * 100,
    };
  }, [metrics]);

  const kpiCards = [
    { label: 'Schools', value: metrics.total, icon: 'icon-building-2', color: 'text-blue-400', bg: 'bg-blue-500/10' },
    { label: 'Students', value: metrics.students.toLocaleString(), icon: 'icon-graduation-cap', color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { label: 'Teachers', value: metrics.teachers.toLocaleString(), icon: 'icon-users', color: 'text-purple-400', bg: 'bg-purple-500/10' },
    { label: 'Ratio', value: `${metrics.ratio}:1`, icon: 'icon-divide', color: metrics.ratio > 30 ? 'text-amber-400' : 'text-cyan-400', bg: metrics.ratio > 30 ? 'bg-amber-500/10' : 'bg-cyan-500/10', small: `National: ${nationalBenchmarkRatio}:1` },
    { label: 'Avg Score', value: `${metrics.avgScore}%`, icon: 'icon-chart-column', color: metrics.avgScore >= 75 ? 'text-emerald-400' : metrics.avgScore >= 50 ? 'text-amber-400' : 'text-red-400', bg: metrics.avgScore >= 75 ? 'bg-emerald-500/10' : metrics.avgScore >= 50 ? 'bg-amber-500/10' : 'bg-red-500/10' },
  ];

  return (
    <div className="hidden sm:block fixed left-3 sm:left-4 top-16 sm:top-20 z-[50] w-[240px] pointer-events-auto">
      <div className="glass-panel rounded-2xl shadow-2xl overflow-hidden transition-all duration-300"
           style={{ boxShadow: '0 8px 32px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.02)' }}>

        {/* Header */}
        <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-surface-border-divider">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse"></div>
            <span className="text-[9px] font-bold tracking-[0.18em] text-text-secondary uppercase">System Metrics</span>
          </div>
          <button
            onClick={() => setExpanded(e => !e)}
            className="w-5 h-5 rounded-md flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover transition-all"
            aria-label={expanded ? 'Collapse metrics' : 'Expand metrics'}
          >
            <i className={`icon-chevron-down text-[10px] transition-transform duration-200 ${expanded ? '' : 'rotate-180'}`}></i>
          </button>
        </div>

        {expanded && (
          <div className="p-2.5 space-y-1.5">
            {/* KPI Cards */}
            {kpiCards.map((kpi, i) => (
              <div key={kpi.label}
                   className={`flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/[0.02] hover:bg-white/[0.04] border border-white/[0.04] hover:border-white/[0.08] transition-all group animate-fade-in stagger-${i + 1}`}>
                <div className={`w-7 h-7 rounded-lg ${kpi.bg} flex items-center justify-center shrink-0`}>
                  <i className={`${kpi.icon} text-xs ${kpi.color}`}></i>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[9px] text-text-tertiary uppercase tracking-wider">{kpi.label}</div>
                  <div className={`text-sm font-bold ${kpi.color} leading-tight`}>{kpi.value}</div>
                  {kpi.small && <div className="text-[8px] text-text-muted">{kpi.small}</div>}
                </div>
              </div>
            ))}

            {/* Health Distribution */}
            <div className="mt-2 px-3 py-2.5 rounded-xl bg-surface-elevated border border-surface-border-divider">
              <div className="text-[9px] text-text-tertiary uppercase tracking-wider mb-2">Health Distribution</div>
              <div className="flex h-2 rounded-full overflow-hidden bg-surface-elevated mb-2">
                <div className="transition-all duration-700" style={{ width: `${healthPercent.good}%`, background: '#10B981' }}></div>
                <div className="transition-all duration-700" style={{ width: `${healthPercent.warning}%`, background: '#F59E0B' }}></div>
                <div className="transition-all duration-700" style={{ width: `${healthPercent.critical}%`, background: '#EF4444' }}></div>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-emerald-400"></div>
                  <span className="text-[9px] text-text-secondary">Good</span>
                  <span className="text-[9px] font-semibold text-emerald-300">{metrics.good}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-amber-400"></div>
                  <span className="text-[9px] text-text-secondary">Fair</span>
                  <span className="text-[9px] font-semibold text-amber-300">{metrics.warning}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-red-400"></div>
                  <span className="text-[9px] text-text-secondary">Critical</span>
                  <span className="text-[9px] font-semibold text-red-300">{metrics.critical}</span>
                </div>
              </div>
            </div>

            {/* Map Mode Quick Switch */}
            <div className="mt-1 px-2 py-2 rounded-xl bg-surface-elevated border border-surface-border-divider">
              <div className="text-[9px] text-text-tertiary uppercase tracking-wider mb-1.5 px-1">Visualization Layer</div>
              <div className="flex gap-1">
                {['health', 'risk', 'capacity', 'off'].map(m => (
                  <button key={m} onClick={() => onModeChange?.(m)}
                    className={`flex-1 py-1.5 rounded-lg text-[9px] font-semibold capitalize transition-all ${
                      mode === m
                        ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/20'
                        : 'text-slate-500 hover:text-white hover:bg-white/5'
                    }`}>
                    {m === 'off' ? 'None' : m}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

window.FloatingMetrics = FloatingMetrics;
