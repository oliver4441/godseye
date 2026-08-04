/* KEDIS Performance Widget — right side floating panel with score/ratio leaders & laggards. */
const { useMemo, useCallback } = React;

function flyToSchool(school) {
  const map = window.kedisMapController || window.godseyeMapController;
  if (map?.flyTo) map.flyTo({ lat: Number(school.lat), lng: Number(school.lng), zoom: 16, pitch: 60 });
  else window.dispatchEvent(new CustomEvent('kedis-select-school', { detail: { id: school.id } }));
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

function PerformanceWidget({ schools, constituencies, context, onSelectSchool, minimized = false }) {
  const onFly = useCallback(school => { onSelectSchool?.(school); flyToSchool(school); }, [onSelectSchool]);

  const scoped = useMemo(() => {
    if (context?.level === 'subcounty') return schools.filter(s => String(s.constituency || s.constituency_id) === String(context.id));
    if (context?.level === 'school') return schools.filter(s => String(s.id) === String(context.id));
    return schools;
  }, [schools, context?.level, context?.id]);

  const rows = useMemo(() => {
    const list = scoped.filter(s => s.score != null);
    const byScore = [...list].sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
    const byRatio = [...list].filter(s => Number.parseFloat(String(s.capacity?.ratio || '0')) > 0).sort((a, b) => Number.parseFloat(String(b.capacity?.ratio || '0')) - Number.parseFloat(String(a.capacity?.ratio || '0')));
    const top = byScore[0];
    const low = byScore[byScore.length - 1];
    const pressure = byRatio[0];
    const avg = list.length ? Math.round(list.reduce((a, s) => a + Number(s.score || 0), 0) / list.length) : 0;
    return { top, low, pressure, avg, count: list.length };
  }, [scoped]);

  if (!rows.top) return <div className="p-4 text-center text-[9px] text-text-muted">No performance data available.</div>;

  return (
    <FloatingWidget
      id="performance"
      title={context?.level === 'school' ? `Performance · ${context.name}` : context?.level === 'subcounty' ? `Performance · ${context.name}` : 'Performance'}
      icon="icon-gauge"
      accent="text-emerald-400"
      zone="right"
      minimized={minimized}
      defaultSize={{ w: 300, h: 360 }}
    >
      <div className="p-2 space-y-2">
        <div className="px-1 py-1.5 text-[8px] text-text-muted uppercase tracking-wider flex items-center gap-1">
          {context?.level === 'county' && <><i className="icon-globe text-[8px] text-cyan-400"></i> County View · {rows.count} schools</>}
          {context?.level === 'subcounty' && <><i className="icon-map-pin text-[8px] text-blue-300"></i> {context.name} · {rows.count} schools</>}
          {context?.level === 'school' && <><i className="icon-building-2 text-[8px] text-purple-400"></i> School Profile</>}
        </div>

        <div className="p-2.5">
          <PerformanceRow label="Top Performer" value={rows.top?.score ? `${rows.top.score}%` : '—'} sub={rows.top?.name} tone="text-emerald-300" onClick={rows.top ? () => onFly(rows.top) : undefined} icon="icon-trophy" />
          <PerformanceRow label="Needs Attention" value={rows.low?.score ? `${rows.low.score}%` : '—'} sub={rows.low?.name} tone="text-red-400" onClick={rows.low ? () => onFly(rows.low) : undefined} icon="icon-triangle-alert" />
          <PerformanceRow label="Staffing Pressure" value={rows.pressure ? `${rows.pressure.capacity?.ratio || '—'}` : '—'} sub={rows.pressure?.name} tone="text-amber-300" onClick={rows.pressure ? () => onFly(rows.pressure) : undefined} icon="icon-users" />
          <PerformanceRow label="Average Score" value={`${rows.avg}%`} sub={`${rows.count} schools`} />
        </div>

        <div className="pt-1 border-t border-surface-border-divider flex items-center gap-2 text-[8px] text-text-muted">
          <i className="icon-refresh-cw text-[9px]"></i>
          <span>Real-time from school data</span>
        </div>
      </div>
    </FloatingWidget>
  );
}

window.PerformanceWidget = PerformanceWidget;