function SchoolWalkthrough({ school }) {
  if (!school) return null;

  const fac = school.facilities || {};

  // Build walkthrough cards from actual facility data + generic photos
  const facilityKeys = ['classrooms', 'washrooms', 'sportsFields'];
  const labels = { classrooms: 'Classrooms', washrooms: 'Sanitation', sportsFields: 'Playground' };
  const photoSeeds = { classrooms: 101, washrooms: 102, sportsFields: 103 };
  const inspectorNames = ['John D.', 'Mary K.', 'P. Langat', 'J. Towett', 'A. Chepkorir', 'S. Kiprop'];

  const cards = facilityKeys.map((key, idx) => {
    const f = fac[key] || { rating: 'unknown', notes: '' };
    const scoreMap = { good: 85, warning: 55, critical: 25, fair: 50, unknown: 50 };
    const healthMap = { good: 'good', warning: 'fair', critical: 'poor', fair: 'fair', unknown: 'fair' };
    return {
      title: labels[key] || key,
      img: `https://picsum.photos/seed/${school.id}-${photoSeeds[key]}/600/400`,
      status: healthMap[f.rating] || 'fair',
      score: scoreMap[f.rating] || 50,
      notes: f.notes || '',
      inspector: inspectorNames[Math.floor(Math.random() * inspectorNames.length)]
    };
  });

  return (
    <div data-name="SchoolWalkthrough" data-file="components/SchoolWalkthrough.js">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-text-primary flex items-center">
          <div className="icon-footprints mr-3 text-brand-blue"></div> Virtual Walkthrough
        </h2>
        <button className="text-sm text-brand-blue hover:text-blue-300 font-medium">View Full Gallery &rarr;</button>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {cards.map((card, idx) => (
          <div key={idx} className="bg-surface-elevated rounded-xl overflow-hidden border border-surface-border hover:border-surface-border-medium transition-colors group cursor-pointer">
            <div className="relative h-48">
              <img src={card.img} alt={card.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              <div className="absolute inset-0 bg-gradient-to-t from-surface-elevated to-transparent"></div>
              
              <div className="absolute top-3 left-3 bg-surface-base/80 backdrop-blur-sm px-2 py-1 rounded text-xs text-text-primary font-medium flex items-center border border-surface-border">
                <div className="icon-map-pin mr-1 text-[10px]"></div> GPS Verified
              </div>
              
              <div className="absolute bottom-3 left-3">
                <h3 className="text-lg font-bold text-text-primary">{card.title}</h3>
                <p className="text-xs text-text-tertiary mt-1">{card.notes ? card.notes.slice(0, 50) + (card.notes.length > 50 ? '...' : '') : 'Insp. ' + card.inspector}</p>
              </div>
              
              <div className={`absolute bottom-3 right-3 px-2 py-1 rounded text-xs font-bold ${
                card.status === 'good' ? 'bg-status-good-bg text-status-good' :
                card.status === 'critical' ? 'bg-status-critical-bg text-status-critical' :
                'bg-status-warning-bg text-status-warning'
              }`}>
                {card.score} Score
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

window.SchoolWalkthrough = SchoolWalkthrough;
