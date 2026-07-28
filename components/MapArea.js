const { useEffect, useRef } = React;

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

function MapArea({ schools = [], constituencies = [], onSelectSchool }) {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const markersLayer = useRef(null);
  const boundsLayer = useRef(null);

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

    mapInstance.current = map;
    return () => { map.remove(); mapInstance.current = null; };
  }, []);

  // Draw constituency boundaries & markers when data changes
  useEffect(() => {
    const map = mapInstance.current;
    if (!map || !schools.length || !constituencies.length) return;

    // Clear previous layers
    if (boundsLayer.current) boundsLayer.current.clearLayers();
    if (markersLayer.current) markersLayer.current.clearLayers();

    // Draw constituency boundaries
    constituencies.forEach(c => {
      const [swLat, swLng] = c.bounds[0];
      const [neLat, neLng] = c.bounds[1];
      const fill = constituencyFillColors[c.id] || 'rgba(255,255,255,0.05)';
      const border = constituencyBorderColors[c.id] || 'rgba(255,255,255,0.2)';

      const rect = L.rectangle([[swLat, swLng], [neLat, neLng]], {
        color: border,
        weight: 1.5,
        fill: true,
        fillColor: fill,
        fillOpacity: 0.6,
        dashArray: '4, 6',
        interactive: false,
      });
      rect.bindTooltip(`<b style="color:#fff;font-size:11px">${c.name} Constituency</b>`, {
        sticky: true, className: 'bg-gray-900/90 border-none text-xs px-2 py-1 rounded'
      });
      boundsLayer.current.addLayer(rect);
    });

    // Draw school markers
    schools.forEach(s => {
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
        <span style="color:#94a3b8;font-size:11px">${s.phase} · ${s.capacity.students} students</span><br/>
        <span style="color:${hc.color};font-size:11px">● ${s.health.toUpperCase()} (${s.score}%)</span>
      `);
      marker.on('click', () => onSelectSchool(s));
    });
  }, [schools, constituencies]);

  return (
    <div className="flex-1 relative">
      <div ref={mapRef} className="absolute inset-0 rounded-xl"></div>
    </div>
  );
}
