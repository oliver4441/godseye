/* ── Inspections Management View ──────────────────────────── */
const { useState, useMemo } = React;

const STATUS_CONFIG = {
  completed: { label: 'Completed', color: '#10B981', bg: 'bg-status-good-bg', text: 'text-status-good', border: 'border-status-good-border' },
  pending: { label: 'Pending', color: '#F59E0B', bg: 'bg-status-warning-bg', text: 'text-status-warning', border: 'border-status-warning-border' },
  overdue: { label: 'Overdue', color: '#DC2626', bg: 'bg-status-critical-bg', text: 'text-status-critical', border: 'border-status-critical-border' },
  scheduled: { label: 'Scheduled', color: '#3B82F6', bg: 'bg-brand-blue/10', text: 'text-brand-blue', border: 'border-brand-blue/20' },
  draft: { label: 'Draft', color: '#64748B', bg: 'bg-surface-hover', text: 'text-text-tertiary', border: 'border-surface-border' },
};

// Mock inspection data — replace with API call when backend is ready
function generateMockInspections(schools) {
  const inspectors = ['John Kiprono', 'Mary Chelangat', 'Peter Langat', 'Jane Towett', 'Ann Chepkorir', 'Sammy Kiprop'];
  const statuses = ['completed', 'pending', 'overdue', 'scheduled', 'draft'];
  const results = ['pass', 'conditional', 'fail'];
  const now = new Date();

  const items = [];
  for (let i = 0; i < 24; i++) {
    const school = schools[i % schools.length];
    const daysAgo = Math.floor(Math.random() * 60);
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    const status = statuses[Math.floor(Math.random() * statuses.length)];
    items.push({
      id: i + 1,
      schoolId: school.id,
      schoolName: school.name,
      constituency: school.constituency || 'Unknown',
      inspector: inspectors[Math.floor(Math.random() * inspectors.length)],
      date: d.toISOString().split('T')[0],
      status,
      result: status === 'completed' ? results[Math.floor(Math.random() * results.length)] : null,
      score: status === 'completed' ? Math.floor(Math.random() * 40) + 50 : null,
      type: Math.random() > 0.5 ? 'Routine' : 'Follow-up',
      notes: status === 'completed' ? 'Inspection completed. Report filed.' : status === 'overdue' ? 'Inspection past due date.' : '',
    });
  }
  return items.sort((a, b) => new Date(b.date) - new Date(a.date));
}

function InspectionsView({ schools = [] }) {
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState('date');
  const [sortDir, setSortDir] = useState('desc');

  // Initialize mock data once using useRef to prevent regeneration on re-renders
  const inspectionsRef = React.useRef(null);
  if (!inspectionsRef.current) {
    inspectionsRef.current = generateMockInspections(schools);
  }
  const inspections = inspectionsRef.current;

  // Stats
  const stats = useMemo(() => {
    const total = inspections.length;
    const completed = inspections.filter(i => i.status === 'completed').length;
    const pending = inspections.filter(i => i.status === 'pending' || i.status === 'scheduled').length;
    const overdue = inspections.filter(i => i.status === 'overdue').length;
    const passRate = completed > 0
      ? Math.round((inspections.filter(i => i.result === 'pass').length / completed) * 100)
      : 0;
    return { total, completed, pending, overdue, passRate };
  }, [inspections]);

  // Priority order for status sorting (severity-based)
  const STATUS_PRIORITY = { overdue: 0, pending: 1, scheduled: 2, draft: 3, completed: 4 };

  // Filter + sort
  const filtered = useMemo(() => {
    let items = inspections.filter(i => {
      if (statusFilter && i.status !== statusFilter) return false;
      if (search && !i.schoolName.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
    items.sort((a, b) => {
      let va, vb;
      switch (sortKey) {
        case 'date': va = a.date; vb = b.date; break;
        case 'school': va = a.schoolName; vb = b.schoolName; break;
        case 'status': va = STATUS_PRIORITY[a.status] || 99; vb = STATUS_PRIORITY[b.status] || 99; break;
        case 'score': va = a.score || 0; vb = b.score || 0; break;
        default: va = a.date; vb = b.date;
      }
      if (va < vb) return sortDir === 'asc' ? -1 : 1;
      if (va > vb) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return items;
  }, [inspections, statusFilter, search, sortKey, sortDir]);

  const toggleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('asc'); }
  };

  // Export current (filtered) list to CSV
  const exportCSV = () => {
    const headers = ['School','Date','Inspector','Type','Status','Result','Score'];
    const rows = filtered.map(i => [
      i.schoolName, i.date, i.inspector, i.type,
      (STATUS_CONFIG[i.status] || {}).label || i.status,
      i.result || '', i.score ?? ''
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'kedis_inspections.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  // Open the field agent portal where a new inspection is created
  const newInspection = () => {
    window.open('/field-dashboard.html', '_blank');
  };

  const sortIndicator = (key) => {
    if (sortKey !== key) return '';
    return sortDir === 'asc' ? ' ↑' : ' ↓';
  };

  const StatCard = ({ label, value, color, icon }) => (
    <div className="glass-panel p-4 flex items-center gap-3 animate-slide-up">
      <div className={`${icon} text-xl ${color}`}></div>
      <div>
        <div className="text-lg font-bold text-text-primary">{value}</div>
        <div className="text-xs text-text-tertiary">{label}</div>
      </div>
    </div>
  );

  return (
    <div className="h-full flex flex-col gap-4 overflow-y-auto scrollbar-thin pr-1 animate-fade-in">
      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <StatCard label="Total Inspections" value={stats.total} color="text-brand-blue" icon="icon-clipboard-check" />
        <StatCard label="Completed" value={stats.completed} color="text-status-good" icon="icon-circle-check" />
        <StatCard label="Pending / Scheduled" value={stats.pending} color="text-status-warning" icon="icon-clock" />
        <StatCard label="Overdue" value={stats.overdue} color="text-status-critical" icon="icon-triangle-alert" />
        <StatCard label="Pass Rate" value={`${stats.passRate}%`} color="text-brand-gold" icon="icon-trending-up" />
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-text-primary">Inspection Records</h3>
          <span className="text-[10px] bg-brand-blue/10 text-brand-blue px-2 py-0.5 rounded-full font-medium">{filtered.length}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <i className="icon-search absolute left-2.5 top-1/2 -translate-y-1/2 text-text-tertiary text-xs pointer-events-none"></i>
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search school..."
              className="h-8 pl-8 pr-3 bg-surface-hover/60 border border-surface-border rounded-lg text-xs text-text-primary placeholder-text-tertiary focus:outline-none focus:border-brand-blue/40 w-44" />
          </div>
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
            className="h-8 bg-surface-hover/60 border border-surface-border rounded-lg px-3 text-xs text-text-tertiary focus:outline-none focus:border-brand-blue/40">
            <option value="">All Status</option>
            {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <button onClick={exportCSV} className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-text-tertiary hover:text-text-primary bg-surface-hover hover:bg-surface-elevated rounded-lg transition-colors">
            <i className="icon-download text-xs"></i>
            Export CSV
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="glass-panel p-0 flex-1 overflow-hidden flex flex-col">
        <div className="flex-1 overflow-x-auto overflow-y-auto scrollbar-thin">
          <table className="w-full text-sm min-w-[760px] md:min-w-0">
            <thead className="sticky top-0 bg-surface-deepest z-10">
              <tr className="border-b border-surface-border">
                <th onClick={() => toggleSort('school')}
                  className="text-left py-2.5 px-3 font-semibold text-[10px] text-text-tertiary uppercase tracking-wider cursor-pointer hover:text-text-secondary select-none whitespace-nowrap">
                  School{sortIndicator('school')}
                </th>
                <th onClick={() => toggleSort('date')}
                  className="text-left py-2.5 px-3 font-semibold text-[10px] text-text-tertiary uppercase tracking-wider cursor-pointer hover:text-text-secondary select-none whitespace-nowrap hidden md:table-cell">
                  Date{sortIndicator('date')}
                </th>
                <th className="text-left py-2.5 px-3 font-semibold text-[10px] text-text-tertiary uppercase tracking-wider whitespace-nowrap hidden lg:table-cell">
                  Inspector
                </th>
                <th className="text-left py-2.5 px-3 font-semibold text-[10px] text-text-tertiary uppercase tracking-wider whitespace-nowrap hidden lg:table-cell">
                  Type
                </th>
                <th onClick={() => toggleSort('status')}
                  className="text-left py-2.5 px-3 font-semibold text-[10px] text-text-tertiary uppercase tracking-wider cursor-pointer hover:text-text-secondary select-none whitespace-nowrap">
                  Status{sortIndicator('status')}
                </th>
                <th onClick={() => toggleSort('score')}
                  className="text-right py-2.5 px-3 font-semibold text-[10px] text-text-tertiary uppercase tracking-wider cursor-pointer hover:text-text-secondary select-none whitespace-nowrap">
                  Score{sortIndicator('score')}
                </th>
                <th className="text-right py-2.5 px-3 font-semibold text-[10px] text-text-tertiary uppercase tracking-wider whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan="7" className="text-center py-16 text-text-muted text-xs">No inspections match your filters</td></tr>
              ) : filtered.map(insp => {
                const sc = STATUS_CONFIG[insp.status] || STATUS_CONFIG.draft;
                return (
                  <tr key={insp.id}
                    className="border-b border-surface-divider hover:bg-surface-hover transition-colors group">
                    <td className="py-2.5 px-3">
                      <div className="text-xs text-text-primary group-hover:text-white transition-colors font-medium truncate max-w-[200px]">{insp.schoolName}</div>
                      <div className="text-[10px] text-text-tertiary mt-0.5">{insp.constituency}</div>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-text-tertiary hidden md:table-cell font-mono">{insp.date}</td>
                    <td className="py-2.5 px-3 text-xs text-text-tertiary hidden lg:table-cell">{insp.inspector}</td>
                    <td className="py-2.5 px-3 text-xs text-text-tertiary hidden lg:table-cell">
                      <span className="badge-neutral text-[10px]">{insp.type}</span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-medium ${sc.bg} ${sc.text} ${sc.border}`}>
                        <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: sc.color }}></div>
                        {sc.label}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {insp.score !== null ? (
                        <span className={`text-xs font-mono font-semibold ${insp.score >= 70 ? 'text-status-good' : insp.score >= 50 ? 'text-status-warning' : 'text-status-critical'}`}>
                          {insp.score}%
                        </span>
                      ) : (
                        <span className="text-xs text-text-muted">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button onClick={() => window.open('/school.html?id=' + insp.schoolId, '_blank')}
                        className="text-[10px] text-brand-blue hover:text-brand-blue-deep font-medium transition-colors">
                        View
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-surface-border shrink-0">
          <span className="text-[10px] text-text-tertiary">{filtered.length} inspection records</span>
          <button onClick={newInspection} className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-blue hover:bg-brand-blue-deep text-white rounded-lg text-xs font-medium transition-all shadow-glow-primary">
            <i className="icon-plus text-xs"></i>
            New Inspection
          </button>
        </div>
      </div>
    </div>
  );
}
