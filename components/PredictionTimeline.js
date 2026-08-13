/* KEDIS Prediction Timeline Horizon Selector.
 * Allows switching between 30 Days, 90 Days, 6 Months, and 12 Months forward risk horizons.
 */
const { useMemo } = React;

function PredictionTimeline({
  horizon = '6m',
  onHorizonChange,
  schools = [],
  onLocateSchool,
}) {
  const engine = window.KEDISPredictiveEngine;

  const prediction = useMemo(() => {
    if (!engine?.predictCountyRisk) return null;
    return engine.predictCountyRisk(schools, horizon);
  }, [schools, horizon, engine]);

  const HORIZONS = [
    { id: '30d', label: '30 Days', desc: 'Immediate near-term' },
    { id: '90d', label: '90 Days', desc: 'Quarterly cycle' },
    { id: '6m', label: '6 Months', desc: 'Mid-term forecast' },
    { id: '12m', label: '12 Months', desc: 'Annual budget cycle' },
  ];

  return (
    <div className="space-y-4">
      {/* Horizon Selector Buttons */}
      <div className="clay-panel rounded-2xl p-4 border border-white/10 bg-surface-base/50 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div>
          <div className="text-xs font-black text-white uppercase tracking-wider">Prediction Time Horizon</div>
          <div className="text-[9.5px] text-slate-300 mt-0.5">
            Select a forward planning window to simulate compounding infrastructure wear and capacity pressure.
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-surface-base p-1 rounded-xl border border-white/5">
          {HORIZONS.map(h => (
            <button
              key={h.id}
              onClick={() => onHorizonChange?.(h.id)}
              className={`px-3 py-1.5 rounded-lg text-[9.5px] font-bold uppercase transition-all ${
                horizon === h.id
                  ? 'bg-purple-500 text-white font-black shadow-md shadow-purple-500/25'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {h.label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Metrics */}
      {prediction && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="clay-panel rounded-xl p-3 border border-red-500/30 bg-red-950/10 text-center">
              <div className="text-[7.5px] text-red-400 uppercase font-bold">Predicted Critical</div>
              <div className="text-xl font-black font-mono text-red-400 mt-0.5">{prediction.criticalCount}</div>
            </div>
            <div className="clay-panel rounded-xl p-3 border border-amber-500/30 bg-amber-950/10 text-center">
              <div className="text-[7.5px] text-amber-300 uppercase font-bold">Predicted High Risk</div>
              <div className="text-xl font-black font-mono text-amber-300 mt-0.5">{prediction.highCount}</div>
            </div>
            <div className="clay-panel rounded-xl p-3 border border-blue-500/30 bg-blue-950/10 text-center">
              <div className="text-[7.5px] text-blue-300 uppercase font-bold">Predicted Moderate</div>
              <div className="text-xl font-black font-mono text-blue-300 mt-0.5">{prediction.mediumCount}</div>
            </div>
            <div className="clay-panel rounded-xl p-3 border border-emerald-500/30 bg-emerald-950/10 text-center">
              <div className="text-[7.5px] text-emerald-400 uppercase font-bold">Stable / Low Risk</div>
              <div className="text-xl font-black font-mono text-emerald-400 mt-0.5">{prediction.lowCount}</div>
            </div>
          </div>

          {/* Ranked Predicted Schools */}
          <div className="clay-panel rounded-2xl p-4 border border-white/10 bg-surface-base/40 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-white uppercase tracking-wider mb-1">
              <span>Top Vulnerable Schools ({prediction.topRisks.length})</span>
              <span className="text-[8px] font-mono text-purple-300">HORIZON: {horizon.toUpperCase()}</span>
            </div>

            <div className="divide-y divide-white/5 max-h-72 overflow-y-auto pr-1 scrollbar-thin">
              {prediction.topRisks.map((pred, i) => (
                <div key={pred.schoolId} className="py-2.5 flex items-center justify-between gap-3 text-[10px]">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-surface-elevated text-purple-400 text-[9px] font-mono flex items-center justify-center font-bold shrink-0">
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white truncate">{pred.schoolName}</span>
                        <span className={`px-1.5 py-0.2 rounded text-[7.5px] font-bold uppercase ${
                          pred.predictedRisk === 'CRITICAL' ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        }`}>
                          {pred.predictedRisk} ({pred.confidence}% Conf)
                        </span>
                      </div>
                      <div className="text-[8.5px] text-slate-400 mt-0.5">
                        Infra {pred.factors.infrastructure}% · Water {pred.factors.water}% · Capacity {pred.factors.capacity}%
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      const s = schools.find(x => String(x.id) === String(pred.schoolId));
                      if (s) {
                        onLocateSchool?.(s);
                        window.kedisMapController?.selectSchool?.(s.id);
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg bg-surface-elevated hover:bg-white/10 text-slate-300 text-[8.5px] font-semibold transition-all shrink-0"
                  >
                    <i className="icon-crosshair text-[9px] mr-1"></i> Map
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

window.PredictionTimeline = PredictionTimeline;
