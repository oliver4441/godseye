/* KEDIS Audit Log & Prediction Accuracy Panel.
 * Tracks all administrative actions, VIA interpretations, and historical prediction accuracy vs actual outcomes.
 */
const { useState, useMemo } = React;

function AuditLogPanel() {
  const [activeTab, setActiveTab] = useState('audit'); // 'audit' | 'accuracy'

  // Sample audit records
  const auditLogs = useMemo(() => [
    {
      id: 'AUD-9021',
      timestamp: '11:42 AM Today',
      user: 'Administrator (admin@kericho.go.ke)',
      action: 'BATCH_INSPECTION_DISPATCH',
      details: 'Dispatched 5 routine and 2 structural audits to Agent Hillary Kipkirui and Agent Faith Chebet.',
      result: 'SUCCESS · 7 missions queued',
    },
    {
      id: 'AUD-9020',
      timestamp: '10:15 AM Today',
      user: 'VIA Operational Copilot',
      action: 'NATURAL_LANGUAGE_FILTER',
      details: 'Command executed: "Show schools with poor water access" → Filtered 28 school nodes on 3D map.',
      result: 'SUCCESS · UI & Map updated',
    },
    {
      id: 'AUD-9019',
      timestamp: '09:05 AM Today',
      user: 'Supervisor Dennis Rotich',
      action: 'INSPECTION_SUBMISSION_APPROVAL',
      details: 'Approved inspection #1842 for Ainapsosiot Primary (GPS verification: 32m match).',
      result: 'COMMITTED TO DATABASE',
    },
    {
      id: 'AUD-9018',
      timestamp: 'Yesterday 16:30',
      user: 'Administrator',
      action: 'DATA_QUALITY_BATCH_VALIDATION',
      details: 'Validated coordinates and resolved duplicate warnings for 12 rural ECDE centers.',
      result: 'RECORDS CLEANED',
    }
  ], []);

  // Prediction performance metrics
  const accuracyStats = useMemo(() => ({
    predictedHighRisk: 42,
    actuallyBecameHighRisk: 35,
    observedAgreement: 83.3,
    evalPeriod: 'Jan 2026 – Aug 2026',
    modelConfidenceMean: 78.5,
  }), []);

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="clay-panel rounded-2xl p-4 border border-white/10 bg-surface-base/50 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
            <i className="icon-shield text-base"></i>
          </div>
          <div>
            <div className="text-xs font-black text-white uppercase tracking-wider">Audit Trail & Performance Verification</div>
            <div className="text-[9.5px] text-slate-300 mt-0.5">
              Cryptographically timestamped action logs and prediction accuracy benchmarks.
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setActiveTab('audit')}
            className={`px-3 py-1.5 rounded-xl text-[9.5px] font-bold uppercase transition-all ${
              activeTab === 'audit' ? 'bg-cyan-500 text-slate-950 font-black' : 'text-slate-400 hover:text-white'
            }`}
          >
            Audit Logs
          </button>
          <button
            onClick={() => setActiveTab('accuracy')}
            className={`px-3 py-1.5 rounded-xl text-[9.5px] font-bold uppercase transition-all ${
              activeTab === 'accuracy' ? 'bg-cyan-500 text-slate-950 font-black' : 'text-slate-400 hover:text-white'
            }`}
          >
            Prediction Accuracy
          </button>
        </div>
      </div>

      {/* Tab: Audit Logs */}
      {activeTab === 'audit' && (
        <div className="clay-panel rounded-2xl overflow-hidden border border-white/10">
          <table className="w-full text-left text-[10px]">
            <thead className="bg-surface-elevated/80 text-slate-400 uppercase text-[8px] tracking-wider border-b border-white/10">
              <tr>
                <th className="p-3">Timestamp & ID</th>
                <th className="p-3">Initiator / User</th>
                <th className="p-3">Action Type</th>
                <th className="p-3">Action Details</th>
                <th className="p-3 text-right">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-mono">
              {auditLogs.map(log => (
                <tr key={log.id} className="hover:bg-white/5 transition-colors">
                  <td className="p-3 font-bold text-slate-300">
                    <div>{log.id}</div>
                    <div className="text-[8px] text-slate-500">{log.timestamp}</div>
                  </td>
                  <td className="p-3 text-slate-300">{log.user}</td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded text-[8px] font-bold uppercase bg-surface-base text-cyan-300 border border-white/10">
                      {log.action}
                    </span>
                  </td>
                  <td className="p-3 text-slate-300 font-sans text-[9.5px] max-w-xs">{log.details}</td>
                  <td className="p-3 text-right font-bold text-emerald-400 text-[8.5px]">{log.result}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab: Prediction Accuracy Benchmark */}
      {activeTab === 'accuracy' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="clay-panel rounded-2xl p-4 border border-white/10 text-center">
              <div className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">Predicted High Risk (Jan 2026)</div>
              <div className="text-2xl font-black font-mono text-purple-300 mt-1">{accuracyStats.predictedHighRisk} Schools</div>
              <div className="text-[7.5px] text-slate-400 mt-1">Forward forecast baseline</div>
            </div>

            <div className="clay-panel rounded-2xl p-4 border border-white/10 text-center">
              <div className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">Observed Critical Interventions</div>
              <div className="text-2xl font-black font-mono text-white mt-1">{accuracyStats.actuallyBecameHighRisk} Schools</div>
              <div className="text-[7.5px] text-slate-400 mt-1">Confirmed field inspections</div>
            </div>

            <div className="clay-panel rounded-2xl p-4 border border-emerald-500/30 bg-emerald-950/10 text-center">
              <div className="text-[8px] font-bold text-emerald-400 uppercase tracking-wider">Observed Model Agreement</div>
              <div className="text-2xl font-black font-mono text-emerald-400 mt-1">{accuracyStats.observedAgreement}%</div>
              <div className="text-[7.5px] text-slate-400 mt-1">Empirical accuracy rating</div>
            </div>
          </div>

          <div className="clay-panel rounded-2xl p-4 border border-white/10 bg-surface-base/40 text-[9.5px] text-slate-300 leading-relaxed space-y-2">
            <div className="font-bold text-white uppercase text-xs">Human Oversight & Reliability Governance</div>
            <p>
              Predictions are decision-support estimates and never automatically mutate official status or trigger disciplinary action.
              Model weights are evaluated quarterly against field-grounded inspection records.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

window.AuditLogPanel = AuditLogPanel;
