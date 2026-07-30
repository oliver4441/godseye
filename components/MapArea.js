const { useEffect, useRef, useState, useCallback } = React;

const HEALTH_COLORS = {
  good: { color: '#10B981', glow: '#10B98188' },
  warning: { color: '#F59E0B', glow: '#F59E0B88' },
  critical: { color: '#DC2626', glow: '#DC262688' }
};

const CONSTITUENCY_COLORS = {
  ainamoi: { fill: 'rgba(59,130,246,0.08)', border: '#3B82F6', accent: '#3B82F6' },
  soin: { fill: 'rgba(16,185,129,0.08)', border: '#10B981', accent: '#10B981' },
  bureti: { fill: 'rgba(212,168,83,0.08)', border: '#D4A853', accent: '#D4A853' },
  belgut: { fill: 'rgba(139,92,246,0.08)', border: '#8B5CF6', accent: '#8B5CF6' },
};

function MapArea({ schools = [], constituencies = [], onSelectSchool }) {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const markersLayer = useRef(null);
  const boundsLayer = useRef(null);
  const labelsLayer = useRef(null);
  const [filterConst, setFilterConst] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const containerRef = useRef(null);

  const constituencyOptions = [...new Set(schools.map(s => s.constituency).filter(Boolean))].sort();

  // Init map
  useEffect(() => {
    if (mapInstance.current) return;

    const map = L.map(mapRef.current, {
      center: [-0.38, 35.2],
      zoom: 10,
      zoomControl: true,
      attributionControl: false,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 18,
    }).addTo(map);

    boundsLayer.current = L.layerGroup().addTo(map);
    markersLayer.current = L.layerGroup().addTo(map);
    labelsLayer.current = L.layerGroup().addTo(map);

    mapInstance.current = map;
    return () => { map.remove(); mapInstance.current = null; };
  }, []);

  // Invalidate size on fullscreen change
  useEffect(() => {
    const map = mapInstance.current;
    if (!map) return;
    setTimeout(() => map.invalidateSize(), 300);
  }, [fullscreen]);

  // Draw constituencies + markers
  useEffect(() => {
    const map = mapInstance.current;
    if (!map || !schools.length) return;

    boundsLayer.current.clearLayers();
    markersLayer.current.clearLayers();
    labelsLayer.current.clearLayers();

    const filtered = filterConst
      ? schools.filter(s => s.constituency?.toLowerCase() === filterConst.toLowerCase())
      : schools;

    // Constituency boundaries
    (constituencies.length ? constituencies : []).forEach(c => {
      const [swLat, swLng] = c.bounds[0];
      const [neLat, neLng] = c.bounds[1];
      const cc = CONSTITUENCY_COLORS[c.id] || { fill: 'rgba(255,255,255,0.03)', border: 'rgba(255,255,255,0.15)', accent: '#fff' };
      const isActive = !filterConst || c.id.toLowerCase() === filterConst.toLowerCase();

      const rect = L.rectangle([[swLat, swLng], [neLat, neLng]], {
        color: cc.border,
        weight: isActive ? 1.5 : 0.5,
        fill: true,
        fillColor: cc.fill,
        fillOpacity: isActive ? 1 : 0.3,
        dashArray: isActive ? '' : '4,6',
        interactive: false,
      });
      rect.bindTooltip(`<div style="color:#fff;font-size:11px;font-weight:500">${c.name} Constituency</div>`, {
        sticky: true, className: 'bg-gray-900/90 border-none text-xs px-2 py-1 rounded'
      });
      boundsLayer.current.addLayer(rect);

      // Constituency label
      const centroidLat = (swLat + neLat) / 2;
      const centroidLng = (swLng + neLng) / 2;
      const count = schools.filter(s => s.constituency?.toLowerCase() === c.id.toLowerCase()).length;
      const goodCount = schools.filter(s => s.constituency?.toLowerCase() === c.id.toLowerCase() && s.health === 'good').length;
      const critCount = schools.filter(s => s.constituency?.toLowerCase() === c.id.toLowerCase() && s.health === 'critical').length;

      const labelIcon = L.divIcon({
        className: '',
        html: `<div style="background:rgba(15,23,42,0.88);border:1px solid ${cc.accent}44;border-radius:8px;padding:4px 10px;font-size:11px;color:#fff;font-weight:600;white-space:nowrap;backdrop-filter:blur(6px);box-shadow:0 2px 10px rgba(0,0,0,0.4);display:flex;align-items:center;gap:6px;">
          <span>${count} schools</span>
          <span style="font-size:9px;color:#94a3b8;font-weight:400;">${goodCount}G ${critCount}C</span>
        </div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      L.marker([centroidLat, centroidLng], { icon: labelIcon, interactive: false }).addTo(labelsLayer.current);
    });

    // School markers (filtered)
    filtered.forEach(s => {
      const hc = HEALTH_COLORS[s.health] || HEALTH_COLORS.warning;
      const icon = L.divIcon({
        className: '',
        html: `<div style="width:12px;height:12px;border-radius:50%;background:${hc.color};border:2px solid rgba(255,255,255,0.6);box-shadow:0 0 10px ${hc.glow}, 0 2px 4px rgba(0,0,0,0.3);transition:transform 0.15s;"></div>`,
        iconSize: [12, 12],
        iconAnchor: [6, 6],
      });
      const marker = L.marker([s.lat, s.lng], { icon }).addTo(markersLayer.current);
      marker.bindPopup(`
        <div style="min-width:180px;">
          <div style="font-weight:600;color:#fff;font-size:13px;margin-bottom:4px;">${s.name}</div>
          <div style="color:#94a3b8;font-size:11px;display:flex;align-items:center;gap:4px;margin-bottom:2px;">
            <span style="color:${hc.color};">●</span> ${(s.health || '').toUpperCase()} (${s.score || 0}%)
          </div>
          <div style="color:#64748b;font-size:10px;">${s.phase || ''} · ${s.capacity?.students || 0} students</div>
          <div style="color:#64748b;font-size:10px;">${s.constituency || ''} Constituency</div>
          <div style="margin-top:6px;padding-top:6px;border-top:1px solid rgba(255,255,255,0.06);font-size:10px;color:#3B82F6;cursor:pointer;" onclick="window.dispatchEvent(new CustomEvent('kedis-select-school', {detail:{id:'${s.id}'}}))">
            View details →
          </div>
        </div>
      `, { closeButton: true, className: '', maxWidth: 280 });
      marker.on('click', () => onSelectSchool(s));
    });
  }, [schools, constituencies, filterConst, onSelectSchool]);

  const flyToSchool = useCallback(() => {
    const q = prompt('Search school name:');
    if (!q) return;
    const match = schools.find(s => s.name.toLowerCase().includes(q.toLowerCase()));
    if (!match) { alert('School not found'); return; }
    mapInstance.current?.flyTo([match.lat, match.lng], 14, { duration: 1 });
    onSelectSchool(match);
  }, [schools, onSelectSchool]);    return (
    <div ref={containerRef} className={`flex-1 relative rounded-xl overflow-hidden transition-all duration-300 ${fullscreen ? 'fixed inset-0 z-50 rounded-none' : ''}`}>
      <div ref={mapRef} className="absolute inset-0"></div>

      {/* Controls overlay */}
      <div className="absolute top-3 left-3 z-[1000] flex flex-col gap-2">
        <button onClick={() => setFullscreen(f => !f)}
          className="w-8 h-8 bg-surface-base/90 backdrop-blur-md border border-surface-border-medium rounded-lg flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover transition-all shadow-elevation-md"
          title={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}>
          <i className={`text-sm ${fullscreen ? 'icon-minimize-2' : 'icon-maximize-2'}`}></i>
        </button>
        <button onClick={flyToSchool}
          className="w-8 h-8 bg-surface-base/90 backdrop-blur-md border border-surface-border-medium rounded-lg flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover transition-all shadow-elevation-md"
          title="Search school">
          <i className="icon-search text-sm"></i>
        </button>
      </div>

      {/* Legend */}
      <div className="absolute bottom-3 left-3 z-[1000] glass-panel px-3 py-2 flex items-center gap-3">
        {[
          { label: 'Good', color: '#10B981' },
          { label: 'Fair', color: '#F59E0B' },
          { label: 'Critical', color: '#DC2626' },
        ].map(l => (
          <div key={l.label} className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full" style={{ background: l.color, boxShadow: `0 0 6px ${l.color}66` }}></div>
            <span className="text-[10px] text-text-secondary font-medium">{l.label}</span>
          </div>
        ))}
      </div>

      {/* Constituency filter */}
      <div className="absolute top-3 right-3 z-[1000]">
        <select value={filterConst} onChange={e => setFilterConst(e.target.value)}
          className="bg-surface-base/90 backdrop-blur-md border border-surface-border-medium rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-brand-blue/40 appearance-none cursor-pointer min-w-[140px] shadow-elevation-md">
          <option value="">All Constituencies</option>
          {constituencyOptions.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        {filterConst && (
          <button onClick={() => setFilterConst('')}
            className="absolute right-7 top-1/2 -translate-y-1/2 text-text-tertiary hover:text-text-primary">
            <i className="icon-x text-xs"></i>
          </button>
        )}
      </div>

      {/* Fullscreen close */}
      {fullscreen && (
        <button onClick={() => setFullscreen(false)}
          className="absolute top-3 right-16 z-[1000] w-8 h-8 bg-status-critical-bg backdrop-blur-md border border-status-critical-border rounded-lg flex items-center justify-center text-status-critical hover:bg-status-critical/20 transition-all shadow-elevation-md">
          <i className="icon-x text-sm"></i>
        </button>
      )}
    </div>
  );
}
