function SchoolHero({ school }) {
  if (!school) return null;
  const hc = school.health === 'good' ? { color: 'text-status-good', bg: 'bg-status-good-bg', border: 'border-status-good-border' }
    : school.health === 'critical' ? { color: 'text-status-critical', bg: 'bg-status-critical-bg', border: 'border-status-critical-border' }
    : { color: 'text-status-warning', bg: 'bg-status-warning-bg', border: 'border-status-warning-border' };

  const phaseColors = {
    ECDE: { bg: 'bg-brand-blue/20', text: 'text-brand-blue', border: 'border-brand-blue/30' },
    Primary: { bg: 'bg-purple-500/20', text: 'text-purple-400', border: 'border-purple-500/30' },
    Secondary: { bg: 'bg-status-good/20', text: 'text-status-good', border: 'border-status-good/30' },
    'Adult Education': { bg: 'bg-cyan-500/20', text: 'text-cyan-400', border: 'border-cyan-500/30' },
    Polytechnic: { bg: 'bg-orange-500/20', text: 'text-orange-400', border: 'border-orange-500/30' },
    College: { bg: 'bg-rose-500/20', text: 'text-rose-400', border: 'border-rose-500/30' },
    'Non-Formal': { bg: 'bg-slate-500/20', text: 'text-slate-400', border: 'border-slate-500/30' },
  };
  const pc = phaseColors[school.phase] || phaseColors.ECDE;

  const icon = school.health === 'critical' ? 'icon-triangle-alert' : school.health === 'warning' ? 'icon-circle-alert' : 'icon-circle-check';

  const sourceStyles = {
    'Census 2010': 'bg-slate-500/10 text-slate-300 border-slate-500/20',
    'MOE 2016': 'bg-amber-500/10 text-amber-300 border-amber-500/25',
    'OSM 2026': 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25',
  };

  return (
    <div className="relative" data-name="SchoolHero" data-file="components/SchoolHero.js">
      <div className="h-80 w-full bg-surface-hover relative">
        <img
          src={`https://picsum.photos/seed/school-${school.id}/2000/800`}
          className="w-full h-full object-cover opacity-50"
          alt={school.name}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220] via-[#0B1220]/50 to-transparent"></div>
      </div>
      
      <div className="max-w-7xl mx-auto px-6 relative -mt-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <div className="flex items-center space-x-3 mb-4 flex-wrap gap-y-2">
              <span className={`px-3 py-1 ${hc.bg} ${hc.color} rounded-full text-sm font-bold border ${hc.border} flex items-center`}>
                <div className={`${icon} mr-1.5 text-xs`}></div> {school.score} — {school.health.charAt(0).toUpperCase() + school.health.slice(1)}
              </span>
              <span className={`px-3 py-1 ${pc.bg} ${pc.text} rounded-full text-sm font-medium border ${pc.border} flex items-center`}>
                <div className="icon-building-2 mr-1.5 text-xs"></div> {school.phase}
              </span>
              <span className="px-3 py-1 bg-status-good-bg text-status-good rounded-full text-sm font-medium border border-status-good-border flex items-center">
                <div className="icon-map-pin mr-1.5 text-xs"></div> GPS Verified
              </span>
              {school.source && (
                <span className={`px-3 py-1 ${sourceStyles[school.source] || 'bg-surface-hover text-text-tertiary border-surface-border'} rounded-full text-sm font-medium border flex items-center`} title={`Data source: ${school.source}`}>
                  <div className="icon-database mr-1.5 text-xs"></div> {school.source}
                </span>
              )}
            </div>
            
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-2">{school.name}</h1>
            
            <div className="flex items-center space-x-6 text-text-tertiary mt-4">
              <div className="flex items-center">
                <div className="icon-map text-text-muted mr-2"></div>
                Kericho County, {school.constituency?.charAt(0).toUpperCase() + school.constituency?.slice(1)}
              </div>
              {school.address && (
                <div className="flex items-center">
                  <div className="icon-map-pin text-text-muted mr-2"></div>
                  {school.address}
                </div>
              )}
            </div>
          </div>
          
          <div className="flex gap-4">
            <div className="bg-surface-elevated border border-surface-border rounded-xl p-4 flex flex-col items-center justify-center min-w-[120px]">
              <div className="text-3xl font-bold text-text-primary mb-1">{school.capacity?.students || 0}</div>
              <div className="text-xs text-text-tertiary uppercase tracking-wider">Students</div>
            </div>
            <div className="bg-surface-elevated border border-surface-border rounded-xl p-4 flex flex-col items-center justify-center min-w-[120px]">
              <div className="text-3xl font-bold text-text-primary mb-1">{school.capacity?.teachers || 0}</div>
              <div className="text-xs text-text-tertiary uppercase tracking-wider">Teachers</div>
            </div>
            <div className="bg-surface-elevated border border-surface-border rounded-xl p-4 flex flex-col items-center justify-center min-w-[120px]">
              <div className={`text-3xl font-bold mb-1 ${school.health === 'critical' ? 'text-status-critical' : school.health === 'warning' ? 'text-status-warning' : 'text-status-good'}`}>
                {school.capacity?.ratio || 'N/A'}
              </div>
              <div className="text-xs text-text-tertiary uppercase tracking-wider">Ratio</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

window.SchoolHero = SchoolHero;
