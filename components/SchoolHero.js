function SchoolHero() {
  return (
    <div className="relative" data-name="SchoolHero" data-file="components/SchoolHero.js">
      <div className="h-80 w-full bg-gray-800 relative">
        <img src="https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&q=80&w=2000" className="w-full h-full object-cover opacity-50" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220] via-[#0B1220]/50 to-transparent"></div>
      </div>
      
      <div className="max-w-7xl mx-auto px-6 relative -mt-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <div className="flex items-center space-x-3 mb-4">
              <span className="px-3 py-1 bg-red-500/20 text-red-400 rounded-full text-sm font-bold border border-red-500/30 flex items-center">
                <div className="icon-triangle-alert mr-1.5 text-xs"></div> 45 Critical Health
              </span>
              <span className="px-3 py-1 bg-gray-800 text-gray-300 rounded-full text-sm font-medium border border-gray-700 flex items-center">
                <div className="icon-building-2 mr-1.5 text-xs"></div> Public ECDE
              </span>
              <span className="px-3 py-1 bg-green-500/20 text-green-400 rounded-full text-sm font-medium border border-green-500/30 flex items-center">
                <div className="icon-map-pin mr-1.5 text-xs"></div> GPS Verified
              </span>
            </div>
            
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-2">Kericho Early Ed Center</h1>
            
            <div className="flex items-center space-x-6 text-gray-400 mt-4">
              <div className="flex items-center"><div className="icon-map text-gray-500 mr-2"></div> Kericho County, Ainamoi</div>
              <div className="flex items-center"><div className="icon-calendar text-gray-500 mr-2"></div> Inspected: 2 days ago</div>
            </div>
          </div>
          
          <div className="flex gap-4">
            <div className="bg-[#111827] border border-gray-800 rounded-xl p-4 flex flex-col items-center justify-center min-w-[120px]">
              <div className="text-3xl font-bold text-white mb-1">128</div>
              <div className="text-xs text-gray-400 uppercase tracking-wider">Students</div>
            </div>
            <div className="bg-[#111827] border border-gray-800 rounded-xl p-4 flex flex-col items-center justify-center min-w-[120px]">
              <div className="text-3xl font-bold text-white mb-1">4</div>
              <div className="text-xs text-gray-400 uppercase tracking-wider">Teachers</div>
            </div>
            <div className="bg-[#111827] border border-gray-800 rounded-xl p-4 flex flex-col items-center justify-center min-w-[120px]">
              <div className="text-3xl font-bold text-yellow-500 mb-1">32:1</div>
              <div className="text-xs text-gray-400 uppercase tracking-wider">Ratio</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}