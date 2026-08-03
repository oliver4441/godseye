/* KEDIS School Popup — bottom-left floating school detail card */
const { useMemo, useCallback } = React;

function SchoolPopup({ school, onClose }) {
  if (!school) return null;

  const healthConfig = {
    good: { label: 'Good', color: 'text-emerald-300', bg: 'bg-emerald-500/15', border: 'border-emerald-500/25', dot: 'bg-emerald-400' },
    warning: { label: 'Fair', color: 'text-amber-300', bg: 'bg-amber-500/15', border: 'border-amber-500/25', dot: 'bg-amber-400' },
    critical: { label: 'Critical', color: 'text-red-300', bg: 'bg-red-500/15', border: 'border-red-500/25', dot: 'bg-red-400' },
  };

  const hc = useMemo(() => healthConfig[school.health] || healthConfig.warning, [school.health]);

  const stats = useMemo(() => [
    { label: 'Students', value: school.capacity?.students || 0, color: 'text-blue-300' },
    { label: 'Teachers', value: school.capacity?.teachers || 0, color: 'text-purple-300' },
    { label: 'Ratio', value: school.capacity?.ratio || '—', color: Number(school.capacity?.ratio) > 30 ? 'text-amber-300' : 'text-cyan-300' },
    { label: 'Score', value: `${school.score || 0}%`, color: Number(school.score) >= 75 ? 'text-emerald-300' : Number(school.score) >= 50 ? 'text-amber-300' : 'text-red-300' },
  ], [school.capacity?.students, school.capacity?.teachers, school.capacity?.ratio, school.score]);

  const handleFlyTo = useCallback((e) => {
    e.preventDefault();
    window.kedisMapController?.flyTo?.({ lat: school.lat, lng: school.lng, zoom: 16 });
  }, [school.lat, school.lng]);

  return (
    <div className="hidden sm:block fixed left-3 sm:left-4 bottom-24 z-[55] w-[280px] sm:w-[300px] pointer-events-auto animate-slide-up">
      <div className="clay-panel overflow-hidden">

        {/* Glow accent line */}
        <div className={`h-0.5 ${hc.dot}`} style={{ boxShadow: `0 0 12px ${school.health === 'critical' ? '#EF4444' : school.health === 'warning' ? '#F59E0B' : '#10B981'}` }}></div>

        {/* Header */}
        <div className="px-4 pt-3 pb-2 flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold text-text-primary truncate">{school.name}</div>
            <div className="flex items-center gap-2 mt-1">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-semibold ${hc.bg} ${hc.color} border ${hc.border}`}>
                <div className={`w-1.5 h-1.5 rounded-full ${hc.dot}`}></div>
                {hc.label}
              </span>
              <span className="text-[9px] text-text-tertiary">{school.constituency}</span>
              {school.phase && <span className="text-[9px] text-text-muted">· {school.phase}</span>}
            </div>
          </div>
          <button onClick={onClose}
            className="w-6 h-6 rounded-lg flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover transition-all shrink-0"
            aria-label="Close school details"
          >
            <i className="icon-x text-[10px]"></i>
          </button>
        </div>

        {/* Stats Grid */}
        <div className="px-4 pb-3 grid grid-cols-4 gap-2">
          {stats.map(s => (
            <div key={s.label} className="text-center py-2 rounded-xl bg-surface-elevated border border-surface-border-divider">
              <div className={`text-sm font-bold ${s.color} leading-tight`}>{s.value}</div>
              <div className="text-[8px] text-text-muted uppercase tracking-wider mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="px-3 pb-3 flex gap-2">
          <a href={`/school.html?id=${school.id}`}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-blue-500/15 border border-blue-500/25 text-[10px] font-semibold text-blue-300 hover:bg-blue-500/25 transition-all">
            <i className="icon-eye text-[10px]"></i>
            View Profile
          </a>
          <button onClick={() => {
            window.kedisMapController?.flyTo?.({ lat: school.lat, lng: school.lng, zoom: 16 });
          }}
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-surface-elevated border border-surface-border-medium text-[10px] font-semibold text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-all">
            <i className="icon-crosshair text-[10px]"></i>
            Center
          </button>
        </div>
      </div>
    </div>
  );
}

window.SchoolPopup = SchoolPopup;
