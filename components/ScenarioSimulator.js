/* KEDIS Scenario Simulator — What-If & Intervention Analysis.
 * Allows management to simulate policy changes, enrollment growth, and capital repairs without modifying real KEDIS data.
 * All outputs are strictly labeled as [ SIMULATION / ESTIMATE ].
 */
const { useState, useMemo } = React;

function ScenarioSimulator({
  schools = [],
  onShowOnMap,
  onOpenVIA,
}) {
  const [scenarioType, setScenarioType] = useState('enrollment'); // 'enrollment' | 'intervention' | 'water_outage'
  const [enrollmentPct, setEnrollmentPct] = useState(20);
  const [repairCount, setRepairCount] = useState(5);

  const engine = window.KEDISPredictiveEngine;

  const simulation = useMemo(() => {
    if (!engine?.simulateScenario) return null;
    if (scenarioType === 'enrollment') {
      return engine.simulateScenario(schools, { enrollmentChangePct: enrollmentPct });
    } else if (scenarioType === 'intervention') {
      return engine.simulateScenario(schools, { repairTopN: repairCount });
    } else {
      return engine.simulateScenario(schools, { enrollmentChangePct: 10, repairTopN: 0 });
    }
  }, [schools, engine, scenarioType, enrollmentPct, repairCount]);

  return (
    <div className="space-y-4">
      {/* Simulation Notice */}
      <div className="clay-panel rounded-2xl p-4 border border-purple-500/30 bg-purple-950/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-400 shrink-0">
            <i className="icon-sparkles text-base"></i>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-white uppercase tracking-wider">What-If & Intervention Simulator</span>
              <span className="px-2 py-0.2 rounded-full text-[8px] font-mono uppercase bg-purple-500 text-slate-950 font-black">
                HYPOTHETICAL SIMULATION
              </span>
            </div>
            <div className="text-[9.5px] text-slate-300 mt-0.5">
              Simulate demographic shifts, classroom repairs, and infrastructure changes without modifying production data.
            </div>
          </div>
        </div>

        <button
          onClick={() => onOpenVIA?.('Run a scenario simulation on Kericho schools')}
          className="px-3 py-1.5 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/40 text-[9px] font-bold uppercase tracking-wider flex items-center gap-1 transition-all"
        >
          <i className="icon-bot text-xs"></i> Ask VIA Simulation
        </button>
      </div>

      {/* Scenario Mode Switcher */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <button
          onClick={() => setScenarioType('enrollment')}
          className={`clay-panel rounded-xl p-3.5 border text-left transition-all ${
            scenarioType === 'enrollment'
              ? 'border-purple-500/50 bg-purple-950/20 shadow-lg shadow-purple-500/10'
              : 'border-white/10 bg-surface-base/40 opacity-70 hover:opacity-100'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-bold text-white uppercase">Scenario A: Student Enrollment Surge</span>
            <i className="icon-users text-purple-400 text-sm"></i>
          </div>
          <p className="text-[9px] text-slate-400">Model the impact of countywide or regional cohort growth (+10% to +50%).</p>
        </button>

        <button
          onClick={() => setScenarioType('intervention')}
          className={`clay-panel rounded-xl p-3.5 border text-left transition-all ${
            scenarioType === 'intervention'
              ? 'border-emerald-500/50 bg-emerald-950/20 shadow-lg shadow-emerald-500/10'
              : 'border-white/10 bg-surface-base/40 opacity-70 hover:opacity-100'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-bold text-white uppercase">Scenario B: Priority Capital Interventions</span>
            <i className="icon-hammer text-emerald-400 text-sm"></i>
          </div>
          <p className="text-[9px] text-slate-400">Simulate repairing the top N most vulnerable institutions.</p>
        </button>
      </div>

      {/* Controls */}
      <div className="clay-panel rounded-2xl p-4 border border-white/10 bg-surface-base/50 space-y-3">
        {scenarioType === 'enrollment' ? (
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Hypothetical Enrollment Growth:</span>
              <span className="text-sm font-black font-mono text-purple-300">+{enrollmentPct}%</span>
            </div>
            <input
              type="range"
              min={5}
              max={50}
              step={5}
              value={enrollmentPct}
              onChange={e => setEnrollmentPct(Number(e.target.value))}
              className="w-full h-1.5 bg-surface-base rounded-lg appearance-none cursor-pointer accent-purple-400"
            />
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Number of Schools Targeted for Full Repair:</span>
              <span className="text-sm font-black font-mono text-emerald-400">{repairCount} Schools</span>
            </div>
            <input
              type="range"
              min={1}
              max={15}
              step={1}
              value={repairCount}
              onChange={e => setRepairCount(Number(e.target.value))}
              className="w-full h-1.5 bg-surface-base rounded-lg appearance-none cursor-pointer accent-emerald-400"
            />
          </div>
        )}
      </div>

      {/* Simulation Result Matrix */}
      {simulation && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="clay-panel rounded-2xl p-4 border border-white/10 text-center">
              <div className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">Current Baseline Critical</div>
              <div className="text-2xl font-black font-mono text-white mt-1">{simulation.baselineCritical}</div>
              <div className="text-[7.5px] text-slate-400 mt-1">Confirmed in KEDIS DB</div>
            </div>

            <div className="clay-panel rounded-2xl p-4 border border-purple-500/30 bg-purple-950/10 text-center">
              <div className="text-[8px] font-bold text-purple-300 uppercase tracking-wider">Simulated Outcome Critical</div>
              <div className="text-2xl font-black font-mono text-purple-300 mt-1">{simulation.simulatedCritical}</div>
              <div className="text-[7.5px] text-purple-400 mt-1">Estimated forward model</div>
            </div>

            <div className="clay-panel rounded-2xl p-4 border border-emerald-500/30 bg-emerald-950/10 text-center">
              <div className="text-[8px] font-bold text-emerald-400 uppercase tracking-wider">
                {simulation.isImprovement ? 'Potential Risk Reduction' : 'Projected Risk Increase'}
              </div>
              <div className={`text-2xl font-black font-mono mt-1 ${simulation.isImprovement ? 'text-emerald-400' : 'text-red-400'}`}>
                {simulation.isImprovement ? `-${simulation.improvementPct}%` : `+${simulation.improvementPct}%`}
              </div>
              <div className="text-[7.5px] text-slate-400 mt-1">Relative to current baseline</div>
            </div>
          </div>

          {/* Sample Affected Schools */}
          <div className="clay-panel rounded-2xl p-4 border border-white/10 bg-surface-base/40 space-y-2">
            <div className="text-xs font-bold text-white uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Sample Projected Institutions ({simulation.sampleAffected.length})</span>
              <span className="text-[8px] font-mono text-slate-400">SIMULATION ONLY</span>
            </div>

            <div className="divide-y divide-white/5">
              {simulation.sampleAffected.map(s => (
                <div key={s.id} className="py-2 flex items-center justify-between text-[10px]">
                  <div>
                    <span className="font-bold text-white">{s.name}</span>
                    <span className="text-slate-400 ml-2">
                      Students: {s.originalStudents} → <strong className="text-purple-300">{s.simulatedStudents}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400">Ratio: {s.originalRatio || '—'} → <strong className="text-white">{s.simulatedRatio}:1</strong></span>
                    <span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase ${
                      s.simulatedHealth === 'critical' ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-300'
                    }`}>
                      {s.simulatedHealth}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

window.ScenarioSimulator = ScenarioSimulator;
