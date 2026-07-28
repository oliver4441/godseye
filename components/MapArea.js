const { useEffect, useRef } = React;

// Kericho County schools — approximate coordinates for demo
const SCHOOLS = [
  { id:1, name:'Kericho High School', lat:-0.3689, lng:35.2833, students:890, teachers:32, status:'good' },
  { id:2, name:'Kapsabet Boys', lat:-0.2089, lng:35.1150, students:1200, teachers:45, status:'excellent' },
  { id:3, name:'Chepngaina Primary', lat:-0.4500, lng:35.1500, students:420, teachers:15, status:'fair' },
  { id:4, name:'Litein High', lat:-0.5000, lng:35.2000, students:650, teachers:24, status:'good' },
  { id:5, name:'Kipkelion Girls', lat:-0.2000, lng:35.0500, students:540, teachers:20, status:'good' },
  { id:6, name:'Kapkatet Secondary', lat:-0.5500, lng:35.3000, students:380, teachers:14, status:'fair' },
  { id:7, name:'Bomet Central', lat:-0.7812, lng:35.3375, students:720, teachers:28, status:'good' },
  { id:8, name:'Sotik Highlands', lat:-0.6800, lng:35.1000, students:510, teachers:19, status:'excellent' },
  { id:9, name:'Cheborgei Primary', lat:-0.3200, lng:35.3800, students:310, teachers:11, status:'fair' },
  { id:10, name:'Koiwa Mixed', lat:-0.4200, lng:35.2500, students:280, teachers:10, status:'fair' },
  { id:11, name:'Sigowet Secondary', lat:-0.3800, lng:35.0800, students:460, teachers:17, status:'good' },
  { id:12, name:'Soin Primary', lat:-0.2800, lng:35.2000, students:340, teachers:12, status:'good' },
];

const statusColors = { excellent:'#22C55E', good:'#3B82F6', fair:'#F59E0B' };

function MapArea({ onSelectSchool }) {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);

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

    SCHOOLS.forEach(s => {
      const color = statusColors[s.status] || '#3B82F6';
      const icon = L.divIcon({
        className: '',
        html: `<div style="width:14px;height:14px;border-radius:50%;background:${color};border:2px solid rgba(255,255,255,0.5);box-shadow:0 0 12px ${color}88;"></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      });
      const marker = L.marker([s.lat, s.lng], { icon }).addTo(map);
      marker.bindPopup(`<b style="color:#fff">${s.name}</b><br/><span style="color:#94a3b8">${s.students} students · ${s.teachers} teachers</span>`);
      marker.on('click', () => onSelectSchool(s));
    });

    mapInstance.current = map;
    return () => { map.remove(); mapInstance.current = null; };
  }, []);

  return (
    <div className="flex-1 relative">
      <div ref={mapRef} className="absolute inset-0 rounded-xl"></div>
    </div>
  );
}
