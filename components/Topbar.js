function Topbar() {
  return (
    <div className="h-16 glass-panel border-b-0 rounded-none border-x-0 absolute top-0 w-full z-10 flex items-center justify-between px-6" data-name="Topbar" data-file="components/Topbar.js">
      <div className="flex items-center space-x-4 flex-1">
        <div className="relative w-96">
          <div className="icon-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"></div>
          <input 
            type="text" 
            placeholder="Search natural language (e.g. Schools without water in Kericho)..." 
            className="w-full bg-[#0F172A] border border-gray-700 text-sm rounded-lg pl-10 pr-4 py-2 text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors"
          />
        </div>
        
        <div className="hidden md:flex space-x-2">
          <select className="bg-[#0F172A] border border-gray-700 text-sm rounded-lg px-3 py-2 text-gray-300 focus:outline-none">
            <option>All Counties</option>
            <option>Nairobi</option>
            <option>Kericho</option>
          </select>
          <select className="bg-[#0F172A] border border-gray-700 text-sm rounded-lg px-3 py-2 text-gray-300 focus:outline-none">
            <option>All Constituencies</option>
          </select>
        </div>
      </div>
      
      <div className="flex items-center space-x-2">
        <button className="icon-btn relative">
          <div className="icon-sparkles text-blue-400"></div>
        </button>
        <button className="icon-btn">
          <div className="icon-moon text-gray-400"></div>
        </button>
        <button className="icon-btn relative">
          <div className="icon-bell text-gray-400"></div>
          <div className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500"></div>
        </button>
        <div className="w-px h-6 bg-gray-700 mx-2"></div>
        <button className="flex items-center space-x-2 p-1 rounded-lg hover:bg-gray-800 transition-colors">
          <img src="https://ui-avatars.com/api/?name=Op+Center&background=0D8ABC&color=fff" className="w-8 h-8 rounded-full" />
        </button>
      </div>
    </div>
  );
}