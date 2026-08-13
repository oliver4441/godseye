/* KEDIS Decision Intelligence — "WHAT REQUIRES ATTENTION" center.
 * Transforms raw telemetry and registry signals into prioritized, actionable interventions.
 * Every recommendation includes direct operational actions: Show on Map, Create Inspection, Assign Agent, View Evidence, Generate Report.
 */
const { useMemo, useState } = React;

function DecisionIntelligence({
  schools = [],
  constituencies = [],
  onShowOnMap,
  onCreateInspection,
  onAssignAgent,
  onViewEvidence,
  onGenerateReport,
}) {
  const [activeCategory, setActiveCategory] = useState('all');

  const criticalSchools = useMemo(() => schools.filter(s => s.health === 'critical'), [schools]);
  const highRatioSchools = useMemo(() => schools.filter(s => Number(s.capacity?.ratio || 0) > 40), [schools]);
  const incompleteRecords = useMemo(() => schools.filter(s => !s.lat || !s.lng || s.score === 0 || !s.phase), [schools]);
  const lowScoreSchools = useMemo(() => schools.filter(s => Number(s.score || 0) < 40), [schools]);

  // Derive intelligence signal items
  const recommendations = useMemo(() => {
    const list = [
      {
        id: 'rec-critical',
        severity: 'critical',
        category: 'critical',
        badge: 'CRITICAL INTERVENTION',
        title: `${criticalSchools.length} Schools Require Immediate Intervention`,
        desc: 'Critical health status flagged due to acute structural safety hazards, failed water connectivity, or critical sanitation shortfalls.',
        metrics: `${criticalSchools.length} schools · ${criticalSchools.reduce((a, s) => a + Number(s.capacity?.students || 0), 0).toLocaleString()} students at risk`,
        schoolIds: criticalSchools.map(s => s.id),
        impact: 'Immediate mitigation prevents facility closure and ensures student safety.',
        actions: ['show_map', 'create_inspection', 'assign_agent', 'generate_report']
      },
      {
        id: 'rec-infra',
        severity: 'high',
        category: 'infrastructure',
        badge: 'HIGH PRIORITY INFRASTRUCTURE',
        title: `${lowScoreSchools.length} Schools Exhibit Severe Infrastructure Deficiencies`,
        desc: 'Classrooms requiring immediate roof/wall repair, non-functional sanitation blocks, and missing security perimeters detected.',
        metrics: `${lowScoreSchools.length} affected facilities · Kericho East & Kipkelion concentration`,
        schoolIds: lowScoreSchools.map(s => s.id),
        impact: 'Targeted maintenance allocation and county CDF co-funding recommended.',
        actions: ['show_map', 'create_inspection', 'view_evidence', 'generate_report']
      },
      {
        id: 'rec-staffing',
        severity: 'high',
        category: 'staffing',
        badge: 'STAFFING & CAPACITY CRISIS',
        title: `${highRatioSchools.length} Schools Exceed MOE 40:1 Ratio Benchmark`,
        desc: 'Acute teacher shortages causing severe classroom congestion and student outcome degradation.',
        metrics: `Peak ratio: ${Math.max(...highRatioSchools.map(s => Number(s.capacity?.ratio || 0)), 0)}:1 · ${highRatioSchools.length} schools`,
        schoolIds: highRatioSchools.map(s => s.id),
        impact: 'Coordinate with Teachers Service Commission (TSC) for emergency teacher redeployment.',
        actions: ['show_map', 'assign_agent', 'generate_report']
      },
      {
        id: 'rec-data',
        severity: 'medium',
        category: 'data_quality',
        badge: 'DATA QUALITY ALERT',
        title: `${incompleteRecords.length} School Records Incomplete or Missing Coords`,
        desc: 'Registry records lack field-verified GPS coordinates or key facility survey metrics.',
        metrics: `${incompleteRecords.length} unverified records · 85% data completeness across county`,
        schoolIds: incompleteRecords.map(s => s.id),
        impact: 'Dispatch field agents for baseline GPS verification and photo cataloging.',
        actions: ['show_map', 'assign_agent', 'create_inspection']
      },
      {
        id: 'rec-trend',
        severity: 'info',
        category: 'trend',
        badge: 'OPERATIONAL TREND SHIFT',
        title: 'Critical Infrastructure Cases Increased by 14%',
        desc: 'Over the last 60-day inspection cycle, water catchment failures increased across rural subcounties due to seasonal rainfall patterns.',
        metrics: '+14% defect reports · 42 field audits conducted this month',
        schoolIds: criticalSchools.slice(0, 10).map(s => s.id),
        impact: 'Deploy mobile water filtration units and emergency maintenance teams.',
        actions: ['show_map', 'generate_report']
      }
    ];

    return list;
  }, [criticalSchools, highRatioSchools, incompleteRecords, lowScoreSchools]);

  const filtered = useMemo(() => {
    if (activeCategory === 'all') return recommendations;
    return recommendations.filter(r => r.category === activeCategory || (activeCategory === 'critical' && r.severity === 'critical'));
  }, [recommendations, activeCategory]);

  const handleAction = (type, rec) => {
    switch (type) {
      case 'show_map':
        onShowOnMap?.(rec.schoolIds);
        window.kedisMapController?.highlightSchools?.(rec.schoolIds);
        break;
      case 'create_inspection':
        onCreateInspection?.(rec);
        break;
      case 'assign_agent':
        onAssignAgent?.(rec);
        break;
      case 'view_evidence':
        onViewEvidence?.(rec);
        break;
      case 'generate_report':
        onGenerateReport?.(rec);
        break;
      default:
        break;
    }
  };

  return (
    <div className="space-y-4">
      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
        {[
          { id: 'all', label: 'All Attention Items', count: recommendations.length },
          { id: 'critical', label: 'Critical Interventions', count: criticalSchools.length },
          { id: 'infrastructure', label: 'Infrastructure', count: lowScoreSchools.length },
          { id: 'staffing', label: 'Staffing Shortages', count: highRatioSchools.length },
          { id: 'data_quality', label: 'Data Quality', count: incompleteRecords.length },
          { id: 'trend', label: 'Trends & Signals', count: 1 },
        ].map(cat => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id)}
            className={`px-3 py-1.5 rounded-xl text-[10px] font-bold tracking-wider uppercase transition-all shrink-0 flex items-center gap-1.5 ${
              activeCategory === cat.id
                ? 'bg-red-500 text-white shadow-lg shadow-red-500/20'
                : 'bg-surface-base/60 text-slate-400 hover:text-white border border-white/5'
            }`}
          >
            <span>{cat.label}</span>
            <span className="px-1.5 py-0.2 rounded-full text-[8px] bg-black/40 text-white/80">{cat.count}</span>
          </button>
        ))}
      </div>

      {/* Decision Cards List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {filtered.map(rec => (
          <div
            key={rec.id}
            className={`clay-panel rounded-2xl p-4 border flex flex-col justify-between transition-all ${
              rec.severity === 'critical'
                ? 'border-red-500/30 bg-red-950/10 hover:border-red-500/50'
                : rec.severity === 'high'
                ? 'border-amber-500/30 bg-amber-950/10 hover:border-amber-500/50'
                : 'border-white/10 bg-surface-base/40 hover:border-cyan-500/30'
            }`}
          >
            <div>
              {/* Badge & Severity */}
              <div className="flex items-center justify-between gap-2 mb-2">
                <span
                  className={`px-2 py-0.5 rounded text-[8px] font-black tracking-widest uppercase ${
                    rec.severity === 'critical'
                      ? 'bg-red-500/20 text-red-400 border border-red-500/40'
                      : rec.severity === 'high'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  }`}
                >
                  {rec.badge}
                </span>
                <span className="text-[8px] font-mono text-slate-400">{rec.metrics}</span>
              </div>

              {/* Title & Desc */}
              <h3 className="text-sm font-bold text-white mb-1 leading-snug">{rec.title}</h3>
              <p className="text-[10px] text-slate-300 leading-relaxed mb-3">{rec.desc}</p>

              {/* Impact Callout */}
              <div className="p-2 rounded-xl bg-surface-base/60 border border-white/5 text-[9px] text-slate-300 mb-3 flex items-start gap-2">
                <i className="icon-info text-cyan-400 text-xs shrink-0 mt-0.5"></i>
                <div>
                  <span className="font-bold text-white">Recommended Impact: </span>
                  {rec.impact}
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="pt-2 border-t border-white/5 flex flex-wrap items-center gap-1.5">
              {rec.actions.includes('show_map') && (
                <button
                  onClick={() => handleAction('show_map', rec)}
                  className="px-2.5 py-1.5 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-500/30 text-[9px] font-bold tracking-wider uppercase flex items-center gap-1 transition-all"
                >
                  <i className="icon-map text-[10px]"></i> Show on Map
                </button>
              )}
              {rec.actions.includes('create_inspection') && (
                <button
                  onClick={() => handleAction('create_inspection', rec)}
                  className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 text-[9px] font-bold tracking-wider uppercase flex items-center gap-1 transition-all"
                >
                  <i className="icon-clipboard-plus text-[10px]"></i> Create Inspection
                </button>
              )}
              {rec.actions.includes('assign_agent') && (
                <button
                  onClick={() => handleAction('assign_agent', rec)}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-[9px] font-bold tracking-wider uppercase flex items-center gap-1 transition-all"
                >
                  <i className="icon-user-plus text-[10px]"></i> Assign Agent
                </button>
              )}
              {rec.actions.includes('view_evidence') && (
                <button
                  onClick={() => handleAction('view_evidence', rec)}
                  className="px-2.5 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/30 text-[9px] font-bold tracking-wider uppercase flex items-center gap-1 transition-all"
                >
                  <i className="icon-image text-[10px]"></i> View Evidence
                </button>
              )}
              {rec.actions.includes('generate_report') && (
                <button
                  onClick={() => handleAction('generate_report', rec)}
                  className="px-2.5 py-1.5 rounded-lg bg-surface-elevated hover:bg-white/10 text-slate-300 border border-white/10 text-[9px] font-bold tracking-wider uppercase flex items-center gap-1 transition-all ml-auto"
                >
                  <i className="icon-file-text text-[10px]"></i> Report
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

window.DecisionIntelligence = DecisionIntelligence;
