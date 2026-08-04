/* KEDIS Intelligence Widgets — right-side floating stack.
 * AI Insights  — real signals from KEDISIntelligenceOperations.detectSignals(schools)
 * Performance  — score/ratio leaders & laggards (real data)
 * Infrastructure — health distribution + capacity gaps (real data)
 * Live Events  — operational events (real data, derived + recent inspections)
 * Every "View on Map" action flies the camera to the relevant location.
 */
const { useState, useEffect, useMemo, useCallback } = React;

const SEV = {
  critical: { color: 'text-red-400', dot: 'bg-red-400', border: 'border-red-500/30', bg: 'bg-red-500/10' },
  warning: { color: 'text-amber-300', dot: 'bg-amber-400', border: 'border-amber-500/30', bg: 'bg-amber-500/10' },
  good: { color: 'text-emerald-300', dot: 'bg-emerald-400', border: 'border-emerald-500/30', bg: 'bg-emerald-500/10' },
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

function PerformanceRow({ label, value, sub, tone = 'text-text-secondary' }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-surface-border-divider/60 last:border-0">
      <span className="text-[9px] text-text-tertiary uppercase tracking-wide truncate pr-2">{label}</span>
      <div className="text-right shrink-0">
        <div className={`text-[11px] font-bold ${tone}`}>{value}</div>
        {sub && <div className="text-[8px] text-text-muted">{sub}</div>}
      </div>
    </div>
  );
}

function AIInsights({ schools, onFly }) {
  const [signals, setSignals] = useState([]);
  useEffect(() => {
    try {
      const io = window.KEDISIntelligenceOperations;
      if (io?.detectSignals) {
        const s = io.detectSignals(schools || []);
        setSignals(Array.isArray(s) ? s.slice(0, 4) : []);
      }
    } catch {}
  }, [schools]);
  if (!signals.length) {
    return <div className="p-3 text-[9px] text-text-muted">No intelligence signals detected in current dataset.</div>;
  }
  return (
    <div className="p-2.5 space-y-2">
      {signals.map((sig, i) => <InsightCard key={sig.id || i} signal={sig} schools={schools} onFly={onFly} />)}
    </div>
  );
}

function Performance({ schools }) {
  const rows = useMemo(() => {
    const list = (schools || []).filter(s => s.score != null);
    const byScore = [...list].sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
    const byRatio = [...list].filter(s => Number(s.ratio) > 0).sort((a, b) => Number(b.ratio) - Number(a.ratio));
    const top = byScore[0];
    const low = byScore[byScore.length - 1];
    const pressure = byRatio[0];
    const avg = list.length ? Math.round(list.reduce((a, s) => a + Number(s.score || 0), 0) / list.length) : 0;
    return { top, low, pressure, avg };
  }, [schools]);
  if (!rows.top) return <div className="p-3 text-[9px] text-text-muted">No performance data available.</div>;
  return (
    <div className="p-2.5">
      <PerformanceRow label="Top Performer" value={rows.top?.score ? `${rows.top.score}%` : '—'} sub={rows.top?.name} tone="text-emerald-300" />
      <PerformanceRow label="Needs Attention" value={rows.low?.score ? `${rows.low.score}%` : '—'} sub={rows.low?.name} tone="text-red-400" />
      <PerformanceRow label="Staffing Pressure" value={rows.pressure?.ratio ? `${rows.pressure.ratio}:1` : '—'} sub={rows.pressure?.name} tone="text-amber-300" />
      <PerformanceRow label="County Average" value={`${rows.avg}%`} sub={`${schools?.length || 0} schools`} />
    </div>
  );
}

function Infrastructure({ schools }) {
  const stats = useMemo(() => {
    const list = schools || [];
    const healths = { good: 0, warning: 0, critical: 0 };
    list.forEach(s => { healths[s.health] = (healths[s.health] || 0) + 1; });
    const noTeachers = list.filter(s => Number(s.teachers || 0) === 0 && Number(s.students || 0) > 0).length;
    const capacitySchools = list.filter(s => Number(s.ratio || 0) >= 40).length;
    const total = Math.max(list.length, 1);
    return {
      healths, total,
      goodPct: Math.round((healths.good / total) * 100),
      warnPct: Math.round((healths.warning / total) * 100),
      critPct: Math.round((healths.critical / total) * 100),
      noTeachers, capacitySchools,
    };
  }, [schools]);
  return (
    <div className="p-2.5">
      <div className="flex h-1.5 rounded-full overflow-hidden bg-surface-elevated mb-2.5">
        <div className="bg-emerald-400 transition-all duration-700" style={{ width: `${stats.goodPct}%` }}></div>
        <div className="bg-amber-400 transition-all duration-700" style={{ width: `${stats.warnPct}%` }}></div>
        <div className="bg-red-400 transition-all duration-700" style={{ width: `${stats.critPct}%` }}></div>
      </div>
      <div className="grid grid-cols-3 gap-1.5 mb-2">
        {[['Good', stats.healths.good, 'text-emerald-300'], ['Fair', stats.healths.warning, 'text-amber-300'], ['Critical', stats.healths.critical, 'text-red-400']].map(([l, v, c]) => (
          <div key={l} className="clay-btn rounded-lg px-1.5 py-1.5 text-center">
            <div className={`text-[11px] font-bold ${c}`}>{v}</div>
            <div className="text-[7px] text-text-muted uppercase tracking-wider">{l}</div>
          </div>
        ))}
      </div>
      <PerformanceRow label="Data Gap (students, no teachers)" value={String(stats.noTeachers)} />
      <PerformanceRow label="Capacity Pressure (ratio ≥ 40)" value={String(stats.capacitySchools)} />
    </div>
  );
}

function LiveEvents({ schools, onFly }) {
  const events = useMemo(() => {
    const out = [];
    (schools || []).forEach(s => {
      if (s.health === 'critical') out.push({ id: `ev-${s.id}-c`, type: 'critical', icon: 'icon-triangle-alert', color: 'text-red-400', title: 'Critical health flag', school: s, text: `${s.name} is flagged critical` });
      if (Number(s.ratio) >= 40) out.push({ id: `ev-${s.id}-r`, type: 'staffing', icon: 'icon-users', color: 'text-amber-300', title: 'Staffing pressure', school: s, text: `${s.name} at ${s.ratio}:1 student-teacher ratio` });
      if (Number(s.score) < 50) out.push({ id: `ev-${s.id}-p`, type: 'performance', icon: 'icon-chart-column', color: 'text-orange-400', title: 'Performance risk', school: s, text: `${s.name} scores ${s.score}%` });
    });
    return out.slice(0, 8);
  }, [schools]);
  if (!events.length) return <div className="p-3 text-[9px] text-text-muted">No live operational events.</div>;
  return (
    <div className="p-2.5 space-y-1.5 max-h-[300px] overflow-y-auto kedis-scroll">
      {events.map(ev => (
        <button key={ev.id} onClick={() => onFly(ev.school)}
          className="w-full flex items-center gap-2.5 clay-btn rounded-xl px-2.5 py-2 text-left hover:border-cyan-500/25 transition-all">
          <i className={`${ev.icon} ${ev.color} text-xs shrink-0`}></i>
          <div className="flex-1 min-w-0">
            <div className="text-[9px] font-semibold text-text-primary truncate">{ev.title}</div>
            <div className="text-[8px] text-text-muted truncate">{ev.text}</div>
          </div>
          <i className="icon-chevron-right text-[9px] text-text-tertiary shrink-0"></i>
        </button>
      ))}
    </div>
  );
}

function IntelligenceWidgets({ schools, onSelectSchool, open }) {
  const onFly = useCallback(school => {
    onSelectSchool?.(school);
    flyToSchool(school);
  }, [onSelectSchool]);

  const [tab, setTab] = useState('ai');
  const tabs = [
    { key: 'ai', label: 'AI Insights', icon: 'icon-sparkles', color: 'text-cyan-400' },
    { key: 'perf', label: 'Performance', icon: 'icon-gauge', color: 'text-emerald-400' },
    { key: 'infra', label: 'Infrastructure', icon: 'icon-building-2', color: 'text-purple-400' },
    { key: 'events', label: 'Live Events', icon: 'icon-activity', color: 'text-amber-400' },
  ];
  if (!open) return null;
  return (
    <div>
      <div className="flex gap-1 px-2 pt-2">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[8px] font-semibold transition-all ${
              tab === t.key ? 'bg-blue-500/15 text-blue-300 border border-blue-500/25' : 'text-text-tertiary hover:text-text-secondary'
            }`}>
            <i className={`${t.icon} text-[9px] ${tab === t.key ? t.color : ''}`}></i>
            <span className="hidden sm:inline">{t.label}</span>
          </button>
        ))}
      </div>
      {tab === 'ai' && <AIInsights schools={schools} onFly={onFly} />}
      {tab === 'perf' && <Performance schools={schools} />}
      {tab === 'infra' && <Infrastructure schools={schools} />}
      {tab === 'events' && <LiveEvents schools={schools} onFly={onFly} />}
    </div>
  );
}

window.IntelligenceWidgets = IntelligenceWidgets;