/* KEDIS — Tour Builder component (Babel-JSX, vanilla React 18 UMD).
 * Management-only page component: list/create/edit/duplicate/delete tours,
 * step editor with element picker, selector validation, publish/unpublish.
 * Talks to /api/tours (Worker) — same auth headers as the rest of KEDIS.
 */
(function () {
  'use strict';
  const { useState, useEffect, useRef, useCallback } = React;

  const API = window.KEDIS_API_BASE || '';
  const PAGE_TARGETS = [
    { value: 'dashboard', label: 'Dashboard (map)' },
    { value: 'school', label: 'School profile' },
    { value: 'inspections', label: 'Inspections' },
    { value: 'field', label: 'Field dashboard' },
  ];
  const POSITIONS = ['top', 'bottom', 'left', 'right', 'center'];
  const PICKER_TIMEOUT = 8000;

  /* ------------------------------ utilities ------------------------------ */
  function api(path, opts) {
    return fetch(API + path, Object.assign({
      credentials: 'include',
      headers: Object.assign(
        { 'Content-Type': 'application/json' },
        window.kedisAuthHeaders ? window.kedisAuthHeaders() : {}
      ),
    }, opts || {}))
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data.error || ('HTTP ' + r.status));
        return data;
      });
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* Robust CSS selector generation from a clicked element. Priority:
   * 1) id, 2) stable data-* attrs (data-name/data-file/data-via-open…),
   * 3) minimal class chain, 4) tag nth-of-type fallback. */
  function makeSelector(el) {
    if (!el || el === document.body || el === document.documentElement) return null;
    if (el.id && /^[A-Za-z][\w:.-]*$/.test(el.id)) return '#' + CSS.escape(el.id);

    const stableAttrs = ['data-name', 'data-file', 'data-via-open', 'data-io-tab', 'data-state', 'data-sec', 'data-action', 'data-investigate'];
    for (const attr of stableAttrs) {
      const val = el.getAttribute(attr);
      if (val && /^[A-Za-z0-9_-]+$/.test(val)) {
        const sel = `[${attr}="${val}"]`;
        if (document.querySelectorAll(sel).length === 1) return sel;
      }
    }

    // class-based: try full class list, then each class alone, then tail combos
    const classes = Array.from(el.classList || []).filter(c => /^[A-Za-z_-][\w-]*$/.test(c));
    for (let n = classes.length; n >= 1; n--) {
      for (let i = 0; i + n <= classes.length; i++) {
        const sel = '.' + classes.slice(i, i + n).join('.');
        try {
          if (document.querySelectorAll(sel).length === 1) return sel;
        } catch (e) { /* invalid combo */ }
      }
    }

    // tag + nth-of-type path (least robust — flagged by validation)
    const tag = el.tagName.toLowerCase();
    const same = Array.from(el.parentNode ? el.parentNode.children : []).filter(c => c.tagName === el.tagName);
    if (same.length === 1) return tag;
    const idx = Array.from(el.parentNode ? el.parentNode.children : []).indexOf(el) + 1;
    return tag + ':nth-of-type(' + idx + ')';
  }

  /* ------------------------------ validation ----------------------------- */
  function validateSelector(selector) {
    if (!selector || !selector.trim()) return { ok: false, reason: 'empty' };
    try {
      const found = document.querySelectorAll(selector);
      if (found.length === 0) return { ok: false, reason: 'not-found', count: 0 };
      return { ok: true, count: found.length };
    } catch (e) {
      return { ok: false, reason: 'invalid', error: e.message };
    }
  }

  /* ------------------------------ empty tour ------------------------------ */
  function emptyTour() {
    return {
      id: null,
      title: '',
      description: '',
      page_target: 'dashboard',
      status: 'draft',
      steps: [{ selector: '', title: '', body: '', position: 'bottom', padding: 8 }],
    };
  }

  /* ================================ APP ================================== */
  function App() {
    const [tours, setTours] = useState([]);
    const [selected, setSelected] = useState(null);   // working copy being edited
    const [saving, setSaving] = useState(false);
    const [loading, setLoading] = useState(true);
    const [picking, setPicking] = useState(false);
    const [hoverEl, setHoverEl] = useState(null);
    const [pickStepIdx, setPickStepIdx] = useState(null);
    const [validated, setValidated] = useState({});   // stepIndex -> {ok, reason}
    const [unsavedOverride, setUnsavedOverride] = useState(false);
    const pickerTimer = useRef(null);
    const hoverRef = useRef(null);

    const load = useCallback(() => {
      setLoading(true);
      api('/api/tours?page=all')
        .then((d) => { setTours(d.tours || []); })
        .catch((e) => toast(e.message, true))
        .finally(() => setLoading(false));
    }, []);

    useEffect(() => { load(); }, [load]);
    useEffect(() => () => { if (pickerTimer.current) clearTimeout(pickerTimer.current); }, []);

    function selectTour(t) {
      setSelected(JSON.parse(JSON.stringify(t))); // deep copy
      setValidated({});
      setUnsavedOverride(false);
    }

    function newTour() { setSelected(emptyTour()); setValidated({}); setUnsavedOverride(false); }

    /* ---- element picker: click any element on the page, record selector --- */
    function startPick(stepIdx) {
      setPicking(true);
      setPickStepIdx(stepIdx);
      document.body.classList.add('picker-active');
      toast('Click any element on the page to target it…');
      if (pickerTimer.current) clearTimeout(pickerTimer.current);
      pickerTimer.current = setTimeout(stopPick, PICKER_TIMEOUT);
    }

    function stopPick() {
      setPicking(false);
      setPickStepIdx(null);
      document.body.classList.remove('picker-active');
      if (hoverRef.current) { hoverRef.current.classList.remove('picker-hover'); hoverRef.current = null; }
      setHoverEl(null);
    }

    useEffect(() => {
      if (!picking) return;
      function onMove(e) {
        const el = e.target.closest ? e.target.closest('body *') : e.target;
        if (hoverRef.current) hoverRef.current.classList.remove('picker-hover');
        if (el && el !== document.body && el !== document.documentElement) {
          el.classList.add('picker-hover');
          hoverRef.current = el;
        }
      }
      function onClick(e) {
        e.preventDefault();
        e.stopPropagation();
        const el = e.target.closest ? e.target.closest('body *') : e.target;
        if (!el || el === document.body || el === document.documentElement) return;
        const selector = makeSelector(el);
        stopPick();
        if (!selector) { toast('Could not build a selector for that element', true); return; }
        setSelected((prev) => {
          const steps = prev.steps.slice();
          steps[pickStepIdx] = Object.assign({}, steps[pickStepIdx], { selector });
          return Object.assign({}, prev, { steps });
        });
        const v = validateSelector(selector);
        setValidated((prev) => Object.assign({}, prev, { [pickStepIdx]: v }));
        toast(v.ok ? `Selector OK (${v.count} match${v.count === 1 ? '' : 'es'})` : 'Selector does not resolve — check the page structure', !v.ok);
      }
      document.addEventListener('mousemove', onMove, true);
      document.addEventListener('click', onClick, true);
      return () => {
        document.removeEventListener('mousemove', onMove, true);
        document.removeEventListener('click', onClick, true);
      };
    }, [picking, pickStepIdx]);

    /* ---- step CRUD ---- */
    function updateStep(i, patch) {
      setSelected((prev) => {
        const steps = prev.steps.slice();
        steps[i] = Object.assign({}, steps[i], patch);
        return Object.assign({}, prev, { steps });
      });
      if (patch.selector !== undefined) {
        setValidated((prev) => Object.assign({}, prev, { [i]: validateSelector(patch.selector) }));
      }
    }

    function addStep() {
      setSelected((prev) => Object.assign({}, prev, {
        steps: prev.steps.concat([{ selector: '', title: '', body: '', position: 'bottom', padding: 8 }]),
      }));
    }
    function removeStep(i) {
      setSelected((prev) => {
        const steps = prev.steps.slice();
        steps.splice(i, 1);
        return Object.assign({}, prev, { steps: steps.length ? steps : [{ selector: '', title: '', body: '', position: 'bottom', padding: 8 }] });
      });
    }
    function moveStep(i, dir) {
      setSelected((prev) => {
        const steps = prev.steps.slice();
        const j = i + dir;
        if (j < 0 || j >= steps.length) return prev;
        const tmp = steps[i]; steps[i] = steps[j]; steps[j] = tmp;
        return Object.assign({}, prev, { steps });
      });
    }

    /* ---- save ---- */
    function save() {
      if (!selected || !selected.title.trim()) { toast('Title is required', true); return; }
      if (!selected.steps.length) { toast('At least one step required', true); return; }
      // selector validation gate: warn but allow override with explicit confirm
      if (!unsavedOverride) {
        const bad = selected.steps.filter((s) => !validateSelector(s.selector).ok);
        if (bad.length) {
          if (!window.confirm(`${bad.length} step(s) have selectors that do not resolve on this page.\n\nSave anyway? (They will be skipped on pages where the element is missing — this is safe but may hide steps.)`)) return;
          setUnsavedOverride(true);
        }
      }
      setSaving(true);
      const payload = {
        title: selected.title.trim(),
        description: (selected.description || '').trim(),
        page_target: selected.page_target,
        status: selected.status,
        steps: selected.steps.map((s) => ({
          selector: (s.selector || '').trim(),
          title: (s.title || '').trim(),
          body: (s.body || '').trim(),
          position: s.position || 'bottom',
          padding: Number(s.padding) || 8,
        })),
      };
      const req = selected.id
        ? api('/api/tours/' + selected.id, { method: 'PUT', body: JSON.stringify(payload) })
        : api('/api/tours', { method: 'POST', body: JSON.stringify(payload) });
      req.then(() => {
        toast('Tour saved ✓');
        load();
      }).catch((e) => toast('Save failed: ' + e.message, true))
        .finally(() => setSaving(false));
    }

    function togglePublish(t) {
      const next = t.status === 'published' ? 'draft' : 'published';
      api('/api/tours/' + t.id, {
        method: 'PUT',
        body: JSON.stringify({
          title: t.title, description: t.description, page_target: t.page_target,
          status: next, steps: t.steps,
        }),
      }).then(() => { toast(next === 'published' ? 'Tour published ✓' : 'Tour unpublished'); load(); })
        .catch((e) => toast('Failed: ' + e.message, true));
    }

    function duplicate(t) {
      api('/api/tours', {
        method: 'POST',
        body: JSON.stringify({
          title: t.title + ' (copy)',
          description: t.description,
          page_target: t.page_target,
          status: 'draft',
          steps: t.steps,
        }),
      }).then(() => { toast('Tour duplicated ✓'); load(); })
        .catch((e) => toast('Failed: ' + e.message, true));
    }

    function remove(t) {
      if (!window.confirm(`Delete tour "${t.title}"? This cannot be undone.`)) return;
      api('/api/tours/' + t.id, { method: 'DELETE' })
        .then(() => {
          toast('Tour deleted');
          if (selected && selected.id === t.id) setSelected(null);
          load();
        })
        .catch((e) => toast('Failed: ' + e.message, true));
    }

    /* ---- render ---- */
    return (
      <div>
        <div className="toolbar">
          <button className="btn primary" onClick={newTour}>+ New tour</button>
          <button className="btn ghost" onClick={load}>↻ Refresh</button>
          <span className="spacer"></span>
          <span className="sub" style={{ margin: 0 }}>{tours.length} tour(s) · {tours.filter(t => t.status === 'published').length} published</span>
        </div>

        {loading ? <div className="clay"><div className="empty">Loading tours…</div></div> : (
          <div className="layout">
            {/* ------------------------- tour list ------------------------- */}
            <div className="clay">
              {tours.length === 0 && <div className="empty">No tours yet. Click “+ New tour”.</div>}
              {tours.map((t) => (
                <div key={t.id} className={'tour-card' + (selected && selected.id === t.id ? ' active' : '')} onClick={() => selectTour(t)}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <h3>{esc(t.title)}</h3>
                    <span className={'pill ' + t.status}>{t.status}</span>
                  </div>
                  <p>{esc(t.description || '')}</p>
                  <p style={{ marginTop: 6 }}>
                    <span style={{ color: '#67e8f9' }}>{t.page_target}</span>
                    {' · '}{t.steps ? t.steps.length : 0} steps
                    {' · '}{esc((t.updated_at || '').slice(0, 10))}
                  </p>
                  <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                    <button className="btn sm ghost" onClick={(e) => { e.stopPropagation(); togglePublish(t); }}>
                      {t.status === 'published' ? 'Unpublish' : 'Publish'}
                    </button>
                    <button className="btn sm ghost" onClick={(e) => { e.stopPropagation(); duplicate(t); }}>Duplicate</button>
                    <button className="btn sm danger" onClick={(e) => { e.stopPropagation(); remove(t); }}>Delete</button>
                  </div>
                </div>
              ))}
            </div>

            {/* ------------------------- editor ------------------------- */}
            <div className="clay" style={{ padding: 18 }}>
              {!selected ? (
                <div className="empty">Select a tour to edit, or create a new one.</div>
              ) : (
                <div>
                  {/* tour meta */}
                  <div className="grid-2">
                    <div className="form-group">
                      <label>Title *</label>
                      <input value={selected.title} onChange={(e) => updateTourField('title', e.target.value)} placeholder="e.g. Management dashboard tour" />
                    </div>
                    <div className="form-group">
                      <label>Page target *</label>
                      <select value={selected.page_target} onChange={(e) => updateTourField('page_target', e.target.value)}>
                        {PAGE_TARGETS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Description</label>
                    <textarea value={selected.description} onChange={(e) => updateTourField('description', e.target.value)} placeholder="Short description shown in the builder only" />
                  </div>
                  <div className="form-group">
                    <label>Status</label>
                    <select value={selected.status} onChange={(e) => updateTourField('status', e.target.value)}>
                      <option value="draft">Draft (hidden from users)</option>
                      <option value="published">Published (served to all users)</option>
                    </select>
                    <div className="hint">Draft tours are only visible here in the builder.</div>
                  </div>

                  <hr style={{ border: 'none', borderTop: '1px solid rgba(255,255,255,0.07)', margin: '16px 0' }} />

                  {/* steps */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                    <h2 style={{ fontSize: 13, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Steps ({selected.steps.length})</h2>
                    <button className="btn sm primary" onClick={addStep}>+ Add step</button>
                  </div>

                  {selected.steps.map((step, i) => (
                    <StepCard
                      key={i}
                      index={i}
                      step={step}
                      total={selected.steps.length}
                      picking={picking && pickStepIdx === i}
                      validation={validated[i]}
                      onPick={() => startPick(i)}
                      onChange={(patch) => updateStep(i, patch)}
                      onRemove={() => removeStep(i)}
                      onMove={(dir) => moveStep(i, dir)}
                    />
                  ))}

                  <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
                    <button className="btn primary" onClick={save} disabled={saving}>
                      {saving ? 'Saving…' : (selected.id ? 'Save changes' : 'Create tour')}
                    </button>
                    {selected.id && (
                      <a className="btn ghost" target="_blank" rel="noopener"
                         href={'/' + pageFile(selected.page_target) + '?kedis-tour=' + selected.id}>
                        Preview on page ↗
                      </a>
                    )}
                    <button className="btn ghost" onClick={() => setSelected(null)}>Close editor</button>
                  </div>
                  {selected.id && <div className="hint" style={{ marginTop: 8 }}>Preview requires the tour to be saved first (drafts preview as-is on the target page).</div>}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );

    function updateTourField(k, v) {
      setSelected((prev) => Object.assign({}, prev, { [k]: v }));
    }
    function pageFile(t) {
      return { dashboard: 'dashboard.html', school: 'school.html', inspections: 'inspections.html', field: 'field-dashboard.html' }[t] || 'dashboard.html';
    }
  }

  /* ------------------------------ StepCard ------------------------------ */
  function StepCard({ index, step, total, picking, validation, onPick, onChange, onRemove, onMove }) {
    const v = validation;
    return (
      <div className="step-card">
        <div className="step-head">
          <span className="step-num">STEP {index + 1} / {total}</span>
          <div className="step-actions">
            <button className="btn sm ghost" onClick={() => onMove(-1)} disabled={index === 0}>↑</button>
            <button className="btn sm ghost" onClick={() => onMove(1)} disabled={index === total - 1}>↓</button>
            <button className="btn sm danger" onClick={onRemove}>✕</button>
          </div>
        </div>

        <div className="form-group">
          <label>Target selector *</label>
          <div className="selector-row">
            <input value={step.selector} onChange={(e) => onChange({ selector: e.target.value })}
                   placeholder="e.g. .topbar, #fieldMap, [data-name=&quot;SchoolHero&quot;]" style={{ fontFamily: 'ui-monospace, monospace' }} />
            <button className="btn sm primary" onClick={onPick} disabled={picking}>
              {picking ? 'Click element…' : '⛏ Pick'}
            </button>
          </div>
          {v && v.ok && <div className="validate-ok">✓ resolves ({v.count} match{v.count === 1 ? '' : 'es'})</div>}
          {v && !v.ok && v.reason === 'not-found' && <div className="validate-bad">✗ no element matches — will be skipped on this page</div>}
          {v && !v.ok && v.reason === 'invalid' && <div className="validate-bad">✗ invalid selector: {esc(v.error || '')}</div>}
          {v && !v.ok && v.reason === 'empty' && <div className="hint">Use “Pick” or type a CSS selector</div>}
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label>Title</label>
            <input value={step.title} onChange={(e) => onChange({ title: e.target.value })} placeholder="Step title" />
          </div>
          <div className="form-group">
            <label>Tooltip position</label>
            <select value={step.position} onChange={(e) => onChange({ position: e.target.value })}>
              {POSITIONS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
        </div>

        <div className="form-group">
          <label>Body text</label>
          <textarea value={step.body} onChange={(e) => onChange({ body: e.target.value })} placeholder="Explain this element…" />
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label>Highlight padding — <span style={{ textTransform: 'none' }}>{step.padding}px</span></label>
          <input type="range" min="0" max="40" value={step.padding} onChange={(e) => onChange({ padding: Number(e.target.value) })} />
        </div>
      </div>
    );
  }

  /* ------------------------------ toast ------------------------------ */
  let toastTimer = null;
  function toast(msg, isError) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast show' + (isError ? ' error' : '');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = 'toast'; }, 3200);
  }

  /* ------------------------------ mount ------------------------------ */
  async function mount() {
    if (typeof requireAuthAsync === 'function') {
      if (!(await requireAuthAsync(['management']))) return;
    } else if (!requireAuth(['management'])) return;
    const who = document.getElementById('who');
    if (who && window.kedisAuthUser) who.textContent = window.kedisAuthUser.name || window.kedisAuthUser.email || '';
    ReactDOM.createRoot(document.getElementById('root')).render(<App />);
  }
  mount();
})();
