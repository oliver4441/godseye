/* KEDIS Live Events Widget — left side floating panel with real-time operational events. */
const { useState, useEffect, useMemo, useCallback } = React;

const EVENT_TYPES = {
  critical: { icon: 'icon-triangle-alert', color: 'text-red-400', label: 'Critical' },
  staffing: { icon: 'icon-users', color: 'text-amber-300', label: 'Staffing' },
  performance: { icon: 'icon-chart-column', color: 'text-orange-400', label: 'Performance' },
  inspection: { icon: 'icon-clipboard-check', color: 'text-blue-300', label: 'Inspection' },
  infrastructure: { icon: 'icon-building-2', color: 'text-purple-400', label: 'Infrastructure' },
  registration: { icon: 'icon-plus-circle', color: 'text-emerald-400', label: 'Registration' },
  alert: { icon: 'icon-alert-triangle', color: 'text-red-300', label: 'Alert' },
};

function flyToSchool(school) {
  const map = window.kedisMapController || window.godseyeMapController;
  if (map?.flyTo) map.flyTo({ lat: Number(school.lat), lng: Number(school.lng), zoom: 16, pitch: 60 });
  else window.dispatchEvent(new CustomEvent('kedis-select-school', { detail: { id: school.id } }));
}

function LiveEventsWidget({ schools, constituencies, context, onSelectSchool }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    setLoading(true);
    let cancelled = false;

    const buildEvents = () => {
      const out = [];
      const scopedSchools = context?.level === 'subcounty'
        ? schools.filter(s => String(s.constituency || s.constituency_id) === String(context.id))
        : schools;

      // Derived events from current data
      scopedSchools.forEach(s => {
        if (s.health === 'critical') out.push({ id: `ev-${s.id}-c`, type: 'critical', title: 'Critical Health', school: s, text: `${s.name} flagged critical (score ${s.score}%)`, time: 'Now' });
        if (Number.parseFloat(String(s.capacity?.ratio || '0')) >= 40) out.push({ id: `ev-${s.id}-r`, type: 'staffing', title: 'Staffing Pressure', school: s, text: `${s.name} at ${s.capacity?.ratio || '?'} ratio`, time: 'Now' });
        if (Number(s.score) < 50) out.push({ id: `ev-${s.id}-p`, type: 'performance', title: 'Performance Risk', school: s, text: `${s.name} scores ${s.score}%`, time: 'Now' });
      });

      // Try to fetch real inspection events
      fetch(`${window.KEDIS_API_BASE || ''}/api/inspections?limit=20`, {
        credentials: 'include',
        headers: { ...(window.kedisAuthHeaders ? window.kedisAuthHeaders() : {}) }
      }).then(r => r.ok ? r.json() : []).then(d => {
        if (cancelled) return;
        const insp = Array.isArray(d) ? d : d?.inspections || d?.items || [];
        insp.slice(0, 10).forEach(x => {
          const school = schools.find(s => String(s.id) === String(x.schoolId != null ? x.schoolId : x.school_id));
          if (school) out.push({ id: `insp-${x.id}`, type: 'inspection', title: x.type || x.inspection_type || 'Inspection', school, text: `${school.name} · ${x.result || x.status || 'completed'}`, time: x.submittedAt || x.date || x.submitted_at || x.captured_at || 'Recent' });
        });
        if (!cancelled) { setEvents(out.sort((a, b) => new Date(b.time) - new Date(a.time)).slice(0, 30)); setLoading(false); try { if (out.some(e => e.type === 'critical' || e.type === 'staffing' || e.type === 'performance')) window.dispatchEvent(new CustomEvent('kedis-notification')); } catch (_) {} }
      }).catch(() => { if (!cancelled) { setEvents(out.slice(0, 30)); setLoading(false); } });

      return () => { cancelled = true; };
    };
    buildEvents();
  }, [schools, context?.level, context?.id]);

  const onFly = useCallback(school => { onSelectSchool?.(school); flyToSchool(school); }, [onSelectSchool]);

  const filteredEvents = useMemo(() => {
    if (filter === 'all') return events;
    return events.filter(e => e.type === filter);
  }, [events, filter]);

  const typesPresent = useMemo(() => [...new Set(events.map(e => e.type))], [events]);

  if (loading) return <div className="p-4 text-center text-[9px] text-text-muted animate-pulse">Loading live events…</div>;

  return (
    <FloatingWidget
      id="live-events"
      title={context?.level === 'school' ? 'School Timeline' : 'Live Events'}
      icon="icon-activity"
      accent="text-amber-400"
      zone="left"
      defaultSize={{ w: 340, h: 480 }}
    >
      <div className="p-2 space-y-2">
        {context?.level === 'county' && (
          <div className="px-1 py-1.5 text-[8px] text-text-muted uppercase tracking-wider flex items-center gap-1">
            <i className="icon-globe text-[8px] text-cyan-400"></i>
            County View · {events.length} active events
          </div>
        )}
        {context?.level === 'subcounty' && (
          <div className="px-1 py-1.5 text-[8px] text-text-muted uppercase tracking-wider flex items-center gap-1">
            <i className="icon-map-pin text-[8px] text-blue-300"></i>
            {context.name} · {filteredEvents.length} events
          </div>
        )}
        {context?.level === 'school' && (
          <div className="px-1 py-1.5 text-[8px] text-text-muted uppercase tracking-wider flex items-center gap-1">
            <i className="icon-building-2 text-[8px] text-purple-400"></i>
            {context.name} · Event history
          </div>
        )}

        {typesPresent.length > 1 && (
          <div className="flex gap-1 flex-wrap">
            <button onClick={() => setFilter('all')} className={`px-2 py-1 rounded-lg text-[8px] font-medium transition-all ${filter === 'all' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'text-text-tertiary hover:text-text-secondary hover:bg-surface-elevated/50'}`}>All</button>
            {typesPresent.map(t => {
              const et = EVENT_TYPES[t] || { icon: 'icon-activity', color: 'text-text-tertiary', label: t };
              return (
                <button key={t} onClick={() => setFilter(t)} className={`px-2 py-1 rounded-lg text-[8px] font-medium transition-all flex items-center gap-1 ${filter === t ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'text-text-tertiary hover:text-text-secondary hover:bg-surface-elevated/50'}`}>
                  <i className={`${et.icon} text-[8px] ${et.color}`}></i>
                  {et.label}
                </button>
              );
            })}
          </div>
        )}

        {!filteredEvents.length ? (
          <div className="p-4 text-center text-[9px] text-text-muted">
            <i className="icon-bell-off text-[20px] mb-1 block opacity-40"></i>
            No live events in current view
          </div>
        ) : (
          <div className="space-y-1.5 max-h-[360px] overflow-y-auto scrollbar-thin">
            {filteredEvents.map(ev => {
              const et = EVENT_TYPES[ev.type] || { icon: 'icon-activity', color: 'text-text-tertiary' };
              return (
                <button key={ev.id} onClick={() => ev.school && onFly(ev.school)}
                  className="w-full flex items-center gap-2.5 clay-btn rounded-xl px-2.5 py-2 text-left hover:border-cyan-500/25 transition-all">
                  <i className={`${et.icon} ${et.color} text-xs shrink-0`}></i>
                  <div className="flex-1 min-w-0">
                    <div className="text-[9px] font-semibold text-text-primary truncate">{ev.title}</div>
                    <div className="text-[8px] text-text-muted truncate">{ev.text}</div>
                  </div>
                  <div className="text-[7px] text-text-tertiary shrink-0 font-mono">{ev.time}</div>
                  <i className="icon-chevron-right text-[9px] text-text-tertiary shrink-0"></i>
                </button>
              );
            })}
          </div>
        )}

        <div className="pt-2 border-t border-surface-border-divider flex items-center gap-2 text-[8px] text-text-muted">
          <i className="icon-refresh-cw text-[9px]"></i>
          <span>Auto-refreshes on data change</span>
          <span className="ml-auto font-mono text-amber-400/70">LIVE</span>
        </div>
      </div>
    </FloatingWidget>
  );
}

window.LiveEventsWidget = LiveEventsWidget;