/* KEDIS Command Center — intelligence terminal palette
 * Priority 5: commands execute instantly, suggestions appear naturally,
 * history is useful, autocomplete is intelligent, errors are readable.
 *
 * Dispatches into the existing `kedis-command` event bus (VIA bridge +
 * intel-ops + sound runtime all listen). Renders `kedis-command-result`
 * payloads — accepts both the plain-string shape (VIA bridge) and the
 * {text} object shape (intel-ops).
 *
 * No fabricated statistics: the status strip derives from the live
 * `schools` prop only. If data is missing, we say so.
 */
const { useState, useEffect, useRef, useMemo, useCallback } = React;

const CMD_CATALOG = [
  { cmd: 'standard', desc: 'Switch to standard map view', group: 'Map' },
  { cmd: 'terrain', desc: 'Switch to terrain view', group: 'Map' },
  { cmd: 'globe', desc: 'Switch to globe view', group: 'Map' },
  { cmd: 'aerial', desc: 'Switch to aerial imagery', group: 'Map' },
  { cmd: 'zoom in', desc: 'Zoom camera in', group: 'Map' },
  { cmd: 'zoom out', desc: 'Zoom camera out', group: 'Map' },
  { cmd: 'mode health', desc: 'Color schools by health', group: 'Map' },
  { cmd: 'mode risk', desc: 'Color schools by risk', group: 'Map' },
  { cmd: 'mode capacity', desc: 'Color schools by capacity', group: 'Map' },
  { cmd: 'mode off', desc: 'Disable map coloring', group: 'Map' },
  { cmd: 'critical', desc: 'Highlight all critical schools', group: 'Filter' },
  { cmd: 'warning', desc: 'Show warning schools only', group: 'Filter' },
  { cmd: 'good', desc: 'Show healthy schools only', group: 'Filter' },
  { cmd: 'show all', desc: 'Reset school filter', group: 'Filter' },
  { cmd: 'focus <constituency>', desc: 'Fly to a constituency', group: 'Navigate', dyn: 'constituency' },
  { cmd: 'select <school>', desc: 'Select a school', group: 'Navigate', dyn: 'school' },
  { cmd: 'via', desc: 'Open VIA voice assistant', group: 'VIA' },
  { cmd: 'ask via <question>', desc: 'Ask VIA a question', group: 'VIA' },
  { cmd: 'scan', desc: 'Run intelligence signal scan', group: 'Intel' },
  { cmd: 'investigate <signal>', desc: 'Start an investigation', group: 'Intel' },
  { cmd: 'show signals', desc: 'Open intelligence signals', group: 'Intel' },
  { cmd: 'show operations', desc: 'Open operations panel', group: 'Intel' },
  { cmd: 'show recommendations', desc: 'Open recommendations panel', group: 'Intel' },
  { cmd: 'show actions', desc: 'Open actions panel', group: 'Intel' },
  { cmd: 'create action <text>', desc: 'Create an operational action', group: 'Intel' },
  { cmd: 'close investigation', desc: 'Close active investigation', group: 'Intel' },
];

const HISTORY_KEY = 'kedis.command.history.v1';
const MAX_HISTORY = 24;
const ERR_RE = /error|failed|unavailable|invalid|not ready|not found|no direct match/i;

function CommandCenter({ schools = [], constituencies = [] }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState(() => {
    try { const h = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); return Array.isArray(h) ? h : []; } catch { return []; }
  });
  const [histIdx, setHistIdx] = useState(-1);
  const [results, setResults] = useState([]); // {id, kind:'cmd'|'ok'|'err', text}
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  /* Live, real stats — never fabricated. */
  const stats = useMemo(() => {
    const total = schools.length;
    const critical = schools.filter(s => s.health === 'critical').length;
    const warning = schools.filter(s => s.health === 'warning').length;
    const good = schools.filter(s => s.health === 'good').length;
    const students = schools.reduce((a, s) => a + Number(s.capacity?.students || 0), 0);
    return { total, critical, warning, good, students };
  }, [schools]);

  /* Ctrl/Cmd+K opens, Esc closes, external event (header button) opens */
  useEffect(() => {
    const onKey = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(o => !o);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('kedis-open-command', onOpen);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('kedis-open-command', onOpen);
    };
  }, [open]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 30);
  }, [open]);

  /* Focus trap: keep Tab/Shift+Tab cycling inside the palette while open */
  useEffect(() => {
    if (!open) return;
    const onTab = e => {
      if (e.key !== 'Tab') return;
      const panel = listRef.current?.closest('[role="dialog"]') || document.querySelector('[role="dialog"]');
      if (!panel) return;
      const focusables = panel.querySelectorAll('button, input, [href], [tabindex]:not([tabindex="-1"])');
      if (!focusables.length) return;
      const first = focusables[0], last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (e.shiftKey) {
        if (active === first || !panel.contains(active)) { e.preventDefault(); last.focus(); }
      } else if (active === last || !panel.contains(active)) {
        e.preventDefault(); first.focus();
      }
    };
    document.addEventListener('keydown', onTab, true);
    return () => document.removeEventListener('keydown', onTab, true);
  }, [open]);

  /* Result bus — normalize string and object payloads */
  useEffect(() => {
    const onResult = e => {
      const d = e.detail;
      const text = typeof d === 'string' ? d : (d && d.text ? d.text : '');
      if (!text) return;
      const kind = ERR_RE.test(text) ? 'err' : 'ok';
      setResults(r => [...r.slice(-30), { id: Date.now() + Math.random(), kind, text }]);
    };
    window.addEventListener('kedis-command-result', onResult);
    return () => window.removeEventListener('kedis-command-result', onResult);
  }, []);

  const run = useCallback(raw => {
    const text = String(raw || '').trim();
    if (!text) return;
    window.dispatchEvent(new CustomEvent('kedis-command', { detail: text }));
    setResults(r => [...r.slice(-30), { id: Date.now(), kind: 'cmd', text: `❯ ${text}` }]);
    setHistory(h => {
      const nh = [text, ...h.filter(x => x !== text)].slice(0, MAX_HISTORY);
      try { localStorage.setItem(HISTORY_KEY, JSON.stringify(nh)); } catch {}
      return nh;
    });
    setInput('');
    setHistIdx(-1);
    setActiveIdx(0);
  }, []);

  /* Suggestions: catalog (ranked) + live constituency/school names */
  const suggestions = useMemo(() => {
    const q = input.trim().toLowerCase();
    const cat = CMD_CATALOG.filter(c =>
      !q || c.cmd.toLowerCase().includes(q) || c.desc.toLowerCase().includes(q)
    );
    const extra = [];
    if (!q || q.includes('focus') || q.includes('constituency')) {
      constituencies.slice(0, 6).forEach(c => {
        const name = String(c.name || '').trim();
        if (name && (!q || name.toLowerCase().includes(q) || q.includes('focus'))) {
          extra.push({ cmd: `focus ${name}`, desc: `Fly to ${name}`, group: 'Constituency' });
        }
      });
    }
    if (!q || q.includes('select') || q.includes('school')) {
      schools.slice(0, 6).forEach(s => {
        const name = String(s.name || '').trim();
        if (name && (!q || name.toLowerCase().includes(q) || q.includes('select'))) {
          extra.push({ cmd: `select ${name}`, desc: `${name} — ${s.constituency || ''}`, group: 'School' });
        }
      });
    }
    /* Rank: exact prefix first, then substring, then dynamic */
    const rank = c => {
      const cl = c.cmd.toLowerCase();
      if (cl.startsWith(q)) return 0;
      if (c.cmd.includes('<') && q) return 3;
      return 1;
    };
    return [...cat, ...extra].sort((a, b) => rank(a) - rank(b)).slice(0, 10);
  }, [input, schools, constituencies]);

  const onKeyDown = e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIdx(i => Math.min(i + 1, suggestions.length - 1)); }
    else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (input === '' && history.length) {
        setHistIdx(i => {
          const n = (i + 1) % history.length;
          setInput(history[n]);
          return n;
        });
      } else {
        setActiveIdx(i => Math.max(i - 1, 0));
      }
    }
    else if (e.key === 'Tab') { e.preventDefault(); const s = suggestions[activeIdx]; if (s) setInput(s.cmd); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const target = input.trim() || (suggestions[activeIdx] && suggestions[activeIdx].cmd);
      if (target) run(target);
    }
  };

  const handleInput = e => {
    setInput(e.target.value);
    setHistIdx(-1);
    setActiveIdx(0);
  };

  if (!open) return null;

  const statusLine = stats.total
    ? `${stats.total} schools · ${stats.students.toLocaleString()} students · ${stats.critical} critical · ${stats.warning} warning`
    : 'KEDIS DATA UNAVAILABLE';

  return (
    <div className="fixed pointer-events-auto inset-0 z-[4000]" role="dialog" aria-modal="true" aria-label="KEDIS Command Center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={() => setOpen(false)}></div>

      {/* Palette — centered on desktop, bottom sheet on mobile */}
      <div className="absolute left-1/2 -translate-x-1/2 bottom-0 sm:bottom-auto sm:top-[12%] w-full sm:w-[min(600px,calc(100vw-2rem))] sm:rounded-2xl rounded-t-2xl bg-surface-base border border-surface-border-medium shadow-2xl overflow-hidden flex flex-col max-h-[85vh] sm:max-h-[70vh]">
        {/* Input row */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-surface-border-divider">
          <span className="text-blue-400 font-mono text-sm shrink-0">❯</span>
          <input
            ref={inputRef}
            value={input}
            onChange={handleInput}
            onKeyDown={onKeyDown}
            placeholder="Type a command — try “critical”, “focus Bureti”, “scan”…"
            aria-label="Command input"
            autoComplete="off"
            spellCheck="false"
            className="flex-1 bg-transparent text-sm text-text-primary placeholder-text-tertiary font-mono outline-none"
          />
          <kbd className="hidden sm:inline-block text-[9px] text-text-muted border border-surface-border-medium rounded px-1.5 py-0.5 font-mono">ESC</kbd>
        </div>

        {/* Suggestions */}
        {suggestions.length > 0 && (
          <ul ref={listRef} className="overflow-y-auto max-h-64 py-1.5" role="listbox">
            {suggestions.map((s, i) => (
              <li key={s.cmd + i}>
                <button
                  role="option"
                  aria-selected={i === activeIdx}
                  onClick={() => run(s.cmd)}
                  onMouseEnter={() => setActiveIdx(i)}
                  className={`w-full text-left px-4 py-2 flex items-center gap-3 transition-colors ${i === activeIdx ? 'bg-blue-500/10' : ''}`}
                >
                  <span className="text-[10px] text-blue-400/60 font-mono w-5 shrink-0">{i === activeIdx ? '▸' : ''}</span>
                  <span className="flex-1 min-w-0">
                    <span className={`block text-xs font-mono truncate ${i === activeIdx ? 'text-blue-300' : 'text-slate-300'}`}>{s.cmd}</span>
                    <span className="block text-[10px] text-text-muted truncate">{s.desc}</span>
                  </span>
                  <span className="text-[8px] uppercase tracking-wider text-text-tertiary shrink-0">{s.group}</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {/* Results feed */}
        {results.length > 0 && (
          <div className="border-t border-surface-border-divider max-h-48 overflow-y-auto bg-surface-deepest/40">
            {results.slice(-12).map(r => (
              <div key={r.id} className={`px-4 py-1.5 text-[11px] font-mono leading-relaxed border-b border-white/[0.03] last:border-0 ${
                r.kind === 'cmd' ? 'text-slate-500'
                : r.kind === 'err' ? 'text-red-300 bg-red-500/[0.04]'
                : 'text-emerald-300/90'
              }`}>
                {r.text}
              </div>
            ))}
          </div>
        )}

        {/* Status + hints */}
        <div className="px-4 py-2.5 border-t border-surface-border-divider flex items-center justify-between gap-3">
          <span className={`text-[10px] font-mono ${stats.total ? 'text-slate-500' : 'text-amber-400/80'}`}>
            <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1.5 align-middle ${stats.total ? 'bg-emerald-400/80' : 'bg-amber-400/80'}`}></span>
            {statusLine}
          </span>
          <span className="hidden sm:block text-[9px] text-text-tertiary font-mono shrink-0">↑↓ history · Tab complete · Enter run</span>
        </div>
      </div>
    </div>
  );
}

window.CommandCenter = CommandCenter;
