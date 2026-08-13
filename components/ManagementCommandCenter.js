/* KEDIS Management Command Center — Unified Administrative Dashboard.
 * Includes: Overview, Decision Intelligence, Predictive Risk Forecasting, Early Warnings,
 * What-If Simulations, Resource Prioritization, School Registry CRM, Data Quality Center,
 * Regional Drill-Down, Field Operations, Constituency Compare, Reports, and Audit Trail.
 */
const { useState, useMemo, useEffect, useCallback } = React;

function ManagementCommandCenter({
  schools = [],
  constituencies = [],
  onLocateSchool,
  onAskVia,
  onSwitchToSpatial,
}) {
  const [activeTab, setActiveTab] = useState('overview');
  const [predictionHorizon, setPredictionHorizon] = useState('6m');

  // Core metrics
  const stats = useMemo(() => {
    const total = schools.length;
    const students = schools.reduce((a, s) => a + Number(s.capacity?.students || 0), 0);
    const teachers = schools.reduce((a, s) => a + Number(s.capacity?.teachers || 0), 0);
    const good = schools.filter(s => s.health === 'good').length;
    const warning = schools.filter(s => s.health === 'warning').length;
    const critical = schools.filter(s => s.health === 'critical').length;
    const ratio = teachers ? (students / teachers).toFixed(1) : '—';
    const highRatioCount = schools.filter(s => Number(s.capacity?.ratio || 0) > 40).length;
    const incompleteCount = schools.filter(s => !s.lat || !s.lng || s.score === 0).length;

    return {
      total,
      students,
      teachers,
      good,
      warning,
      critical,
      ratio,
      highRatioCount,
      incompleteCount,
      verifiedPct: Math.round(((total - incompleteCount) / Math.max(1, total)) * 100),
    };
  }, [schools]);

  const handleKpiClick = (type) => {
    switch (type) {
      case 'critical':
        window.kedisMapController?.setHealthFilter?.('critical');
        onSwitchToSpatial?.();
        break;
      case 'warning':
        window.kedisMapController?.setHealthFilter?.('warning');
        onSwitchToSpatial?.();
        break;
      case 'high_ratio':
        window.kedisMapController?.setMode?.('capacity');
        onSwitchToSpatial?.();
        break;
      case 'incomplete':
        window.kedisMapController?.setMode?.('data_quality');
        onSwitchToSpatial?.();
        break;
      default:
        break;
    }
  };

  return (
    <div className="fixed inset-0 top-14 bg-surface-deepest/95 backdrop-blur-2xl z-[40] flex flex-col pointer-events-auto overflow-hidden animate-fade-in">
      {/* Top Command Bar / Navigation Tabs */}
      <div className="bg-surface-base/80 border-b border-white/10 px-4 py-2 flex items-center justify-between gap-3 overflow-x-auto shrink-0">
        <div className="flex items-center gap-1 shrink-0 overflow-x-auto max-w-[85vw] pb-1 sm:pb-0 scrollbar-thin">
          {[
            { id: 'overview', label: 'Overview', icon: 'icon-layout-grid' },
            { id: 'decision', label: 'Attention', icon: 'icon-alert-triangle', badge: stats.critical },
            { id: 'predictive', label: 'Predictive Intel', icon: 'icon-sparkles', badge: 'Forecast' },
            { id: 'early_warnings', label: 'Early Warnings', icon: 'icon-bell-ring', badge: 'Active' },
            { id: 'simulation', label: 'Simulations', icon: 'icon-calculator' },
            { id: 'resource_allocation', label: 'Resources', icon: 'icon-coins' },
            { id: 'crm', label: 'Registry CRM', icon: 'icon-database' },
            { id: 'data_quality', label: 'Data Quality', icon: 'icon-shield-check', badge: `${stats.verifiedPct}%` },
            { id: 'drilldown', label: 'Hierarchy', icon: 'icon-git-branch' },
            { id: 'operations', label: 'Field Ops', icon: 'icon-users', badge: 'Live' },
            { id: 'compare', label: 'Compare', icon: 'icon-git-compare' },
            { id: 'reports', label: 'Reports', icon: 'icon-file-text' },
            { id: 'audit', label: 'Audit Trail', icon: 'icon-shield' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold tracking-wider uppercase transition-all flex items-center gap-1.5 shrink-0 ${
                activeTab === tab.id
                  ? 'bg-cyan-500 text-slate-950 font-black shadow-lg shadow-cyan-500/20'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <i className={`${tab.icon} text-xs`}></i>
              <span>{tab.label}</span>
              {tab.badge && (
                <span className={`px-1.5 py-0.2 rounded-full text-[7.5px] font-mono ${activeTab === tab.id ? 'bg-black/30 text-white' : 'bg-surface-elevated text-cyan-300'}`}>
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => onSwitchToSpatial?.()}
            className="px-3 py-1.5 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-500/40 text-[9.5px] font-bold tracking-wider uppercase flex items-center gap-1.5 transition-all"
          >
            <i className="icon-globe text-xs"></i> 3D Map
          </button>
        </div>
      </div>

      {/* Main Workspace Area */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 max-w-7xl mx-auto w-full space-y-6 scrollbar-thin">
        {/* TAB 1: EXECUTIVE OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Interactive KPI Matrix */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <button
                onClick={() => handleKpiClick('all')}
                className="clay-panel rounded-2xl p-3.5 border border-white/10 text-left hover:border-cyan-500/40 transition-all group"
              >
                <div className="text-[8px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center justify-between">
                  <span>Total Schools</span>
                  <i className="icon-building text-slate-500 group-hover:text-cyan-400"></i>
                </div>
                <div className="text-xl font-black font-mono text-white">{stats.total}</div>
                <div className="text-[7.5px] text-slate-400 mt-1">Kericho County</div>
              </button>

              <button
                onClick={() => handleKpiClick('critical')}
                className="clay-panel rounded-2xl p-3.5 border border-red-500/30 bg-red-950/10 text-left hover:border-red-500/60 transition-all group"
              >
                <div className="text-[8px] font-bold text-red-400 uppercase tracking-wider mb-1 flex items-center justify-between">
                  <span>Critical Schools</span>
                  <i className="icon-alert-triangle text-red-400"></i>
                </div>
                <div className="text-xl font-black font-mono text-red-400">{stats.critical}</div>
                <div className="text-[7.5px] text-red-300 mt-1">Click to filter map →</div>
              </button>

              <button
                onClick={() => handleKpiClick('warning')}
                className="clay-panel rounded-2xl p-3.5 border border-amber-500/30 bg-amber-950/10 text-left hover:border-amber-500/60 transition-all group"
              >
                <div className="text-[8px] font-bold text-amber-300 uppercase tracking-wider mb-1 flex items-center justify-between">
                  <span>Fair / Warning</span>
                  <i className="icon-alert-circle text-amber-300"></i>
                </div>
                <div className="text-xl font-black font-mono text-amber-300">{stats.warning}</div>
                <div className="text-[7.5px] text-amber-300 mt-1">Click to filter map →</div>
              </button>

              <button
                onClick={() => handleKpiClick('high_ratio')}
                className="clay-panel rounded-2xl p-3.5 border border-white/10 text-left hover:border-cyan-500/40 transition-all group"
              >
                <div className="text-[8px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center justify-between">
                  <span>Staff Ratio</span>
                  <i className="icon-users text-slate-500 group-hover:text-cyan-400"></i>
                </div>
                <div className="text-xl font-black font-mono text-white">{stats.ratio}:1</div>
                <div className="text-[7.5px] text-amber-400 mt-1">{stats.highRatioCount} schools &gt; 40:1</div>
              </button>

              <button
                onClick={() => handleKpiClick('incomplete')}
                className="clay-panel rounded-2xl p-3.5 border border-white/10 text-left hover:border-cyan-500/40 transition-all group"
              >
                <div className="text-[8px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center justify-between">
                  <span>Data Quality</span>
                  <i className="icon-shield-check text-slate-500 group-hover:text-emerald-400"></i>
                </div>
                <div className="text-xl font-black font-mono text-emerald-400">{stats.verifiedPct}%</div>
                <div className="text-[7.5px] text-slate-400 mt-1">{stats.incompleteCount} incomplete records</div>
              </button>

              <div className="clay-panel rounded-2xl p-3.5 border border-white/10 text-left">
                <div className="text-[8px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center justify-between">
                  <span>Total Cohort</span>
                  <i className="icon-graduation-cap text-slate-500"></i>
                </div>
                <div className="text-xl font-black font-mono text-cyan-300">{(stats.students / 1000).toFixed(1)}k</div>
                <div className="text-[7.5px] text-slate-400 mt-1">{stats.teachers.toLocaleString()} Teachers</div>
              </div>
            </div>

            {/* Quick Attention & Predictions Row */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse"></span>
                  <h2 className="text-xs font-bold text-white uppercase tracking-wider">What Requires Immediate Attention</h2>
                </div>
                <button
                  onClick={() => setActiveTab('decision')}
                  className="text-[9px] font-bold text-cyan-400 hover:text-cyan-300 uppercase"
                >
                  View All ({stats.critical + stats.highRatioCount}) →
                </button>
              </div>

              <DecisionIntelligence
                schools={schools}
                constituencies={constituencies}
                onShowOnMap={ids => {
                  window.kedisMapController?.highlightSchools?.(ids);
                  onSwitchToSpatial?.();
                }}
                onCreateInspection={() => setActiveTab('operations')}
                onAssignAgent={() => setActiveTab('operations')}
                onViewEvidence={() => setActiveTab('crm')}
                onGenerateReport={() => setActiveTab('reports')}
              />
            </div>
          </div>
        )}

        {/* TAB 2: WHAT REQUIRES ATTENTION */}
        {activeTab === 'decision' && (
          <DecisionIntelligence
            schools={schools}
            constituencies={constituencies}
            onShowOnMap={ids => {
              window.kedisMapController?.highlightSchools?.(ids);
              onSwitchToSpatial?.();
            }}
            onCreateInspection={() => setActiveTab('operations')}
            onAssignAgent={() => setActiveTab('operations')}
            onViewEvidence={() => setActiveTab('crm')}
            onGenerateReport={() => setActiveTab('reports')}
          />
        )}

        {/* TAB 3: PREDICTIVE RISK FORECASTING */}
        {activeTab === 'predictive' && (
          <PredictionTimeline
            horizon={predictionHorizon}
            onHorizonChange={setPredictionHorizon}
            schools={schools}
            onLocateSchool={s => {
              onLocateSchool?.(s);
              onSwitchToSpatial?.();
            }}
          />
        )}

        {/* TAB 4: EARLY WARNING SYSTEM */}
        {activeTab === 'early_warnings' && (
          <EarlyWarningPanel
            schools={schools}
            onLocateSchool={s => {
              onLocateSchool?.(s);
              onSwitchToSpatial?.();
            }}
            onCreateMission={() => setActiveTab('operations')}
            onOpenVIA={onAskVia}
          />
        )}

        {/* TAB 5: SCENARIO SIMULATOR */}
        {activeTab === 'simulation' && (
          <ScenarioSimulator
            schools={schools}
            onShowOnMap={ids => {
              window.kedisMapController?.highlightSchools?.(ids);
              onSwitchToSpatial?.();
            }}
            onOpenVIA={onAskVia}
          />
        )}

        {/* TAB 6: RESOURCE ALLOCATION */}
        {activeTab === 'resource_allocation' && (
          <ResourceAllocationPanel
            schools={schools}
            onLocateSchool={s => {
              onLocateSchool?.(s);
              onSwitchToSpatial?.();
            }}
            onCreateMission={() => setActiveTab('operations')}
          />
        )}

        {/* TAB 7: SCHOOL REGISTRY CRM */}
        {activeTab === 'crm' && (
          <div className="relative min-h-[500px]">
            <ManagementCRM
              schools={schools}
              constituencies={constituencies}
              onLocate={s => {
                onLocateSchool?.(s);
                onSwitchToSpatial?.();
              }}
              onAskVia={s => onAskVia?.(`Analyze ${s.name} in detail.`)}
            />
          </div>
        )}

        {/* TAB 8: DATA QUALITY CENTER */}
        {activeTab === 'data_quality' && (
          <DataQualityCenter
            schools={schools}
            constituencies={constituencies}
            onLocateSchool={s => {
              onLocateSchool?.(s);
              onSwitchToSpatial?.();
            }}
          />
        )}

        {/* TAB 9: REGIONAL DRILL-DOWN */}
        {activeTab === 'drilldown' && (
          <RegionalDrillDown
            schools={schools}
            constituencies={constituencies}
            onSelectSubcounty={c => {
              window.kedisMapController?.focusConstituency?.(c.id);
            }}
            onSelectSchool={s => {
              onLocateSchool?.(s);
              onSwitchToSpatial?.();
            }}
            onAskVia={onAskVia}
          />
        )}

        {/* TAB 10: FIELD OPERATIONS */}
        {activeTab === 'operations' && (
          <FieldOpsCenter
            schools={schools}
            constituencies={constituencies}
            onLocateAgent={() => onSwitchToSpatial?.()}
            onLocateSchool={s => {
              onLocateSchool?.(s);
              onSwitchToSpatial?.();
            }}
          />
        )}

        {/* TAB 11: CONSTITUENCY COMPARE */}
        {activeTab === 'compare' && (
          <div className="p-4">
            <ConstituencyCompare
              schools={schools}
              constituencies={constituencies}
              visible={true}
              onClose={() => setActiveTab('overview')}
            />
          </div>
        )}

        {/* TAB 12: EXECUTIVE REPORTS */}
        {activeTab === 'reports' && (
          <ExecutiveReportPanel
            schools={schools}
            constituencies={constituencies}
          />
        )}

        {/* TAB 13: AUDIT TRAIL */}
        {activeTab === 'audit' && (
          <AuditLogPanel />
        )}
      </div>
    </div>
  );
}

window.ManagementCommandCenter = ManagementCommandCenter;
