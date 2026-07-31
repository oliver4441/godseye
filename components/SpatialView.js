/* ─── KEDIS Spatial View — Enterprise Geospatial Intelligence ──────────────
 *  Replaces MapArea.js with a 6-layer Leaflet stack, state machine,
 *  constituency boundaries from bounds data, marker clustering, fuzzy search,
 *  measure tool, export to PNG, fullscreen, interactive legend, heatmap, buffers.
 *
 *  Layer stack (bottom → top):
 *    0. Basemap Tiles (CartoDB Dark / ESRI Satellite / OSM Light)
 *    1. Constituency Boundaries (approximate polygons from bounds)
 *    2. Choropleth Fill (health score gradient per constituency)
 *    3. Marker Cluster System (L.markerClusterGroup)
 *    4. Labels (constituency name + counts)
 *    5. Heatmap (student density layer)
 *    6. Buffer Zones (1km/5km circles around schools)
 *    7. Interaction Layer (click, hover, tooltips, measure, export)
 * ───────────────────────────────────────────────────────────────────────*/

const { useState, useEffect, useRef, useCallback, useMemo } = React;

/* ── Constants ──────────────────────────────────────────────────────────── */

const HEALTH_COLORS = {
  good:    { color: '#10B981', glow: '#10B98188', label: 'Good (≥75)' },
  warning: { color: '#F59E0B', glow: '#F59E0B88', label: 'Fair (50-74)' },
  critical:{ color: '#DC2626', glow: '#DC262688', label: 'Critical (<50)' },
};

const CONSTITUENCY_STYLES = {
  ainamoi:        { fill: 'rgba(59,130,246,0.06)', border: '#3B82F6', accent: '#3B82F6' },
  soin:           { fill: 'rgba(16,185,129,0.06)', border: '#10B981', accent: '#10B981' },
  bureti:         { fill: 'rgba(212,168,83,0.06)', border: '#D4A853', accent: '#D4A853' },
  belgut:         { fill: 'rgba(139,92,246,0.06)', border: '#8B5CF6', accent: '#8B5CF6' },
  kipkelion_west: { fill: 'rgba(236,72,153,0.06)', border: '#EC4899', accent: '#EC4899' },
  kipkelion_east: { fill: 'rgba(34,211,238,0.06)', border: '#22D3EE', accent: '#22D3EE' },
};

// Max zoom the app may use (≈100 m / street level — enough to see a school compound).
// Each provider has its own native tile ceiling; beyond it Leaflet scales tiles up
// (maxNativeZoom) so the zoom wheel stays smooth without blank tiles.
const MAP_MAX_ZOOM = 20;

const BASEMAPS = {
  dark:      { url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',        label: 'Dark',      maxNativeZoom: 20, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>' },
  satellite: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', label: 'Satellite', maxNativeZoom: 19, attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics' },
  light:     { url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',       label: 'Light',     maxNativeZoom: 20, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>' },
  terrain:   { url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',                  label: 'Terrain',   maxNativeZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' },
};

/* ── Helpers ────────────────────────────────────────────────────────────── */

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[ch]);
}

/* ── Measure helpers ───────────────────────────────────────────────────── */
function formatDistance(m) {
  if (m >= 1000) return `${(m / 1000).toFixed(2)} km`;
  if (m >= 1) return `${m.toFixed(0)} m`;
  return `${Math.max(1, Math.round(m))} m`;
}

function formatArea(m2) {
  if (m2 >= 1e6) return `${(m2 / 1e6).toFixed(2)} km²`;
  if (m2 >= 1e4) return `${(m2 / 1e4).toFixed(2)} ha`;
  return `${Math.round(m2).toLocaleString()} m²`;
}

// Polygon area (m²) via equirectangular shoelace — accurate for county-scale shapes.
function polygonAreaM2(pts) {
  if (pts.length < 3) return 0;
  const R = 6378137; // WGS84 semi-major axis
  const midLat = (pts.reduce((a, p) => a + p[0], 0) / pts.length) * Math.PI / 180;
  const cosLat = Math.cos(midLat);
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const [lat1, lng1] = pts[i];
    const [lat2, lng2] = pts[(i + 1) % pts.length];
    const x1 = (lng1 * Math.PI / 180) * R * cosLat;
    const y1 = (lat1 * Math.PI / 180) * R;
    const x2 = (lng2 * Math.PI / 180) * R * cosLat;
    const y2 = (lat2 * Math.PI / 180) * R;
    area += x1 * y2 - x2 * y1;
  }
  return Math.abs(area) / 2;
}

function generatePolygonFromBounds(c) {
  const [[swLat, swLng], [neLat, neLng]] = c.bounds;
  const midLat = (swLat + neLat) / 2, midLng = (swLng + neLng) / 2;
  const j = 0.003;
  return [
    [swLat, midLng], [swLat + j, neLng - j], [midLat + j, neLng],
    [neLat - j, neLng - j], [neLat, midLng], [neLat - j, swLng + j],
    [midLat - j, swLng], [swLat + j, swLng + j],
  ];
}

function scoreToChoropleth(avgScore) {
  if (avgScore >= 75) return { fill: '#10B981', opacity: 0.2 };
  if (avgScore >= 50) return { fill: '#F59E0B', opacity: 0.18 };
  if (avgScore >= 25) return { fill: '#F97316', opacity: 0.2 };
  return { fill: '#DC2626', opacity: 0.22 };
}

function schoolMarkerIcon(health, isSelected = false) {
  const hc = HEALTH_COLORS[health] || HEALTH_COLORS.warning;
  const size = isSelected ? 18 : 12;
  return L.divIcon({
    className: '',
    html: `<div style="
      width:${size}px;height:${size}px;border-radius:50%;
      background:${hc.color};
      border:${isSelected ? '3px solid #fff' : '2px solid rgba(255,255,255,0.6)'};
      box-shadow:0 0 ${isSelected ? 16 : 10}px ${hc.glow},0 2px 4px rgba(0,0,0,0.3);
      transition:transform .15s,box-shadow .15s;
    "></div>`,
    iconSize: [size, size], iconAnchor: [size / 2, size / 2],
  });
}

/* ── Last updated timestamp ──────────────────────────────────────────────── */
function getLastUpdated() {
  const now = new Date();
  return now.toLocaleString('en-KE', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

/* ── Main SpatialView Component ──────────────────────────────────────────── */
function SpatialView({ schools = [], constituencies = [], onSelectSchool }) {
  /* ── Refs ──────────────────────────────────────────────────────────── */
  const mapRef = useRef(null);
  const containerRef = useRef(null);
  const mapInstance = useRef(null);
  const layersRef = useRef({
    boundaries: null,  markers: null,  labels: null,
    basemap: null,     tooltip: null,  heatmap: null,  buffers: null,
    measure: null,
  });

  /* ── State ─────────────────────────────────────────────────────────── */
  const [phase, setPhase] = useState('LOADING');
  const [basemap, setBasemap] = useState('dark');
  const [fullscreen, setFullscreen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [selectedConstituency, setSelectedConstituency] = useState(null);
  const [selectedSchool, setSelectedSchool] = useState(null);
  const [filterConstituency, setFilterConstituency] = useState('');
  const [filterHealth, setFilterHealth] = useState({ good: true, warning: true, critical: true });
  const [layerVisibility, setLayerVisibility] = useState({
    boundaries: true, markers: true, labels: true,
    heatmap: false, buffers: false,
  });
  const [measuring, setMeasuring] = useState(false);
  const [measureMode, setMeasureMode] = useState('distance'); // 'distance' | 'area'
  const [measureStats, setMeasureStats] = useState({ points: 0, total: 0, area: 0 });
  const [exporting, setExporting] = useState(false);

  const searchInputRef = useRef(null);

  /* ── Memoized data ────────────────────────────────────────────────── */
  const fittedOnce = useRef(false);

  // Auto-fit map to full county (all schools + constituency bounds) on first load
  useEffect(() => {
    if (fittedOnce.current || !mapInstance.current || !schools.length) return;
    const pts = [];
    (schools || []).forEach(s => { if (s.lat && s.lng) pts.push([s.lat, s.lng]); });
    (constituencies || []).forEach(c => c.bounds?.forEach(b => pts.push(b)));
    if (!pts.length) return;
    fittedOnce.current = true;
    setTimeout(() => {
      mapInstance.current?.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 10 });
    }, 400);
  }, [schools, constituencies]);

  const constituencyStats = useMemo(() => {
    const map = {};
    (constituencies || []).forEach(c => {
      const cSchools = (schools || []).filter(s => s.constituency === c.id);
      const total = cSchools.length;
      const good = cSchools.filter(s => s.health === 'good').length;
      const warn = cSchools.filter(s => s.health === 'warning').length;
      const crit = cSchools.filter(s => s.health === 'critical').length;
      const avgScore = total > 0 ? Math.round(cSchools.reduce((a, s) => a + (s.score || 0), 0) / total) : 0;
      const students = cSchools.reduce((a, s) => a + (s.capacity?.students || 0), 0);
      const teachers = cSchools.reduce((a, s) => a + (s.capacity?.teachers || 0), 0);
      const ratio = teachers > 0 ? Math.round(students / teachers) : 0;
      map[c.id] = { total, good, warn, crit, avgScore, students, teachers, ratio };
    });
    return map;
  }, [schools, constituencies]);

  /* ── Init map ──────────────────────────────────────────────────────── */
  useEffect(() => {
    if (mapInstance.current) return;
    setPhase('LOADING');

    const map = L.map(mapRef.current, {
      center: [-0.38, 35.2], zoom: 10, maxZoom: MAP_MAX_ZOOM,
      zoomControl: false, attributionControl: true, preferCanvas: true,
    });
    // Zoom control at bottom-right (top-left is occupied by MapToolbar)
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    // Scale bar (metric) at bottom-left
    L.control.scale({ position: 'bottomleft', imperial: false, maxWidth: 120 }).addTo(map);

    // On mobile, keep the map from being obscured by the bottom toolbar
    if (window.innerWidth < 640) {
      map.getContainer().style.paddingBottom = '72px';
    }

    layersRef.current.basemap = L.tileLayer(BASEMAPS.dark.url, { maxZoom: MAP_MAX_ZOOM, maxNativeZoom: BASEMAPS.dark.maxNativeZoom, attribution: BASEMAPS.dark.attribution }).addTo(map);
    layersRef.current.boundaries = L.layerGroup().addTo(map);
    layersRef.current.labels = L.layerGroup().addTo(map);
    layersRef.current.tooltip = L.layerGroup().addTo(map);

    // Heatmap (hidden until toggled)
    if (typeof L.heatLayer === 'function') {
      layersRef.current.heatmap = L.layerGroup().addTo(map);
    }

    // Buffer zones (hidden until toggled)
    layersRef.current.buffers = L.layerGroup().addTo(map);

    // Marker cluster group
    if (L.markerClusterGroup) {
      layersRef.current.markers = L.markerClusterGroup({
        chunkedLoading: true, maxClusterRadius: 50,
        // At street level (zoom ≥ 19) show co-located schools (NUR/PRI/SEC variants
        // sharing GPS coords) as individual markers instead of clusters.
        // (spiderfyOnMaxZoom removed: clustering is disabled at zoom ≥ 19, so no
        // clusters exist at maxZoom to spiderfy — it was dead config.)
        disableClusteringAtZoom: 19,
        showCoverageOnHover: false, zoomToBoundsOnClick: true,
        iconCreateFunction: (cluster) => {
          const markers = cluster.getAllChildMarkers();
          const healths = markers.map(m => m.options.health || 'warning');
          const good = healths.filter(h => h === 'good').length;
          const crit = healths.filter(h => h === 'critical').length;
          const dominant = crit > good ? 'critical' : (good > healths.length / 2 ? 'good' : 'warning');
          const hc = HEALTH_COLORS[dominant];
          const count = cluster.getChildCount();
          return L.divIcon({
            html: `<div style="width:${count > 9 ? 40 : 34}px;height:${count > 9 ? 40 : 34}px;border-radius:50%;background:${hc.color}22;border:2px solid ${hc.color};color:#fff;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;font-family:Inter,sans-serif;box-shadow:0 0 16px ${hc.glow},0 2px 8px rgba(0,0,0,0.3);backdrop-filter:blur(4px);">${count}</div>`,
            className: '', iconSize: [44, 44],
          });
        },
      });
      map.addLayer(layersRef.current.markers);
    } else {
      layersRef.current.markers = L.layerGroup().addTo(map);
    }

    mapInstance.current = map;

    map.whenReady(() => {
      setTimeout(() => {
        setPhase('READY');
        map.invalidateSize();
      }, 300);
    });

    // Fallback if whenReady never fires (some CDN edge cases)
    const readyTimer = setTimeout(() => {
      if (phase === 'LOADING') {
        setPhase('READY');
        map.invalidateSize();
      }
    }, 5000);

    return () => {
      clearTimeout(readyTimer);
      map.remove();
      mapInstance.current = null;
    };
  }, []);

  /* ── Invalidate size on fullscreen ─────────────────────────────────── */
  useEffect(() => {
    if (mapInstance.current) setTimeout(() => mapInstance.current.invalidateSize(), 350);
  }, [fullscreen]);

  /* ── Update basemap ────────────────────────────────────────────────── */
  useEffect(() => {
    const map = mapInstance.current;
    if (!map || !layersRef.current.basemap) return;
    map.removeLayer(layersRef.current.basemap);
    layersRef.current.basemap = L.tileLayer(BASEMAPS[basemap].url, { maxZoom: MAP_MAX_ZOOM, maxNativeZoom: BASEMAPS[basemap].maxNativeZoom, attribution: BASEMAPS[basemap].attribution }).addTo(map);
  }, [basemap]);

  /* ── Draw constituency boundaries + choropleth + labels + markers ──── */
  useEffect(() => {
    const map = mapInstance.current;
    if (!map || !schools.length) return;

    layersRef.current.boundaries.clearLayers();
    layersRef.current.labels.clearLayers();

    const filteredSchools = filterConstituency
      ? schools.filter(s => s.constituency?.toLowerCase() === filterConstituency.toLowerCase())
      : schools;

    (constituencies.length ? constituencies : []).forEach(c => {
      const polygon = generatePolygonFromBounds(c);
      const stats = constituencyStats[c.id] || { total: 0, good: 0, warn: 0, crit: 0, avgScore: 0 };
      const ch = scoreToChoropleth(stats.avgScore);
      const cc = CONSTITUENCY_STYLES[c.id] || {};
      const isActive = !filterConstituency || c.id.toLowerCase() === filterConstituency.toLowerCase();
      const isSelected = selectedConstituency?.id === c.id;

      const poly = L.polygon(polygon, {
        color: isSelected ? '#fff' : (cc.border || 'rgba(255,255,255,0.15)'),
        weight: isSelected ? 2.5 : (isActive ? 1.5 : 0.5),
        fill: true, fillColor: ch.fill,
        fillOpacity: isSelected ? 0.4 : (isActive ? ch.opacity : 0.06),
        dashArray: isActive ? '' : '4,6',
      });

      poly.on('mouseover', () => {
        poly.setStyle({ weight: 2.5, fillOpacity: 0.35 });
        const tip = L.tooltip({ permanent: false, direction: 'center' }).setContent(`
          <div style="font-family:Inter;min-width:180px;">
            <div style="font-weight:600;color:#fff;font-size:13px;margin-bottom:4px;">${escapeHtml(c.name)} Constituency</div>
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:2px;">
              <div style="font-size:18px;font-weight:700;color:#fff;">${stats.avgScore}</div>
              <div style="font-size:10px;color:#94a3b8;">avg score</div>
            </div>
            <div style="display:flex;gap:8px;font-size:10px;color:#94a3b8;">
              <span style="color:#10B981;">● ${stats.good} Good</span>
              <span style="color:#F59E0B;">● ${stats.warn} Fair</span>
              <span style="color:#DC2626;">● ${stats.crit} Critical</span>
            </div>
          </div>`);
        poly.bindTooltip(tip); poly.openTooltip();
      });
      poly.on('mouseout', () => {
        poly.setStyle({
          weight: isSelected ? 2.5 : (isActive ? 1.5 : 0.5),
          fillOpacity: isSelected ? 0.4 : (isActive ? ch.opacity : 0.06),
        });
        poly.unbindTooltip();
      });
      poly.on('click', () => {
        map.flyTo(L.polygon(polygon).getBounds().getCenter(), 11, { duration: 0.8 });
        setSelectedConstituency(c);
        setSelectedSchool(null);
      });
      layersRef.current.boundaries.addLayer(poly);

      // Label
      if (layerVisibility.labels) {
        const centroid = L.polygon(polygon).getBounds().getCenter();
        L.marker([centroid.lat, centroid.lng], {
          icon: L.divIcon({
            className: '', html: `
              <div style="background:rgba(15,23,42,0.88);border:1px solid ${(cc.accent || '#fff')}44;border-radius:8px;padding:5px 10px;font-size:11px;color:#fff;font-weight:600;white-space:nowrap;backdrop-filter:blur(6px);box-shadow:0 2px 10px rgba(0,0,0,0.4);display:flex;align-items:center;gap:8px;pointer-events:none;user-select:none;">
              <span>${escapeHtml(c.name)}</span>
              ${stats.total > 0 ? `<span style="font-size:9px;color:#94a3b8;font-weight:400;">${stats.total} schools</span>` : ''}
            </div>`,
            iconSize: [0, 0], iconAnchor: [0, 0],
          }), interactive: false,
        }).addTo(layersRef.current.labels);
      }
    });

    // School markers
    const markerGroup = layersRef.current.markers;
    if (markerGroup) {
      markerGroup.clearLayers();
      // Clear health rings from tooltip layer too
      layersRef.current.tooltip?.clearLayers();

      const visibleSchools = filteredSchools.filter(s => filterHealth[s.health] !== false);
      const markers = visibleSchools.map(s => {
        const isSel = selectedSchool?.id === s.id;
        const marker = L.marker([s.lat, s.lng], { icon: schoolMarkerIcon(s.health, isSel), health: s.health, schoolId: s.id });

        const hc = HEALTH_COLORS[s.health] || HEALTH_COLORS.warning;
        L.circleMarker([s.lat, s.lng], {
          radius: 16, color: hc.color, weight: 1, fill: false, opacity: 0.15, interactive: false,
        }).addTo(layersRef.current.tooltip);

        marker.bindPopup(`
          <div style="min-width:200px;font-family:Inter;">
            <div style="font-weight:600;color:#fff;font-size:14px;margin-bottom:4px;">${escapeHtml(s.name)}</div>
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">
              <span style="color:${hc.color};font-size:10px;">●</span>
              <span style="font-size:11px;font-weight:500;color:#fff;">${escapeHtml(s.health || '').toUpperCase()}</span>
              <span style="font-size:11px;color:#94a3b8;">Score: ${s.score || 0}%</span>
            </div>
            <div style="font-size:10px;color:#64748b;line-height:1.6;">
              <div>${escapeHtml(s.phase || '')} · ${escapeHtml(s.constituency || '')} Constituency</div>
              <div>${s.capacity?.students || 0} students · ${s.capacity?.teachers || 0} teachers</div>
            </div>
            <div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.06);display:flex;align-items:center;justify-content:space-between;">
              ${s.lat && s.lng
                ? `<a href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${s.lat},${s.lng}" target="_blank" rel="noopener"
                style="color:#10B981;font-size:11px;text-decoration:none;display:flex;align-items:center;gap:4px;">
                <span style="font-size:9px;">●</span> Street View</a>`
                : '<span style="font-size:11px;color:#475569;">No coords</span>'}
              <button onclick="window.dispatchEvent(new CustomEvent('kedis-select-school',{detail:{id:${Number(s.id)}}}))"
                style="background:transparent;border:none;color:#3B82F6;font-size:11px;cursor:pointer;font-family:Inter;padding:0;">View full profile →</button>
            </div>
          </div>`, { closeButton: true, className: '', maxWidth: 300 });

        marker.on('click', () => { setSelectedSchool(s); setSelectedConstituency(null); onSelectSchool(s); });
        return marker;
      });

      if (markers.length > 0) {
        if (markerGroup.addLayers) markerGroup.addLayers(markers);
        else markers.forEach(m => markerGroup.addLayer(m));
      }
    }
  }, [schools, constituencies, filterConstituency, filterHealth, layerVisibility.labels,
      selectedConstituency, selectedSchool, constituencyStats, onSelectSchool]);

  /* ── Heatmap Layer (student density) ───────────────────────────────── */
  useEffect(() => {
    const hl = layersRef.current.heatmap;
    if (!hl || !mapInstance.current) return;

    hl.clearLayers();

    if (!layerVisibility.heatmap || typeof L.heatLayer !== 'function') return;

    const heatData = schools
      .filter(s => s.lat && s.lng)
      .map(s => [s.lat, s.lng, Math.min(1, (s.capacity?.students || 0) / 500)]);

    if (heatData.length > 0) {
      const heat = L.heatLayer(heatData, {
        radius: 30, blur: 20, maxZoom: 14,
        gradient: { 0.0: '#3B82F6', 0.4: '#10B981', 0.6: '#F59E0B', 0.8: '#F97316', 1.0: '#DC2626' },
      });
      hl.addLayer(heat);
    }
  }, [layerVisibility.heatmap, schools]);

  /* ── Buffer Zones (1km/5km around selected school) ─────────────────── */
  useEffect(() => {
    const bl = layersRef.current.buffers;
    if (!bl || !mapInstance.current) return;

    bl.clearLayers();

    if (!layerVisibility.buffers || !selectedSchool) return;

    const { lat, lng } = selectedSchool;
    if (!lat || !lng) return;

    // 1km circle (warm)
    L.circle([lat, lng], {
      radius: 1000, color: '#F59E0B', weight: 1.5, fillColor: '#F59E0B', fillOpacity: 0.06,
      className: 'buffer-zone',
    }).bindTooltip('1km radius', { permanent: true, direction: 'center', className: 'bg-gray-900/80 text-[9px] px-1.5 py-0.5 rounded border-none' }).addTo(bl);

    // 5km circle (subtle)
    L.circle([lat, lng], {
      radius: 5000, color: '#3B82F6', weight: 1, fillColor: '#3B82F6', fillOpacity: 0.03,
      dashArray: '4,6',
    }).bindTooltip('5km radius', { permanent: true, direction: 'center', className: 'bg-gray-900/80 text-[9px] px-1.5 py-0.5 rounded border-none' }).addTo(bl);

  }, [layerVisibility.buffers, selectedSchool]);

  /* ── Toggle layer visibility for heatmap/buffers ────────────────────── */
  const handleLayerToggle = useCallback((key) => {
    setLayerVisibility(v => ({ ...v, [key]: !v[key] }));
  }, []);

  /* ── Search (Fuse.js) ──────────────────────────────────────────────── */
  useEffect(() => {
    if (typeof Fuse === 'undefined' || !searchQuery || searchQuery.length < 2) {
      setSearchResults([]);
      return;
    }
    const fuse = new Fuse(schools, {
      keys: ['name', 'constituency', 'phase'], threshold: 0.4, includeScore: true,
    });
    setSearchResults(fuse.search(searchQuery).slice(0, 8).map(r => r.item));
  }, [searchQuery, schools]);

  useEffect(() => {
    if (searchOpen && searchInputRef.current) setTimeout(() => searchInputRef.current.focus(), 100);
  }, [searchOpen]);

  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); setSearchOpen(s => !s); }
      if (e.key === 'Escape') { setSearchOpen(false); setMeasuring(false); setFullscreen(false); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  /* ── Handlers ──────────────────────────────────────────────────────── */
  const handleSearchSelect = useCallback((school) => {
    // Street-level zoom (≈200 m pane) so the school compound is clearly visible;
    // user can keep zooming to MAP_MAX_ZOOM (≈100 m) for maximum detail
    mapInstance.current?.flyTo([school.lat, school.lng], 19, { duration: 0.8 });
    setSelectedSchool(school); setSelectedConstituency(null);
    onSelectSchool(school); setSearchOpen(false); setSearchQuery('');
  }, [onSelectSchool]);

  const handleExport = useCallback(() => {
    setExporting(true);
    const container = mapRef.current;
    if (!container) { setExporting(false); return; }
    if (typeof html2canvas !== 'undefined') {
      html2canvas(container, { backgroundColor: '#080C14', scale: 2, useCORS: true })
        .then(canvas => {
          const link = document.createElement('a');
          link.download = `kedis-spatial-${new Date().toISOString().slice(0, 10)}.png`;
          link.href = canvas.toDataURL('image/png');
          link.click();
          setExporting(false);
        }).catch(() => setExporting(false));
    } else {
      setExporting(false);
    }
  }, []);

  const clearAll = useCallback(() => {
    // Exit any active measurement (points, layer, HUD)
    measurePoints.current = [];
    if (layersRef.current.measure) {
      mapInstance.current?.removeLayer(layersRef.current.measure);
      layersRef.current.measure = null;
    }
    setMeasureStats({ points: 0, total: 0, area: 0 });
    setMeasuring(false);
    setFilterConstituency(''); setFilterHealth({ good: true, warning: true, critical: true });
    setSelectedConstituency(null); setSelectedSchool(null); setPhase('READY');
    // Re-fit to the full county (all schools + constituency bounds)
    const pts = [];
    (schools || []).forEach(s => { if (s.lat && s.lng) pts.push([s.lat, s.lng]); });
    (constituencies || []).forEach(c => c.bounds?.forEach(b => pts.push(b)));
    if (pts.length) {
      mapInstance.current?.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 10 });
    } else {
      mapInstance.current?.flyTo([-0.38, 35.2], 10, { duration: 0.8 });
    }
  }, [schools, constituencies]);

  /* ── Measure tool ──────────────────────────────────────────────────── */
  const measurePoints = useRef([]);
  const measureRedrawRef = useRef(null);
  const toggleMeasure = useCallback(() => {
    setMeasuring(m => {
      if (!m) {
        // Turning ON — fresh start
        measurePoints.current = [];
        if (layersRef.current.measure) layersRef.current.measure.clearLayers();
        setMeasureStats({ points: 0, total: 0, area: 0 });
      } else {
        // Turning OFF — remove the measure layer entirely
        if (layersRef.current.measure) {
          mapInstance.current?.removeLayer(layersRef.current.measure);
          layersRef.current.measure = null;
        }
        measurePoints.current = [];
      }
      return !m;
    });
  }, []);

  const measureUndo = useCallback(() => {
    if (!measurePoints.current.length) return;
    measurePoints.current.pop();
    measureRedrawRef.current?.();
  }, []);

  const measureClear = useCallback(() => {
    measurePoints.current = [];
    measureRedrawRef.current?.();
  }, []);

  // Layer visibility effects for boundaries/markers/labels
  useEffect(() => {
    if (!mapInstance.current) return;
    const map = mapInstance.current;
    if (layersRef.current.boundaries) {
      if (layerVisibility.boundaries) map.addLayer(layersRef.current.boundaries);
      else map.removeLayer(layersRef.current.boundaries);
    }
    if (layersRef.current.markers) {
      if (layerVisibility.markers) map.addLayer(layersRef.current.markers);
      else map.removeLayer(layersRef.current.markers);
    }
    if (layersRef.current.labels) {
      if (layerVisibility.labels) map.addLayer(layersRef.current.labels);
      else map.removeLayer(layersRef.current.labels);
    }
  }, [layerVisibility.boundaries, layerVisibility.markers, layerVisibility.labels]);

  useEffect(() => {
    const map = mapInstance.current;
    if (!map || !measuring) return;
    if (!layersRef.current.measure) layersRef.current.measure = L.layerGroup().addTo(map);
    const layer = layersRef.current.measure;
    const preview = L.layerGroup().addTo(map);

    const acc = measureMode === 'area' ? '#8B5CF6' : '#3B82F6';

    const drawMeasurement = () => {
      layer.clearLayers();
      const pts = measurePoints.current;
      if (!pts.length) { setMeasureStats({ points: 0, total: 0, area: 0 }); return; }

      // Vertices + sequence numbers
      pts.forEach((p, i) => {
        L.circleMarker(p, { radius: 5, color: acc, fillColor: '#fff', fillOpacity: 1, weight: 2 }).addTo(layer);
        L.marker(p, { icon: L.divIcon({ className: '', html: `<div style="color:${acc};font-size:10px;font-weight:600;font-family:Inter;text-shadow:0 1px 4px rgba(0,0,0,0.8);">${i + 1}</div>`, iconSize: [0, 0], iconAnchor: [0, -12] }) }).addTo(layer);
      });

      // Path (closed for area mode) + segment distance labels
      let total = 0;
      if (pts.length > 1) {
        const closed = measureMode === 'area' ? [...pts, pts[0]] : pts;
        L.polyline(closed, { color: acc, weight: 2, dashArray: measureMode === 'area' ? '' : '4,6', opacity: 0.85 }).addTo(layer);
        for (let i = 0; i < pts.length - (measureMode === 'area' ? 0 : 1); i++) {
          const next = pts[(i + 1) % pts.length];
          const d = L.latLng(pts[i]).distanceTo(L.latLng(next));
          total += d;
          const mid = L.latLng((pts[i][0] + next[0]) / 2, (pts[i][1] + next[1]) / 2);
          L.marker(mid, { icon: L.divIcon({ className: '', html: `<div style="background:rgba(15,23,42,0.9);border:1px solid ${acc}55;border-radius:4px;padding:1px 6px;font-size:9px;color:#fff;font-weight:600;font-family:Inter;white-space:nowrap;">${formatDistance(d)}</div>`, iconSize: [0, 0], iconAnchor: [0, 0] }) }).addTo(layer);
        }
      }

      // Summary chip (total distance, or area + perimeter in area mode)
      const last = pts[pts.length - 1];
      let summary = `Total: ${formatDistance(total)}`;
      let area = 0;
      if (measureMode === 'area' && pts.length >= 3) {
        area = polygonAreaM2(pts);
        summary = `Area: ${formatArea(area)} · Perimeter: ${formatDistance(total)}`;
      }
      L.marker([last[0] + 0.005, last[1]], { icon: L.divIcon({ className: '', html: `<div style="background:rgba(139,92,246,0.18);border:1px solid rgba(139,92,246,0.45);border-radius:6px;padding:3px 9px;font-size:10px;color:#C4B5FD;font-weight:700;font-family:Inter;white-space:nowrap;">${summary}</div>`, iconSize: [0, 0], iconAnchor: [0, 0] }) }).addTo(layer);

      setMeasureStats({ points: pts.length, total, area });
    };
    measureRedrawRef.current = drawMeasurement;
    drawMeasurement();

    const onClick = (e) => {
      measurePoints.current.push([e.latlng.lat, e.latlng.lng]);
      drawMeasurement();
    };

    // Live preview: dashed line + distance chip from last point to cursor
    const onMouseMove = (e) => {
      const pts = measurePoints.current;
      if (!pts.length) return;
      preview.clearLayers();
      const last = pts[pts.length - 1];
      const d = L.latLng(last).distanceTo(e.latlng);
      L.polyline([last, [e.latlng.lat, e.latlng.lng]], { color: acc, weight: 1.5, dashArray: '2,6', opacity: 0.55 }).addTo(preview);
      L.marker([e.latlng.lat, e.latlng.lng], { icon: L.divIcon({ className: '', html: `<div style="background:rgba(15,23,42,0.92);border:1px solid rgba(59,130,246,0.35);border-radius:4px;padding:1px 6px;font-size:9px;color:#93C5FD;font-weight:600;font-family:Inter;white-space:nowrap;">${formatDistance(d)}</div>`, iconSize: [0, 0], iconAnchor: [0, 0] }) }).addTo(preview);
    };

    // Right-click: undo last point
    const onContextMenu = (e) => {
      e.originalEvent.preventDefault();
      measureUndo();
    };

    // Double-click: finish (dblclick fires after 2 clicks — drop the 2nd vertex)
    const onDblClick = (e) => {
      if (e.originalEvent) { e.originalEvent.preventDefault(); e.originalEvent.stopPropagation(); }
      if (measurePoints.current.length) measurePoints.current.pop();
      drawMeasurement();
      setMeasuring(false); // keep the drawn measurement on the map
    };

    map.getContainer().style.cursor = 'crosshair';
    map.doubleClickZoom.disable();
    map.on('click', onClick);
    map.on('mousemove', onMouseMove);
    map.on('contextmenu', onContextMenu);
    map.on('dblclick', onDblClick);
    return () => {
      measureRedrawRef.current = null;
      map.getContainer().style.cursor = '';
      map.doubleClickZoom.enable();
      map.off('click', onClick);
      map.off('mousemove', onMouseMove);
      map.off('contextmenu', onContextMenu);
      map.off('dblclick', onDblClick);
      map.removeLayer(preview);
    };
  }, [measuring, measureMode]);

  /* ── Render ────────────────────────────────────────────────────────── */
  const totalStudents = schools.reduce((a, s) => a + (s.capacity?.students || 0), 0);

  return (
     <div ref={containerRef} className={`relative flex-1 rounded-xl overflow-hidden bg-surface-deepest transition-all duration-300 ${fullscreen ? 'fixed inset-0 z-50 rounded-none' : ''} touch-action-manipulation`}>
      {/* Loading overlay */}
      {phase === 'LOADING' && (
        <div className="absolute inset-0 z-[2000] bg-surface-deepest/90 backdrop-blur-sm flex flex-col items-center justify-center">
          <div className="relative w-10 h-10 mb-3">
            <div className="absolute inset-0 rounded-full border-2 border-brand-blue/20"></div>
            <div className="absolute inset-0 rounded-full border-2 border-brand-blue border-t-transparent animate-spin"></div>
          </div>
          <div className="text-xs text-text-secondary font-medium">Loading map layers...</div>
        </div>
      )}

      {/* Map container */}
      <div ref={mapRef} className="absolute inset-0"></div>

      {/* ── Search Overlay ─────────────────────────────────────────────── */}
      {searchOpen && (
        <>
          <div className="absolute inset-0 z-[1100]" onClick={() => setSearchOpen(false)}></div>
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[1100] w-full max-w-md px-4">
            <div className="glass-panel-elevated overflow-hidden animate-scale-in">
              <div className="flex items-center gap-2 px-3 py-2.5 border-b border-surface-border">
                <i className="icon-search text-text-muted text-sm"></i>
                <input ref={searchInputRef} type="text" value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search schools, constituencies..."
                  className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-muted outline-none border-none" />
                {searchQuery && <button onClick={() => setSearchQuery('')} className="text-text-muted hover:text-text-primary"><i className="icon-x text-xs"></i></button>}
                <kbd className="text-[10px] text-text-muted bg-surface-hover px-1.5 py-0.5 rounded border border-surface-border">Esc</kbd>
              </div>
              {searchResults.length > 0 && (
                <div className="max-h-64 overflow-y-auto scrollbar-thin">
                  {searchResults.map(s => (
                    <button key={s.id} onClick={() => handleSearchSelect(s)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-surface-hover transition-colors text-left">
                      <div className={`w-2 h-2 rounded-full shrink-0 ${s.health === 'good' ? 'bg-status-good' : s.health === 'critical' ? 'bg-status-critical' : 'bg-status-warning'}`}></div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-medium text-text-primary truncate">{s.name}</div>
                        <div className="text-[10px] text-text-tertiary">{s.constituency} · {s.phase}</div>
                      </div>
                      <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${s.health === 'good' ? 'badge-good' : s.health === 'critical' ? 'badge-critical' : 'badge-warning'}`}>{s.score}%</span>
                    </button>
                  ))}
                </div>
              )}
              {searchQuery.length >= 2 && searchResults.length === 0 && (
                <div className="px-3 py-4 text-center text-xs text-text-muted">No schools found matching &ldquo;{escapeHtml(searchQuery)}&rdquo;</div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ── Toolbar (extracted) ────────────────────────────────────────── */}
      <MapToolbar
        onSearchToggle={() => setSearchOpen(s => !s)}
        onFullscreenToggle={() => setFullscreen(f => !f)}
        fullscreen={fullscreen}
        basemap={basemap}
        basemaps={BASEMAPS}
        onBasemapChange={setBasemap}
        layerVisibility={layerVisibility}
        onLayerToggle={handleLayerToggle}
        measuring={measuring}
        onMeasureToggle={toggleMeasure}
        exporting={exporting}
        onExport={handleExport}
        onClear={clearAll}
      />

      {/* ── Legend (extracted) ─────────────────────────────────────────── */}
      <Legend
        filterHealth={filterHealth}
        onToggleHealth={(key) => setFilterHealth(f => ({ ...f, [key]: !f[key] }))}
        schools={schools}
        legendOpen={legendOpen}
        onToggleOpen={() => setLegendOpen(o => !o)}
      />

      {/* ── Constituency filter (top right) ────────────────────────────── */}
      <div className="absolute top-3 right-3 z-[1000] flex items-center gap-2">
        <select value={filterConstituency}
          onChange={e => { setFilterConstituency(e.target.value); setSelectedConstituency(null); }}
          className="bg-surface-base/90 backdrop-blur-md border border-surface-border-medium rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-brand-blue/40 appearance-none cursor-pointer min-w-[110px] sm:min-w-[140px] max-w-[42vw] shadow-lg">
          <option value="">All Constituencies</option>
          {(constituencies || []).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {filterConstituency && (
          <button onClick={() => setFilterConstituency('')}
            className="w-7 h-7 bg-surface-base/90 backdrop-blur-md border border-surface-border-medium rounded-lg flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover transition-all shadow-lg">
            <i className="icon-x text-xs"></i>
          </button>
        )}
      </div>

      {/* ── Stats indicator bar ────────────────────────────────────────── */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[1000] hidden md:block">
        <div className="glass-panel px-4 py-1.5 flex items-center gap-4">
          <span className="text-[10px] text-text-secondary font-medium">{schools.length} schools</span>
          <span className="text-[10px] text-text-muted">·</span>
          <span className="text-[10px] text-text-secondary">{totalStudents} students</span>
          {measuring && (
            <span className="text-[10px] text-brand-blue font-medium flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-blue pulse-dot"></span>
              Measuring — click to add · right-click undo · double-click finish
            </span>
          )}
        </div>
      </div>

      {/* ── Measure HUD (distance / area) ──────────────────────────────── */}
      {measuring && (
        <div className="absolute bottom-24 sm:bottom-8 left-1/2 -translate-x-1/2 z-[1000] animate-scale-in w-max max-w-[calc(100vw-1rem)]">
          <div className="glass-panel-elevated px-3 py-2 flex items-center gap-3 shadow-2xl overflow-x-auto scrollbar-thin">
            <div className="flex bg-surface-hover rounded-lg p-0.5">
              <button onClick={() => setMeasureMode('distance')}
                className={`px-2.5 py-1 rounded-md text-[10px] font-semibold transition-colors ${measureMode === 'distance' ? 'bg-brand-blue text-white shadow' : 'text-text-tertiary hover:text-text-primary'}`}>
                <i className="icon-ruler text-xs mr-1"></i>Distance
              </button>
              <button onClick={() => setMeasureMode('area')}
                className={`px-2.5 py-1 rounded-md text-[10px] font-semibold transition-colors ${measureMode === 'area' ? 'bg-purple-500 text-white shadow' : 'text-text-tertiary hover:text-text-primary'}`}>
                <i className="icon-hexagon text-xs mr-1"></i>Area
              </button>
            </div>
            <div className="min-w-[96px] text-right">
              <div className="text-[9px] text-text-tertiary uppercase tracking-wider">{measureStats.points} pts</div>
              <div className="text-[11px] font-bold text-brand-blue leading-tight">
                {measureMode === 'area' && measureStats.points >= 3
                  ? `Area ${formatArea(measureStats.area)}`
                  : `Total ${formatDistance(measureStats.total)}`}
              </div>
            </div>
            <button onClick={measureUndo} title="Undo last point (right-click)"
              className="w-8 h-8 flex items-center justify-center rounded-lg bg-surface-hover/60 border border-surface-border text-text-tertiary hover:text-text-primary hover:bg-surface-elevated transition-colors">
              <i className="icon-undo-2 text-xs"></i>
            </button>
            <button onClick={measureClear} title="Clear points"
              className="w-8 h-8 flex items-center justify-center rounded-lg bg-surface-hover/60 border border-surface-border text-text-tertiary hover:text-status-critical hover:bg-surface-elevated transition-colors">
              <i className="icon-trash-2 text-xs"></i>
            </button>
            <button onClick={() => setMeasuring(false)} title="Finish (double-click)"
              className="px-3 h-8 rounded-lg bg-brand-blue/15 border border-brand-blue/40 text-brand-blue text-[11px] font-semibold hover:bg-brand-blue/25 transition-colors flex items-center gap-1">
              <i className="icon-check text-xs"></i>Done
            </button>
          </div>
        </div>
      )}

       {/* ── Selected school popup indicator ────────────────────────────── */}
       {selectedSchool && !fullscreen && (
         <div className="absolute top-16 right-3 z-[1000] sm:top-3 sm:right-3 animate-slide-right max-w-[calc(100vw-1.5rem)]">
           <div className="glass-panel-elevated px-3 py-2 flex items-center gap-3 max-w-[280px] sm:max-w-[320px]">
             <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${selectedSchool.health === 'good' ? 'bg-status-good' : selectedSchool.health === 'critical' ? 'bg-status-critical' : 'bg-status-warning'}`}></div>
             <div className="flex-1 min-w-0">
               <div className="text-xs font-medium text-text-primary truncate">{selectedSchool.name}</div>
               <div className="text-[9px] text-text-tertiary">{selectedSchool.constituency} · Score: {selectedSchool.score}%</div>
             </div>
             <button onClick={() => setSelectedSchool(null)} className="text-text-muted hover:text-text-primary"><i className="icon-x text-xs"></i></button>
           </div>
         </div>
       )}

      {/* ── Constituency Drawer ────────────────────────────────────────── */}
      {selectedConstituency && (
        <ConstituencyDrawer
          constituency={selectedConstituency}
          stats={constituencyStats[selectedConstituency.id]}
          schools={schools.filter(s => s.constituency === selectedConstituency.id)}
          onClose={() => setSelectedConstituency(null)}
          onSelectSchool={(s) => {
            setSelectedSchool(s); setSelectedConstituency(null); onSelectSchool(s);
            mapInstance.current?.flyTo([s.lat, s.lng], 19, { duration: 0.6 });
          }}
          onFilterConstituency={() => { setFilterConstituency(selectedConstituency.id); setSelectedConstituency(null); }}
        />
      )}

      {/* ── Fullscreen close button ────────────────────────────────────── */}
      {fullscreen && (
        <button onClick={() => setFullscreen(false)}
          className="fixed top-20 right-4 z-[2000] w-10 h-10 bg-surface-base/90 backdrop-blur-md border border-surface-border-medium rounded-lg flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover transition-all shadow-lg">
          <i className="icon-x text-sm"></i>
        </button>
      )}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════════
 * ConstituencyDrawer — Intelligence Panel
 * ════════════════════════════════════════════════════════════════════════════ */
function ConstituencyDrawer({ constituency, stats, schools, onClose, onSelectSchool, onFilterConstituency }) {
  if (!constituency || !stats) return null;
  const sortedSchools = [...(schools || [])].sort((a, b) => (a.score || 0) - (b.score || 0));

  return (
    <div className="absolute top-0 right-0 bottom-0 z-[1000] w-[360px] max-w-[90vw] animate-slide-right pointer-events-auto">
      <div className="h-full glass-panel-elevated rounded-l-2xl rounded-r-none overflow-hidden flex flex-col border-r-0 shadow-2xl">
        <div className="shrink-0 p-4 border-b border-surface-border">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-brand-gold/10 border border-brand-gold/20 flex items-center justify-center text-brand-gold text-sm font-bold">{constituency.name?.[0] || '?'}</div>
              <div><h3 className="text-sm font-bold text-text-primary">{constituency.name}</h3><span className="text-[10px] text-text-tertiary">Constituency · Kericho County</span></div>
            </div>
            <button onClick={onClose} className="w-7 h-7 flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover rounded-lg transition-colors"><i className="icon-x text-xs"></i></button>
          </div>
          <div className="flex items-center gap-3 mt-3">
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1"><span className="text-[10px] text-text-tertiary">Health Score</span><span className="text-sm font-bold text-text-primary">{stats.avgScore}</span></div>
              <div className="h-2 rounded-full bg-surface-hover overflow-hidden">
                <div className="h-full rounded-full transition-all duration-700" style={{ width: `${stats.avgScore}%`, background: stats.avgScore >= 75 ? '#10B981' : stats.avgScore >= 50 ? '#F59E0B' : '#DC2626' }}></div>
              </div>
            </div>
            <div className="text-right"><div className="text-[9px] text-text-tertiary">{stats.avgScore >= 50 ? `Above county avg (+${Math.max(0, stats.avgScore - 55)}%)` : 'Below county average'}</div></div>
          </div>
        </div>
        <div className="shrink-0 grid grid-cols-4 gap-0 border-b border-surface-border divide-x divide-surface-border">
          {[{ label: 'Schools', value: stats.total },{ label: 'Students', value: stats.students.toLocaleString() },{ label: 'Teachers', value: stats.teachers },{ label: 'Ratio', value: `${stats.ratio}:1` }].map(item => (
            <div key={item.label} className="py-3 text-center"><div className="text-sm font-bold text-text-primary">{item.value}</div><div className="text-[9px] text-text-tertiary uppercase tracking-wider mt-0.5">{item.label}</div></div>
          ))}
        </div>
        <div className="shrink-0 p-3 border-b border-surface-border">
          <h4 className="text-[10px] text-text-tertiary uppercase tracking-wider font-semibold mb-2">Health Distribution</h4>
          <div className="space-y-1.5">
            {[{ label: 'Good', color: '#10B981', count: stats.good },{ label: 'Fair', color: '#F59E0B', count: stats.warn },{ label: 'Critical', color: '#DC2626', count: stats.crit }].filter(h => h.count > 0).map(h => (
              <div key={h.label} className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full shrink-0" style={{ background: h.color }}></div>
                <span className="text-[11px] text-text-secondary flex-1">{h.label}</span>
                <span className="text-[11px] text-text-muted w-8 text-right">{h.count}</span>
                <div className="w-20 h-1.5 rounded-full bg-surface-hover overflow-hidden"><div className="h-full rounded-full" style={{ width: `${(h.count / Math.max(stats.total, 1)) * 100}%`, background: h.color }}></div></div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto scrollbar-thin p-3">
          <h4 className="text-[10px] text-text-tertiary uppercase tracking-wider font-semibold mb-2 flex items-center gap-1.5"><i className="icon-triangle-alert text-[9px] text-status-critical"></i>Priority Actions</h4>
          {sortedSchools.length === 0 && <div className="text-xs text-text-muted text-center py-4">No schools found in this constituency.</div>}
          <div className="space-y-1.5">
            {sortedSchools.slice(0, 8).map(s => (
              <button key={s.id} onClick={() => onSelectSchool(s)} className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-surface-hover transition-colors text-left group">
                <div className={`w-2 h-2 rounded-full shrink-0 ${s.health === 'good' ? 'bg-status-good' : s.health === 'critical' ? 'bg-status-critical' : 'bg-status-warning'}`}></div>
                <div className="flex-1 min-w-0"><div className="text-xs font-medium text-text-primary truncate group-hover:text-brand-blue transition-colors">{s.name}</div><div className="text-[10px] text-text-tertiary">{s.capacity?.students || 0} students · Ratio {s.capacity?.ratio || 'N/A'}</div></div>
                <div className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${s.health === 'good' ? 'badge-good' : s.health === 'critical' ? 'badge-critical' : 'badge-warning'}`}>{s.score}%</div>
              </button>
            ))}
          </div>
        </div>
        <div className="shrink-0 p-3 border-t border-surface-border flex gap-2">
          <button onClick={onFilterConstituency} className="flex-1 px-3 py-2 bg-brand-blue/10 border border-brand-blue/20 rounded-lg text-xs font-medium text-brand-blue hover:bg-brand-blue/20 transition-colors">View All in Constituency</button>
          <button onClick={onClose} className="px-3 py-2 bg-surface-hover border border-surface-border rounded-lg text-xs font-medium text-text-secondary hover:text-text-primary transition-colors">Close</button>
        </div>
      </div>
    </div>
  );
}
