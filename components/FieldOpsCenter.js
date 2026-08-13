/* KEDIS Field Operations Center — Management Operational Console.
 * Tracks field agents, dispatches inspection missions, monitors synchronization, and reviews/approves field submissions.
 */
const { useState, useMemo } = React;

function FieldOpsCenter({
  schools = [],
  constituencies = [],
  onLocateAgent,
  onLocateSchool,
}) {
  const [activeTab, setActiveTab] = useState('agents'); // 'agents' | 'assignments' | 'submissions'
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [newAssignment, setNewAssignment] = useState({
    schoolId: '',
    agentId: 'AG-01',
    type: 'routine',
    priority: 'high',
    dueDate: '2026-08-20',
  });

  // Mock initial field agents
  const [agents, setAgents] = useState([
    { id: 'AG-01', name: 'Hillary Kipkirui', phone: '+254 712 345 678', region: 'Ainamoi', status: 'Online', lastGps: { lat: -0.368, lng: 35.285 }, lastSync: '4m ago', completed: 48, pending: 3, quality: 98 },
    { id: 'AG-02', name: 'Faith Chebet', phone: '+254 723 456 789', region: 'Belgut', status: 'In Field', lastGps: { lat: -0.315, lng: 35.184 }, lastSync: '12m ago', completed: 42, pending: 4, quality: 95 },
    { id: 'AG-03', name: 'Dennis Rotich', phone: '+254 734 567 890', region: 'Bureti', status: 'Online', lastGps: { lat: -0.520, lng: 35.110 }, lastSync: '22m ago', completed: 39, pending: 2, quality: 92 },
    { id: 'AG-04', name: 'Mercy Koech', phone: '+254 745 678 901', region: 'Kipkelion East', status: 'In Field', lastGps: { lat: -0.210, lng: 35.480 }, lastSync: '8m ago', completed: 35, pending: 5, quality: 89 },
    { id: 'AG-05', name: 'Brian Cheruiyot', phone: '+254 756 789 012', region: 'Kipkelion West', status: 'Offline', lastGps: { lat: -0.270, lng: 35.360 }, lastSync: '2h ago', completed: 31, pending: 1, quality: 94 },
    { id: 'AG-06', name: 'Sharon Chepkoech', phone: '+254 767 890 123', region: 'Soin/Sigowet', status: 'Online', lastGps: { lat: -0.180, lng: 35.150 }, lastSync: '18m ago', completed: 28, pending: 3, quality: 91 },
  ]);

  // Mock assignments
  const [assignments, setAssignments] = useState([
    { id: 'ASN-101', schoolName: 'KAPSOIT PRIMARY', schoolId: '3', agent: 'Hillary Kipkirui', type: 'Comprehensive Audit', priority: 'Critical', due: 'Today', status: 'In Progress' },
    { id: 'ASN-102', schoolName: 'KABIANGA BOYS HIGH', schoolId: '12', agent: 'Faith Chebet', type: 'Infrastructure Verification', priority: 'High', due: 'Tomorrow', status: 'Planned' },
    { id: 'ASN-103', schoolName: 'LITEN HIGH SCHOOL', schoolId: '25', agent: 'Dennis Rotich', type: 'Water Supply Audit', priority: 'Medium', due: '16 Aug', status: 'Planned' },
    { id: 'ASN-104', schoolName: 'LONDIANI PRIMARY', schoolId: '41', agent: 'Mercy Koech', type: 'Overdue Inspection', priority: 'Critical', due: '14 Aug', status: 'Overdue' },
  ]);

  // Mock pending submissions for supervisor approval
  const [submissions, setSubmissions] = useState([
    {
      id: 'SUB-881',
      schoolId: '18',
      schoolName: 'AINAPSOSIOT PRIMARY',
      agent: 'Hillary Kipkirui',
      submittedAt: '10:45 AM Today',
      gpsDiscrepancyM: 32, // 32 meters discrepancy (acceptable)
      defectCount: 2,
      result: 'Conditional Pass',
      summary: '2 classrooms require structural roofing replacement. Water rain harvesting functional.',
      status: 'pending_review',
    },
    {
      id: 'SUB-882',
      schoolId: '46',
      schoolName: 'CHEBIRIR PRIMARY',
      agent: 'Sharon Chepkoech',
      submittedAt: '09:20 AM Today',
      gpsDiscrepancyM: 145, // 145 meters discrepancy (flagged warning)
      defectCount: 4,
      result: 'Fail / Immediate Intervention',
      summary: 'Water pump non-functional. Pit latrines full. Severe safety hazard.',
      status: 'pending_review',
    }
  ]);

  const handleCreateAssignment = (e) => {
    e.preventDefault();
    if (!newAssignment.schoolId) {
      alert('Please select a school.');
      return;
    }
    const school = schools.find(s => String(s.id) === String(newAssignment.schoolId));
    const agent = agents.find(a => a.id === newAssignment.agentId);

    const created = {
      id: `ASN-${Math.floor(Math.random() * 900 + 100)}`,
      schoolName: school ? school.name : `School #${newAssignment.schoolId}`,
      schoolId: newAssignment.schoolId,
      agent: agent ? agent.name : 'Assigned Inspector',
      type: newAssignment.type === 'routine' ? 'Routine Inspection' : 'Follow-up Audit',
      priority: newAssignment.priority === 'critical' ? 'Critical' : 'High',
      due: newAssignment.dueDate,
      status: 'Planned',
    };

    setAssignments(prev => [created, ...prev]);
    setDispatchOpen(false);
    alert(`Inspection assignment dispatched to ${created.agent} for ${created.schoolName}!`);
  };

  const handleReviewSubmission = (subId, action) => {
    setSubmissions(prev => prev.map(s => s.id === subId ? { ...s, status: action } : s));
    alert(`Submission ${subId} marked as ${action.toUpperCase()}`);
  };

  return (
    <div className="space-y-4">
      {/* Top Header & Dispatch Trigger */}
      <div className="clay-panel rounded-2xl p-4 border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <i className="icon-satellite text-emerald-400 text-base"></i>
            <span className="text-sm font-bold text-white uppercase tracking-wider">Field Operations Center</span>
            <span className="px-2 py-0.5 rounded text-[8px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              {agents.filter(a => a.status !== 'Offline').length} Agents Live
            </span>
          </div>
          <div className="text-[10px] text-slate-300 mt-1">
            Real-time telemetry, mission dispatch, GPS verification, and submission approvals across Kericho.
          </div>
        </div>

        <button
          onClick={() => setDispatchOpen(true)}
          className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[10px] tracking-wider uppercase shadow-lg shadow-emerald-500/20 flex items-center gap-1.5 transition-all"
        >
          <i className="icon-plus-circle text-xs"></i> Dispatch Inspection
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-white/10 pb-2">
        {[
          { id: 'agents', label: 'Field Agent Roster', count: agents.length },
          { id: 'assignments', label: 'Active Missions & Assignments', count: assignments.length },
          { id: 'submissions', label: 'Submissions Awaiting Approval', count: submissions.filter(s => s.status === 'pending_review').length },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-1.5 rounded-xl text-[10px] font-bold tracking-wider uppercase transition-all flex items-center gap-1.5 ${
              activeTab === tab.id
                ? 'bg-emerald-500 text-slate-950 font-black shadow-lg shadow-emerald-500/20'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <span>{tab.label}</span>
            <span className="px-1.5 py-0.2 rounded-full text-[8px] bg-black/30 text-white/90">{tab.count}</span>
          </button>
        ))}
      </div>

      {/* Tab: Agents Roster */}
      {activeTab === 'agents' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {agents.map(ag => (
            <div key={ag.id} className="clay-panel rounded-2xl p-4 border border-white/10 bg-surface-base/40 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-300 font-bold flex items-center justify-center text-[10px] shrink-0">
                      {ag.name.split(' ')[0][0]}{ag.name.split(' ')[1]?.[0]}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{ag.name}</div>
                      <div className="text-[8px] font-mono text-slate-400">{ag.phone}</div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[8px] font-bold uppercase shrink-0 ${
                      ag.status === 'Online'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : ag.status === 'In Field'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        : 'bg-slate-500/20 text-slate-400 border border-slate-500/30'
                    }`}
                  >
                    {ag.status}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5 my-3 text-center">
                  <div className="p-1.5 rounded-lg bg-surface-base/60">
                    <div className="text-[7px] text-slate-400 uppercase">Region</div>
                    <div className="text-[9px] font-bold text-white truncate">{ag.region}</div>
                  </div>
                  <div className="p-1.5 rounded-lg bg-surface-base/60">
                    <div className="text-[7px] text-slate-400 uppercase">Completed</div>
                    <div className="text-[10px] font-bold font-mono text-cyan-300">{ag.completed}</div>
                  </div>
                  <div className="p-1.5 rounded-lg bg-surface-base/60">
                    <div className="text-[7px] text-slate-400 uppercase">Quality</div>
                    <div className="text-[10px] font-bold font-mono text-emerald-400">{ag.quality}%</div>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[8px] text-slate-400">
                <span>Last GPS Sync: {ag.lastSync}</span>
                <button
                  onClick={() => {
                    onLocateAgent?.(ag);
                    window.kedisMapController?.flyTo?.({ lat: ag.lastGps.lat, lng: ag.lastGps.lng, zoom: 15 });
                  }}
                  className="text-cyan-400 hover:text-cyan-300 font-bold uppercase"
                >
                  Track GPS →
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab: Active Missions / Assignments */}
      {activeTab === 'assignments' && (
        <div className="clay-panel rounded-2xl overflow-hidden border border-white/10">
          <table className="w-full text-left text-[10px]">
            <thead className="bg-surface-elevated/80 text-slate-400 uppercase text-[8px] tracking-wider border-b border-white/10">
              <tr>
                <th className="p-3">Mission ID</th>
                <th className="p-3">Target School</th>
                <th className="p-3">Assigned Inspector</th>
                <th className="p-3">Type</th>
                <th className="p-3 text-center">Priority</th>
                <th className="p-3">Due Date</th>
                <th className="p-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {assignments.map(asn => (
                <tr key={asn.id} className="hover:bg-white/5 transition-colors">
                  <td className="p-3 font-mono font-bold text-slate-300">{asn.id}</td>
                  <td className="p-3 font-bold text-white">{asn.schoolName}</td>
                  <td className="p-3 text-slate-300">{asn.agent}</td>
                  <td className="p-3 text-slate-400">{asn.type}</td>
                  <td className="p-3 text-center">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase ${
                        asn.priority === 'Critical' ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      }`}
                    >
                      {asn.priority}
                    </span>
                  </td>
                  <td className="p-3 font-mono text-slate-300">{asn.due}</td>
                  <td className="p-3 text-right">
                    <span className="px-2 py-0.5 rounded-full text-[8px] font-bold bg-surface-elevated text-cyan-300 uppercase">
                      {asn.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab: Submissions Review & Approval */}
      {activeTab === 'submissions' && (
        <div className="space-y-3">
          {submissions.map(sub => (
            <div key={sub.id} className="clay-panel rounded-2xl p-4 border border-white/10 bg-surface-base/40 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white uppercase">{sub.schoolName}</span>
                    <span className="text-[8px] font-mono text-slate-400">#{sub.id}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase ${sub.result.includes('Pass') ? 'bg-amber-500/20 text-amber-300' : 'bg-red-500/20 text-red-400'}`}>
                      {sub.result}
                    </span>
                  </div>
                  <div className="text-[9px] text-slate-400 mt-0.5">
                    Submitted by <strong className="text-slate-200">{sub.agent}</strong> · {sub.submittedAt}
                  </div>
                </div>

                {/* GPS Discrepancy Verification Badge */}
                <div
                  className={`px-2 py-1 rounded-lg text-[8.5px] font-semibold flex items-center gap-1.5 ${
                    sub.gpsDiscrepancyM <= 50
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  <i className="icon-crosshair text-[10px]"></i>
                  <span>GPS Match: {sub.gpsDiscrepancyM}m discrepancy</span>
                </div>
              </div>

              <p className="text-[9.5px] text-slate-300 leading-relaxed bg-surface-base/60 p-2.5 rounded-xl border border-white/5">
                {sub.summary}
              </p>

              {/* Action Bar */}
              <div className="pt-2 border-t border-white/5 flex items-center justify-between">
                <div className="text-[8px] text-slate-400">
                  Defects Flagged: <strong className="text-red-400">{sub.defectCount}</strong>
                </div>
                <div className="flex items-center gap-2">
                  {sub.status === 'pending_review' ? (
                    <>
                      <button
                        onClick={() => handleReviewSubmission(sub.id, 'rejected')}
                        className="px-2.5 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/30 text-[9px] font-bold uppercase transition-all"
                      >
                        Reject
                      </button>
                      <button
                        onClick={() => handleReviewSubmission(sub.id, 'correction_requested')}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 text-[9px] font-bold uppercase transition-all"
                      >
                        Request Correction
                      </button>
                      <button
                        onClick={() => handleReviewSubmission(sub.id, 'approved')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[9px] uppercase transition-all shadow-md shadow-emerald-500/20"
                      >
                        Approve & Commit
                      </button>
                    </>
                  ) : (
                    <span className="px-3 py-1 rounded-full text-[9px] font-bold uppercase bg-surface-elevated text-emerald-400">
                      {sub.status.replace('_', ' ')}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Dispatch Modal */}
      {dispatchOpen && (
        <div className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateAssignment}
            className="clay-panel rounded-2xl p-5 border border-white/10 max-w-md w-full space-y-4 animate-scale-in"
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="text-sm font-bold text-white uppercase tracking-wider">Dispatch Inspection Mission</div>
              <button
                type="button"
                onClick={() => setDispatchOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <i className="icon-x text-sm"></i>
              </button>
            </div>

            <div className="space-y-3 text-[10px]">
              <div>
                <label className="block text-slate-400 uppercase tracking-wider mb-1">Target School</label>
                <select
                  value={newAssignment.schoolId}
                  onChange={e => setNewAssignment({ ...newAssignment, schoolId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-surface-base border border-white/10 text-white outline-none focus:border-emerald-500/50"
                  required
                >
                  <option value="">Select target school…</option>
                  {schools.map(s => (
                    <option key={s.id} value={s.id}>{s.name} ({s.constituency})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-400 uppercase tracking-wider mb-1">Assign Field Agent</label>
                <select
                  value={newAssignment.agentId}
                  onChange={e => setNewAssignment({ ...newAssignment, agentId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-surface-base border border-white/10 text-white outline-none focus:border-emerald-500/50"
                >
                  {agents.map(ag => (
                    <option key={ag.id} value={ag.id}>{ag.name} ({ag.region} - {ag.status})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-400 uppercase tracking-wider mb-1">Inspection Type</label>
                  <select
                    value={newAssignment.type}
                    onChange={e => setNewAssignment({ ...newAssignment, type: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-surface-base border border-white/10 text-white outline-none"
                  >
                    <option value="routine">Routine Survey</option>
                    <option value="infrastructure">Infrastructure Audit</option>
                    <option value="water">Water / Sanitation</option>
                    <option value="emergency">Emergency Verification</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 uppercase tracking-wider mb-1">Priority</label>
                  <select
                    value={newAssignment.priority}
                    onChange={e => setNewAssignment({ ...newAssignment, priority: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-surface-base border border-white/10 text-white outline-none"
                  >
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-400 uppercase tracking-wider mb-1">Target Due Date</label>
                <input
                  type="date"
                  value={newAssignment.dueDate}
                  onChange={e => setNewAssignment({ ...newAssignment, dueDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-surface-base border border-white/10 text-white outline-none"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDispatchOpen(false)}
                className="px-4 py-2 rounded-xl text-slate-400 hover:text-white text-[10px] uppercase font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[10px] tracking-wider uppercase shadow-lg shadow-emerald-500/20"
              >
                Dispatch Mission
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

window.FieldOpsCenter = FieldOpsCenter;
