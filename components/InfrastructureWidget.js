/* KEDIS Infrastructure Widget — right side floating panel with health distribution + capacity gaps. */
const { useMemo } = React;

function InfrastructureWidget({ schools, constituencies, context, onSelectSchool, minimized = false }) {
  const scoped = useMemo(() => {
    if (context?.level === 'subcounty') return schools.filter(s => String(s.constituency || s.constituency_id) === String(context.id));
    if (context?.level === 'school') return schools.filter(s => String(s.id) === String(context.id));
    return schools;
  }, [schools, context?.level, context?.id]);

  const stats = useMemo(() => {
    const list = scoped;
    const healths = { good: 0, warning: 0, critical: 0 };
    list.forEach(s => { healths[s.health] = (healths[s.health] || 0) + 1; });
    const noTeachers = list.filter(s => Number(s.capacity?.teachers || 0) === 0 && Number(s.capacity?.students || 0) > 0).length;
    const capacitySchools = list.filter(s => Number.parseFloat(String(s.capacity?.ratio || '0')) >= 40).length;
    const total = Math.max(list.length, 1);
    return {
      healths, total,
      goodPct: Math.round((healths.good / total) * 100),
      warnPct: Math.round((healths.warning / total) * 100),
      critPct: Math.round((healths.critical / total) * 100),
      noTeachers, capacitySchools,
    };
  }, [scoped]);

  return (
    <FloatingWidget
      id="infrastructure"
      title={context?.level === 'school' ? `Infrastructure · ${context.name}` : context?.level === 'subcounty' ? `Infrastructure · ${context.name}` : 'Infrastructure'}
      icon="icon-building-2"
      accent="text-purple-400"
      zone="right"
      minimized={minimized}
      defaultSize={{ w: 300, h: 360 }}
    >
      <div className="p-2 space-y-2">
        <div className="px-1 py-1.5 text-[8px] text-text-muted uppercase tracking-wider flex items-center gap-1">
          {context?.level === 'county' && <><i className="icon-globe text-[8px] text-cyan-400"></i> County View · {scoped.length} schools</>}
          {context?.level === 'subcounty' && <><i className="icon-map-pin text-[8px] text-blue-300"></i> {context.name} · {scoped.length} schools</>}
          {context?.level === 'school' && <><i className="icon-building-2 text-[8px] text-purple-400"></i> School Profile</>}
        </div>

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
          <div className="space-y-1.5 text-[9px]">
            <div className="flex items-center justify-between py-1 border-b border-surface-border-divider/60">
              <span className="text-text-secondary">Data Gap (students, no teachers)</span>
              <span className="font-bold text-text-primary">{stats.noTeachers}</span>
            </div>
            <div className="flex items-center justify-between py-1 border-b border-surface-border-divider/60">
              <span className="text-text-secondary">Capacity Pressure (ratio ≥ 40)</span>
              <span className="font-bold text-text-primary">{stats.capacitySchools}</span>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="text-text-secondary">Total Schools</span>
              <span className="font-bold text-text-primary">{stats.total}</span>
            </div>
          </div>
        </div>

        <div className="pt-1 border-t border-surface-border-divider flex items-center gap-2 text-[8px] text-text-muted">
          <i className="icon-refresh-cw text-[9px]"></i>
          <span>Real-time from school data</span>
        </div>
      </div>
    </FloatingWidget>
  );
}

window.InfrastructureWidget = InfrastructureWidget;