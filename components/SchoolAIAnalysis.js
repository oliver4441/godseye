function SchoolAIAnalysis() {
  return (
    <div className="bg-blue-900/10 border border-blue-500/20 rounded-2xl p-6 relative overflow-hidden" data-name="SchoolAIAnalysis" data-file="components/SchoolAIAnalysis.js">
      <div className="absolute top-0 right-0 p-8 opacity-5">
        <div className="icon-brain text-9xl text-blue-500"></div>
      </div>
      
      <div className="flex items-center space-x-3 mb-6 relative z-10">
        <div className="p-2 bg-blue-500/20 rounded-lg">
          <div className="icon-sparkles text-blue-400 text-xl"></div>
        </div>
        <h2 className="text-xl font-bold text-white">AI Intelligence Summary</h2>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
        <div className="md:col-span-2 space-y-4">
          <div>
            <h3 className="text-sm text-blue-400 font-semibold uppercase tracking-wider mb-2">Executive Overview</h3>
            <p className="text-gray-300 leading-relaxed">
              The facility is currently operating under critical conditions primarily due to failing water infrastructure and unsafe sanitation facilities. While the student-to-teacher ratio (32:1) remains within acceptable margins, physical structures including the main classroom roof require immediate intervention before the upcoming rainy season.
            </p>
          </div>
          
          <div className="grid grid-cols-2 gap-4 pt-4">
            <div>
              <h3 className="text-sm text-gray-400 font-semibold uppercase tracking-wider mb-2">Key Strengths</h3>
              <ul className="space-y-2">
                <li className="flex items-start text-sm text-gray-300">
                  <div className="icon-circle-check text-green-500 mt-0.5 mr-2 text-xs"></div> Attendance remains stable (94%)
                </li>
                <li className="flex items-start text-sm text-gray-300">
                  <div className="icon-circle-check text-green-500 mt-0.5 mr-2 text-xs"></div> Sufficient learning materials
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-sm text-gray-400 font-semibold uppercase tracking-wider mb-2">Critical Vulnerabilities</h3>
              <ul className="space-y-2">
                <li className="flex items-start text-sm text-gray-300">
                  <div className="icon-triangle-alert text-red-500 mt-0.5 mr-2 text-xs"></div> Contaminated main water tank
                </li>
                <li className="flex items-start text-sm text-gray-300">
                  <div className="icon-triangle-alert text-red-500 mt-0.5 mr-2 text-xs"></div> Collapsing latrine block
                </li>
              </ul>
            </div>
          </div>
        </div>
        
        <div className="bg-[#0B1220]/50 rounded-xl p-5 border border-blue-500/10">
          <h3 className="text-sm text-gray-400 font-semibold uppercase tracking-wider mb-4">Recommended Actions</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
              <span className="text-sm text-red-400 font-medium">1. Emergency Water Delivery</span>
              <span className="text-xs bg-red-500/20 text-red-400 px-2 py-1 rounded">Immediate</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-orange-500/10 border border-orange-500/20 rounded-lg">
              <span className="text-sm text-orange-400 font-medium">2. Repair Latrine Block</span>
              <span className="text-xs bg-orange-500/20 text-orange-400 px-2 py-1 rounded">High Priority</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
              <span className="text-sm text-blue-400 font-medium">3. Roof Maintenance</span>
              <span className="text-xs bg-blue-500/20 text-blue-400 px-2 py-1 rounded">Next 30 Days</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}