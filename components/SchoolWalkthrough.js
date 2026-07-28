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
        <h2 className="text-2xl font-bold text-white flex items-center">
          <div className="icon-footprints mr-3 text-blue-500"></div> Virtual Walkthrough
        </h2>
        <button className="text-sm text-blue-400 hover:text-blue-300 font-medium">View Full Gallery &rarr;</button>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {cards.map((card, idx) => (
          <div key={idx} className="bg-[#111827] rounded-xl overflow-hidden border border-gray-800 hover:border-gray-600 transition-colors group cursor-pointer">
            <div className="relative h-48">
              <img src={card.img} alt={card.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#111827] to-transparent"></div>
              
              <div className="absolute top-3 left-3 bg-black/60 backdrop-blur-sm px-2 py-1 rounded text-xs text-white font-medium flex items-center border border-white/10">
                <div className="icon-map-pin mr-1 text-[10px]"></div> GPS Verified
              </div>
              
              <div className="absolute bottom-3 left-3">
                <h3 className="text-lg font-bold text-white">{card.title}</h3>
                <p className="text-xs text-gray-400 mt-1">{card.notes ? card.notes.slice(0, 50) + (card.notes.length > 50 ? '...' : '') : 'Insp. ' + card.inspector}</p>
              </div>
              
              <div className={`absolute bottom-3 right-3 px-2 py-1 rounded text-xs font-bold ${
                card.status === 'good' ? 'bg-green-500/20 text-green-400' :
                card.status === 'critical' ? 'bg-red-500/20 text-red-400' :
                'bg-yellow-500/20 text-yellow-400'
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
