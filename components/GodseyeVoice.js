/* Godseye AI Voice Operations Copilot
 * Gemini Live API + ephemeral token + application/map tools.
 * The long-lived Gemini API key never reaches the browser.
 */
const { useEffect, useRef, useState, useCallback, useMemo } = React;

const GODSEYE_LIVE_MODEL = 'gemini-3.1-flash-live-preview';
const GODSEYE_LIVE_WS = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained';
const INPUT_RATE = 16000;
const OUTPUT_RATE = 24000;

const AI_TOOLS = [
  { name:'get_dashboard_summary', description:'Get current Godseye totals, health distribution and student/teacher ratio.', parameters:{type:'OBJECT',properties:{}} },
  { name:'find_priority_schools', description:'Find schools needing attention using actual current Godseye data.', parameters:{type:'OBJECT',properties:{constituency:{type:'STRING'},health:{type:'STRING'},limit:{type:'INTEGER'},sort:{type:'STRING'}}} },
  { name:'compare_constituencies', description:'Compare two constituencies using actual school data.', parameters:{type:'OBJECT',properties:{first:{type:'STRING'},second:{type:'STRING'}},required:['first','second']} },
  { name:'focus_constituency', description:'Focus the 3D map on a constituency.', parameters:{type:'OBJECT',properties:{constituency:{type:'STRING'}},required:['constituency']} },
  { name:'select_school', description:'Open a specific school and move the 3D map to it.', parameters:{type:'OBJECT',properties:{school_id:{type:'STRING'}},required:['school_id']} },
  { name:'highlight_schools', description:'Highlight a set of schools on the 3D map.', parameters:{type:'OBJECT',properties:{ids:{type:'ARRAY',items:{type:'STRING'}}},required:['ids']} },
  { name:'zoom_map', description:'Zoom the map by a relative amount. Positive is in, negative is out.', parameters:{type:'OBJECT',properties:{delta:{type:'NUMBER'}},required:['delta']} },
  { name:'set_map_mode', description:'Change the 3D visualization to health, risk, capacity, or off.', parameters:{type:'OBJECT',properties:{mode:{type:'STRING'}},required:['mode']} },
  { name:'get_map_state', description:'Read the current 3D map camera state.', parameters:{type:'OBJECT',properties:{}} },
  { name:'open_view', description:'Navigate to another Godseye dashboard view.', parameters:{type:'OBJECT',properties:{view:{type:'STRING'}},required:['view']} },
];

function num(v, fallback=0) { const n=Number(v); return Number.isFinite(n) ? n : fallback; }
function b64(bytes) { let s=''; for(let i=0;i<bytes.length;i+=0x8000) s += String.fromCharCode(...bytes.subarray(i,i+0x8000)); return btoa(s); }
function fromB64(value) { const s=atob(value); const out=new Uint8Array(s.length); for(let i=0;i<s.length;i++) out[i]=s.charCodeAt(i); return out; }
function pcm16(input, fromRate, toRate) {
  if(fromRate===toRate) { const out=new Int16Array(input.length); for(let i=0;i<input.length;i++) out[i]=Math.max(-1,Math.min(1,input[i]))*32767; return out; }
  const ratio=fromRate/toRate;
  const length=Math.max(1,Math.round(input.length/ratio));
  const out=new Int16Array(length);
  for(let i=0;i<length;i++) { const start=Math.floor(i*ratio), end=Math.min(input.length,Math.max(start+1,Math.floor((i+1)*ratio))); let sum=0; for(let j=start;j<end;j++) sum+=input[j]; out[i]=Math.max(-1,Math.min(1,sum/(end-start)))*32767; }
  return out;
}
function dashboardSummary(schools, constituencies) {
  const students=schools.reduce((a,s)=>a+num(s.capacity?.students),0), teachers=schools.reduce((a,s)=>a+num(s.capacity?.teachers),0);
  const scores=schools.filter(s=>Number.isFinite(Number(s.score))).map(s=>num(s.score));
  return { schools:schools.length, constituencies:constituencies.length, students, teachers, studentTeacherRatio:teachers?Number((students/teachers).toFixed(1)):null, averageScore:scores.length?Math.round(scores.reduce((a,n)=>a+n,0)/scores.length):null, health:{good:schools.filter(s=>s.health==='good').length,warning:schools.filter(s=>s.health==='warning').length,critical:schools.filter(s=>s.health==='critical').length} };
}
function constituencyStats(name, schools, constituencies) {
  const c=constituencies.find(x=>String(x.id).toLowerCase()===String(name).toLowerCase() || String(x.name).toLowerCase()===String(name).toLowerCase()); if(!c)return null;
  const rows=schools.filter(s=>String(s.constituency)===String(c.id)), students=rows.reduce((a,s)=>a+num(s.capacity?.students),0), teachers=rows.reduce((a,s)=>a+num(s.capacity?.teachers),0);
  return {id:c.id,name:c.name,schools:rows.length,students,teachers,ratio:teachers?Number((students/teachers).toFixed(1)):null,averageScore:rows.length?Math.round(rows.reduce((a,s)=>a+num(s.score),0)/rows.length):null,critical:rows.filter(s=>s.health==='critical').length,warning:rows.filter(s=>s.health==='warning').length,good:rows.filter(s=>s.health==='good').length};
}
function executeGodseyeTool(name,args,{schools,constituencies,currentView,onNavigate}) {
  const map=window.godseyeMapController;
  switch(name) {
    case 'get_dashboard_summary': return dashboardSummary(schools,constituencies);
    case 'find_priority_schools': { let rows=schools.slice(); if(args?.constituency){const c=constituencies.find(x=>String(x.id).toLowerCase()===String(args.constituency).toLowerCase()||String(x.name).toLowerCase()===String(args.constituency).toLowerCase());if(c)rows=rows.filter(s=>String(s.constituency)===String(c.id));} if(['good','warning','critical'].includes(String(args?.health||'').toLowerCase()))rows=rows.filter(s=>s.health===String(args.health).toLowerCase()); const sort=args?.sort||'score'; rows.sort((a,b)=>sort==='students'?num(b.capacity?.students)-num(a.capacity?.students):sort==='ratio'?num(b.capacity?.ratio)-num(a.capacity?.ratio):num(a.score)-num(b.score)); return rows.slice(0,Math.min(20,Math.max(1,num(args?.limit,8)))).map(s=>({id:String(s.id),name:s.name,constituency:s.constituency,health:s.health,score:s.score,students:num(s.capacity?.students),teachers:num(s.capacity?.teachers),ratio:s.capacity?.ratio||null})); }
    case 'compare_constituencies': return {first:constituencyStats(args.first,schools,constituencies),second:constituencyStats(args.second,schools,constituencies)};
    case 'focus_constituency': return map?.focusConstituency?.(args.constituency)||{ok:false,reason:'3D map unavailable'};
    case 'select_school': return map?.selectSchool?.(args.school_id)||{ok:false,reason:'3D map unavailable'};
    case 'highlight_schools': return map?.highlightSchools?.(args.ids||[])||{ok:false,reason:'3D map unavailable'};
    case 'zoom_map': return map?.zoom?.(args.delta)||{ok:false,reason:'3D map unavailable'};
    case 'set_map_mode': return map?.setMode?.(args.mode)||{ok:false,reason:'3D map unavailable'};
    case 'get_map_state': return map?.getState?.()||{ok:false,reason:'3D map unavailable'};
    case 'open_view': { const allowed=['spatial_view','directory','analytics','human_resources','crm','inspections','reports','alerts','user_management']; const view=allowed.includes(args?.view)?args.view:'spatial_view'; onNavigate(view); return {ok:true,view,previousView:currentView}; }
    default:return {ok:false,error:`Unknown tool ${name}`};
  }
}

function GodseyeVoice({schools=[],constituencies=[],currentView='spatial_view',onNavigate=()=>{}}) {
  const [state,setState]=useState('idle'),[open,setOpen]=useState(false),[error,setError]=useState(''),[transcript,setTranscript]=useState([]);
  const wsRef=useRef(null),streamRef=useRef(null),inputCtxRef=useRef(null),processorRef=useRef(null),outputCtxRef=useRef(null),cursorRef=useRef(0),sourcesRef=useRef(new Set());
  const summary=useMemo(()=>dashboardSummary(schools,constituencies),[schools,constituencies]);
  const stopAudio=useCallback(()=>{sourcesRef.current.forEach(s=>{try{s.stop();}catch{}});sourcesRef.current.clear();cursorRef.current=0;},[]);
  const stopMic=useCallback(()=>{try{processorRef.current?.disconnect();}catch{}try{streamRef.current?.getTracks().forEach(t=>t.stop());}catch{}try{inputCtxRef.current?.close();}catch{}processorRef.current=null;streamRef.current=null;inputCtxRef.current=null;},[]);
  const closeSession=useCallback(()=>{stopMic();stopAudio();try{wsRef.current?.close(1000,'user closed');}catch{}wsRef.current=null;setState('idle');},[stopMic,stopAudio]);
  useEffect(()=>()=>closeSession(),[closeSession]);
  const playAudio=useCallback((data)=>{const bytes=fromB64(data),samples=new Int16Array(bytes.buffer,bytes.byteOffset,Math.floor(bytes.byteLength/2));const ctx=outputCtxRef.current||new AudioContext({sampleRate:OUTPUT_RATE});outputCtxRef.current=ctx;if(ctx.state==='suspended')ctx.resume().catch(()=>{});const buffer=ctx.createBuffer(1,samples.length,OUTPUT_RATE),ch=buffer.getChannelData(0);for(let i=0;i<samples.length;i++)ch[i]=samples[i]/32768;const source=ctx.createBufferSource();source.buffer=buffer;source.connect(ctx.destination);const start=Math.max(ctx.currentTime+0.02,cursorRef.current||0);source.start(start);cursorRef.current=start+buffer.duration;sourcesRef.current.add(source);source.onended=()=>sourcesRef.current.delete(source);},[]);
  const startMic=useCallback(async ws=>{const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});if(wsRef.current!==ws){stream.getTracks().forEach(t=>t.stop());return;}streamRef.current=stream;const ctx=new AudioContext();inputCtxRef.current=ctx;const source=ctx.createMediaStreamSource(stream),processor=ctx.createScriptProcessor(4096,1,1);processorRef.current=processor;processor.onaudioprocess=e=>{if(ws.readyState!==WebSocket.OPEN)return;const pcm=pcm16(e.inputBuffer.getChannelData(0),ctx.sampleRate,INPUT_RATE);ws.send(JSON.stringify({realtimeInput:{audio:{data:b64(new Uint8Array(pcm.buffer)),mimeType:'audio/pcm;rate=16000'}}}));};source.connect(processor);processor.connect(ctx.destination);setState('listening');},[]);
  const startSession=useCallback(async()=>{if(state!=='idle')return;setOpen(true);setError('');setTranscript([]);setState('connecting');try{if(!navigator.mediaDevices?.getUserMedia)throw new Error('This browser does not provide microphone access.');const r=await fetch(`${window.KEDIS_API_BASE||''}/api/gemini-token`,{method:'POST',credentials:'include',headers:{...(window.kedisAuthHeaders?window.kedisAuthHeaders():{})}}),body=await r.json().catch(()=>({}));if(!r.ok)throw new Error(body.error||`Voice token request failed (${r.status})`);const ws=new WebSocket(`${GODSEYE_LIVE_WS}?access_token=${encodeURIComponent(body.token)}`);wsRef.current=ws;ws.onopen=()=>ws.send(JSON.stringify({setup:{model:`models/${GODSEYE_LIVE_MODEL}`,generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:'Zephyr'}}}},systemInstruction:{parts:[{text:`You are Godseye AI, an operational intelligence copilot embedded in the Godseye education management dashboard. Current view: ${currentView}. Current summary: ${JSON.stringify(summary)}. Use tools for current figures; never invent statistics. You may proactively move the 3D map when useful. Recommendations must be grounded in retrieved data. Keep voice responses concise and operational. If a user asks about a geographic area, consider focusing the map there.`}]},tools:[{functionDeclarations:AI_TOOLS}]}}));ws.onmessage=event=>{let msg;try{msg=JSON.parse(event.data);}catch{return;}if(msg.setupComplete){startMic(ws).catch(e=>{setError(e.message||'Microphone permission failed.');closeSession();});return;}const content=msg.serverContent;if(content?.interrupted){stopAudio();setState('listening');}if(content?.inputTranscription?.text)setTranscript(t=>[...t.slice(-7),{role:'user',text:content.inputTranscription.text}]);if(content?.outputTranscription?.text){setTranscript(t=>[...t.slice(-7),{role:'ai',text:content.outputTranscription.text}]);setState('speaking');}if(content?.modelTurn?.parts)content.modelTurn.parts.forEach(p=>{if(p.inlineData?.data)playAudio(p.inlineData.data);});if(msg.toolCall?.functionCalls){const responses=msg.toolCall.functionCalls.map(call=>({name:call.name,id:call.id,response:{result:executeGodseyeTool(call.name,call.args||{},{schools,constituencies,currentView,onNavigate})}}));ws.send(JSON.stringify({toolResponse:{functionResponses:responses}}));setState('thinking');}if(content?.turnComplete)setState('listening');};ws.onerror=()=>{setError('Gemini Live connection failed. Check GEMINI_API_KEY and microphone permissions.');setState('error');};ws.onclose=()=>{stopMic();wsRef.current=null;setState('idle');};}catch(e){setError(e.message||'Could not start voice mode.');closeSession();}},[state,currentView,summary,schools,constituencies,onNavigate,startMic,playAudio,stopAudio,closeSession,stopMic]);
  const label={idle:'Ask Godseye',connecting:'Connecting…',listening:'Listening',thinking:'Analyzing',speaking:'Speaking',error:'Voice error'}[state];
  return <>{open&&state!=='idle'&&<div className="fixed bottom-24 right-4 z-[3000] w-[min(370px,calc(100vw-2rem))] rounded-2xl border border-white/10 bg-slate-950/95 backdrop-blur-xl shadow-2xl overflow-hidden"><div className="px-4 py-3 border-b border-white/10 flex items-center gap-3"><span className={`w-2.5 h-2.5 rounded-full ${state==='listening'?'bg-blue-400 animate-pulse':state==='speaking'?'bg-emerald-400 animate-pulse':state==='thinking'?'bg-amber-400 animate-pulse':'bg-slate-500'}`}></span><div className="flex-1"><div className="text-xs font-semibold text-white">Godseye AI</div><div className="text-[10px] text-slate-500">{label}</div></div><button onClick={closeSession} className="text-slate-500 hover:text-white"><i className="icon-x text-sm"></i></button></div><div className="max-h-48 overflow-y-auto p-4 space-y-2">{transcript.length?transcript.slice(-6).map((x,i)=><div key={i} className={`text-[11px] leading-relaxed ${x.role==='user'?'text-slate-400':'text-slate-200'}`}><b>{x.role==='user'?'You':'Godseye'}:</b> {x.text}</div>):<div className="text-[11px] text-slate-500">Ask about schools, risk, capacity, staffing, constituencies, or what should be investigated next.</div>}{error&&<div className="text-[10px] text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg p-2">{error}</div>}</div></div>}{<button onClick={state==='idle'?startSession:closeSession} aria-label={state==='idle'?'Talk to Godseye AI':'Stop Godseye AI'} title={state==='idle'?'Talk to Godseye AI':'Stop voice mode'} className={`fixed bottom-5 right-5 z-[3001] w-14 h-14 rounded-full border shadow-2xl flex items-center justify-center transition-all ${state==='idle'?'bg-slate-950/90 border-blue-400/30 text-blue-300 hover:scale-105 hover:border-blue-300/60':'bg-blue-500 border-blue-300 text-white scale-105'}`}><span className={`absolute inset-0 rounded-full border border-blue-400/20 ${state!=='idle'?'animate-ping':''}`}></span><i className={state==='idle'?'icon-mic text-xl':'icon-square text-base'}></i></button>}</>;
}
