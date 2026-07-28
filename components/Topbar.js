function Topbar({ stats, onMenu }) {
  const kpis = [
    { label:'Schools', value:28 },
    { label:'Constituencies', value:4 },
    { label:'Students', value:'6,130' },
    { label:'Teachers', value:230 },
    { label:'Student:Teacher', value:'27:1' },
  ];
  return (
    <header className="h-14 bg-[#0F172A]/80 backdrop-blur-md border-b border-gray-800/50 flex items-center justify-between px-3 lg:px-6 shrink-0">
      <div className="flex items-center gap-2 text-xs text-gray-400">
        <button onClick={onMenu} className="lg:hidden icon-btn mr-1"><div className="icon-menu text-lg"></div></button>
        <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse hidden lg:block"></div>
        <span className="truncate max-w-[140px] lg:max-w-none">Kericho County — Ministry of Education</span>
      </div>
      <div className="flex items-center gap-2 lg:gap-4 overflow-x-auto scrollbar-thin">
        {kpis.map(k => (
          <div key={k.label} className="flex items-center gap-1 lg:gap-2 text-xs whitespace-nowrap">
            <span className="hidden lg:inline text-gray-500">{k.label}</span>
            <span className="text-white font-semibold">{k.value}</span>
          </div>
        ))}
      </div>
    </header>
  );
}
