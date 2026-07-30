/** KPIWidgets — React UMD · Babel JSX. Props: { schools, nationalBenchmarkRatio } */
const { useState, useEffect, useRef } = React;

function Counter({ value, decimals = 0, format }) {
  const [d, set] = useState(0);
  const r = useRef(), s = useRef();
  useEffect(() => {
    s.current = null;
    const fn = (t) => {
      if (!s.current) s.current = t;
      const p = Math.min((t - s.current) / 1000, 1);
      set(value * (1 - (1 - p) ** 3));
      if (p < 1) r.current = requestAnimationFrame(fn);
    };
    r.current = requestAnimationFrame(fn);
    return () => cancelAnimationFrame(r.current);
  }, [value]);
  const v = decimals > 0 ? d.toFixed(decimals) : Math.round(d);
  return format ? format(d) : v.toLocaleString();
}

function Tooltip({ text, children }) {
  const [s, set] = useState(false);
  return (
    <div style={{ position: 'relative', display: 'inline-flex' }}
         onMouseEnter={() => set(true)} onMouseLeave={() => set(false)}>
      {children}
      {s && <div style={{
        position: 'absolute', bottom: 'calc(100% + 8px)', left: '50%',
        transform: 'translateX(-50%)', zIndex: 100,
        background: 'rgba(15,15,25,0.95)', color: '#e2e8f0',
        padding: '6px 10px', borderRadius: 6, fontSize: 12,
        whiteSpace: 'nowrap', pointerEvents: 'none',
        border: '1px solid rgba(255,255,255,0.08)',
      }}>{text}</div>}
    </div>
  );
}

function KPIWidgets({ schools = [], nationalBenchmarkRatio = 25 }) {
  const total = schools.length;
  const students = schools.reduce((a, s) => a + (s.capacity?.students || 0), 0);
  const teachers = schools.reduce((a, s) => a + (s.capacity?.teachers || 0), 0);
  const ratio = teachers > 0 ? +(students / teachers).toFixed(1) : 0;
  const good = schools.filter(s => s.health === 'good').length;
  const warning = schools.filter(s => s.health === 'warning').length;
  const critical = schools.filter(s => s.health === 'critical').length;
  const ht = good + warning + critical || 1;

  const items = [
    { l: 'Schools', v: total, tip: `Total: ${total}` },
    { l: 'Students', v: students, tip: `Total enrolled: ${students.toLocaleString()}` },
    { l: 'Teachers', v: teachers, tip: `Teaching staff: ${teachers.toLocaleString()}` },
    { l: 'Avg Ratio', v: ratio, dec: 1,
      tip: `County ${ratio.toFixed(1)}:1 · National ${nationalBenchmarkRatio}:1`,
      fmt: v => `${v.toFixed(1)}:1`, bench: `${nationalBenchmarkRatio}:1` },
    { l: 'Good', v: good, dot: '#22c55e', tip: `${good} schools (${total ? (good / total * 100).toFixed(1) : 0}%)` },
    { l: 'Fair', v: warning, dot: '#eab308', tip: `${warning} schools (${total ? (warning / total * 100).toFixed(1) : 0}%)` },
    { l: 'Critical', v: critical, dot: '#ef4444', tip: `${critical} schools (${total ? (critical / total * 100).toFixed(1) : 0}%)` },
  ];

  return (
    <div className="bg-surface-base/80 backdrop-blur-md border-t border-surface-border shrink-0">
      <div className="flex items-stretch overflow-x-auto scrollbar-thin">
        {items.map((k, i) => (
          <div key={k.l}
            className={`flex flex-col items-center justify-center gap-1 px-4 py-3 min-w-[120px] flex-1 text-center${i < 6 ? ' border-r border-surface-divider' : ''}`}>
            <div className="flex items-center gap-1.5">
              {k.dot && <div className="w-2 h-2 rounded-full shrink-0" style={{ background: k.dot }} />}
              <span className="text-[10px] text-text-tertiary uppercase tracking-wider">{k.l}</span>
            </div>
            <Tooltip text={k.tip}>
              <div className="text-xl font-bold leading-tight text-text-primary" style={k.dot ? { color: k.dot } : {}}>
                <Counter value={k.v} decimals={k.dec || 0} format={k.fmt} />
              </div>
            </Tooltip>
            {k.bench && <div className="flex items-center gap-1 text-[10px] text-indigo-400 mt-0.5">
              <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
              <span>National: {k.bench}</span>
            </div>}
          </div>
        ))}
      </div>
      {total > 0 && <div className="px-4 pb-3">
        <div className="flex h-1.5 rounded-full overflow-hidden gap-0.5 bg-surface-border">
          <div style={{ flex: good / ht, background: '#22c55e', borderRadius: 2 }} />
          <div style={{ flex: warning / ht, background: '#eab308', borderRadius: 2 }} />
          <div style={{ flex: critical / ht, background: '#ef4444', borderRadius: 2 }} />
        </div>
        <div className="flex justify-between text-[10px] text-text-tertiary mt-1">
          <span>⬤ Good {good}</span>
          <span>⬤ Fair {warning}</span>
          <span>⬤ Critical {critical}</span>
        </div>
      </div>}
    </div>
  );
}
