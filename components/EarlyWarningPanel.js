/* KEDIS Early Warning Panel — Real-time proactive risk alerts.
 * Identifies institutional deterioration, capacity saturation, and inspection gaps before full failure.
 */
const { useState, useMemo } = React;

function EarlyWarningPanel({
  schools = [],
  onLocateSchool,
  onCreateMission,
  onOpenVIA,
}) {
  const [filter, setFilter] = useState('all'); // 'all' | 'capacity' | 'infrastructure' | 'data_quality'

  const engine = window.KEDISPredictiveEngine;
  const warnings = useMemo(() => {
    if (!engine?.detectEarlyWarnings) return [];
    return engine.detectEarlyWarnings(schools);
  }, [schools, engine]);

  const filtered = useMemo(() => {
    if (filter === 'all') return warnings;
    return warnings.filter(w => w.category === filter);
  }, [warnings, filter]);

  return (
    <div className="space-y-3.5">
      {/* Header Banner */}
      <div className="clay-panel rounded-2xl p-4 border border-amber-500/30 bg-amber-950/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
            <i className="icon-bell-ring text-base"></i>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-white uppercase tracking-wider">Early Warning System</span>
              <span className="px-2 py-0.2 rounded-full text-[8px] font-bold bg-amber-500 text-slate-950 uppercase">
                {warnings.length} Signals Active
              </span>
            </div>
            <div className="text-[9.5px] text-slate-300 mt-0.5">
              Automated anomaly & predictive telemetry detection across Kericho County.
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onOpenVIA?.('Analyze active early warning signals across Kericho')}
            className="px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-[9px] font-bold uppercase tracking-wider flex items-center gap-1 transition-all"
          >
            <i className="icon-bot text-xs"></i> Ask VIA
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 border-b border-white/10 pb-1.5">
        {[
          { id: 'all', label: 'All Warnings', count: warnings.length },
          { id: 'capacity', label: 'Capacity Saturation', count: warnings.filter(w => w.category === 'capacity').length },
          { id: 'infrastructure', label: 'Structural Deterioration', count: warnings.filter(w => w.category === 'infrastructure').length },
          { id: 'data_quality', label: 'Unverified Data', count: warnings.filter(w => w.category === 'data_quality').length },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setFilter(t.id)}
            className={`px-3 py-1 rounded-xl text-[9.5px] font-bold tracking-wider uppercase transition-all flex items-center gap-1.5 ${
              filter === t.id
                ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <span>{t.label}</span>
            <span className="px-1.5 py-0.2 rounded-full text-[8px] bg-black/30 text-white/90">{t.count}</span>
          </button>
        ))}
      </div>

      {/* Warnings List */}
      <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1 scrollbar-thin">
        {filtered.length === 0 ? (
          <div className="clay-panel rounded-2xl p-8 text-center text-slate-400">
            <i className="icon-shield-check text-2xl text-emerald-400 mb-2 block"></i>
            <div className="text-xs font-bold text-white uppercase">No Active Early Warnings</div>
            <div className="text-[9px] text-slate-400 mt-1">All monitored metrics within baseline thresholds.</div>
          </div>
        ) : (
          filtered.map(w => (
            <div
              key={w.id}
              className="clay-panel rounded-xl p-3.5 border border-white/10 bg-surface-base/50 flex items-center justify-between gap-3 hover:border-amber-500/40 transition-all"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                    w.severity === 'critical'
                      ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  <i className="icon-alert-triangle text-xs"></i>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-white truncate">{w.schoolName}</span>
                    <span className="text-[8px] px-1.5 py-0.5 rounded bg-surface-elevated text-slate-300 font-semibold">{w.school?.constituency}</span>
                    <span className="text-[7.5px] px-1.5 py-0.2 rounded font-mono uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      EARLY WARNING
                    </span>
                  </div>
                  <div className="text-[9.5px] text-slate-300 mt-0.5">{w.title} — {w.desc}</div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => {
                    onLocateSchool?.(w.school);
                    window.kedisMapController?.selectSchool?.(w.schoolId);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-surface-elevated hover:bg-white/10 text-slate-300 text-[9px] font-semibold transition-all"
                  title="Locate on map"
                >
                  <i className="icon-crosshair text-[10px]"></i> Map
                </button>
                <button
                  onClick={() => onCreateMission?.(w.school)}
                  className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 text-[9px] font-bold uppercase transition-all"
                >
                  <i className="icon-clipboard-plus text-[10px] mr-1"></i> Inspect
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

window.EarlyWarningPanel = EarlyWarningPanel;
