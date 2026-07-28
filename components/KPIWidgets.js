const healthConfig = {
  good: { label: 'Good', text: 'text-green-400' },
  warning: { label: 'Fair', text: 'text-yellow-400' },
  critical: { label: 'Critical', text: 'text-red-400' }
};

function KPIWidgets({ schools, nationalBenchmarkRatio = 25 }) {
  const total = schools.length;
  const students = schools.reduce((a, s) => a + (s.capacity?.students || 0), 0);
  const teachers = schools.reduce((a, s) => a + (s.capacity?.teachers || 0), 0);
  const ratio = teachers > 0 ? (students / teachers).toFixed(1) : 'N/A';
  const critical = schools.filter(s => s.health === 'critical').length;
  const warning = schools.filter(s => s.health === 'warning').length;
  const good = schools.filter(s => s.health === 'good').length;

  return (
    <div className="flex items-center gap-2 lg:gap-4 px-3 lg:px-6 py-3 bg-[#0F172A]/60 backdrop-blur-md border-t border-gray-800/50 shrink-0 overflow-x-auto scrollbar-thin">
      {[
        { label: 'Schools', value: total },
        { label: 'Students', value: students.toLocaleString() },
        { label: 'Teachers', value: teachers },
        { label: 'Avg Ratio', value: `${ratio}:1` },
        { label: 'Good', value: good, accent: healthConfig.good.text },
        { label: 'Fair', value: warning, accent: healthConfig.warning.text },
        { label: 'Critical', value: critical, accent: healthConfig.critical.text },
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
