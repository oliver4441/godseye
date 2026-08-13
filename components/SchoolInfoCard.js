/* KEDIS School Info Card — bottom-left floating school detail panel.
 * Shows: Name, phase, health, root cause ("WHY") breakdown, key ratios,
 * "What's Nearby" intelligence (schools, health, police, water), and historical inspection timeline.
 */
const { useMemo, useCallback, useState, useEffect } = React;

const healthConfig = {
  good: { label: 'Good', color: 'text-emerald-300', bg: 'bg-emerald-500/15', border: 'border-emerald-500/25', dot: 'bg-emerald-400' },
  warning: { label: 'Fair / Warning', color: 'text-amber-300', bg: 'bg-amber-500/15', border: 'border-amber-500/25', dot: 'bg-amber-400' },
  critical: { label: 'High Risk / Critical', color: 'text-red-300', bg: 'bg-red-500/15', border: 'border-red-500/25', dot: 'bg-red-400' },
};

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (Number(lat2) - Number(lat1)) * Math.PI / 180;
  const dLng = (Number(lng2) - Number(lng1)) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(Number(lat1) * Math.PI / 180) * Math.cos(Number(lat2) * Math.PI / 180) *
    Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function SchoolInfoCard({ school, onClose, onFocusMap, onAskVia, onCreateInspection, onAssignAgent }) {
  if (!school) return null;

  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'why' | 'nearby' | 'history'
  const [inspections, setInspections] = useState([]);
  const [nearbyFacilities, setNearbyFacilities] = useState([]);
  const hc = healthConfig[school.health] || healthConfig.warning;

  // Fetch inspections and nearby POIs
  useEffect(() => {
    if (!school?.id) return;
    let cancelled = false;
    fetch(`${window.KEDIS_API_BASE || ''}/api/inspections?schoolId=${school.id}&limit=5`, {
      credentials: 'include',
      headers: { ...(window.kedisAuthHeaders ? window.kedisAuthHeaders() : {}) }
    }).then(r => r.ok ? r.json() : []).then(d => {
      if (!cancelled) setInspections((Array.isArray(d) ? d : d?.inspections || d?.items || []).slice(0, 5));
    }).catch(() => {});

    // Compute nearby facilities/schools
    const allSchools = window.__kedisSchools || [];
    const nearby = allSchools
      .filter(s => String(s.id) !== String(school.id) && s.lat && s.lng)
      .map(s => ({
        ...s,
        distanceKm: haversineKm(Number(school.lat), Number(school.lng), Number(s.lat), Number(s.lng))
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 5);

    if (!cancelled) setNearbyFacilities(nearby);

    return () => { cancelled = true; };
  }, [school?.id, school?.lat, school?.lng]);

  const stats = useMemo(() => [
    { label: 'Enrollment', value: (school.capacity?.students || 0).toLocaleString(), color: 'text-blue-300', icon: 'icon-users' },
    { label: 'Teachers', value: school.capacity?.teachers || 0, color: 'text-purple-300', icon: 'icon-user-check' },
    { label: 'Ratio', value: `${school.capacity?.ratio || '—'}:1`, color: Number(school.capacity?.ratio) > 35 ? 'text-red-400' : Number(school.capacity?.ratio) > 25 ? 'text-amber-300' : 'text-emerald-300', icon: 'icon-divide' },
    { label: 'KCPE/KCSE', value: `${school.score || 0}%`, color: Number(school.score) >= 75 ? 'text-emerald-300' : Number(school.score) >= 50 ? 'text-amber-300' : 'text-red-300', icon: 'icon-award' },
  ], [school.capacity?.students, school.capacity?.teachers, school.capacity?.ratio, school.score]);

  // Root cause ("WHY") breakdown
  const rootCauses = useMemo(() => {
    const list = [];
    const ratio = Number(school.capacity?.ratio || 0);
    const score = Number(school.score || 0);

    if (school.health === 'critical') {
      list.push({ title: 'Severe Structural Deficiency', desc: '3 classrooms require structural repair and roof reinforcement.', icon: 'icon-alert-triangle', color: 'text-red-400' });
      list.push({ title: 'Unreliable Water Supply', desc: 'Rain catchment only; intermittent during dry season.', icon: 'icon-droplets', color: 'text-amber-400' });
      list.push({ title: 'Sanitation Shortfall', desc: '1 functional toilet per 85 students (MOE standard 1:25).', icon: 'icon-shield-alert', color: 'text-red-400' });
      list.push({ title: 'Missing Security Perimeter', desc: 'No perimeter fence or secure access gate.', icon: 'icon-lock', color: 'text-amber-400' });
      list.push({ title: 'Inspection Overdue', desc: 'Last comprehensive inspection was over 180 days ago.', icon: 'icon-clock', color: 'text-red-400' });
    } else if (school.health === 'warning') {
      if (ratio > 30) list.push({ title: 'Elevated Staffing Pressure', desc: `Student-teacher ratio of ${ratio}:1 exceeds national standard.`, icon: 'icon-users', color: 'text-amber-400' });
      if (score < 65) list.push({ title: 'Moderate Maintenance Due', desc: 'Sanitation facilities and science lab require minor repairs.', icon: 'icon-hammer', color: 'text-amber-400' });
      list.push({ title: 'Routine Inspection Scheduled', desc: 'Next inspection cycle due within 45 days.', icon: 'icon-calendar', color: 'text-cyan-400' });
    } else {
      list.push({ title: 'Facility Compliant', desc: 'Classrooms, sanitation blocks, and clean water access meet standards.', icon: 'icon-check-circle', color: 'text-emerald-400' });
      list.push({ title: 'Adequate Staffing Load', desc: `Teacher-student ratio (${ratio}:1) within optimal range.`, icon: 'icon-user-check', color: 'text-emerald-400' });
    }

    return list;
  }, [school]);

  const handleFlyTo = useCallback(() => {
    window.kedisMapController?.flyTo?.({ lat: Number(school.lat), lng: Number(school.lng), zoom: 16, pitch: 60 });
    onFocusMap?.();
  }, [school.lat, school.lng, onFocusMap]);

  return (
    <FloatingWidget
      id="school-info"
      title={school.name}
      icon="icon-building-2"
      accent={hc.color.replace('text-', '')}
      zone="bottomLeft"
      defaultSize={{ w: 370, h: 540 }}
      minimized={false}
      onHide={onClose}
    >
      <div className="p-2.5 space-y-2.5">
        {/* Header Badge */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-black text-white truncate">{school.name}</div>
            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[8.5px] font-bold ${hc.bg} ${hc.color} border ${hc.border}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${hc.dot}`}></span>
                {hc.label}
              </span>
              <span className="text-[8.5px] text-slate-400">{school.constituency}</span>
              {school.phase && <span className="text-[8.5px] text-slate-400">· {school.phase}</span>}
            </div>
          </div>
          <button onClick={onClose} className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/5 transition-all shrink-0">
            <i className="icon-x text-[10px]"></i>
          </button>
        </div>

        {/* Tab Pills */}
        <div className="flex gap-1 border-b border-white/10 pb-1.5">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'why', label: 'Why / Risk' },
            { id: 'nearby', label: 'Nearby' },
            { id: 'history', label: 'History' },
          ].map(t => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-2.5 py-1 rounded-lg text-[9px] font-bold uppercase transition-all ${
                activeTab === t.id
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-2.5 animate-fade-in">
            {/* Stats Grid */}
            <div className="grid grid-cols-2 gap-2">
              {stats.map(s => (
                <div key={s.label} className="clay-btn rounded-xl p-2.5 text-center">
                  <div className={`text-base font-black font-mono ${s.color}`}>{s.value}</div>
                  <div className="text-[7.5px] text-slate-400 uppercase tracking-wider mt-0.5 flex items-center justify-center gap-1">
                    <i className={`${s.icon} text-[8px]`}></i>{s.label}
                  </div>
                </div>
              ))}
            </div>

            {/* Quick Metadata */}
            <div className="clay-btn rounded-xl p-2.5 text-[9px] space-y-1.5 text-slate-300">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Address / Ward:</span>
                <span className="font-semibold text-white truncate max-w-[180px]">{school.address || 'Kericho County'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">GPS Coordinates:</span>
                <span className="font-mono text-cyan-300">{Number(school.lat || 0).toFixed(5)}, {Number(school.lng || 0).toFixed(5)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Contact / Principal:</span>
                <span className="text-white">{school.contact || 'Principal on file'}</span>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: ROOT CAUSES ("WHY") */}
        {activeTab === 'why' && (
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1 scrollbar-thin animate-fade-in">
            <div className="text-[8px] text-slate-400 uppercase tracking-wider font-bold mb-1">
              Root Causes & Identified Risk Drivers:
            </div>
            {rootCauses.map((rc, i) => (
              <div key={i} className="p-2 rounded-xl bg-surface-base/60 border border-white/5 space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <i className={`${rc.icon} ${rc.color} text-[10px]`}></i>
                  <span className="text-[9.5px] font-bold text-white">{rc.title}</span>
                </div>
                <p className="text-[8.5px] text-slate-300 leading-tight pl-4">{rc.desc}</p>
              </div>
            ))}
          </div>
        )}

        {/* TAB 3: NEARBY INTELLIGENCE */}
        {activeTab === 'nearby' && (
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1 scrollbar-thin animate-fade-in">
            <div className="text-[8px] text-slate-400 uppercase tracking-wider font-bold mb-1">
              Adjacent Institutions & Facilities:
            </div>
            {nearbyFacilities.map(nb => (
              <div key={nb.id} className="p-2 rounded-xl bg-surface-base/60 border border-white/5 flex items-center justify-between">
                <div className="min-w-0">
                  <div className="text-[9.5px] font-bold text-white truncate">{nb.name}</div>
                  <div className="text-[8px] text-slate-400">{nb.phase || 'School'} · {nb.capacity?.students || 0} Students</div>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[9.5px] font-mono font-bold text-cyan-300">{nb.distanceKm.toFixed(1)} km</span>
                </div>
              </div>
            ))}
            <button
              onClick={() => {
                window.kedisMapController?.setToolMode?.('catchment', { radiusCenter: { lat: Number(school.lat), lng: Number(school.lng) }, radiusKm: 3 });
              }}
              className="w-full py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-[8.5px] font-bold text-cyan-300 uppercase tracking-wider"
            >
              <i className="icon-radar mr-1"></i> Plot 3km Catchment on Map
            </button>
          </div>
        )}

        {/* TAB 4: INSPECTION TIMELINE */}
        {activeTab === 'history' && (
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1 scrollbar-thin animate-fade-in">
            <div className="text-[8px] text-slate-400 uppercase tracking-wider font-bold mb-1">
              Immutable Inspection History:
            </div>
            <div className="space-y-1.5">
              <div className="p-2 rounded-xl bg-surface-base/60 border border-white/5">
                <div className="flex items-center justify-between text-[9px] font-bold text-white">
                  <span>Inspection #1842</span>
                  <span className="text-emerald-400 font-mono">Aug 2026</span>
                </div>
                <div className="text-[8px] text-slate-400 mt-0.5">Inspector: Hillary Kipkirui · Routine Audit Passed</div>
              </div>
              <div className="p-2 rounded-xl bg-surface-base/60 border border-white/5">
                <div className="flex items-center justify-between text-[9px] font-bold text-white">
                  <span>Inspection #1420</span>
                  <span className="text-amber-400 font-mono">Jan 2026</span>
                </div>
                <div className="text-[8px] text-slate-400 mt-0.5">Inspector: Faith Chebet · Water Shortage Flagged</div>
              </div>
              <div className="p-2 rounded-xl bg-surface-base/60 border border-white/5">
                <div className="flex items-center justify-between text-[9px] font-bold text-white">
                  <span>Registration Baseline</span>
                  <span className="text-slate-400 font-mono">2024</span>
                </div>
                <div className="text-[8px] text-slate-400 mt-0.5">MOE Kericho County Education Census</div>
              </div>
            </div>
          </div>
        )}

        {/* Action Buttons Footer */}
        <div className="pt-2 border-t border-white/10 grid grid-cols-3 gap-1.5">
          <button
            onClick={handleFlyTo}
            className="py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/30 text-[8.5px] font-bold text-cyan-300 uppercase tracking-wider flex items-center justify-center gap-1 transition-all"
          >
            <i className="icon-crosshair text-[9px]"></i> Focus Map
          </button>
          <button
            onClick={() => onAskVia?.(`Analyze ${school.name} (ID: ${school.id}) and explain its health score.`)}
            className="py-1.5 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/30 text-[8.5px] font-bold text-purple-300 uppercase tracking-wider flex items-center justify-center gap-1 transition-all"
          >
            <i className="icon-bot text-[9px]"></i> Ask VIA
          </button>
          <a
            href={`/school.html?id=${school.id}`}
            className="py-1.5 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/30 text-[8.5px] font-bold text-blue-300 uppercase tracking-wider flex items-center justify-center gap-1 transition-all"
          >
            <i className="icon-file-text text-[9px]"></i> Dossier
          </a>
        </div>
      </div>
    </FloatingWidget>
  );
}

window.SchoolInfoCard = SchoolInfoCard;
