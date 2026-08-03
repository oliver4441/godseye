function SchoolTimeline({ school }) {
  if (!school) return null;

  const events = [
    {
      title: 'AI Report Generated',
      date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + ', ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
      type: 'ai',
      icon: 'icon-brain',
      color: 'text-blue-400',
      bg: 'bg-blue-500/10',
      desc: `Analysis complete for ${school.name}. Score: ${school.score}%.`
    },
    {
      title: 'School Added to System',
      date: 'Oct 2026',
      type: 'inspection',
      icon: 'icon-clipboard-check',
      color: 'text-green-400',
      bg: 'bg-green-500/10',
      desc: `${school.phase} school registered in ${school.constituency?.charAt(0).toUpperCase() + school.constituency?.slice(1)} Constituency.`
    },
    {
      title: `Health Status: ${school.health.charAt(0).toUpperCase() + school.health.slice(1)}`,
      date: 'Current',
      type: 'alert',
      icon: school.health === 'good' ? 'icon-circle-check' : 'icon-triangle-alert',
      color: school.health === 'good' ? 'text-green-400' : school.health === 'critical' ? 'text-red-400' : 'text-yellow-400',
      bg: school.health === 'good' ? 'bg-green-500/10' : school.health === 'critical' ? 'bg-red-500/10' : 'bg-yellow-500/10',
      desc: `${school.capacity?.students || 0} students, ${school.capacity?.teachers || 0} teachers. Ratio: ${school.capacity?.ratio || 'N/A'}.`
    },
    {
      title: 'Digital Twin Created',
      date: 'Oct 2026',
      type: 'user',
      icon: 'icon-user-plus',
      color: 'text-gray-400',
      bg: 'bg-gray-800',
      desc: 'Profile activated in God\'s Eye management system.'
    }
  ];

  return (
    <div data-name="SchoolTimeline" data-file="components/SchoolTimeline.js">
      <h2 className="text-2xl font-bold text-text-primary mb-6 flex items-center">
        <div className="icon-history mr-3 text-brand-blue"></div> Intelligence Timeline
      </h2>
      
      <div className="bg-surface-elevated rounded-xl border border-surface-border p-6">
        <div className="space-y-8 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-gray-800 before:to-transparent">
          
          {events.map((event, idx) => (
            <div key={idx} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
              <div className={`flex items-center justify-center w-10 h-10 rounded-full border-4 border-surface-elevated shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-[0_0_0_2px_rgba(255,255,255,0.05)] ${event.bg} ${event.color} z-10`}>
                <div className={`${event.icon} text-lg`}></div>
              </div>
              
              <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 rounded-xl bg-surface-deepest border border-surface-border shadow-elevation-sm">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-bold text-text-primary text-sm">{event.title}</h3>
                  <time className="text-xs text-text-tertiary">{event.date}</time>
                </div>
                <p className="text-xs text-text-tertiary mt-2">{event.desc}</p>
              </div>
            </div>
          ))}
          
        </div>
      </div>
    </div>
  );
}

window.SchoolTimeline = SchoolTimeline;
