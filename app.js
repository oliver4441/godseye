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

const GOV_DATA = {"constituencies":[{"id":"ainamoi","name":"Ainamoi","county":"Kericho","center":[-0.3689,35.2863],"bounds":[[-0.42,35.22],[-0.32,35.35]],"schools":[1,2,7,8,9,10,11,12]},{"id":"belgut","name":"Belgut","county":"Kericho","center":[-0.3,35.2],"bounds":[[-0.35,35.13],[-0.25,35.27]],"schools":[6,23,24,25,26,27,28]},{"id":"bureti","name":"Bureti","county":"Kericho","center":[-0.52,35.1],"bounds":[[-0.57,35.03],[-0.47,35.17]],"schools":[4,5,18,19,20,21,22]},{"id":"soin","name":"Soin/Sigowet","county":"Kericho","center":[-0.4667,35.1333],"bounds":[[-0.52,35.07],[-0.42,35.2]],"schools":[3,13,14,15,16,17]}],"schools":[{"id":1,"name":"Kericho Early Ed Center","phase":"ECDE","constituency":"ainamoi","lat":-0.3689,"lng":35.2863,"health":"critical","score":45,"address":"Kericho Town, Ainamoi Ward","contact":"Mr. Kiprono - 0722 123 456","facilities":{"classrooms":{"rating":"critical","notes":"Cracked walls, leaking roof. 3 of 6 rooms unusable."},"sportsFields":{"rating":"fair","notes":"Open area available but uneven terrain, no equipment."},"washrooms":{"rating":"critical","notes":"Pit latrine collapsing. No handwashing station."}},"capacity":{"students":128,"teachers":4,"ratio":"32:1"}},{"id":2,"name":"Kapsoit ECDE Centre","phase":"ECDE","constituency":"ainamoi","lat":-0.3889,"lng":35.3263,"health":"good","score":88,"address":"Kapsoit, Ainamoi Ward","contact":"Ms. Chelangat - 0723 987 654","facilities":{"classrooms":{"rating":"good","notes":"Well-maintained. Repainted this term."},"sportsFields":{"rating":"good","notes":"Level playing field, basic play equipment present."},"washrooms":{"rating":"good","notes":"Flush toilets, running water available."}},"capacity":{"students":64,"teachers":3,"ratio":"21:1"}},{"id":3,"name":"Soin Bridge Academy","phase":"Primary","constituency":"soin","lat":-0.4667,"lng":35.1333,"health":"warning","score":62,"address":"Soin Centre, Sigowet Ward","contact":"Mr. Langat - 0720 555 789","facilities":{"classrooms":{"rating":"warning","notes":"Adequate but windows need repairs, some desks broken."},"sportsFields":{"rating":"good","notes":"Large field used for football and athletics."},"washrooms":{"rating":"critical","notes":"Only 2 latrines for 200 pupils. Overloaded."}},"capacity":{"students":210,"teachers":6,"ratio":"35:1"}},{"id":4,"name":"Cheborge ECDE","phase":"ECDE","constituency":"bureti","lat":-0.52,"lng":35.1,"health":"warning","score":55,"address":"Cheborge, Bureti Ward","contact":"Mrs. Biwott - 0721 333 444","facilities":{"classrooms":{"rating":"warning","notes":"Single classroom in fair condition, needs roof patch."},"sportsFields":{"rating":"fair","notes":"Small play area, no fencing from road."},"washrooms":{"rating":"critical","notes":"No functional latrine. Children use bush."}},"capacity":{"students":42,"teachers":1,"ratio":"42:1"}},{"id":5,"name":"Bureti Central Primary","phase":"Primary","constituency":"bureti","lat":-0.53,"lng":35.08,"health":"good","score":82,"address":"Bureti Market, Bureti Ward","contact":"Mr. Towett - 0724 666 777","facilities":{"classrooms":{"rating":"good","notes":"8 classrooms in good condition. Recent renovation."},"sportsFields":{"rating":"warning","notes":"Field needs levelling, drainage issues in rainy season."},"washrooms":{"rating":"good","notes":"Separate boys/girls toilets, water tanks installed."}},"capacity":{"students":340,"teachers":10,"ratio":"34:1"}},{"id":6,"name":"Belgut Sunrise School","phase":"Primary","constituency":"belgut","lat":-0.3,"lng":35.2,"health":"critical","score":38,"address":"Belgut, Chemamul Ward","contact":"Mr. Koech - 0725 888 999","facilities":{"classrooms":{"rating":"critical","notes":"Mud walls, dirt floor. 2 classrooms condemned."},"sportsFields":{"rating":"good","notes":"Adequate open ground for outdoor activities."},"washrooms":{"rating":"critical","notes":"No sanitation facility at all."}},"capacity":{"students":156,"teachers":3,"ratio":"52:1"}},{"id":7,"name":"Kericho Primary Middle","phase":"ECDE","constituency":"ainamoi","lat":-0.3914,"lng":35.2439,"health":"critical","score":33,"address":"Kericho Primary Middle, Kapsoit Ward","contact":"Mr./Ms. Chepkwony - 0712 189 704","facilities":{"classrooms":{"rating":"critical","notes":"Cracked walls and leaking roof. Urgent repairs."},"sportsFields":{"rating":"critical","notes":"No play area available."},"washrooms":{"rating":"critical","notes":"Pit latrine collapsing. Unhygienic."}},"capacity":{"students":256,"teachers":13,"ratio":"20:1"}},{"id":8,"name":"Kapsuser Primary School","phase":"Primary","constituency":"ainamoi","lat":-0.3531,"lng":35.2758,"health":"critical","score":45,"address":"Kapsuser Primary School, Kipchimchim Ward","contact":"Mr./Ms. Kirui - 0724 928 990","facilities":{"classrooms":{"rating":"critical","notes":"Severe structural damage."},"sportsFields":{"rating":"critical","notes":"Field overgrown, unusable."},"washrooms":{"rating":"warning","notes":"Handwashing stations needed."}},"capacity":{"students":43,"teachers":2,"ratio":"22:1"}},{"id":9,"name":"Kapkatet Mixed School","phase":"ECDE","constituency":"ainamoi","lat":-0.3801,"lng":35.2689,"health":"good","score":77,"address":"Kapkatet Mixed School, Chepseon Ward","contact":"Mr./Ms. Kipngetich - 0724 926 144","facilities":{"classrooms":{"rating":"warning","notes":"Windows need repair, desks adequate."},"sportsFields":{"rating":"warning","notes":"Uneven terrain, limited space."},"washrooms":{"rating":"good","notes":"Flush toilets with running water."}},"capacity":{"students":413,"teachers":13,"ratio":"32:1"}},{"id":10,"name":"Kapkatet Mixed School","phase":"ECDE","constituency":"ainamoi","lat":-0.3635,"lng":35.3083,"health":"warning","score":61,"address":"Kapkatet Mixed School, Kapsoit Ward","contact":"Mr./Ms. Chepkwony - 0723 891 396","facilities":{"classrooms":{"rating":"warning","notes":"Minor cracks in walls, functional."},"sportsFields":{"rating":"good","notes":"Adequate playground with equipment."},"washrooms":{"rating":"critical","notes":"No sanitation facility at all."}},"capacity":{"students":80,"teachers":3,"ratio":"27:1"}},{"id":11,"name":"Ainamoi ECDE Academy","phase":"ECDE","constituency":"ainamoi","lat":-0.3557,"lng":35.308,"health":"good","score":81,"address":"Ainamoi ECDE Academy, Kapkatet Ward","contact":"Mr./Ms. Kiplagat - 0721 723 750","facilities":{"classrooms":{"rating":"warning","notes":"Roof patches needed on 2 classrooms."},"sportsFields":{"rating":"good","notes":"Adequate playground with equipment."},"washrooms":{"rating":"good","notes":"Modern toilets, adequate ratio."}},"capacity":{"students":127,"teachers":4,"ratio":"32:1"}},{"id":12,"name":"Chepseon School","phase":"ECDE","constituency":"ainamoi","lat":-0.3545,"lng":35.3241,"health":"warning","score":57,"address":"Chepseon School, Kapsoit Ward","contact":"Mr./Ms. Chepkorir - 0720 924 423","facilities":{"classrooms":{"rating":"warning","notes":"Roof patches needed on 2 classrooms."},"sportsFields":{"rating":"warning","notes":"Fencing needed for safety."},"washrooms":{"rating":"good","notes":"Sanitation block with handwashing."}},"capacity":{"students":245,"teachers":9,"ratio":"27:1"}},{"id":13,"name":"Litain Academy","phase":"Primary","constituency":"soin","lat":-0.5003,"lng":35.1629,"health":"good","score":83,"address":"Litain Academy, Chepnyalil Ward","contact":"Mr./Ms. Kosgei - 0713 538 697","facilities":{"classrooms":{"rating":"good","notes":"Recently renovated, good condition."},"sportsFields":{"rating":"good","notes":"Level field with sports equipment."},"washrooms":{"rating":"warning","notes":"Latrines need desludging."}},"capacity":{"students":244,"teachers":8,"ratio":"31:1"}},{"id":14,"name":"Soin Bridge Primary","phase":"Primary","constituency":"soin","lat":-0.4455,"lng":35.1261,"health":"critical","score":30,"address":"Soin Bridge Primary, Sigowet Ward","contact":"Mr./Ms. Kenei - 0710 710 579","facilities":{"classrooms":{"rating":"critical","notes":"Cracked walls and leaking roof. Urgent repairs."},"sportsFields":{"rating":"critical","notes":"Small cramped space near road."},"washrooms":{"rating":"critical","notes":"No functional latrine. Bush use."}},"capacity":{"students":310,"teachers":12,"ratio":"26:1"}},{"id":15,"name":"Litain Academy","phase":"ECDE","constituency":"soin","lat":-0.4755,"lng":35.1297,"health":"good","score":84,"address":"Litain Academy, Kaptebengwet Ward","contact":"Mr./Ms. Kipyegon - 0722 619 208","facilities":{"classrooms":{"rating":"warning","notes":"Roof patches needed on 2 classrooms."},"sportsFields":{"rating":"good","notes":"Level field with sports equipment."},"washrooms":{"rating":"good","notes":"Sanitation block with handwashing."}},"capacity":{"students":360,"teachers":13,"ratio":"28:1"}},{"id":16,"name":"Chepnyalil Primary","phase":"ECDE","constituency":"soin","lat":-0.5026,"lng":35.1194,"health":"warning","score":50,"address":"Chepnyalil Primary, Kaptebengwet Ward","contact":"Mr./Ms. Chepkorir - 0720 346 999","facilities":{"classrooms":{"rating":"warning","notes":"Minor cracks in walls, functional."},"sportsFields":{"rating":"warning","notes":"Fencing needed for safety."},"washrooms":{"rating":"warning","notes":"Limited toilets, some need repair."}},"capacity":{"students":330,"teachers":16,"ratio":"21:1"}},{"id":17,"name":"Chepnyalil Primary","phase":"Primary","constituency":"soin","lat":-0.4387,"lng":35.1262,"health":"good","score":91,"address":"Chepnyalil Primary, Soin Ward","contact":"Mr./Ms. Bett - 0723 830 419","facilities":{"classrooms":{"rating":"good","notes":"All classrooms in excellent condition."},"sportsFields":{"rating":"good","notes":"Level field with sports equipment."},"washrooms":{"rating":"good","notes":"Separate boys/girls toilets, clean."}},"capacity":{"students":244,"teachers":8,"ratio":"31:1"}},{"id":18,"name":"Bureti Central Primary","phase":"Primary","constituency":"bureti","lat":-0.5126,"lng":35.0389,"health":"warning","score":57,"address":"Bureti Central Primary, Kisiara Ward","contact":"Mr./Ms. Chepkorir - 0721 132 980","facilities":{"classrooms":{"rating":"good","notes":"Recently renovated, good condition."},"sportsFields":{"rating":"warning","notes":"Play area but no equipment."},"washrooms":{"rating":"critical","notes":"No sanitation facility at all."}},"capacity":{"students":209,"teachers":10,"ratio":"21:1"}},{"id":19,"name":"Koiwa Primary","phase":"Primary","constituency":"bureti","lat":-0.5416,"lng":35.0966,"health":"warning","score":65,"address":"Koiwa Primary, Kabianga Ward","contact":"Mr./Ms. Kiprop - 0721 199 774","facilities":{"classrooms":{"rating":"critical","notes":"Severe structural damage."},"sportsFields":{"rating":"good","notes":"Level field with sports equipment."},"washrooms":{"rating":"critical","notes":"No functional latrine. Bush use."}},"capacity":{"students":260,"teachers":9,"ratio":"29:1"}},{"id":20,"name":"Bureti Central Primary","phase":"Primary","constituency":"bureti","lat":-0.4948,"lng":35.0515,"health":"critical","score":35,"address":"Bureti Central Primary, Tebesonik Ward","contact":"Mr./Ms. Kiprop - 0712 559 243","facilities":{"classrooms":{"rating":"warning","notes":"Minor cracks in walls, functional."},"sportsFields":{"rating":"warning","notes":"Field needs levelling, drainage issues."},"washrooms":{"rating":"critical","notes":"No functional latrine. Bush use."}},"capacity":{"students":256,"teachers":11,"ratio":"23:1"}},{"id":21,"name":"Bureti Central Primary","phase":"ECDE","constituency":"bureti","lat":-0.4806,"lng":35.1529,"health":"warning","score":50,"address":"Bureti Central Primary, Tebesonik Ward","contact":"Mr./Ms. Koech - 0710 597 592","facilities":{"classrooms":{"rating":"warning","notes":"Roof patches needed on 2 classrooms."},"sportsFields":{"rating":"critical","notes":"Small cramped space near road."},"washrooms":{"rating":"critical","notes":"No functional latrine. Bush use."}},"capacity":{"students":149,"teachers":5,"ratio":"30:1"}},{"id":22,"name":"Chepkit School","phase":"Primary","constituency":"bureti","lat":-0.5265,"lng":35.1567,"health":"warning","score":59,"address":"Chepkit School, Koiwa Ward","contact":"Mr./Ms. Chepkwony - 0711 258 294","facilities":{"classrooms":{"rating":"warning","notes":"Windows need repair, desks adequate."},"sportsFields":{"rating":"warning","notes":"Field needs levelling, drainage issues."},"washrooms":{"rating":"good","notes":"Sanitation block with handwashing."}},"capacity":{"students":191,"teachers":8,"ratio":"24:1"}},{"id":23,"name":"Mogoget School","phase":"Primary","constituency":"belgut","lat":-0.3372,"lng":35.201,"health":"warning","score":55,"address":"Mogoget School, Kapsorok Ward","contact":"Mr./Ms. Langat - 0713 169 791","facilities":{"classrooms":{"rating":"warning","notes":"Roof patches needed on 2 classrooms."},"sportsFields":{"rating":"good","notes":"Level field with sports equipment."},"washrooms":{"rating":"good","notes":"Flush toilets with running water."}},"capacity":{"students":160,"teachers":5,"ratio":"32:1"}},{"id":24,"name":"Mogoget School","phase":"ECDE","constituency":"belgut","lat":-0.2981,"lng":35.2539,"health":"warning","score":68,"address":"Mogoget School, Kapsorok Ward","contact":"Mr./Ms. Chepkwony - 0725 344 371","facilities":{"classrooms":{"rating":"good","notes":"Spacious rooms, adequate for enrollment."},"sportsFields":{"rating":"warning","notes":"Field needs levelling, drainage issues."},"washrooms":{"rating":"critical","notes":"Only 1 latrine for overloaded school."}},"capacity":{"students":242,"teachers":11,"ratio":"22:1"}},{"id":25,"name":"Mogoget School","phase":"Primary","constituency":"belgut","lat":-0.3358,"lng":35.1644,"health":"warning","score":53,"address":"Mogoget School, Kaptum Ward","contact":"Mr./Ms. Towett - 0725 170 350","facilities":{"classrooms":{"rating":"warning","notes":"Minor cracks in walls, functional."},"sportsFields":{"rating":"good","notes":"Level field with sports equipment."},"washrooms":{"rating":"good","notes":"Sanitation block with handwashing."}},"capacity":{"students":229,"teachers":8,"ratio":"29:1"}},{"id":26,"name":"Mugango Academy","phase":"Primary","constituency":"belgut","lat":-0.2637,"lng":35.1508,"health":"warning","score":59,"address":"Mugango Academy, Kapsorok Ward","contact":"Mr./Ms. Kosgei - 0721 209 860","facilities":{"classrooms":{"rating":"critical","notes":"Mud walls, dirt floors. Unfit."},"sportsFields":{"rating":"good","notes":"Adequate playground with equipment."},"washrooms":{"rating":"good","notes":"Separate boys/girls toilets, clean."}},"capacity":{"students":323,"teachers":15,"ratio":"22:1"}},{"id":27,"name":"Chemamul Primary","phase":"ECDE","constituency":"belgut","lat":-0.2995,"lng":35.1691,"health":"critical","score":33,"address":"Chemamul Primary, Chemamul Ward","contact":"Mr./Ms. Langat - 0714 533 949","facilities":{"classrooms":{"rating":"critical","notes":"Mud walls, dirt floors. Unfit."},"sportsFields":{"rating":"critical","notes":"Land set aside but undeveloped."},"washrooms":{"rating":"critical","notes":"Only 1 latrine for overloaded school."}},"capacity":{"students":181,"teachers":10,"ratio":"18:1"}},{"id":28,"name":"Cheptalal School","phase":"ECDE","constituency":"belgut","lat":-0.3412,"lng":35.1473,"health":"warning","score":67,"address":"Cheptalal School, Kapsorok Ward","contact":"Mr./Ms. Bett - 0720 954 478","facilities":{"classrooms":{"rating":"warning","notes":"Minor cracks in walls, functional."},"sportsFields":{"rating":"critical","notes":"Small cramped space near road."},"washrooms":{"rating":"warning","notes":"Pit latrines functional but aging."}},"capacity":{"students":338,"teachers":10,"ratio":"34:1"}}],"nationalBenchmarkRatio":25};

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
  const [dataSource, setDataSource] = React.useState('loading');
  const [fetchAttempted, setFetchAttempted] = React.useState(false);

  React.useEffect(() => {
    fetch('/api/schools')
      .then(r => { if (!r.ok) throw Error('API error'); return r.json(); })
      .then(liveData => { setData(liveData); setDataSource('live'); })
      .catch(() => { setDataSource('fallback'); })
      .finally(() => setFetchAttempted(true));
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
            {dataSource === 'loading' && (
              <div className="absolute top-4 right-4 z-50 flex items-center gap-2 bg-[#111827] border border-blue-500/30 rounded-lg px-3 py-1.5 text-xs">
                <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div>
                <span className="text-blue-300">Syncing data...</span>
              </div>
            )}
            {dataSource === 'fallback' && (
              <div className="absolute top-4 right-4 z-50 flex items-center gap-2 bg-[#111827] border border-yellow-500/30 rounded-lg px-3 py-1.5 text-xs">
                <div className="w-2 h-2 rounded-full bg-yellow-500"></div>
                <span className="text-yellow-300">Offline — showing demo data</span>
              </div>
            )}
            {dataSource === 'live' && (
              <div className="absolute top-4 right-4 z-50 flex items-center gap-2 bg-[#111827] border border-green-500/30 rounded-lg px-3 py-1.5 text-xs">
                <div className="w-2 h-2 rounded-full bg-green-500"></div>
                <span className="text-green-300">Live data</span>
              </div>
            )}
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
