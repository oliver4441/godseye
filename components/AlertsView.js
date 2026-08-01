/* ── KEDIS AlertsView — Notifications & Alerts ─────────────────────────────
 *  Aggregates system notifications from school data (critical health,
 *  staffing gaps, facility issues) with urgency filters (All / Critical /
 *  High / Info). Clicking an alert selects the school (opens drawer).
 * ────────────────────────────────────────────────────────────────────────*/

function AlertsView({ schools = [], onSelectSchool }) {
  const { useState, useMemo } = React;

  const [urgency, setUrgency] = useState('all'); // all | critical | high | info
  const [ack, setAck] = useState({});            // alertId -> true (dismissed)
  const [read, setRead] = useState({});          // alertId -> true (opened)

  // Build alerts from live school data
  const alerts = useMemo(() => {
    const list = [];
    (schools || []).forEach(s => {
      const ratio = parseFloat(s.capacity?.ratio) || (s.capacity?.students && s.capacity?.teachers ? s.capacity.students / s.capacity.teachers : 0);
      const fac = s.facilities || {};
      const criticalFacs = Object.values(fac).filter(f => f?.rating === 'critical').length;

      // Critical health
      if (s.health === 'critical') {
        list.push({
          id: `critical-${s.id}`, urgency: 'critical', schoolId: s.id, schoolName: s.name,
          icon: 'icon-triangle-alert', title: 'Critical health status',
          body: `${s.name} scored ${s.score}% — requires immediate intervention.`,
          time: s.updatedAt || null,
        });
      }
      // High: staffing crisis (ratio > 40)
      if (ratio > 40) {
        list.push({
          id: `ratio-${s.id}`, urgency: 'high', schoolId: s.id, schoolName: s.name,
          icon: 'icon-users', title: 'Severe staffing gap',
          body: `${s.name} has a student–teacher ratio of ${ratio.toFixed(1)}:1 (national benchmark 25:1).`,
          time: s.updatedAt || null,
        });
      }
      // High: multiple critical facilities
      if (criticalFacs >= 2) {
        list.push({
          id: `fac-${s.id}`, urgency: 'high', schoolId: s.id, schoolName: s.name,
          icon: 'icon-building-2', title: `${criticalFacs} facilities in critical condition`,
          body: `${s.name} reported ${criticalFacs} critical facility issue(s).`,
          time: s.updatedAt || null,
        });
      }
      // Info: fair health / understaffed
      if (s.health === 'warning') {
        list.push({
          id: `warn-${s.id}`, urgency: 'info', schoolId: s.id, schoolName: s.name,
          icon: 'icon-circle-alert', title: 'Fair health status',
          body: `${s.name} scored ${s.score}% — scheduled for follow-up review.`,
          time: s.updatedAt || null,
        });
      }
      if (ratio > 30 && ratio <= 40) {
        list.push({
          id: `ratio-w-${s.id}`, urgency: 'info', schoolId: s.id, schoolName: s.name,
          icon: 'icon-activity', title: 'Staffing below benchmark',
          body: `${s.name} runs at ${ratio.toFixed(1)}:1, above the national 25:1 benchmark.`,
          time: s.updatedAt || null,
        });
      }
    });
    return list.sort((a, b) => (new Date(b.time || 0)) - (new Date(a.time || 0)));
  }, [schools]);

  const counts = useMemo(() => ({
    all: alerts.length,
    critical: alerts.filter(a => a.urgency === 'critical').length,
    high: alerts.filter(a => a.urgency === 'high').length,
    info: alerts.filter(a => a.urgency === 'info').length,
  }), [alerts]);

  const visible = alerts.filter(a => (urgency === 'all' || a.urgency === urgency) && !ack[a.id]);
  const unread = visible.filter(a => !read[a.id]).length;

  const URGENCY_STYLES = {
    critical: { dot: 'bg-status-critical', badge: 'badge-critical', label: 'Critical', icon: 'text-status-critical' },
    high: { dot: 'bg-status-warning', badge: 'badge-warning', label: 'High', icon: 'text-status-warning' },
    info: { dot: 'bg-status-info', badge: 'badge-info', label: 'Info', icon: 'text-status-info' },
  };

  const FILTERS = [
    { id: 'all', label: 'All', color: 'text-text-primary' },
    { id: 'critical', label: 'Critical', color: 'text-status-critical' },
    { id: 'high', label: 'High', color: 'text-status-warning' },
    { id: 'info', label: 'Info', color: 'text-status-info' },
  ];

  return (
    <div className="h-full flex flex-col gap-4 overflow-y-auto scrollbar-thin pr-1 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-sm font-bold text-text-primary tracking-wide">Notifications & Alerts</h2>
          <p className="text-[10px] text-text-tertiary mt-0.5">{unread} unread · {visible.length} shown of {alerts.length} total</p>
        </div>
        <button onClick={() => setRead({})}
          className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-text-tertiary hover:text-text-primary bg-surface-hover hover:bg-surface-elevated rounded-lg transition-colors">
          <i className="icon-check-check text-xs"></i>
          Mark all read
        </button>
      </div>

      {/* Urgency filters */}
      <div className="flex items-center gap-2 flex-wrap">
        {FILTERS.map(f => {
          const active = urgency === f.id;
          return (
            <button key={f.id} onClick={() => setUrgency(f.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                active
                  ? 'bg-surface-elevated ring-1 ring-surface-border-medium text-text-primary'
                  : 'text-text-tertiary hover:text-text-primary hover:bg-surface-hover'
              }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${active ? (f.id === 'all' ? 'bg-text-tertiary' : URGENCY_STYLES[f.id].dot) : 'bg-text-muted'}`}></span>
              <span className={active ? f.color : ''}>{f.label}</span>
              <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-surface-hover text-text-muted tabular-nums">{counts[f.id]}</span>
            </button>
          );
        })}
        {Object.keys(ack).length > 0 && (
          <button onClick={() => setAck({})} className="ml-auto text-[10px] text-text-tertiary hover:text-text-primary hover:bg-surface-hover px-2 py-1 rounded transition-colors">
            Restore dismissed
          </button>
        )}
      </div>

      {/* Alert list */}
      <div className="space-y-2">
        {visible.length === 0 ? (
          <div className="glass-panel flex flex-col items-center justify-center py-16 text-center">
            <i className="icon-bell-off text-3xl text-text-muted mb-3"></i>
            <p className="text-sm text-text-tertiary">All clear</p>
            <p className="text-xs text-text-muted mt-1">No {urgency !== 'all' ? urgency : ''} alerts right now.</p>
          </div>
        ) : visible.map(a => {
          const st = URGENCY_STYLES[a.urgency];
          const isRead = read[a.id];
          return (
            <div key={a.id}
              className={`glass-panel p-3.5 flex items-start gap-3 transition-all hover:border-surface-border-medium ${
                isRead ? 'opacity-60' : ''
              }`}>
              <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${st.dot}`} style={{ boxShadow: `0 0 6px currentColor` }}></div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`${a.icon} text-sm ${st.icon}`}></span>
                  <span className="text-xs font-semibold text-text-primary">{a.title}</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${st.badge}`}>{st.label}</span>
                  {!isRead && <span className="w-1.5 h-1.5 rounded-full bg-brand-blue animate-pulse"></span>}
                </div>
                <p className="text-[11px] text-text-tertiary mt-1 leading-relaxed">{a.body}</p>
                <div className="flex items-center justify-between mt-2">
                  <span className="text-[9px] text-text-muted">
                    {a.schoolName} · {a.time ? new Date(a.time).toLocaleString('en-KE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Live'}
                  </span>
                  <div className="flex items-center gap-2">
                    {typeof onSelectSchool === 'function' && (
                      <button
                        onClick={() => { setRead(r => ({ ...r, [a.id]: true })); onSelectSchool(schools.find(s => s.id === a.schoolId) || null); }}
                        className="text-[10px] font-medium text-brand-blue hover:text-brand-blue-deep transition-colors">
                        View school →
                      </button>
                    )}
                    <button onClick={() => setAck(ac => ({ ...ac, [a.id]: true }))}
                      className="text-[10px] text-text-muted hover:text-text-primary transition-colors">
                      Dismiss
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
