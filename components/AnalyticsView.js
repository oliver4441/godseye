function AnalyticsView({ schools = [], constituencies = [], vintage = null }) {
  const [tab, setTab] = React.useState('distribution');

  const total = schools.length;
  const students = schools.reduce((a, s) => a + (s.capacity?.students || 0), 0);
  const teachers = schools.reduce((a, s) => a + (s.capacity?.teachers || 0), 0);
  const ratio = teachers > 0 ? (students / teachers).toFixed(1) : 'N/A';
  const critical = schools.filter(s => s.health === 'critical').length;
  const good = schools.filter(s => s.health === 'good').length;
  const warning = schools.filter(s => s.health === 'warning').length;

  return (
    <div className="h-full flex flex-col gap-4 overflow-y-auto scrollbar-thin pr-1 animate-fade-in">
      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 stagger-1">
        {[
          { label: 'Total Schools', value: total, icon: 'icon-building-2', color: 'text-brand-blue' },
          { label: 'Total Students', value: students.toLocaleString(), icon: 'icon-users', color: 'text-status-good' },
          { label: 'Teachers', value: teachers, icon: 'icon-user-check', color: 'text-brand-gold' },
          { label: 'Avg Ratio', value: `${ratio}:1`, icon: 'icon-activity', color: 'text-status-warning' },
          { label: 'Critical', value: critical, icon: 'icon-triangle-alert', color: 'text-status-critical' },
        ].map(k => (
          <div key={k.label} className="glass-panel p-4 flex items-center gap-3 animate-slide-up">
            <div className={`${k.icon} text-xl ${k.color}`}></div>
            <div>
              <div className="text-lg font-bold text-text-primary">{k.value}</div>
              <div className="text-xs text-text-tertiary">{k.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Tab bar */}
      <div className="flex items-center justify-between border-b border-surface-border pb-2 overflow-x-auto">
        <div className="flex gap-1">
          {[
            { id: 'distribution', label: 'Health Distribution', icon: 'icon-chart-pie' },
            { id: 'constituency', label: 'By Constituency', icon: 'icon-chart-bar' },
            { id: 'scores', label: 'Score Distribution', icon: 'icon-chart-column-increasing' },
            { id: 'radar', label: 'Constituency Radar', icon: 'icon-hexagon' },
            { id: 'trends', label: 'Trend Analysis', icon: 'icon-trending-up' },
          ].map(t => (
            <button key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-4 py-2 text-xs rounded-t-lg transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'bg-brand-blue/10 text-brand-blue border-b-2 border-brand-gold'
                  : 'text-text-tertiary hover:text-text-secondary'
              }`}>
              <div className={`${t.icon} text-sm`}></div>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chart content */}
      <div className="flex-1 min-h-[300px]">
        {tab === 'distribution' && <HealthChart good={good} warning={warning} critical={critical} />}
        {tab === 'constituency' && <ConstituencyChart schools={schools} constituencies={constituencies} />}
        {tab === 'scores' && <ScoreChart schools={schools} />}
        {tab === 'radar' && <RadarChart schools={schools} />}
        {tab === 'trends' && <TrendChart schools={schools} />}
      </div>

      {/* Data vintage footer */}
      {vintage && (
        <div className="flex items-center justify-between gap-3 px-4 py-2 rounded-lg bg-surface-hover/40 border border-surface-border flex-wrap">
          <div className="flex items-center gap-2 text-[10px] text-text-tertiary">
            <i className="icon-database text-xs text-brand-gold"></i>
            <span>Data vintage: census {vintage.baseCensusYear} &middot; {vintage.baseSchools} base + {vintage.mergedSchools} merged &middot; refreshed {vintage.lastRefresh}</span>
          </div>
          <div className="flex items-center gap-1.5">
            {(vintage.mergedSources || []).map(s => (
              <span key={s} className="inline-flex items-center px-1.5 py-px rounded border border-surface-border text-[9px] text-text-tertiary">{s}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Helper: download chart as PNG ── */
function downloadChart(canvas, filename) {
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

/* ── Health Distribution Doughnut ── */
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
          backgroundColor: ['#10B981', '#F59E0B', '#DC2626'],
          borderColor: ['#10B98188', '#F59E0B88', '#DC262688'],
          borderWidth: 2,
          hoverOffset: 16,
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: '#94a3b8', padding: 16, font: { size: 11 }, usePointStyle: true } },
          tooltip: {
            backgroundColor: '#1e293b', titleColor: '#fff', bodyColor: '#94a3b8', cornerRadius: 8, padding: 12,
            callbacks: {
              label: (ctx) => {
                const total = good + warning + critical;
                return ` ${ctx.label}: ${ctx.raw} schools (${((ctx.raw / total) * 100).toFixed(1)}%)`;
              }
            }
          }
        },
        cutout: '68%',
      }
    });
    return () => { if (chartRef.current) chartRef.current.destroy(); };
  }, [good, warning, critical]);

  return (
    <div className="glass-panel p-6" style={{ height: 400 }}>
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold text-text-primary">School Health Distribution</h3>
        <button onClick={() => downloadChart(canvasRef.current, 'kedis-health-distribution.png')}
          className="icon-btn" title="Download chart"><i className="icon-download text-sm"></i></button>
      </div>
      <canvas ref={canvasRef}></canvas>
    </div>
  );
}

/* ── Schools per Constituency Bar ── */
function ConstituencyChart({ schools = [] }) {
  const canvasRef = React.useRef(null);
  const chartRef = React.useRef(null);

  const constituencyMap = {};
  schools.forEach(s => {
    const name = s.constituency || 'Unknown';
    if (!constituencyMap[name]) constituencyMap[name] = { count: 0, good: 0, warning: 0, critical: 0 };
    constituencyMap[name].count += 1;
    if (s.health === 'good') constituencyMap[name].good += 1;
    if (s.health === 'warning') constituencyMap[name].warning += 1;
    if (s.health === 'critical') constituencyMap[name].critical += 1;
  });

  const labels = Object.keys(constituencyMap);
  const goodData = labels.map(c => constituencyMap[c].good);
  const warningData = labels.map(c => constituencyMap[c].warning);
  const criticalData = labels.map(c => constituencyMap[c].critical);
  const colors = ['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#D4A853', '#06B6D4'];

  React.useEffect(() => {
    if (!canvasRef.current || !window.Chart) return;
    if (chartRef.current) chartRef.current.destroy();
    const ctx = canvasRef.current.getContext('2d');
    chartRef.current = new window.Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          { label: 'Good', data: goodData, backgroundColor: '#10B981', borderRadius: 2 },
          { label: 'Fair', data: warningData, backgroundColor: '#F59E0B', borderRadius: 2 },
          { label: 'Critical', data: criticalData, backgroundColor: '#DC2626', borderRadius: 2 },
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { color: '#94a3b8', padding: 12, font: { size: 10 }, boxWidth: 12, usePointStyle: true } },
          tooltip: { backgroundColor: '#1e293b', titleColor: '#fff', bodyColor: '#94a3b8', cornerRadius: 8, padding: 10,
            callbacks: { label: (ctx) => `${ctx.dataset.label}: ${ctx.raw} schools` }
          }
        },
        scales: {
          x: { stacked: true, ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { display: false } },
          y: { stacked: true, beginAtZero: true, ticks: { color: '#64748b', stepSize: 1 }, grid: { color: 'rgba(255,255,255,0.04)' } }
        }
      }
    });
    return () => { if (chartRef.current) chartRef.current.destroy(); };
  }, [schools]);

  return (
    <div className="glass-panel p-6" style={{ height: 400 }}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-text-primary">Schools per Constituency (Stacked)</h3>
        <button onClick={() => downloadChart(canvasRef.current, 'kedis-constituency-chart.png')}
          className="icon-btn" title="Download chart"><i className="icon-download text-sm"></i></button>
      </div>
      <canvas ref={canvasRef}></canvas>
    </div>
  );
}

/* ── Score Distribution Histogram ── */
function ScoreChart({ schools = [] }) {
  const canvasRef = React.useRef(null);
  const chartRef = React.useRef(null);

  const buckets = [0, 0, 0, 0, 0];
  const bucketLabels = ['0-20%', '21-40%', '41-60%', '61-80%', '81-100%'];
  const bucketColors = ['#DC2626', '#F59E0B', '#D4A853', '#10B981', '#10B981'];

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
          label: 'Schools', data: buckets,
          backgroundColor: bucketColors,
          borderRadius: 6, borderSkipped: false,
          barPercentage: 0.7,
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { backgroundColor: '#1e293b', titleColor: '#fff', bodyColor: '#94a3b8', cornerRadius: 8, padding: 10,
            callbacks: { label: (ctx) => `${ctx.raw} schools` }
          }
        },
        scales: {
          y: { beginAtZero: true, ticks: { color: '#64748b', stepSize: 1 }, grid: { color: 'rgba(255,255,255,0.04)' } },
          x: { ticks: { color: '#94a3b8', font: { size: 11 } }, grid: { display: false } }
        }
      }
    });
    return () => { if (chartRef.current) chartRef.current.destroy(); };
  }, [schools]);

  const avgScore = schools.length ? (schools.reduce((a, s) => a + (s.score || 0), 0) / schools.length).toFixed(1) : 'N/A';
  const sorted = [...schools].sort((a, b) => (a.score || 0) - (b.score || 0));
  const medianScore = schools.length ? sorted[Math.floor(schools.length / 2)]?.score || 0 : 0;

  return (
    <div className="glass-panel p-6" style={{ height: 400 }}>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-text-primary">Score Distribution</h3>
          <div className="flex items-center gap-3 mt-1">
            <span className="text-[10px] text-text-tertiary">Avg: <span className="text-text-primary font-mono">{avgScore}%</span></span>
            <span className="text-[10px] text-text-tertiary">Median: <span className="text-text-primary font-mono">{medianScore}%</span></span>
            <span className="text-[10px] text-text-tertiary">Range: <span className="text-text-primary font-mono">{sorted[0]?.score || 0}% - {sorted[sorted.length-1]?.score || 0}%</span></span>
          </div>
        </div>
        <button onClick={() => downloadChart(canvasRef.current, 'kedis-score-distribution.png')}
          className="icon-btn" title="Download chart"><i className="icon-download text-sm"></i></button>
      </div>
      <canvas ref={canvasRef}></canvas>
    </div>
  );
}

/* ── Constituency Radar Chart ── */
function RadarChart({ schools = [] }) {
  const canvasRef = React.useRef(null);
  const chartRef = React.useRef(null);

  // Aggregate metrics by constituency
  const constMap = {};
  schools.forEach(s => {
    const name = s.constituency || 'Unknown';
    if (!constMap[name]) constMap[name] = { count: 0, score: 0, students: 0, teachers: 0, good: 0 };
    constMap[name].count++;
    constMap[name].score += s.score || 0;
    constMap[name].students += s.capacity?.students || 0;
    constMap[name].teachers += s.capacity?.teachers || 0;
    if (s.health === 'good') constMap[name].good++;
  });

  const labels = Object.keys(constMap);
  // Metrics normalized to 0-100 for radar comparison
  const scoreMetric = labels.map(c => constMap[c].count > 0 ? Math.round(constMap[c].score / constMap[c].count) : 0);
  const avgStudents = labels.map(c => constMap[c].count > 0 ? Math.min(100, Math.round((constMap[c].students / constMap[c].count) * 1.5)) : 0);
  const healthMetric = labels.map(c => constMap[c].count > 0 ? Math.round((constMap[c].good / constMap[c].count) * 100) : 0);
  const avgRatio = labels.map(c => {
    if (c.teachers === 0 || constMap[c].count === 0) return 0;
    const ratio = constMap[c].students / constMap[c].teachers;
    return Math.min(100, Math.round(ratio * 2));
  });

  const radarColors = ['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#D4A853'];

  React.useEffect(() => {
    if (!canvasRef.current || !window.Chart) return;
    if (chartRef.current) chartRef.current.destroy();
    const ctx = canvasRef.current.getContext('2d');
    chartRef.current = new window.Chart(ctx, {
      type: 'radar',
      data: {
        labels: ['Avg Score', 'Avg Enrollment', 'Health Index', 'Student:Teacher Ratio'],
        datasets: labels.map((c, i) => ({
          label: c,              data: [scoreMetric[i], avgStudents[i], healthMetric[i], avgRatio[i]],
          backgroundColor: radarColors[i % radarColors.length] + '20',
          borderColor: radarColors[i % radarColors.length],
          borderWidth: 2,
          pointBackgroundColor: radarColors[i % radarColors.length],
          pointBorderColor: '#0D111C',
          pointBorderWidth: 2,
          pointRadius: 4,
        }))
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: '#94a3b8', padding: 16, font: { size: 11 }, usePointStyle: true } },
          tooltip: { backgroundColor: '#1e293b', titleColor: '#fff', bodyColor: '#94a3b8', cornerRadius: 8, padding: 10 }
        },
        scales: {
          r: {
            angleLines: { color: 'rgba(255,255,255,0.06)' },
            grid: { color: 'rgba(255,255,255,0.06)' },
            pointLabels: { color: '#94a3b8', font: { size: 10 } },
            ticks: { color: '#64748b', backdropColor: 'transparent', stepSize: 20 },
            min: 0, max: 100,
          }
        }
      }
    });
    return () => { if (chartRef.current) chartRef.current.destroy(); };
  }, [schools]);

  return (
    <div className="glass-panel p-6" style={{ height: 420 }}>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-text-primary">Constituency Performance Radar</h3>
          <p className="text-[10px] text-text-tertiary mt-0.5">Comparative metrics across constituencies</p>
        </div>
        <button onClick={() => downloadChart(canvasRef.current, 'kedis-radar-chart.png')}
          className="icon-btn" title="Download chart"><i className="icon-download text-sm"></i></button>
      </div>
      <canvas ref={canvasRef}></canvas>
    </div>
  );
}

/* ── Trend Analysis ── */
function TrendChart({ schools = [] }) {
  const canvasRef = React.useRef(null);
  const chartRef = React.useRef(null);

  // Group by score ranges to simulate trend (we only have snapshot data)
  const scoreBuckets = { '0-20': 0, '21-40': 0, '41-60': 0, '61-80': 0, '81-100': 0 };
  schools.forEach(s => {
    const sc = s.score || 0;
    if (sc <= 20) scoreBuckets['0-20']++;
    else if (sc <= 40) scoreBuckets['21-40']++;
    else if (sc <= 60) scoreBuckets['41-60']++;
    else if (sc <= 80) scoreBuckets['61-80']++;
    else scoreBuckets['81-100']++;
  });

  React.useEffect(() => {
    if (!canvasRef.current || !window.Chart) return;
    if (chartRef.current) chartRef.current.destroy();
    const ctx = canvasRef.current.getContext('2d');

    // Create gradient fill
    const gradient = ctx.createLinearGradient(0, 0, 0, 300);
    gradient.addColorStop(0, 'rgba(59,130,246,0.3)');
    gradient.addColorStop(1, 'rgba(59,130,246,0.01)');

    chartRef.current = new window.Chart(ctx, {
      type: 'line',
      data: {
        labels: Object.keys(scoreBuckets),
        datasets: [{
          label: 'School Count',
          data: Object.values(scoreBuckets),
          borderColor: '#3B82F6',
          backgroundColor: gradient,
          fill: true,
          tension: 0.4,
          pointBackgroundColor: '#3B82F6',
          pointBorderColor: '#0D111C',
          pointBorderWidth: 2,
          pointRadius: 5,
          pointHoverRadius: 7,
          borderWidth: 3,
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { backgroundColor: '#1e293b', titleColor: '#fff', bodyColor: '#94a3b8', cornerRadius: 8, padding: 10,
            callbacks: { label: (ctx) => `${ctx.raw} schools` }
          }
        },
        scales: {
          y: { beginAtZero: true, ticks: { color: '#64748b', stepSize: 1 }, grid: { color: 'rgba(255,255,255,0.04)' } },
          x: { ticks: { color: '#94a3b8', font: { size: 11 } }, grid: { display: false } }
        },
        interaction: { intersect: false, mode: 'index' }
      }
    });
    return () => { if (chartRef.current) chartRef.current.destroy(); };
  }, [schools]);

  return (
    <div className="glass-panel p-6" style={{ height: 400 }}>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-text-primary">Score Trend Analysis</h3>
          <p className="text-[10px] text-text-tertiary mt-0.5">Distribution of schools by score range</p>
        </div>
        <button onClick={() => downloadChart(canvasRef.current, 'kedis-trend-chart.png')}
          className="icon-btn" title="Download chart"><i className="icon-download text-sm"></i></button>
      </div>
      <canvas ref={canvasRef}></canvas>
    </div>
  );
}
