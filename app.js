class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo.componentStack);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#0B1220] text-white">
          <div className="text-center p-8 bg-[#111827] rounded-xl">
            <h1 className="text-2xl font-bold text-red-500 mb-4">System Malfunction</h1>
            <p className="text-gray-400 mb-4">An error occurred in the operations center.</p>
            <button onClick={() => window.location.reload()} className="px-4 py-2 bg-blue-600 rounded-lg hover:bg-blue-700">
              Reinitialize System
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const GOV_DATA = {
  constituencies: [
    {
      id: 'ainamoi', name: 'Ainamoi', county: 'Kericho',
      center: [-0.3689, 35.2863],
      bounds: [[-0.42, 35.22], [-0.32, 35.35]],
      schools: [1, 2]
    },
    {
      id: 'soin', name: 'Soin/Sigowet', county: 'Kericho',
      center: [-0.4667, 35.1333],
      bounds: [[-0.52, 35.07], [-0.42, 35.20]],
      schools: [3]
    },
    {
      id: 'bureti', name: 'Bureti', county: 'Kericho',
      center: [-0.5200, 35.1000],
      bounds: [[-0.57, 35.03], [-0.47, 35.17]],
      schools: [4, 5]
    },
    {
      id: 'belgut', name: 'Belgut', county: 'Kericho',
      center: [-0.3000, 35.2000],
      bounds: [[-0.35, 35.13], [-0.25, 35.27]],
      schools: [6]
    }
  ],
  schools: [
    {
      id: 1, name: 'Kericho Early Ed Center', phase: 'ECDE',
      constituency: 'ainamoi', lat: -0.3689, lng: 35.2863,
      health: 'critical', score: 45,
      address: 'Kericho Town, Ainamoi Ward',
      contact: 'Mr. Kiprono - 0722 123 456',
      facilities: {
        classrooms: { rating: 'critical', notes: 'Cracked walls, leaking roof. 3 of 6 rooms unusable.' },
        washrooms: { rating: 'critical', notes: 'Pit latrine collapsing. No handwashing station.' },
        sportsFields: { rating: 'fair', notes: 'Open area available but uneven terrain, no equipment.' }
      },
      capacity: { students: 128, teachers: 4, ratio: '32:1' }
    },
    {
      id: 2, name: 'Kapsoit ECDE Centre', phase: 'ECDE',
      constituency: 'ainamoi', lat: -0.3889, lng: 35.3263,
      health: 'good', score: 88,
      address: 'Kapsoit, Ainamoi Ward',
      contact: 'Ms. Chelangat - 0723 987 654',
      facilities: {
        classrooms: { rating: 'good', notes: 'Well-maintained. Repainted this term.' },
        washrooms: { rating: 'good', notes: 'Flush toilets, running water available.' },
        sportsFields: { rating: 'good', notes: 'Level playing field, basic play equipment present.' }
      },
      capacity: { students: 64, teachers: 3, ratio: '21:1' }
    },
    {
      id: 3, name: 'Soin Bridge Academy', phase: 'Primary',
      constituency: 'soin', lat: -0.4667, lng: 35.1333,
      health: 'warning', score: 62,
      address: 'Soin Centre, Sigowet Ward',
      contact: 'Mr. Langat - 0720 555 789',
      facilities: {
        classrooms: { rating: 'warning', notes: 'Adequate but windows need repairs, some desks broken.' },
        washrooms: { rating: 'critical', notes: 'Only 2 latrines for 200 pupils. Overloaded.' },
        sportsFields: { rating: 'good', notes: 'Large field used for football and athletics.' }
      },
      capacity: { students: 210, teachers: 6, ratio: '35:1' }
    },
    {
      id: 4, name: 'Cheborge ECDE', phase: 'ECDE',
      constituency: 'bureti', lat: -0.5200, lng: 35.1000,
      health: 'warning', score: 55,
      address: 'Cheborge, Bureti Ward',
      contact: 'Mrs. Biwott - 0721 333 444',
      facilities: {
        classrooms: { rating: 'warning', notes: 'Single classroom in fair condition, needs roof patch.' },
        washrooms: { rating: 'critical', notes: 'No functional latrine. Children use bush.' },
        sportsFields: { rating: 'fair', notes: 'Small play area, no fencing from road.' }
      },
      capacity: { students: 42, teachers: 1, ratio: '42:1' }
    },
    {
      id: 5, name: 'Bureti Central Primary', phase: 'Primary',
      constituency: 'bureti', lat: -0.5300, lng: 35.0800,
      health: 'good', score: 82,
      address: 'Bureti Market, Bureti Ward',
      contact: 'Mr. Towett - 0724 666 777',
      facilities: {
        classrooms: { rating: 'good', notes: '8 classrooms in good condition. Recent renovation.' },
        washrooms: { rating: 'good', notes: 'Separate boys/girls toilets, water tanks installed.' },
        sportsFields: { rating: 'warning', notes: 'Field needs levelling, drainage issues in rainy season.' }
      },
      capacity: { students: 340, teachers: 10, ratio: '34:1' }
    },
    {
      id: 6, name: 'Belgut Sunrise School', phase: 'Primary',
      constituency: 'belgut', lat: -0.3000, lng: 35.2000,
      health: 'critical', score: 38,
      address: 'Belgut, Chemamul Ward',
      contact: 'Mr. Koech - 0725 888 999',
      facilities: {
        classrooms: { rating: 'critical', notes: 'Mud walls, dirt floor. 2 classrooms condemned.' },
        washrooms: { rating: 'critical', notes: 'No sanitation facility at all.' },
        sportsFields: { rating: 'good', notes: 'Adequate open ground for outdoor activities.' }
      },
      capacity: { students: 156, teachers: 3, ratio: '52:1' }
    }
  ],
  nationalBenchmarkRatio: 25
};

function getConstituency(data, id) {
  return data.constituencies.find(c => c.id === id);
}

function getSchoolsByConstituency(data, constId) {
  const c = getConstituency(data, constId);
  if (!c) return [];
  return data.schools.filter(s => c.schools.includes(s.id));
}

function healthConfig(health) {
  const map = {
    good: { color: '#22C55E', bg: 'bg-green-500/20', text: 'text-green-400', border: 'border-green-500/30', label: 'Good' },
    warning: { color: '#F59E0B', bg: 'bg-yellow-500/20', text: 'text-yellow-400', border: 'border-yellow-500/30', label: 'Fair' },
    critical: { color: '#EF4444', bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500/30', label: 'Critical' }
  };
  return map[health] || map.good;
}

function ratioColor(ratio, benchmark) {
  const num = parseInt(ratio);
  if (num <= benchmark) return 'text-green-400';
  if (num <= benchmark + 10) return 'text-yellow-400';
  return 'text-red-400';
}

function PreviewCard({ school, onViewMore, onClose }) {
  const hc = healthConfig(school.health);
  return (
    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30 animate-slide-up" data-name="PreviewCard">
      <div className="bg-[#111827] border border-gray-700 rounded-xl shadow-2xl p-4 w-[360px] backdrop-blur-md">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-bold text-white truncate">{school.name}</h4>
            <p className="text-xs text-gray-400 truncate mt-0.5">{school.address}</p>
          </div>
          <button onClick={onClose} className="ml-2 p-1 rounded-lg hover:bg-gray-700 text-gray-500 hover:text-white">
            <div className="icon-x text-sm"></div>
          </button>
        </div>
        <div className="flex items-center justify-between">
          <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${hc.bg} ${hc.text} ${hc.border}`}>
            {hc.label} — {school.score}%
          </span>
          <button onClick={onViewMore} className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium rounded-lg transition-colors flex items-center">
            View More <div className="icon-chevron-right ml-1 text-[10px]"></div>
          </button>
        </div>
      </div>
      <style>{`
        @keyframes slide-up { from { opacity: 0; transform: translateX(-50%) translateY(12px); } to { opacity: 1; transform: translateX(-50%) translateY(0); } }
        .animate-slide-up { animation: slide-up 0.2s ease-out; }
      `}</style>
    </div>
  );
}

function App() {
  const [selectedConstituency, setSelectedConstituency] = React.useState(null);
  const [selectedSchool, setSelectedSchool] = React.useState(null);
  const [showFullReport, setShowFullReport] = React.useState(false);
  const [data, setData] = React.useState(GOV_DATA);

  React.useEffect(() => {
    fetch('/api/schools')
      .then(r => r.json())
      .then(setData)
      .catch(() => {});
  }, []);

  const handleSelectConstituency = React.useCallback((constId) => {
    setSelectedConstituency(constId);
    setSelectedSchool(null);
    setShowFullReport(false);
  }, []);

  const handleSelectSchool = React.useCallback((school) => {
    setSelectedSchool(school);
    setShowFullReport(false);
  }, []);

  const handleViewMore = React.useCallback(() => {
    setShowFullReport(true);
  }, []);

  const handleCloseReport = React.useCallback(() => {
    setShowFullReport(false);
  }, []);

  const handleClosePreview = React.useCallback(() => {
    setSelectedSchool(null);
  }, []);

  const handleCloseList = React.useCallback(() => {
    setSelectedConstituency(null);
    setSelectedSchool(null);
    setShowFullReport(false);
  }, []);

  try {
    return (
      <div className="h-screen w-screen flex overflow-hidden bg-[#0B1220]">
        <Sidebar />
        
        <div className="flex-1 flex flex-col relative h-full">
          <Topbar />
          
          <div className="flex-1 relative w-full h-full">
            <MapArea
              selectedConstituency={selectedConstituency}
              selectedSchool={selectedSchool}
              onSelectConstituency={handleSelectConstituency}
              onSelectSchool={handleSelectSchool}
              data={data}
            />
            <KPIWidgets />
            
            {selectedConstituency && !showFullReport && (
              <SchoolList
                constituency={getConstituency(data, selectedConstituency)}
                schools={getSchoolsByConstituency(data, selectedConstituency)}
                selectedSchool={selectedSchool}
                onSelectSchool={handleSelectSchool}
                onClose={handleCloseList}
              />
            )}
            
            {selectedSchool && !showFullReport && (
              <PreviewCard
                school={selectedSchool}
                onViewMore={handleViewMore}
                onClose={handleClosePreview}
              />
            )}
            
            {showFullReport && selectedSchool && (
              <RightDrawer
                school={selectedSchool}
                constituency={getConstituency(data, selectedSchool.constituency)}
                onClose={handleCloseReport}
                benchmarkRatio={data.nationalBenchmarkRatio}
              />
            )}
          </div>
        </div>
      </div>
    );
  } catch (error) {
    console.error('App component error:', error);
    return null;
  }
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
