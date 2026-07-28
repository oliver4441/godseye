function SchoolHero({ school }) {
  if (!school) return null;
  const hc = school.health === 'good' ? { color: 'text-green-400', bg: 'bg-green-500/20', border: 'border-green-500/30' }
    : school.health === 'critical' ? { color: 'text-red-400', bg: 'bg-red-500/20', border: 'border-red-500/30' }
    : { color: 'text-yellow-400', bg: 'bg-yellow-500/20', border: 'border-yellow-500/30' };

  const phaseColors = {
    ECDE: { bg: 'bg-blue-500/20', text: 'text-blue-400', border: 'border-blue-500/30' },
    Primary: { bg: 'bg-purple-500/20', text: 'text-purple-400', border: 'border-purple-500/30' },
    Secondary: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', border: 'border-emerald-500/30' },
  };
  const pc = phaseColors[school.phase] || phaseColors.ECDE;

  const icon = school.health === 'critical' ? 'icon-triangle-alert' : school.health === 'warning' ? 'icon-alert-circle' : 'icon-check-circle';

  return (
    <div className="relative" data-name="SchoolHero" data-file="components/SchoolHero.js">
      <div className="h-80 w-full bg-gray-800 relative">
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
              <span className="px-3 py-1 bg-green-500/20 text-green-400 rounded-full text-sm font-medium border border-green-500/30 flex items-center">
                <div className="icon-map-pin mr-1.5 text-xs"></div> GPS Verified
              </span>
            </div>
            
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-2">{school.name}</h1>
            
            <div className="flex items-center space-x-6 text-gray-400 mt-4">
              <div className="flex items-center">
                <div className="icon-map text-gray-500 mr-2"></div>
                Kericho County, {school.constituency?.charAt(0).toUpperCase() + school.constituency?.slice(1)}
              </div>
              {school.address && (
                <div className="flex items-center">
                  <div className="icon-map-pin text-gray-500 mr-2"></div>
                  {school.address}
                </div>
              )}
            </div>
          </div>
          
          <div className="flex gap-4">
            <div className="bg-[#111827] border border-gray-800 rounded-xl p-4 flex flex-col items-center justify-center min-w-[120px]">
              <div className="text-3xl font-bold text-white mb-1">{school.capacity?.students || 0}</div>
              <div className="text-xs text-gray-400 uppercase tracking-wider">Students</div>
            </div>
            <div className="bg-[#111827] border border-gray-800 rounded-xl p-4 flex flex-col items-center justify-center min-w-[120px]">
              <div className="text-3xl font-bold text-white mb-1">{school.capacity?.teachers || 0}</div>
              <div className="text-xs text-gray-400 uppercase tracking-wider">Teachers</div>
            </div>
            <div className="bg-[#111827] border border-gray-800 rounded-xl p-4 flex flex-col items-center justify-center min-w-[120px]">
              <div className={`text-3xl font-bold mb-1 ${school.health === 'critical' ? 'text-red-500' : school.health === 'warning' ? 'text-yellow-500' : 'text-green-500'}`}>
                {school.capacity?.ratio || 'N/A'}
              </div>
              <div className="text-xs text-gray-400 uppercase tracking-wider">Ratio</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
