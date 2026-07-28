function Sidebar({ activeView = 'intelligence-map', onNavigate = () => {} }) {
  const menuItems = [
    { id: 'dashboard', icon: 'icon-layout-dashboard', label: 'Dashboard' },
    { id: 'intelligence-map', icon: 'icon-map', label: 'Intelligence Map' },
    { id: 'schools', icon: 'icon-school', label: 'Schools' },
    { id: 'inspections', icon: 'icon-clipboard-check', label: 'Inspections' },
    { id: 'walkthroughs', icon: 'icon-footprints', label: 'Walkthroughs' },
    { id: 'media-gallery', icon: 'icon-image', label: 'Media Gallery' },
    { id: 'analytics', icon: 'icon-chart-bar', label: 'Analytics' },
    { id: 'ai-intelligence', icon: 'icon-brain', label: 'AI Intelligence' },
    { id: 'alerts', icon: 'icon-bell', label: 'Alerts' },
    { id: 'reports', icon: 'icon-file-text', label: 'Reports' }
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
            <button key={idx} onClick={() => onNavigate(item.id)} className={`w-full flex items-center px-3 py-3 rounded-lg transition-colors group ${activeView === item.id ? 'bg-blue-600/10 text-blue-500' : 'text-gray-400 hover:bg-gray-800 hover:text-white'}`}>
              <div className={`${item.icon} text-xl ${activeView === item.id ? 'text-blue-500' : 'text-gray-400 group-hover:text-white'}`}></div>
              <span className="hidden lg:block ml-3 text-sm font-medium">{item.label}</span>
              {activeView === item.id && <div className="hidden lg:block ml-auto w-1.5 h-1.5 rounded-full bg-blue-500"></div>}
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
