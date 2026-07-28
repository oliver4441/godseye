function SchoolInfrastructure({ school }) {
  if (!school) return null;

  const fac = school.facilities || {};
  const facilities = ['classrooms', 'washrooms', 'sportsFields'];
  const labels = {
    classrooms: { icon: 'icon-building', label: 'Classrooms' },
    washrooms: { icon: 'icon-toilet', label: 'Washrooms' },
    sportsFields: { icon: 'icon-running', label: 'Sports Fields' }
  };
  const ratingColors = {
    good: { text: 'text-green-500', bg: 'bg-green-500/10', border: 'border-green-500/20', score: '90%' },
    warning: { text: 'text-yellow-500', bg: 'bg-yellow-500/10', border: 'border-yellow-500/20', score: '55%' },
    critical: { text: 'text-red-500', bg: 'bg-red-500/10', border: 'border-red-500/20', score: '25%' },
    fair: { text: 'text-yellow-500', bg: 'bg-yellow-500/10', border: 'border-yellow-500/20', score: '50%' },
    unknown: { text: 'text-gray-500', bg: 'bg-gray-500/10', border: 'border-gray-500/20', score: 'N/A' }
  };

  return (
    <div data-name="SchoolInfrastructure" data-file="components/SchoolInfrastructure.js">
      <h2 className="text-2xl font-bold text-white mb-6 flex items-center">
        <div className="icon-building mr-3 text-blue-500"></div> Facility Assessment
      </h2>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {facilities.map(key => {
          const f = fac[key] || { rating: 'unknown', notes: '' };
          const rc = ratingColors[f.rating] || ratingColors.unknown;
          const info = labels[key] || { icon: 'icon-building', label: key };
          return (
            <div key={key} className={`${rc.bg} ${rc.border} border rounded-xl p-5`}>
              <div className="flex items-center justify-between mb-3">
                <div className={`text-sm font-semibold ${rc.text} flex items-center gap-2`}>
                  <div className={info.icon}></div>
                  {info.label}
                </div>
                <div className={`text-lg font-bold ${rc.text}`}>{rc.score}</div>
              </div>
              {f.notes && (
                <p className="text-xs text-gray-400 leading-relaxed">{f.notes}</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
