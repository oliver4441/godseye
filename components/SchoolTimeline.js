function SchoolTimeline() {
  const events = [
    { title: 'AI Report Generated', date: 'Today, 09:41 AM', type: 'ai', icon: 'icon-brain', color: 'text-blue-400', bg: 'bg-blue-500/10' },
    { title: 'Inspection Completed', date: 'Oct 12, 2026', type: 'inspection', icon: 'icon-clipboard-check', color: 'text-green-400', bg: 'bg-green-500/10' },
    { title: 'Critical Alert: Water Supply', date: 'Oct 10, 2026', type: 'alert', icon: 'icon-triangle-alert', color: 'text-red-400', bg: 'bg-red-500/10' },
    { title: 'Teacher Added: Sarah K.', date: 'Sep 28, 2026', type: 'user', icon: 'icon-user-plus', color: 'text-gray-400', bg: 'bg-gray-800' }
  ];

  return (
    <div data-name="SchoolTimeline" data-file="components/SchoolTimeline.js">
      <h2 className="text-2xl font-bold text-white mb-6 flex items-center">
        <div className="icon-history mr-3 text-blue-500"></div> Intelligence Timeline
      </h2>
      
      <div className="bg-[#111827] rounded-xl border border-gray-800 p-6">
        <div className="space-y-8 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-gray-800 before:to-transparent">
          
          {events.map((event, idx) => (
            <div key={idx} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
              <div className={`flex items-center justify-center w-10 h-10 rounded-full border-4 border-[#111827] shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-[0_0_0_2px_rgba(255,255,255,0.05)] ${event.bg} ${event.color} z-10`}>
                <div className={`${event.icon} text-lg`}></div>
              </div>
              
              <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 rounded-xl bg-[#0B1220] border border-gray-800 shadow">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-bold text-white text-sm">{event.title}</h3>
                  <time className="text-xs text-gray-500">{event.date}</time>
                </div>
                {event.type === 'inspection' && <p className="text-xs text-gray-400 mt-2">Conducted by Inspector John Doe. 12 photos uploaded.</p>}
                {event.type === 'ai' && <p className="text-xs text-gray-400 mt-2">Analysis complete. 3 critical vulnerabilities identified.</p>}
              </div>
            </div>
          ))}
          
        </div>
      </div>
    </div>
  );
}