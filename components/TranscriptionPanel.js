/* KEDIS Transcription Panel — live VIA speech-to-text display */
const { useState, useEffect, useRef, useCallback } = React;

function TranscriptionPanel() {
  const [transcript, setTranscript] = useState([]);
  const [viaStatus, setViaStatus] = useState('idle');
  const [expanded, setExpanded] = useState(true);
  const scrollRef = useRef(null);

  // Listen for VIA transcription events
  useEffect(() => {
    const handleTranscript = (e) => {
      const { role, text } = e.detail || {};
      if (text) {
        setTranscript(prev => [...prev.slice(-15), { role, text, time: Date.now() }]);
      }
    };
    const handleStatus = (e) => {
      const status = e.detail?.status;
      if (status) setViaStatus(status);
    };

    window.addEventListener('kedis-via-transcript', handleTranscript);
    window.addEventListener('kedis-via-status', handleStatus);
    return () => {
      window.removeEventListener('kedis-via-transcript', handleTranscript);
      window.removeEventListener('kedis-via-status', handleStatus);
    };
  }, []);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcript]);

  const statusConfig = {
    idle: { color: 'bg-slate-500', label: 'Standby', textColor: 'text-slate-500' },
    connecting: { color: 'bg-amber-400 animate-pulse', label: 'Connecting', textColor: 'text-amber-300' },
    listening: { color: 'bg-blue-400 animate-pulse', label: 'Listening', textColor: 'text-blue-300' },
    thinking: { color: 'bg-amber-400 animate-pulse', label: 'Analyzing', textColor: 'text-amber-300' },
    speaking: { color: 'bg-emerald-400 animate-pulse', label: 'Speaking', textColor: 'text-emerald-300' },
    error: { color: 'bg-red-400', label: 'Error', textColor: 'text-red-300' },
  };

  const st = statusConfig[viaStatus] || statusConfig.idle;

  const formatTime = (ts) => {
    const d = new Date(ts);
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  };

  return (
    <div className="hidden sm:block fixed right-3 sm:right-4 z-[50] w-[260px] sm:w-[280px] pointer-events-auto"
         style={{ bottom: '90px' }}>
      <div className="bg-slate-950/75 backdrop-blur-2xl border border-white/[0.08] rounded-2xl shadow-2xl overflow-hidden transition-all duration-300"
           style={{ boxShadow: '0 8px 32px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.02)' }}>

        {/* Header */}
        <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-white/[0.06]">
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${st.color}`}></div>
            <span className="text-[9px] font-bold tracking-[0.18em] text-slate-400 uppercase">VIA Transcription</span>
          </div>
          <div className="flex items-center gap-2">
            <span className={`text-[8px] font-semibold ${st.textColor}`}>{st.label}</span>
            <button
              onClick={() => setExpanded(e => !e)}
              className="w-5 h-5 rounded-md flex items-center justify-center text-slate-500 hover:text-white hover:bg-white/5 transition-all"
              aria-label={expanded ? 'Collapse transcription' : 'Expand transcription'}
            >
              <i className={`text-[10px] transition-transform duration-200 ${expanded ? '' : 'rotate-180'}`}>icon-chevron-down</i>
            </button>
          </div>
        </div>

        {expanded && (
          <div ref={scrollRef} className="max-h-[200px] overflow-y-auto p-3 space-y-2 scrollbar-thin">
            {transcript.length === 0 ? (
              <div className="py-4 text-center">
                <div className="w-10 h-10 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mx-auto mb-2">
                  <i className="icon-mic text-sm text-blue-400"></i>
                </div>
                <div className="text-[10px] text-slate-500 leading-relaxed">
                  Activate VIA to start<br />live transcription
                </div>
              </div>
            ) : (
              transcript.map((t, i) => (
                <div key={i} className="animate-fade-in" style={{ animationDelay: `${i * 20}ms` }}>
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className={`text-[8px] font-bold uppercase tracking-wider ${
                      t.role === 'user' ? 'text-slate-500' : 'text-blue-400'
                    }`}>
                      {t.role === 'user' ? 'You' : 'VIA'}
                    </span>
                    <span className="text-[7px] text-slate-700 font-mono">{formatTime(t.time)}</span>
                  </div>
                  <div className={`text-[11px] leading-relaxed pl-0 ${
                    t.role === 'user' ? 'text-slate-400' : 'text-slate-200'
                  }`}>
                    {t.text}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

window.TranscriptionPanel = TranscriptionPanel;
