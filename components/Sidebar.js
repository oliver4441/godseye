function Sidebar() {
  const menuItems = [
    { icon: 'icon-layout-dashboard', label: 'Dashboard' },
    { icon: 'icon-map', label: 'Intelligence Map', active: true },
    { icon: 'icon-school', label: 'Schools' },
    { icon: 'icon-clipboard-check', label: 'Inspections' },
    { icon: 'icon-footprints', label: 'Walkthroughs' },
    { icon: 'icon-image', label: 'Media Gallery' },
    { icon: 'icon-chart-bar', label: 'Analytics' },
    { icon: 'icon-brain', label: 'AI Intelligence' },
    { icon: 'icon-bell', label: 'Alerts' },
    { icon: 'icon-file-text', label: 'Reports' }
  ];

  const bottomItems = [
    { icon: 'icon-settings', label: 'Settings' },
    { icon: 'icon-shield', label: 'Administration' }
  ];

  return (
    <div className="w-20 lg:w-64 bg-[#0F172A] border-r border-gray-800 flex flex-col justify-between transition-all duration-300 z-20" data-name="Sidebar" data-file="components/Sidebar.js">
      <div>
        <div className="h-16 flex items-center justify-center lg:justify-start lg:px-6 border-b border-gray-800">
          <div className="icon-eye text-blue-500 text-2xl"></div>
          <span className="hidden lg:block ml-3 font-bold text-lg tracking-wider">GOD'S EYE</span>
        </div>
        
        <nav className="p-3 lg:p-4 space-y-1">
          {menuItems.map((item, idx) => (
            <button key={idx} className={`w-full flex items-center px-3 py-3 rounded-lg transition-colors group ${item.active ? 'bg-blue-600/10 text-blue-500' : 'text-gray-400 hover:bg-gray-800 hover:text-white'}`}>
              <div className={`${item.icon} text-xl ${item.active ? 'text-blue-500' : 'text-gray-400 group-hover:text-white'}`}></div>
              <span className="hidden lg:block ml-3 text-sm font-medium">{item.label}</span>
              {item.active && <div className="hidden lg:block ml-auto w-1.5 h-1.5 rounded-full bg-blue-500"></div>}
            </button>
          ))}
        </nav>
      </div>
      
      <div className="p-3 lg:p-4 space-y-1 border-t border-gray-800">
        {bottomItems.map((item, idx) => (
          <button key={idx} className="w-full flex items-center px-3 py-3 rounded-lg text-gray-400 hover:bg-gray-800 hover:text-white transition-colors group">
            <div className={`${item.icon} text-xl group-hover:text-white`}></div>
            <span className="hidden lg:block ml-3 text-sm font-medium">{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}