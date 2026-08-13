/* KEDIS 3D spatial intelligence surface.
 * Mapbox GL JS + Mapbox styles (satellite-streets / dark vector). Optimized
 * for mobile/low-power devices while retaining the AI map controller used by VIA.
 *
 * Accepts external props: mode, terrain, pitch, onPitchChange, onModeChange, onTerrainToggle
 * Internal UI controls removed — handled by floating panels in the immersive layout.
 */
const { useEffect, useRef, useState, useMemo, useCallback } = React;

const G3D_HEALTH = {
  good: { color: '#10B981', label: 'Good' },
  warning: { color: '#F59E0B', label: 'Fair' },
  critical: { color: '#EF4444', label: 'Critical' },
};

function g3dEscape(value) {
  return String(value ?? '').replace(/[&<>\"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '\"':'&quot;', "'":'&#39;' }[c]));
}

function boundsPolygon(c) {
  const b = c?.bounds;
  if (!b || b.length < 2) return null;
  const [[swLat, swLng], [neLat, neLng]] = b;
  return [[swLng, swLat], [neLng, swLat], [neLng, neLat], [swLng, neLat], [swLng, swLat]];
}

function schoolSquare(lng, lat, radius = 0.0012) {
  return [[
    [lng-radius, lat-radius], [lng+radius, lat-radius],
    [lng+radius, lat+radius], [lng-radius, lat+radius],
    [lng-radius, lat-radius]
  ]];
}

/* ── Geospatial math (haversine) — straight-line distance between coords ── */
function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (Number(lat2) - Number(lat1)) * Math.PI / 180;
  const dLng = (Number(lng2) - Number(lng1)) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(Number(lat1) * Math.PI / 180) * Math.cos(Number(lat2) * Math.PI / 180) *
    Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/* Camera altitude (metres) for the globe HUD — Mapbox GL JS has NO
 * getCameraAltitude (that method is MapLibre-only), so derive it from Web
 * Mercator geometry instead of trusting the engine:
 *   metresPerPixel = 156543.03392 * cos(lat) / 2^zoom   (world circumference / 2^zoom)
 *   camera altitude ≈ metresPerPixel * viewportHeight / cos(pitch)
 * This is the same maths Mapbox uses internally for its globe altitude readout,
 * so the HUD stays accurate after the engine swap. Returns null if the map is
 * not ready rather than throwing. */
function cameraAltitudeMeters(map) {
  try {
    const zoom = map.getZoom();
    const lat = map.getCenter().lat * Math.PI / 180;
    const mpp = 156543.03392 * Math.cos(lat) / Math.pow(2, zoom);
    const vh = map.getContainer().clientHeight || 600;
    const pitch = map.getPitch() * Math.PI / 180;
    return mpp * vh / Math.max(Math.cos(pitch), 0.1);
  } catch (_) { return null; }
}

/* Free basemap sources — see components/map-tiles.js. Mapbox-hosted styles
 * were token-gated; the public token now returns 403, so the aerial and
 * standard views use keyless Esri imagery + CARTO dark tiles instead. Both
 * project with Web Mercator (EPSG:3857), so school markers align exactly. */
const MAPBOX_STYLES = {
  aerial: window.KEDIS_TILES.aerial,
  standard: window.KEDIS_TILES.standard,
};

/* Token-free fallback basemap (OpenStreetMap raster tiles). Used whenever the
 * Mapbox token is missing/stubbed/invalid or style requests get auth errors —
 * the map NEVER hard-fails: it degrades to OSM instead. */
const OSM_STYLE = {
  version: 8,
  sources: {
    osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, attribution: '© OpenStreetMap contributors', maxzoom: 19 },
  },
  layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
};

/* A real Mapbox public token is ~90+ chars starting with pk. Stub/truncated
 * tokens (e.g. 'pk.eyJ1Ij...q1sQ') must not be trusted. */
const hasValidMapboxToken = () => {
  try {
    const t = (window.KEDIS_MAP_CONFIG || {}).mapboxToken || '';
    return typeof t === 'string' && t.startsWith('pk.') && t.length > 40;
  } catch (_) { return false; }
};

// ── URL hash state (#z=zoom/lat/lng&mode=&s=) — shareable, back-button, refresh-proof ──
function hashRead() {
  try {
    const h = new URLSearchParams(window.location.hash.slice(1));
    const out = {};
    const z = h.get('z');
    if (z) { const [zoom, lat, lng] = String(z).split('/').map(Number); if ([zoom, lat, lng].every(Number.isFinite)) out.camera = { zoom, lat, lng }; }
    const mode = h.get('mode');
    if (['health','risk','capacity','off'].includes(mode)) out.mode = mode;
    const s = h.get('s');
    if (s) out.schoolId = String(s);
    return out;
  } catch (_) { return {}; }
}

function hashWrite(parts) {
  try {
    const params = new URLSearchParams();
    Object.entries(parts).forEach(([k, v]) => { if (v != null && v !== '') params.set(k, v); });
    const next = params.toString() ? '#' + params.toString() : '';
    if (window.location.hash !== next) history.replaceState(null, '', next);
  } catch (_) {}
}

/* ── HDX spatial reference layers (Phase 1) ──────────────────────────────────
 * Toggleable reference overlays fed by api/spatial-layers.js: subcounty
 * boundaries, health facilities, rivers, water bodies, roads, settlements.
 * Sources are created empty + hidden on every style.load (idempotent — same
 * pattern as the population choropleth), then setData'd from the layer state,
 * so the overlays survive view switches. `state` = spatialLayersRef.current:
 *   { [layer]: { fc, visible, count, note } }                              */
const SPATIAL_LAYER_META = [
  { key: 'subcounties', label: 'Subcounties', icon: 'icon-map-pin' },
  { key: 'facilities', label: 'Health facilities', icon: 'icon-plus-square' },
  { key: 'rivers', label: 'Rivers', icon: 'icon-waves' },
  { key: 'waterbodies', label: 'Water bodies', icon: 'icon-droplets' },
  { key: 'roads', label: 'Roads', icon: 'icon-route' },
  { key: 'settlements', label: 'Settlements', icon: 'icon-home' },
];

function addSpatialLayerGroups(map, state) {
  const st = key => state[key] || { fc: null, visible: false, count: 0 };
  /* Smooth opacity fade on show/hide instead of a hard visibility toggle — a
   * layer's paint opacity is ramped via rAF (GPU-paced), then the layout
   * visibility flips to 'none' only once fully hidden. Targets are cached per
   * layer from its base paint value so the fade always returns to the exact
   * styled opacity. */
  const fadeTargets = {};
  const OPACITY_PROP = { fill: 'fill-opacity', line: 'line-opacity', circle: 'circle-opacity', symbol: 'text-opacity' };
  const fadeSetVis = (layers, key) => {
    const show = st(key).visible;
    const dur = show ? 320 : 260;
    layers.forEach(l => {
      const ly = map.getLayer(l);
      if (!ly) return;
      const prop = OPACITY_PROP[ly.type];
      if (!prop) { map.setLayoutProperty(l, 'visibility', show ? 'visible' : 'none'); return; }
      if (fadeTargets[l] == null) {
        const v = map.getPaintProperty(l, prop);
        fadeTargets[l] = (typeof v === 'number' && isFinite(v)) ? v : 1;
      }
      const base = fadeTargets[l];
      const from = show ? 0 : (Number(map.getPaintProperty(l, prop)) || base);
      const to = show ? base : 0;
      map.setLayoutProperty(l, 'visibility', 'visible');
      const t0 = performance.now();
      const step = now => {
        const t = Math.min(1, (now - t0) / dur);
        const eased = 1 - Math.pow(1 - t, 3);
        try { map.setPaintProperty(l, prop, from + (to - from) * eased); } catch (_) {}
        if (t < 1) requestAnimationFrame(step);
        else if (!show) { try { map.setLayoutProperty(l, 'visibility', 'none'); } catch (_) {} }
      };
      requestAnimationFrame(step);
    });
  };
  const setVis = (layers, key) => fadeSetVis(layers, key);
  const applyData = (sourceId, key) => {
    const s = map.getSource(sourceId);
    const d = st(key).fc;
    if (s && d) s.setData(d);
  };

  // Subcounty boundaries — subtle cyan fill + dashed stroke + labels
  if (!map.getSource('kedis-layer-subcounties')) {
    map.addSource('kedis-layer-subcounties', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'kedis-layer-subcounties-fill', type: 'fill', source: 'kedis-layer-subcounties', paint: { 'fill-color': '#22D3EE', 'fill-opacity': 0.08 } });
    map.addLayer({ id: 'kedis-layer-subcounties-line', type: 'line', source: 'kedis-layer-subcounties', paint: { 'line-color': '#67E8F9', 'line-width': 1.3, 'line-opacity': 0.75, 'line-dasharray': [2, 1.6] } });
    map.addLayer({ id: 'kedis-layer-subcounties-labels', type: 'symbol', source: 'kedis-layer-subcounties', minzoom: 9, layout: { 'text-field': ['get', 'name'], 'text-size': 10.5, 'text-letter-spacing': 0.04, 'text-allow-overlap': false }, paint: { 'text-color': '#CFFAFE', 'text-halo-color': '#0B1220', 'text-halo-width': 1.6 } });
  }
  setVis(['kedis-layer-subcounties-fill', 'kedis-layer-subcounties-line', 'kedis-layer-subcounties-labels'], 'subcounties');
  applyData('kedis-layer-subcounties', 'subcounties');

  // Health facilities — circles tinted by facility type
  if (!map.getSource('kedis-layer-facilities')) {
    map.addSource('kedis-layer-facilities', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({
      id: 'kedis-layer-facilities', type: 'circle', source: 'kedis-layer-facilities', minzoom: 8,
      paint: {
        'circle-color': ['match', ['downcase', ['coalesce', ['get', 'type'], '']],
          'hospital', '#EF4444', 'clinic', '#F59E0B', 'dispensary', '#A78BFA', 'health centre', '#F472B6', '#2DD4BF'],
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 4.5, 13, 7],
        'circle-opacity': 0.92,
        'circle-stroke-color': '#0B1220', 'circle-stroke-width': 1.2,
      },
    });
  }
  setVis(['kedis-layer-facilities'], 'facilities');
  applyData('kedis-layer-facilities', 'facilities');

  // Rivers — blue lines
  if (!map.getSource('kedis-layer-rivers')) {
    map.addSource('kedis-layer-rivers', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'kedis-layer-rivers', type: 'line', source: 'kedis-layer-rivers', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#38BDF8', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1, 13, 2.6], 'line-opacity': 0.85 } });
  }
  setVis(['kedis-layer-rivers'], 'rivers');
  applyData('kedis-layer-rivers', 'rivers');

  // Water bodies — translucent fills
  if (!map.getSource('kedis-layer-waterbodies')) {
    map.addSource('kedis-layer-waterbodies', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'kedis-layer-waterbodies', type: 'fill', source: 'kedis-layer-waterbodies', paint: { 'fill-color': '#38BDF8', 'fill-opacity': 0.35 } });
    map.addLayer({ id: 'kedis-layer-waterbodies-line', type: 'line', source: 'kedis-layer-waterbodies', paint: { 'line-color': '#7DD3FC', 'line-width': 1, 'line-opacity': 0.5 } });
  }
  setVis(['kedis-layer-waterbodies', 'kedis-layer-waterbodies-line'], 'waterbodies');
  applyData('kedis-layer-waterbodies', 'waterbodies');

  // Roads — graded by class
  if (!map.getSource('kedis-layer-roads')) {
    map.addSource('kedis-layer-roads', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({
      id: 'kedis-layer-roads', type: 'line', source: 'kedis-layer-roads', layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': ['match', ['downcase', ['coalesce', ['get', 'type'], '']],
          'motorway', '#FCA5A5', 'trunk', '#FCA5A5', 'primary', '#CBD5E1', 'secondary', '#94A3B8', 'tertiary', '#64748B', '#475569'],
        'line-width': ['interpolate', ['linear'], ['zoom'], 8,
          ['match', ['downcase', ['coalesce', ['get', 'type'], '']], 'motorway', 2.2, 'trunk', 2.2, 'primary', 2, 'secondary', 1.5, 'tertiary', 1.1, 0.9],
          13,
          ['match', ['downcase', ['coalesce', ['get', 'type'], '']], 'motorway', 4, 'trunk', 4, 'primary', 3.4, 'secondary', 2.6, 'tertiary', 1.8, 1.2]],
        'line-opacity': 0.7,
      },
    });
  }
  setVis(['kedis-layer-roads'], 'roads');
  applyData('kedis-layer-roads', 'roads');

  // Settlements — small points
  if (!map.getSource('kedis-layer-settlements')) {
    map.addSource('kedis-layer-settlements', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'kedis-layer-settlements', type: 'circle', source: 'kedis-layer-settlements', minzoom: 9, paint: { 'circle-color': '#F472B6', 'circle-radius': 3, 'circle-opacity': 0.9, 'circle-stroke-color': '#0B1220', 'circle-stroke-width': 1 } });
  }
  setVis(['kedis-layer-settlements'], 'settlements');
  applyData('kedis-layer-settlements', 'settlements');
}

function SpatialView3D({
  schools = [],
  constituencies = [],
  onSelectSchool,
  // External control props (immersive layout) — when provided, internal UI controls are hidden
  mode: externalMode,
  terrain: externalTerrain,
  pitch: externalPitch,
  onPitchChange,
  onModeChange,
  onTerrainToggle,
}) {
  const mapEl = useRef(null);
  const mapRef = useRef(null);
  const bootRetriesRef = useRef(0);
  const [ready, setReady] = useState(false);
  const [mapError, setMapError] = useState(null);
  const [retryKey, setRetryKey] = useState(0);
  const [internalMode, setInternalMode] = useState('health');
  const [internalTerrain, setInternalTerrain] = useState(false);
  const [internalPitch, setInternalPitch] = useState(58);
  const [healthFilter, setHealthFilterState] = useState('all');
  const [selected, setSelected] = useState(null);
  // Layers chip UI (reference overlays) — tick forces a re-render after toggles
  const [layersOpen, setLayersOpen] = useState(false);
  const [layersTick, setLayersTick] = useState(0);
  const hlRef = useRef(new Set());
  // WorldPop density choropleth — survives style swaps via the boot block below.
  const populationRef = useRef(null);
  const populationVisibleRef = useRef(true);
  // HDX spatial reference layers (subcounties/facilities/rivers/waterbodies/roads/settlements)
  const spatialLayersRef = useRef({});
  // Single source of truth for the choropleth layers (boot block + controller).
  const addPopulationLayers = (map, fc) => {
    const data = fc || { type: 'FeatureCollection', features: [] };
    if (!map.getSource('kedis-population')) {
      map.addSource('kedis-population', { type: 'geojson', data });
      map.addLayer({
        id: 'kedis-population-fill', type: 'fill', source: 'kedis-population',
        paint: {
          'fill-color': ['case', ['all', ['has', 'densityKm2'], ['>', ['coalesce', ['get', 'densityKm2'], 0], 0]],
            ['interpolate', ['linear'], ['get', 'densityKm2'], 100, '#ffffcc', 300, '#fec44f', 700, '#fe9929', 1500, '#ec7014', 3000, '#cc4c02'], 'rgba(0,0,0,0)'],
          'fill-opacity': 0.45,
        },
      });
      map.addLayer({ id: 'kedis-population-line', type: 'line', source: 'kedis-population', paint: { 'line-color': '#FCD34D', 'line-width': 1, 'line-opacity': 0.55 } });
      map.addLayer({
        id: 'kedis-population-labels', type: 'symbol', source: 'kedis-population', minzoom: 9,
        layout: { 'text-field': ['format', ['get', 'name'], {}, '\n', {}, ['concat', ['to-string', ['coalesce', ['get', 'densityKm2'], 0]], '/km²'], { 'font-scale': 0.6 }], 'text-size': 11, 'text-line-height': 1.2, 'text-allow-overlap': false },
        paint: { 'text-color': '#FFFBEB', 'text-halo-color': '#0B1220', 'text-halo-width': 1.6 },
      });
    } else {
      map.getSource('kedis-population').setData(data);
    }
    const vis = populationVisibleRef.current ? 'visible' : 'none';
    ['kedis-population-fill', 'kedis-population-line', 'kedis-population-labels'].forEach(l => { if (map.getLayer(l)) map.setLayoutProperty(l, 'visibility', vis); });
  };

  /* View + live-camera HUD state: which base view is active (aerial/standard/
   * terrain/globe) and the rAF-throttled zoom + real camera altitude (km,
   * via cameraAltitudeMeters() — metres above the ellipsoid. */
  const [viewState, setViewState] = useState('aerial');
  const [cam, setCam] = useState({ zoom: null, altKm: null });
  const viewRef = useRef('aerial');
  viewRef.current = viewState;

  // Mutable refs so the stable controller singleton always reads current data
  // without being re-created (and mid-flight commands dropped) on every refresh.
  const schoolsRef = useRef(schools);
  schoolsRef.current = schools;
  const constituenciesRef = useRef(constituencies);
  constituenciesRef.current = constituencies;
  const modeRef = useRef(null);
  const onSelectSchoolRef = useRef(onSelectSchool);
  onSelectSchoolRef.current = onSelectSchool;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  // VIA-driveable overlay state (markers / lines / POIs / user dot)
  const markersRef = useRef([]);
  const linesRef = useRef([]);
  const poisRef = useRef([]);
  const userDotRef = useRef(null);
  // Monotonic marker id counter — ids must never be re-derived from array
  // length, or removing a marker would let a new one reuse a freed id and
  // removeMarker by id would delete two features at once.
  const markerSeqRef = useRef(0);
  // Mapillary coverage layer visibility (persists across Mapbox style swaps)
  const mapillaryOnRef = useRef(false);
  // Re-applies the KEDIS overlay stack after every setStyle (style.load)
  const initOverlaysRef = useRef(null);

  // Use external props when provided, fall back to internal state
  const hasExternalControls = externalMode !== undefined || externalTerrain !== undefined || externalPitch !== undefined;
  const mode = externalMode ?? internalMode;
  const terrain = externalTerrain ?? internalTerrain;
  const pitch = externalPitch ?? internalPitch;
  modeRef.current = mode;

  const setMode = useCallback((m) => {
    if (onModeChange) onModeChange(m);
    else setInternalMode(m);
  }, [onModeChange]);

  const setTerrainFn = useCallback((v) => {
    if (onTerrainToggle) onTerrainToggle();
    else setInternalTerrain(prev => !prev);
  }, [onTerrainToggle]);

  const setPitch = useCallback((fn) => {
    const base = externalPitch ?? internalPitch;
    const newVal = typeof fn === 'function' ? fn(base) : fn;
    if (onPitchChange) onPitchChange(newVal);
    else setInternalPitch(newVal);
  }, [onPitchChange, externalPitch, internalPitch]);

  const deviceProfile = useMemo(() => {
    const mobile = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches;
    const cores = typeof navigator !== 'undefined' ? Number(navigator.hardwareConcurrency || 8) : 8;
    const reducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    return {
      mobile,
      lowPower: mobile || cores <= 4 || reducedMotion,
      duration: reducedMotion ? 1 : (mobile ? 600 : 1100),
      /* Zoom ceiling: Mapbox satellite + dark vector both serve valid tiles to
       * z22, so 21 is the deepest useful zoom on desktop; mobile caps at 20 to
       * protect low-end GPUs. This takes the map from ~50 m (old z18–20) down
       * to ~5 m ground resolution at z21 (≈ 3 m/px at Kericho's latitude). */
      maxZoom: mobile ? 20 : 21,
    };
  }, []);

  const validSchools = useMemo(() => schools.filter(s => Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lng))), [schools]);

  // Health filter applies at the SOURCE level (not per-layer) so clusters,
  // columns, and pins all stay consistent — one filter, everywhere.
  const filteredSchools = useMemo(() => {
    if (!healthFilter || healthFilter === 'all') return validSchools;
    return validSchools.filter(s => String(s.health).toLowerCase() === healthFilter);
  }, [validSchools, healthFilter]);

  const schoolGeoJSON = useMemo(() => ({
    type: 'FeatureCollection',
    features: filteredSchools.map(s => {
      const ratio = Number.parseFloat(String(s.capacity?.ratio || '0')) || 0;
      return {
        type: 'Feature', id: String(s.id),
        geometry: { type: 'Point', coordinates: [Number(s.lng), Number(s.lat)] },
        properties: {
          id: String(s.id), name: s.name || '', health: s.health || 'warning', score: Number(s.score || 0),
          students: Number(s.capacity?.students || 0), teachers: Number(s.capacity?.teachers || 0),
          ratio,
          /* Staffing stress band — the capacity ring on the pin:
           * unknown (no data / 0 staff — never shown as ok), ok (≤ national
           * 25:1), stress (26-40:1), crisis (> 40:1). */
          ratioBand: ratio <= 0 ? 'unknown' : ratio <= 25 ? 'ok' : ratio <= 40 ? 'stress' : 'crisis',
          constituency: s.constituency || '', phase: s.phase || '', hl: false
        }
      };
    })
  }), [filteredSchools]);

  // Highlight state lives in the source data (hl property), NOT feature-state:
  // feature-state expressions are only valid in paint properties, and icon-image
  // is a layout property — using it there made the expression invalid.
  // Component-level so both the map-init effect (pin click) and the controller
  // effect (highlightSchools/selectSchool) can call it.
  const applyHighlights = useCallback(wanted => {
    const map = mapRef.current;
    if (!map) return;
    const src = map.getSource('kedis-schools');
    if (!src) return;
    let changed = false;
    const features = schoolGeoJSON.features.map(f => {
      const hl = wanted.has(String(f.properties.id));
      if (hl !== f.properties.hl) { changed = true; return { ...f, properties: { ...f.properties, hl } }; }
      return f;
    });
    if (changed) src.setData({ ...schoolGeoJSON, features });
  }, [schoolGeoJSON]);

  const applyHighlightsRef = useRef(applyHighlights);
  applyHighlightsRef.current = applyHighlights;

  const columnGeoJSON = useMemo(() => ({
    type: 'FeatureCollection',
    features: filteredSchools.map(s => {
      const ratio = Number.parseFloat(String(s.capacity?.ratio || '0')) || 0;
      const score = Number(s.score || 0);
      const students = Number(s.capacity?.students || 0);
      let height = 30;
      let colHealth = s.health || 'warning';

      if (mode === 'risk') {
        height = Math.max(40, (100 - score) * 22);
      } else if (mode === 'capacity') {
        height = Math.max(30, Math.min(900, students / 3));
        colHealth = ratio > 40 ? 'critical' : ratio > 25 ? 'warning' : 'good';
      } else if (mode === 'infrastructure') {
        height = Math.max(40, (100 - score) * 20);
        colHealth = score < 50 ? 'critical' : score < 75 ? 'warning' : 'good';
      } else if (mode === 'population') {
        height = Math.max(30, Math.min(900, students / 2.5));
      } else if (mode === 'data_quality') {
        height = (!s.lat || !s.lng || score === 0) ? 400 : 80;
        colHealth = (!s.lat || !s.lng || score === 0) ? 'critical' : 'good';
      } else if (mode === 'field_operations') {
        height = s.health === 'critical' ? 350 : 120;
        colHealth = s.health === 'critical' ? 'critical' : 'good';
      } else {
        height = Math.max(30, Math.min(900, ratio * 28));
      }

      return {
        type: 'Feature', id: String(s.id),
        geometry: { type: 'Polygon', coordinates: schoolSquare(Number(s.lng), Number(s.lat)) },
        properties: { id: String(s.id), health: colHealth, height }
      };
    })
  }), [filteredSchools, mode]);

  const constituencyGeoJSON = useMemo(() => {
    const grouped = new Map();
    schools.forEach(s => {
      const key = String(s.constituency ?? '');
      const current = grouped.get(key) || { count: 0, score: 0 };
      current.count += 1;
      current.score += Number(s.score || 0);
      grouped.set(key, current);
    });
    return {
      type: 'FeatureCollection',
      features: constituencies.map(c => {
        const polygon = boundsPolygon(c);
        if (!polygon) return null;
        const stats = grouped.get(String(c.id)) || { count: 0, score: 0 };
        const avg = stats.count ? Math.round(stats.score / stats.count) : 0;
        return {
          type: 'Feature', id: String(c.id), geometry: { type: 'Polygon', coordinates: [polygon] },
          properties: { id: c.id, name: c.name || c.id, avgScore: avg, schools: stats.count }
        };
      }).filter(Boolean)
    };
  }, [constituencies, schools]);

  useEffect(() => {
    if (!mapEl.current || mapRef.current) return;

    // Mapbox GL JS is NOT loaded anywhere else on the dashboard page — the old
    // SpatialView.js runtime bridge that injected it was dropped in the esbuild
    // migration. So the 3D view must bootstrap the WebGL engine itself: load
    // Mapbox GL from two CDNs, then fall back to MapLibre GL (free, API
    // compatible) so the map NEVER fails to load. KEDIS overlays work on any
    // of them.
    if (typeof window.mapboxgl === 'undefined') {
      const bootMapEngine = () => {
        let settled = false;
        const setEngine = lib => { if (settled) return; settled = true; window.mapboxgl = lib; setRetryKey(k => k + 1); };
        const loadScript = src => new Promise((resolve, reject) => {
          if (document.querySelector(`script[data-kedis-mapsrc="${src}"]`)) return resolve();
          const s = document.createElement('script');
          s.src = src; s.async = true; s.dataset.kedisMapsrc = src;
          const timer = setTimeout(() => { s.onload = s.onerror = null; reject(new Error('timeout')); }, 15000);
          s.onload = () => { clearTimeout(timer); resolve(); };
          s.onerror = () => { clearTimeout(timer); reject(new Error('error')); };
          document.head.appendChild(s);
        });
        const cssHref = 'https://unpkg.com/mapbox-gl@3.7.0/dist/mapbox-gl.css';
        if (!document.querySelector('link[data-kedis-mapbox-css]')) {
          const link = document.createElement('link');
          link.rel = 'stylesheet'; link.href = cssHref; link.dataset.kedisMapboxCss = '1';
          document.head.appendChild(link);
        }
        const cdn = [
          'https://unpkg.com/mapbox-gl@3.7.0/dist/mapbox-gl.js',
          'https://cdn.jsdelivr.net/npm/mapbox-gl@3.7.0/dist/mapbox-gl.js',
        ];
        (async () => {
          for (const src of cdn) {
            if (window.mapboxgl) { setEngine(window.mapboxgl); return; }
            try { await loadScript(src); if (window.mapboxgl) { setEngine(window.mapboxgl); return; } } catch (_) {}
          }
          const mlCdn = [
            'https://unpkg.com/maplibre-gl@3.6.2/dist/maplibre-gl.js',
            'https://cdn.jsdelivr.net/npm/maplibre-gl@3.6.2/dist/maplibre-gl.js',
          ];
          for (const src of mlCdn) {
            if (window.maplibregl) { setEngine(window.maplibregl); return; }
            try { await loadScript(src); if (window.maplibregl) { setEngine(window.maplibregl); return; } } catch (_) {}
          }
        })();
      };
      bootMapEngine();
      const wait = setInterval(() => {
        if (typeof window.mapboxgl !== 'undefined') {
          clearInterval(wait);
          setRetryKey(k => k + 1);
        }
      }, 200);
      const bail = setTimeout(() => {
        clearInterval(wait);
        if (!mapRef.current) setRetryKey(k => k + 1); // keep retrying — no hard error
      }, 30000);
      return () => { clearInterval(wait); clearTimeout(bail); };
    }

    // Defensive: ensure the token is set even if the runtime loader raced us.
    try { const cfg = window.KEDIS_MAP_CONFIG || {}; if (cfg.mapboxToken) window.mapboxgl.accessToken = cfg.mapboxToken; } catch (_) {}

    let active = true;
    // Do not hard-fail the map. If the primary style takes too long (bad token,
    // throttled CDN), swap to the token-free OSM basemap instead of an error state.
    const loadTimer = setTimeout(() => {
      if (active && mapRef.current && !mapRef.current.loaded()) {
        try { mapRef.current.setStyle(OSM_STYLE); } catch (_) {}
      }
    }, 12000);

    /* Re-usable KEDIS overlay stack (sprites, sources, layers, handlers).
     * Runs on the first 'load' AND after every setStyle ('style.load'), because
     * Mapbox GL replaces ALL sources/layers when the style changes. Everything
     * here is idempotent: sources/layers are only created when absent, event
     * handlers bind once, and every overlay's setData is re-pushed so live
     * VIA markers/school data survive a view switch. */
    const bootedRef = { once: false, handlers: false };

    /* Creates the Mapbox GL map and wires the first-load hook. */
    const boot = () => {
      if (!active || mapRef.current) return;
      /* WebGL can be unavailable (VMs, remote desktops, old GPUs). A throw
       * here would unmount the entire React tree (effect error), killing every
       * HUD widget with the map. Guard it: keep the widgets alive and let the
       * 'warming up' state retry periodically instead. */
      if (!mapEl.current) return;
      let map = null;
      try {
        const baseStyle = hasValidMapboxToken() ? MAPBOX_STYLES.aerial : OSM_STYLE;
        map = new mapboxgl.Map({
          container: mapEl.current,
          style: baseStyle,
          center: [35.28, -0.37],
          zoom: 8.8,
          pitch: deviceProfile.mobile ? 48 : pitch,
          bearing: -12,
          maxPitch: deviceProfile.mobile ? 68 : 72,
          maxZoom: deviceProfile.maxZoom,
          attributionControl: true,
          antialias: false,
        cooperativeGestures: false,
        fadeDuration: deviceProfile.lowPower ? 0 : 300,
      });
      map.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }), 'bottom-right');
      map.addControl(new mapboxgl.ScaleControl({ maxWidth: 120, unit: 'metric' }), 'bottom-left');

      // Suppress known harmless vector tile decoder warnings from third-party tiles,
      // and auto-degrade to the OSM basemap on Mapbox auth/tile failures instead of
      // surfacing a fatal error.
      let feltAuthError = false;
      map.on('error', e => {
        const msg = e?.error?.message || e?.message || '';
        if (msg.includes('Unimplemented type') || msg.includes('Aborted') || msg.includes('not supported on globe')) return;
        const authish = /401|403|forbidden|unauthori|invalid token|access token|style does not exist|missing\.access/i.test(msg);
        if (authish && !feltAuthError && mapRef.current) {
          feltAuthError = true;
          try { mapRef.current.setStyle(OSM_STYLE); } catch (_) {}
          return;
        }
        console.warn('[mapbox]', msg);
      });

      mapRef.current = map;
      initOverlaysRef.current = initKedisOverlays;
      map.on('load', () => initKedisOverlays(map));
      } catch (err) {
        /* WebGL/boot failure — do NOT unmount the tree. Show the soft
         * 'warming up' state and retry with backoff (capped — a machine
         * that genuinely cannot do WebGL shouldn't spam forever). */
        console.warn('[KEDIS map] boot failed (will retry):', err?.message || err);
        mapRef.current = null;
        bootRetriesRef.current = (bootRetriesRef.current || 0) + 1;
        const delay = Math.min(6000 * Math.pow(1.6, bootRetriesRef.current - 1), 30000);
        setTimeout(() => { if (active && bootRetriesRef.current < 8) setRetryKey(k => k + 1); }, delay);
      }
    };

    /* Re-usable KEDIS overlay stack (sprites, sources, layers, handlers).
     * Runs on the first 'load' AND after every setStyle ('style.load'), because
     * Mapbox GL replaces ALL sources/layers when the style changes. Everything
     * here is idempotent: sources/layers are only created when absent, event
     * handlers bind once, and every overlay's setData is re-pushed so live
     * VIA markers/school data survive a view switch. */
    const initKedisOverlays = map => {
      // Default to mercator — the satellite/dark styles are mercator-designed and
      // render reliably; globe is opt-in via setView('globe').
      try { map.setProjection({ type: 'mercator' }); } catch (_) {}
      try { map.setFog(null); } catch (_) {}

        try {
          if (!map.hasImage('circle-11')) {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 24;
            const ctx = canvas.getContext('2d');
            ctx.beginPath();
            ctx.arc(12, 12, 5.5, 0, Math.PI * 2);
            ctx.fillStyle = '#94A3B8';
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#0B1220';
            ctx.stroke();
            map.addImage('circle-11', canvas);
          }
        } catch (_) {}

        try {
          /* Health + capacity school pins (canvas sprites).
           * Pin BODY color = school health (critical/warning/good);
           * RING around the head = staffing-ratio band (grey = no data/0 staff,
           * ok ≤25:1, stress 26-40:1, crisis >40:1); pin SIZE scales with
           * enrollment (data-driven icon-size on the layer). 3 health × 4 ratio
           * bands × normal/highlight = 24 sprites. */
          const pinColors = { critical: '#EF4444', warning: '#F59E0B', good: '#10B981' };
          const bandColors = { unknown: '#64748B', ok: '#10B981', stress: '#F59E0B', crisis: '#EF4444' };
          /* Satellite-readable pin sprites (the aerial view is the default, so
           * pins must pop on bright imagery): soft drop shadow under the base,
           * white halo collar behind the head (the key contrast trick), a
           * thin staffing-ratio ring, dark outline, white core dot. The -hl
           * variant (selected/focused) gets a brighter halo + white head ring. */
          Object.keys(pinColors).forEach(k => {
            Object.keys(bandColors).forEach(b => {
              ['', '-hl'].forEach(sfx => {
                const imgName = 'pin-' + k + '-' + b + sfx;
                if (map.hasImage(imgName)) return;
                const c = document.createElement('canvas');
                c.width = 80; c.height = 100;
                const g = c.getContext('2d');
                const cx = 40, headY = 34, R = 23, tipY = 94, fill = pinColors[k];
                // 1. Drop shadow — lifts the pin off the imagery
                g.beginPath(); g.ellipse(cx, tipY + 1, 17, 5, 0, 0, Math.PI * 2);
                g.fillStyle = 'rgba(0,0,0,0.4)'; g.fill();
                // 2. White halo collar behind the head
                g.beginPath(); g.arc(cx, headY, R + 8, 0, Math.PI * 2);
                g.fillStyle = sfx ? 'rgba(255,255,255,1)' : 'rgba(255,255,255,0.92)'; g.fill();
                // 3. Staffing-ratio ring (thin, sits on the collar)
                g.beginPath(); g.arc(cx, headY, R + 8, 0, Math.PI * 2);
                g.lineWidth = 3.5; g.strokeStyle = bandColors[b]; g.stroke();
                // 4. Pointer
                g.beginPath(); g.moveTo(cx - 13, headY + 8); g.lineTo(cx, tipY); g.lineTo(cx + 13, headY + 8); g.closePath();
                g.fillStyle = fill; g.fill();
                g.lineWidth = 3; g.strokeStyle = '#0B1220'; g.stroke();
                // 5. Head
                g.beginPath(); g.arc(cx, headY, R, 0, Math.PI * 2);
                g.fillStyle = fill; g.fill();
                g.lineWidth = sfx ? 4 : 3; g.strokeStyle = sfx ? '#FFFFFF' : '#0B1220'; g.stroke();
                // 6. Core dot
                g.beginPath(); g.arc(cx, headY, 7, 0, Math.PI * 2);
                g.fillStyle = sfx ? '#FFFFFF' : 'rgba(255,255,255,0.95)'; g.fill();
                map.addImage(imgName, c);
              });
            });
          });
        } catch (_) {}

        /* MAPILLARY STREET-LEVEL IMAGERY COVERAGE — optional overlay, hidden
         * until the operator or VIA toggles it (controller.setMapillary).
         * mly1_public vector tiles expose: overview (z0-5 points), sequence
         * (z6-14 lines) and image (z14 points) layers. The token is required
         * as a query param on every tile request. */
        try {
          const mlyToken = (window.KEDIS_MAP_CONFIG || {}).mapillaryToken || '';
          if (mlyToken && !map.getSource('kedis-mapillary')) {
            map.addSource('kedis-mapillary', {
              type: 'vector',
              tiles: [`https://tiles.mapillary.com/maps/vtp/mly1_public/2/{z}/{x}/{y}?access_token=${mlyToken}`],
              minzoom: 0,
              maxzoom: 14,
              attribution: 'Mapillary'
            });
          }
          if (mlyToken && !map.getLayer('kedis-mapillary-seq')) {
            map.addLayer({ id: 'kedis-mapillary-seq', type: 'line', source: 'kedis-mapillary', 'source-layer': 'sequence', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#F472B6', 'line-width': 2, 'line-opacity': 0.5, 'line-dasharray': [1, 2] } });
          }
          if (mlyToken && !map.getLayer('kedis-mapillary-img')) {
            map.addLayer({ id: 'kedis-mapillary-img', type: 'circle', source: 'kedis-mapillary', 'source-layer': 'image', minzoom: 14, maxzoom: 14, paint: { 'circle-color': '#F472B6', 'circle-radius': 3.5, 'circle-opacity': 0.85, 'circle-stroke-color': '#0B1220', 'circle-stroke-width': 1 } });
          }
          if (map.getLayer('kedis-mapillary-seq')) map.setLayoutProperty('kedis-mapillary-seq', 'visibility', mapillaryOnRef.current ? 'visible' : 'none');
          if (map.getLayer('kedis-mapillary-img')) map.setLayoutProperty('kedis-mapillary-img', 'visibility', mapillaryOnRef.current ? 'visible' : 'none');
        } catch (_) {}

        // Aerial is ALWAYS the boot view — the requested login default. The
        // aerial base IS the Mapbox satellite style (no raster overlay needed).
        // Switching to standard/terrain/globe happens live via VIA or the
        // command bar and is persisted so the operator's choice sticks.

        map.addSource('kedis-schools', { type: 'geojson', data: schoolGeoJSON, cluster: true, clusterMaxZoom: deviceProfile.mobile ? 12 : 13, clusterRadius: deviceProfile.mobile ? 56 : 48, promoteId: 'id', clusterProperties: { critical: ['+', ['case', ['==', ['get','health'], 'critical'], 1, 0]] } });
        map.addSource('kedis-columns', { type: 'geojson', data: columnGeoJSON, promoteId: 'id' });
        map.addSource('kedis-constituencies', { type: 'geojson', data: constituencyGeoJSON });

        map.addLayer({ id: 'kedis-constituency-fill', type: 'fill', source: 'kedis-constituencies', paint: { 'fill-color': ['step', ['get','avgScore'], '#EF4444', 50, '#F59E0B', 75, '#10B981'], 'fill-opacity': 0.10 } });
        map.addLayer({ id: 'kedis-constituency-line', type: 'line', source: 'kedis-constituencies', paint: { 'line-color': '#60A5FA', 'line-width': 1.2, 'line-opacity': 0.55 } });
        map.addLayer({ id: 'kedis-constituency-labels', type: 'symbol', source: 'kedis-constituencies', minzoom: 8.5, layout: { 'text-field': ['format', ['get','name'], {}, '\n', {}, ['concat', ['to-string', ['get','schools']], ' schools'], { 'font-scale': 0.7 }], 'text-size': 12, 'text-line-height': 1.2, 'text-allow-overlap': false }, paint: { 'text-color': '#E0F2FE', 'text-halo-color': '#0B1220', 'text-halo-width': 1.4, 'text-opacity': 0.92 } });

        map.addLayer({
          id: 'kedis-columns', type: 'fill-extrusion', source: 'kedis-columns', minzoom: deviceProfile.mobile ? 11.5 : 11,
          paint: {
            'fill-extrusion-color': ['match', ['get','health'], 'critical', '#EF4444', 'warning', '#F59E0B', '#10B981'],
            'fill-extrusion-height': ['get','height'], 'fill-extrusion-base': 0,
            'fill-extrusion-opacity': deviceProfile.lowPower ? 0.48 : 0.58,
            'fill-extrusion-vertical-gradient': false,
          }
        });

        // Clusters tint blue → amber → red by the number of CRITICAL schools they contain
        map.addLayer({ id: 'kedis-clusters', type: 'circle', source: 'kedis-schools', filter: ['has','point_count'], paint: { 'circle-color': ['step', ['coalesce', ['get','critical'], 0], '#3B82F6', 1, '#F59E0B', 4, '#EF4444'], 'circle-radius': ['step',['get','point_count'],18,50,24,200,30], 'circle-opacity': 0.78, 'circle-stroke-color': ['case', ['>', ['coalesce', ['get','critical'], 0], 0], '#FCA5A5', '#BFDBFE'], 'circle-stroke-width': 1.5 } });
        map.addLayer({ id: 'kedis-cluster-count', type: 'symbol', source: 'kedis-schools', filter: ['has','point_count'], layout: { 'text-field': ['get','point_count_abbreviated'], 'text-size': deviceProfile.mobile ? 10 : 11 }, paint: { 'text-color': '#fff' } });
        // Critical school glow halo — REMOVED Aug 2026 (perf: circle-blur forced full-screen blur passes every frame)
        map.addLayer({
          id: 'kedis-schools', type: 'symbol', source: 'kedis-schools', filter: ['!', ['has','point_count']],
          layout: {
            // Sprite = pin-{health}-{ratioBand}(-hl) — body shows health, ring shows staffing stress
            'icon-image': [
              'case',
              ['boolean', ['get', 'hl'], false],
              ['concat', ['concat', 'pin-', ['get','health']], ['concat', '-', ['concat', ['get','ratioBand'], '-hl']]],
              ['concat', ['concat', 'pin-', ['get','health']], ['concat', '-', ['get','ratioBand']]]
            ],
            // Pin size scales with enrollment (students) at every zoom level.
            // Values tuned for the redesigned 80x100 sprite (incl. white collar)
            // so on-screen density stays balanced across 1,600+ pins.
            'icon-size': [
              'interpolate', ['linear'], ['zoom'],
              7, ['interpolate', ['linear'], ['get','students'], 0, 0.26, 400, 0.31, 1200, 0.38, 3000, 0.45],
              11, ['interpolate', ['linear'], ['get','students'], 0, 0.36, 400, 0.43, 1200, 0.50, 3000, 0.58],
              15, ['interpolate', ['linear'], ['get','students'], 0, 0.44, 400, 0.51, 1200, 0.58, 3000, 0.68]
            ],
            'icon-anchor': 'bottom',
            'icon-allow-overlap': true,
            'icon-ignore-placement': true
          }
        });
        // Labels need a strong dark halo — the aerial base is bright imagery,
        // so a thin 1.2px halo made names wash out over fields/roofs.
        map.addLayer({ id: 'kedis-labels', type: 'symbol', source: 'kedis-schools', filter: ['!', ['has','point_count']], minzoom: deviceProfile.mobile ? 13.5 : 13, layout: { 'text-field': ['get','name'], 'text-size': 10, 'text-offset': [0, 1.4], 'text-anchor': 'top', 'text-max-width': 12, 'text-letter-spacing': 0.02 }, paint: { 'text-color': '#F8FAFC', 'text-halo-color': '#0B1220', 'text-halo-width': 2.2 } });

        try {
          // VIA overlay sprites: blue VIA markers, violet POI pins, user-location dot
          /* VIA marker palette: blue (default), violet (POIs), plus red/amber/
           * green so VIA can colour-code landmarks by purpose (e.g. red for a
           * problem site, green for an approved one). */
          const viaPins = { 'pin-via': '#3B82F6', 'pin-poi': '#8B5CF6', 'pin-red': '#EF4444', 'pin-amber': '#F59E0B', 'pin-green': '#10B981' };
          Object.keys(viaPins).forEach(imgName => {
            if (map.hasImage(imgName)) return;
            const c = document.createElement('canvas');
            c.width = 64; c.height = 88;
            const g = c.getContext('2d');
            const cx = 32, headY = 30, R = 21, tipY = 82, fill = viaPins[imgName];
            g.beginPath(); g.moveTo(cx - 11, headY + 6); g.lineTo(cx, tipY); g.lineTo(cx + 11, headY + 6); g.closePath();
            g.fillStyle = fill; g.fill();
            g.lineWidth = 2.5; g.strokeStyle = '#0B1220'; g.stroke();
            g.beginPath(); g.arc(cx, headY, R, 0, Math.PI * 2);
            g.fillStyle = fill; g.fill();
            g.lineWidth = 2.5; g.strokeStyle = '#0B1220'; g.stroke();
            g.beginPath(); g.arc(cx, headY, 6.5, 0, Math.PI * 2);
            g.fillStyle = '#FFFFFF'; g.fill();
            map.addImage(imgName, c);
          });
          if (!map.hasImage('dot-user')) {
            const c = document.createElement('canvas');
            c.width = c.height = 32;
            const g = c.getContext('2d');
            g.beginPath(); g.arc(16, 16, 10, 0, Math.PI * 2);
            g.fillStyle = '#3B82F6'; g.fill();
            g.lineWidth = 3; g.strokeStyle = '#FFFFFF'; g.stroke();
            map.addImage('dot-user', c);
          }
        } catch (_) {}

        // VIA overlay layers (always present, fed via setData by the controller)
        map.addSource('kedis-via-markers', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addSource('kedis-via-lines', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addSource('kedis-via-pois', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addSource('kedis-via-user', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });

        map.addLayer({ id: 'kedis-via-lines', type: 'line', source: 'kedis-via-lines', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['coalesce',['get','color'],'#22D3EE'], 'line-width': ['case',['==',['get','type'],'route'],4.5,['==',['get','type'],'draw'],3.5,3], 'line-opacity': ['case',['==',['get','type'],'route'],0.95,['==',['get','type'],'draw'],0.9,0.85], 'line-dasharray': ['case',['==',['get','type'],'route'],['literal',[1,0]],['==',['get','type'],'draw'],['literal',[1,0]],['literal',[4,3]]] } });
        map.addLayer({ id: 'kedis-via-line-labels', type: 'symbol', source: 'kedis-via-lines', filter: ['has','label'], layout: { 'text-field': ['get','label'], 'text-size': 11, 'text-offset': [0, -1.2], 'text-anchor': 'top', 'text-max-width': 14, 'text-allow-overlap': true }, paint: { 'text-color': '#A5F3FC', 'text-halo-color': '#0B1220', 'text-halo-width': 1.5 } });
        map.addLayer({ id: 'kedis-via-markers', type: 'symbol', source: 'kedis-via-markers', layout: { 'icon-image': ['case',['==',['get','kind'],'poi'],'pin-poi',['==',['get','color'],'red'],'pin-red',['==',['get','color'],'amber'],'pin-amber',['==',['get','color'],'green'],'pin-green',['==',['get','color'],'violet'],'pin-poi','pin-via'], 'icon-size': ['interpolate',['linear'],['zoom'],7,0.3,11,0.42,15,0.5], 'icon-anchor': 'bottom', 'icon-allow-overlap': true } });
        map.addLayer({ id: 'kedis-via-marker-labels', type: 'symbol', source: 'kedis-via-markers', filter: ['has','label'], layout: { 'text-field': ['get','label'], 'text-size': 10, 'text-offset': [0, 1.4], 'text-anchor': 'top', 'text-max-width': 12, 'text-allow-overlap': true }, paint: { 'text-color': '#DBEAFE', 'text-halo-color': '#0B1220', 'text-halo-width': 1.2 } });
        map.addLayer({ id: 'kedis-via-pois', type: 'symbol', source: 'kedis-via-pois', layout: { 'icon-image': 'pin-poi', 'icon-size': ['interpolate',['linear'],['zoom'],7,0.26,11,0.36,15,0.44], 'icon-anchor': 'bottom', 'icon-allow-overlap': true } });
        map.addLayer({ id: 'kedis-via-poi-labels', type: 'symbol', source: 'kedis-via-pois', filter: ['has','name'], layout: { 'text-field': ['get','name'], 'text-size': 9.5, 'text-offset': [0, 1.2], 'text-anchor': 'top', 'text-max-width': 12, 'text-allow-overlap': false }, paint: { 'text-color': '#EDE9FE', 'text-halo-color': '#0B1220', 'text-halo-width': 1.1 } });
        map.addLayer({ id: 'kedis-via-user-halo', type: 'circle', source: 'kedis-via-user', paint: { 'circle-color': '#3B82F6', 'circle-opacity': 0.22, 'circle-radius': 18 } });
        map.addLayer({ id: 'kedis-via-user-dot', type: 'symbol', source: 'kedis-via-user', layout: { 'icon-image': 'dot-user', 'icon-size': 0.9, 'icon-anchor': 'center' } });

        /* WORLDPOP POPULATION DENSITY CHOROPLETH — re-added on every style.load
         * so the heatmap survives view switches (aerial/globe/terrain). */
        if (populationRef.current) addPopulationLayers(map, populationRef.current);

        /* HDX SPATIAL REFERENCE LAYERS — re-added on every style.load so the
         * toggled overlays survive view switches; visibility + data re-applied
         * from spatialLayersRef (all hidden/empty until the operator or VIA
         * toggles them on via controller.toggleSpatialLayer). */
        addSpatialLayerGroups(map, spatialLayersRef.current);

        if (!bootedRef.handlers) {
        map.on('click', 'kedis-clusters', e => {
          const features = map.queryRenderedFeatures(e.point, { layers: ['kedis-clusters'] });
          const clusterId = features[0]?.properties?.cluster_id;
          if (clusterId == null) return;
          map.getSource('kedis-schools').getClusterExpansionZoom(clusterId, (err, zoom) => {
            if (err) return;
            map.easeTo({ center: features[0].geometry.coordinates, zoom: Math.min(zoom, deviceProfile.maxZoom), pitch: Math.min(map.getPitch() + 6, deviceProfile.mobile ? 62 : 70), duration: deviceProfile.duration });
          });
        });

        const selectSchool = feature => {
          if (!feature) return;
          const id = String(feature.properties.id);
          const school = schoolsRef.current.find(s => String(s.id) === id);
          if (!school) return;
          setSelected(school);
          onSelectSchoolRef.current?.(school);
          map.flyTo({ center: [Number(school.lng), Number(school.lat)], zoom: deviceProfile.mobile ? 17 : 18, pitch: deviceProfile.mobile ? 52 : 62, duration: deviceProfile.duration, essential: true });
          // Replace (not accumulate) — a new selection supersedes the old glow
          hlRef.current = new Set([String(id)]);
          applyHighlightsRef.current(hlRef.current);
        };

        map.on('click', 'kedis-schools', e => selectSchool(e.features?.[0]));
        map.on('click', 'kedis-constituency-fill', e => { if (e.features?.[0]) map.flyTo({ center: e.lngLat.toArray(), zoom: 11.5, pitch: deviceProfile.mobile ? 48 : 58, duration: deviceProfile.duration }); });
        ['kedis-schools','kedis-clusters'].forEach(layer => map.on('mouseenter', layer, () => map.getCanvas().style.cursor = 'pointer'));
        ['kedis-schools','kedis-clusters'].forEach(layer => map.on('mouseleave', layer, () => map.getCanvas().style.cursor = ''));

        // HDX reference layer interactions: subcounty → fly-to + name/county popup,
        // facility → name/type/subcounty popup (real HDX data).
        map.on('click', 'kedis-layer-facilities', e => {
          const f = e.features?.[0];
          if (!f) return;
          const p = f.properties || {};
          new mapboxgl.Popup({ closeButton: false, offset: 10 })
            .setLngLat(e.lngLat)
            .setHTML(`<div style="font:600 11px/1.4 system-ui;color:#0f172a">${g3dEscape(p.name || 'Health facility')}</div><div style="font:10px/1.5 system-ui;color:#475569">${g3dEscape(p.type || 'facility')}${p.subcounty ? ' · ' + g3dEscape(p.subcounty) : ''}</div>`)
            .addTo(map);
        });
        map.on('click', 'kedis-layer-subcounties-fill', e => {
          const f = e.features?.[0];
          if (!f) return;
          const p = f.properties || {};
          map.flyTo({ center: e.lngLat.toArray(), zoom: 10.5, pitch: deviceProfile.mobile ? 48 : 56, duration: deviceProfile.duration });
          new mapboxgl.Popup({ closeButton: false, offset: 10 })
            .setLngLat(e.lngLat)
            .setHTML(`<div style="font:600 11px/1.4 system-ui;color:#0f172a">${g3dEscape(p.name || 'Subcounty')}</div><div style="font:10px/1.5 system-ui;color:#475569">${g3dEscape(p.county || 'Kericho')} · subcounty</div>`)
            .addTo(map);
        });
        ['kedis-layer-facilities'].forEach(layer => map.on('mouseenter', layer, () => map.getCanvas().style.cursor = 'pointer'));
        ['kedis-layer-facilities'].forEach(layer => map.on('mouseleave', layer, () => map.getCanvas().style.cursor = ''));

        // URL hash state: restore camera/mode/school on load, write on move.
        const restored = hashRead();
        if (restored.camera) {
          // Sanity-guard the restored camera: only honor hashes pointing into the
          // Kericho region of Kenya — a stale, foreign, or malformed hash must
          // never park the map on a far-away region on login. Also clamp the
          // zoom to ≥ 5.5 so a globe vantage (zoom 3.8) never leaks into the
          // boot state and shows all of East Africa instead of Kericho.
          const { zoom, lat, lng } = restored.camera;
          const inKenya = Number.isFinite(lat) && Number.isFinite(lng) && lat >= -2 && lat <= 1 && lng >= 34 && lng <= 37;
          if (inKenya) {
            map.jumpTo({ center: [lng, lat], zoom: Math.min(Math.max(zoom, 5.5), deviceProfile.maxZoom) });
          }
        }
        if (restored.mode) setMode(restored.mode);
        const hashTimer = { t: null };
        const syncHash = () => {
          if (map.getZoom() < 5.5) return; // never persist a globe-level camera
          const c = map.getCenter();
          const schoolId = selectedRef.current ? String(selectedRef.current.id) : '';
          hashWrite({ z: `${Number(map.getZoom().toFixed(2))}/${c.lat.toFixed(4)}/${c.lng.toFixed(4)}`, mode: modeRef.current, s: schoolId });
        };
        const debouncedHash = () => { clearTimeout(hashTimer.t); hashTimer.t = setTimeout(syncHash, 400); };
        map.on('moveend', debouncedHash);
        if (restored.schoolId) {
          const st = schoolsRef.current.find(s => String(s.id) === String(restored.schoolId));
          if (st) {
            setSelected(st); onSelectSchoolRef.current?.(st);
            hlRef.current = new Set([String(st.id)]);
            applyHighlightsRef.current(hlRef.current);
          }
        }

        } // end once-guard: bootedRef.handlers

        /* Re-push every overlay's data — after setStyle the sources are brand
         * new, so live data (schools, columns, constituencies, VIA markers,
         * lines, POIs, user dot) must be written again or the map goes blank. */
        try {
          const sS = map.getSource('kedis-schools'); if (sS) sS.setData(schoolGeoJSON);
          const cS = map.getSource('kedis-columns'); if (cS) cS.setData(columnGeoJSON);
          const tS = map.getSource('kedis-constituencies'); if (tS) tS.setData(constituencyGeoJSON);
          const mS = map.getSource('kedis-via-markers'); if (mS) mS.setData({ type: 'FeatureCollection', features: markersRef.current });
          const lS = map.getSource('kedis-via-lines'); if (lS) lS.setData({ type: 'FeatureCollection', features: linesRef.current });
          const pS = map.getSource('kedis-via-pois'); if (pS) pS.setData({ type: 'FeatureCollection', features: poisRef.current });
          const uS = map.getSource('kedis-via-user'); if (uS) uS.setData({ type: 'FeatureCollection', features: userDotRef.current ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: [userDotRef.current.lng, userDotRef.current.lat] }, properties: { accuracy: userDotRef.current.accuracy } }] : [] });
        } catch (_) {}

        /* Columns are a standard/terrain/globe feature — hidden on the flat
         * aerial (satellite) view where they fight the imagery. */
        if (map.getLayer('kedis-columns')) {
          const showColumns = viewRef.current !== 'aerial' && modeRef.current !== 'off';
          map.setLayoutProperty('kedis-columns', 'visibility', showColumns ? 'visible' : 'none');
        }

        /* Terrain DEM re-applied after every style swap. Uses keyless AWS
         * terrarium elevation tiles (free, CORS-enabled). */
        try {
          if (terrain && hasValidMapboxToken()) {
            if (!map.getSource('terrain-dem')) {
              map.addSource('terrain-dem', window.KEDIS_TILES.terrainDem);
            }
            map.setTerrain({ source: 'terrain-dem', exaggeration: 1.2 });
          } else {
            map.setTerrain(null);
          }
        } catch (_) {}

        if (!bootedRef.once) {
          bootedRef.once = true;
          setReady(true);
          requestAnimationFrame(() => map.resize());
        }
      };

    // Boot directly into the Mapbox satellite view — the operator's default.
    boot();

    return () => { active = false; clearTimeout(loadTimer); const m = mapRef.current; if (m) { delete window.kedisMapController; delete window.godseyeMapController; m.remove(); } mapRef.current = null; };
  }, [retryKey]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const update = () => {
      const src = map.getSource('kedis-schools'); if (src) src.setData(schoolGeoJSON);
      const col = map.getSource('kedis-columns'); if (col) col.setData(columnGeoJSON);
      const con = map.getSource('kedis-constituencies'); if (con) con.setData(constituencyGeoJSON);
    };
    update();
  }, [schoolGeoJSON, columnGeoJSON, constituencyGeoJSON, ready]);

  /* 3D columns ("bars") are a standard/terrain/globe feature — on the aerial
   * (satellite) view they fight the imagery, so they stay hidden there and the
   * map shows clean flat pin markings instead. Switching to a 3D view brings
   * them back (unless the operator turned them off with mode='off'). */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (map.getLayer('kedis-columns')) {
      const showColumns = viewState !== 'aerial' && mode !== 'off';
      map.setLayoutProperty('kedis-columns', 'visibility', showColumns ? 'visible' : 'none');
      if (showColumns) map.setPaintProperty('kedis-columns', 'fill-extrusion-opacity', deviceProfile.lowPower ? 0.48 : 0.58);
    }
  }, [mode, viewState, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    try {
      if (terrain) {
        if (!map.getSource('terrain-dem')) {
          map.addSource('terrain-dem', window.KEDIS_TILES.terrainDem);
        }
        map.setTerrain({ source: 'terrain-dem', exaggeration: 1.2 });
      } else {
        map.setTerrain(null);
      }
    } catch (_) {}
  }, [terrain, ready]);


  // Pitch easing lives on its own so terrain/DEM tiles are never re-fetched on tilt.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.easeTo({ pitch: Math.min(pitch, deviceProfile.mobile ? 68 : 72), duration: deviceProfile.duration });
  }, [pitch, ready]);

  // Keep the Layers chip in sync when VIA toggles a layer via the controller.
  useEffect(() => {
    const bump = () => setLayersTick(t => t + 1);
    window.addEventListener('kedis-spatial-layers-changed', bump);
    return () => window.removeEventListener('kedis-spatial-layers-changed', bump);
  }, []);

  /* Live camera readout (zoom + real altitude in km) for the globe HUD chip.
   * rAF-throttled so pan/zoom/tilt never floods React with setState. */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      let altKm = null;
      try { altKm = cameraAltitudeMeters(map) / 1000; } catch (_) {}
      setCam({ zoom: map.getZoom(), altKm });
    };
    const onMove = () => { if (!raf) raf = requestAnimationFrame(update); };
    map.on('move', onMove);
    update();
    return () => { if (raf) cancelAnimationFrame(raf); map.off('move', onMove); };
  }, [ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (map.getZoom() < 5.5) return; // never persist a globe-level camera
    const c = map.getCenter();
    const schoolId = selected ? String(selected.id) : '';
    hashWrite({ z: `${Number(map.getZoom().toFixed(2))}/${c.lat.toFixed(4)}/${c.lng.toFixed(4)}`, mode, s: schoolId });
  }, [mode, selected, ready]);

  // Pulse animation for critical school glow — REMOVED Aug 2026 (layer eliminated for perf; 60fps setPaintProperty was constant GPU churn)

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const controller = {
      getMap: () => map,
      flyTo: ({ lat, lng, zoom = 13, pitch: p = 58, bearing = -12 }) => { map.flyTo({ center: [Number(lng), Number(lat)], zoom: Math.min(Number(zoom), deviceProfile.maxZoom), pitch: Math.min(Number(p), deviceProfile.mobile ? 72 : 80), bearing, duration: deviceProfile.duration, essential: true }); try { window.dispatchEvent(new CustomEvent('kedis-map-fly')); } catch (_) {} return { ok:true }; },
      setView: name => {
        const v = String(name || '').toLowerCase() === 'satellite' ? 'aerial' : String(name || '').toLowerCase();
        viewRef.current = ['aerial','globe','standard','terrain'].includes(v) ? v : 'aerial';
        setViewState(viewRef.current);
        /* Persist the operator's explicitly chosen base view across sessions.
         * Aerial (Mapbox satellite) stays the boot default only when nothing
         * was ever saved. */
        try { localStorage.setItem('kedis-map-view', viewRef.current); } catch (_) {}
        try {
          /* Mapbox GL replaces the WHOLE style (all sources + layers) on
           * setStyle, so the KEDIS overlay stack is re-applied on 'style.load'
           * via initOverlaysRef. The aerial view IS the Mapbox satellite
           * style — no extra raster overlay layer is needed anymore. */
          const switchStyle = (styleUrl, after) => {
            /* No valid Mapbox token → every view renders the token-free OSM
             * basemap. Globe/terrain still function (projection/terrain are
             * separate from the raster source) but without Mapbox imagery. */
            const url = hasValidMapboxToken() ? styleUrl : OSM_STYLE;
            map.setStyle(url);
            map.once('style.load', () => {
              initOverlaysRef.current?.(map);
              after?.();
            });
          };
          if (v === 'aerial') {
            switchStyle(MAPBOX_STYLES.aerial, () => {
              try { map.setProjection({ type: 'mercator' }); } catch (_) {}
              try { map.setTerrain(null); } catch (_) {}
            });
            return { ok: true, view: 'aerial' };
          }
          if (v === 'globe') {
            if (deviceProfile.mobile) return { ok: true, view: 'globe', note: 'mercator on mobile' };
            switchStyle(MAPBOX_STYLES.standard, () => {
              try { map.setProjection({ type: 'globe' }); } catch (_) {}
              try { map.setTerrain(null); } catch (_) {}
              /* The 3D globe ALWAYS opens from a ~3000 km vantage (≈ zoom 3.8
               * at pitch 55° — Earth's radius 6371 km fills the frame with
               * clear curvature, centered on Kericho), then the operator zooms in. */
              map.flyTo({ zoom: 3.8, pitch: 55, duration: Math.round(deviceProfile.duration * 1.6), essential: true });
            });
            return { ok: true, view: 'globe', altitudeKm: 3000 };
          }
          /* Leaving the globe vantage for a flat view: return to the county
           * level if still zoomed out (≈ 3000 km), so standard/terrain/aerial
           * don't open stranded on a flat view of all of Africa. */
          if (map.getZoom() < 5.5) {
            map.easeTo({ zoom: 8.8, pitch: deviceProfile.mobile ? 48 : 58, duration: deviceProfile.duration });
          }
          if (v === 'standard') {
            switchStyle(MAPBOX_STYLES.standard, () => {
              try { map.setProjection({ type: 'mercator' }); } catch (_) {}
              try { map.setTerrain(null); } catch (_) {}
            });
            return { ok: true, view: 'standard' };
          }
          if (v === 'terrain') {
            switchStyle(MAPBOX_STYLES.standard, () => {
              try { map.setProjection({ type: 'mercator' }); } catch (_) {}
              if (!map.getSource('terrain-dem')) {
                map.addSource('terrain-dem', window.KEDIS_TILES.terrainDem);
              }
              map.setTerrain({ source: 'terrain-dem', exaggeration: 1.2 });
            });
            return { ok: true, view: 'terrain' };
          }
          return { ok: false, reason: `Unknown view: ${name}` };
        } catch (e) {
          return { ok: false, reason: e.message || 'View switch failed' };
        }
      },
      focusConstituency: id => {
        const c = constituenciesRef.current.find(x => String(x.id).toLowerCase() === String(id).toLowerCase() || String(x.name).toLowerCase() === String(id).toLowerCase());
        if (!c?.bounds) return { ok:false, reason:'Constituency not found' };
        const [[swLat, swLng], [neLat, neLng]] = c.bounds;
        map.fitBounds([[swLng, swLat],[neLng, neLat]], { padding: deviceProfile.mobile ? 42 : 80, maxZoom: 12, pitch: deviceProfile.mobile ? 48 : 58, duration: deviceProfile.duration });
        const center = { lat: (swLat + neLat) / 2, lng: (swLng + neLng) / 2 };
        return { ok:true, constituency:c.name, id:c.id, center, bounds:[[swLat,swLng],[neLat,neLng]] };
      },
      zoom: delta => { map.zoomTo(Math.max(2, Math.min(deviceProfile.maxZoom, map.getZoom() + Number(delta || 0))), { duration: deviceProfile.duration }); return { ok:true }; },
      setPitch: value => { map.easeTo({ pitch: Math.max(0, Math.min(deviceProfile.mobile ? 72 : 80, Number(value))), duration: deviceProfile.duration }); return { ok:true }; },
      rotate: degrees => { map.rotateTo(map.getBearing() + Number(degrees || 0), { duration: deviceProfile.duration }); return { ok:true }; },
      setMode: next => {
        const allowed = ['health','infrastructure','capacity','risk','accessibility','data_quality','field_operations','population','off'];
        const m = allowed.includes(next) ? next : 'health';
        // 3D columns only render on standard/terrain views; jump to standard if columns needed
        if (['risk','capacity','infrastructure','population','data_quality','field_operations'].includes(m) && viewRef.current === 'aerial') controller.setView('standard');
        setMode(m);
        return { ok:true, mode:m };
      },
      getVisibleSchools: () => {
        if (!map) return [];
        const bounds = map.getBounds();
        const sw = bounds.getSouthWest(), ne = bounds.getNorthEast();
        return (schoolsRef.current || []).filter(s => {
          const lat = Number(s.lat), lng = Number(s.lng);
          return lat >= sw.lat && lat <= ne.lat && lng >= sw.lng && lng <= ne.lng;
        });
      },
      setLayerVisibility: (layerId, visible) => {
        controller.toggleSpatialLayer(layerId, visible);
        return { ok: true, layer: layerId, visible };
      },
      setLayerOpacity: (layerId, opacity) => {
        const layers = [`kedis-layer-${layerId}-fill`, `kedis-layer-${layerId}-line`, `kedis-layer-${layerId}`];
        layers.forEach(l => {
          if (map.getLayer(l)) {
            const type = map.getLayer(l).type;
            const prop = type === 'fill' ? 'fill-opacity' : type === 'line' ? 'line-opacity' : type === 'circle' ? 'circle-opacity' : 'text-opacity';
            try { map.setPaintProperty(l, prop, opacity); } catch (_) {}
          }
        });
        return { ok: true, layer: layerId, opacity };
      },
      setToolMode: (tool, callback) => {
        toolModeRef.current = { tool, callback };
        return { ok: true, tool };
      },
      setHealthFilter: status => {
        const s = String(status || '').toLowerCase();
        if (!['good','warning','critical','all'].includes(s)) return { ok:false, reason:'Invalid health filter' };
        setHealthFilterState(s);
        return { ok:true, filter:s };
      },
      highlightSchools: ids => {
        hlRef.current = new Set((ids || []).map(String));
        applyHighlightsRef.current(hlRef.current);
        return { ok: true, count: hlRef.current.size };
      },
      selectSchool: id => {
        const school = schoolsRef.current.find(s => String(s.id) === String(id));
        if (!school) return { ok:false, reason:'School not found' };
        setSelected(school); onSelectSchoolRef.current?.(school);
        map.flyTo({ center:[Number(school.lng),Number(school.lat)], zoom:deviceProfile.mobile ? 15 : 16, pitch:deviceProfile.mobile ? 52 : 62, duration:deviceProfile.duration, essential:true });
        hlRef.current = new Set([String(school.id)]);
        applyHighlightsRef.current(hlRef.current);
        return { ok:true, school:school.name, id:String(school.id), location:{ lat:Number(school.lat), lng:Number(school.lng) } };
      },
      reset: () => { map.flyTo({ center:[35.28,-0.37], zoom:8.8, pitch:deviceProfile.mobile ? 48 : 58, bearing:-12, duration:deviceProfile.duration }); return {ok:true}; },
      /* ── VIA location awareness ── */
      setUserLocation: ({ lat, lng, accuracy = 0 }) => {
        const latN = Number(lat), lngN = Number(lng);
        if (!Number.isFinite(latN) || !Number.isFinite(lngN)) return { ok:false, reason:'Invalid coordinates' };
        const apply = () => {
          const src = map.getSource('kedis-via-user');
          if (!src) return { ok:false, reason:'Map not ready' };
          userDotRef.current = { lat:latN, lng:lngN, accuracy:Number(accuracy) || 0, at:Date.now() };
          src.setData({ type:'FeatureCollection', features:[{ type:'Feature', geometry:{ type:'Point', coordinates:[lngN, latN] }, properties:{ accuracy:userDotRef.current.accuracy } }] });
          map.flyTo({ center:[lngN, latN], zoom:Math.max(map.getZoom(), deviceProfile.mobile ? 14 : 15), pitch:Math.min(map.getPitch(), 58), duration:deviceProfile.duration });
          window.kedisUserLocation = userDotRef.current;
          return { ok:true, location:{ lat:latN, lng:lngN, accuracy:userDotRef.current.accuracy } };
        };
        // If the map/source isn't ready yet (login → location click race),
        // wait up to ~6s for it instead of surfacing an error immediately.
        const src0 = map.getSource('kedis-via-user');
        if (src0) return apply();
        return new Promise(resolve => {
          let tries = 0;
          const iv = setInterval(() => {
            tries += 1;
            if (map.getSource('kedis-via-user')) { clearInterval(iv); resolve(apply()); }
            else if (tries >= 30) { clearInterval(iv); resolve({ ok:false, reason:'Map not ready' }); }
          }, 200);
        });
      },
      clearUserLocation: () => {
        userDotRef.current = null;
        window.kedisUserLocation = null;
        const src = map.getSource('kedis-via-user');
        if (src) src.setData({ type:'FeatureCollection', features:[] });
        return { ok:true };
      },
      /* ── VIA markers ── */
      addMarker: ({ lat, lng, label = '', kind = 'marker', color = '' }) => {
        const latN = Number(lat), lngN = Number(lng);
        if (!Number.isFinite(latN) || !Number.isFinite(lngN)) return { ok:false, reason:'Invalid coordinates' };
        const src = map.getSource('kedis-via-markers');
        if (!src) return { ok:false, reason:'Map not ready' };
        const c = ['red','amber','green','violet','blue'].includes(String(color || '').toLowerCase()) ? String(color).toLowerCase() : '';
        const id = 'm' + (++markerSeqRef.current);
        markersRef.current.push({ type:'Feature', id, geometry:{ type:'Point', coordinates:[lngN, latN] }, properties:{ id, label:String(label || ''), kind:String(kind || 'marker'), color:c } });
        src.setData({ type:'FeatureCollection', features:markersRef.current });
        return { ok:true, marker:{ id, lat:latN, lng:lngN, label:String(label || ''), color:c || 'blue' } };
      },
      clearMarkers: () => {
        markersRef.current = [];
        const src = map.getSource('kedis-via-markers');
        if (src) src.setData({ type:'FeatureCollection', features:[] });
        return { ok:true };
      },
      removeMarker: (idOrLabel) => {
        const src = map.getSource('kedis-via-markers');
        if (!src) return { ok:false, reason:'Map not ready' };
        const q = String(idOrLabel || '').trim().toLowerCase();
        if (!q) return { ok:false, reason:'Provide a marker id or label' };
        const before = markersRef.current.length;
        markersRef.current = markersRef.current.filter(f => String(f.id || '').toLowerCase() !== q && String(f.properties?.label || '').toLowerCase() !== q);
        const removed = before - markersRef.current.length;
        src.setData({ type:'FeatureCollection', features:markersRef.current });
        if (!removed) return { ok:false, reason:'No marker found with that id or label' };
        return { ok:true, removed, remaining: markersRef.current.length };
      },
      /* ── VIA lines & distance ── */
      drawLine: (points, opts = {}) => {
        const src = map.getSource('kedis-via-lines');
        if (!src) return { ok:false, reason:'Map not ready' };
        const coords = (points || []).filter(p => Number.isFinite(Number(p?.lat)) && Number.isFinite(Number(p?.lng))).map(p => [Number(p.lng), Number(p.lat)]);
        if (coords.length < 2) return { ok:false, reason:'Need at least two points' };
        /* Line colors are whitelisted names (or a raw hex) so the paint
         * expression never receives an invalid color string from the model. */
        const LINE_COLORS = { blue:'#3B82F6', cyan:'#22D3EE', red:'#EF4444', amber:'#F59E0B', green:'#10B981', violet:'#8B5CF6' };
        const rawColor = String(opts.color || '').trim();
        const color = LINE_COLORS[rawColor.toLowerCase()] || (/^#[0-9a-f]{3,8}$/i.test(rawColor) ? rawColor : '');
        const id = 'L' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
        linesRef.current.push({ type:'Feature', id, geometry:{ type:'LineString', coordinates:coords }, properties:{ type: opts.type || 'measure', label: String(opts.label || ''), color } });
        src.setData({ type:'FeatureCollection', features:linesRef.current });
        return { ok:true, lineId:id, points:coords.length };
      },
      clearLines: () => {
        linesRef.current = [];
        const src = map.getSource('kedis-via-lines');
        if (src) src.setData({ type:'FeatureCollection', features:[] });
        return { ok:true };
      },
      removeLine: (idOrLabel) => {
        const src = map.getSource('kedis-via-lines');
        if (!src) return { ok:false, reason:'Map not ready' };
        const q = String(idOrLabel || '').trim().toLowerCase();
        if (!q) return { ok:false, reason:'Provide a line id or label' };
        const before = linesRef.current.length;
        linesRef.current = linesRef.current.filter(f => String(f.id || '').toLowerCase() !== q && String(f.properties?.label || '').toLowerCase() !== q);
        const removed = before - linesRef.current.length;
        src.setData({ type:'FeatureCollection', features:linesRef.current });
        if (!removed) return { ok:false, reason:'No line found with that id or label' };
        return { ok:true, removed, remaining: linesRef.current.length };
      },
      measureDistance: (from, to) => {
        const a = { lat:Number(from?.lat), lng:Number(from?.lng) }, b = { lat:Number(to?.lat), lng:Number(to?.lng) };
        if (!Number.isFinite(a.lat) || !Number.isFinite(a.lng) || !Number.isFinite(b.lat) || !Number.isFinite(b.lng)) return { ok:false, reason:'Invalid coordinates' };
        const km = haversineKm(a.lat, a.lng, b.lat, b.lng);
        controller.drawLine([a, b], { type:'measure', label:`${km.toFixed(2)} km` });
        return { ok:true, km:Number(km.toFixed(2)), mi:Number((km * 0.621371).toFixed(2)), from:a, to:b };
      },
      getRoute: async (from, to) => {
        const a = { lat:Number(from?.lat), lng:Number(from?.lng) }, b = { lat:Number(to?.lat), lng:Number(to?.lng) };
        if (!Number.isFinite(a.lat) || !Number.isFinite(a.lng) || !Number.isFinite(b.lat) || !Number.isFinite(b.lng)) return { ok:false, reason:'Invalid coordinates' };
        const straightKm = haversineKm(a.lat, a.lng, b.lat, b.lng);
        const url = `https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson&steps=false`;
        const fallback = { ok:false, straightKm:Number(straightKm.toFixed(2)), note:'using straight-line distance' };
        try {
          const res = await fetch(url);
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.routes?.[0]) return fallback;
          const route = data.routes[0];
          const coords = (route.geometry?.coordinates || []).map(c => ({ lat:c[1], lng:c[0] }));
          if (coords.length < 2) return fallback;
          controller.drawLine(coords, { type:'route', label:`${(route.distance / 1000).toFixed(1)} km` });
          return { ok:true, km:Number((route.distance / 1000).toFixed(2)), durationMin:Math.round(route.duration / 60), straightKm:Number(straightKm.toFixed(2)), mode:'road' };
        } catch (e) {
          return { ok:false, reason:e.message || 'Routing unavailable', ...fallback };
        }
      },
      /* ── VIA POIs ── */
      loadPois: (pois, opts = {}) => {
        const src = map.getSource('kedis-via-pois');
        if (!src) return { ok:false, reason:'Map not ready' };
        const features = (pois || []).map((p, i) => ({
          type:'Feature',
          id:String(p.id ?? ('poi' + i)),
          geometry:{ type:'Point', coordinates:[Number(p.lng), Number(p.lat)] },
          properties:{ id:String(p.id ?? ('poi' + i)), name:String(p.name || ''), type:String(p.type || 'landmark'), category:String(p.category || 'other') }
        }));
        poisRef.current = features;
        src.setData({ type:'FeatureCollection', features });
        if (opts.fit && features.length) {
          const lons = features.map(f => f.geometry.coordinates[0]), lats = features.map(f => f.geometry.coordinates[1]);
          map.fitBounds([[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]], { padding:70, maxZoom:13, duration:deviceProfile.duration });
        }
        return { ok:true, count:features.length };
      },
      /* ── WorldPop population density choropleth ── */
      loadPopulationLayer: (fc, opts = {}) => {
        const data = fc || { type: 'FeatureCollection', features: [] };
        populationRef.current = data;
        populationVisibleRef.current = true;
        addPopulationLayers(map, data);
        if (opts.fit && data.features?.length) {
          let minLng = Infinity, minLat = Infinity, maxLng = -Infinity, maxLat = -Infinity;
          for (const f of data.features) {
            const walk = c => {
              if (typeof c[0] === 'number') { minLng = Math.min(minLng, c[0]); maxLng = Math.max(maxLng, c[0]); minLat = Math.min(minLat, c[1]); maxLat = Math.max(maxLat, c[1]); }
              else c.forEach(walk);
            };
            if (f.geometry?.coordinates) walk(f.geometry.coordinates);
          }
          if (Number.isFinite(minLat)) map.fitBounds([[minLng, minLat], [maxLng, maxLat]], { padding: 70, maxZoom: 11, duration: deviceProfile.duration });
        }
        return { ok: true, count: data.features?.length || 0, visible: true };
      },
      togglePopulationLayer: (on) => {
        populationVisibleRef.current = !!on;
        const vis = populationVisibleRef.current ? 'visible' : 'none';
        ['kedis-population-fill', 'kedis-population-line', 'kedis-population-labels'].forEach(l => { if (map.getLayer(l)) map.setLayoutProperty(l, 'visibility', vis); });
        return { ok: true, visible: populationVisibleRef.current, loaded: !!map.getSource('kedis-population') };
      },
      /* ── HDX spatial reference layers (Phase 1) ── */
      fetchSpatialLayer: async (layer) => {
        const base = window.KEDIS_API_BASE || '';
        const headers = { ...(window.kedisAuthHeaders ? window.kedisAuthHeaders() : {}) };
        const r = await fetch(`${base}/api/spatial-layers?layer=${encodeURIComponent(layer)}`, { credentials: 'include', headers });
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.error || 'Spatial layer fetch failed');
        return body;
      },
      loadSpatialLayerData: (layer, body, opts = {}) => {
        const key = String(layer || '').toLowerCase();
        const state = spatialLayersRef.current[key] || (spatialLayersRef.current[key] = { fc: null, visible: false, count: 0, note: null });
        state.fc = body.geojson || { type: 'FeatureCollection', features: [] };
        state.count = Number(body.count ?? (state.fc.features || []).length);
        state.note = body.note || null;
        addSpatialLayerGroups(map, spatialLayersRef.current);
        if (opts.fit && state.fc.features?.length) {
          let minLng = Infinity, minLat = Infinity, maxLng = -Infinity, maxLat = -Infinity;
          for (const f of state.fc.features) {
            const walk = c => { if (typeof c[0] === 'number') { minLng = Math.min(minLng, c[0]); maxLng = Math.max(maxLng, c[0]); minLat = Math.min(minLat, c[1]); maxLat = Math.max(maxLat, c[1]); } else c.forEach(walk); };
            if (f.geometry?.coordinates) walk(f.geometry.coordinates);
          }
          if (Number.isFinite(minLat)) map.fitBounds([[minLng, minLat], [maxLng, maxLat]], { padding: 60, maxZoom: 12, duration: deviceProfile.duration });
        }
        return { ok: true, layer: key, count: state.count, visible: state.visible };
      },
      toggleSpatialLayer: async (layer, on, opts = {}) => {
        const key = String(layer || '').toLowerCase();
        if (!['subcounties', 'facilities', 'rivers', 'waterbodies', 'roads', 'settlements'].includes(key)) return { ok: false, error: `Unknown layer '${layer}'` };
        const show = !!on;
        const state = spatialLayersRef.current[key] || (spatialLayersRef.current[key] = { fc: null, visible: false, count: 0, note: null });
        if (show && !state.fc) {
          try {
            const body = await controller.fetchSpatialLayer(key);
            state.fc = body.geojson || { type: 'FeatureCollection', features: [] };
            state.count = Number(body.count ?? (state.fc.features || []).length);
            state.note = body.note || null;
          } catch (e) {
            return { ok: false, layer: key, error: e.message || 'Layer load failed' };
          }
        }
        state.visible = show;
        addSpatialLayerGroups(map, spatialLayersRef.current);
        if (show && opts.fit && state.fc.features?.length) {
          let minLng = Infinity, minLat = Infinity, maxLng = -Infinity, maxLat = -Infinity;
          for (const f of state.fc.features) {
            const walk = c => { if (typeof c[0] === 'number') { minLng = Math.min(minLng, c[0]); maxLng = Math.max(maxLng, c[0]); minLat = Math.min(minLat, c[1]); maxLat = Math.max(maxLat, c[1]); } else c.forEach(walk); };
            if (f.geometry?.coordinates) walk(f.geometry.coordinates);
          }
          if (Number.isFinite(minLat)) map.fitBounds([[minLng, minLat], [maxLng, maxLat]], { padding: 60, maxZoom: 12, duration: deviceProfile.duration });
        }
        try { window.dispatchEvent(new CustomEvent('kedis-spatial-layers-changed', { detail: { layer: key, visible: state.visible } })); } catch (_) {}
        return { ok: true, layer: key, visible: state.visible, count: state.count, note: state.note };
      },
      getSpatialLayers: () => {
        const out = {};
        for (const m of SPATIAL_LAYER_META) {
          const s = spatialLayersRef.current[m.key] || { fc: null, visible: false, count: 0 };
          out[m.key] = { loaded: !!s.fc, visible: s.visible, count: s.count };
        }
        return { ok: true, layers: out };
      },
      clearPois: () => {
        poisRef.current = [];
        const src = map.getSource('kedis-via-pois');
        if (src) src.setData({ type:'FeatureCollection', features:[] });
        return { ok:true };
      },
      /* ── Mapillary street-level imagery coverage ── */
      setMapillary: (on) => {
        const show = !!on;
        mapillaryOnRef.current = show;
        try {
          if (map.getLayer('kedis-mapillary-seq')) map.setLayoutProperty('kedis-mapillary-seq', 'visibility', show ? 'visible' : 'none');
          if (map.getLayer('kedis-mapillary-img')) map.setLayoutProperty('kedis-mapillary-img', 'visibility', show ? 'visible' : 'none');
        } catch (_) {}
        return { ok: true, on: show };
      },
      getState: () => {
        const [clng, clat] = map.getCenter().toArray();
        let altitudeKm = null;
        try { altitudeKm = Number((cameraAltitudeMeters(map) / 1000).toFixed(2)); } catch (_) {}
        return {
          center:{ lat:Number(clat.toFixed(5)), lng:Number(clng.toFixed(5)) },
          zoom:Number(map.getZoom().toFixed(2)),
          pitch:Number(map.getPitch().toFixed(1)),
          bearing:Number(map.getBearing().toFixed(1)),
          mode:modeRef.current,
          view:viewRef.current,
          altitudeKm,
          deviceProfile:deviceProfile.mobile?'mobile':'desktop',
          userLocation: userDotRef.current ? { ...userDotRef.current } : null,
          overlays:{ markers:markersRef.current.length, lines:linesRef.current.length, pois:poisRef.current.length }
        };
      }
    };
    window.kedisMapController = controller;
    window.godseyeMapController = controller;

    // Pulsing halo around the user-location dot (only while a location is set)
    const pulseTimer = setInterval(() => {
      if (!userDotRef.current || !map.getSource('kedis-via-user')) return;
      const phase = (Date.now() % 1400) / 1400;
      try {
        map.setPaintProperty('kedis-via-user-halo', 'circle-radius', 12 + phase * 18);
        map.setPaintProperty('kedis-via-user-halo', 'circle-opacity', 0.32 - phase * 0.24);
      } catch (_) {}
    }, 80);

    return () => {
      clearInterval(pulseTimer);
      if (window.kedisMapController === controller) delete window.kedisMapController;
      if (window.godseyeMapController === controller) delete window.godseyeMapController;
    };
  }, [ready, deviceProfile, setMode]);

  /* View persistence across sessions: land on the operator's last explicitly
   * chosen base view by reusing the controller's setView — a single source of
   * truth, so globe/terrain/aerial logic can never drift between boot and
   * live switching (and mobile globe degrades to mercator inside setView).
   * Aerial stays the boot default ONLY when no preference was ever saved
   * (the operator never switched). Runs after the controller effect so
   * window.kedisMapController exists; if it somehow doesn't, this no-ops and
   * the aerial default holds. */
  useEffect(() => {
    if (!ready) return;
    let stored = null;
    try {
      const v = localStorage.getItem('kedis-map-view');
      if (['aerial', 'standard', 'terrain', 'globe'].includes(v)) stored = v;
    } catch (_) {}
    if (!stored || stored === 'aerial') return;
    window.kedisMapController?.setView?.(stored);
  }, [ready]);

  return <div className="relative w-full h-full overflow-hidden bg-surface-deepest">
    <div ref={mapEl} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} />
    {/* Globe altitude HUD chip — live camera altitude in km while in globe view */}
    {viewState === 'globe' && cam.altKm != null && (
      <div className="hidden sm:block absolute bottom-5 right-20 z-10 pointer-events-none select-none">
        <div className="clay-panel rounded-lg px-3 py-1.5">
          <div className="text-[8px] font-bold tracking-[0.18em] text-text-tertiary uppercase">Globe Altitude</div>
          <div className="text-sm font-bold text-cyan-300 font-mono tabular-nums leading-tight">
            {cam.altKm >= 100 ? Math.round(cam.altKm).toLocaleString() : cam.altKm.toFixed(1)} km
          </div>
        </div>
      </div>
    )}
    {/* HDX reference layers toggle (Phase 1) — drives controller.toggleSpatialLayer */}
    <div className="absolute bottom-4 left-4 z-10 pointer-events-auto select-none">
      <div className="clay-panel rounded-xl overflow-hidden">
        <button onClick={() => setLayersOpen(o => !o)}
          className={`clay-btn w-full px-3 py-2 flex items-center gap-2 text-[10px] font-semibold transition-colors ${layersOpen ? 'text-cyan-300' : 'text-text-primary'}`}
          aria-expanded={layersOpen} aria-label="Toggle reference layers">
          <i className="icon-layers text-[11px] text-cyan-300"></i>
          <span className="uppercase tracking-wider">Layers</span>
          <span className="text-[8px] font-mono text-text-tertiary ml-auto">
            {SPATIAL_LAYER_META.filter(m => (spatialLayersRef.current[m.key] || {}).visible).length}/{SPATIAL_LAYER_META.length}
          </span>
        </button>
        {layersOpen && (
          <div className="px-1.5 pb-1.5 space-y-0.5 max-h-72 overflow-y-auto">
            {SPATIAL_LAYER_META.map(m => {
              const st = spatialLayersRef.current[m.key] || { visible: false, count: 0, note: null };
              return (
                <button key={m.key}
                  onClick={() => { window.kedisMapController?.toggleSpatialLayer?.(m.key, !st.visible); setLayersTick(t => t + 1); }}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-[10px] transition-colors ${st.visible ? 'bg-cyan-500/15 text-cyan-200' : 'text-text-tertiary hover:text-text-primary hover:bg-surface-elevated'}`}
                  aria-pressed={st.visible}>
                  <span className="text-[9px]">{st.visible ? '◉' : '○'}</span>
                  <span className="truncate">{m.label}</span>
                  <span className="text-[8px] font-mono text-text-tertiary ml-auto">{st.count || ''}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
    {!ready && (
      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-surface-deepest">
        {mapError ? (
          <div className="flex flex-col items-center max-w-[300px] text-center px-6">
            <div className="w-12 h-12 rounded-full border border-amber-500/30 bg-amber-500/10 flex items-center justify-center mb-4">
              <i className="icon-triangle-alert text-amber-400"></i>
            </div>
            <div className="text-sm font-semibold text-text-primary mb-1.5">Map is warming up</div>
            <div className="text-[11px] text-text-tertiary leading-relaxed mb-5">{mapError} Auto-retrying…</div>
            <div className="w-5 h-5 rounded-full border-2 border-amber-500/30 border-t-amber-500 animate-spin"></div>
          </div>
        ) : (<>
        {/* Animated map skeleton grid */}
        <div className="relative w-48 h-48 mb-6">
          {/* Glow ring */}
          <div className="absolute inset-0 rounded-full border border-blue-500/20 animate-ping" style={{ animationDuration: '2s' }}></div>
          <div className="absolute inset-2 rounded-full border border-blue-500/10"></div>
          {/* Center spinner */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-12 h-12 rounded-full border-2 border-blue-500/20"></div>
            <div className="absolute w-12 h-12 rounded-full border-2 border-blue-500 border-t-transparent animate-spin"></div>
          </div>
          {/* Floating dots representing schools */}
          {[0, 60, 120, 180, 240, 300].map((deg, i) => (
            <div key={i} className="absolute w-1.5 h-1.5 rounded-full bg-blue-400/60"
                 style={{
                   left: `${50 + 38 * Math.cos((deg * Math.PI) / 180)}%`,
                   top: `${50 + 38 * Math.sin((deg * Math.PI) / 180)}%`,
                   animation: `pulse 1.5s ease-in-out ${i * 0.25}s infinite`,
                 }}></div>
          ))}
        </div>
        {/* Text */}
        <div className="text-sm font-semibold text-text-primary mb-1.5">Initializing Spatial Intelligence</div>
        <div className="text-[10px] text-text-tertiary font-mono tracking-wider">KEDIS · Kericho County</div>
        {/* Shimmer bar */}
        <div className="mt-4 w-40 h-1 rounded-full bg-white/[0.04] overflow-hidden">
          <div className="h-full w-1/3 rounded-full bg-gradient-to-r from-transparent via-blue-500/40 to-transparent animate-[shimmer_1.5s_ease-in-out_infinite]"></div>
        </div>
        </>)}
      </div>
    )}
    {/* Internal UI controls — only shown when NOT controlled externally (standalone use: field dashboard, school page) */}
    {!hasExternalControls && <>
      <div className="absolute top-3 left-3 z-10 flex flex-wrap gap-2 max-w-[calc(100%-1.5rem)]">
        <div className="bg-slate-950/60 backdrop-blur-2xl border border-white/10 rounded-xl px-3 py-2 shadow-xl max-w-[230px]">
          <div className="text-[9px] uppercase tracking-[0.18em] text-text-tertiary">KEDIS Spatial</div>
          <div className="text-xs text-text-primary font-semibold">3D intelligence terrain</div>
        </div>
        <div className="bg-slate-950/60 backdrop-blur-2xl border border-white/10 rounded-xl p-1 flex gap-1 overflow-x-auto max-w-full">
          {['health','risk','capacity','off'].map(m => <button key={m} onClick={() => setMode(m)} className={`touch-target px-2 py-1.5 rounded-lg text-[10px] font-semibold capitalize ${mode===m ? 'bg-blue-500 text-white' : 'text-text-secondary hover:text-text-primary hover:bg-surface-hover'}`}>{m}</button>)}
        </div>
      </div>
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-2">
        <button onClick={() => setTerrainFn()} className={`touch-target bg-slate-950/60 backdrop-blur-2xl border rounded-xl px-3 py-2 text-[10px] font-semibold ${terrain ? 'border-blue-400/40 text-blue-300' : 'border-white/10 text-text-secondary'}`}>Terrain {terrain ? 'ON' : 'OFF'}</button>
        <div className="bg-slate-950/60 backdrop-blur-2xl border border-white/10 rounded-xl p-1 flex flex-col">
          <button onClick={() => setPitch(p => Math.min(78,p+8))} className="touch-target w-10 h-10 text-text-secondary hover:text-text-primary">+</button>
          <div className="text-[8px] text-text-tertiary text-center">{Math.round(pitch)}°</div>
          <button onClick={() => setPitch(p => Math.max(0,p-8))} className="touch-target w-10 h-10 text-text-secondary hover:text-text-primary">−</button>
        </div>
      </div>
    </>}
    {/* Attribution — subtle, bottom-right */}
    <div className="absolute bottom-3 right-3 z-10 bg-slate-950/60 backdrop-blur-2xl border border-white/10 rounded-lg px-2.5 py-1.5 text-[9px] text-text-tertiary hidden sm:block pointer-events-auto">Mapbox Satellite · Mapbox Streets · Mapillary</div>
  </div>;
}

window.SpatialView3D = SpatialView3D;
