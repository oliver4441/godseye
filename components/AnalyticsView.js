function AnalyticsView({ schools = [], constituencies = [] }) {
  const [tab, setTab] = React.useState('distribution');

  const total = schools.length;
  const students = schools.reduce((a, s) => a + (s.capacity?.students || 0), 0);
  const teachers = schools.reduce((a, s) => a + (s.capacity?.teachers || 0), 0);
  const ratio = teachers > 0 ? (students / teachers).toFixed(1) : 'N/A';
  const critical = schools.filter(s => s.health === 'critical').length;
  const good = schools.filter(s => s.health === 'good').length;
  const warning = schools.filter(s => s.health === 'warning').length;

  return (
    <div className="h-full flex flex-col gap-4 overflow-y-auto scrollbar-thin pr-1">
      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total Schools', value: total, icon: 'icon-building-2', color: 'text-blue-400' },
          { label: 'Total Students', value: students.toLocaleString(), icon: 'icon-users', color: 'text-emerald-400' },
          { label: 'Teachers', value: teachers, icon: 'icon-user-check', color: 'text-violet-400' },
          { label: 'Avg Ratio', value: `${ratio}:1`, icon: 'icon-activity', color: 'text-amber-400' },
          { label: 'Critical', value: critical, icon: 'icon-triangle-alert', color: 'text-red-400' },
        ].map(k => (
          <div key={k.label} className="glass-panel p-4 flex items-center gap-3">
            <div className={`${k.icon} text-xl ${k.color}`}></div>
            <div>
              <div className="text-lg font-bold text-white">{k.value}</div>
              <div className="text-xs text-gray-500">{k.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 border-b border-gray-800/50 pb-2">
        {[
          { id: 'distribution', label: 'Health Distribution', icon: 'icon-chart-pie' },
          { id: 'constituency', label: 'By Constituency', icon: 'icon-chart-bar' },
          { id: 'scores', label: 'Score Distribution', icon: 'icon-chart-column-increasing' },
        ].map(t => (
          <button key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 px-4 py-2 text-xs rounded-t-lg transition-colors ${
              tab === t.id
                ? 'bg-blue-500/10 text-blue-400 border-b-2 border-blue-500'
                : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            <div className={`${t.icon} text-sm`}></div>
            {t.label}
          </button>
        ))}
      </div>

      {/* Chart content */}
      <div className="flex-1 min-h-[300px]">
        {tab === 'distribution' && <HealthChart good={good} warning={warning} critical={critical} />}
        {tab === 'constituency' && <ConstituencyChart schools={schools} constituencies={constituencies} />}
        {tab === 'scores' && <ScoreChart schools={schools} />}
      </div>
    </div>
  );
}

/* ── Health Distribution Doughnut ─────────────────────────── */
function HealthChart({ good, warning, critical }) {
  const canvasRef = React.useRef(null);
  const chartRef = React.useRef(null);

  React.useEffect(() => {
    if (!canvasRef.current || !window.Chart) return;
    if (chartRef.current) chartRef.current.destroy();

    const ctx = canvasRef.current.getContext('2d');
    chartRef.current = new window.Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Good', 'Fair', 'Critical'],
        datasets: [{
          data: [good, warning, critical],
          backgroundColor: ['#22C55E', '#F59E0B', '#EF4444'],
          borderColor: ['#22C55E88', '#F59E0B88', '#EF444488'],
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
            labels: { color: '#94a3b8', padding: 16, font: { size: 11 } }
          },
          tooltip: {
            backgroundColor: '#1e293b',
            titleColor: '#fff',
            bodyColor: '#94a3b8',
            cornerRadius: 8,
            padding: 10,
          }
        },
        cutout: '65%',
      }
    });

    return () => { if (chartRef.current) chartRef.current.destroy(); };
  }, [good, warning, critical]);

  return (
    <div className="glass-panel p-6 flex flex-col items-center justify-center" style={{ height: 380 }}>
      <canvas ref={canvasRef}></canvas>
    </div>
  );
}

/* ── Schools per Constituency Bar ─────────────────────────── */
function ConstituencyChart({ schools = [], constituencies = [] }) {
  const canvasRef = React.useRef(null);
  const chartRef = React.useRef(null);

  // Aggregate schools by constituency
  const constituencyMap = {};
  schools.forEach(s => {
    const name = s.constituency || 'Unknown';
    constituencyMap[name] = (constituencyMap[name] || 0) + 1;
  });

  const labels = Object.keys(constituencyMap);
  const data = Object.values(constituencyMap);
  const colors = ['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#06B6D4'];

  React.useEffect(() => {
    if (!canvasRef.current || !window.Chart) return;
    if (chartRef.current) chartRef.current.destroy();

    const ctx = canvasRef.current.getContext('2d');
    chartRef.current = new window.Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Schools',
          data,
          backgroundColor: colors.slice(0, labels.length),
          borderRadius: 4,
          borderSkipped: false,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#1e293b',
            titleColor: '#fff',
            bodyColor: '#94a3b8',
            cornerRadius: 8,
            padding: 10,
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
  }, [schools]);

  return (
    <div className="glass-panel p-6" style={{ height: 380 }}>
      <canvas ref={canvasRef}></canvas>
    </div>
  );
}

/* ── Score Distribution Histogram ─────────────────────────── */
function ScoreChart({ schools = [] }) {
  const canvasRef = React.useRef(null);
  const chartRef = React.useRef(null);

  // Bucket scores
  const buckets = [0, 0, 0, 0, 0];
  const bucketLabels = ['0-20%', '21-40%', '41-60%', '61-80%', '81-100%'];
  const bucketColors = ['#EF4444', '#F59E0B', '#EAB308', '#22C55E', '#22C55E'];

  schools.forEach(s => {
    const score = s.score || 0;
    if (score <= 20) buckets[0]++;
    else if (score <= 40) buckets[1]++;
    else if (score <= 60) buckets[2]++;
    else if (score <= 80) buckets[3]++;
    else buckets[4]++;
  });

  React.useEffect(() => {
    if (!canvasRef.current || !window.Chart) return;
    if (chartRef.current) chartRef.current.destroy();

    const ctx = canvasRef.current.getContext('2d');
    chartRef.current = new window.Chart(ctx, {
      type: 'bar',
      data: {
        labels: bucketLabels,
        datasets: [{
          label: 'Schools',
          data: buckets,
          backgroundColor: bucketColors,
          borderRadius: 4,
          borderSkipped: false,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#1e293b',
            titleColor: '#fff',
            bodyColor: '#94a3b8',
            cornerRadius: 8,
            padding: 10,
            callbacks: {
              label: (ctx) => `${ctx.raw} schools`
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
            ticks: { color: '#94a3b8', font: { size: 11 } },
            grid: { display: false }
          }
        }
      }
    });

    return () => { if (chartRef.current) chartRef.current.destroy(); };
  }, [schools]);

  return (
    <div className="glass-panel p-6" style={{ height: 380 }}>
      <canvas ref={canvasRef}></canvas>
    </div>
  );
}
