/* ManagementCRM — map-free CRM record dashboard for KEDIS.
 *
 * Treats schools as CRM records: a searchable, filterable, sortable registry
 * table plus a full record dossier panel. Pure neo-brutalism — hard borders,
 * offset hard shadows, zero border radius, zero animation. There is no map in
 * this view; the operator jumps back to the map via the LOCATE action.
 */
const { useEffect, useMemo, useState } = React;

function crmNum(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function ManagementCRM({ schools = [], constituencies = [], onLocate = () => {}, onAskVia = () => {} }) {
  const [q, setQ] = useState('');
  const [health, setHealth] = useState('all');
  const [consId, setConsId] = useState('all');
  const [phase, setPhase] = useState('all');
  const [sort, setSort] = useState({ key: 'name', dir: 1 });
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(null);
  const perPage = 15;

  const consName = id => {
    const c = constituencies.find(x => String(x.id) === String(id));
    return (c && c.name) || (id != null ? String(id) : '—');
  };

  const phases = useMemo(() => [...new Set(schools.map(s => s.phase).filter(Boolean))].sort(), [schools]);

  const stats = useMemo(() => {
    const students = schools.reduce((a, s) => a + crmNum(s.capacity && s.capacity.students), 0);
    const teachers = schools.reduce((a, s) => a + crmNum(s.capacity && s.capacity.teachers), 0);
    return {
      total: schools.length,
      good: schools.filter(s => s.health === 'good').length,
      warning: schools.filter(s => s.health === 'warning').length,
      critical: schools.filter(s => s.health === 'critical').length,
      students,
      ratio: teachers ? (students / teachers).toFixed(1) : '—'
    };
  }, [schools]);

  const rows = useMemo(() => {
    const ql = String(q || '').trim().toLowerCase();
    let out = schools.filter(s => {
      if (health !== 'all' && s.health !== health) return false;
      if (consId !== 'all' && String(s.constituency) !== String(consId)) return false;
      if (phase !== 'all' && s.phase !== phase) return false;
      if (ql) {
        const hay = [String(s.name || ''), consName(s.constituency), String(s.id), String(s.phase || '')].join(' ').toLowerCase();
        if (!hay.includes(ql)) return false;
      }
      return true;
    });
    const { key, dir } = sort;
    const val = s => {
      switch (key) {
        case 'students': case 'teachers': return crmNum(s.capacity && s.capacity[key]);
        case 'ratio': { const n = parseFloat(String(s.capacity && s.capacity.ratio)); return Number.isFinite(n) ? n : 0; }
        case 'score': return crmNum(s.score);
        case 'health': return s.health || '';
        case 'constituency': return consName(s.constituency);
        case 'phase': return s.phase || '';
        case 'id': return String(s.id);
        default: return String(s.name || '');
      }
    };
    out = out.slice().sort((a, b) => {
      const va = val(a), vb = val(b);
      const cmp = (typeof va === 'number' && typeof vb === 'number') ? va - vb : String(va).localeCompare(String(vb));
      return cmp * dir;
    });
    return out;
  }, [schools, q, health, consId, phase, sort, constituencies]);

  const pages = Math.max(1, Math.ceil(rows.length / perPage));
  const cur = Math.min(page, pages - 1);
  const view = rows.slice(cur * perPage, cur * perPage + perPage);

  const photos = useMemo(() => {
    if (!selected) return [];
    return String(selected.photos || '')
      .split(/[\s,]+/)
      .filter(Boolean)
      .filter(u => /^https?:/i.test(u))
      .slice(0, 9);
  }, [selected]);

  /* The footer command line bridges into CRM search while in this view. */
  useEffect(() => {
    const h = e => { setQ(String(e.detail || '')); setPage(0); };
    window.addEventListener('kedis-crm-query', h);
    return () => window.removeEventListener('kedis-crm-query', h);
  }, []);

  /* Escape closes the record dossier. */
  useEffect(() => {
    if (!selected) return;
    const onKey = e => { if (e.key === 'Escape') setSelected(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  const toggleSort = key => setSort(s => (s.key === key ? { key, dir: -s.dir } : { key, dir: 1 }));

  const exportCsv = () => {
    const head = ['ID', 'SCHOOL', 'CONSTITUENCY', 'PHASE', 'STUDENTS', 'TEACHERS', 'RATIO', 'SCORE', 'HEALTH', 'SOURCE'];
    const esc = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const lines = rows.map(s => [
      s.id, esc(s.name), esc(consName(s.constituency)), s.phase || '',
      crmNum(s.capacity && s.capacity.students), crmNum(s.capacity && s.capacity.teachers),
      (s.capacity && s.capacity.ratio) || '', s.score ?? '', s.health || '', esc(s.source)
    ].join(','));
    const blob = new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'kedis-records-' + new Date().toISOString().slice(0, 10) + '.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const head = (key, label) => (
    <th onClick={() => toggleSort(key)} title={`Sort by ${label}`}>
      {label}{sort.key === key && <span className="arr">{sort.dir > 0 ? '▲' : '▼'}</span>}
    </th>
  );

  return (
    <div className="crm">
      {/* ── Registry header ─────────────────────────────────── */}
      <div className="crm-topbar">
        <div className="crm-title">
          <div className="crm-logo">K</div>
          <div>
            <h1>KEDIS // Records</h1>
            <small>SCHOOL REGISTRY · CRM VIEW · NO MAP</small>
          </div>
        </div>
        <div className="crm-count">TOTAL {stats.total.toLocaleString()}</div>
      </div>

      {/* ── Stat blocks ─────────────────────────────────────── */}
      <div className="crm-stats">
        <div className="crm-stat ink"><label>STUDENTS</label><b>{stats.students.toLocaleString()}</b></div>
        <div className="crm-stat"><label>RATIO</label><b>{stats.ratio}:1</b></div>
        <div className="crm-stat good"><label>GOOD</label><b>{stats.good}</b></div>
        <div className="crm-stat warning"><label>WARNING</label><b>{stats.warning}</b></div>
        <div className="crm-stat critical"><label>CRITICAL</label><b>{stats.critical}</b></div>
        <div className="crm-stat"><label>FILTERED</label><b>{rows.length.toLocaleString()}</b></div>
      </div>

      {/* ── Toolbar ─────────────────────────────────────────── */}
      <div className="crm-toolbar">
        <div className="crm-search">
          <input
            value={q}
            onChange={e => { setQ(e.target.value); setPage(0); }}
            placeholder="SEARCH NAME / CONSTITUENCY / ID…"
            aria-label="Search records"
          />
        </div>
        <div className="crm-chips">
          {[['all', 'ALL'], ['good', 'GOOD'], ['warning', 'WARNING'], ['critical', 'CRITICAL']].map(([k, label]) => (
            <button
              key={k}
              className={`crm-chip c-${k} ${health === k ? 'active' : ''}`}
              onClick={() => { setHealth(k); setPage(0); }}
            >{label}</button>
          ))}
        </div>
        <div className="crm-selects">
          <select value={consId} onChange={e => { setConsId(e.target.value); setPage(0); }} aria-label="Filter by constituency">
            <option value="all">ALL CONSTITUENCIES</option>
            {constituencies.map(c => <option key={c.id} value={c.id}>{String(c.name || '').toUpperCase()}</option>)}
          </select>
          <select value={phase} onChange={e => { setPhase(e.target.value); setPage(0); }} aria-label="Filter by phase">
            <option value="all">ALL PHASES</option>
            {phases.map(p => <option key={p} value={p}>{String(p).toUpperCase()}</option>)}
          </select>
          <button className="crm-chip" onClick={exportCsv} title="Export filtered records as CSV">⭳ CSV</button>
        </div>
      </div>

      {/* ── Registry table ──────────────────────────────────── */}
      <div className="crm-table-wrap">
        {view.length === 0 ? (
          <div className="crm-empty">NO RECORDS MATCH THE CURRENT FILTERS</div>
        ) : (
          <table className="crm-table">
            <thead>
              <tr>
                {head('id', 'ID')}
                {head('name', 'SCHOOL')}
                {head('constituency', 'CONSTITUENCY')}
                {head('phase', 'PHASE')}
                {head('students', 'STUDENTS')}
                {head('teachers', 'TEACHERS')}
                {head('ratio', 'RATIO')}
                {head('score', 'SCORE')}
                {head('health', 'HEALTH')}
                <th>SOURCE</th>
              </tr>
            </thead>
            <tbody>
              {view.map(s => (
                <tr key={s.id} onClick={() => setSelected(s)}>
                  <td>{String(s.id).slice(0, 8)}</td>
                  <td><b>{s.name || 'UNNAMED'}</b></td>
                  <td>{consName(s.constituency)}</td>
                  <td><span className="crm-phase">{s.phase || '—'}</span></td>
                  <td>{crmNum(s.capacity && s.capacity.students).toLocaleString()}</td>
                  <td>{crmNum(s.capacity && s.capacity.teachers).toLocaleString()}</td>
                  <td>{(s.capacity && s.capacity.ratio) || '—'}</td>
                  <td>{s.score ?? '—'}</td>
                  <td><span className={`crm-health ${s.health || 'warning'}`}>{String(s.health || 'unknown').toUpperCase()}</span></td>
                  <td>{s.source || 'Census 2010'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Pagination ──────────────────────────────────────── */}
      <div className="crm-footer">
        <span>
          SHOWING {rows.length ? cur * perPage + 1 : 0}–{Math.min(rows.length, (cur + 1) * perPage)} OF {rows.length.toLocaleString()} · PAGE {cur + 1}/{pages}
        </span>
        <div className="crm-page">
          <button disabled={cur === 0} onClick={() => setPage(cur - 1)}>◀ PREV</button>
          <button disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>NEXT ▶</button>
        </div>
      </div>

      {/* ── Record dossier ──────────────────────────────────── */}
      {selected && (
        <div className="crm-record" role="dialog" aria-label={`Record for ${selected.name}`}>
          <button className="crm-record-close" onClick={() => setSelected(null)} aria-label="Close record">✕</button>
          <div className="crm-record-head">
            <div className="crm-record-eyebrow">RECORD #{String(selected.id)}</div>
            <div className="crm-record-name">{selected.name || 'UNNAMED SCHOOL'}</div>
            <div className="crm-record-id">{consName(selected.constituency)} · {selected.phase || 'PHASE N/A'}</div>
          </div>
          <div className="crm-record-body">
            <div className="crm-record-status">
              <span className={`crm-health ${selected.health || 'warning'}`}>{String(selected.health || 'unknown').toUpperCase()}</span>
              <div className="crm-score">{selected.score ?? '—'}</div>
            </div>
            <dl>
              <div className="crm-field"><dt>STUDENTS</dt><dd>{crmNum(selected.capacity && selected.capacity.students).toLocaleString()}</dd></div>
              <div className="crm-field"><dt>TEACHERS</dt><dd>{crmNum(selected.capacity && selected.capacity.teachers).toLocaleString()}</dd></div>
              <div className="crm-field"><dt>RATIO</dt><dd>{(selected.capacity && selected.capacity.ratio) || '—'}</dd></div>
              <div className="crm-field"><dt>SOURCE</dt><dd>{selected.source || 'Census 2010'}</dd></div>
              <div className="crm-field"><dt>ADDRESS</dt><dd>{selected.address || '—'}</dd></div>
              <div className="crm-field"><dt>CONTACT</dt><dd>{selected.contact || '—'}</dd></div>
              <div className="crm-field"><dt>COORDS</dt><dd>{crmNum(selected.lat) ? `${selected.lat}, ${selected.lng}` : '—'}</dd></div>
            </dl>
            {photos.length > 0 && (
              <div>
                <div className="crm-section-title">PHOTO EVIDENCE</div>
                <div className="crm-photos">
                  {photos.map((src, i) => (
                    <img key={src + i} loading="lazy" src={src} alt={`${selected.name} photo ${i + 1}`} />
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="crm-actions">
            <button className="crm-action primary" onClick={() => onLocate(selected)}>◎ LOCATE ON MAP</button>
            <button className="crm-action" onClick={() => onAskVia(selected)} title="Switch to the map, fly to this school, and ask VIA about it">ASK VIA ABOUT THIS RECORD</button>
            <div className="crm-note">LOCATE AND ASK VIA SWITCH TO THE MAP VIEW AND FLY TO THIS SCHOOL</div>
          </div>
        </div>
      )}
    </div>
  );
}

/* Side-effect export — keeps the component in the esbuild tree-shaken bundle. */
window.ManagementCRM = ManagementCRM;
