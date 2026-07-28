function KPIWidgets({ schools }) {
  const total = schools.length;
  const students = schools.reduce((a, s) => a + s.students, 0);
  const teachers = schools.reduce((a, s) => a + s.teachers, 0);
  const ratio = (students / teachers).toFixed(1);
  const excellent = schools.filter(s => s.status === 'excellent').length;
  return (
    <div className="flex items-center gap-2 lg:gap-4 px-3 lg:px-6 py-3 bg-[#0F172A]/60 backdrop-blur-md border-t border-gray-800/50 shrink-0 overflow-x-auto scrollbar-thin">
      {[
        { label:'Schools', value:total },
        { label:'Total Students', value:students.toLocaleString() },
        { label:'Teachers', value:teachers },
        { label:'Avg Ratio', value:`${ratio}:1` },
        { label:'Excellent', value:excellent, accent:'text-green-400' },
      ].map(k => (
        <div key={k.label} className="flex items-center gap-2.5 text-xs text-gray-400">
          <div className={`text-lg font-bold ${k.accent || 'text-white'}`}>{k.value}</div>
          <span>{k.label}</span>
          <div className="w-px h-6 bg-gray-800 last:hidden"></div>
        </div>
      ))}
    </div>
  );
}
