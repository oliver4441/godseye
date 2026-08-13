/* KEDIS Regional Drill-Down — Hierarchical navigation (Kenya → Kericho County → Subcounty → School).
 * Keeps statistics, risk index, capacity, data quality, and active field agents synchronized with the map.
 */
const { useState, useMemo } = React;

function RegionalDrillDown({
  schools = [],
  constituencies = [],
  onSelectSubcounty,
  onSelectSchool,
  onAskVia,
}) {
  const [level, setLevel] = useState('county'); // 'kenya' | 'county' | 'subcounty' | 'school'
  const [activeSubcounty, setActiveSubcounty] = useState(null);
  const [selectedSchoolItem, setSelectedSchoolItem] = useState(null);
  const [search, setSearch] = useState('');

  // Subcounty list with aggregated metrics
  const subcountyDetails = useMemo(() => {
    return constituencies.map(c => {
      const rows = schools.filter(s => String(s.constituency).toLowerCase() === String(c.id).toLowerCase() || String(s.constituency).toLowerCase() === String(c.name).toLowerCase());
      const students = rows.reduce((a, s) => a + Number(s.capacity?.students || 0), 0);
      const teachers = rows.reduce((a, s) => a + Number(s.capacity?.teachers || 0), 0);
      const critical = rows.filter(s => s.health === 'critical').length;
      const warning = rows.filter(s => s.health === 'warning').length;
      const good = rows.filter(s => s.health === 'good').length;
      const avgScore = rows.length ? Math.round(rows.reduce((a, s) => a + Number(s.score || 0), 0) / rows.length) : 0;
      const ratio = teachers ? (students / teachers).toFixed(1) : '—';

      return {
        ...c,
        schoolCount: rows.length,
        students,
        teachers,
        ratio,
        critical,
        warning,
        good,
        avgScore,
        schools: rows,
      };
    });
  }, [constituencies, schools]);

  const activeSubcountyObj = useMemo(() => {
    if (!activeSubcounty) return null;
    return subcountyDetails.find(s => s.id === activeSubcounty || s.name === activeSubcounty);
  }, [subcountyDetails, activeSubcounty]);

  const handleSubcountyClick = (subcounty) => {
    setActiveSubcounty(subcounty.id);
    setLevel('subcounty');
    onSelectSubcounty?.(subcounty);
    window.kedisMapController?.focusConstituency?.(subcounty.id);
  };

  const handleSchoolClick = (school) => {
    setSelectedSchoolItem(school);
    setLevel('school');
    onSelectSchool?.(school);
    window.kedisMapController?.selectSchool?.(school.id);
  };

  const handleResetToCounty = () => {
    setLevel('county');
    setActiveSubcounty(null);
    setSelectedSchoolItem(null);
    window.kedisMapController?.reset?.();
  };

  const filteredSchoolsInSubcounty = useMemo(() => {
    if (!activeSubcountyObj) return [];
    if (!search) return activeSubcountyObj.schools;
    return activeSubcountyObj.schools.filter(s => s.name.toLowerCase().includes(search.toLowerCase()));
  }, [activeSubcountyObj, search]);

  return (
    <div className="space-y-4">
      {/* Hierarchy Breadcrumbs */}
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 bg-surface-base/60 p-3 rounded-2xl border border-white/5 flex-wrap">
        <button
          onClick={handleResetToCounty}
          className="hover:text-white flex items-center gap-1 text-slate-300"
        >
          <i className="icon-globe text-cyan-400"></i> Kenya
        </button>
        <span>/</span>
        <button
          onClick={handleResetToCounty}
          className={`hover:text-white transition-colors ${level === 'county' ? 'text-cyan-400 font-bold' : 'text-slate-300'}`}
        >
          Kericho County
        </button>
        {activeSubcountyObj && (
          <>
            <span>/</span>
            <button
              onClick={() => { setLevel('subcounty'); setSelectedSchoolItem(null); }}
              className={`hover:text-white transition-colors ${level === 'subcounty' ? 'text-purple-400 font-bold' : 'text-slate-300'}`}
            >
              {activeSubcountyObj.name}
            </button>
          </>
        )}
        {selectedSchoolItem && (
          <>
            <span>/</span>
            <span className="text-white font-bold truncate max-w-[200px]">{selectedSchoolItem.name}</span>
          </>
        )}
      </div>

      {/* County Level View */}
      {level === 'county' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {subcountyDetails.map(sc => (
            <div
              key={sc.id}
              onClick={() => handleSubcountyClick(sc)}
              className="clay-panel rounded-2xl p-4 border border-white/10 bg-surface-base/40 hover:border-cyan-500/40 cursor-pointer transition-all hover:scale-[1.01]"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="text-sm font-bold text-white uppercase">{sc.name}</div>
                <span className="px-2 py-0.5 rounded text-[8.5px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                  {sc.schoolCount} Schools
                </span>
              </div>

              {/* Stats Bar */}
              <div className="grid grid-cols-3 gap-2 my-3 text-center">
                <div className="p-2 rounded-xl bg-surface-base/60">
                  <div className="text-[7.5px] text-slate-400 uppercase">Students</div>
                  <div className="text-xs font-bold text-white font-mono">{sc.students.toLocaleString()}</div>
                </div>
                <div className="p-2 rounded-xl bg-surface-base/60">
                  <div className="text-[7.5px] text-slate-400 uppercase">Ratio</div>
                  <div className={`text-xs font-bold font-mono ${Number(sc.ratio) > 30 ? 'text-amber-400' : 'text-emerald-400'}`}>{sc.ratio}:1</div>
                </div>
                <div className="p-2 rounded-xl bg-surface-base/60">
                  <div className="text-[7.5px] text-slate-400 uppercase">Critical</div>
                  <div className="text-xs font-bold font-mono text-red-400">{sc.critical}</div>
                </div>
              </div>

              {/* Health Progress Line */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[8px] text-slate-400">
                  <span>Health Breakdown</span>
                  <span>{sc.good} Good · {sc.warning} Fair · {sc.critical} Crit</span>
                </div>
                <div className="w-full h-1.5 rounded-full overflow-hidden flex bg-surface-base">
                  <div className="bg-emerald-400 h-full" style={{ width: `${(sc.good / Math.max(1, sc.schoolCount)) * 100}%` }}></div>
                  <div className="bg-amber-400 h-full" style={{ width: `${(sc.warning / Math.max(1, sc.schoolCount)) * 100}%` }}></div>
                  <div className="bg-red-400 h-full" style={{ width: `${(sc.critical / Math.max(1, sc.schoolCount)) * 100}%` }}></div>
                </div>
              </div>

              <div className="mt-3 pt-2 border-t border-white/5 flex items-center justify-between text-[8.5px] text-cyan-400 font-semibold">
                <span>Click to drill down into subcounty</span>
                <i className="icon-chevron-right text-xs"></i>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Subcounty Level View */}
      {level === 'subcounty' && activeSubcountyObj && (
        <div className="space-y-4">
          {/* Subcounty Header Banner */}
          <div className="clay-panel rounded-2xl p-4 border border-white/10 bg-surface-base/60 flex flex-col md:flex-row items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-black text-white uppercase">{activeSubcountyObj.name} Subcounty</span>
                <span className="px-2 py-0.5 rounded text-[8.5px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  {activeSubcountyObj.schoolCount} Schools
                </span>
              </div>
              <div className="text-[10px] text-slate-300 mt-1">
                Total Cohort: {activeSubcountyObj.students.toLocaleString()} students · {activeSubcountyObj.teachers.toLocaleString()} teachers · Staffing Ratio: {activeSubcountyObj.ratio}:1
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => onAskVia?.(`Analyze ${activeSubcountyObj.name} subcounty in detail.`)}
                className="px-3 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-[10px] font-bold tracking-wider uppercase shadow-lg shadow-cyan-500/20 flex items-center gap-1.5"
              >
                <i className="icon-bot text-xs"></i> VIA Regional Analysis
              </button>
            </div>
          </div>

          {/* School Search within Subcounty */}
          <div className="relative">
            <i className="icon-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-xs"></i>
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={`Search ${activeSubcountyObj.schoolCount} schools in ${activeSubcountyObj.name}…`}
              className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-surface-base/60 border border-white/10 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-500/50"
            />
          </div>

          {/* Schools List in Subcounty */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredSchoolsInSubcounty.map(s => (
              <div
                key={s.id}
                onClick={() => handleSchoolClick(s)}
                className="clay-panel rounded-xl p-3.5 border border-white/5 bg-surface-base/40 hover:border-cyan-500/40 cursor-pointer transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-bold text-white truncate">{s.name}</div>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase shrink-0 ${
                        s.health === 'critical'
                          ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                          : s.health === 'warning'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      }`}
                    >
                      {s.health}
                    </span>
                  </div>
                  <div className="text-[8.5px] text-slate-400 mt-1">{s.phase || 'Primary'} · Score: {s.score || 0}%</div>
                </div>

                <div className="mt-3 pt-2 border-t border-white/5 flex items-center justify-between text-[8px] text-slate-400">
                  <span>{s.capacity?.students || 0} Students</span>
                  <span>Ratio: {s.capacity?.ratio || '—'}:1</span>
                  <span className="text-cyan-400 font-semibold">View on Map →</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

window.RegionalDrillDown = RegionalDrillDown;
