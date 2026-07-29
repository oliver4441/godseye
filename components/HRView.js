function HRView({ schools = [] }) {
  const teachers = schools.reduce((a, s) => a + (s.capacity?.teachers || 0), 0);
  const avgRatio = teachers > 0
    ? (schools.reduce((a, s) => a + (s.capacity?.students || 0), 0) / teachers).toFixed(1)
    : 'N/A';

  return (
    <div className="h-full flex flex-col gap-4 overflow-y-auto scrollbar-thin pr-1">
      {/* Stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Staff', value: teachers, icon: 'icon-users', color: 'text-blue-400' },
          { label: 'Avg Student:Teacher', value: `${avgRatio}:1`, icon: 'icon-activity', color: 'text-emerald-400' },
          { label: 'Schools Staffed', value: schools.filter(s => (s.capacity?.teachers || 0) > 0).length, icon: 'icon-building-2', color: 'text-violet-400' },
          { label: 'Schools Understaffed', value: schools.filter(s => {
            const r = s.capacity?.ratio;
            return r && r > 40;
          }).length, icon: 'icon-triangle-alert', color: 'text-amber-400' },
        ].map(k => (
          <div key={k.label} className="glass-panel p-4 flex items-center gap-3">
            <div className={`${k.icon} text-xl ${k.color}`}></div>
            <div>
              <div className="text-lg font-bold text-white">{k.value}</div>
              <div className="text-xs text-gray-500">{k.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* HR modules */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {[
          { title: 'Staff Deployment', desc: 'Track teacher placements across constituencies, identify gaps, and manage transfers.', icon: 'icon-user-cog' },
          { title: 'Attendance Monitoring', desc: 'Monitor teacher attendance rates, flag anomalies, and generate reports.', icon: 'icon-user-check' },
          { title: 'Training & Development', desc: 'Schedule and track professional development programs for education staff.', icon: 'icon-graduation-cap' },
          { title: 'Payroll Overview', desc: 'View payroll summaries, budget allocation, and staffing cost analysis.', icon: 'icon-wallet' },
        ].map(m => (
          <div key={m.title} className="glass-panel p-5 flex items-start gap-4 hover:border-gray-700/50 transition-colors cursor-pointer">
            <div className={`${m.icon} text-2xl text-blue-400/60 mt-1`}></div>
            <div>
              <h3 className="text-sm font-semibold text-white mb-1">{m.title}</h3>
              <p className="text-xs text-gray-500 leading-relaxed">{m.desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Coming soon note */}
      <div className="glass-panel p-4 text-center">
        <div className="icon-users text-3xl text-gray-700 mb-2"></div>
        <p className="text-sm text-gray-500">
          Human Resources module is under development. Core staffing data is already being tracked.
        </p>
      </div>
    </div>
  );
}
