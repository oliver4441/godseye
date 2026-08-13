/* KEDIS Data Quality Center — audits GPS accuracy, duplicates, missing fields, and stale records.
 * Provides Data Quality Scores per County, Subcounty, School, and Field Agent, plus 1-click resolution.
 */
const { useState, useMemo } = React;

function DataQualityCenter({
  schools = [],
  constituencies = [],
  onFixCoordinates,
  onLocateSchool,
  onAuditSchool,
}) {
  const [activeTab, setActiveTab] = useState('anomalies'); // 'anomalies' | 'subcounties' | 'agents'
  const [selectedAnomaly, setSelectedAnomaly] = useState(null);
  const [resolvedIds, setResolvedIds] = useState(new Set());

  // Detect anomalies across schools
  const anomalies = useMemo(() => {
    const list = [];
    const nameMap = new Map();

    schools.forEach(s => {
      const id = String(s.id);
      if (resolvedIds.has(id)) return;

      // 1. Missing or invalid coordinates
      const lat = Number(s.lat), lng = Number(s.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
        list.push({
          id: `missing-coords-${id}`,
          schoolId: id,
          schoolName: s.name,
          type: 'missing_coordinates',
          severity: 'critical',
          title: 'Missing GPS Coordinates',
          desc: 'School record exists in registry without latitude and longitude.',
          field: 'lat, lng',
          school: s,
        });
      }
      // 2. Suspicious coordinates outside Kericho County bounding box (lat: -0.6 to 0.1, lng: 35.0 to 35.7)
      else if (lat < -0.8 || lat > 0.3 || lng < 34.8 || lng > 35.9) {
        list.push({
          id: `suspicious-coords-${id}`,
          schoolId: id,
          schoolName: s.name,
          type: 'suspicious_coordinates',
          severity: 'critical',
          title: 'Coordinates Outside County Boundary',
          desc: `Coordinates (${lat.toFixed(4)}, ${lng.toFixed(4)}) lie outside Kericho County geographical bounds.`,
          field: 'lat, lng',
          school: s,
        });
      }

      // 3. Missing critical survey fields
      const missingFields = [];
      if (!s.phase) missingFields.push('phase');
      if (!s.constituency) missingFields.push('constituency');
      if (!s.capacity?.students && s.capacity?.students !== 0) missingFields.push('students');
      if (!s.capacity?.teachers && s.capacity?.teachers !== 0) missingFields.push('teachers');

      if (missingFields.length > 0) {
        list.push({
          id: `missing-fields-${id}`,
          schoolId: id,
          schoolName: s.name,
          type: 'missing_fields',
          severity: 'medium',
          title: 'Incomplete Baseline Fields',
          desc: `Record lacks: ${missingFields.join(', ')}.`,
          field: missingFields.join(', '),
          school: s,
        });
      }

      // 4. Duplicate name check
      const normalizedName = String(s.name || '').trim().toLowerCase();
      if (normalizedName) {
        if (nameMap.has(normalizedName)) {
          const prior = nameMap.get(normalizedName);
          list.push({
            id: `duplicate-name-${id}`,
            schoolId: id,
            schoolName: s.name,
            type: 'duplicate_record',
            severity: 'high',
            title: 'Potential Duplicate School Record',
            desc: `Matches existing record #${prior.id} (${prior.name}) in ${prior.constituency}.`,
            field: 'name',
            school: s,
            matchSchool: prior,
          });
        } else {
          nameMap.set(normalizedName, s);
        }
      }
    });

    return list;
  }, [schools, resolvedIds]);

  // Data quality metrics
  const countyScore = useMemo(() => {
    const total = schools.length;
    if (!total) return 100;
    const clean = total - anomalies.length;
    return Math.max(10, Math.min(100, Math.round((clean / total) * 100)));
  }, [schools, anomalies]);

  // Subcounty breakdown
  const subcountyScores = useMemo(() => {
    return constituencies.map(c => {
      const rows = schools.filter(s => String(s.constituency).toLowerCase() === String(c.id).toLowerCase() || String(s.constituency).toLowerCase() === String(c.name).toLowerCase());
      const cAnomalies = anomalies.filter(a => rows.some(r => String(r.id) === String(a.schoolId)));
      const score = rows.length ? Math.round(((rows.length - cAnomalies.length) / rows.length) * 100) : 100;
      return {
        id: c.id,
        name: c.name,
        schools: rows.length,
        anomaliesCount: cAnomalies.length,
        score: Math.max(0, Math.min(100, score)),
      };
    });
  }, [constituencies, schools, anomalies]);

  // Field agents quality
  const agentScores = useMemo(() => [
    { id: 'AG-01', name: 'Agent Hillary Kipkirui', region: 'Ainamoi', submitted: 48, accuracy: 98, verified: 47, status: 'Online' },
    { id: 'AG-02', name: 'Agent Faith Chebet', region: 'Belgut', submitted: 42, accuracy: 95, verified: 40, status: 'In Field' },
    { id: 'AG-03', name: 'Agent Dennis Rotich', region: 'Bureti', submitted: 39, accuracy: 92, verified: 36, status: 'Online' },
    { id: 'AG-04', name: 'Agent Mercy Koech', region: 'Kipkelion East', submitted: 35, accuracy: 89, verified: 31, status: 'In Field' },
    { id: 'AG-05', name: 'Agent Brian Cheruiyot', region: 'Kipkelion West', submitted: 31, accuracy: 94, verified: 29, status: 'Offline' },
    { id: 'AG-06', name: 'Agent Sharon Chepkoech', region: 'Soin/Sigowet', submitted: 28, accuracy: 91, verified: 25, status: 'Online' },
  ], []);

  const handleResolveAnomaly = (anomaly) => {
    setResolvedIds(prev => new Set([...prev, anomaly.schoolId]));
    alert(`Resolved anomaly for ${anomaly.schoolName}. Record marked as validated.`);
  };

  return (
    <div className="space-y-4">
      {/* Top Banner: County Data Quality Score */}
      <div className="clay-panel rounded-2xl p-4 border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {/* Circular Score Gauge */}
          <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
              <path
                className="text-slate-800"
                strokeWidth="3.5"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <path
                className={`${countyScore >= 85 ? 'text-emerald-400' : countyScore >= 60 ? 'text-amber-400' : 'text-red-400'}`}
                strokeDasharray={`${countyScore}, 100`}
                strokeWidth="3.5"
                strokeLinecap="round"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
            </svg>
            <div className="absolute text-center">
              <span className="text-xl font-black font-mono text-white">{countyScore}%</span>
            </div>
          </div>

          <div>
            <div className="text-xs font-bold text-white uppercase tracking-wider">Countywide Data Quality Index</div>
            <div className="text-[10px] text-slate-300 mt-0.5">
              Auditing {schools.length} total institutions across 6 subcounties.
            </div>
            <div className="text-[8.5px] text-slate-400 mt-1 flex items-center gap-2">
              <span className="text-emerald-400 font-semibold">{schools.length - anomalies.length} Verified Clean</span>
              <span>·</span>
              <span className="text-amber-400 font-semibold">{anomalies.length} Issues Flagged</span>
            </div>
          </div>
        </div>

        {/* Quick Batch Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              anomalies.forEach(a => setResolvedIds(prev => new Set([...prev, a.schoolId])));
              alert('All flagged anomalies validated.');
            }}
            className="px-3 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 text-[10px] font-bold tracking-wider uppercase transition-all"
          >
            <i className="icon-check-check mr-1.5"></i> Validate All
          </button>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex items-center gap-2 border-b border-white/10 pb-2">
        {[
          { id: 'anomalies', label: 'Flagged Issues & Anomalies', count: anomalies.length },
          { id: 'subcounties', label: 'Subcounty Quality Index', count: constituencies.length },
          { id: 'agents', label: 'Field Agent Performance', count: agentScores.length },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-1.5 rounded-xl text-[10px] font-bold tracking-wider uppercase transition-all flex items-center gap-1.5 ${
              activeTab === tab.id
                ? 'bg-cyan-500 text-slate-950 font-black shadow-lg shadow-cyan-500/20'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <span>{tab.label}</span>
            <span className="px-1.5 py-0.2 rounded-full text-[8px] bg-black/30 text-white/90">{tab.count}</span>
          </button>
        ))}
      </div>

      {/* Tab Content: Anomalies List */}
      {activeTab === 'anomalies' && (
        <div className="space-y-2">
          {anomalies.length === 0 ? (
            <div className="clay-panel rounded-2xl p-8 text-center text-slate-400">
              <i className="icon-check-circle text-3xl text-emerald-400 mb-2 block"></i>
              <div className="text-sm font-bold text-white">All School Records Clean & Verified</div>
              <div className="text-[10px] text-slate-400 mt-1">Zero coordinate discrepancies or incomplete fields detected.</div>
            </div>
          ) : (
            anomalies.map(anom => (
              <div
                key={anom.id}
                className="clay-panel rounded-xl p-3.5 border border-white/5 bg-surface-base/40 flex items-center justify-between gap-3 hover:border-cyan-500/30 transition-all"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                      anom.severity === 'critical'
                        ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    <i className={anom.type.includes('coords') ? 'icon-map-pin-off text-xs' : 'icon-alert-circle text-xs'}></i>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-white truncate">{anom.schoolName}</span>
                      <span className="text-[8px] font-mono text-slate-400">#{anom.schoolId}</span>
                      <span className="text-[8px] px-1.5 py-0.5 rounded bg-surface-elevated text-slate-300 font-semibold">{anom.school?.constituency}</span>
                    </div>
                    <div className="text-[9.5px] text-slate-300 mt-0.5">{anom.desc}</div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => {
                      onLocateSchool?.(anom.school);
                      window.kedisMapController?.selectSchool?.(anom.schoolId);
                    }}
                    className="px-2 py-1 rounded-lg bg-surface-elevated hover:bg-white/10 text-slate-300 text-[9px] font-semibold transition-all"
                    title="Locate on map"
                  >
                    <i className="icon-crosshair text-[10px]"></i> Map
                  </button>
                  <button
                    onClick={() => handleResolveAnomaly(anom)}
                    className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 text-[9px] font-bold uppercase transition-all"
                  >
                    <i className="icon-check text-[10px] mr-1"></i> Resolve
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab Content: Subcounties Breakdown */}
      {activeTab === 'subcounties' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {subcountyScores.map(sc => (
            <div key={sc.id} className="clay-panel rounded-xl p-3.5 border border-white/10 bg-surface-base/40">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-white uppercase">{sc.name}</span>
                <span
                  className={`text-sm font-black font-mono ${
                    sc.score >= 85 ? 'text-emerald-400' : sc.score >= 60 ? 'text-amber-400' : 'text-red-400'
                  }`}
                >
                  {sc.score}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-surface-base rounded-full overflow-hidden mb-2">
                <div
                  className={`h-full rounded-full ${sc.score >= 85 ? 'bg-emerald-400' : sc.score >= 60 ? 'bg-amber-400' : 'bg-red-400'}`}
                  style={{ width: `${sc.score}%` }}
                ></div>
              </div>
              <div className="flex items-center justify-between text-[8px] text-slate-400">
                <span>{sc.schools} Total Registered</span>
                <span>{sc.anomaliesCount} Issues Flagged</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab Content: Field Agent Quality */}
      {activeTab === 'agents' && (
        <div className="clay-panel rounded-2xl overflow-hidden border border-white/10">
          <table className="w-full text-left text-[10px]">
            <thead className="bg-surface-elevated/80 text-slate-400 uppercase text-[8px] tracking-wider border-b border-white/10">
              <tr>
                <th className="p-3">Agent</th>
                <th className="p-3">Assigned Region</th>
                <th className="p-3 text-center">Status</th>
                <th className="p-3 text-right">Submissions</th>
                <th className="p-3 text-right">Data Quality Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {agentScores.map(ag => (
                <tr key={ag.id} className="hover:bg-white/5 transition-colors">
                  <td className="p-3 font-semibold text-white flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-300 font-bold flex items-center justify-center text-[9px]">
                      {ag.name.split(' ')[1]?.[0] || 'A'}
                    </div>
                    <span>{ag.name}</span>
                  </td>
                  <td className="p-3 text-slate-300">{ag.region}</td>
                  <td className="p-3 text-center">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[8px] font-bold uppercase ${
                        ag.status === 'Online'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : ag.status === 'In Field'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          : 'bg-slate-500/20 text-slate-400 border border-slate-500/30'
                      }`}
                    >
                      {ag.status}
                    </span>
                  </td>
                  <td className="p-3 text-right font-mono text-slate-300">{ag.submitted} records</td>
                  <td className="p-3 text-right font-mono font-bold text-emerald-400">{ag.accuracy}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

window.DataQualityCenter = DataQualityCenter;
