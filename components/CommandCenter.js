const { useMemo } = React;

// ponytail: weighted heuristic from available school data.
// Replace with real AI-driven algorithm when water/electricity/infrastructure/inspection/risk data exist.
function computePriorityScore(school) {
  let s = 0;
  if (school.health === 'critical') s += 40;
  else if (school.health === 'warning') s += 20;
  if (school.score < 50) s += 30;
  else if (school.score < 70) s += 15;
  const ratio = (school.capacity?.students || 0) / Math.max(school.capacity?.teachers || 1, 1);
  if (ratio > 40) s += 20;
  else if (ratio > 30) s += 12;
  else if (ratio > 25) s += 6;
  return s;
}

function KpiCard({ label, value, accent, suffix }) {
  return (
    <div className="bg-surface-base/70 border border-surface-border rounded-xl p-4 flex flex-col justify-between min-w-0">
      <div className="text-[10px] text-text-tertiary uppercase tracking-wider mb-1">{label}</div>
      <div className={`text-2xl font-bold ${accent || 'text-text-primary'} tabular-nums`}>
        {value}{suffix && <span className="text-xs text-gray-500 ml-1 font-normal">{suffix}</span>}
      </div>
    </div>
  );
}

const kpiDefs = [
  { id:'total', label:'Total ECDE Schools', key:'total' },
  { id:'healthy', label:'Healthy Schools', key:'healthy', accent:'text-green-400' },
  { id:'attention', label:'Schools Needing Attention', key:'attention', accent:'text-yellow-400' },
  { id:'critical', label:'Critical Schools', key:'critical', accent:'text-red-400' },
  { id:'students', label:'Total Students', key:'students' },
  { id:'teachers', label:'Total Teachers', key:'teachers' },
  { id:'ratio', label:'Avg Student–Teacher Ratio', key:'ratio', suffix:':1' },
  { id:'inspected', label:'Inspected This Month', key:'inspected', accent:'text-emerald-400' },
  { id:'pending', label:'Pending Inspections', key:'pending', accent:'text-yellow-400' },
  { id:'alerts', label:'AI Critical Alerts', key:'alerts', accent:'text-red-400' },
  { id:'projects', label:'Open Infrastructure Projects', key:'projects' },
  { id:'funding', label:'Funding Utilization', key:'funding', suffix:'%' },
];

function CommandCenter({ schools = [] }) {
  const { kpis, prioritized } = useMemo(() => {
    const total = schools.length;
    const healthy = schools.filter(s => s.health === 'good').length;
    const attention = schools.filter(s => s.health === 'warning').length;
    const critical = schools.filter(s => s.health === 'critical').length;
    const students = schools.reduce((a, s) => a + (s.capacity?.students || 0), 0);
    const teachers = schools.reduce((a, s) => a + (s.capacity?.teachers || 0), 0);
    const ratioVal = teachers > 0 ? (students / teachers) : 0;

    // ponytail: hardcoded mock values; replace with real counts from API when inspection/project/AI data exist.
    const kpis = {
      total, healthy, attention, critical,
      students: students.toLocaleString(), teachers: teachers.toLocaleString(),
      ratio: ratioVal.toFixed(1),
      inspected: 12, pending: 4, alerts: 3, projects: 8, funding: 64,
    };

    const prioritized = [...schools]
      .map(s => ({ ...s, priorityScore: computePriorityScore(s) }))
      .sort((a, b) => b.priorityScore - a.priorityScore)
      .slice(0, 10);

    return { kpis, prioritized };
  }, [schools]);

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
        {kpiDefs.map(d => (
          <KpiCard key={d.id} label={d.label} value={kpis[d.key]} accent={d.accent} suffix={d.suffix} />
        ))}
      </div>

      {/* Mission Control — Top 10 Priority Schools */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-bold text-white tracking-wide">Mission Control</h2>
            <p className="text-[10px] text-text-tertiary">Top 10 schools requiring immediate attention</p>
          </div>
          <div className="text-[10px] text-text-muted bg-surface-hover/40 px-3 py-1.5 rounded-full">
            Priority Score
          </div>
        </div>
        <div className="space-y-2">
          {prioritized.map((s, i) => (
            <div key={s.id}
              className="flex items-center gap-3 bg-surface-base/60 border border-surface-border hover:border-surface-border-medium rounded-xl px-4 py-3 transition-colors"
            >
              <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                i === 0 ? 'bg-status-critical-bg text-status-critical' :
                i < 3 ? 'bg-status-warning-bg text-status-warning' :
                'bg-surface-hover text-text-tertiary'
              }`}>{i + 1}</div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-text-primary truncate">{s.name}</div>
                <div className="flex items-center gap-2 text-[10px] text-text-tertiary mt-0.5">
                  <span>{s.phase || 'ECDE'}</span>
                  <span className="w-1 h-1 rounded-full bg-surface-hover"></span>
                  <span className={s.health === 'critical' ? 'text-status-critical' : s.health === 'warning' ? 'text-status-warning' : 'text-status-good'}>
                    {(s.health || 'good').charAt(0).toUpperCase() + (s.health || 'good').slice(1)}
                  </span>
                  <span className="w-1 h-1 rounded-full bg-surface-hover"></span>
                  <span>{s.capacity?.students || 0} students</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className={`text-base font-bold tabular-nums ${
                  s.priorityScore >= 60 ? 'text-status-critical' :
                  s.priorityScore >= 40 ? 'text-status-warning' :
                  s.priorityScore >= 20 ? 'text-brand-gold' : 'text-text-tertiary'
                }`}>{s.priorityScore}</div>
                <div className={`w-1.5 h-8 rounded-full ${
                  s.health === 'critical' ? 'bg-status-critical' :
                  s.health === 'warning' ? 'bg-status-warning' : 'bg-status-good'
                }`}></div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ponytail: remaining live widgets (Recent Inspections, Photo Uploads, AI Recommendations, Weather,
         County Rankings) omitted — add when user requests. */}
    </div>
  );
}
