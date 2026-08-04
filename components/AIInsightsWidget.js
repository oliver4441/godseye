/* KEDIS AI Insights Widget — left side floating panel with actionable intelligence.
 * Real signals from KEDISIntelligenceOperations.detectSignals(schools).
 * Context-aware: county / sub-county / school views.
 */
const { useState, useEffect, useMemo, useCallback } = React;

const SEV = {
  critical: { color: 'text-red-400', dot: 'bg-red-400', border: 'border-red-500/30', bg: 'bg-red-500/10', icon: 'icon-triangle-alert' },
  warning: { color: 'text-amber-300', dot: 'bg-amber-400', border: 'border-amber-500/30', bg: 'bg-amber-500/10', icon: 'icon-alert-triangle' },
  good: { color: 'text-emerald-300', dot: 'bg-emerald-400', border: 'border-emerald-500/30', bg: 'bg-emerald-500/10', icon: 'icon-check-circle' },
};

function flyToSchool(school) {
  const map = window.kedisMapController || window.godseyeMapController;
  if (map?.flyTo) map.flyTo({ lat: Number(school.lat), lng: Number(school.lng), zoom: 16, pitch: 60 });
  else window.dispatchEvent(new CustomEvent('kedis-select-school', { detail: { id: school.id } }));
}

function InsightCard({ signal, schools, onFly }) {
  const sev = SEV[signal.severity] || SEV.warning;
  const targets = (schools || []).filter(s => (signal.schoolIds || []).includes(String(s.id))).slice(0, 3);
  return (
    <div className={`clay-btn rounded-xl p-2.5 border ${sev.border} ${sev.bg} space-y-1.5 animate-fade-in`}>
      <div className="flex items-start gap-2">
        <span className={`w-1.5 h-1.5 rounded-full ${sev.dot} mt-1 shrink-0`}></span>
        <div className="flex-1 min-w-0">
          <div className={`text-[10px] font-bold ${sev.color} leading-tight`}>{signal.title}</div>
          <div className="text-[8px] text-text-muted mt-0.5">{signal.count} school{signal.count === 1 ? '' : 's'} · score {signal.score}</div>
        </div>
      </div>
      <p className="text-[8.5px] text-text-secondary leading-relaxed">{signal.reason}</p>
      {targets.length > 0 && (
        <div className="flex flex-wrap gap-1 pt-0.5">
          {targets.map(t => (
            <button key={t.id} onClick={() => onFly(t)}
              className="px-1.5 py-0.5 rounded-md bg-surface-elevated border border-surface-border-medium text-[8px] text-text-secondary hover:text-cyan-300 hover:border-cyan-500/30 transition-all">
              <i className="icon-map-pin text-[8px] mr-1"></i>{t.name}
            </button>
          ))}
        </div>
      )}
      {targets.length > 0 && (
        <button onClick={() => onFly(targets[0])}
          className="w-full py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/25 text-cyan-300 text-[8px] font-semibold hover:bg-cyan-500/20 transition-all">
          <i className="icon-crosshair text-[8px] mr-1"></i>View on Map
        </button>
      )}
    </div>
  );
}

function AIInsightsWidget({ schools, constituencies, context, onSelectSchool, onFocusCounty, onFocusSubcounty, onClearContext }) {
  const [signals, setSignals] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    try {
      const io = window.KEDISIntelligenceOperations;
      if (io?.detectSignals) {
        const scopedSchools = context?.level === 'subcounty'
          ? schools.filter(s => String(s.constituency || s.constituency_id) === String(context.id))
          : schools;
        const s = io.detectSignals(scopedSchools || []);
        setSignals(Array.isArray(s) ? s.slice(0, 6) : []);
      }
    } catch {}
    setLoading(false);
  }, [schools, context?.level, context?.id]);

  const onFly = useCallback(school => { onSelectSchool?.(school); flyToSchool(school); }, [onSelectSchool]);

  const scopedCount = context?.level === 'subcounty'
    ? schools.filter(s => String(s.constituency || s.constituency_id) === String(context.id)).length
    : schools.length;

  if (loading) return <div className="p-4 text-center text-[9px] text-text-muted animate-pulse">Analyzing intelligence…</div>;

  return (
    <FloatingWidget
      id="ai-insights"
      title={context?.level === 'school' ? 'School Intelligence' : context?.level === 'subcounty' ? `AI Insights · ${context.name}` : 'AI Insights'}
      icon="icon-sparkles"
      accent="text-cyan-400"
      zone="left"
      defaultSize={{ w: 340, h: 480 }}
    >
      <div className="p-2 space-y-2">
        {context?.level === 'county' && (
          <div className="px-1 py-1.5 text-[8px] text-text-muted uppercase tracking-wider flex items-center gap-1">
            <i className="icon-globe text-[8px] text-cyan-400"></i>
            County View · {schools.length} schools · {signals.filter(s => s.severity === 'critical').length} critical signals
          </div>
        )}
        {context?.level === 'subcounty' && (
          <div className="px-1 py-1.5 text-[8px] text-text-muted uppercase tracking-wider flex items-center gap-1">
            <i className="icon-map-pin text-[8px] text-blue-300"></i>
            {context.name} · {scopedCount} schools
          </div>
        )}
        {context?.level === 'school' && (
          <div className="px-1 py-1.5 text-[8px] text-text-muted uppercase tracking-wider flex items-center gap-1">
            <i className="icon-building-2 text-[8px] text-purple-400"></i>
            School Profile · {context.name}
          </div>
        )}

        {!signals.length ? (
          <div className="p-4 text-center text-[9px] text-text-muted">
            <i className="icon-check-circle text-emerald-400 text-[20px] mb-1 block"></i>
            No intelligence signals detected
          </div>
        ) : (
          <div className="space-y-2 max-h-[360px] overflow-y-auto scrollbar-thin">
            {signals.map((sig, i) => <InsightCard key={sig.id || i} signal={sig} schools={schools} onFly={onFly} />)}
          </div>
        )}

        <div className="pt-2 border-t border-surface-border-divider flex items-center gap-2 text-[8px] text-text-muted">
          <i className="icon-refresh-cw text-[9px]"></i>
          <span>Auto-refreshes on data change</span>
          <span className="ml-auto font-mono text-cyan-400/70">LIVE</span>
        </div>
      </div>
    </FloatingWidget>
  );
}

window.AIInsightsWidget = AIInsightsWidget;