const { useEffect, useRef, useState } = React;

const healthColors = {
  good: { color: '#22C55E', glow: '#22C55E88' },
  warning: { color: '#F59E0B', glow: '#F59E0B88' },
  critical: { color: '#EF4444', glow: '#EF444488' }
};

const constituencyFillColors = {
  ainamoi: 'rgba(59,130,246,0.08)',
  soin: 'rgba(16,185,129,0.08)',
  bureti: 'rgba(245,158,11,0.08)',
  Belgut: 'rgba(139,92,246,0.08)',
  belgut: 'rgba(139,92,246,0.08)',
};

const constituencyBorderColors = {
  ainamoi: '#3B82F6',
  soin: '#10B981',
  bureti: '#F59E0B',
  Belgut: '#8B5CF6',
  belgut: '#8B5CF6',
};

const constituencyColor = {
  ainamoi: '#3B82F6',
  soin: '#10B981',
  bureti: '#F59E0B',
  belgut: '#8B5CF6',
  Belgut: '#8B5CF6',
};

function MapArea({ schools = [], constituencies = [], onSelectSchool }) {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const markersLayer = useRef(null);
  const boundsLayer = useRef(null);
  const labelsLayer = useRef(null);
  const [filterConstituency, setFilterConstituency] = useState('');

  // Derive unique constituencies from school data
  const constituencyOptions = [...new Set(schools.map(s => s.constituency).filter(Boolean))].sort();

  // Init map once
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

  // Draw constituencies and markers
  useEffect(() => {
    const map = mapInstance.current;
    if (!map || !schools.length) return;

    if (boundsLayer.current) boundsLayer.current.clearLayers();
    if (markersLayer.current) markersLayer.current.clearLayers();
    if (labelsLayer.current) labelsLayer.current.clearLayers();

    // Filter schools by selected constituency
    const filtered = filterConstituency
      ? schools.filter(s => s.constituency === filterConstituency)
      : schools;

    // Draw constituency boundaries
    (constituencies.length ? constituencies : []).forEach(c => {
      const [swLat, swLng] = c.bounds[0];
      const [neLat, neLng] = c.bounds[1];
      const fill = constituencyFillColors[c.id] || 'rgba(255,255,255,0.05)';
      const border = constituencyBorderColors[c.id] || 'rgba(255,255,255,0.2)';

      // Highlight selected constituency
      const isActive = !filterConstituency || c.id.toLowerCase() === filterConstituency.toLowerCase();
      const opacity = filterConstituency && !isActive ? 0.2 : 0.6;

      const rect = L.rectangle([[swLat, swLng], [neLat, neLng]], {
        color: border,
        weight: isActive ? 1.5 : 0.5,
        fill: true,
        fillColor: fill,
        fillOpacity: opacity,
        dashArray: isActive ? '' : '4, 6',
        interactive: false,
      });
      rect.bindTooltip(`<b style="color:#fff;font-size:11px">${c.name} Constituency</b>`, {
        sticky: true, className: 'bg-gray-900/90 border-none text-xs px-2 py-1 rounded'
      });
      boundsLayer.current.addLayer(rect);

      // School count label at centre
      const centroidLat = (swLat + neLat) / 2;
      const centroidLng = (swLng + neLng) / 2;
      const count = schools.filter(s => s.constituency?.toLowerCase() === c.id.toLowerCase()).length;
      const color = constituencyColor[c.id] || '#fff';

      const labelIcon = L.divIcon({
        className: '',
        html: `<div style="
          background:rgba(15,23,42,0.85);border:1px solid ${color}44;border-radius:8px;
          padding:4px 10px;font-size:11px;color:#fff;font-weight:600;white-space:nowrap;
          backdrop-filter:blur(4px);box-shadow:0 2px 8px rgba(0,0,0,0.3);
        ">${count} schools</div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      L.marker([centroidLat, centroidLng], { icon: labelIcon, interactive: false }).addTo(labelsLayer.current);
    });

    // Draw school markers (filtered)
    filtered.forEach(s => {
      const hc = healthColors[s.health] || healthColors.warning;
      const icon = L.divIcon({
        className: '',
        html: `<div style="width:14px;height:14px;border-radius:50%;background:${hc.color};border:2px solid rgba(255,255,255,0.5);box-shadow:0 0 12px ${hc.glow};"></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      });
      const marker = L.marker([s.lat, s.lng], { icon }).addTo(markersLayer.current);
      marker.bindPopup(`
        <b style="color:#fff">${s.name}</b><br/>
        <span style="color:#94a3b8;font-size:11px">${s.phase} · ${s.capacity?.students || 0} students</span><br/>
        <span style="color:${hc.color};font-size:11px">● ${s.health.toUpperCase()} (${s.score}%)</span>
      `);
      marker.on('click', () => onSelectSchool(s));
    });
  }, [schools, constituencies, filterConstituency]);

  return (
    <div className="flex-1 relative">
      <div ref={mapRef} className="absolute inset-0 rounded-xl"></div>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 z-[1000] glass-panel px-3 py-2 flex items-center gap-3">
        {[
          { label: 'Good', color: '#22C55E' },
          { label: 'Fair', color: '#F59E0B' },
          { label: 'Critical', color: '#EF4444' },
        ].map(l => (
          <div key={l.label} className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: l.color }}></div>
            <span className="text-[10px] text-gray-400">{l.label}</span>
          </div>
        ))}
      </div>

      {/* Constituency filter */}
      <div className="absolute top-4 right-4 z-[1000]">
        <select
          value={filterConstituency}
          onChange={e => setFilterConstituency(e.target.value)}
          className="bg-[#0F172A]/90 backdrop-blur-md border border-gray-700/50 rounded-lg px-3 py-2 text-xs text-gray-300 focus:outline-none focus:border-blue-500/40 appearance-none cursor-pointer min-w-[150px]"
        >
          <option value="">All Constituencies</option>
          {constituencyOptions.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        {filterConstituency && (
          <button
            onClick={() => setFilterConstituency('')}
            className="absolute right-8 top-1/2 -translate-y-1/2 icon-x text-gray-500 hover:text-white text-xs"
          ></button>
        )}
      </div>
    </div>
  );
}
