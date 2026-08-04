/* KEDIS School Info Card — bottom-left floating school detail panel.
 * Shows: photo, name, principal, enrollment, teachers, infrastructure, KCPE/KCSE, funding, inspection, AI summary.
 * Context-aware: only appears when a school is selected.
 */
const { useMemo, useCallback, useState, useEffect } = React;

const healthConfig = {
  good: { label: 'Good', color: 'text-emerald-300', bg: 'bg-emerald-500/15', border: 'border-emerald-500/25', dot: 'bg-emerald-400' },
  warning: { label: 'Fair', color: 'text-amber-300', bg: 'bg-amber-500/15', border: 'border-amber-500/25', dot: 'bg-amber-400' },
  critical: { label: 'Critical', color: 'text-red-300', bg: 'bg-red-500/15', border: 'border-red-500/25', dot: 'bg-red-400' },
};

function SchoolInfoCard({ school, onClose, onFocusMap }) {
  if (!school) return null;

  const [inspections, setInspections] = useState([]);
  const [aiSignals, setAiSignals] = useState([]);
  const hc = healthConfig[school.health] || healthConfig.warning;

  useEffect(() => {
    if (!school?.id) return;
    let cancelled = false;
    fetch(`${window.KEDIS_API_BASE || ''}/api/inspections?schoolId=${school.id}&limit=5`, {
      credentials: 'include',
      headers: { ...(window.kedisAuthHeaders ? window.kedisAuthHeaders() : {}) }
    }).then(r => r.ok ? r.json() : []).then(d => { if (!cancelled) setInspections((Array.isArray(d) ? d : d?.inspections || d?.items || []).slice(0, 5)); }).catch(() => {});
    try {
      const io = window.KEDISIntelligenceOperations;
      const sigs = io?.detectSignals ? (io.detectSignals(window.__kedisSchools || []) || []) : [];
      setAiSignals(sigs.filter(s => (s.schoolIds || []).includes(String(school.id))).slice(0, 3));
    } catch {}
    return () => { cancelled = true; };
  }, [school?.id]);

  const stats = useMemo(() => [
    { label: 'Enrollment', value: school.capacity?.students || 0, color: 'text-blue-300', icon: 'icon-users' },
    { label: 'Teachers', value: school.capacity?.teachers || 0, color: 'text-purple-300', icon: 'icon-user-check' },
    { label: 'Ratio', value: school.capacity?.ratio || '—', color: Number(school.capacity?.ratio) > 30 ? 'text-amber-300' : 'text-cyan-300', icon: 'icon-divide' },
    { label: 'KCPE/KCSE', value: `${school.score || 0}%`, color: Number(school.score) >= 75 ? 'text-emerald-300' : Number(school.score) >= 50 ? 'text-amber-300' : 'text-red-300', icon: 'icon-award' },
  ], [school.capacity?.students, school.capacity?.teachers, school.capacity?.ratio, school.score]);

  const handleFlyTo = useCallback(() => {
    window.kedisMapController?.flyTo?.({ lat: school.lat, lng: school.lng, zoom: 16, pitch: 60 });
  }, [school.lat, school.lng]);

  return (
    <FloatingWidget
      id="school-info"
      title={school.name}
      icon="icon-building-2"
      accent={hc.color.replace('text-', '')}
      zone="bottomLeft"
      defaultSize={{ w: 340, h: 520 }}
      minimized={false}
      onHide={onClose}
    >
      <div className="p-2 space-y-2">
        {/* Glow accent line */}
        <div className={`h-0.5 ${hc.dot}`} style={{ boxShadow: `0 0 12px ${school.health === 'critical' ? '#EF4444' : school.health === 'warning' ? '#F59E0B' : '#10B981'}` }}></div>

        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold text-text-primary truncate">{school.name}</div>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-semibold ${hc.bg} ${hc.color} border ${hc.border}`}>
                <div className={`w-1.5 h-1.5 rounded-full ${hc.dot}`}></div>
                {hc.label}
              </span>
              <span className="text-[9px] text-text-tertiary">{school.constituency}</span>
              {school.phase && <span className="text-[9px] text-text-muted">· {school.phase}</span>}
            </div>
          </div>
          <button onClick={onClose} className="w-6 h-6 rounded-lg flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover transition-all shrink-0" aria-label="Close"><i className="icon-x text-[10px]"></i></button>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-2">
          {stats.map(s => (
            <div key={s.label} className="clay-btn rounded-xl px-3 py-2.5 text-center">
              <div className={`text-lg font-bold ${s.color} leading-tight`}>{s.value}</div>
              <div className="text-[8px] text-text-muted uppercase tracking-wider mt-0.5 flex items-center justify-center gap-1">
                <i className={`${s.icon} text-[8px]`}></i>{s.label}
              </div>
            </div>
          ))}
        </div>

        {/* Principal & Details */}
        {school.principal && (
          <div className="clay-btn rounded-xl p-3 border border-surface-border-divider">
            <div className="flex items-center gap-2 mb-1">
              <i className="icon-user text-cyan-400 text-[12px]"></i>
              <span className="text-[8px] text-text-muted uppercase tracking-wider">Principal</span>
            </div>
            <div className="text-sm font-medium text-text-primary">{school.principal}</div>
          </div>
        )}

        {/* AI Summary */}
        {aiSignals.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[8px] text-text-muted uppercase tracking-wider flex items-center gap-1">
              <i className="icon-sparkles text-[8px] text-cyan-400"></i>AI Intelligence
            </div>
            {aiSignals.map((s, i) => (
              <div key={i} className={`rounded-lg border px-2 py-1.5 text-[8.5px] ${SEV[s.severity]?.border || 'border-surface-border-medium'} ${SEV[s.severity]?.bg || ''}`}>
                <span className={`font-semibold ${SEV[s.severity]?.color || 'text-text-secondary'}`}>{s.title}</span>
                <span className="text-text-muted"> — {s.reason}</span>
              </div>
            ))}
          </div>
        )}

        {/* Inspection History */}
        <div className="space-y-1">
          <div className="text-[8px] text-text-muted uppercase tracking-wider flex items-center gap-1">
            <i className="icon-clipboard-check text-[8px] text-emerald-400"></i>Inspection History
          </div>
          {inspections.length === 0 && <div className="text-[8.5px] text-text-muted">No inspections logged.</div>}
          {inspections.slice(0, 3).map(ins => (
            <div key={ins.id} className="flex items-center justify-between text-[8.5px] rounded-md px-1.5 py-1 bg-surface-elevated/50">
              <span className="text-text-secondary truncate pr-2">{ins.type || ins.inspection_type || 'Inspection'}</span>
              <span className={`uppercase text-[7px] font-semibold shrink-0 ${ins.status === 'completed' ? 'text-emerald-400' : (ins.status === 'planned' || ins.status === 'in_progress' || ins.status === 'pending') ? 'text-amber-300' : 'text-text-muted'}`}>{ins.status || '—'}</span>
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="pt-1 border-t border-surface-border-divider flex gap-2">
          <button onClick={() => { handleFlyTo(); onFocusMap?.(); }} className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-cyan-500/15 border border-cyan-500/25 text-[10px] font-semibold text-cyan-300 hover:bg-cyan-500/25 transition-all">
            <i className="icon-crosshair text-[10px]"></i>Focus on Map
          </button>
          <a href={`/school.html?id=${school.id}`} className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-blue-500/15 border border-blue-500/25 text-[10px] font-semibold text-blue-300 hover:bg-blue-500/25 transition-all">
            <i className="icon-eye text-[10px]"></i>Full Profile
          </a>
        </div>
      </div>
    </FloatingWidget>
  );
}

const SEV = {
  critical: { color: 'text-red-400', border: 'border-red-500/30', bg: 'bg-red-500/10' },
  warning: { color: 'text-amber-300', border: 'border-amber-500/30', bg: 'bg-amber-500/10' },
  good: { color: 'text-emerald-300', border: 'border-emerald-500/30', bg: 'bg-emerald-500/10' },
};

window.SchoolInfoCard = SchoolInfoCard;