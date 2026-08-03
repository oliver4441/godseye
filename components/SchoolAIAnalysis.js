function SchoolAIAnalysis({ school }) {
  if (!school) return null;

  // Generate dynamic summary based on facilities
  const fac = school.facilities || {};
  const criticalItems = [];
  const goodItems = [];

  if (fac.classrooms) {
    if (fac.classrooms.rating === 'critical') criticalItems.push('Deteriorating classroom structures require urgent repairs');
    else if (fac.classrooms.rating === 'good') goodItems.push('Classrooms in good condition');
    else criticalItems.push('Classroom maintenance needed');
  }
  if (fac.washrooms) {
    if (fac.washrooms.rating === 'critical') criticalItems.push('Unsafe or non-existent sanitation facilities');
    else if (fac.washrooms.rating === 'good') goodItems.push('Adequate sanitation facilities available');
    else criticalItems.push('Sanitation facilities need upgrading');
  }
  if (fac.sportsFields) {
    if (fac.sportsFields.rating === 'critical') criticalItems.push('No adequate play or recreational space');
    else if (fac.sportsFields.rating === 'good') goodItems.push('Playground and sports facilities available');
    else criticalItems.push('Play area requires improvement');
  }

  const ratio = school.capacity?.ratio || 'N/A';
  const ratioOk = parseInt(ratio) <= 30;

  const summary = `The school is currently operating under **${school.health}** conditions with an overall score of **${school.score}%**. ` +
    (ratioOk
      ? `The student-to-teacher ratio (${ratio}) is within acceptable margins. `
      : `The student-to-teacher ratio (${ratio}) exceeds recommended levels and needs attention. `) +
    `Located in ${school.constituency?.charAt(0).toUpperCase() + school.constituency?.slice(1)} Constituency, this ${school.phase.toLowerCase()} institution serves **${school.capacity?.students || 0} students** with **${school.capacity?.teachers || 0} teachers**.`;

  return (
    <div className="bg-brand-blue/10 border border-brand-blue/20 rounded-2xl p-6 relative overflow-hidden" data-name="SchoolAIAnalysis" data-file="components/SchoolAIAnalysis.js">
      <div className="absolute top-0 right-0 p-8 opacity-5">
        <div className="icon-brain text-9xl text-brand-blue"></div>
      </div>
      
      <div className="flex items-center space-x-3 mb-6 relative z-10">
        <div className="p-2 bg-brand-blue/20 rounded-lg">
          <div className="icon-sparkles text-brand-blue text-xl"></div>
        </div>
        <h2 className="text-xl font-bold text-text-primary">AI Intelligence Summary</h2>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
        <div className="md:col-span-2 space-y-4">
          <div>
            <h3 className="text-sm text-brand-blue font-semibold uppercase tracking-wider mb-2">Executive Overview</h3>
            <p className="text-text-secondary leading-relaxed">{summary}</p>
          </div>
          
          <div className="grid grid-cols-2 gap-4 pt-4">
            <div>
              <h3 className="text-sm text-text-tertiary font-semibold uppercase tracking-wider mb-2">Key Strengths</h3>
              <ul className="space-y-2">
                {(goodItems.length > 0 ? goodItems : ['Enrolled population stable']).map((item, i) => (
                  <li key={i} className="flex items-start text-sm text-text-secondary">
                    <div className="icon-circle-check text-status-good mt-0.5 mr-2 text-xs"></div> {item}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm text-text-tertiary font-semibold uppercase tracking-wider mb-2">Critical Vulnerabilities</h3>
              <ul className="space-y-2">
                {(criticalItems.length > 0 ? criticalItems : ['No critical issues flagged']).map((item, i) => (
                  <li key={i} className="flex items-start text-sm text-text-secondary">
                    <div className="icon-triangle-alert text-status-critical mt-0.5 mr-2 text-xs"></div> {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        
        <div className="bg-surface-deepest/50 rounded-xl p-5 border border-brand-blue/10">
          <h3 className="text-sm text-text-tertiary font-semibold uppercase tracking-wider mb-4">Recommended Actions</h3>
          <div className="space-y-3">
            {criticalItems.slice(0, 3).map((item, i) => (
              <div key={i} className={`flex items-center justify-between p-3 rounded-lg $                {i === 0 ? 'bg-status-critical-bg border border-status-critical-border' :
                i === 1 ? 'bg-status-warning-bg border border-status-warning-border' :
                'bg-brand-blue/10 border border-brand-blue/20'
              }`}>
                <span className={`text-sm font-medium ${
                  i === 0 ? 'text-status-critical' : i === 1 ? 'text-status-warning' : 'text-brand-blue'
                }`}>
                  {i + 1}. {item.length > 40 ? item.slice(0, 40) + '...' : item}
                </span>
                <span className={`text-xs px-2 py-1 rounded ${
                  i === 0 ? 'bg-status-critical-bg text-status-critical' :
                  i === 1 ? 'bg-status-warning-bg text-status-warning' :
                  'bg-brand-blue/20 text-brand-blue'
                }`}>
                  {i === 0 ? 'Immediate' : i === 1 ? 'High Priority' : 'Next 30 Days'}
                </span>
              </div>
            ))}
            {criticalItems.length === 0 && (
              <div className="text-sm text-gray-500 text-center py-4">Facility is in good standing.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

window.SchoolAIAnalysis = SchoolAIAnalysis;
