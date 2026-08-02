/* VIA — Visual Intelligence Assistant for KEDIS.
 * Text-only (voice removed Aug 2026). Talks to /api/via-text, which runs the model
 * server-side with a provider fallback chain (Gemini primary, OpenAI-compatible fallback).
 * VIA can query KEDIS data, control the 3D map and request public school web evidence.
 */
const { useEffect, useRef, useState, useCallback, useMemo } = React;
const VIA_TOOLS = [
  {name:'get_dashboard_summary',description:'Read current KEDIS dashboard totals and health distribution.',parameters:{type:'OBJECT',properties:{}}},
  {name:'find_priority_schools',description:'Find schools requiring attention using current KEDIS data. Never invent figures.',parameters:{type:'OBJECT',properties:{constituency:{type:'STRING'},health:{type:'STRING'},limit:{type:'INTEGER'},sort:{type:'STRING'}}}},
  {name:'compare_constituencies',description:'Compare two KEDIS constituencies using current school data.',parameters:{type:'OBJECT',properties:{first:{type:'STRING'},second:{type:'STRING'}},required:['first','second']}},
  {name:'focus_constituency',description:'Move the KEDIS 3D map to a constituency.',parameters:{type:'OBJECT',properties:{constituency:{type:'STRING'}},required:['constituency']}},
  {name:'select_school',description:'Select a school and fly the KEDIS 3D map to it.',parameters:{type:'OBJECT',properties:{school_id:{type:'STRING'}},required:['school_id']}},
  {name:'highlight_schools',description:'Highlight school IDs on the KEDIS 3D map.',parameters:{type:'OBJECT',properties:{ids:{type:'ARRAY',items:{type:'STRING'}}},required:['ids']}},
  {name:'zoom_map',description:'Change map zoom. Positive values zoom in; negative values zoom out.',parameters:{type:'OBJECT',properties:{delta:{type:'NUMBER'}},required:['delta']}},
  {name:'set_map_mode',description:'Set the map visualization mode to health, risk, capacity, or off.',parameters:{type:'OBJECT',properties:{mode:{type:'STRING'}},required:['mode']}},
  {name:'set_health_filter',description:'Filter visible schools by health status: good, warning, critical, or all.',parameters:{type:'OBJECT',properties:{status:{type:'STRING'}},required:['status']}},
  {name:'set_map_view',description:'Switch the KEDIS basemap between standard, terrain, globe, or aerial.',parameters:{type:'OBJECT',properties:{view:{type:'STRING'}},required:['view']}},
  {name:'get_map_state',description:'Read the current KEDIS map camera state.',parameters:{type:'OBJECT',properties:{}}},
  {name:'fetch_school_web_info',description:'Fetch public web evidence for a known school: public images, phone numbers, emails and source pages. This is external evidence and must be clearly distinguished from KEDIS data. Never invent missing information.',parameters:{type:'OBJECT',properties:{school_id:{type:'STRING'},school_name:{type:'STRING'}},required:['school_id','school_name']}},
  {name:'open_view',description:'Navigate to a KEDIS dashboard view.',parameters:{type:'OBJECT',properties:{view:{type:'STRING'}},required:['view']}}
];
function viaNum(v,fallback=0){const n=Number(v);return Number.isFinite(n)?n:fallback}
function viaSummary(schools,constituencies){const students=schools.reduce((a,s)=>a+viaNum(s.capacity?.students),0),teachers=schools.reduce((a,s)=>a+viaNum(s.capacity?.teachers),0),scores=schools.map(s=>Number(s.score)).filter(Number.isFinite);return{schools:schools.length,constituencies:constituencies.length,students,teachers,studentTeacherRatio:teachers?Number((students/teachers).toFixed(1)):null,averageScore:scores.length?Math.round(scores.reduce((a,n)=>a+n,0)/scores.length):null,health:{good:schools.filter(s=>s.health==='good').length,warning:schools.filter(s=>s.health==='warning').length,critical:schools.filter(s=>s.health==='critical').length}}}
function viaFindConstituency(name,constituencies){const q=String(name||'').toLowerCase();return constituencies.find(c=>String(c.id).toLowerCase()===q||String(c.name).toLowerCase()===q||String(c.name).toLowerCase().includes(q))}
function viaConstituencyStats(name,schools,constituencies){const c=viaFindConstituency(name,constituencies);if(!c)return null;const rows=schools.filter(s=>String(s.constituency)===String(c.id)),students=rows.reduce((a,s)=>a+viaNum(s.capacity?.students),0),teachers=rows.reduce((a,s)=>a+viaNum(s.capacity?.teachers),0);return{id:c.id,name:c.name,county:c.county,schools:rows.length,students,teachers,ratio:teachers?Number((students/teachers).toFixed(1)):null,averageScore:rows.length?Math.round(rows.reduce((a,s)=>a+viaNum(s.score),0)/rows.length):null,critical:rows.filter(s=>s.health==='critical').length,warning:rows.filter(s=>s.health==='warning').length,good:rows.filter(s=>s.health==='good').length}}
async function viaFetchWebInfo(schoolId,schoolName){const qs=new URLSearchParams({schoolId:String(schoolId),schoolName:String(schoolName||'')});const r=await fetch(`${window.KEDIS_API_BASE||''}/api/school-web-info?${qs.toString()}`,{credentials:'include',headers:{...(window.kedisAuthHeaders?window.kedisAuthHeaders():{})}});const body=await r.json().catch(()=>({}));if(!r.ok)throw new Error(body.error||'Public web lookup failed');const d=body.data||{};return{schoolId:d.schoolId,schoolName:d.schoolName,contacts:(d.contacts||[]).slice(0,6),emails:(d.emails||[]).slice(0,6),images:(d.images||[]).slice(0,8).map(x=>({url:x.url,source:x.source,title:x.title})),sources:(d.sources||[]).slice(0,6),pages:(d.pages||[]).slice(0,6),fetchedAt:d.fetchedAt,cached:body.cached===true}}
async function executeVIA(name,args,ctx){const{schools,constituencies,currentView,onNavigate}=ctx,map=window.kedisMapController||window.godseyeMapController;switch(name){case'get_dashboard_summary':return viaSummary(schools,constituencies);case'find_priority_schools':{let rows=schools.slice();if(args?.constituency){const c=viaFindConstituency(args.constituency,constituencies);if(c)rows=rows.filter(s=>String(s.constituency)===String(c.id))}const health=String(args?.health||'').toLowerCase();if(['good','warning','critical'].includes(health))rows=rows.filter(s=>s.health===health);const sort=String(args?.sort||'score').toLowerCase();rows.sort((a,b)=>sort==='students'?viaNum(b.capacity?.students)-viaNum(a.capacity?.students):sort==='ratio'?viaNum(b.capacity?.ratio)-viaNum(a.capacity?.ratio):viaNum(a.score)-viaNum(b.score));const limit=Math.min(20,Math.max(1,viaNum(args?.limit,8)));return rows.slice(0,limit).map(s=>({id:String(s.id),name:s.name,constituency:s.constituency,health:s.health,score:s.score,students:viaNum(s.capacity?.students),teachers:viaNum(s.capacity?.teachers),ratio:s.capacity?.ratio||null}))}case'compare_constituencies':return{first:viaConstituencyStats(args.first,schools,constituencies),second:viaConstituencyStats(args.second,schools,constituencies)};case'focus_constituency':return map?.focusConstituency?.(args.constituency)||{ok:false,reason:'3D map is not ready'};case'select_school':return map?.selectSchool?.(args.school_id)||{ok:false,reason:'3D map is not ready'};case'highlight_schools':return map?.highlightSchools?.(args.ids||[])||{ok:false,reason:'3D map is not ready'};case'zoom_map':return map?.zoom?.(args.delta)||{ok:false,reason:'3D map is not ready'};case'set_map_mode':return map?.setMode?.(args.mode)||{ok:false,reason:'3D map is not ready'};case'set_health_filter':return map?.setHealthFilter?.(args.status)||{ok:false,reason:'3D map is not ready'};case'set_map_view':return map?.setView?.(String(args.view||'terrain').toLowerCase())||{ok:false,reason:'3D map is not ready'};case'get_map_state':return map?.getState?.()||{ok:false,reason:'3D map is not ready'};case'fetch_school_web_info':return await viaFetchWebInfo(args.school_id,args.school_name);case'open_view':{const allowed=['spatial_view','directory','analytics','human_resources','crm','inspections','reports','alerts','user_management'];const view=allowed.includes(args?.view)?args.view:'spatial_view';onNavigate(view);return{ok:true,view,previousView:currentView}}default:return{ok:false,error:`Unknown VIA tool: ${name}`}}}

/* Command-line bridge: the command bar and keyboard console can control the same map/VIA tool surface. */ 
if(!window.__kedisViaCommandBound){window.__kedisViaCommandBound=true;window.addEventListener('kedis-command',async event=>{const raw=String(event.detail||'').trim();if(!raw)return;const q=raw.toLowerCase();const map=window.kedisMapController||window.godseyeMapController;const emit=text=>window.dispatchEvent(new CustomEvent('kedis-command-result',{detail:text}));if(q==='via'||q==='ask via'||q.includes('talk to via')){document.querySelector('button[data-via-open]')?.click();emit('VIA COMMAND CHANNEL ACTIVATED');return}if(q.includes('aerial')){const r=map?.setView?.('aerial');emit(r?.ok?'MAP MODE // AERIAL':'MAP NOT READY');return}if(q.includes('globe')){const r=map?.setView?.('globe');emit(r?.ok?'MAP MODE // GLOBE':'MAP NOT READY');return}if(q.includes('terrain')){const r=map?.setView?.('terrain');emit(r?.ok?'MAP MODE // TERRAIN':'MAP NOT READY');return}if(q.includes('standard')){const r=map?.setView?.('standard');emit(r?.ok?'MAP MODE // STANDARD':'MAP NOT READY');return}if(q.includes('zoom in')){map?.zoom?.(2);emit('ZOOM // IN');return}if(q.includes('zoom out')){map?.zoom?.(-2);emit('ZOOM // OUT');return}if(q.includes('critical')){try{const data=await fetch(`${window.KEDIS_API_BASE||''}/api/schools`,{credentials:'include',headers:{...(window.kedisAuthHeaders?window.kedisAuthHeaders():{})}}).then(r=>r.json());const ids=(data.schools||[]).filter(s=>s.health==='critical').map(s=>String(s.id));map?.highlightSchools?.(ids);emit(`FOCUS // ${ids.length} CRITICAL NODES`)}catch{emit('KEDIS DATA UNAVAILABLE')}return}if(q.includes('warning')){map?.setHealthFilter?.('warning');emit('FILTER // WARNING NODES');return}if(q.includes('good')||q.includes('healthy')){map?.setHealthFilter?.('good');emit('FILTER // HEALTHY NODES');return}if(q.includes('reset filter')||q.includes('show all')){map?.setHealthFilter?.('all');emit('FILTER // ALL NODES');return}if(q.includes('focus ')){const name=raw.slice(q.indexOf('focus ')+6).trim();const r=map?.focusConstituency?.(name);emit(r?.ok?`FOCUS // ${name.toUpperCase()}`:'CONSTITUENCY NOT FOUND');return}try{const data=await fetch(`${window.KEDIS_API_BASE||''}/api/schools`,{credentials:'include',headers:{...(window.kedisAuthHeaders?window.kedisAuthHeaders():{})}}).then(r=>r.json());const rows=data.schools||[];const hit=rows.find(s=>String(s.name||'').toLowerCase().includes(q)||String(s.constituency||'').toLowerCase().includes(q));if(hit){const r=map?.selectSchool?.(hit.id);emit(r?.ok?`NODE // ${hit.name}`:'MAP NOT READY');}else emit('NO DIRECT MATCH // ASK VIA FOR NATURAL LANGUAGE ANALYSIS')}catch{emit('KEDIS DATA UNAVAILABLE')}})}

function VIAImpl({ schools = [], constituencies = [], currentView = 'spatial_view', onNavigate = () => {} }) {
  const [status, setStatus] = useState('idle');            // idle | thinking | error
  const [panel, setPanel] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [error, setError] = useState('');
  const [transcript, setTranscript] = useState([]);
  const [input, setInput] = useState('');
  const [modelNote, setModelNote] = useState('');
  const historyRef = useRef([]);
  const fabRef = useRef(null);
  const panelRef = useRef(null);
  const dragRef = useRef(null);
  const suppressClickRef = useRef(false);
  const [fabPos, setFabPos] = useState(null);   // {x,y} after drag; null = default corner
  const [panelPos, setPanelPos] = useState(null);

  const summary = useMemo(() => viaSummary(schools, constituencies), [schools, constituencies]);

  const startDrag = (e, el) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest('button')) return;               // let buttons click normally
    const rect = el.getBoundingClientRect();
    dragRef.current = { el, startX: e.clientX, startY: e.clientY, origLeft: rect.left, origTop: rect.top, moved: false };
    try { el.setPointerCapture(e.pointerId); } catch (_) {}
  };

  const moveDrag = (e) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX, dy = e.clientY - d.startY;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) > 6) d.moved = true;
    if (d.moved) {
      d.el.style.left = (d.origLeft + dx) + 'px';
      d.el.style.top = (d.origTop + dy) + 'px';
    }
  };

  const endDrag = (e, kind) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d || !d.moved) return;
    suppressClickRef.current = true;
    const rect = d.el.getBoundingClientRect();
    const x = Math.max(4, Math.min(window.innerWidth - rect.width - 4, rect.left));
    const y = Math.max(4, Math.min(window.innerHeight - rect.height - 4, rect.top));
    d.el.style.left = x + 'px'; d.el.style.top = y + 'px';
    if (kind === 'fab') setFabPos({ x, y }); else setPanelPos({ x, y });
  };

  const close = useCallback(() => {
    setPanel(false);
    setCollapsed(false);
    setStatus('idle');
  }, []);

  useEffect(() => {
    const h = e => {
      const d = e.detail;
      const text = typeof d === 'string' ? d : (d && d.text ? d.text : '');
      if (text && /error|failed|unavailable|invalid|not ready|not found|no direct match/i.test(text)) setError(text);
    };
    window.addEventListener('kedis-command-result', h);
    return () => window.removeEventListener('kedis-command-result', h);
  }, []);

  const sendText = useCallback(async text => {
    const q = String(text || '').trim();
    if (!q) return;
    setError('');
    setModelNote('');
    setPanel(true);
    setCollapsed(false);
    setTranscript(t => [...t.slice(-7), { role: 'user', text: q }]);
    setStatus('thinking');
    try { window.dispatchEvent(new CustomEvent('kedis-via-processing')); } catch (_) {}
    const contents = (historyRef.current || []).concat([{ role: 'user', parts: [{ text: q }] }]);
    try {
      for (let round = 0; round < 5; round++) {
        const res = await fetch(`${window.KEDIS_API_BASE || ''}/api/via-text`, {
          method: 'POST', credentials: 'include',
          headers: { 'Content-Type': 'application/json', ...(window.kedisAuthHeaders ? window.kedisAuthHeaders() : {}) },
          body: JSON.stringify({ contents, context: { currentView, summary } })
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || `VIA request failed (${res.status})`);
        if (body.provider === 'fallback' && body.model) setModelNote(`⚡ fallback model: ${body.model}`);
        if (body.functionCalls && body.functionCalls.length) {
          contents.push({ role: 'model', parts: body.functionCalls.map(fc => ({ functionCall: { name: fc.name, args: fc.args || {} } })) });
          const responses = await Promise.all(body.functionCalls.map(async fc => {
            try { return { name: fc.name, response: { result: await executeVIA(fc.name, fc.args || {}, { schools, constituencies, currentView, onNavigate }) } }; }
            catch (err) { return { name: fc.name, response: { error: err.message } }; }
          }));
          contents.push({ role: 'user', parts: responses.map(r => ({ functionResponse: { name: r.name, response: r.response } })) });
          continue;
        }
        const answer = (body.text || '').trim();
        if (answer) {
          contents.push({ role: 'model', parts: [{ text: answer }] });
          setTranscript(t => [...t.slice(-7), { role: 'via', text: answer }]);
          try {
            window.dispatchEvent(new CustomEvent('kedis-via-transcript', { detail: { role: 'via', text: answer } }));
            window.dispatchEvent(new CustomEvent('kedis-via-response'));
          } catch (_) {}
        }
        historyRef.current = contents;
        setStatus('idle');
        return;
      }
      setError('VIA could not finish analyzing in the allowed rounds.');
      setStatus('idle');
    } catch (err) {
      setError(err.message || 'VIA text mode failed.');
      setStatus('error');
      try { window.dispatchEvent(new CustomEvent('kedis-via-error')); } catch (_) {}
    }
  }, [schools, constituencies, currentView, onNavigate, summary]);

  const label = { idle: 'Ready', thinking: 'Analyzing KEDIS data', error: 'Unavailable' }[status];
  const fabStyle = fabPos ? { left: fabPos.x, top: fabPos.y } : undefined;
  const panelStyle = panelPos ? { left: panelPos.x, top: panelPos.y } : undefined;

  return (
    <>
      {panel && (
        <div
          ref={panelRef}
          style={panelStyle}
          className={`fixed z-[3000] w-[min(380px,calc(100vw-2rem))] rounded-2xl border border-white/10 bg-slate-950/95 backdrop-blur-xl shadow-2xl overflow-hidden ${panelPos ? '' : 'right-4 bottom-24'}`}
        >
          {/* Header — drag handle */}
          <div
            className="px-4 py-3 border-b border-white/10 flex items-center gap-3 cursor-grab active:cursor-grabbing touch-none select-none"
            onPointerDown={e => startDrag(e, panelRef.current)}
            onPointerMove={moveDrag}
            onPointerUp={e => endDrag(e, 'panel')}
          >
            <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${status === 'thinking' ? 'bg-amber-400 animate-pulse' : status === 'error' ? 'bg-red-400' : 'bg-blue-400'}`}></div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-white">VIA</div>
              <div className="text-[10px] text-slate-500 truncate">Visual Intelligence Assistant · {label}</div>
            </div>
            <button onClick={() => setCollapsed(c => !c)} className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-all" aria-label={collapsed ? 'Expand VIA' : 'Collapse VIA'} title={collapsed ? 'Expand' : 'Collapse'}>
              <i className={`icon-chevron-down text-[11px] transition-transform duration-200 ${collapsed ? 'rotate-180' : ''}`}></i>
            </button>
            <button onClick={close} className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-all" aria-label="Close VIA">×</button>
          </div>

          {!collapsed && (
            <>
              <div className="max-h-52 overflow-y-auto p-4 space-y-2">
                {transcript.length ? transcript.slice(-6).map((x, i) => (
                  <div key={i} className={`text-[11px] leading-relaxed ${x.role === 'user' ? 'text-slate-400' : 'text-slate-200'}`}>
                    <b>{x.role === 'user' ? 'You' : 'VIA'}:</b> {x.text}
                  </div>
                )) : (
                  <div className="text-[11px] text-slate-500">Ask VIA about schools, staffing, health, capacity, constituencies, risk, public school contacts, or what KEDIS should investigate next.</div>
                )}
                {modelNote && <div className="text-[9px] text-amber-300/80">{modelNote}</div>}
                {error && <div className="text-[10px] text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg p-2">{error}</div>}
              </div>
              <form onSubmit={e => { e.preventDefault(); sendText(input); setInput(''); }} className="flex items-center gap-2 border-t border-white/10 px-3 py-2.5">
                <input value={input} onChange={e => setInput(e.target.value)} placeholder="Ask VIA about KEDIS data or map controls…" className="flex-1 min-w-0 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-[11px] text-white placeholder-slate-500 outline-none focus:border-blue-400/40" aria-label="Ask VIA" />
                <button type="submit" disabled={!input.trim() || status === 'thinking'} className="shrink-0 px-3 py-2 rounded-lg bg-blue-500/20 border border-blue-500/30 text-blue-300 text-[10px] font-semibold disabled:opacity-40">Send</button>
              </form>
            </>
          )}
        </div>
      )}

      <button
        ref={fabRef}
        data-via-open="true"
        style={fabStyle}
        onPointerDown={e => startDrag(e, fabRef.current)}
        onPointerMove={moveDrag}
        onPointerUp={e => endDrag(e, 'fab')}
        onClick={() => { if (suppressClickRef.current) { suppressClickRef.current = false; return; } panel ? close() : (setPanel(true), setCollapsed(false)); }}
        aria-label={panel ? 'Close VIA' : 'Open VIA chat'}
        title={panel ? 'Close VIA' : 'Open VIA chat'}
        className={`fixed z-[3001] w-14 h-14 rounded-full border shadow-2xl flex items-center justify-center transition-all touch-none select-none ${fabPos ? '' : 'right-5 bottom-5'} ${panel || status !== 'idle' ? 'bg-blue-500 border-blue-300 text-white scale-105' : 'bg-slate-950/90 border-blue-400/30 text-blue-300 hover:scale-105 hover:border-blue-300/60'}`}
      >
        <span className={`absolute inset-0 rounded-full border border-blue-400/20 ${status !== 'idle' ? 'animate-ping' : ''}`}></span>
        <span className="text-[11px] font-bold tracking-[0.18em]">VIA</span>
      </button>
    </>
  );
}



window.VIAImpl = VIAImpl;
window.VIA = window.VIAImpl;
