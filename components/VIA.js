/* VIA — Visual Intelligence Assistant for KEDIS.
 * Browser-side Gemini Live client. Uses a short-lived token from /api/gemini-token.
 * VIA can query the loaded KEDIS dataset and control the 3D map through its controller.
 */
const { useEffect, useRef, useState, useCallback, useMemo } = React;

const VIA_MODEL = 'gemini-3.1-flash-live-preview';
const VIA_WS = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained';
const INPUT_RATE = 16000;
const OUTPUT_RATE = 24000;

const VIA_TOOLS = [
  { name:'get_dashboard_summary', description:'Read current KEDIS dashboard totals and health distribution.', parameters:{type:'OBJECT',properties:{}} },
  { name:'find_priority_schools', description:'Find schools requiring attention using the current KEDIS data. Never invent figures.', parameters:{type:'OBJECT',properties:{constituency:{type:'STRING'},health:{type:'STRING'},limit:{type:'INTEGER'},sort:{type:'STRING'}}} },
  { name:'compare_constituencies', description:'Compare two KEDIS constituencies using current school data.', parameters:{type:'OBJECT',properties:{first:{type:'STRING'},second:{type:'STRING'}},required:['first','second']} },
  { name:'focus_constituency', description:'Move the KEDIS 3D map to a constituency.', parameters:{type:'OBJECT',properties:{constituency:{type:'STRING'}},required:['constituency']} },
  { name:'select_school', description:'Select a school and fly the KEDIS 3D map to it.', parameters:{type:'OBJECT',properties:{school_id:{type:'STRING'}},required:['school_id']} },
  { name:'highlight_schools', description:'Highlight school IDs on the KEDIS 3D map.', parameters:{type:'OBJECT',properties:{ids:{type:'ARRAY',items:{type:'STRING'}}},required:['ids']} },
  { name:'zoom_map', description:'Change map zoom. Positive values zoom in; negative values zoom out.', parameters:{type:'OBJECT',properties:{delta:{type:'NUMBER'}},required:['delta']} },
  { name:'set_map_mode', description:'Set the 3D map visualization mode to health, risk, capacity, or off.', parameters:{type:'OBJECT',properties:{mode:{type:'STRING'}},required:['mode']} },
  { name:'set_health_filter', description:'Filter visible schools by health status: good, warning, critical, or all.', parameters:{type:'OBJECT',properties:{status:{type:'STRING'}},required:['status']} },
  { name:'get_map_state', description:'Read the current KEDIS 3D map camera state.', parameters:{type:'OBJECT',properties:{}} },
  { name:'open_view', description:'Navigate to a KEDIS dashboard view.', parameters:{type:'OBJECT',properties:{view:{type:'STRING'}},required:['view']} },
];

function viaNum(v,fallback=0){const n=Number(v);return Number.isFinite(n)?n:fallback;}
function viaB64(bytes){let s='';for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(s);}
function viaFromB64(value){const s=atob(value),out=new Uint8Array(s.length);for(let i=0;i<s.length;i++)out[i]=s.charCodeAt(i);return out;}
function viaPcm16(input,fromRate,toRate){const ratio=fromRate/toRate;if(fromRate===toRate){const out=new Int16Array(input.length);for(let i=0;i<input.length;i++)out[i]=Math.max(-1,Math.min(1,input[i]))*32767;return out;}const length=Math.max(1,Math.round(input.length/ratio)),out=new Int16Array(length);for(let i=0;i<length;i++){const start=Math.floor(i*ratio),end=Math.min(input.length,Math.max(start+1,Math.floor((i+1)*ratio)));let sum=0;for(let j=start;j<end;j++)sum+=input[j];out[i]=Math.max(-1,Math.min(1,sum/(end-start)))*32767;}return out;}

function viaSummary(schools,constituencies){
  const students=schools.reduce((a,s)=>a+viaNum(s.capacity?.students),0),teachers=schools.reduce((a,s)=>a+viaNum(s.capacity?.teachers),0);
  const scores=schools.map(s=>Number(s.score)).filter(Number.isFinite);
  return {schools:schools.length,constituencies:constituencies.length,students,teachers,studentTeacherRatio:teachers?Number((students/teachers).toFixed(1)):null,averageScore:scores.length?Math.round(scores.reduce((a,n)=>a+n,0)/scores.length):null,health:{good:schools.filter(s=>s.health==='good').length,warning:schools.filter(s=>s.health==='warning').length,critical:schools.filter(s=>s.health==='critical').length}};
}
function viaFindConstituency(name,constituencies){const q=String(name||'').toLowerCase();return constituencies.find(c=>String(c.id).toLowerCase()===q||String(c.name).toLowerCase()===q||String(c.name).toLowerCase().includes(q));}
function viaConstituencyStats(name,schools,constituencies){const c=viaFindConstituency(name,constituencies);if(!c)return null;const rows=schools.filter(s=>String(s.constituency)===String(c.id)),students=rows.reduce((a,s)=>a+viaNum(s.capacity?.students),0),teachers=rows.reduce((a,s)=>a+viaNum(s.capacity?.teachers),0);return{id:c.id,name:c.name,county:c.county,schools:rows.length,students,teachers,ratio:teachers?Number((students/teachers).toFixed(1)):null,averageScore:rows.length?Math.round(rows.reduce((a,s)=>a+viaNum(s.score),0)/rows.length):null,critical:rows.filter(s=>s.health==='critical').length,warning:rows.filter(s=>s.health==='warning').length,good:rows.filter(s=>s.health==='good').length};}

function executeVIA(name,args,ctx){
  const {schools,constituencies,currentView,onNavigate}=ctx,map=window.kedisMapController||window.godseyeMapController;
  switch(name){
    case 'get_dashboard_summary':return viaSummary(schools,constituencies);
    case 'find_priority_schools':{let rows=schools.slice();if(args?.constituency){const c=viaFindConstituency(args.constituency,constituencies);if(c)rows=rows.filter(s=>String(s.constituency)===String(c.id));}const health=String(args?.health||'').toLowerCase();if(['good','warning','critical'].includes(health))rows=rows.filter(s=>s.health===health);const sort=String(args?.sort||'score').toLowerCase();rows.sort((a,b)=>sort==='students'?viaNum(b.capacity?.students)-viaNum(a.capacity?.students):sort==='ratio'?viaNum(b.capacity?.ratio)-viaNum(a.capacity?.ratio):viaNum(a.score)-viaNum(b.score));const limit=Math.min(20,Math.max(1,viaNum(args?.limit,8)));return rows.slice(0,limit).map(s=>({id:String(s.id),name:s.name,constituency:s.constituency,health:s.health,score:s.score,students:viaNum(s.capacity?.students),teachers:viaNum(s.capacity?.teachers),ratio:s.capacity?.ratio||null}));}
    case 'compare_constituencies':return{first:viaConstituencyStats(args.first,schools,constituencies),second:viaConstituencyStats(args.second,schools,constituencies)};
    case 'focus_constituency':return map?.focusConstituency?.(args.constituency)||{ok:false,reason:'3D map is not ready'};
    case 'select_school':return map?.selectSchool?.(args.school_id)||{ok:false,reason:'3D map is not ready'};
    case 'highlight_schools':return map?.highlightSchools?.(args.ids||[])||{ok:false,reason:'3D map is not ready'};
    case 'zoom_map':return map?.zoom?.(args.delta)||{ok:false,reason:'3D map is not ready'};
    case 'set_map_mode':return map?.setMode?.(args.mode)||{ok:false,reason:'3D map is not ready'};
    case 'set_health_filter':return map?.setHealthFilter?.(args.status)||{ok:false,reason:'3D map is not ready'};
    case 'get_map_state':return map?.getState?.()||{ok:false,reason:'3D map is not ready'};
    case 'open_view':{const allowed=['spatial_view','directory','analytics','human_resources','crm','inspections','reports','alerts','user_management'];const view=allowed.includes(args?.view)?args.view:'spatial_view';onNavigate(view);return{ok:true,view,previousView:currentView};}
    default:return{ok:false,error:`Unknown VIA tool: ${name}`};
  }
}

function VIA({schools=[],constituencies=[],currentView='spatial_view',onNavigate=()=>{}}){
  const [status,setStatus]=useState('idle'),[panel,setPanel]=useState(false),[error,setError]=useState(''),[transcript,setTranscript]=useState([]);
  const wsRef=useRef(null),streamRef=useRef(null),inputCtxRef=useRef(null),processorRef=useRef(null),outputCtxRef=useRef(null),cursorRef=useRef(0),sourcesRef=useRef(new Set());
  const summary=useMemo(()=>viaSummary(schools,constituencies),[schools,constituencies]);
  const stopOutput=useCallback(()=>{sourcesRef.current.forEach(s=>{try{s.stop();}catch{}});sourcesRef.current.clear();cursorRef.current=0;},[]);
  const stopInput=useCallback(()=>{try{processorRef.current?.disconnect();}catch{}try{streamRef.current?.getTracks().forEach(t=>t.stop());}catch{}try{inputCtxRef.current?.close();}catch{}processorRef.current=null;streamRef.current=null;inputCtxRef.current=null;},[]);
  const close=useCallback(()=>{stopInput();stopOutput();try{wsRef.current?.close(1000,'VIA closed');}catch{}wsRef.current=null;setStatus('idle');},[stopInput,stopOutput]);
  useEffect(()=>()=>close(),[close]);

  const playAudio=useCallback(data=>{const bytes=viaFromB64(data),samples=new Int16Array(bytes.buffer,bytes.byteOffset,Math.floor(bytes.byteLength/2));const ctx=outputCtxRef.current||new AudioContext({sampleRate:OUTPUT_RATE});outputCtxRef.current=ctx;if(ctx.state==='suspended')ctx.resume().catch(()=>{});const buffer=ctx.createBuffer(1,samples.length,OUTPUT_RATE),channel=buffer.getChannelData(0);for(let i=0;i<samples.length;i++)channel[i]=samples[i]/32768;const source=ctx.createBufferSource();source.buffer=buffer;source.connect(ctx.destination);const start=Math.max(ctx.currentTime+0.02,cursorRef.current||0);source.start(start);cursorRef.current=start+buffer.duration;sourcesRef.current.add(source);source.onended=()=>sourcesRef.current.delete(source);},[]);

  const startMic=useCallback(async ws=>{const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});if(wsRef.current!==ws){stream.getTracks().forEach(t=>t.stop());return;}streamRef.current=stream;const ctx=new AudioContext();inputCtxRef.current=ctx;const source=ctx.createMediaStreamSource(stream),processor=ctx.createScriptProcessor(4096,1,1);processorRef.current=processor;processor.onaudioprocess=e=>{if(ws.readyState!==WebSocket.OPEN)return;const pcm=viaPcm16(e.inputBuffer.getChannelData(0),ctx.sampleRate,INPUT_RATE);ws.send(JSON.stringify({realtimeInput:{audio:{data:viaB64(new Uint8Array(pcm.buffer)),mimeType:'audio/pcm;rate=16000'}}}));};source.connect(processor);processor.connect(ctx.destination);setStatus('listening');},[]);

  const start=useCallback(async()=>{if(status!=='idle')return;setPanel(true);setError('');setTranscript([]);setStatus('connecting');try{if(!window.isSecureContext&&!['localhost','127.0.0.1'].includes(location.hostname))throw new Error('VIA voice requires HTTPS.');if(!navigator.mediaDevices?.getUserMedia)throw new Error('Microphone access is unavailable in this browser.');const response=await fetch('/api/gemini-token',{method:'POST',credentials:'same-origin'}),body=await response.json().catch(()=>({}));if(!response.ok)throw new Error(body.error||`VIA token request failed (${response.status})`);if(!body.token)throw new Error('No Gemini ephemeral token returned.');const ws=new WebSocket(`${VIA_WS}?access_token=${encodeURIComponent(body.token)}`);wsRef.current=ws;
    ws.onopen=()=>{ws.send(JSON.stringify({setup:{model:`models/${VIA_MODEL}`,generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:'Zephyr'}}},inputAudioTranscription:{},outputAudioTranscription:{}},systemInstruction:{parts:[{text:`You are VIA, the Visual Intelligence Assistant embedded in KEDIS (Kericho County Education Data & Information System). You are an operational intelligence copilot, not a generic chatbot. Current KEDIS view: ${currentView}. Current dashboard snapshot: ${JSON.stringify(summary)}. Use KEDIS tools for current figures and never invent statistics. You may proactively manipulate the 3D map when it improves understanding. When discussing a geographic area, consider focusing the map there. When comparing problems, use the map to show the relevant evidence. Give concise spoken answers. Separate observed data from recommendations. Do not claim causation unless the data supports it.`}]},tools:[{functionDeclarations:VIA_TOOLS}]}}));};
    ws.onmessage=event=>{let msg;try{msg=JSON.parse(event.data);}catch{return;}if(msg.setupComplete){startMic(ws).catch(e=>{setError(e.message||'Microphone permission failed.');close();});return;}const content=msg.serverContent;if(content?.interrupted){stopOutput();setStatus('listening');}if(content?.inputTranscription?.text)setTranscript(t=>[...t.slice(-7),{role:'user',text:content.inputTranscription.text}]);if(content?.outputTranscription?.text){setTranscript(t=>[...t.slice(-7),{role:'via',text:content.outputTranscription.text}]);setStatus('speaking');}content?.modelTurn?.parts?.forEach(p=>{if(p.inlineData?.data)playAudio(p.inlineData.data);});if(msg.toolCall?.functionCalls){setStatus('thinking');const functionResponses=msg.toolCall.functionCalls.map(call=>{try{return{name:call.name,id:call.id,response:{result:executeVIA(call.name,call.args||{},{schools,constituencies,currentView,onNavigate})}};}catch(e){return{name:call.name,id:call.id,response:{error:e.message}};}});if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify({toolResponse:{functionResponses}}));}if(content?.turnComplete)setStatus('listening');};
    ws.onerror=()=>{setError('VIA could not connect to Gemini Live. Check GEMINI_API_KEY and deployment logs.');setStatus('error');};ws.onclose=()=>{stopInput();wsRef.current=null;setStatus('idle');};
  }catch(e){setError(e.message||'Could not start VIA.');close();}},[status,currentView,summary,schools,constituencies,onNavigate,startMic,playAudio,stopOutput,close,stopInput]);

  const label={idle:'Ask VIA',connecting:'Connecting…',listening:'Listening',thinking:'Analyzing KEDIS data',speaking:'Speaking',error:'VIA unavailable'}[status];
  return <>
    {panel&&status!=='idle'&&<div className="fixed bottom-24 right-4 z-[3000] w-[min(380px,calc(100vw-2rem))] rounded-2xl border border-white/10 bg-slate-950/95 backdrop-blur-xl shadow-2xl overflow-hidden"><div className="px-4 py-3 border-b border-white/10 flex items-center gap-3"><div className={`w-2.5 h-2.5 rounded-full ${status==='listening'?'bg-blue-400 animate-pulse':status==='speaking'?'bg-emerald-400 animate-pulse':status==='thinking'?'bg-amber-400 animate-pulse':'bg-slate-500'}`}></div><div className="flex-1"><div className="text-xs font-semibold text-white">VIA</div><div className="text-[10px] text-slate-500">Visual Intelligence Assistant · {label}</div></div><button onClick={close} className="text-slate-500 hover:text-white" aria-label="Close VIA"><i className="icon-x text-sm"></i></button></div><div className="max-h-52 overflow-y-auto p-4 space-y-2">{transcript.length?transcript.slice(-6).map((x,i)=><div key={i} className={`text-[11px] leading-relaxed ${x.role==='user'?'text-slate-400':'text-slate-200'}`}><b>{x.role==='user'?'You':'VIA'}:</b> {x.text}</div>):<div className="text-[11px] text-slate-500">Ask VIA about schools, staffing, health, capacity, constituencies, risk, or what KEDIS should investigate next.</div>}{error&&<div className="text-[10px] text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg p-2">{error}</div>}</div></div>}
    <button onClick={status==='idle'?start:close} aria-label={status==='idle'?'Talk to VIA':'Stop VIA'} title={status==='idle'?'Talk to VIA':'Stop VIA'} className={`fixed bottom-5 right-5 z-[3001] w-14 h-14 rounded-full border shadow-2xl flex items-center justify-center transition-all ${status==='idle'?'bg-slate-950/90 border-blue-400/30 text-blue-300 hover:scale-105 hover:border-blue-300/60':'bg-blue-500 border-blue-300 text-white scale-105'}`}><span className={`absolute inset-0 rounded-full border border-blue-400/20 ${status!=='idle'?'animate-ping':''}`}></span><span className="text-[11px] font-bold tracking-[0.18em]">VIA</span></button>
  </>;
}
