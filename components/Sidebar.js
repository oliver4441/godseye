const { useState } = React;

const nav = [
  { id:'home', icon:'icon-layout-dashboard', label:'Command Center' },
  { id:'map', icon:'icon-map', label:'Intelligence Map' },
  { id:'schools', icon:'icon-building-2', label:'Schools' },
  { id:'inspections', icon:'icon-clipboard-check', label:'Inspections' },
  { id:'projects', icon:'icon-hard-hat', label:'Projects' },
  { id:'ai', icon:'icon-brain', label:'AI Center' },
  { id:'analytics', icon:'icon-bar-chart-3', label:'Analytics' },
  { id:'alerts', icon:'icon-bell', label:'Alerts' },
  { id:'users', icon:'icon-users', label:'Users' },
  { id:'reports', icon:'icon-file-text', label:'Reports' },
];

function Sidebar({ active, onNav }) {
  return (
    <aside className="w-64 h-screen bg-[#0F172A]/90 backdrop-blur-md border-r border-gray-800/50 flex flex-col shrink-0">
      <div className="p-5 border-b border-gray-800/50">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg overflow-hidden flex items-center justify-center shrink-0 bg-gradient-to-br from-blue-500/20 to-blue-600/10 border border-blue-400/15">
            <img src="/assets/192.png" alt="KEDIS" className="w-full h-full object-contain" />
          </div>
          <div>
            <div className="text-sm font-bold text-white tracking-wide">KEDIS</div>
            <div className="text-[9px] text-gray-500 leading-tight">National Operations Center</div>
          </div>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto p-3 space-y-1 scrollbar-thin">
        {nav.map(n => (
          <button key={n.id}
            onClick={() => onNav(n.id)}
            className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm transition-all ${
              active === n.id
                ? 'bg-blue-500/15 text-blue-400 border border-blue-500/20'
                : 'text-gray-400 hover:text-white hover:bg-gray-800/40'
            }`}
          >
            <div className={`${n.icon} text-base`}></div>
            {n.label}
          </button>
        ))}
      </nav>
      <div className="p-4 border-t border-gray-800/50">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-500/30 to-emerald-600/10 border border-emerald-400/20 flex items-center justify-center text-emerald-400">
            <div className="icon-user text-sm"></div>
          </div>
          <div className="text-xs text-gray-400">
            <div className="text-white font-medium">Admin</div>
            <div className="text-[10px] text-gray-500">Ministry of Education</div>
          </div>
        </div>
      </div>
    </aside>
  );
}
