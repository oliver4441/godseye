/* KEDIS Constituency Compare — floating comparison panel */
const { useMemo, useState, useRef } = React;

function ConstituencyCompare({ schools = [], constituencies = [], visible, onClose }) {
  const [selected, setSelected] = useState([]);
  const schoolMapRef = useRef(null);

  const stats = useMemo(() => {
    schoolMapRef.current = new Map();
    schools.forEach(s => {
      if (s.constituency) {
        if (!schoolMapRef.current.has(s.constituency)) {
          schoolMapRef.current.set(s.constituency, []);
        }
        schoolMapRef.current.get(s.constituency).push(s);
      }
    });

    return constituencies.map(c => {
      const rows = schoolMapRef.current.get(String(c.id)) || [];
      const students = rows.reduce((a, s) => a + Number(s.capacity?.students || 0), 0);
      const teachers = rows.reduce((a, s) => a + Number(s.capacity?.teachers || 0), 0);
      const ratio = teachers > 0 ? (students / teachers) : 0;
      const avgScore = rows.length ? Math.round(rows.reduce((a, s) => a + Number(s.score || 0), 0) / rows.length) : 0;
      const good = rows.filter(s => s.health === 'good').length;
      const warning = rows.filter(s => s.health === 'warning').length;
      const critical = rows.filter(s => s.health === 'critical').length;
      return {
        id: c.id, name: c.name || c.id,
        schools: rows.length, students, teachers, ratio, avgScore,
        good, warning, critical,
      };
    }).sort((a, b) => b.avgScore - a.avgScore);
  }, [schools, constituencies]);

  const toggle = (id) => {
    setSelected(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const compared = useMemo(() => stats.filter(s => selected.includes(s.id)), [stats, selected]);

  if (!visible) return null;

  const barColors = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

  return (
    <div className="fixed right-3 sm:right-4 top-16 sm:top-20 z-[55] w-[300px] sm:w-[320px] pointer-events-auto animate-slide-right">
      <div className="bg-slate-950/80 backdrop-blur-2xl border border-white/[0.08] rounded-2xl shadow-2xl overflow-hidden"
           style={{ boxShadow: '0 12px 48px rgba(0,0,0,0.5)' }}>

        {/* Header */}
        <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-white/[0.06]">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-purple-400"></div>
            <span className="text-[9px] font-bold tracking-[0.18em] text-slate-400 uppercase">Constituency Compare</span>
          </div>
          <button onClick={onClose}
            className="w-5 h-5 rounded-md flex items-center justify-center text-slate-500 hover:text-white hover:bg-white/5 transition-all"
            aria-label="Close comparison">
            <i className="icon-x text-[10px]"></i>
          </button>
        </div>

        {/* Constituency selector */}
        <div className="px-3 py-2 border-b border-white/[0.04]">
          <div className="text-[8px] text-slate-600 mb-1.5">Select up to 3 constituencies to compare</div>
          <div className="flex flex-wrap gap-1">
            {stats.map((s, i) => (
              <button key={s.id} onClick={() => toggle(s.id)}
                className={`px-2 py-1 rounded-lg text-[9px] font-semibold transition-all border ${
                  selected.includes(s.id)
                    ? 'bg-blue-500/20 text-blue-300 border-blue-500/30'
                    : 'text-slate-500 hover:text-slate-300 hover:bg-white/5 border-transparent'
                }`}>
                {s.name}
              </button>
            ))}
          </div>
        </div>

        {/* Comparison grid */}
        {compared.length > 0 && (
          <div className="p-3 space-y-3">
            {/* Schools count bars */}
            <div>
              <div className="text-[8px] text-slate-600 uppercase tracking-wider mb-1.5">Schools</div>
              {compared.map((c, i) => (
                <div key={c.id} className="flex items-center gap-2 mb-1">
                  <span className="text-[9px] text-slate-400 w-16 truncate">{c.name}</span>
                  <div className="flex-1 h-2 rounded-full bg-white/[0.03] overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-500"
                         style={{ width: `${(c.schools / Math.max(...compared.map(x => x.schools), 1)) * 100}%`, background: barColors[i] }}></div>
                  </div>
                  <span className="text-[9px] font-semibold text-slate-300 w-6 text-right">{c.schools}</span>
                </div>
              ))}
            </div>

            {/* Students bars */}
            <div>
              <div className="text-[8px] text-slate-600 uppercase tracking-wider mb-1.5">Students</div>
              {compared.map((c, i) => (
                <div key={c.id} className="flex items-center gap-2 mb-1">
                  <span className="text-[9px] text-slate-400 w-16 truncate">{c.name}</span>
                  <div className="flex-1 h-2 rounded-full bg-white/[0.03] overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-500"
                         style={{ width: `${(c.students / Math.max(...compared.map(x => x.students), 1)) * 100}%`, background: barColors[i] }}></div>
                  </div>
                  <span className="text-[9px] font-semibold text-slate-300 w-12 text-right">{c.students.toLocaleString()}</span>
                </div>
              ))}
            </div>

            {/* Avg Score bars */}
            <div>
              <div className="text-[8px] text-slate-600 uppercase tracking-wider mb-1.5">Avg Score</div>
              {compared.map((c, i) => (
                <div key={c.id} className="flex items-center gap-2 mb-1">
                  <span className="text-[9px] text-slate-400 w-16 truncate">{c.name}</span>
                  <div className="flex-1 h-2 rounded-full bg-white/[0.03] overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-500"
                         style={{ width: `${c.avgScore}%`, background: c.avgScore >= 75 ? '#10B981' : c.avgScore >= 50 ? '#F59E0B' : '#EF4444' }}></div>
                  </div>
                  <span className="text-[9px] font-semibold text-slate-300 w-8 text-right">{c.avgScore}%</span>
                </div>
              ))}
            </div>

            {/* Ratio comparison */}
            <div>
              <div className="text-[8px] text-slate-600 uppercase tracking-wider mb-1.5">Student:Teacher Ratio</div>
              {compared.map((c, i) => (
                <div key={c.id} className="flex items-center gap-2 mb-1">
                  <span className="text-[9px] text-slate-400 w-16 truncate">{c.name}</span>
                  <div className="flex-1 h-2 rounded-full bg-white/[0.03] overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-500"
                         style={{ width: `${Math.min(100, (Number(c.ratio) / 40) * 100)}%`, background: Number(c.ratio) > 30 ? '#EF4444' : Number(c.ratio) > 25 ? '#F59E0B' : '#10B981' }}></div>
                  </div>
                  <span className="text-[9px] font-semibold text-slate-300 w-10 text-right">{c.ratio}:1</span>
                </div>
              ))}
            </div>

            {/* Health breakdown table */}
            <div className="rounded-xl bg-white/[0.02] border border-white/[0.04] overflow-hidden">
              <div className="text-[8px] text-slate-600 uppercase tracking-wider px-3 py-1.5 border-b border-white/[0.04]">Health Breakdown</div>
              <div className="grid grid-cols-4 gap-0 text-center">
                <div className="text-[8px] text-slate-600 py-1.5 border-b border-white/[0.04]">Name</div>
                <div className="text-[8px] text-emerald-500 py-1.5 border-b border-white/[0.04]">Good</div>
                <div className="text-[8px] text-amber-500 py-1.5 border-b border-white/[0.04]">Fair</div>
                <div className="text-[8px] text-red-500 py-1.5 border-b border-white/[0.04]">Critical</div>
                {compared.map(c => (
                  <React.Fragment key={c.id}>
                    <div className="text-[9px] text-slate-400 py-1.5 truncate px-1">{c.name}</div>
                    <div className="text-[9px] text-emerald-300 font-semibold py-1.5">{c.good}</div>
                    <div className="text-[9px] text-amber-300 font-semibold py-1.5">{c.warning}</div>
                    <div className="text-[9px] text-red-300 font-semibold py-1.5">{c.critical}</div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>
        )}

        {compared.length === 0 && (
          <div className="py-8 text-center text-[10px] text-slate-600">
            Select constituencies above to compare
          </div>
        )}
      </div>
    </div>
  );
}

window.ConstituencyCompare = ConstituencyCompare;
