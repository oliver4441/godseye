function SchoolInfrastructure() {
  const systems = [
    { name: 'Water', status: 'critical', val: '15%' },
    { name: 'Electricity', status: 'warning', val: '50%' },
    { name: 'Internet', status: 'critical', val: '0%' },
    { name: 'Roofing', status: 'warning', val: '45%' },
    { name: 'Walls', status: 'good', val: '80%' },
    { name: 'Furniture', status: 'good', val: '75%' }
  ];

  return (
    <div data-name="SchoolInfrastructure" data-file="components/SchoolInfrastructure.js">
      <h2 className="text-2xl font-bold text-white mb-6 flex items-center">
        <div className="icon-building mr-3 text-blue-500"></div> Infrastructure Systems
      </h2>
      
      <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
        {systems.map((sys, idx) => (
          <div key={idx} className="bg-[#111827] p-4 rounded-xl border border-gray-800 text-center">
            <div className={`text-2xl font-bold mb-1 ${sys.status === 'good' ? 'text-green-500' : sys.status === 'critical' ? 'text-red-500' : 'text-yellow-500'}`}>
              {sys.val}
            </div>
            <div className="text-xs text-gray-400 font-medium uppercase tracking-wider">{sys.name}</div>
          </div>
        ))}
      </div>
    </div>
  );
}