function SchoolWalkthrough() {
  const cards = [
    { title: 'Entrance', img: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?w=600&q=80', status: 'fair', score: 65 },
    { title: 'Classrooms', img: 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=600&q=80', status: 'poor', score: 40 },
    { title: 'Water Source', img: 'https://images.unsplash.com/photo-1519782559132-47d0f9d9b6ed?w=600&q=80', status: 'critical', score: 15 },
    { title: 'Toilets', img: 'https://images.unsplash.com/photo-1515286299105-04bb2bb84814?w=600&q=80', status: 'critical', score: 20 },
    { title: 'Playground', img: 'https://images.unsplash.com/photo-1596464716127-f2a82984de30?w=600&q=80', status: 'good', score: 85 },
    { title: 'Kitchen', img: 'https://images.unsplash.com/photo-1556910103-1c02745a872f?w=600&q=80', status: 'fair', score: 55 }
  ];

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
                <p className="text-xs text-gray-400 mt-1">Insp. 2 days ago by John D.</p>
              </div>
              
              <div className={`absolute bottom-3 right-3 px-2 py-1 rounded text-xs font-bold ${card.status === 'good' ? 'bg-green-500/20 text-green-400' : card.status === 'critical' ? 'bg-red-500/20 text-red-400' : 'bg-yellow-500/20 text-yellow-400'}`}>
                {card.score} AI Score
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}