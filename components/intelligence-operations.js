/* KEDIS Intelligence Operations
 * Signal -> Investigation -> Evidence -> Recommendation -> Action
 * Lightweight browser-side orchestration layer. No framework dependency.
 */
(function(){
  'use strict';
  if(window.KEDISIntelligenceOperations)return;
  const KEY='kedis.intelligence.operations.v1';
  const MAX_HISTORY=40;
  const now=()=>new Date().toISOString();
  const id=prefix=>`${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`;
  const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0};
  const emit=(name,detail={})=>window.dispatchEvent(new CustomEvent(name,{detail}));
  const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{"operations":[],"actions":[],"alerts":[]}')}catch{return{operations:[],actions:[],alerts:[]}}};
  const write=s=>{try{localStorage.setItem(KEY,JSON.stringify(s))}catch{}};
  let state=read();
  const save=()=>{state.operations=state.operations.slice(-MAX_HISTORY);state.actions=state.actions.slice(-MAX_HISTORY*2);state.alerts=state.alerts.slice(-MAX_HISTORY*2);write(state);emit('kedis-intelligence-state',{state});render()};
  const getSchools=async()=>{try{const r=await fetch((window.KEDIS_API_BASE||'')+'/api/schools',{credentials:'include',headers:{...(window.kedisAuthHeaders?window.kedisAuthHeaders():{})}});if(!r.ok)throw Error(`schools ${r.status}`);const d=await r.json();return Array.isArray(d.schools)?d.schools:[]}catch(e){emit('kedis-intelligence-error',{error:e.message});return[]}};
  const healthRank={critical:3,warning:2,good:1};
  function ratio(s){if(s.capacity?.ratio!=null)return num(s.capacity.ratio);const students=num(s.capacity?.students),teachers=num(s.capacity?.teachers);return teachers?students/teachers:0}
  function detectSignals(schools){
    const signals=[];
    const critical=schools.filter(s=>s.health==='critical');
    const warning=schools.filter(s=>s.health==='warning');
    const staffing=schools.filter(s=>ratio(s)>=40);
    const severeStaffing=schools.filter(s=>ratio(s)>=55);
    const lowScore=schools.filter(s=>Number.isFinite(Number(s.score))&&num(s.score)<50);
    const capacity=schools.filter(s=>num(s.capacity?.students)>0&&num(s.capacity?.teachers)===0);
    const groups={};
    schools.forEach(s=>{const key=String(s.constituency||'unknown');(groups[key] ||= []).push(s)});
    if(critical.length)signals.push({id:'sig-critical',type:'health_risk',severity:'critical',title:'Critical school health',count:critical.length,schoolIds:critical.map(s=>String(s.id)),score:Math.min(100,55+critical.length*2),reason:'Schools are currently marked critical in KEDIS data.'});
    if(staffing.length)signals.push({id:'sig-staffing',type:'staffing_pressure',severity:severeStaffing.length?'critical':'warning',title:'Staffing pressure',count:staffing.length,schoolIds:staffing.map(s=>String(s.id)),score:Math.min(100,45+severeStaffing.length*5),reason:'Student/teacher ratios indicate elevated staffing pressure.'});
    if(lowScore.length)signals.push({id:'sig-performance',type:'performance_risk',severity:'warning',title:'Low performance scores',count:lowScore.length,schoolIds:lowScore.map(s=>String(s.id)),score:Math.min(100,40+lowScore.length*2),reason:'Schools have scores below the operational threshold.'});
    if(capacity.length)signals.push({id:'sig-data-anomaly',type:'data_anomaly',severity:'warning',title:'Capacity data anomaly',count:capacity.length,schoolIds:capacity.map(s=>String(s.id)),score:60,reason:'Schools report students but no teacher count; validate the source data before drawing conclusions.'});
    Object.entries(groups).forEach(([constituency,rows])=>{const c=rows.filter(s=>s.health==='critical').length;if(c>=3)signals.push({id:`sig-region-${constituency}`,type:'regional_concentration',severity:'critical',title:`Risk concentration: ${constituency}`,count:c,schoolIds:rows.filter(s=>s.health==='critical').map(s=>String(s.id)),score:Math.min(100,60+c*7),reason:'Multiple critical schools are concentrated in the same constituency.'})});
    return signals.sort((a,b)=>healthRank[b.severity]-healthRank[a.severity]||b.score-a.score);
  }
  function rankSchools(schools,signal){
    const ids=new Set(signal?.schoolIds||[]);return schools.filter(s=>ids.has(String(s.id))).map(s=>({id:String(s.id),name:s.name,constituency:s.constituency,health:s.health,score:s.score,ratio:Number(ratio(s).toFixed(1)),students:num(s.capacity?.students),teachers:num(s.capacity?.teachers),priority:Math.round((healthRank[s.health]||0)*25+(ratio(s)>=55?30:ratio(s)>=40?18:0)+(Number(s.score)<50?20:0))})).sort((a,b)=>b.priority-a.priority);
  }
  function recommendationFor(signal,ranked){
    const map={staffing_pressure:{action:'Review teacher allocation and validate staffing records.',impact:'May reduce staffing pressure at the highest-ratio schools.'},health_risk:{action:'Prioritize field verification and inspect critical schools.',impact:'Targets schools already flagged as critical by KEDIS.'},performance_risk:{action:'Review performance drivers and schedule targeted support.',impact:'Focuses intervention on schools below the configured score threshold.'},data_anomaly:{action:'Validate the underlying school records before operational decisions.',impact:'Reduces the risk of acting on incomplete or inconsistent data.'},regional_concentration:{action:'Coordinate a constituency-level response and inspect the affected cluster.',impact:'Addresses a concentrated operational signal instead of isolated nodes.'}};
    const x=map[signal.type]||{action:'Investigate the signal and validate the underlying evidence.',impact:'Requires operator review.'};
    return{id:id('rec'),operationId:null,signalId:signal.id,title:x.action,priority:signal.severity==='critical'?'HIGH':'MEDIUM',confidence:signal.type==='data_anomaly'?62:Math.min(92,60+ranked.length*2),targetIds:ranked.slice(0,10).map(s=>s.id),impact:x.impact,status:'proposed',createdAt:now()};
  }
  function createOperation({type='general',title='Untitled investigation',signal=null,targetIds=[]}={}){
    const op={id:id('OP'),type,title,status:'investigating',createdAt:now(),updatedAt:now(),targetIds:[...targetIds],signals:signal?[signal]:[],evidence:[],recommendations:[],actions:[],notes:[]};
    state.operations.push(op);state.activeOperationId=op.id;save();emit('kedis-operation-created',{operation:op});return op;
  }
  function active(){return state.operations.find(o=>o.id===state.activeOperationId)||null}
  async function investigate(signalOrType){
    const schools=await getSchools();const signals=detectSignals(schools);let signal=typeof signalOrType==='object'?signalOrType:signals.find(s=>s.type===signalOrType)||signals.find(s=>s.title.toLowerCase().includes(String(signalOrType||'').toLowerCase()));
    if(!signal)signal=signals[0];if(!signal)return null;
    const ranked=rankSchools(schools,signal);const op=createOperation({type:signal.type,title:signal.title,signal,targetIds:ranked.map(s=>s.id)});const rec=recommendationFor(signal,ranked);rec.operationId=op.id;op.recommendations.push(rec);op.updatedAt=now();
    op.evidence.push({id:id('E'),kind:'kedis_data',title:'Current KEDIS school dataset',count:ranked.length,source:'KEDIS /api/schools',capturedAt:now(),trust:'official_dataset'});
    state.operations[state.operations.length-1]=op;save();
    const map=window.kedisMapController||window.godseyeMapController;if(map?.highlightSchools)map.highlightSchools(ranked.map(s=>s.id));
    emit('kedis-intelligence-investigation',{operation:op,signal,ranked,schools});
    return{operation:op,signal,ranked,signals};
  }
  function addAction(operationId,recommendationId,description){const op=state.operations.find(o=>o.id===operationId)||active();if(!op)return null;const action={id:id('ACT'),operationId:op.id,recommendationId:recommendationId||null,description:description||'Operator follow-up required',status:'open',createdAt:now()};state.actions.push(action);op.actions.push(action.id);op.updatedAt=now();save();emit('kedis-action-created',{action,operation:op});return action}
  function updateAction(actionId,status){const a=state.actions.find(x=>x.id===actionId);if(!a)return null;a.status=status;a.updatedAt=now();save();emit('kedis-action-updated',{action:a});return a}
  function addEvidence(operationId,evidence){const op=state.operations.find(o=>o.id===operationId)||active();if(!op)return null;const e={id:id('E'),capturedAt:now(),...evidence};op.evidence.push(e);op.updatedAt=now();save();emit('kedis-evidence-added',{evidence:e,operation:op});return e}
  function closeOperation(operationId){const op=state.operations.find(o=>o.id===operationId)||active();if(!op)return null;op.status='closed';op.updatedAt=now();save();emit('kedis-operation-closed',{operation:op});return op}
  function proactiveAlert(signals){if(!signals?.length)return;const top=signals[0];const signature=`${top.type}:${top.count}:${top.severity}`;const last=state.alerts[state.alerts.length-1];if(last?.signature===signature)return;const alert={id:id('ALR'),signature,type:top.type,severity:top.severity,title:top.title,count:top.count,schoolIds:top.schoolIds,createdAt:now(),read:false};state.alerts.push(alert);save();emit('kedis-intelligence-alert',{alert});}
  async function runScan(){const schools=await getSchools();const signals=detectSignals(schools);state.lastScan={at:now(),schoolCount:schools.length,signals};save();proactiveAlert(signals);emit('kedis-intelligence-scan',{schools,signals,at:state.lastScan.at});return{schools,signals}}
  function command(raw){const q=String(raw||'').trim();const l=q.toLowerCase();if(!q)return;
    if(l==='detect anomalies'||l==='scan intelligence'||l==='scan')return runScan();
    if(l.startsWith('investigate ')){const term=q.slice(13).trim();return investigate(term)}
    if(l==='show signals'||l==='show intelligence')return runScan();
    if(l==='show operations'||l==='open operations'){emit('kedis-open-intelligence-panel',{tab:'operations'});return active()}
    if(l==='show recommendations'||l==='open recommendations'){emit('kedis-open-intelligence-panel',{tab:'recommendations'});return active()}
    if(l==='show actions'||l==='open actions'){emit('kedis-open-intelligence-panel',{tab:'actions'});return state.actions}
    if(l.startsWith('create action ')){const op=active();return addAction(op?.id,null,q.slice(14))}
    if(l==='close investigation'||l==='close operation')return closeOperation();
    return null;
  }
  function esc(v){return String(v??'').replace(/[&<>\"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','\\':'&#92;','"':'&quot;'}[m]))}
  function ensureStyles(){if(document.getElementById('kedis-intel-style'))return;const s=document.createElement('style');s.id='kedis-intel-style';s.textContent=`#kedis-intel-panel{position:absolute;z-index:65;top:62px;right:14px;width:min(410px,calc(100vw - 28px));max-height:calc(100% - 120px);overflow:auto;background:rgba(3,7,12,.96);border:1px solid rgba(73,235,255,.2);box-shadow:0 20px 80px rgba(0,0,0,.55);backdrop-filter:blur(14px);font-family:var(--mono,monospace);color:#d9edf5}#kedis-intel-panel .io-head{display:flex;align-items:center;gap:9px;padding:11px 12px;border-bottom:1px solid rgba(120,160,190,.1);position:sticky;top:0;background:rgba(3,7,12,.98);z-index:2}#kedis-intel-panel .io-head b{font-size:9px;letter-spacing:.12em;color:#49ebff}#kedis-intel-panel .io-tabs{display:flex;gap:4px;padding:8px;border-bottom:1px solid rgba(120,160,190,.08)}#kedis-intel-panel .io-tabs button{flex:1;background:#050a10;border:1px solid rgba(120,160,190,.1);color:#698091;padding:7px 4px;font:7px var(--mono,monospace)}#kedis-intel-panel .io-tabs button.active{color:#49ebff;border-color:rgba(73,235,255,.35)}#kedis-intel-panel .io-body{padding:10px}#kedis-intel-panel .io-card{border:1px solid rgba(120,160,190,.1);background:rgba(255,255,255,.012);padding:9px;margin-bottom:7px}#kedis-intel-panel .io-row{display:flex;justify-content:space-between;gap:10px;font-size:8px;margin:3px 0}#kedis-intel-panel .io-muted{color:#627b8d}#kedis-intel-panel .io-cyan{color:#49ebff}#kedis-intel-panel .io-red{color:#ff4d68}#kedis-intel-panel .io-amber{color:#ffc857}#kedis-intel-panel .io-green{color:#35f3a7}#kedis-intel-panel .io-btn{width:100%;margin-top:6px;background:#060d15;border:1px solid rgba(73,235,255,.16);color:#8ca3b3;padding:7px;font:7px var(--mono,monospace)}#kedis-intel-panel .io-btn:hover{color:#49ebff;border-color:rgba(73,235,255,.4)}#kedis-intel-panel .io-close{margin-left:auto;background:none;border:0;color:#607889;font-size:15px}#kedis-intel-panel .io-empty{padding:22px 8px;text-align:center;color:#5e7688;font-size:8px;line-height:1.6}#kedis-intel-panel .io-alert{border-left:2px solid #ff4d68;padding-left:8px}`;document.head.appendChild(s)}
  let tab='signals';
  function render(){if(!document.getElementById('kedis-intel-panel'))return;const el=document.getElementById('kedis-intel-panel');const op=active();const signals=state.lastScan?.signals||[];const recs=op?.recommendations||[];const actions=state.actions.filter(a=>!op||a.operationId===op.id);let body='';
    if(tab==='signals')body=signals.length?signals.map(s=>`<div class="io-card"><div class="io-row"><b>${esc(s.title)}</b><span class="${s.severity==='critical'?'io-red':'io-amber'}">${esc(s.severity.toUpperCase())}</span></div><div class="io-row io-muted"><span>${s.count} nodes</span><span>score ${s.score}</span></div><div class="io-muted" style="font-size:7px;line-height:1.5;margin-top:5px">${esc(s.reason)}</div><button class="io-btn" data-investigate="${esc(s.type)}">INVESTIGATE SIGNAL</button></div>`).join(''):'<div class="io-empty">No intelligence scan available.<br>Run a scan to detect operational signals.</div>';
    if(tab==='operations')body=state.operations.length?state.operations.slice().reverse().map(o=>`<div class="io-card"><div class="io-row"><b>${esc(o.title)}</b><span class="io-cyan">${esc(o.status.toUpperCase())}</span></div><div class="io-row io-muted"><span>${o.targetIds.length} targets</span><span>${o.evidence.length} evidence</span></div><button class="io-btn" data-open-op="${esc(o.id)}">OPEN INVESTIGATION</button></div>`).join(''):'<div class="io-empty">No investigations yet.</div>';
    if(tab==='recommendations')body=op&&recs.length?recs.map(r=>`<div class="io-card"><div style="font-size:8px;font-weight:700">${esc(r.title)}</div><div class="io-row io-muted"><span>${esc(r.priority)} priority</span><span>${r.confidence}% confidence</span></div><div class="io-muted" style="font-size:7px;margin-top:5px">${esc(r.impact)}</div><button class="io-btn" data-action="${esc(r.id)}">CREATE ACTION</button></div>`).join(''):'<div class="io-empty">Select or create an investigation to see recommendations.</div>';
    if(tab==='actions')body=actions.length?actions.slice().reverse().map(a=>`<div class="io-card"><div style="font-size:8px">${esc(a.description)}</div><div class="io-row io-muted"><span>${esc(a.status)}</span><span>${new Date(a.createdAt).toLocaleString()}</span></div><button class="io-btn" data-action-status="${esc(a.id)}">MARK COMPLETE</button></div>`).join(''):'<div class="io-empty">No operational actions.</div>';
    el.innerHTML=`<div class="io-head"><span class="online"></span><b>INTELLIGENCE OPERATIONS</b><button class="io-close" data-io-close>×</button></div><div class="io-tabs">${['signals','operations','recommendations','actions'].map(t=>`<button class="${tab===t?'active':''}" data-io-tab="${t}">${t.toUpperCase()}</button>`).join('')}</div><div class="io-body">${op?`<div class="io-card"><div class="io-row"><span class="io-muted">ACTIVE OPERATION</span><b class="io-cyan">${esc(op.title)}</b></div><div class="io-row io-muted"><span>${op.targetIds.length} targets</span><span>${op.evidence.length} evidence</span><span>${op.actions.length} actions</span></div></div>`:''}${body}</div>`;
    el.querySelectorAll('[data-io-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.ioTab;render()});
    el.querySelector('[data-io-close]')?.addEventListener('click',()=>el.remove());
    el.querySelectorAll('[data-investigate]').forEach(b=>b.onclick=async()=>{await investigate(b.dataset.investigate);tab='operations';render()});
    el.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>{const opx=active();addAction(opx?.id,b.dataset.action,'Execute recommendation');tab='actions';render()});
    el.querySelectorAll('[data-action-status]').forEach(b=>b.onclick=()=>{updateAction(b.dataset.actionStatus,'completed');render()});
    el.querySelectorAll('[data-open-op]').forEach(b=>b.onclick=()=>{state.activeOperationId=b.dataset.openOp;save();render()});
  }
  function openPanel(t='signals'){tab=t;ensureStyles();let el=document.getElementById('kedis-intel-panel');if(!el){el=document.createElement('div');el.id='kedis-intel-panel';document.querySelector('.workspace')?.appendChild(el)||document.body.appendChild(el)}render()}
  window.KEDISIntelligenceOperations={scan:runScan,investigate,detectSignals,createOperation,active,addEvidence,addAction,updateAction,closeOperation,command,state:()=>state,openPanel};
  window.addEventListener('kedis-command',async e=>{const result=await command(e.detail);if(result)emit('kedis-intelligence-result',{result});});
  window.addEventListener('kedis-open-intelligence-panel',e=>openPanel(e.detail?.tab||'signals'));
  window.addEventListener('kedis-intelligence-alert',e=>{const a=e.detail.alert;emit('kedis-command-result',{text:`INTELLIGENCE // ${a.title.toUpperCase()} // ${a.count} NODES`});openPanel('signals')});
  window.addEventListener('kedis-operation-created',e=>{const op=e.detail.operation;const map=window.kedisMapController||window.godseyeMapController;if(map?.setMode)map.setMode('risk');if(map?.highlightSchools)map.highlightSchools(op.targetIds);});
  ensureStyles();
  // Initial passive scan is delayed so it never competes with first-paint map work.
  setTimeout(()=>runScan().catch(()=>{}),1800);
})();
