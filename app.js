const { useState } = React;
const { createRoot } = ReactDOM;

const SCHOOLS = [
  { id:1, name:'Kericho High School', lat:-0.3689, lng:35.2833, students:890, teachers:32, status:'good' },
  { id:2, name:'Kapsabet Boys', lat:-0.2089, lng:35.1150, students:1200, teachers:45, status:'excellent' },
  { id:3, name:'Chepngaina Primary', lat:-0.4500, lng:35.1500, students:420, teachers:15, status:'fair' },
  { id:4, name:'Litein High', lat:-0.5000, lng:35.2000, students:650, teachers:24, status:'good' },
  { id:5, name:'Kipkelion Girls', lat:-0.2000, lng:35.0500, students:540, teachers:20, status:'good' },
  { id:6, name:'Kapkatet Secondary', lat:-0.5500, lng:35.3000, students:380, teachers:14, status:'fair' },
  { id:7, name:'Bomet Central', lat:-0.7812, lng:35.3375, students:720, teachers:28, status:'good' },
  { id:8, name:'Sotik Highlands', lat:-0.6800, lng:35.1000, students:510, teachers:19, status:'excellent' },
  { id:9, name:'Cheborgei Primary', lat:-0.3200, lng:35.3800, students:310, teachers:11, status:'fair' },
  { id:10, name:'Koiwa Mixed', lat:-0.4200, lng:35.2500, students:280, teachers:10, status:'fair' },
  { id:11, name:'Sigowet Secondary', lat:-0.3800, lng:35.0800, students:460, teachers:17, status:'good' },
  { id:12, name:'Soin Primary', lat:-0.2800, lng:35.2000, students:340, teachers:12, status:'good' },
];

function App() {
  const [view, setView] = useState('map');
  const [selected, setSelected] = useState(null);
  const [menu, setMenu] = useState(false);

  return (
    <div className="h-screen flex flex-col bg-[#0B1220] text-white">
      <Topbar stats={{}} onMenu={() => setMenu(m => !m)} />

      <div className="flex flex-1 overflow-hidden">
        {/* Mobile overlay backdrop */}
        {menu && <div className="fixed inset-0 bg-black/60 z-30 lg:hidden" onClick={() => setMenu(false)}></div>}

        {/* Sidebar: hidden mobile, fixed overlay when open */}
        <div className={`${menu ? 'fixed left-0 top-14 bottom-0 z-40' : 'hidden'} lg:relative lg:flex`}>
          <Sidebar active={view} onNav={(v) => { setView(v); setMenu(false); }} />
        </div>

        {/* Main area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 flex flex-col lg:flex-row gap-4 p-4 overflow-hidden">
            {/* Center: map or schools list */}
            <div className="flex-1 relative min-h-0">
              {view === 'map'
                ? <MapArea onSelectSchool={s => setSelected(s)} />
                : <SchoolList schools={SCHOOLS} onSelect={s => setSelected(s)} />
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
      <KPIWidgets schools={SCHOOLS} />
    </div>
  );
}

const root = createRoot(document.getElementById('root'));
root.render(<App />);
