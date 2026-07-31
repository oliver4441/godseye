/* ── Reports Center View ──────────────────────────────────── */
const { useState, useMemo, useCallback } = React;

const REPORT_TYPES = [
  { id: 'performance', label: 'School Performance', icon: 'icon-trending-up', desc: 'Academic scores, health status, and overall performance metrics' },
  { id: 'infrastructure', label: 'Infrastructure Assessment', icon: 'icon-building-2', desc: 'Facility conditions, classrooms, washrooms, and sports fields' },
  { id: 'staffing', label: 'Staffing Overview', icon: 'icon-users', desc: 'Teacher deployment, student-teacher ratios, and staffing gaps' },
  { id: 'inspections', label: 'Inspection Summary', icon: 'icon-clipboard-check', desc: 'Inspection records, pass rates, and compliance status' },
];

/* ── CSV Export Helper ── */
function exportToCSV(headers, rows, filename) {
  const quote = (v) => {
    const s = String(v);
    // Quote if contains commas, quotes, newlines, spaces, or percent signs
    if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes(' ') || s.includes('%')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csv = [
    headers.map(quote).join(','),
    ...rows.map(r => r.map(quote).join(','))
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function ReportsView({ schools = [], vintage = null }) {
  const [reportType, setReportType] = useState('performance');
  const [showFreshness, setShowFreshness] = useState(true);
  const [constituencyFilter, setConstituencyFilter] = useState('');
  const [sortOrder, setSortOrder] = useState('all');
  const [isGenerating, setIsGenerating] = useState(false);

  // Get unique constituencies
  const constituencies = useMemo(() =>
    [...new Set(schools.map(s => s.constituency).filter(Boolean))].sort(),
    [schools]
  );

  // Filtered + sorted data
  const filtered = useMemo(() => {
    let items = constituencyFilter
      ? schools.filter(s => s.constituency === constituencyFilter)
      : [...schools];

    switch (sortOrder) {
      case 'score-desc': items.sort((a, b) => (b.score || 0) - (a.score || 0)); break;
      case 'score-asc': items.sort((a, b) => (a.score || 0) - (b.score || 0)); break;
      case 'alpha': items.sort((a, b) => a.name.localeCompare(b.name)); break;
    }
    return items;
  }, [schools, constituencyFilter, sortOrder]);

  // Compute report data
  const report = useMemo(() => {
    const total = filtered.length;
    const students = filtered.reduce((a, s) => a + (s.capacity?.students || 0), 0);
    const teachers = filtered.reduce((a, s) => a + (s.capacity?.teachers || 0), 0);
    const ratio = teachers > 0 ? (students / teachers).toFixed(1) : 'N/A';
    const good = filtered.filter(s => s.health === 'good').length;
    const warning = filtered.filter(s => s.health === 'warning').length;
    const critical = filtered.filter(s => s.health === 'critical').length;
    const avgScore = total > 0 ? Math.round(filtered.reduce((a, s) => a + (s.score || 0), 0) / total) : 0;
    const bySource = {};
    filtered.forEach(s => { bySource[s.source || 'Census 2010'] = (bySource[s.source || 'Census 2010'] || 0) + 1; });

    const schoolsByPhase = {};
    filtered.forEach(s => {
      const p = s.phase || 'Unknown';
      schoolsByPhase[p] = (schoolsByPhase[p] || 0) + 1;
    });

    const illHealth = filtered.filter(s => {
      const fac = s.facilities || {};
      return Object.values(fac).some(f => f?.rating === 'critical');
    });

    return { total, students, teachers, ratio, good, warning, critical, avgScore, schoolsByPhase, bySource, illHealthCount: illHealth.length };
  }, [filtered]);

  // Generate table rows for current report type
  const tableData = useMemo(() => {
    switch (reportType) {
      case 'performance':
        return {
          headers: ['School Name', 'Phase', 'Constituency', 'Health', 'Score (%)', 'Students', 'Teachers', 'Ratio'],
          rows: filtered.map(s => [
            s.name, s.phase || '-', s.constituency || '-',
            (s.health || '').charAt(0).toUpperCase() + (s.health || '').slice(1),
            s.score || 0, s.capacity?.students || 0, s.capacity?.teachers || 0,
            s.capacity?.ratio || 'N/A'
          ]),
          filename: 'kedis_school_performance'
        };
      case 'infrastructure':
        return {
          headers: ['School Name', 'Constituency', 'Classrooms', 'Washrooms', 'Sports Fields', 'Overall Health'],
          rows: filtered.map(s => {
            const fac = s.facilities || {};
            return [
              s.name, s.constituency || '-',
              (fac.classrooms?.rating || 'unknown').charAt(0).toUpperCase() + (fac.classrooms?.rating || 'unknown').slice(1),
              (fac.washrooms?.rating || 'unknown').charAt(0).toUpperCase() + (fac.washrooms?.rating || 'unknown').slice(1),
              (fac.sportsFields?.rating || 'unknown').charAt(0).toUpperCase() + (fac.sportsFields?.rating || 'unknown').slice(1),
              (s.health || '').charAt(0).toUpperCase() + (s.health || '').slice(1)
            ];
          }),
          filename: 'kedis_infrastructure_assessment'
        };
      case 'staffing':
        return {
          headers: ['School Name', 'Constituency', 'Phase', 'Students', 'Teachers', 'Ratio', 'Status'],
          rows: filtered.map(s => {
            const ratio = s.capacity?.ratio;
            const ratioNum = parseFloat(ratio);
            const status = ratioNum > 40 ? 'Understaffed' : ratioNum > 30 ? 'Adequate' : 'Well-Staffed';
            return [
              s.name, s.constituency || '-', s.phase || '-',
              s.capacity?.students || 0, s.capacity?.teachers || 0,
              s.capacity?.ratio || 'N/A', status
            ];
          }),
          filename: 'kedis_staffing_overview'
        };
      case 'inspections':
        return {
          headers: ['School Name', 'Constituency', 'Health', 'Score', 'Last Inspection', 'Facility Status'],
          rows: filtered.map(s => {
            const fac = s.facilities || {};
            const criticalCount = Object.values(fac).filter(f => f?.rating === 'critical').length;
            return [
              s.name, s.constituency || '-',
              (s.health || '').charAt(0).toUpperCase() + (s.health || '').slice(1),
              s.score || 0, 'Pending', criticalCount > 0 ? `${criticalCount} Issues` : 'Compliant'
            ];
          }),
          filename: 'kedis_inspection_summary'
        };
      default:
        return { headers: [], rows: [], filename: 'kedis_report' };
    }
  }, [reportType, filtered]);

  const handleExport = useCallback(() => {
    exportToCSV(tableData.headers, tableData.rows, tableData.filename);
  }, [tableData]);

  const handleExportPDF = useCallback(() => {
    exportToPDF({
      title: `${REPORT_TYPES.find(rt => rt.id === reportType)?.label || 'KEDIS'} Report — Kericho County`,
      subtitle: `${tableData.rows.length} records · ${report.avgScore}% avg score`,
      headers: tableData.headers,
      rows: tableData.rows,
      filename: tableData.filename,
    });
  }, [tableData, reportType, report]);

  const handleGenerateReport = useCallback(() => {
    setIsGenerating(true);
    // Simulate report generation
    setTimeout(() => {
      setIsGenerating(false);
      handleExport();
    }, 800);
  }, [handleExport]);

  /* ── Stat card ── */
  const StatCard = ({ label, value, accent, icon }) => (
    <div className="glass-panel p-4 text-center animate-slide-up">
      <div className={`${icon} text-xl ${accent || 'text-text-secondary'} mb-2`}></div>
      <div className={`text-2xl font-bold ${accent || 'text-text-primary'}`}>{value}</div>
      <div className="text-[10px] text-text-tertiary uppercase tracking-wider mt-0.5">{label}</div>
    </div>
  );

  return (
    <div className="h-full flex flex-col gap-4 overflow-y-auto scrollbar-thin pr-1 animate-fade-in">
      {/* Data Freshness — census vintage, sources, refresh date */}
      {vintage && (
        <div className="glass-panel p-3 border-brand-gold/15 bg-brand-gold/[0.03]">
          <button onClick={() => setShowFreshness(s => !s)} className="flex items-center justify-between w-full text-left">
            <div className="flex items-center gap-2">
              <i className="icon-database text-sm text-brand-gold"></i>
              <span className="text-xs font-semibold text-text-primary uppercase tracking-wider">Data Freshness</span>
            </div>
            <i className={`icon-chevron-down text-xs text-text-tertiary transition-transform duration-200 ${showFreshness ? 'rotate-180' : ''}`}></i>
          </button>
          {showFreshness && (
            <>
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="bg-surface-hover/50 rounded-lg px-3 py-2">
                <div className="text-[9px] text-text-tertiary uppercase tracking-wider mb-0.5">Base Census</div>
                <div className="text-sm font-bold text-text-primary">{vintage.baseCensusYear}</div>
              </div>
              <div className="bg-surface-hover/50 rounded-lg px-3 py-2">
                <div className="text-[9px] text-text-tertiary uppercase tracking-wider mb-0.5">Last Refresh</div>
                <div className="text-sm font-bold text-text-primary">{vintage.lastRefresh}</div>
              </div>
              <div className="bg-surface-hover/50 rounded-lg px-3 py-2">
                <div className="text-[9px] text-text-tertiary uppercase tracking-wider mb-0.5">Base / Merged</div>
                <div className="text-sm font-bold text-text-primary">{vintage.baseSchools} + {vintage.mergedSchools}</div>
              </div>
              <div className="bg-surface-hover/50 rounded-lg px-3 py-2">
                <div className="text-[9px] text-text-tertiary uppercase tracking-wider mb-0.5">Sources</div>
                <div className="flex flex-wrap gap-1 mt-0.5">
                  {(vintage.mergedSources || []).map(s => (
                    <span key={s} className="inline-flex items-center px-1.5 py-px rounded border border-surface-border text-[9px] text-text-tertiary">{s}</span>
                  ))}
                </div>
              </div>
            </div>
            {Object.keys(report.bySource).length > 1 && (
              <div className="mt-2.5 flex items-center gap-2 flex-wrap">
                <span className="text-[9px] text-text-tertiary uppercase tracking-wider">In view:</span>
                {Object.entries(report.bySource).sort((a, b) => b[1] - a[1]).map(([src, n]) => (
                  <span key={src} className="inline-flex items-center gap-1 px-1.5 py-px rounded border border-surface-border text-[9px] text-text-tertiary">
                    <i className="icon-database text-[9px]"></i> {src} × {n}
                  </span>
                ))}
              </div>
            )}
            </>
          )}
        </div>
      )}

      {/* Report Type Selector */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {REPORT_TYPES.map(rt => (
          <button key={rt.id} onClick={() => setReportType(rt.id)}
            className={`glass-panel p-3 text-left transition-all duration-200 ${
              reportType === rt.id
                ? 'ring-2 ring-brand-gold/40 border-brand-gold/30'
                : 'hover:border-surface-border-medium'
            }`}>
            <div className={`${rt.icon} text-base ${reportType === rt.id ? 'text-brand-gold' : 'text-text-tertiary'} mb-1.5`}></div>
            <div className={`text-xs font-semibold ${reportType === rt.id ? 'text-text-primary' : 'text-text-secondary'}`}>{rt.label}</div>
            <div className="text-[10px] text-text-muted mt-0.5 leading-tight">{rt.desc}</div>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <label className="text-[10px] text-text-tertiary uppercase tracking-wider font-semibold">Constituency</label>
          <select value={constituencyFilter} onChange={e => setConstituencyFilter(e.target.value)}
            className="h-8 bg-surface-hover/60 border border-surface-border rounded-lg px-3 text-xs text-text-primary focus:outline-none focus:border-brand-blue/40">
            <option value="">All Constituencies</option>
            {constituencies.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-[10px] text-text-tertiary uppercase tracking-wider font-semibold">Sort</label>
          <select value={sortOrder} onChange={e => setSortOrder(e.target.value)}
            className="h-8 bg-surface-hover/60 border border-surface-border rounded-lg px-3 text-xs text-text-primary focus:outline-none focus:border-brand-blue/40">
            <option value="all">All Data</option>
            <option value="score-desc">Highest Score</option>
            <option value="score-asc">Lowest Score</option>
            <option value="alpha">Alphabetical</option>
          </select>
        </div>
        {constituencyFilter && (
          <button onClick={() => setConstituencyFilter('')}
            className="text-[10px] text-text-tertiary hover:text-text-primary px-2 py-1 hover:bg-surface-hover rounded transition-colors">
            Clear filter
          </button>
        )}
        <span className="text-[10px] text-text-muted ml-auto">{report.avgScore}% avg score · {report.total} schools</span>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        <StatCard label="Total Schools" value={report.total} accent="text-brand-blue" icon="icon-building-2" />
        <StatCard label="Total Students" value={report.students.toLocaleString()} accent="text-status-good" icon="icon-users" />
        <StatCard label="Teachers" value={report.teachers} accent="text-brand-gold" icon="icon-user-check" />
        <StatCard label="Avg Score" value={`${report.avgScore}%`} accent={report.avgScore >= 70 ? 'text-status-good' : report.avgScore >= 50 ? 'text-status-warning' : 'text-status-critical'} icon="icon-award" />
        <StatCard label="Health Index" value={`${Math.round((report.good / Math.max(report.total, 1)) * 100)}%`} accent="text-status-good" icon="icon-activity" />
        <StatCard label="Critical Schools" value={report.critical} accent="text-status-critical" icon="icon-triangle-alert" />
      </div>

      {/* Distribution Mini Bars */}
      <div className="glass-panel p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-text-primary uppercase tracking-wider">Health Distribution</h3>
          <span className="text-[10px] text-text-muted">{report.good} Good · {report.warning} Fair · {report.critical} Critical</span>
        </div>
        <div className="flex h-3 rounded-full overflow-hidden gap-0.5">
          <div className="h-full rounded-l-sm" style={{
            flex: report.good / Math.max(report.total, 1),
            background: '#10B981'
          }}></div>
          <div className="h-full" style={{
            flex: report.warning / Math.max(report.total, 1),
            background: '#F59E0B'
          }}></div>
          <div className="h-full rounded-r-sm" style={{
            flex: report.critical / Math.max(report.total, 1),
            background: '#DC2626'
          }}></div>
        </div>
        {/* Phase distribution */}
        {Object.keys(report.schoolsByPhase).length > 1 && (
          <div className="flex items-center gap-3 mt-2 text-[10px] text-text-tertiary">
            {Object.entries(report.schoolsByPhase).map(([phase, count]) => (
              <span key={phase}>{phase}: {count}</span>
            ))}
          </div>
        )}
      </div>

      {/* Data Table */}
      <div className="glass-panel p-0 flex-1 overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-surface-border shrink-0">
          <h3 className="text-xs font-semibold text-text-primary uppercase tracking-wider">
            {REPORT_TYPES.find(rt => rt.id === reportType)?.label} — {tableData.rows.length} records
          </h3>
          <div className="flex items-center gap-2">
            <button onClick={handleExport}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-text-tertiary hover:text-text-primary bg-surface-hover hover:bg-surface-elevated rounded-lg transition-colors">
              <i className="icon-download text-xs"></i>
              Export CSV
            </button>
            <button onClick={handleExportPDF}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-text-tertiary hover:text-text-primary bg-surface-hover hover:bg-surface-elevated rounded-lg transition-colors">
              <i className="icon-file-text text-xs"></i>
              Export PDF
            </button>
            <button onClick={handleGenerateReport} disabled={isGenerating || tableData.rows.length === 0}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                isGenerating
                  ? 'bg-brand-blue/50 text-white cursor-wait'
                  : 'bg-brand-blue hover:bg-brand-blue-deep text-white shadow-glow-primary'
              }`}>
              {isGenerating ? (
                <><i className="icon-loader inline-block animate-spin text-xs"></i> Generating...</>
              ) : (
                <><i className="icon-file-text text-xs"></i> Generate Report</>
              )}
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-x-auto overflow-y-auto scrollbar-thin">
          {tableData.rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <i className="icon-file-text text-3xl text-text-muted mb-3"></i>
              <p className="text-sm text-text-tertiary">No data matches your filters</p>
              <p className="text-xs text-text-muted mt-1">Try changing the constituency filter</p>
            </div>
          ) : (
            <table className="w-full text-sm min-w-[820px] md:min-w-0">
              <thead className="sticky top-0 bg-surface-deepest z-10">
                <tr className="border-b border-surface-border">
                  {tableData.headers.map((h, i) => (
                    <th key={i}
                      className={`text-left py-2.5 px-3 font-semibold text-[10px] text-text-tertiary uppercase tracking-wider whitespace-nowrap ${
                        i === tableData.headers.length - 1 ? 'text-right' : ''
                      }`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableData.rows.slice(0, 100).map((row, ri) => (
                  <tr key={ri} className="border-b border-surface-divider hover:bg-surface-hover transition-colors">
                    {row.map((cell, ci) => (
                      <td key={ci} className={`py-2 px-3 text-xs ${
                        ci === 0 ? 'text-text-primary font-medium' :
                        ci === row.length - 1 ? 'text-right text-text-secondary font-mono' :
                        'text-text-tertiary'
                      }`}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {tableData.rows.length > 100 && (
          <div className="px-4 py-2 border-t border-surface-border text-[10px] text-text-muted text-center">
            Showing first 100 of {tableData.rows.length} records. Export CSV for full data.
          </div>
        )}
      </div>
    </div>
  );
}
