function KPIWidgets() {
  const kpis = [
    { label: 'Total Schools', val: '12,450', trend: '+12', type: 'info', icon: 'icon-school' },
    { label: 'Critical Risk', val: '432', trend: '-5', type: 'danger', icon: 'icon-triangle-alert' },
    { label: 'Avg S/T Ratio', val: '45:1', trend: '+2', type: 'warning', icon: 'icon-users' },
  ];

  return (
    <div className="absolute top-20 left-6 z-10 flex flex-col space-y-4" data-name="KPIWidgets" data-file="components/KPIWidgets.js">
      <div className="glass-panel p-4 flex gap-4">
        {kpis.map((kpi, idx) => (
          <div key={idx} className="flex flex-col pr-4 border-r border-gray-700 last:border-0 last:pr-0">
            <span className="text-xs text-gray-400 font-medium uppercase tracking-wider mb-1">{kpi.label}</span>
            <div className="flex items-baseline space-x-2">
              <span className="text-2xl font-bold text-white tracking-tight">{kpi.val}</span>
              <span className={`text-xs ${kpi.type === 'danger' ? 'text-red-500' : kpi.type === 'warning' ? 'text-yellow-500' : 'text-blue-500'}`}>
                {kpi.trend}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}