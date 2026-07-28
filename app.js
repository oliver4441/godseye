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

const GOV_DATA = {"constituencies":[{"id":"ainamoi","name":"Ainamoi","county":"Kericho","center":[-0.3689,35.2863],"bounds":[[-0.42,35.22],[-0.32,35.35]],"schools":[1,2,7,8,9,10,11,12]},{"id":"belgut","name":"Belgut","county":"Kericho","center":[-0.3,35.2],"bounds":[[-0.35,35.13],[-0.25,35.27]],"schools":[6,23,24,25,26,27,28]},{"id":"bureti","name":"Bureti","county":"Kericho","center":[-0.52,35.1],"bounds":[[-0.57,35.03],[-0.47,35.17]],"schools":[4,5,18,19,20,21,22]},{"id":"soin","name":"Soin/Sigowet","county":"Kericho","center":[-0.4667,35.1333],"bounds":[[-0.52,35.07],[-0.42,35.2]],"schools":[3,13,14,15,16,17]}],"nationalBenchmarkRatio":25,"schools":[{"id":1,"name":"Kericho Early Ed Center","phase":"ECDE","constituency":"ainamoi","lat":-0.3689,"lng":35.2863,"health":"critical","score":45,"address":"Kericho Town, Ainamoi Ward","contact":"Mr. Kiprono - 0722 123 456","facilities":{"classrooms":{"rating":"critical","notes":"Cracked walls, leaking roof. 3 of 6 rooms unusable."},"sportsFields":{"rating":"fair","notes":"Open area available but uneven terrain, no equipment."},"washrooms":{"rating":"critical","notes":"Pit latrine collapsing. No handwashing station."}},"capacity":{"students":128,"teachers":4,"ratio":"32:1"}},{"id":2,"name":"Kapsoit ECDE Centre","phase":"ECDE","constituency":"ainamoi","lat":-0.3889,"lng":35.3263,"health":"good","score":88,"address":"Kapsoit, Ainamoi Ward","contact":"Ms. Chelangat - 0723 987 654","facilities":{"classrooms":{"rating":"good","notes":"Well-maintained. Repainted this term."},"sportsFields":{"rating":"good","notes":"Level playing field, basic play equipment present."},"washrooms":{"rating":"good","notes":"Flush toilets, running water available."}},"capacity":{"students":64,"teachers":3,"ratio":"21:1"}},{"id":3,"name":"Soin Bridge Academy","phase":"Primary","constituency":"soin","lat":-0.4667,"lng":35.1333,"health":"warning","score":62,"address":"Soin Centre, Sigowet Ward","contact":"Mr. Langat - 0720 555 789","facilities":{"classrooms":{"rating":"warning","notes":"Adequate but windows need repairs, some desks broken."},"sportsFields":{"rating":"good","notes":"Large field used for football and athletics."},"washrooms":{"rating":"critical","notes":"Only 2 latrines for 200 pupils. Overloaded."}},"capacity":{"students":210,"teachers":6,"ratio":"35:1"}},{"id":4,"name":"Cheborge ECDE","phase":"ECDE","constituency":"bureti","lat":-0.52,"lng":35.1,"health":"warning","score":55,"address":"Cheborge, Bureti Ward","contact":"Mrs. Biwott - 0721 333 444","facilities":{"classrooms":{"rating":"warning","notes":"Single classroom in fair condition, needs roof patch."},"sportsFields":{"rating":"fair","notes":"Small play area, no fencing from road."},"washrooms":{"rating":"critical","notes":"No functional latrine. Children use bush."}},"capacity":{"students":42,"teachers":1,"ratio":"42:1"}},{"id":5,"name":"Bureti Central Primary","phase":"Primary","constituency":"bureti","lat":-0.53,"lng":35.08,"health":"good","score":82,"address":"Bureti Market, Bureti Ward","contact":"Mr. Towett - 0724 666 777","facilities":{"classrooms":{"rating":"good","notes":"8 classrooms in good condition. Recent renovation."},"sportsFields":{"rating":"warning","notes":"Field needs levelling, drainage issues in rainy season."},"washrooms":{"rating":"good","notes":"Separate boys/girls toilets, water tanks installed."}},"capacity":{"students":340,"teachers":10,"ratio":"34:1"}},{"id":6,"name":"Belgut Sunrise School","phase":"Primary","constituency":"belgut","lat":-0.3,"lng":35.2,"health":"critical","score":38,"address":"Belgut, Chemamul Ward","contact":"Mr. Koech - 0725 888 999","facilities":{"classrooms":{"rating":"critical","notes":"Mud walls, dirt floor. 2 classrooms condemned."},"sportsFields":{"rating":"good","notes":"Adequate open ground for outdoor activities."},"washrooms":{"rating":"critical","notes":"No sanitation facility at all."}},"capacity":{"students":156,"teachers":3,"ratio":"52:1"}},{"id":7,"name":"Kericho Primary Middle","phase":"ECDE","constituency":"ainamoi","lat":-0.3914,"lng":35.2439,"health":"critical","score":33,"address":"Kericho Primary Middle, Kapsoit Ward","contact":"Mr./Ms. Chepkwony - 0712 189 704","facilities":{"classrooms":{"rating":"critical","notes":"Cracked walls and leaking roof. Urgent repairs."},"sportsFields":{"rating":"critical","notes":"No play area available."},"washrooms":{"rating":"critical","notes":"Pit latrine collapsing. Unhygienic."}},"capacity":{"students":256,"teachers":13,"ratio":"20:1"}},{"id":8,"name":"Kapsuser Primary School","phase":"Primary","constituency":"ainamoi","lat":-0.3531,"lng":35.2758,"health":"critical","score":45,"address":"Kapsuser Primary School, Kipchimchim Ward","contact":"Mr./Ms. Kirui - 0724 928 990","facilities":{"classrooms":{"rating":"critical","notes":"Severe structural damage."},"sportsFields":{"rating":"critical","notes":"Field overgrown, unusable."},"washrooms":{"rating":"warning","notes":"Handwashing stations needed."}},"capacity":{"students":43,"teachers":2,"ratio":"22:1"}},{"id":9,"name":"Kapkatet Mixed School","phase":"ECDE","constituency":"ainamoi","lat":-0.3801,"lng":35.2689,"health":"good","score":77,"address":"Kapkatet Mixed School, Chepseon Ward","contact":"Mr./Ms. Kipngetich - 0724 926 144","facilities":{"classrooms":{"rating":"warning","notes":"Windows need repair, desks adequate."},"sportsFields":{"rating":"warning","notes":"Uneven terrain, limited space."},"washrooms":{"rating":"good","notes":"Flush toilets with running water."}},"capacity":{"students":413,"teachers":13,"ratio":"32:1"}},{"id":10,"name":"Kapkatet Mixed School","phase":"ECDE","constituency":"ainamoi","lat":-0.3635,"lng":35.3083,"health":"warning","score":61,"address":"Kapkatet Mixed School, Kapsoit Ward","contact":"Mr./Ms. Chepkwony - 0723 891 396","facilities":{"classrooms":{"rating":"warning","notes":"Minor cracks in walls, functional."},"sportsFields":{"rating":"good","notes":"Adequate playground with equipment."},"washrooms":{"rating":"critical","notes":"No sanitation facility at all."}},"capacity":{"students":80,"teachers":3,"ratio":"27:1"}},{"id":11,"name":"Ainamoi ECDE Academy","phase":"ECDE","constituency":"ainamoi","lat":-0.3557,"lng":35.308,"health":"good","score":81,"address":"Ainamoi ECDE Academy, Kapkatet Ward","contact":"Mr./Ms. Kiplagat - 0721 723 750","facilities":{"classrooms":{"rating":"warning","notes":"Roof patches needed on 2 classrooms."},"sportsFields":{"rating":"good","notes":"Adequate playground with equipment."},"washrooms":{"rating":"good","notes":"Modern toilets, adequate ratio."}},"capacity":{"students":127,"teachers":4,"ratio":"32:1"}},{"id":12,"name":"Chepseon School","phase":"ECDE","constituency":"ainamoi","lat":-0.3545,"lng":35.3241,"health":"warning","score":57,"address":"Chepseon School, Kapsoit Ward","contact":"Mr./Ms. Chepkorir - 0720 924 423","facilities":{"classrooms":{"rating":"warning","notes":"Roof patches needed on 2 classrooms."},"sportsFields":{"rating":"warning","notes":"Fencing needed for safety."},"washrooms":{"rating":"good","notes":"Sanitation block with handwashing."}},"capacity":{"students":245,"teachers":9,"ratio":"27:1"}},{"id":13,"name":"Litain Academy","phase":"Primary","constituency":"soin","lat":-0.5003,"lng":35.1629,"health":"good","score":83,"address":"Litain Academy, Chepnyalil Ward","contact":"Mr./Ms. Kosgei - 0713 538 697","facilities":{"classrooms":{"rating":"good","notes":"Recently renovated, good condition."},"sportsFields":{"rating":"good","notes":"Level field with sports equipment."},"washrooms":{"rating":"warning","notes":"Latrines need desludging."}},"capacity":{"students":244,"teachers":8,"ratio":"31:1"}},{"id":14,"name":"Soin Bridge Primary","phase":"Primary","constituency":"soin","lat":-0.4455,"lng":35.1261,"health":"critical","score":30,"address":"Soin Bridge Primary, Sigowet Ward","contact":"Mr./Ms. Kenei - 0710 710 579","facilities":{"classrooms":{"rating":"critical","notes":"Cracked walls and leaking roof. Urgent repairs."},"sportsFields":{"rating":"critical","notes":"Small cramped space near road."},"washrooms":{"rating":"critical","notes":"No functional latrine. Bush use."}},"capacity":{"students":310,"teachers":12,"ratio":"26:1"}},{"id":15,"name":"Litain Academy","phase":"ECDE","constituency":"soin","lat":-0.4755,"lng":35.1297,"health":"good","score":84,"address":"Litain Academy, Kaptebengwet Ward","contact":"Mr./Ms. Kipyegon - 0722 619 208","facilities":{"classrooms":{"rating":"warning","notes":"Roof patches needed on 2 classrooms."},"sportsFields":{"rating":"good","notes":"Level field with sports equipment."},"washrooms":{"rating":"good","notes":"Sanitation block with handwashing."}},"capacity":{"students":360,"teachers":13,"ratio":"28:1"}},{"id":16,"name":"Chepnyalil Primary","phase":"ECDE","constituency":"soin","lat":-0.5026,"lng":35.1194,"health":"warning","score":50,"address":"Chepnyalil Primary, Kaptebengwet Ward","contact":"Mr./Ms. Chepkorir - 0720 346 999","facilities":{"classrooms":{"rating":"warning","notes":"Minor cracks in walls, functional."},"sportsFields":{"rating":"warning","notes":"Fencing needed for safety."},"washrooms":{"rating":"warning","notes":"Limited toilets, some need repair."}},"capacity":{"students":330,"teachers":16,"ratio":"21:1"}},{"id":17,"name":"Chepnyalil Primary","phase":"Primary","constituency":"soin","lat":-0.4387,"lng":35.1262,"health":"good","score":91,"address":"Chepnyalil Primary, Soin Ward","contact":"Mr./Ms. Bett - 0723 830 419","facilities":{"classrooms":{"rating":"good","notes":"All classrooms in excellent condition."},"sportsFields":{"rating":"good","notes":"Level field with sports equipment."},"washrooms":{"rating":"good","notes":"Separate boys/girls toilets, clean."}},"capacity":{"students":244,"teachers":8,"ratio":"31:1"}},{"id":18,"name":"Bureti Central Primary","phase":"Primary","constituency":"bureti","lat":-0.5126,"lng":35.0389,"health":"warning","score":57,"address":"Bureti Central Primary, Kisiara Ward","contact":"Mr./Ms. Chepkorir - 0721 132 980","facilities":{"classrooms":{"rating":"good","notes":"Recently renovated, good condition."},"sportsFields":{"rating":"warning","notes":"Play area but no equipment."},"washrooms":{"rating":"critical","notes":"No sanitation facility at all."}},"capacity":{"students":209,"teachers":10,"ratio":"21:1"}},{"id":19,"name":"Koiwa Primary","phase":"Primary","constituency":"bureti","lat":-0.5416,"lng":35.0966,"health":"warning","score":65,"address":"Koiwa Primary, Kabianga Ward","contact":"Mr./Ms. Kiprop - 0721 199 774","facilities":{"classrooms":{"rating":"critical","notes":"Severe structural damage."},"sportsFields":{"rating":"good","notes":"Level field with sports equipment."},"washrooms":{"rating":"critical","notes":"No functional latrine. Bush use."}},"capacity":{"students":260,"teachers":9,"ratio":"29:1"}},{"id":20,"name":"Bureti Central Primary","phase":"Primary","constituency":"bureti","lat":-0.4948,"lng":35.0515,"health":"critical","score":35,"address":"Bureti Central Primary, Tebesonik Ward","contact":"Mr./Ms. Kiprop - 0712 559 243","facilities":{"classrooms":{"rating":"warning","notes":"Minor cracks in walls, functional."},"sportsFields":{"rating":"warning","notes":"Field needs levelling, drainage issues."},"washrooms":{"rating":"critical","notes":"No functional latrine. Bush use."}},"capacity":{"students":256,"teachers":11,"ratio":"23:1"}},{"id":21,"name":"Bureti Central Primary","phase":"ECDE","constituency":"bureti","lat":-0.4806,"lng":35.1529,"health":"warning","score":50,"address":"Bureti Central Primary, Tebesonik Ward","contact":"Mr./Ms. Koech - 0710 597 592","facilities":{"classrooms":{"rating":"warning","notes":"Roof patches needed on 2 classrooms."},"sportsFields":{"rating":"critical","notes":"Small cramped space near road."},"washrooms":{"rating":"critical","notes":"No functional latrine. Bush use."}},"capacity":{"students":149,"teachers":5,"ratio":"30:1"}},{"id":22,"name":"Chepkit School","phase":"Primary","constituency":"bureti","lat":-0.5265,"lng":35.1567,"health":"warning","score":59,"address":"Chepkit School, Koiwa Ward","contact":"Mr./Ms. Chepkwony - 0711 258 294","facilities":{"classrooms":{"rating":"warning","notes":"Windows need repair, desks adequate."},"sportsFields":{"rating":"warning","notes":"Field needs levelling, drainage issues."},"washrooms":{"rating":"good","notes":"Sanitation block with handwashing."}},"capacity":{"students":191,"teachers":8,"ratio":"24:1"}},{"id":23,"name":"Mogoget School","phase":"Primary","constituency":"belgut","lat":-0.3372,"lng":35.201,"health":"warning","score":55,"address":"Mogoget School, Kapsorok Ward","contact":"Mr./Ms. Langat - 0713 169 791","facilities":{"classrooms":{"rating":"warning","notes":"Roof patches needed on 2 classrooms."},"sportsFields":{"rating":"good","notes":"Level field with sports equipment."},"washrooms":{"rating":"good","notes":"Flush toilets with running water."}},"capacity":{"students":160,"teachers":5,"ratio":"32:1"}},{"id":24,"name":"Mogoget School","phase":"ECDE","constituency":"belgut","lat":-0.2981,"lng":35.2539,"health":"warning","score":68,"address":"Mogoget School, Kapsorok Ward","contact":"Mr./Ms. Chepkwony - 0725 344 371","facilities":{"classrooms":{"rating":"good","notes":"Spacious rooms, adequate for enrollment."},"sportsFields":{"rating":"warning","notes":"Field needs levelling, drainage issues."},"washrooms":{"rating":"critical","notes":"Only 1 latrine for overloaded school."}},"capacity":{"students":242,"teachers":11,"ratio":"22:1"}},{"id":25,"name":"Mogoget School","phase":"Primary","constituency":"belgut","lat":-0.3358,"lng":35.1644,"health":"warning","score":53,"address":"Mogoget School, Kaptum Ward","contact":"Mr./Ms. Towett - 0725 170 350","facilities":{"classrooms":{"rating":"warning","notes":"Minor cracks in walls, functional."},"sportsFields":{"rating":"good","notes":"Level field with sports equipment."},"washrooms":{"rating":"good","notes":"Sanitation block with handwashing."}},"capacity":{"students":229,"teachers":8,"ratio":"29:1"}},{"id":26,"name":"Mugango Academy","phase":"Primary","constituency":"belgut","lat":-0.2637,"lng":35.1508,"health":"warning","score":59,"address":"Mugango Academy, Kapsorok Ward","contact":"Mr./Ms. Kosgei - 0721 209 860","facilities":{"classrooms":{"rating":"critical","notes":"Mud walls, dirt floors. Unfit."},"sportsFields":{"rating":"good","notes":"Adequate playground with equipment."},"washrooms":{"rating":"good","notes":"Separate boys/girls toilets, clean."}},"capacity":{"students":323,"teachers":15,"ratio":"22:1"}},{"id":27,"name":"Chemamul Primary","phase":"ECDE","constituency":"belgut","lat":-0.2995,"lng":35.1691,"health":"critical","score":33,"address":"Chemamul Primary, Chemamul Ward","contact":"Mr./Ms. Langat - 0714 533 949","facilities":{"classrooms":{"rating":"critical","notes":"Mud walls, dirt floors. Unfit."},"sportsFields":{"rating":"critical","notes":"Land set aside but undeveloped."},"washrooms":{"rating":"critical","notes":"Only 1 latrine for overloaded school."}},"capacity":{"students":181,"teachers":10,"ratio":"18:1"}},{"id":28,"name":"Cheptalal School","phase":"ECDE","constituency":"belgut","lat":-0.3412,"lng":35.1473,"health":"warning","score":67,"address":"Cheptalal School, Kapsorok Ward","contact":"Mr./Ms. Bett - 0720 954 478","facilities":{"classrooms":{"rating":"warning","notes":"Minor cracks in walls, functional."},"sportsFields":{"rating":"critical","notes":"Small cramped space near road."},"washrooms":{"rating":"warning","notes":"Pit latrines functional but aging."}},"capacity":{"students":338,"teachers":10,"ratio":"34:1"}}]};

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
          <span className={'px-2.5 py-1 rounded-full text-xs font-semibold ' + hc.bg + ' ' + hc.text + ' ' + hc.border}>
            {hc.label} &mdash; {school.score}%
          </span>
          <button onClick={onViewMore} className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium rounded-lg transition-colors flex items-center">
            View More <div className="icon-chevron-right ml-1 text-[10px]"></div>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ===== View Components ===== */

function DashboardView({ data }) {
  const schools = data.schools || [];
  const total = schools.length;
  const critical = schools.filter(s => s.health === 'critical').length;
  const warning = schools.filter(s => s.health === 'warning').length;
  const good = schools.filter(s => s.health === 'good').length;
  const totalStudents = schools.reduce((a, s) => a + (s.capacity?.students || 0), 0);
  const totalTeachers = schools.reduce((a, s) => a + (s.capacity?.teachers || 0), 0);
  const avgRatio = totalTeachers ? Math.round(totalStudents / totalTeachers) : 0;
  const benchmark = data.nationalBenchmarkRatio || 25;
  const overRatio = schools.filter(s => parseInt(s.capacity.ratio) > benchmark + 10).length;

  return (
    <div className="absolute inset-0 overflow-y-auto" style={{background:'radial-gradient(ellipse at top,#0F172A 0%,#0B1220 70%)'}}>
      <div className="p-8 max-w-6xl">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Education Intelligence Dashboard</h1>
            <p className="text-sm text-gray-400 mt-1">Kericho County &mdash; {total} schools monitored</p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-[#111827]/80 backdrop-blur rounded-xl border border-gray-800 p-5">
            <div className="flex items-center gap-3 mb-3"><div className="icon-school text-blue-400 text-lg"></div><span className="text-xs text-gray-400 uppercase tracking-wider">Total Schools</span></div>
            <div className="text-3xl font-bold text-white">{total}</div>
            <div className="text-xs text-gray-500 mt-1">{data.constituencies.length} constituencies</div>
          </div>
          <div className="bg-[#111827]/80 backdrop-blur rounded-xl border border-red-500/20 p-5">
            <div className="flex items-center gap-3 mb-3"><div className="icon-triangle-alert text-red-400 text-lg"></div><span className="text-xs text-gray-400 uppercase tracking-wider">Critical Risk</span></div>
            <div className="text-3xl font-bold text-red-400">{critical}</div>
            <div className="text-xs text-gray-500 mt-1">{Math.round(critical/total*100)}% require urgent intervention</div>
          </div>
          <div className="bg-[#111827]/80 backdrop-blur rounded-xl border border-yellow-500/20 p-5">
            <div className="flex items-center gap-3 mb-3"><div className="icon-alert-triangle text-yellow-400 text-lg"></div><span className="text-xs text-gray-400 uppercase tracking-wider">Fair Condition</span></div>
            <div className="text-3xl font-bold text-yellow-400">{warning}</div>
            <div className="text-xs text-gray-500 mt-1">{Math.round(warning/total*100)}% need attention</div>
          </div>
          <div className="bg-[#111827]/80 backdrop-blur rounded-xl border border-green-500/20 p-5">
            <div className="flex items-center gap-3 mb-3"><div className="icon-circle-check text-green-400 text-lg"></div><span className="text-xs text-gray-400 uppercase tracking-wider">Good</span></div>
            <div className="text-3xl font-bold text-green-400">{good}</div>
            <div className="text-xs text-gray-500 mt-1">{Math.round(good/total*100)}% meeting standards</div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className="bg-[#111827]/80 backdrop-blur rounded-xl border border-gray-800 p-5">
            <div className="flex items-center gap-3 mb-3"><div className="icon-users text-blue-400 text-lg"></div><span className="text-xs text-gray-400 uppercase tracking-wider">Total Students</span></div>
            <div className="text-3xl font-bold text-white">{totalStudents.toLocaleString()}</div>
            <div className="text-xs text-gray-500 mt-1">Enrolled across all schools</div>
          </div>
          <div className="bg-[#111827]/80 backdrop-blur rounded-xl border border-gray-800 p-5">
            <div className="flex items-center gap-3 mb-3"><div className="icon-user-check text-blue-400 text-lg"></div><span className="text-xs text-gray-400 uppercase tracking-wider">Total Teachers</span></div>
            <div className="text-3xl font-bold text-white">{totalTeachers}</div>
            <div className="text-xs text-gray-500 mt-1">Teaching staff</div>
          </div>
          <div className="bg-[#111827]/80 backdrop-blur rounded-xl border border-gray-800 p-5">
            <div className="flex items-center gap-3 mb-3"><div className="icon-scale text-blue-400 text-lg"></div><span className="text-xs text-gray-400 uppercase tracking-wider">Avg S:T Ratio</span></div>
            <div className="text-3xl font-bold text-white">{avgRatio}:1</div>
            <div className="text-xs text-gray-500 mt-1">Benchmark {benchmark}:1 &mdash; {overRatio} schools exceed +10</div>
          </div>
        </div>

        <div className="bg-[#111827]/80 backdrop-blur rounded-xl border border-gray-800 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-800 flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Constituency Breakdown</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-gray-400 border-b border-gray-800">
                <th className="text-left px-6 py-3 font-medium">Constituency</th>
                <th className="text-center px-3 py-3 font-medium">Schools</th>
                <th className="text-center px-3 py-3 font-medium">Students</th>
                <th className="text-center px-3 py-3 font-medium">Teachers</th>
                <th className="text-center px-3 py-3 font-medium">Avg Ratio</th>
                <th className="text-center px-3 py-3 font-medium"><span className="text-green-400">Good</span></th>
                <th className="text-center px-3 py-3 font-medium"><span className="text-yellow-400">Fair</span></th>
                <th className="text-center px-3 py-3 font-medium"><span className="text-red-400">Critical</span></th>
              </tr></thead>
              <tbody>
                {data.constituencies.map(c => {
                  const cs = schools.filter(s => s.constituency === c.id);
                  const cStud = cs.reduce((a, s) => a + (s.capacity?.students || 0), 0);
                  const cTeach = cs.reduce((a, s) => a + (s.capacity?.teachers || 0), 0);
                  return (
                    <tr key={c.id} className="border-b border-gray-800/50 hover:bg-gray-800/20 transition-colors">
                      <td className="px-6 py-3 font-medium text-white">{c.name}</td>
                      <td className="px-3 py-3 text-center text-gray-300">{cs.length}</td>
                      <td className="px-3 py-3 text-center text-gray-300">{cStud}</td>
                      <td className="px-3 py-3 text-center text-gray-300">{cTeach}</td>
                      <td className="px-3 py-3 text-center text-gray-300">{cTeach ? Math.round(cStud/cTeach) : '-'}:1</td>
                      <td className="px-3 py-3 text-center text-green-400">{cs.filter(s => s.health === 'good').length}</td>
                      <td className="px-3 py-3 text-center text-yellow-400">{cs.filter(s => s.health === 'warning').length}</td>
                      <td className="px-3 py-3 text-center text-red-400">{cs.filter(s => s.health === 'critical').length}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function SchoolsView({ data, onViewSchool }) {
  const [search, setSearch] = React.useState('');
  const [sortBy, setSortBy] = React.useState('name');
  let schools = data.schools || [];
  if (search) {
    const q = search.toLowerCase();
    schools = schools.filter(s => s.name.toLowerCase().includes(q) || s.address.toLowerCase().includes(q) || (getConstituency(data, s.constituency)?.name || '').toLowerCase().includes(q));
  }
  if (sortBy === 'score') schools.sort((a, b) => a.score - b.score);
  else if (sortBy === 'health') schools.sort((a, b) => ({critical:0,warning:1,good:2}[a.health]||0) - ({critical:0,warning:1,good:2}[b.health]||0));
  else schools.sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="absolute inset-0 overflow-y-auto p-8" style={{background:'radial-gradient(ellipse at top,#0F172A 0%,#0B1220 70%)'}}>
      <div className="max-w-5xl">
        <h1 className="text-2xl font-bold text-white mb-6">Schools</h1>
        <div className="flex items-center gap-4 mb-6">
          <div className="relative flex-1 max-w-md">
            <div className="icon-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></div>
            <input type="text" placeholder="Search by name, location, constituency..." value={search} onChange={e => setSearch(e.target.value)}
              className="w-full bg-[#0F172A] border border-gray-700 text-sm rounded-lg pl-10 pr-4 py-2.5 text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors" />
          </div>
          <select value={sortBy} onChange={e => setSortBy(e.target.value)} className="bg-[#0F172A] border border-gray-700 text-sm rounded-lg px-3 py-2.5 text-gray-300 focus:outline-none">
            <option value="name">Name</option>
            <option value="score">Score (low)</option>
            <option value="health">Health</option>
          </select>
          <span className="text-xs text-gray-500">{schools.length} school{schools.length !== 1 ? 's' : ''}</span>
        </div>
        <div className="grid grid-cols-1 gap-3">
          {schools.map(school => {
            const hc = healthConfig(school.health);
            const c = getConstituency(data, school.constituency);
            return (
              <button key={school.id} onClick={() => onViewSchool(school)} className="flex items-center gap-4 bg-[#111827]/80 backdrop-blur rounded-xl border border-gray-800 hover:border-gray-600 p-4 transition-colors text-left">
                <img src={'https://picsum.photos/seed/school-' + school.id + '/80/80'} className="w-14 h-14 rounded-lg object-cover shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-white truncate">{school.name}</span>
                    <span className={'px-2 py-0.5 rounded text-[10px] font-semibold ' + hc.bg + ' ' + hc.text}>{school.score}</span>
                  </div>
                  <div className="text-xs text-gray-400 mt-1">{school.phase} &mdash; {c?.name || school.constituency} &mdash; {school.capacity.students} students</div>
                </div>
                <div className="text-xs text-gray-500 hidden md:block">{school.capacity.ratio} ratio</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function AlertsView({ data }) {
  const [filter, setFilter] = React.useState('all');
  let schools = data.schools || [];
  if (filter === 'critical') schools = schools.filter(s => s.health === 'critical');
  else if (filter === 'warning') schools = schools.filter(s => s.health === 'warning');
  schools.sort((a, b) => a.score - b.score);

  const critical = schools.filter(s => s.health === 'critical').length;
  const warning = schools.filter(s => s.health === 'warning').length;

  return (
    <div className="absolute inset-0 overflow-y-auto p-8" style={{background:'radial-gradient(ellipse at top,#0F172A 0%,#0B1220 70%)'}}>
      <div className="max-w-5xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white">Alerts &amp; Risk Assessment</h1>
            <p className="text-sm text-gray-400 mt-1">{critical} critical, {warning} fair &mdash; sorted by severity</p>
          </div>
          <div className="flex gap-2">
            {['all','critical','warning'].map(f => (
              <button key={f} onClick={() => setFilter(f)} className={'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ' + (filter === f ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700')}>
                {f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-3">
          {schools.map(school => {
            const hc = healthConfig(school.health);
            const facilityIssues = Object.entries(school.facilities || {}).filter(([_, f]) => f.rating === 'critical').map(([k]) => k);
            return (
              <div key={school.id} className={'rounded-xl border p-4 ' + (hc.bg + ' ' + hc.border).replace(/text/g, 'text-opacity')}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className={'w-2.5 h-2.5 rounded-full'} style={{backgroundColor: hc.color}}></div>
                    <span className="text-sm font-bold text-white">{school.name}</span>
                    <span className={'px-2 py-0.5 rounded text-[10px] font-semibold ' + hc.bg + ' ' + hc.text}>{school.score}</span>
                  </div>
                  <span className="text-xs text-gray-400">{getConstituency(data, school.constituency)?.name || school.constituency}</span>
                </div>
                <div className="text-xs text-gray-300">{school.phase} &mdash; {school.capacity.students} students, {school.capacity.ratio} ratio</div>
                {facilityIssues.length > 0 && <div className="text-xs text-red-400 mt-1">Critical: {facilityIssues.join(', ')}</div>}
                <div className="text-xs text-gray-400 mt-0.5">{school.address}</div>
              </div>
            );
          })}
          {schools.length === 0 && <div className="text-sm text-gray-500 text-center py-12">No schools match this filter.</div>}
        </div>
      </div>
    </div>
  );
}

function AnalyticsView({ data }) {
  const schools = data.schools || [];
  const phases = {};
  schools.forEach(s => { phases[s.phase] = (phases[s.phase] || 0) + 1; });
  const healthDist = { critical: schools.filter(s => s.health === 'critical').length, warning: schools.filter(s => s.health === 'warning').length, good: schools.filter(s => s.health === 'good').length };
  const total = schools.length;

  return (
    <div className="absolute inset-0 overflow-y-auto p-8" style={{background:'radial-gradient(ellipse at top,#0F172A 0%,#0B1220 70%)'}}>
      <div className="max-w-6xl">
        <h1 className="text-2xl font-bold text-white mb-6">Analytics</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div className="bg-[#111827]/80 backdrop-blur rounded-xl border border-gray-800 p-6">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Health Distribution</h2>
            <div className="space-y-4">
              {['good','warning','critical'].map(h => {
                const count = healthDist[h];
                const pct = total ? Math.round(count/total*100) : 0;
                const colors = { good: 'bg-green-500', warning: 'bg-yellow-500', critical: 'bg-red-500' };
                return (
                  <div key={h}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className={h === 'good' ? 'text-green-400' : h === 'warning' ? 'text-yellow-400' : 'text-red-400'}>{h.charAt(0).toUpperCase() + h.slice(1)}</span>
                      <span className="text-gray-400">{count} ({pct}%)</span>
                    </div>
                    <div className="w-full h-2 bg-gray-800 rounded-full overflow-hidden">
                      <div className={'h-full rounded-full ' + colors[h]} style={{width: pct + '%'}}></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="bg-[#111827]/80 backdrop-blur rounded-xl border border-gray-800 p-6">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Phase Distribution</h2>
            <div className="space-y-4">
              {Object.entries(phases).map(([phase, count]) => {
                const pct = total ? Math.round(count/total*100) : 0;
                return (
                  <div key={phase}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-200">{phase}</span>
                      <span className="text-gray-400">{count} ({pct}%)</span>
                    </div>
                    <div className="w-full h-2 bg-gray-800 rounded-full overflow-hidden">
                      <div className={'h-full rounded-full bg-blue-500'} style={{width: pct + '%'}}></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <div className="bg-[#111827]/80 backdrop-blur rounded-xl border border-gray-800 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-800">
            <h2 className="text-lg font-bold text-white">Constituency Performance</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-gray-400 border-b border-gray-800">
                <th className="text-left px-6 py-3 font-medium">Constituency</th>
                <th className="text-center px-3 py-3 font-medium">Avg Score</th>
                <th className="text-center px-3 py-3 font-medium">Lowest</th>
                <th className="text-center px-3 py-3 font-medium">Highest</th>
                <th className="text-center px-3 py-3 font-medium">Total Students</th>
              </tr></thead>
              <tbody>
                {data.constituencies.map(c => {
                  const cs = schools.filter(s => s.constituency === c.id);
                  const scores = cs.map(s => s.score);
                  const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
                  return (
                    <tr key={c.id} className="border-b border-gray-800/50 hover:bg-gray-800/20 transition-colors">
                      <td className="px-6 py-3 font-medium text-white">{c.name}</td>
                      <td className="px-3 py-3 text-center text-gray-300">{avg}</td>
                      <td className="px-3 py-3 text-center text-red-400">{Math.min(...scores)}</td>
                      <td className="px-3 py-3 text-center text-green-400">{Math.max(...scores)}</td>
                      <td className="px-3 py-3 text-center text-gray-300">{cs.reduce((a, s) => a + (s.capacity?.students || 0), 0)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function AIIntelligenceView({ data }) {
  const [selectedId, setSelectedId] = React.useState(data.schools?.[0]?.id || null);
  const school = selectedId ? data.schools.find(s => s.id === selectedId) : null;
  const schools = data.schools || [];

  const generateAnalysis = (s) => {
    if (!s) return { overview: '', strengths: [], vulnerabilities: [], actions: [] };
    const cf = Object.entries(s.facilities || {}).filter(([_, f]) => f.rating === 'critical');
    const wf = Object.entries(s.facilities || {}).filter(([_, f]) => f.rating === 'warning');
    const gf = Object.entries(s.facilities || {}).filter(([_, f]) => f.rating === 'good');
    const ratioNum = parseInt(s.capacity.ratio);
    const ratioOk = ratioNum <= 25;
    return {
      overview: s.name + ' is currently rated as ' + s.health + ' with a health score of ' + s.score + '%. ' +
        'It serves ' + s.capacity.students + ' students with ' + s.capacity.teachers + ' teachers (' + s.capacity.ratio + ' ratio). ' +
        (cf.length > 0 ? cf.length + ' critical facility issues require urgent action. ' : 'Facilities are generally functional. '),
      strengths: gf.map(([k]) => k.charAt(0).toUpperCase() + k.slice(1) + ' in good condition'),
      vulnerabilities: cf.map(([k, f]) => f.notes),
      actions: cf.length > 0 ? cf.map(([k], i) => (i + 1) + '. Address ' + k + ' - critical') : ['No critical actions required']
    };
  };

  const analysis = generateAnalysis(school);

  return (
    <div className="absolute inset-0 overflow-y-auto p-8" style={{background:'radial-gradient(ellipse at top,#0F172A 0%,#0B1220 70%)'}}>
      <div className="max-w-5xl">
        <h1 className="text-2xl font-bold text-white mb-6">AI Intelligence</h1>
        <div className="mb-6">
          <label className="text-xs text-gray-400 uppercase tracking-wider mb-2 block">Select School</label>
          <select value={selectedId || ''} onChange={e => setSelectedId(parseInt(e.target.value))} className="bg-[#0F172A] border border-gray-700 text-sm rounded-lg px-4 py-2.5 text-white w-full max-w-md focus:outline-none focus:border-blue-500">
            {schools.map(s => <option key={s.id} value={s.id}>{s.name} ({s.health} - {s.score}%)</option>)}
          </select>
        </div>
        {school && (
          <div>
            <div className="bg-blue-900/10 border border-blue-500/20 rounded-2xl p-6 relative overflow-hidden mb-6">
              <div className="absolute top-0 right-0 p-8 opacity-5"><div className="icon-brain text-9xl text-blue-500"></div></div>
              <div className="relative z-10">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 bg-blue-500/20 rounded-lg"><div className="icon-sparkles text-blue-400 text-xl"></div></div>
                  <h2 className="text-lg font-bold text-white">{school.name} &mdash; Intelligence Summary</h2>
                </div>
                <p className="text-gray-300 text-sm leading-relaxed mb-6">{analysis.overview}</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                  {analysis.strengths.length > 0 && (
                    <div>
                      <h3 className="text-xs text-gray-400 font-semibold uppercase tracking-wider mb-3">Strengths</h3>
                      <div className="space-y-2">
                        {analysis.strengths.map((s, i) => (
                          <div key={i} className="flex items-start gap-2 text-sm text-green-400"><div className="icon-circle-check text-green-500 mt-0.5 text-xs"></div>{s}</div>
                        ))}
                        {analysis.strengths.length === 0 && <div className="text-xs text-gray-500">No strengths identified</div>}
                      </div>
                    </div>
                  )}
                  {analysis.vulnerabilities.length > 0 && (
                    <div>
                      <h3 className="text-xs text-gray-400 font-semibold uppercase tracking-wider mb-3">Critical Vulnerabilities</h3>
                      <div className="space-y-2">
                        {analysis.vulnerabilities.map((v, i) => (
                          <div key={i} className="flex items-start gap-2 text-sm text-red-400"><div className="icon-triangle-alert text-red-500 mt-0.5 text-xs"></div>{v}</div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                {analysis.actions.length > 0 && (
                  <div className="bg-[#0B1220]/50 rounded-xl p-5 border border-blue-500/10">
                    <h3 className="text-xs text-gray-400 font-semibold uppercase tracking-wider mb-3">Recommended Actions</h3>
                    <div className="space-y-2">
                      {analysis.actions.map((a, i) => (
                        <div key={i} className={'flex items-center justify-between p-3 rounded-lg text-sm ' + (i === 0 ? 'bg-red-500/10 border border-red-500/20' : 'bg-blue-500/10 border border-blue-500/20')}>
                          <span className={i === 0 ? 'text-red-400 font-medium' : 'text-blue-400 font-medium'}>{a}</span>
                          <span className={'text-xs px-2 py-1 rounded ' + (i === 0 ? 'bg-red-500/20 text-red-400' : 'bg-blue-500/20 text-blue-400')}>{i === 0 ? 'Immediate' : 'High Priority'}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { label: 'Total Students', val: school.capacity.students, icon: 'icon-users' },
                { label: 'Total Teachers', val: school.capacity.teachers, icon: 'icon-user-check' },
                { label: 'Student:Teacher', val: school.capacity.ratio, icon: 'icon-scale' }
              ].map((m, i) => (
                <div key={i} className="bg-[#111827]/80 backdrop-blur rounded-xl border border-gray-800 p-5 text-center">
                  <div className="text-gray-400 mb-2 inline-block"><div className={m.icon}></div></div>
                  <div className="text-2xl font-bold text-white">{m.val}</div>
                  <div className="text-xs text-gray-400 mt-1 uppercase tracking-wider">{m.label}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function WalkthroughsView({ data }) {
  const [selectedSchool, setSelectedSchool] = React.useState(null);
  const schools = data.schools || [];
  if (selectedSchool) {
    const s = selectedSchool;
    const hc = healthConfig(s.health);
    const cards = [
      { title: 'Classrooms', img: 'https://picsum.photos/seed/c-' + s.id + '/600/400', score: s.facilities?.classrooms?.rating || 'unknown' },
      { title: 'Washrooms', img: 'https://picsum.photos/seed/w-' + s.id + '/600/400', score: s.facilities?.washrooms?.rating || 'unknown' },
      { title: 'Sports Fields', img: 'https://picsum.photos/seed/sf-' + s.id + '/600/400', score: s.facilities?.sportsFields?.rating || 'unknown' },
    ];
    return (
      <div className="absolute inset-0 overflow-y-auto p-8" style={{background:'radial-gradient(ellipse at top,#0F172A 0%,#0B1220 70%)'}}>
        <div className="max-w-6xl">
          <button onClick={() => setSelectedSchool(null)} className="flex items-center text-sm text-blue-400 hover:text-blue-300 mb-6 transition-colors"><div className="icon-arrow-left mr-2"></div> Back to all schools</button>
          <div className="flex items-center gap-4 mb-6">
            <img src={'https://picsum.photos/seed/school-' + s.id + '/120/80'} className="w-20 h-14 rounded-lg object-cover" />
            <div>
              <h1 className="text-2xl font-bold text-white">{s.name}</h1>
              <p className="text-sm text-gray-400">{s.phase} &mdash; {s.address}</p>
            </div>
            <span className={'px-3 py-1 rounded-full text-xs font-semibold ' + hc.bg + ' ' + hc.text}>{hc.label} &mdash; {s.score}%</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {cards.map((card, idx) => {
              const scoreColors = {good:'text-green-400 bg-green-500/20', warning:'text-yellow-400 bg-yellow-500/20', critical:'text-red-400 bg-red-500/20', fair:'text-yellow-400 bg-yellow-500/20', unknown:'text-gray-400 bg-gray-500/20'};
              const sc = scoreColors[card.score] || scoreColors.unknown;
              return (
                <div key={idx} className="bg-[#111827] rounded-xl overflow-hidden border border-gray-800 hover:border-gray-600 transition-colors group cursor-pointer">
                  <div className="relative h-48">
                    <img src={card.img} alt={card.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#111827] to-transparent"></div>
                    <div className="absolute bottom-3 left-3"><h3 className="text-lg font-bold text-white">{card.title}</h3></div>
                    <div className={'absolute bottom-3 right-3 px-2 py-1 rounded text-xs font-bold ' + sc}>{card.score}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="absolute inset-0 overflow-y-auto p-8" style={{background:'radial-gradient(ellipse at top,#0F172A 0%,#0B1220 70%)'}}>
      <div className="max-w-6xl">
        <h1 className="text-2xl font-bold text-white mb-6">Virtual Walkthroughs</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {schools.map(school => {
            const hc = healthConfig(school.health);
            return (
              <button key={school.id} onClick={() => setSelectedSchool(school)} className="bg-[#111827] rounded-xl overflow-hidden border border-gray-800 hover:border-gray-600 transition-colors group text-left">
                <div className="relative h-44">
                  <img src={'https://picsum.photos/seed/school-' + school.id + '/600/400'} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111827] to-transparent"></div>
                  <div className="absolute bottom-3 left-3 right-3">
                    <h3 className="text-lg font-bold text-white">{school.name}</h3>
                    <p className="text-xs text-gray-400 mt-0.5">{school.phase} &mdash; {school.capacity.students} students</p>
                  </div>
                  <div className={'absolute top-3 right-3 px-2 py-1 rounded text-xs font-bold ' + hc.bg + ' ' + hc.text}>{school.score}%</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function MediaGalleryView({ data }) {
  const schools = data.schools || [];
  return (
    <div className="absolute inset-0 overflow-y-auto p-8" style={{background:'radial-gradient(ellipse at top,#0F172A 0%,#0B1220 70%)'}}>
      <div className="max-w-6xl">
        <h1 className="text-2xl font-bold text-white mb-6">Media Gallery</h1>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {schools.map(school => {
            const hc = healthConfig(school.health);
            return (
              <div key={school.id} className="bg-[#111827] rounded-xl overflow-hidden border border-gray-800 group">
                <div className="relative h-36">
                  <img src={'https://picsum.photos/seed/school-' + school.id + '/400/300'} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111827] to-transparent"></div>
                  <div className="absolute bottom-2 left-2 right-2">
                    <div className="text-xs font-semibold text-white truncate">{school.name}</div>
                    <div className="text-[10px] text-gray-400 truncate">{school.phase}</div>
                  </div>
                  <div className={'absolute top-2 right-2 w-2 h-2 rounded-full'} style={{backgroundColor: hc.color}}></div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function InspectionsView({ data }) {
  const schools = data.schools || [];
  const needingInspection = schools.filter(s => s.health === 'critical');
  return (
    <div className="absolute inset-0 overflow-y-auto p-8" style={{background:'radial-gradient(ellipse at top,#0F172A 0%,#0B1220 70%)'}}>
      <div className="max-w-5xl">
        <h1 className="text-2xl font-bold text-white mb-2">Inspections</h1>
        <p className="text-sm text-gray-400 mb-6">{needingInspection.length} schools require urgent inspection</p>
        <div className="grid grid-cols-1 gap-3">
          {needingInspection.map(school => {
            const hc = healthConfig(school.health);
            return (
              <div key={school.id} className="bg-[#111827]/80 backdrop-blur rounded-xl border border-red-500/20 p-4 flex items-center gap-4">
                <div className={'w-10 h-10 rounded-full flex items-center justify-center ' + hc.bg}>
                  <div className="icon-triangle-alert text-red-400"></div>
                </div>
                <div className="flex-1">
                  <div className="text-sm font-semibold text-white">{school.name}</div>
                  <div className="text-xs text-gray-400 mt-0.5">{getConstituency(data, school.constituency)?.name || school.constituency} &mdash; {school.address}</div>
                </div>
                <div className="text-right">
                  <div className={'text-sm font-bold ' + hc.text}>{school.score}</div>
                  <div className="text-xs text-gray-500">Health Score</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ReportsView({ data }) {
  const schools = data.schools || [];
  return (
    <div className="absolute inset-0 overflow-y-auto p-8" style={{background:'radial-gradient(ellipse at top,#0F172A 0%,#0B1220 70%)'}}>
      <div className="max-w-6xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white">Reports</h1>
            <p className="text-sm text-gray-400 mt-1">Full school census &mdash; {schools.length} schools</p>
          </div>
        </div>
        <div className="bg-[#111827]/80 backdrop-blur rounded-xl border border-gray-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-gray-400 border-b border-gray-800">
                <th className="text-left px-4 py-3 font-medium">School</th>
                <th className="text-center px-3 py-3 font-medium">Phase</th>
                <th className="text-center px-3 py-3 font-medium">Constituency</th>
                <th className="text-center px-3 py-3 font-medium">Score</th>
                <th className="text-center px-3 py-3 font-medium">Students</th>
                <th className="text-center px-3 py-3 font-medium">Teachers</th>
                <th className="text-center px-3 py-3 font-medium">Ratio</th>
              </tr></thead>
              <tbody>
                {schools.map(s => {
                  const hc = healthConfig(s.health);
                  const c = getConstituency(data, s.constituency);
                  return (
                    <tr key={s.id} className="border-b border-gray-800/50 hover:bg-gray-800/20 transition-colors">
                      <td className="px-4 py-3 font-medium text-white">{s.name}</td>
                      <td className="px-3 py-3 text-center text-gray-300">{s.phase}</td>
                      <td className="px-3 py-3 text-center text-gray-300">{c?.name || s.constituency}</td>
                      <td className={'px-3 py-3 text-center font-semibold ' + hc.text}>{s.score}</td>
                      <td className="px-3 py-3 text-center text-gray-300">{s.capacity.students}</td>
                      <td className="px-3 py-3 text-center text-gray-300">{s.capacity.teachers}</td>
                      <td className={'px-3 py-3 text-center font-semibold ' + ratioColor(s.capacity.ratio, data.nationalBenchmarkRatio)}>{s.capacity.ratio}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ===== App Component ===== */

function App() {
  const [activeView, setActiveView] = React.useState('dashboard');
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

  const handleNavigate = React.useCallback((view) => {
    setActiveView(view);
    if (view !== 'intelligence-map') {
      setSelectedConstituency(null);
      setSelectedSchool(null);
      setShowFullReport(false);
    }
  }, []);

  const handleSelectConstituency = React.useCallback((constId) => {
    setActiveView('intelligence-map');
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

  const handleViewSchool = React.useCallback((school) => {
    setActiveView('intelligence-map');
    setSelectedConstituency(school.constituency);
    setSelectedSchool(school);
    setShowFullReport(true);
  }, []);

  const renderView = () => {
    switch (activeView) {
      case 'dashboard': return <DashboardView data={data} />;
      case 'schools': return <SchoolsView data={data} onViewSchool={handleViewSchool} />;
      case 'alerts': return <AlertsView data={data} />;
      case 'analytics': return <AnalyticsView data={data} />;
      case 'ai-intelligence': return <AIIntelligenceView data={data} />;
      case 'walkthroughs': return <WalkthroughsView data={data} />;
      case 'media-gallery': return <MediaGalleryView data={data} />;
      case 'inspections': return <InspectionsView data={data} />;
      case 'reports': return <ReportsView data={data} />;
      default: return null;
    }
  };

  try {
    return (
      <div className="h-screen w-screen flex overflow-hidden bg-[#0B1220]">
        <Sidebar activeView={activeView} onNavigate={handleNavigate} />
        
        <div className="flex-1 flex flex-col relative h-full">
          <Topbar />
          
          <div className="flex-1 relative w-full h-full">
            {/* Status Badge */}
            {dataSource === 'loading' && (
              <div className="absolute top-4 right-4 z-50 flex items-center gap-2 bg-[#111827] border border-blue-500/30 rounded-lg px-3 py-1.5 text-xs">
                <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div>
                <span className="text-blue-300">Syncing data...</span>
              </div>
            )}
            {dataSource === 'fallback' && (
              <div className="absolute top-4 right-4 z-50 flex items-center gap-2 bg-[#111827] border border-yellow-500/30 rounded-lg px-3 py-1.5 text-xs">
                <div className="w-2 h-2 rounded-full bg-yellow-500"></div>
                <span className="text-yellow-300">Offline &mdash; showing demo data</span>
              </div>
            )}
            {dataSource === 'live' && (
              <div className="absolute top-4 right-4 z-50 flex items-center gap-2 bg-[#111827] border border-green-500/30 rounded-lg px-3 py-1.5 text-xs">
                <div className="w-2 h-2 rounded-full bg-green-500"></div>
                <span className="text-green-300">Live data</span>
              </div>
            )}

            {activeView === 'intelligence-map' ? (
              <>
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
              </>
            ) : (
              renderView()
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
