/* KEDIS Command Strip — floating adaptive context strip & experience switcher.
 * Provides seamless navigation between SPATIAL, MANAGEMENT, and FIELD OPERATIONS.
 * Adapts actions dynamically based on active context (County, Subcounty, School).
 */
const { useMemo, useCallback } = React;

function CommandStrip({
  experience = 'spatial',
  onExperienceChange,
  context = { level: 'county', name: 'Kericho County' },
  selectedSchool = null,
  schools = [],
  constituencies = [],
  onOpenLayers,
  onOpenModes,
  onOpenTools,
  onOpenCompare,
  onToggleAgents,
  agentsVisible = false,
  onOpenVIA,
  onInspectSchool,
  onShowNearby,
  onSchoolHistory,
  onGenerateReport,
  activeMode = 'health',
}) {
  // Aggregate stats
  const stats = useMemo(() => {
    const total = schools.length;
    const critical = schools.filter(s => s.health === 'critical').length;
    const verified = Math.round((schools.filter(s => s.score > 0 && s.lat && s.lng).length / Math.max(1, total)) * 100);
    const students = schools.reduce((a, s) => a + Number(s.capacity?.students || 0), 0);
    return { total, critical, verified, students };
  }, [schools]);

  // Subcounty stats if selected
  const subcountyStats = useMemo(() => {
    if (context.level !== 'subcounty' || !context.id) return null;
    const rows = schools.filter(s => String(s.constituency).toLowerCase() === String(context.id).toLowerCase() || String(s.constituency).toLowerCase() === String(context.name).toLowerCase());
    const critical = rows.filter(s => s.health === 'critical').length;
    const students = rows.reduce((a, s) => a + Number(s.capacity?.students || 0), 0);
    return { count: rows.length, critical, students };
  }, [context, schools]);

  const handleAction = useCallback((action) => {
    switch (action) {
      case 'layers': onOpenLayers?.(); break;
      case 'modes': onOpenModes?.(); break;
      case 'tools': onOpenTools?.(); break;
      case 'compare': onOpenCompare?.(); break;
      case 'agents': onToggleAgents?.(); break;
      case 'via': onOpenVIA?.(); break;
      case 'inspect': onInspectSchool?.(selectedSchool); break;
      case 'nearby': onShowNearby?.(selectedSchool); break;
      case 'history': onSchoolHistory?.(selectedSchool); break;
      case 'report': onGenerateReport?.(selectedSchool || context); break;
      default: break;
    }
  }, [onOpenLayers, onOpenModes, onOpenTools, onOpenCompare, onToggleAgents, onOpenVIA, onInspectSchool, onShowNearby, onSchoolHistory, onGenerateReport, selectedSchool, context]);

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[45] pointer-events-auto flex flex-col items-center gap-1.5 max-w-[96vw]">
      {/* Upper bar: Experience Switcher + Status ticker */}
      <div className="clay-panel rounded-2xl p-1.5 flex items-center gap-2 border border-white/10 backdrop-blur-2xl shadow-2xl overflow-x-auto max-w-full">
        {/* Experience Switcher */}
        <div className="flex items-center gap-1 bg-surface-base/60 rounded-xl p-0.5 border border-white/5 shrink-0">
          <button
            onClick={() => onExperienceChange?.('spatial')}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold tracking-wider uppercase transition-all flex items-center gap-1.5 ${
              experience === 'spatial'
                ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/25'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
            title="Spatial 3D Intelligence"
          >
            <i className="icon-globe text-[11px]"></i>
            <span className="hidden sm:inline">SPATIAL</span>
          </button>
          <button
            onClick={() => onExperienceChange?.('management')}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold tracking-wider uppercase transition-all flex items-center gap-1.5 ${
              experience === 'management'
                ? 'bg-cyan-500 text-slate-950 font-black shadow-lg shadow-cyan-500/25'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
            title="Management Command Center"
          >
            <i className="icon-layout-dashboard text-[11px]"></i>
            <span className="hidden sm:inline">MANAGEMENT</span>
          </button>
          <button
            onClick={() => onExperienceChange?.('field_ops')}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold tracking-wider uppercase transition-all flex items-center gap-1.5 ${
              experience === 'field_ops'
                ? 'bg-emerald-500 text-slate-950 font-black shadow-lg shadow-emerald-500/25'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
            title="Field Operations & Data Collection"
          >
            <i className="icon-clipboard-check text-[11px]"></i>
            <span className="hidden sm:inline">FIELD OPS</span>
          </button>
        </div>

        <div className="w-px h-5 bg-white/10 shrink-0"></div>

        {/* Adaptive Context Breadcrumb & Ticker */}
        <div className="flex items-center gap-2 px-2 text-[10px] font-medium text-slate-300 shrink-0">
          {selectedSchool ? (
            <div className="flex items-center gap-1.5 truncate max-w-[280px] sm:max-w-none">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse"></span>
              <span className="font-bold text-white uppercase">{selectedSchool.name}</span>
              <span className="text-slate-400">· {selectedSchool.phase || 'School'}</span>
              <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase ${
                selectedSchool.health === 'critical' ? 'bg-red-500/20 text-red-400 border border-red-500/30' :
                selectedSchool.health === 'warning' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
                'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
              }`}>
                {selectedSchool.health}
              </span>
            </div>
          ) : context.level === 'subcounty' && subcountyStats ? (
            <div className="flex items-center gap-1.5">
              <i className="icon-map-pin text-purple-400 text-[11px]"></i>
              <span className="font-bold text-white uppercase">{context.name}</span>
              <span className="text-slate-400">· {subcountyStats.count} Schools</span>
              <span className="text-red-400 font-semibold">· {subcountyStats.critical} Critical</span>
              <span className="text-slate-400">· {subcountyStats.students.toLocaleString()} Students</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 pulse-dot"></span>
              <span className="font-bold text-white">Kericho County</span>
              <span className="text-slate-400">· {stats.total} Schools</span>
              <span className="text-red-400 font-semibold">· {stats.critical} Critical</span>
              <span className="text-cyan-400 font-semibold">· {stats.verified}% Verified</span>
            </div>
          )}
        </div>

        <div className="w-px h-5 bg-white/10 shrink-0"></div>

        {/* Adaptive Context Actions */}
        <div className="flex items-center gap-1 shrink-0">
          {selectedSchool ? (
            <>
              <button
                onClick={() => handleAction('inspect')}
                className="clay-btn px-2.5 py-1 rounded-lg text-[9px] font-semibold text-cyan-300 hover:text-white flex items-center gap-1"
                title="Create Inspection"
              >
                <i className="icon-clipboard-plus text-[10px]"></i> Inspect
              </button>
              <button
                onClick={() => handleAction('nearby')}
                className="clay-btn px-2.5 py-1 rounded-lg text-[9px] font-semibold text-slate-300 hover:text-white flex items-center gap-1"
                title="What's Nearby"
              >
                <i className="icon-radar text-[10px]"></i> Nearby
              </button>
              <button
                onClick={() => handleAction('history')}
                className="clay-btn px-2.5 py-1 rounded-lg text-[9px] font-semibold text-slate-300 hover:text-white flex items-center gap-1"
                title="Digital History"
              >
                <i className="icon-history text-[10px]"></i> History
              </button>
              <button
                onClick={() => handleAction('report')}
                className="clay-btn px-2.5 py-1 rounded-lg text-[9px] font-semibold text-slate-300 hover:text-white flex items-center gap-1"
                title="Generate PDF Dossier"
              >
                <i className="icon-file-text text-[10px]"></i> Report
              </button>
            </>
          ) : context.level === 'subcounty' ? (
            <>
              <button
                onClick={() => handleAction('compare')}
                className="clay-btn px-2.5 py-1 rounded-lg text-[9px] font-semibold text-purple-300 hover:text-white flex items-center gap-1"
                title="Compare with another constituency"
              >
                <i className="icon-git-compare text-[10px]"></i> Compare
              </button>
              <button
                onClick={() => handleAction('tools')}
                className="clay-btn px-2.5 py-1 rounded-lg text-[9px] font-semibold text-slate-300 hover:text-white flex items-center gap-1"
                title="Spatial Tools"
              >
                <i className="icon-ruler text-[10px]"></i> Tools
              </button>
              <button
                onClick={() => handleAction('report')}
                className="clay-btn px-2.5 py-1 rounded-lg text-[9px] font-semibold text-slate-300 hover:text-white flex items-center gap-1"
                title="Subcounty Brief"
              >
                <i className="icon-file-text text-[10px]"></i> Report
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => handleAction('layers')}
                className="clay-btn px-2.5 py-1 rounded-lg text-[9px] font-semibold text-slate-300 hover:text-white flex items-center gap-1"
                title="Map Layers"
              >
                <i className="icon-layers text-[10px]"></i> Layers
              </button>
              <button
                onClick={() => handleAction('modes')}
                className="clay-btn px-2.5 py-1 rounded-lg text-[9px] font-semibold text-cyan-300 hover:text-white flex items-center gap-1"
                title="Intelligence Modes"
              >
                <i className="icon-sparkles text-[10px]"></i> Mode: <span className="capitalize">{activeMode}</span>
              </button>
              <button
                onClick={() => handleAction('tools')}
                className="clay-btn px-2.5 py-1 rounded-lg text-[9px] font-semibold text-slate-300 hover:text-white flex items-center gap-1"
                title="Map Tools"
              >
                <i className="icon-ruler text-[10px]"></i> Tools
              </button>
              <button
                onClick={() => handleAction('compare')}
                className="clay-btn px-2.5 py-1 rounded-lg text-[9px] font-semibold text-slate-300 hover:text-white flex items-center gap-1"
                title="Compare Regions"
              >
                <i className="icon-git-compare text-[10px]"></i> Compare
              </button>
              <button
                onClick={() => handleAction('agents')}
                className={`clay-btn px-2.5 py-1 rounded-lg text-[9px] font-semibold flex items-center gap-1 ${
                  agentsVisible ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'text-slate-300 hover:text-white'
                }`}
                title="Field Agents Visibility"
              >
                <i className="icon-users text-[10px]"></i> Agents
              </button>
            </>
          )}

          <button
            onClick={() => handleAction('via')}
            className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white text-[9px] font-bold tracking-wider uppercase shadow-lg shadow-cyan-500/20 flex items-center gap-1 ml-1"
            title="Ask VIA Copilot"
          >
            <i className="icon-bot text-[10px]"></i> VIA
          </button>
        </div>
      </div>
    </div>
  );
}

window.CommandStrip = CommandStrip;
