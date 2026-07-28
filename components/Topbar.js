function Topbar({ stats }) {
  const kpis = [
    { label:'Schools', value:28 },
    { label:'Constituencies', value:4 },
    { label:'Students', value:'6,130' },
    { label:'Teachers', value:230 },
    { label:'Student:Teacher', value:'27:1' },
  ];
  return (
    <header className="h-14 bg-[#0F172A]/80 backdrop-blur-md border-b border-gray-800/50 flex items-center justify-between px-6 shrink-0">
      <div className="flex items-center gap-2 text-xs text-gray-400">
        <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
        Kericho County Government — Ministry of Education
      </div>
      <div className="flex items-center gap-4">
        {kpis.map(k => (
          <div key={k.label} className="flex items-center gap-2 text-xs">
            <span className="text-gray-500">{k.label}</span>
            <span className="text-white font-semibold">{k.value}</span>
          </div>
        ))}
      </div>
    </header>
  );
}
