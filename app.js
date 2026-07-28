const { useState, useEffect } = React;
const { createRoot } = ReactDOM;

function App() {
  const [view, setView] = useState('map');
  const [selected, setSelected] = useState(null);
  const [menu, setMenu] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch('/api/schools')
      .then(r => {
        if (!r.ok) throw new Error('API returned ' + r.status);
        return r.json();
      })
      .then(d => { setData(d); setLoading(false); })
      .catch(e => { setError(e.message); setLoading(false); });
  }, []);

  // Loading state
  if (loading) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-[#0B1220] text-white">
        <div className="w-10 h-10 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mb-4"></div>
        <div className="text-sm text-gray-400">Loading God's Eye dashboard...</div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-[#0B1220] text-white p-8">
        <div className="icon-triangle-alert text-4xl text-red-500 mb-4"></div>
        <h2 className="text-xl font-bold mb-2">Connection Error</h2>
        <p className="text-sm text-gray-400 mb-4 text-center max-w-md">
          Could not reach the API. Make sure the backend is deployed with a valid DATABASE_URL.
        </p>
        <button onClick={() => window.location.reload()} className="px-4 py-2 bg-blue-600 rounded-lg hover:bg-blue-700 text-sm">
          Retry
        </button>
      </div>
    );
  }

  const { schools = [], constituencies = [], nationalBenchmarkRatio = 25 } = data || {};

  return (
    <div className="h-screen flex flex-col bg-[#0B1220] text-white">
      <Topbar stats={{ schools: schools.length, students: schools.reduce((a, s) => a + s.capacity.students, 0) }} onMenu={() => setMenu(m => !m)} />

      <div className="flex flex-1 overflow-hidden">
        {/* Mobile overlay backdrop */}
        {menu && <div className="fixed inset-0 bg-black/60 z-30 lg:hidden" onClick={() => setMenu(false)}></div>}

        {/* Sidebar */}
        <div className={`${menu ? 'fixed left-0 top-14 bottom-0 z-40' : 'hidden'} lg:relative lg:flex`}>
          <Sidebar active={view} onNav={(v) => { setView(v); setMenu(false); }} />
        </div>

        {/* Main area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 flex flex-col lg:flex-row gap-4 p-4 overflow-hidden">
            {/* Center: map or schools list */}
            <div className="flex-1 relative min-h-0">
              {view === 'map'
                ? <MapArea schools={schools} constituencies={constituencies} onSelectSchool={s => setSelected(s)} />
                : <SchoolList schools={schools} onSelect={s => setSelected(s)} />
              }
            </div>

            {/* Right drawer */}
            {selected && (
              <RightDrawer school={selected} onClose={() => setSelected(null)} />
            )}
          </div>
        </div>
      </div>

      {/* Bottom KPI bar */}
      <KPIWidgets schools={schools} nationalBenchmarkRatio={nationalBenchmarkRatio} />
    </div>
  );
}

const root = createRoot(document.getElementById('root'));
root.render(<App />);
