/* KEDIS Intelligence Widgets — right-side floating stack.
 * AI Insights  — real signals from KEDISIntelligenceOperations.detectSignals(schools)
 * Performance  — score/ratio leaders & laggards (real data)
 * Infrastructure — health distribution + capacity gaps (real data)
 * Live Events  — operational events (real data, derived + recent inspections)
 * Weather      — real Open-Meteo conditions for the visible focus area
 * Context-aware: the stack adapts to county / sub-county / school views.
 * Every "View on Map" action flies the camera to the relevant location.
 */
const { useState, useEffect, useMemo, useCallback } = React;

const SEV = {
  critical: { color: 'text-red-400', dot: 'bg-red-400', border: 'border-red-500/30', bg: 'bg-red-500/10' },
  warning: { color: 'text-amber-300', dot: 'bg-amber-400', border: 'border-amber-500/30', bg: 'bg-amber-500/10' },
  good: { color: 'text-emerald-300', dot: 'bg-emerald-400', border: 'border-emerald-500/30', bg: 'bg-emerald-500/10' },
};

const mapCtl = () => window.kedisMapController || window.godseyeMapController;

function flyToSchool(school) {
  const map = mapCtl();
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

function PerformanceRow({ label, value, sub, tone = 'text-text-secondary', onClick, icon }) {
  const inner = (
    <>
      <span className="text-[9px] text-text-tertiary uppercase tracking-wide truncate pr-2 flex items-center gap-1">
        {icon && <i className={`${icon} text-[8px]`}></i>}{label}
      </span>
      <div className="text-right shrink-0">
        <div className={`text-[11px] font-bold ${tone}`}>{value}</div>
        {sub && <div className="text-[8px] text-text-muted truncate max-w-[140px]">{sub}</div>}
      </div>
    </>
  );
  if (!onClick) return <div className="flex items-center justify-between py-1.5 border-b border-surface-border-divider/60 last:border-0">{inner}</div>;
  return (
    <button onClick={onClick} className="w-full flex items-center justify-between py-1.5 border-b border-surface-border-divider/60 last:border-0 hover:bg-surface-elevated/60 rounded-md px-1 transition-all text-left">
      {inner}
      <i className="icon-crosshair text-[8px] text-cyan-400/70 shrink-0 ml-1"></i>
    </button>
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

function Performance({ schools, onFly }) {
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
      <PerformanceRow label="Top Performer" value={rows.top?.score ? `${rows.top.score}%` : '—'} sub={rows.top?.name} tone="text-emerald-300" onClick={rows.top ? () => onFly(rows.top) : undefined} icon="icon-trophy" />
      <PerformanceRow label="Needs Attention" value={rows.low?.score ? `${rows.low.score}%` : '—'} sub={rows.low?.name} tone="text-red-400" onClick={rows.low ? () => onFly(rows.low) : undefined} icon="icon-triangle-alert" />
      <PerformanceRow label="Staffing Pressure" value={rows.pressure?.ratio ? `${rows.pressure.ratio}:1` : '—'} sub={rows.pressure?.name} tone="text-amber-300" onClick={rows.pressure ? () => onFly(rows.pressure) : undefined} icon="icon-users" />
      <PerformanceRow label="County Average" value={`${rows.avg}%`} sub={`${schools?.length || 0} schools`} />
    </div>
  );
}

function Infrastructure({ schools, onFly }) {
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
    <div className="p-2.5 space-y-1.5 max-h-[300px] overflow-y-auto scrollbar-thin">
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

/* Real Open-Meteo weather for the focus area (no API key, CORS-enabled).
 * Kericho default coords; falls back to the school / sub-county focus. */
const WMO = {
  0: ['Clear', 'icon-sun'], 1: ['Mainly Clear', 'icon-sun'], 2: ['Partly Cloudy', 'icon-cloud-sun'],
  3: ['Overcast', 'icon-cloud'], 45: ['Fog', 'icon-cloud-fog'], 48: ['Rime Fog', 'icon-cloud-fog'],
  51: ['Light Drizzle', 'icon-cloud-drizzle'], 53: ['Drizzle', 'icon-cloud-drizzle'], 55: ['Heavy Drizzle', 'icon-cloud-drizzle'],
  61: ['Light Rain', 'icon-cloud-rain'], 63: ['Rain', 'icon-cloud-rain'], 65: ['Heavy Rain', 'icon-cloud-rain'],
  66: ['Freezing Rain', 'icon-cloud-rain-wind'], 67: ['Freezing Rain', 'icon-cloud-rain-wind'],
  71: ['Light Snow', 'icon-cloud-snow'], 73: ['Snow', 'icon-cloud-snow'], 75: ['Heavy Snow', 'icon-cloud-snow'],
  80: ['Light Showers', 'icon-cloud-rain'], 81: ['Showers', 'icon-cloud-rain'], 82: ['Violent Showers', 'icon-cloud-rain'],
  95: ['Thunderstorm', 'icon-cloud-lightning'], 96: ['Thunderstorm + Hail', 'icon-cloud-lightning'], 99: ['Thunderstorm + Hail', 'icon-cloud-lightning'],
};
function wmoInfo(code) {
  const [label, icon] = WMO[code] || ['Unknown', 'icon-cloud'];
  return { label, icon };
}
function Weather({ schools, context }) {
  const [wx, setWx] = useState(null);
  const [err, setErr] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    // Focus coords: selected school > sub-county center > Kericho default.
    let lat = -0.37, lng = 35.28;
    const sc = schools || [];
    if (context?.level === 'school' && context?.lat != null) { lat = context.lat; lng = context.lng; }
    else if (context?.level === 'subcounty' && context?.center) { lat = context.center[0]; lng = context.center[1]; }
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
      `&timezone=Africa%2FNairobi&forecast_days=5`;
    fetch(url)
      .then(r => { if (!r.ok) throw new Error(`weather ${r.status}`); return r.json(); })
      .then(d => { if (!cancelled) { setWx(d); setErr(null); } })
      .catch(e => { if (!cancelled) setErr(e.message || 'weather unavailable'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [context?.level, context?.lat, context?.lng, context?.center?.[0], context?.center?.[1], schools]);
  if (loading) return <div className="p-3 text-[9px] text-text-muted animate-pulse">Reading live conditions…</div>;
  if (err || !wx?.current) return <div className="p-3 text-[9px] text-text-muted"><i className="icon-cloud-off text-[10px] mr-1"></i>Live weather unavailable{err ? ` (${err})` : ''}.</div>;
  const cur = wx.current;
  const info = wmoInfo(cur.weather_code);
  const days = (wx.daily?.time || []).map((t, i) => ({
    day: new Date(t + 'T12:00:00').toLocaleDateString('en-KE', { weekday: 'short' }),
    max: Math.round(wx.daily.temperature_2m_max[i]), min: Math.round(wx.daily.temperature_2m_min[i]),
    rain: wx.daily.precipitation_probability_max[i], code: wx.daily.weather_code[i],
  }));
  return (
    <div className="p-2.5 space-y-2">
      <div className="clay-btn rounded-xl p-2.5 flex items-center gap-3 animate-fade-in">
        <i className={`${info.icon} text-2xl text-cyan-300`}></i>
        <div className="flex-1 min-w-0">
          <div className="text-[13px] font-bold text-text-primary">{Math.round(cur.temperature_2m)}°C</div>
          <div className="text-[8px] text-text-muted uppercase tracking-wide">{info.label} · Feels {Math.round(cur.apparent_temperature)}°</div>
        </div>
        <div className="text-right shrink-0 space-y-0.5">
          <div className="text-[8px] text-text-secondary"><i className="icon-droplets text-[8px] mr-0.5"></i>{cur.relative_humidity_2m}%</div>
          <div className="text-[8px] text-text-secondary"><i className="icon-wind text-[8px] mr-0.5"></i>{Math.round(cur.wind_speed_10m)} km/h</div>
          <div className="text-[8px] text-text-secondary"><i className="icon-cloud-rain text-[8px] mr-0.5"></i>{cur.precipitation} mm</div>
        </div>
      </div>
      <div className="grid grid-cols-5 gap-1">
        {days.map(d => (
          <div key={d.day} className="clay-btn rounded-lg px-1 py-1.5 text-center">
            <div className="text-[7px] text-text-muted uppercase">{d.day}</div>
            <i className={`${wmoInfo(d.code).icon} text-[10px] text-cyan-300/80 my-0.5 block`}></i>
            <div className="text-[8px] font-semibold text-text-primary">{d.max}°<span className="text-text-muted">/{d.min}°</span></div>
            {d.rain != null && <div className="text-[7px] text-cyan-400/70">{d.rain}%</div>}
          </div>
        ))}
      </div>
    </div>
  );
}

/* Context-aware School Profile — replaces the tab stack when a school is
 * selected. Real data from the map payload + live inspection history. */
function SchoolProfile({ school, schools, onFly, onBack }) {
  const [inspections, setInspections] = useState([]);
  const [aiSignals, setAiSignals] = useState([]);
  useEffect(() => {
    if (!school?.id) return;
    let cancelled = false;
    fetch(`/api/inspections?schoolId=${school.id}&limit=5`)
      .then(r => (r.ok ? r.json() : Promise.resolve([])))
      .then(d => { if (!cancelled) setInspections(Array.isArray(d) ? d : d?.items || []); })
      .catch(() => {});
    try {
      const io = window.KEDISIntelligenceOperations;
      const sigs = io?.detectSignals ? (io.detectSignals(schools || []) || []) : [];
      setAiSignals(sigs.filter(s => (s.schoolIds || []).includes(String(school.id))).slice(0, 2));
    } catch {}
    return () => { cancelled = true; };
  }, [school?.id, schools]);
  if (!school) return null;
  const st = SEV[school.health] || SEV.good;
  const ratio = Number(school.ratio);
  const incidents = [
    school.health === 'critical' ? 'Critical infrastructure flag' : null,
    ratio >= 40 ? `Staffing pressure at ${school.ratio}:1` : null,
    Number(school.score) < 50 ? `Exam performance risk (${school.score}%)` : null,
  ].filter(Boolean);
  return (
    <div className="p-2.5 space-y-2 animate-fade-in">
      <div className="flex items-center gap-2">
        <button onClick={onBack} className="clay-btn rounded-lg px-2 py-1 text-[8px] text-text-secondary hover:text-cyan-300 transition-all">
          <i className="icon-chevron-left text-[8px] mr-0.5"></i>All Schools
        </button>
        <div className={`w-1.5 h-1.5 rounded-full ${st.dot}`}></div>
        <span className={`text-[8px] uppercase tracking-wide ${st.color}`}>{school.health || 'unknown'}</span>
      </div>
      <div>
        <div className="text-[11px] font-bold text-text-primary leading-tight">{school.name}</div>
        <div className="text-[8px] text-text-muted">{school.phase} · {school.constituencyName || school.constituency || ''}</div>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <div className="clay-btn rounded-lg px-2 py-1.5">
          <div className="text-[10px] font-bold text-cyan-300">{Number(school.students || 0).toLocaleString()}</div>
          <div className="text-[7px] text-text-muted uppercase">Enrollment</div>
        </div>
        <div className="clay-btn rounded-lg px-2 py-1.5">
          <div className="text-[10px] font-bold text-emerald-300">{Number(school.teachers || 0).toLocaleString()}</div>
          <div className="text-[7px] text-text-muted uppercase">Teachers</div>
        </div>
        <div className="clay-btn rounded-lg px-2 py-1.5">
          <div className="text-[10px] font-bold text-amber-300">{school.ratio || '—'}</div>
          <div className="text-[7px] text-text-muted uppercase">Student:Teacher</div>
        </div>
        <div className="clay-btn rounded-lg px-2 py-1.5">
          <div className="text-[10px] font-bold text-purple-300">{school.score != null ? `${school.score}%` : '—'}</div>
          <div className="text-[7px] text-text-muted uppercase">KCPE/KCSE Score</div>
        </div>
      </div>
      {aiSignals.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[8px] uppercase tracking-wide text-text-tertiary flex items-center gap-1"><i className="icon-sparkles text-[8px] text-cyan-400"></i>AI Recommendations</div>
          {aiSignals.map((s, i) => (
            <div key={i} className={`rounded-lg border px-2 py-1.5 text-[8.5px] ${SEV[s.severity]?.border || 'border-surface-border-medium'} ${SEV[s.severity]?.bg || ''}`}>
              <span className={`font-semibold ${SEV[s.severity]?.color || 'text-text-secondary'}`}>{s.title}</span>
              <span className="text-text-muted"> — {s.reason}</span>
            </div>
          ))}
        </div>
      )}
      {incidents.length > 0 && (
        <div className="space-y-1">
          <div className="text-[8px] uppercase tracking-wide text-text-tertiary flex items-center gap-1"><i className="icon-activity text-[8px] text-amber-400"></i>Recent Signals</div>
          {incidents.map((t, i) => (
            <div key={i} className="flex items-center gap-1.5 text-[8.5px] text-text-secondary">
              <i className="icon-circle text-[6px] text-amber-400"></i>{t}
            </div>
          ))}
        </div>
      )}
      <div className="space-y-1">
        <div className="text-[8px] uppercase tracking-wide text-text-tertiary flex items-center gap-1"><i className="icon-clipboard-check text-[8px] text-emerald-400"></i>Inspection History</div>
        {inspections.length === 0 && <div className="text-[8.5px] text-text-muted">No inspections logged.</div>}
        {inspections.slice(0, 3).map(ins => (
          <div key={ins.id} className="flex items-center justify-between text-[8.5px] rounded-md px-1.5 py-1 bg-surface-elevated/50">
            <span className="text-text-secondary truncate pr-2">{ins.inspection_type || 'Inspection'}</span>
            <span className={`uppercase text-[7px] font-semibold shrink-0 ${ins.status === 'completed' ? 'text-emerald-400' : ins.status === 'pending' ? 'text-amber-300' : 'text-text-muted'}`}>{ins.status || '—'}</span>
          </div>
        ))}
      </div>
      <button onClick={() => onFly(school)} className="w-full py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/25 text-cyan-300 text-[8px] font-semibold hover:bg-cyan-500/20 transition-all">
        <i className="icon-crosshair text-[8px] mr-1"></i>Focus School on Map
      </button>
    </div>
  );
}

function ContextBar({ context, constituencies, onFocusCounty, onFocusSubcounty }) {
  if (!constituencies?.length) return null;
  return (
    <div className="flex items-center gap-1 px-2 pt-1.5">
      <button onClick={onFocusCounty}
        className={`px-2 py-1 rounded-lg text-[8px] font-semibold transition-all ${
          context?.level === 'county' ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/25' : 'text-text-tertiary hover:text-text-secondary border border-transparent'}`}>
        <i className="icon-globe text-[8px] mr-0.5"></i>County
      </button>
      <div className="flex-1 flex gap-1 overflow-x-auto scrollbar-thin">
        {constituencies.map(c => (
          <button key={c.id} onClick={() => onFocusSubcounty(c)}
            className={`shrink-0 px-2 py-1 rounded-lg text-[8px] font-semibold transition-all ${
              context?.level === 'subcounty' && context?.id === c.id ? 'bg-blue-500/15 text-blue-300 border border-blue-500/25' : 'text-text-tertiary hover:text-text-secondary border border-transparent'}`}>
            {c.name}
          </button>
        ))}
      </div>
    </div>
  );
}

function IntelligenceWidgets({ schools, onSelectSchool, open, context, constituencies, onFocusCounty, onFocusSubcounty, onClearContext }) {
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
    { key: 'weather', label: 'Weather', icon: 'icon-cloud-sun', color: 'text-sky-400' },
  ];
  if (!open) return null;

  /* School view — replace the tab stack entirely. */
  if (context?.level === 'school') {
    const school = (schools || []).find(s => String(s.id) === String(context.id));
    return (
      <div>
        <SchoolProfile school={school || context.school} schools={schools} onFly={onFly} onBack={onClearContext} />
      </div>
    );
  }

  /* Sub-county view — scope the data stack to the constituency. */
  const scoped = context?.level === 'subcounty'
    ? (schools || []).filter(s => String(s.constituency || s.constituency_id) === String(context.id))
    : schools;

  return (
    <div>
      <ContextBar context={context} constituencies={constituencies} onFocusCounty={onFocusCounty} onFocusSubcounty={onFocusSubcounty} />
      <div className="flex gap-1 px-2 pt-1.5">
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
      {context?.level === 'subcounty' && (
        <div className="px-2.5 pt-1.5 text-[8px] text-text-muted flex items-center gap-1">
          <i className="icon-map-pin text-[8px] text-blue-300"></i>Sub-County · {context.name} · {scoped.length} schools
        </div>
      )}
      {tab === 'ai' && <AIInsights schools={scoped} onFly={onFly} />}
      {tab === 'perf' && <Performance schools={scoped} onFly={onFly} />}
      {tab === 'infra' && <Infrastructure schools={scoped} onFly={onFly} />}
      {tab === 'events' && <LiveEvents schools={scoped} onFly={onFly} />}
      {tab === 'weather' && <Weather schools={scoped} context={context} />}
    </div>
  );
}

window.IntelligenceWidgets = IntelligenceWidgets;
