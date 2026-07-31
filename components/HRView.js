/* ── HR View — Staffing Analytics ─────────────────────────── */
function HRView({ schools = [] }) {
  const [tab, setTab] = React.useState('overview');

  // ── Derived data ──
  const totalTeachers = schools.reduce((a, s) => a + (s.capacity?.teachers || 0), 0);
  const totalStudents = schools.reduce((a, s) => a + (s.capacity?.students || 0), 0);
  const avgRatio = totalTeachers > 0 ? (totalStudents / totalTeachers).toFixed(1) : 'N/A';
  const schoolsStaffed = schools.filter(s => (s.capacity?.teachers || 0) > 0).length;
  const understaffed = schools.filter(s => {
    const r = s.capacity?.ratio;
    return r && r > 40;
  }).length;
  const criticallyUnderstaffed = schools.filter(s => {
    const r = s.capacity?.ratio;
    return r && r > 50;
  }).length;

  // Teacher distribution by constituency
  const constituencyMap = {};
  schools.forEach(s => {
    const c = s.constituency || 'Unknown';
    if (!constituencyMap[c]) constituencyMap[c] = { schools: 0, teachers: 0, students: 0 };
    constituencyMap[c].schools += 1;
    constituencyMap[c].teachers += (s.capacity?.teachers || 0);
    constituencyMap[c].students += (s.capacity?.students || 0);
  });

  return (
    <div className="h-full flex flex-col gap-4 overflow-y-auto scrollbar-thin pr-1">
      {/* ── KPI Row ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Teachers', value: totalTeachers, icon: 'icon-users', color: 'text-brand-blue' },
          { label: 'Avg Student:Teacher', value: `${avgRatio}:1`, icon: 'icon-activity', color: 'text-status-good' },
          { label: 'Schools Staffed', value: `${schoolsStaffed} / ${schools.length}`, icon: 'icon-building-2', color: 'text-brand-gold' },
          { label: 'Understaffed (>40:1)', value: understaffed, icon: 'icon-triangle-alert', color: criticallyUnderstaffed > 0 ? 'text-status-critical' : 'text-status-warning' },
        ].map(k => (
          <div key={k.label} className="glass-panel p-4 flex items-center gap-3">
            <div className={`${k.icon} text-xl ${k.color}`}></div>
            <div>
              <div className="text-lg font-bold text-text-primary">{k.value}</div>
              <div className="text-xs text-text-tertiary">{k.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Tab bar ── */}
      <div className="flex gap-1 border-b border-surface-border pb-2 overflow-x-auto scrollbar-thin">
        {[
          { id: 'overview', label: 'Staffing Overview', icon: 'icon-user-cog' },
          { id: 'distribution', label: 'By Constituency', icon: 'icon-chart-bar' },
          { id: 'ratios', label: 'Ratio Analysis', icon: 'icon-chart-column-increasing' },
        ].map(t => (
          <button key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 px-4 py-2 text-xs rounded-t-lg transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-brand-blue/10 text-brand-blue border-b-2 border-brand-gold'
                : 'text-text-tertiary hover:text-text-secondary'
            }`}
          >
            <div className={`${t.icon} text-sm`}></div>
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Tab content ── */}
      <div className="flex-1 min-h-[300px]">
        {tab === 'overview' && <StaffingOverview schools={schools} />}
        {tab === 'distribution' && <DistributionChart constituencyMap={constituencyMap} />}
        {tab === 'ratios' && <RatioAnalysis schools={schools} />}
      </div>
    </div>
  );
}

/* ── Staffing Overview — school-by-school table ───────────── */
function StaffingOverview({ schools }) {
  // Sort by ratio descending (worst first)
  const sorted = [...schools]
    .filter(s => (s.capacity?.teachers || 0) > 0)
    .sort((a, b) => (b.capacity?.ratio || 0) - (a.capacity?.ratio || 0));

  const [search, setSearch] = React.useState('');

  const filtered = sorted.filter(s =>
    !search || s.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="glass-panel p-4 flex flex-col" style={{ height: 420 }}>
      {/* Header + search */}
      <div className="flex items-center justify-between mb-3 shrink-0">
        <h3 className="text-sm font-semibold text-text-primary">Staffing Levels by School</h3>
        <div className="relative">
          <div className="icon-search absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary text-xs"></div>
          <input
            type="text"
            placeholder="Search..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="bg-surface-hover/50 border border-surface-border rounded-lg pl-8 pr-3 py-1.5 text-xs text-text-primary placeholder-text-tertiary focus:outline-none focus:border-brand-blue/40 w-44"
          />
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-x-auto overflow-y-auto scrollbar-thin">
        <table className="w-full text-xs min-w-[560px] md:min-w-0">
          <thead>
            <tr className="text-text-tertiary border-b border-surface-border">
              <th className="text-left py-2 pr-2 font-medium">School</th>
              <th className="text-right px-2 font-medium">Teachers</th>
              <th className="text-right px-2 font-medium">Students</th>
              <th className="text-right px-2 font-medium">Ratio</th>
              <th className="text-right pl-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan="5" className="text-center py-8 text-text-muted">No results</td></tr>
            ) : filtered.map(s => {
              const ratio = s.capacity?.ratio || 0;
              const isUnder = ratio > 40;
              const isCritical = ratio > 50;
              return (
                <tr key={s.id} className="border-b border-surface-divider hover:bg-surface-hover transition-colors">
                  <td className="py-2.5 pr-2 text-text-primary truncate max-w-[180px]">{s.name}</td>
                  <td className="text-right px-2 text-text-tertiary">{s.capacity?.teachers || 0}</td>
                  <td className="text-right px-2 text-text-tertiary">{s.capacity?.students || 0}</td>
                  <td className="text-right px-2 font-mono font-medium"
                    style={{ color: isCritical ? '#DC2626' : isUnder ? '#F59E0B' : '#10B981' }}
                  >{ratio}:1</td>
                  <td className="text-right pl-2">
                    <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full
                      ${isCritical ? 'bg-status-critical-bg text-status-critical' : isUnder ? 'bg-status-warning-bg text-status-warning' : 'bg-status-good-bg text-status-good'}`}>
                      <div className={`w-1.5 h-1.5 rounded-full ${isCritical ? 'bg-status-critical' : isUnder ? 'bg-status-warning' : 'bg-status-good'}`}></div>
                      {isCritical ? 'Critical' : isUnder ? 'Needs Attention' : 'Adequate'}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ── Distribution Chart — Teachers per Constituency ───────── */
function DistributionChart({ constituencyMap }) {
  const canvasRef = React.useRef(null);
  const chartRef = React.useRef(null);

  const labels = Object.keys(constituencyMap).sort();
  const teacherData = labels.map(c => constituencyMap[c].teachers);
  const studentData = labels.map(c => constituencyMap[c].students);
  const schoolCounts = labels.map(c => constituencyMap[c].schools);
  const colors = ['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#06B6D4', '#F97316'];

  React.useEffect(() => {
    if (!canvasRef.current || !window.Chart) return;
    if (chartRef.current) chartRef.current.destroy();

    const ctx = canvasRef.current.getContext('2d');
    chartRef.current = new window.Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Teachers',
            data: teacherData,
            backgroundColor: colors.slice(0, labels.length).map(c => c + 'CC'),
            borderColor: colors.slice(0, labels.length),
            borderWidth: 1,
            borderRadius: 4,
            borderSkipped: false,
            yAxisID: 'y',
          },
          {
            label: 'Students (÷10)',
            data: studentData.map(s => Math.round(s / 10)),
            backgroundColor: 'rgba(148,163,184,0.15)',
            borderColor: 'rgba(148,163,184,0.3)',
            borderWidth: 1,
            borderRadius: 4,
            borderSkipped: false,
            yAxisID: 'y',
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            labels: { color: '#94a3b8', padding: 12, font: { size: 10 }, boxWidth: 12, boxHeight: 12 }
          },
          tooltip: {
            backgroundColor: '#1e293b',
            titleColor: '#fff',
            bodyColor: '#94a3b8',
            cornerRadius: 8,
            padding: 10,
            callbacks: {
              label: (ctx) => {
                if (ctx.datasetIndex === 1) return `Students: ${(ctx.raw * 10).toLocaleString()}`;
                return `${ctx.dataset.label}: ${ctx.raw}`;
              }
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { color: '#64748b', stepSize: 1 },
            grid: { color: 'rgba(255,255,255,0.04)' }
          },
          x: {
            ticks: { color: '#94a3b8', font: { size: 10 } },
            grid: { display: false }
          }
        }
      }
    });

    return () => { if (chartRef.current) chartRef.current.destroy(); };
  }, [constituencyMap]);

  return (
    <div className="glass-panel p-6" style={{ height: 420 }}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-text-primary">Staff Distribution by Constituency</h3>
      </div>
      {/* Mini stats */}
      <div className="flex flex-wrap gap-4 mb-4 text-xs text-text-tertiary">
        {labels.map(c => (
          <div key={c} className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full" style={{ background: colors[labels.indexOf(c) % colors.length] }}></div>
            <span>{c}</span>
            <span className="text-text-muted">({constituencyMap[c].teachers} teachers, {constituencyMap[c].schools} schools)</span>
          </div>
        ))}
      </div>
      <canvas ref={canvasRef} style={{ height: 280 }}></canvas>
    </div>
  );
}

/* ── Ratio Analysis — Student:Teacher ratio comparison ────── */
function RatioAnalysis({ schools }) {
  const canvasRef = React.useRef(null);
  const chartRef = React.useRef(null);

  // Bucket schools by ratio ranges
  const buckets = { '0–20:1': 0, '21–30:1': 0, '31–40:1': 0, '41–50:1': 0, '50+:1': 0 };
  const bucketColors = { '0–20:1': '#22C55E', '21–30:1': '#86EFAC', '31–40:1': '#F59E0B', '41–50:1': '#F97316', '50+:1': '#EF4444' };

  schools.forEach(s => {
    const r = s.capacity?.ratio || 0;
    if (r <= 20) buckets['0–20:1']++;
    else if (r <= 30) buckets['21–30:1']++;
    else if (r <= 40) buckets['31–40:1']++;
    else if (r <= 50) buckets['41–50:1']++;
    else buckets['50+:1']++;
  });

  const labels = Object.keys(buckets);
  const data = Object.values(buckets);

  React.useEffect(() => {
    if (!canvasRef.current || !window.Chart) return;
    if (chartRef.current) chartRef.current.destroy();

    const ctx = canvasRef.current.getContext('2d');
    chartRef.current = new window.Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: labels.map(l => bucketColors[l]),
          borderColor: labels.map(l => bucketColors[l] + '88'),
          borderWidth: 2,
          hoverOffset: 12,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: '#94a3b8', padding: 16, font: { size: 11 }, boxWidth: 12, boxHeight: 12 }
          },
          tooltip: {
            backgroundColor: '#1e293b',
            titleColor: '#fff',
            bodyColor: '#94a3b8',
            cornerRadius: 8,
            padding: 10,
            callbacks: {
              label: (ctx) => `${ctx.label} — ${ctx.raw} schools (${((ctx.raw / schools.length) * 100).toFixed(1)}%)`
            }
          }
        },
        cutout: '60%',
      }
    });

    return () => { if (chartRef.current) chartRef.current.destroy(); };
  }, [schools]);

  const totalUnder = schools.filter(s => (s.capacity?.ratio || 0) > 40).length;
  const totalAdequate = schools.filter(s => {
    const r = s.capacity?.ratio || 0;
    return r > 0 && r <= 40;
  }).length;
  const totalUnstaffed = schools.filter(s => !s.capacity?.ratio || s.capacity?.ratio === 0).length;

  return (
    <div className="flex flex-col gap-4" style={{ height: 420 }}>
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Adequate (≤40:1)', value: totalAdequate, color: 'text-status-good', bg: 'bg-status-good-bg', border: 'border-status-good-border' },
          { label: 'Understaffed (>40:1)', value: totalUnder, color: 'text-status-warning', bg: 'bg-status-warning-bg', border: 'border-status-warning-border' },
          { label: 'Unstaffed', value: totalUnstaffed, color: 'text-text-tertiary', bg: 'bg-neutral-500/10', border: 'border-neutral-500/20' },
        ].map(k => (
          <div key={k.label} className={`glass-panel p-3 border ${k.border} ${k.bg} text-center`}>
            <div className={`text-lg font-bold ${k.color}`}>{k.value}</div>
            <div className="text-[10px] text-text-tertiary mt-0.5">{k.label}</div>
          </div>
        ))}
      </div>
      <div className="glass-panel p-6 flex-1">
        <h3 className="text-sm font-semibold text-text-primary mb-3">Student:Teacher Ratio Distribution</h3>
        <canvas ref={canvasRef} style={{ height: 220 }}></canvas>
      </div>
    </div>
  );
}
