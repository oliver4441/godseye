/* KEDIS Resource Allocation Panel — Predictive Capital Grant Prioritization.
 * Allocates classrooms, water points, and sanitation projects based on risk reduction index and affected cohort volume.
 */
const { useState, useMemo } = React;

function ResourceAllocationPanel({
  schools = [],
  onLocateSchool,
  onCreateMission,
}) {
  const [budget, setBudget] = useState({ classrooms: 10, water: 5, sanitation: 3 });

  const engine = window.KEDISPredictiveEngine;

  const allocation = useMemo(() => {
    if (!engine?.optimizeResourceAllocation) return null;
    return engine.optimizeResourceAllocation(schools, budget);
  }, [schools, budget, engine]);

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="clay-panel rounded-2xl p-4 border border-emerald-500/30 bg-emerald-950/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <i className="icon-coins text-base"></i>
          </div>
          <div>
            <div className="text-xs font-black text-white uppercase tracking-wider">Predictive Resource Prioritization</div>
            <div className="text-[9.5px] text-slate-300 mt-0.5">
              Rank capital projects to maximize risk reduction across Kericho's student cohort.
            </div>
          </div>
        </div>

        <div className="text-[8px] font-mono text-emerald-400 bg-surface-base px-2 py-1 rounded-lg border border-emerald-500/30">
          Optimization Model: Active
        </div>
      </div>

      {/* Available Resources Budget Inputs */}
      <div className="clay-panel rounded-2xl p-4 border border-white/10 bg-surface-base/50">
        <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">Available Intervention Budget</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[10px]">
          <div>
            <label className="block text-slate-300 mb-1">Classroom Construction Grants</label>
            <input
              type="number"
              min="1"
              max="50"
              value={budget.classrooms}
              onChange={e => setBudget({ ...budget, classrooms: parseInt(e.target.value) || 0 })}
              className="w-full px-3 py-2 rounded-xl bg-surface-base border border-white/10 text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-300 mb-1">Water Point Installations</label>
            <input
              type="number"
              min="1"
              max="50"
              value={budget.water}
              onChange={e => setBudget({ ...budget, water: parseInt(e.target.value) || 0 })}
              className="w-full px-3 py-2 rounded-xl bg-surface-base border border-white/10 text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-300 mb-1">Sanitation Renovation Units</label>
            <input
              type="number"
              min="1"
              max="50"
              value={budget.sanitation}
              onChange={e => setBudget({ ...budget, sanitation: parseInt(e.target.value) || 0 })}
              className="w-full px-3 py-2 rounded-xl bg-surface-base border border-white/10 text-white font-mono"
            />
          </div>
        </div>
      </div>

      {/* Ranked Candidate Schools Table */}
      {allocation && (
        <div className="clay-panel rounded-2xl overflow-hidden border border-white/10">
          <div className="p-3 bg-surface-elevated/80 border-b border-white/10 flex items-center justify-between text-[10px]">
            <span className="font-bold text-white uppercase tracking-wider">Top Priority Allocation Targets ({allocation.rankedCandidates.length})</span>
            <span className="text-[8px] text-slate-400 font-mono">Ranked by Cost-Benefit Risk Reduction Index</span>
          </div>

          <table className="w-full text-left text-[10px]">
            <thead className="bg-surface-base text-slate-400 uppercase text-[8px] tracking-wider border-b border-white/5">
              <tr>
                <th className="p-3">Rank & School</th>
                <th className="p-3">Constituency</th>
                <th className="p-3 text-right">Students</th>
                <th className="p-3 text-center">Predicted Risk</th>
                <th className="p-3">Optimal Recommended Grant</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {allocation.rankedCandidates.map((cand, i) => (
                <tr key={cand.school.id} className="hover:bg-white/5 transition-colors">
                  <td className="p-3 font-bold text-white flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-surface-elevated text-cyan-400 text-[9px] font-mono flex items-center justify-center font-bold">
                      {i + 1}
                    </span>
                    <span>{cand.school.name}</span>
                  </td>
                  <td className="p-3 text-slate-300">{cand.school.constituency}</td>
                  <td className="p-3 text-right font-mono text-slate-300">{cand.students.toLocaleString()}</td>
                  <td className="p-3 text-center">
                    <span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase ${
                      cand.prediction.predictedRisk === 'CRITICAL' ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}>
                      {cand.prediction.predictedRisk} ({cand.prediction.confidence}%)
                    </span>
                  </td>
                  <td className="p-3 font-semibold text-emerald-400 flex items-center gap-1.5">
                    <i className="icon-badge-check text-xs"></i>
                    <span>{cand.recommendedGrant}</span>
                  </td>
                  <td className="p-3 text-right">
                    <button
                      onClick={() => {
                        onLocateSchool?.(cand.school);
                        window.kedisMapController?.selectSchool?.(cand.school.id);
                      }}
                      className="px-2 py-1 rounded-lg bg-surface-elevated hover:bg-white/10 text-slate-300 text-[8.5px] font-semibold transition-all"
                    >
                      <i className="icon-crosshair text-[9px] mr-1"></i> Map
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

window.ResourceAllocationPanel = ResourceAllocationPanel;
