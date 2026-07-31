/* Godseye voice operations copilot.
 * Click-to-talk Gemini Live session with local tool calls against the already-loaded
 * Godseye dataset and map controller. No permanent Gemini key is sent to the browser.
 */
const { useEffect, useRef, useState, useCallback, useMemo } = React;

const GODSEYE_LIVE_MODEL = 'gemini-3.1-flash-live-preview';
const LIVE_WS = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained';
const INPUT_RATE = 16000;
const OUTPUT_RATE = 24000;

function b64FromBytes(bytes) {
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) binary += String.fromCharCode(...bytes.subarray(i, i + step));
  return btoa(binary);
}

function bytesFromB64(value) {
  const binary = atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function downsampleFloat32(input, inputRate, outputRate) {
  if (inputRate === outputRate) return input;
  const ratio = inputRate / outputRate;
  const newLength = Math.round(input.length / ratio);
  const result = new Int16Array(newLength);
  let offset = 0;
  for (let i = 0; i < newLength; i++) {
    const next = Math.min(input.length, Math.round((i + 1) * ratio));
    let sum = 0, count = 0;
    while (offset < next) { sum += input[offset++]; count++; }
    const sample = count ? sum / count : 0;
    result[i] = Math.max(-1, Math.min(1, sample)) * 0x7fff;
  }
  return result;
}

const TOOL_DECLARATIONS = [
  { name: 'get_dashboard_summary', description: 'Get current Godseye operational totals and health distribution.', parameters: { type:'OBJECT', properties:{} } },
  { name: 'get_map_state', description: 'Read the current map center, zoom, pitch, bearing and visualization mode.', parameters: { type:'OBJECT', properties:{} } },
  { name: 'find_priority_schools', description: 'Find schools that deserve attention using health score, student/teacher pressure, or a constituency.', parameters: { type:'OBJECT', properties: { constituency:{type:'STRING'}, health:{type:'STRING'}, limit:{type:'INTEGER'}, sort:{type:'STRING'} } } },
  { name: 'compare_constituencies', description: 'Compare school counts, health, students, teachers and ratios across constituencies.', parameters: { type:'OBJECT', properties: { first:{type:'STRING'}, second:{type:'STRING'} }, required:['first','second'] } },
  { name: 'focus_constituency', description: 'Move the 3D map camera to a constituency. Use this proactively when the conversation is about a geographic area.', parameters: { type:'OBJECT', properties: { constituency:{type:'STRING'} }, required:['constituency'] } },
  { name: 'zoom_map', description: 'Zoom the map by a relative amount. Positive zooms in, negative zooms out.', parameters: { type:'OBJECT', properties: { delta:{type:'NUMBER'} }, required:['delta'] } },
  { name: 'set_map_mode', description: 'Change the 3D data visualization mode. health shows status, risk shows low-score risk as tall columns, capacity shows student/teacher pressure.', parameters: { type:'OBJECT', properties: { mode:{type:'STRING'} }, required:['mode'] } },
  { name: 'highlight_schools', description: 'Highlight specific schools on the map by their IDs.', parameters: { type:'OBJECT', properties: { ids:{type:'ARRAY', items:{type:'STRING'}} }, required:['ids'] } },
  { name: 'select_school', description: 'Open and focus a specific school in Godseye.', parameters: { type:'OBJECT', properties: { school_id:{type:'STRING'} }, required:['school_id'] } },
  { name: 'open_view', description: 'Navigate Godseye to a dashboard view.', parameters: { type:'OBJECT', properties: { view:{type:'STRING'} }, required:['view'] } },
];

function safeNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function buildSummary(schools, constituencies) {
  const total = schools.length;
  const students = schools.reduce((a,s) => a + safeNumber(s.capacity?.students), 0);
  const teachers = schools.reduce((a,s) => a + safeNumber(s.capacity?.teachers), 0);
  const health = {
    good: schools.filter(s => s.health === 'good').length,
    warning: schools.filter(s => s.health === 'warning').length,
    critical: schools.filter(s => s.health === 'critical').length,
  };
  const avgScore = total ? Math.round(schools.reduce((a,s) => a + safeNumber(s.score), 0) / total) : 0;
  return { totalSchools: total, totalStudents: students, totalTeachers: teachers, studentTeacherRatio: teachers ? Number((students/teachers).toFixed(1)) : null, averageScore: avgScore, health, constituencies: constituencies.length };
}

function makeTools({ schools, constituencies, currentView, onNavigate }) {
  const statsFor = name => {
    const c = constituencies.find(x => String(x.id).toLowerCase() === String(name).toLowerCase() || String(x.name).toLowerCase() === String(name).toLowerCase());
    if (!c) return null;
    const rows = schools.filter(s => s.constituency === c.id);
    const students = rows.reduce((a,s) => a + safeNumber(s.capacity?.students), 0);
    const teachers = rows.reduce((a,s) => a + safeNumber(s.capacity?.teachers), 0);
    return {
      id:c.id, name:c.name, schools:rows.length, students, teachers,
      ratio: teachers ? Number((students/teachers).toFixed(1)) : null,
      averageScore: rows.length ? Math.round(rows.reduce((a,s)=>a+safeNumber(s.score),0)/rows.length) : 0,
      good:rows.filter(s=>s.health==='good').length,
      warning:rows.filter(s=>s.health==='warning').length,
      critical:rows.filter(s=>s.health==='critical').length
    };
  };

  return {
    get_dashboard_summary: () => buildSummary(schools, constituencies),
    get_map_state: () => window.godseyeMapController?.getState?.() || { unavailable:true },
    find_priority_schools: ({ constituency, health, limit = 8, sort = 'score' } = {}) => {
      let rows = schools.slice();
      if (constituency) {
        const c = constituencies.find(x => String(x.id).toLowerCase() === String(constituency).toLowerCase() || String(x.name).toLowerCase() === String(constituency).toLowerCase());
        if (c) rows = rows.filter(s => s.constituency === c.id);
      }
      if (health && ['good','warning','critical'].includes(String(health).toLowerCase())) rows = rows.filter(s => s.health === String(health).toLowerCase());
      rows.sort((a,b) => {
        if (sort === 'students') return safeNumber(b.capacity?.students) - safeNumber(a.capacity?.students);
        if (sort === 'ratio') return safeNumber(b.capacity?.ratio) - safeNumber(a.capacity?.ratio);
        return safeNumber(a.score) - safeNumber(b.score);
      });
      return rows.slice(0, Math.max(1, Math.min(20, safeNumber(limit, 8)))).map(s => ({ id:String(s.id), name:s.name, constituency:s.constituency, health:s.health, score:s.score, students:s.capacity?.students || 0, teachers:s.capacity?.teachers || 0, ratio:s.capacity?.ratio || null }));
    },
    compare_constituencies: ({ first, second }) => ({ first:statsFor(first), second:statsFor(second) }),
    focus_constituency: ({ constituency }) => window.godseyeMapController?.focusConstituency?.(constituency) || {ok:false, reason:'3D map controller unavailable'},
    zoom_map: ({ delta }) => window.godseyeMapController?.zoom?.(delta) || {ok:false},
    set_map_mode: ({ mode }) => window.godseyeMapController?.setMode?.(mode) || {ok:false},
    highlight_schools: ({ ids }) => window.godseyeMapController?.highlightSchools?.(ids) || {ok:false},
    select_school: ({ school_id }) => window.godseyeMapController?.selectSchool?.(school_id) || {ok:false},
    open_view: ({ view }) => {
      const allowed = ['spatial_view','directory','analytics','human_resources','crm','inspections','reports','alerts','user_management'];
      const next = allowed.includes(view) ? view : 'spatial_view';
      onNavigate(next);
      return { ok:true, view:next, previousView:currentView };
    },
  };
}

function GodseyeVoice({ schools = [], constituencies = [], currentView = 'spatial_view', onNavigate = () => {} }) {
  const [state, setState] = useState('idle');
  const [error, setError] = useState('');
  const [transcript, setTranscript] = useState([]);
  const [open, setOpen] = useState(false);
  const wsRef = useRef(null);
  const mediaRef = useRef(null);
  const inputCtxRef = useRef(null);
  const processorRef = useRef(null);
  const outputCtxRef = useRef(null);
  const playCursorRef = useRef(0);
  const activeSourcesRef = useRef(new Set());

  const summary = useMemo(() => buildSummary(schools, constituencies), [schools, constituencies]);

  const stopPlayback = useCallback(() => {
    activeSourcesRef.current.forEach(source => { try { source.stop(); } catch (_) {} });
    activeSourcesRef.current.clear();
    if (outputCtxRef.current) playCursorRef.current = outputCtxRef.current.currentTime;
  }, []);

  const closeSession = useCallback(() => {
    try { processorRef.current?.disconnect(); } catch (_) {}
    try { mediaRef.current?.getTracks?.().forEach(t => t.stop()); } catch (_) {}
    try { inputCtxRef.current?.close(); } catch (_) {}
    try { wsRef.current?.close(); } catch (_) {}
    processorRef.current = null; mediaRef.current = null; inputCtxRef.current = null; wsRef.current = null;
    stopPlayback();
    setState('idle');
  }, [stopPlayback]);

  useEffect(() => () => closeSession(), [closeSession]);

  const playPCM = useCallback((base64) => {
    if (!base64) return;
    const bytes = bytesFromB64(base64);
    const samples = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
    const ctx = outputCtxRef.current || new AudioContext({ sampleRate: OUTPUT_RATE });
    outputCtxRef.current = ctx;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const buffer = ctx.createBuffer(1, samples.length, OUTPUT_RATE);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) channel[i] = samples[i] / 32768;
    const source = ctx.createBufferSource();
    source.buffer = buffer; source.connect(ctx.destination);
    const start = Math.max(ctx.currentTime + 0.01, playCursorRef.current || ctx.currentTime + 0.01);
    source.start(start);
    playCursorRef.current = start + buffer.duration;
    activeSourcesRef.current.add(source);
    source.onended = () => activeSourcesRef.current.delete(source);
  }, []);

  const executeTool = useCallback((name, args) => {
    const tools = makeTools({ schools, constituencies, currentView, onNavigate });
    try {
      if (!tools[name]) return { ok:false, error:`Unknown tool ${name}` };
      return tools[name](args || {});
    } catch (e) {
      console.error('[Godseye AI tool]', name, e);
      return { ok:false, error:e.message };
    }
  }, [schools, constituencies, currentView, onNavigate]);

  const startSession = useCallback(async () => {
    if (state !== 'idle') return;
    setError(''); setOpen(true); setState('connecting');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Microphone access is not available in this browser.');
      const tokenResponse = await fetch('/api/gemini-token', { method:'POST', credentials:'same-origin', headers:{'Content-Type':'application/json'} });
      const tokenBody = await tokenResponse.json();
      if (!tokenResponse.ok) throw new Error(tokenBody.error || 'Could not start voice session.');

      const ws = new WebSocket(`${LIVE_WS}?access_token=${encodeURIComponent(tokenBody.token)}`);
      wsRef.current = ws;

      ws.onopen = async () => {
        const system = `You are Godseye AI, the voice operations analyst inside the Godseye/KEDIS education management application.\nCurrent dashboard view: ${currentView}.\nCurrent summary: ${JSON.stringify(summary)}.\nYou have tools to query live loaded operational data and manipulate the 3D map and dashboard. Never invent figures. Use tools for current numbers, rankings, comparisons, and school details.\nYou are proactive but not reckless: when discussing a geographic area, you may automatically focus or zoom the 3D map to make the discussion visually useful, and briefly explain why you moved it. When a visualization would clarify an answer, change the map mode (health, risk, or capacity) yourself. Recommendations must be grounded in the available data and clearly framed as recommendations, not facts.\nKeep spoken answers concise and operational. If the user asks a follow-up, preserve context. The user can interrupt you.\n`;
        ws.send(JSON.stringify({
          setup: {
            model: `models/${GODSEYE_LIVE_MODEL}`,
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
              thinkingConfig: { thinkingLevel: 'low' },
            },
            systemInstruction: { parts: [{ text: system }] },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
            realtimeInputConfig: { automaticActivityDetection: { disabled: false } },
          }
        }));

        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio:{ channelCount:1, echoCancellation:true, noiseSuppression:true, autoGainControl:true } });
          mediaRef.current = stream;
          const ctx = new AudioContext();
          inputCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const processor = ctx.createScriptProcessor(4096, 1, 1);
          processorRef.current = processor;
          processor.onaudioprocess = e => {
            if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
            const input = e.inputBuffer.getChannelData(0);
            const pcm = downsampleFloat32(input, ctx.sampleRate, INPUT_RATE);
            if (!pcm.length) return;
            wsRef.current.send(JSON.stringify({ realtimeInput:{ audio:{ data:b64FromBytes(new Uint8Array(pcm.buffer)), mimeType:'audio/pcm;rate=16000' } } }));
          };
          source.connect(processor);
          processor.connect(ctx.destination);
          setState('listening');
        } catch (micError) {
          ws.close();
          throw micError;
        }
      };

      ws.onmessage = event => {
        let message;
        try { message = JSON.parse(event.data); } catch (_) { return; }
        const content = message.serverContent;
        if (content?.interrupted) { stopPlayback(); setState('listening'); }
        if (content?.inputTranscription?.text) {
          const text = content.inputTranscription.text;
          setTranscript(t => [...t.slice(-5), { role:'user', text }]);
        }
        if (content?.outputTranscription?.text) {
          const text = content.outputTranscription.text;
          setTranscript(t => [...t.slice(-5), { role:'ai', text }]);
          setState('speaking');
        }
        if (content?.modelTurn?.parts) {
          for (const part of content.modelTurn.parts) if (part.inlineData?.data) playPCM(part.inlineData.data);
        }
        if (message.toolCall?.functionCalls) {
          const functionResponses = message.toolCall.functionCalls.map(call => ({
            id:call.id, name:call.name, response:{ result:executeTool(call.name, call.args || {}) }
          }));
          wsRef.current?.send(JSON.stringify({ toolResponse:{ functionResponses } }));
          setState('thinking');
        }
        if (content?.turnComplete) setState('listening');
      };
      ws.onerror = () => { setError('Gemini voice connection failed. Check the Gemini API key and browser microphone permission.'); setState('error'); };
      ws.onclose = event => { if (state !== 'idle') setState('idle'); if (event.code !== 1000 && !error) setError('Voice session ended.'); };
    } catch (e) {
      console.error('[Godseye Voice]', e);
      setError(e.message || 'Unable to start voice mode.');
      closeSession();
    }
  }, [state, currentView, summary, executeTool, playPCM, stopPlayback, closeSession, error]);

  const stateLabel = { idle:'Ask Godseye', connecting:'Connecting…', listening:'Listening', thinking:'Analyzing', speaking:'Speaking', error:'Voice error' }[state] || 'Ask Godseye';

  return (
    <>
      {open && state !== 'idle' && <div className="fixed bottom-24 right-4 z-[3000] w-[min(360px,calc(100vw-2rem))] bg-slate-950/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 flex items-center gap-3">
          <div className={`w-2.5 h-2.5 rounded-full ${state==='listening'?'bg-blue-400 animate-pulse':state==='speaking'?'bg-emerald-400 animate-pulse':state==='thinking'?'bg-amber-400 animate-pulse':'bg-slate-500'}`}></div>
          <div className="flex-1"><div className="text-xs font-semibold text-white">Godseye AI</div><div className="text-[10px] text-slate-500">{stateLabel}</div></div>
          <button onClick={closeSession} className="text-slate-500 hover:text-white"><i className="icon-x text-sm"></i></button>
        </div>
        <div className="max-h-44 overflow-y-auto px-4 py-3 space-y-2">
          {transcript.length === 0 ? <div className="text-[11px] text-slate-500 leading-relaxed">Ask about schools, constituencies, risk, capacity, teacher pressure, trends, or what the map is showing. Godseye can move the map while it explains.</div> : transcript.slice(-6).map((item,i) => <div key={i} className={`text-[11px] leading-relaxed ${item.role==='user'?'text-slate-400':'text-slate-200'}`}><span className="font-semibold mr-1">{item.role==='user'?'You':'Godseye'}:</span>{item.text}</div>)}
          {error && <div className="text-[10px] text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg px-2.5 py-2">{error}</div>}
        </div>
      </div>}
      <button
        onClick={state === 'idle' ? startSession : closeSession}
        title={state === 'idle' ? 'Talk to Godseye AI' : 'Stop voice mode'}
        aria-label={state === 'idle' ? 'Talk to Godseye AI' : 'Stop voice mode'}
        className={`fixed bottom-5 right-5 z-[3001] w-14 h-14 rounded-full border shadow-2xl flex items-center justify-center transition-all ${state==='idle' ? 'bg-slate-950/90 border-blue-400/30 text-blue-300 hover:scale-105 hover:border-blue-300/60' : 'bg-blue-500 border-blue-300 text-white scale-105'}`}
      >
        <span className={`absolute inset-0 rounded-full border border-blue-400/20 ${state !== 'idle' ? 'animate-ping' : ''}`}></span>
        <i className={state === 'idle' ? 'icon-mic text-xl' : 'icon-square text-base'}></i>
      </button>
    </>
  );
}
