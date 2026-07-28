function MapArea({ selectedConstituency, selectedSchool, onSelectConstituency, onSelectSchool, data }) {
  const mapRef = React.useRef(null);
  const mapInstance = React.useRef(null);
  const layersRef = React.useRef({ polygons: [], pins: [] });

  React.useEffect(() => {
    if (!mapRef.current) return;

    const map = L.map(mapRef.current, {
      zoomControl: false,
      attributionControl: false
    }).setView([-0.4, 35.2], 10);

    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19
    }).addTo(map);

    L.rectangle([[-90, -180], [90, 180]], {
      color: '#000', weight: 0, fillColor: '#0B1220', fillOpacity: 0.3, interactive: false
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    mapInstance.current = map;

    return () => { map.remove(); mapInstance.current = null; };
  }, []);

  // Draw constituency polygons
  React.useEffect(() => {
    const map = mapInstance.current;
    if (!map) return;

    // Clear old polygons
    layersRef.current.polygons.forEach(p => map.removeLayer(p));
    layersRef.current.polygons = [];

    data.constituencies.forEach(c => {
      const [[sLat, sLng], [nLat, nLng]] = c.bounds;
      const polygon = L.rectangle(c.bounds, {
        color: '#3B82F6',
        weight: 2,
        fillColor: selectedConstituency === c.id ? '#3B82F6' : '#1E3A5F',
        fillOpacity: selectedConstituency === c.id ? 0.25 : 0.12,
        interactive: true
      }).addTo(map);

      polygon.on('click', () => onSelectConstituency(c.id));

      // Label at center
      const label = L.tooltip({
        permanent: true,
        direction: 'center',
        className: 'constituency-label',
        offset: [0, 0]
      });
      label.setContent(`<div style="font-size:13px;font-weight:600;color:#94A3B8;text-shadow:0 1px 4px rgba(0,0,0,0.8);letter-spacing:0.5px;pointer-events:none">${c.name}</div>`);
      polygon.bindTooltip(label).openTooltip();

      polygon.bindPopup(`<div style="padding:4px;font-weight:600">${c.name} — ${c.county} County</div>`);

      layersRef.current.polygons.push(polygon);
    });
  }, [selectedConstituency]);

  // Draw school pins
  React.useEffect(() => {
    const map = mapInstance.current;
    if (!map) return;

    layersRef.current.pins.forEach(p => map.removeLayer(p));
    layersRef.current.pins = [];

    // Determine which schools to show
    let visibleSchools = [];
    if (selectedConstituency) {
      visibleSchools = getSchoolsByConstituency(data, selectedConstituency);
    } else {
      visibleSchools = [];
    }

    visibleSchools.forEach(school => {
      const hc = healthConfig(school.health);
      const isSelected = selectedSchool && selectedSchool.id === school.id;
      const markerHtml = `
        <div class="relative cursor-pointer w-8 h-8 flex items-center justify-center transition-transform hover:scale-125 ${isSelected ? 'scale-125' : ''}">
          <div class="absolute inset-0 rounded-full opacity-30 animate-ping" style="background-color: ${hc.color}"></div>
          <div class="relative w-5 h-5 rounded-full border-2 border-white shadow-lg" style="background-color: ${hc.color}${isSelected ? ';box-shadow:0 0 0 3px rgba(59,130,246,0.6)' : ''}"></div>
        </div>
      `;
      const icon = L.divIcon({ html: markerHtml, className: 'custom-map-marker', iconSize: [32, 32], iconAnchor: [16, 16] });
      const marker = L.marker([school.lat, school.lng], { icon }).addTo(map);
      marker.on('click', () => onSelectSchool(school));
      layersRef.current.pins.push(marker);
    });
  }, [selectedConstituency, selectedSchool]);

  return (
    <div className="absolute inset-0 z-0 bg-[#0B1220]">
      <div ref={mapRef} className="w-full h-full"></div>
    </div>
  );
}
