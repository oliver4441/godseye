/* KEDIS Mode Details Drawer — interactive legend, explanation, filtering, and stats for the 9 Map Intelligence Modes.
 */
const { useMemo } = React;

const MODE_CONFIGS = {
  health: {
    title: 'School Health Mode',
    icon: 'icon-heart-pulse',
    color: 'text-emerald-400',
    desc: 'Visualizes overall institutional health status derived from facility audits, student outcomes, and infrastructure adequacy.',
    legend: [
      { label: 'Good (Score 75–100%)', color: '#10B981', desc: 'Fully compliant, adequate facilities' },
      { label: 'Fair / Warning (Score 50–74%)', color: '#F59E0B', desc: 'Minor defects, monitoring required' },
      { label: 'Critical (Score < 50%)', color: '#EF4444', desc: 'Urgent intervention needed' },
    ],
    filters: ['all', 'good', 'warning', 'critical'],
  },
  infrastructure: {
    title: 'Infrastructure Deficiencies Mode',
    icon: 'icon-hammer',
    color: 'text-amber-400',
    desc: 'Analyzes structural defects across classrooms, laboratories, sanitation blocks, and perimeter security fencing.',
    legend: [
      { label: 'Sound Infrastructure', color: '#10B981', desc: 'All structures in good repair' },
      { label: 'Moderate Maintenance Due', color: '#F59E0B', desc: '1–2 facilities require repair' },
      { label: 'Severe Deficiencies', color: '#EF4444', desc: 'Critical classroom/sanitation hazards' },
    ],
    filters: ['all', 'sound', 'maintenance', 'severe'],
  },
  capacity: {
    title: 'Capacity & Staffing Pressure Mode',
    icon: 'icon-chart-column',
    color: 'text-blue-400',
    desc: 'Examines student-teacher and student-classroom ratios compared to the national benchmark (25:1). 3D column height shows student body volume.',
    legend: [
      { label: 'Optimal Ratio (≤ 25:1)', color: '#10B981', desc: 'Within MOE national benchmark' },
      { label: 'Staffing Pressure (26–40:1)', color: '#F59E0B', desc: 'Elevated teacher load' },
      { label: 'Severe Crisis (> 40:1)', color: '#EF4444', desc: 'Acute teacher shortage' },
    ],
    filters: ['all', 'optimal', 'pressure', 'crisis'],
  },
  risk: {
    title: 'Composite Risk Mode',
    icon: 'icon-shield-alert',
    color: 'text-red-400',
    desc: 'Combines structural risk, flood/landslide susceptibility, sanitation hazards, and lack of emergency egress into a single risk index.',
    legend: [
      { label: 'Low Vulnerability', color: '#10B981', desc: 'Safe compound, secure perimeter' },
      { label: 'Medium Risk', color: '#F59E0B', desc: 'Moderate hazard exposure' },
      { label: 'High / Critical Risk', color: '#EF4444', desc: 'Immediate intervention candidate' },
    ],
    filters: ['all', 'low', 'medium', 'high'],
  },
  accessibility: {
    title: 'Accessibility & Road Connectivity Mode',
    icon: 'icon-navigation',
    color: 'text-purple-400',
    desc: 'Maps road access types (tarmac vs dry-weather earth tracks), proximity to main transport arteries, and distance from service centers.',
    legend: [
      { label: 'All-Weather Tarmac (< 1km)', color: '#10B981', desc: 'Direct vehicle access year-round' },
      { label: 'Murram Road Access (1–5km)', color: '#F59E0B', desc: 'Passable with minor wet-season delays' },
      { label: 'Remote / Impassable (> 5km)', color: '#EF4444', desc: 'Footpath / dry-weather track only' },
    ],
    filters: ['all', 'tarmac', 'murram', 'remote'],
  },
  data_quality: {
    title: 'Data Quality & Completeness Mode',
    icon: 'icon-check-circle-2',
    color: 'text-cyan-400',
    desc: 'Audits GPS verification confidence, coordinate precision, and missing baseline survey fields across the registry.',
    legend: [
      { label: '100% Verified & High-GPS (< 10m)', color: '#10B981', desc: 'Field-verified coordinates' },
      { label: 'Approximate Coords (10–50m)', color: '#F59E0B', desc: 'Requires field verification' },
      { label: 'Incomplete / Missing Coords', color: '#EF4444', desc: 'Estimated or anomalous location' },
    ],
    filters: ['all', 'verified', 'approximate', 'incomplete'],
  },
  field_operations: {
    title: 'Field Operations & Inspection Recency Mode',
    icon: 'icon-clipboard-check',
    color: 'text-teal-400',
    desc: 'Tracks when each school was last inspected by county field agents and highlights overdue verification cycles.',
    legend: [
      { label: 'Recently Inspected (< 60 days)', color: '#10B981', desc: 'Up-to-date assessment on file' },
      { label: 'Inspection Due (60–180 days)', color: '#F59E0B', desc: 'Scheduled for routine visit' },
      { label: 'Overdue (> 180 days / Never)', color: '#EF4444', desc: 'Priority inspection target' },
    ],
    filters: ['all', 'recent', 'due', 'overdue'],
  },
  population: {
    title: 'Student Population & Demographics Mode',
    icon: 'icon-users',
    color: 'text-indigo-400',
    desc: 'Visualizes student enrollment density and catchment demographic distributions across subcounties.',
    legend: [
      { label: 'Large Campus (> 600 students)', color: '#3B82F6', desc: 'High enrollment hub' },
      { label: 'Medium School (200–600)', color: '#60A5FA', desc: 'Standard cohort size' },
      { label: 'Small / Feeder (< 200 students)', color: '#93C5FD', desc: 'Local community center' },
    ],
    filters: ['all', 'large', 'medium', 'small'],
  },
  off: {
    title: 'Standard Vector Mode',
    icon: 'icon-eye-off',
    color: 'text-slate-400',
    desc: 'Neutral dark-vector spatial map with raw school nodes without thematic coloring.',
    legend: [
      { label: 'All Schools', color: '#94A3B8', desc: 'Neutral geographic pin' },
    ],
    filters: ['all'],
  },
};

function ModeDetailsDrawer({ mode = 'health', open, onClose, schools = [], onApplyFilter, activeFilter = 'all' }) {
  const cfg = MODE_CONFIGS[mode] || MODE_CONFIGS.health;

  // Compute live contextual stats for active mode
  const stats = useMemo(() => {
    const total = schools.length;
    if (mode === 'health') {
      const good = schools.filter(s => s.health === 'good').length;
      const warn = schools.filter(s => s.health === 'warning').length;
      const crit = schools.filter(s => s.health === 'critical').length;
      return { primary: crit, primaryLabel: 'Critical Schools', breakdown: `${good} Good · ${warn} Fair · ${crit} Critical` };
    } else if (mode === 'capacity') {
      const crisis = schools.filter(s => Number(s.capacity?.ratio || 0) > 40).length;
      const avg = (schools.reduce((a, s) => a + Number(s.capacity?.ratio || 0), 0) / Math.max(1, total)).toFixed(1);
      return { primary: crisis, primaryLabel: 'Ratio > 40:1', breakdown: `Average county ratio: ${avg}:1` };
    } else if (mode === 'risk') {
      const highRisk = schools.filter(s => s.health === 'critical' || Number(s.score || 0) < 40).length;
      return { primary: highRisk, primaryLabel: 'High Risk Nodes', breakdown: `${Math.round((highRisk / Math.max(1, total)) * 100)}% of county total` };
    } else if (mode === 'data_quality') {
      const missing = schools.filter(s => !s.lat || !s.lng || s.score === 0).length;
      return { primary: missing, primaryLabel: 'Incomplete Records', breakdown: `${total - missing} verified accurate` };
    }
    return { primary: total, primaryLabel: 'Visible Schools', breakdown: 'Kericho County dataset' };
  }, [mode, schools]);

  if (!open) return null;

  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[55] w-96 max-w-[94vw] clay-panel rounded-2xl p-3.5 border border-white/10 backdrop-blur-2xl shadow-2xl flex flex-col pointer-events-auto animate-slide-up">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <i className={`${cfg.icon} ${cfg.color} text-base`}></i>
          <div>
            <div className="text-xs font-bold text-white uppercase tracking-wider">{cfg.title}</div>
            <div className="text-[8px] text-slate-400">Map Analytical Intelligence Mode</div>
          </div>
        </div>
        <button
          onClick={onClose}
          className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/5 transition-all"
        >
          <i className="icon-x text-xs"></i>
        </button>
      </div>

      {/* Explanation */}
      <p className="text-[9.5px] text-slate-300 leading-relaxed mb-3">
        {cfg.desc}
      </p>

      {/* Contextual Stats Ticker */}
      <div className="clay-btn p-2.5 rounded-xl mb-3 flex items-center justify-between">
        <div>
          <div className="text-[7.5px] text-slate-400 uppercase tracking-wider">{stats.primaryLabel}</div>
          <div className={`text-base font-black font-mono ${cfg.color}`}>{stats.primary}</div>
        </div>
        <div className="text-[8.5px] text-slate-400 text-right font-medium">
          {stats.breakdown}
        </div>
      </div>

      {/* Legend */}
      <div className="space-y-1.5 mb-3">
        <div className="text-[8px] text-slate-400 uppercase tracking-wider font-bold">Symbology Legend</div>
        {cfg.legend.map((item, i) => (
          <div key={i} className="flex items-center gap-2 text-[9px]">
            <span className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm" style={{ backgroundColor: item.color }}></span>
            <span className="font-semibold text-white">{item.label}</span>
            <span className="text-slate-500 text-[8px]">({item.desc})</span>
          </div>
        ))}
      </div>

      {/* Interactive Filters */}
      {cfg.filters && cfg.filters.length > 1 && (
        <div className="pt-2 border-t border-white/5 flex items-center justify-between gap-1">
          <span className="text-[8px] text-slate-400 uppercase tracking-wider font-bold">Filter:</span>
          <div className="flex gap-1">
            {cfg.filters.map(f => (
              <button
                key={f}
                onClick={() => {
                  onApplyFilter?.(f);
                  window.kedisMapController?.setHealthFilter?.(f === 'all' ? 'all' : f);
                }}
                className={`px-2 py-1 rounded text-[8.5px] font-bold uppercase transition-all ${
                  activeFilter === f ? 'bg-cyan-500 text-slate-950 shadow-md' : 'bg-surface-base/60 text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

window.ModeDetailsDrawer = ModeDetailsDrawer;
