/* Godseye 3D spatial intelligence surface.
 * MapLibre GL JS + OpenFreeMap. Keeps the existing school data contract and
 * exposes a small controller on window.godseyeMapController for the AI layer.
 */
const { useEffect, useRef, useState, useMemo } = React;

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
  const midLat = (swLat + neLat) / 2;
  const midLng = (swLng + neLng) / 2;
  return [[swLng, swLat], [neLng, swLat], [neLng, neLat], [swLng, neLat], [swLng, swLat], [midLng, midLat]];
}

function schoolSquare(lng, lat, radius = 0.0012) {
  return [[
    [lng-radius, lat-radius], [lng+radius, lat-radius],
    [lng+radius, lat+radius], [lng-radius, lat+radius],
    [lng-radius, lat-radius]
  ]];
}

function SpatialView3D({ schools = [], constituencies = [], onSelectSchool }) {
  const mapEl = useRef(null);
  const mapRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState('health');
  const [terrain, setTerrain] = useState(true);
  const [pitch, setPitch] = useState(58);
  const [selected, setSelected] = useState(null);

  const validSchools = useMemo(() => schools.filter(s => Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lng))), [schools]);

  const schoolGeoJSON = useMemo(() => ({
    type: 'FeatureCollection',
    features: validSchools.map(s => ({
      type: 'Feature', id: String(s.id),
      geometry: { type: 'Point', coordinates: [Number(s.lng), Number(s.lat)] },
      properties: {
        id: String(s.id), name: s.name || '', health: s.health || 'warning', score: Number(s.score || 0),
        students: Number(s.capacity?.students || 0), teachers: Number(s.capacity?.teachers || 0),
        ratio: Number.parseFloat(String(s.capacity?.ratio || '0')) || 0,
        constituency: s.constituency || '', phase: s.phase || ''
      }
    }))
  }), [validSchools]);

  const columnGeoJSON = useMemo(() => ({
    type: 'FeatureCollection',
    features: validSchools.map(s => {
      const ratio = Number.parseFloat(String(s.capacity?.ratio || '0')) || 0;
      const score = Number(s.score || 0);
      const height = mode === 'risk'
        ? Math.max(40, (100 - score) * 22)
        : mode === 'capacity'
          ? Math.max(30, Math.min(900, Number(s.capacity?.students || 0) / 3))
          : Math.max(30, Math.min(900, ratio * 28));
      return {
        type: 'Feature', id: String(s.id),
        geometry: { type: 'Polygon', coordinates: schoolSquare(Number(s.lng), Number(s.lat)) },
        properties: { id: String(s.id), health: s.health || 'warning', height }
      };
    })
  }), [validSchools, mode]);

  const constituencyGeoJSON = useMemo(() => ({
    type: 'FeatureCollection',
    features: constituencies.map(c => {
      const polygon = boundsPolygon(c);
      if (!polygon) return null;
      const cSchools = schools.filter(s => s.constituency === c.id);
      const avg = cSchools.length ? Math.round(cSchools.reduce((a, s) => a + Number(s.score || 0), 0) / cSchools.length) : 0;
      return {
        type: 'Feature', id: String(c.id), geometry: { type: 'Polygon', coordinates: [polygon] },
        properties: { id: c.id, name: c.name || c.id, avgScore: avg, schools: cSchools.length }
      };
    }).filter(Boolean)
  }), [constituencies, schools]);

  useEffect(() => {
    if (!mapEl.current || mapRef.current || typeof maplibregl === 'undefined') return;

    const map = new maplibregl.Map({
      container: mapEl.current,
      style: 'https://tiles.openfreemap.org/styles/3d',
      center: [35.28, -0.37],
      zoom: 8.8,
      pitch,
      bearing: -12,
      maxPitch: 85,
      attributionControl: true,
      antialias: false,
      cooperativeGestures: false,
    });
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 120, unit: 'metric' }), 'bottom-left');
    mapRef.current = map;

    const onLoad = () => {
      map.setProjection({ type: 'globe' });
      map.addSource('godseye-schools', { type: 'geojson', data: schoolGeoJSON, cluster: true, clusterMaxZoom: 13, clusterRadius: 48 });
      map.addSource('godseye-columns', { type: 'geojson', data: columnGeoJSON });
      map.addSource('godseye-constituencies', { type: 'geojson', data: constituencyGeoJSON });

      map.addLayer({
        id: 'godseye-constituency-fill', type: 'fill', source: 'godseye-constituencies',
        paint: {
          'fill-color': ['step', ['get','avgScore'], '#EF4444', 50, '#F59E0B', 75, '#10B981'],
          'fill-opacity': 0.10
        }
      });
      map.addLayer({ id: 'godseye-constituency-line', type: 'line', source: 'godseye-constituencies', paint: { 'line-color': '#60A5FA', 'line-width': 1.2, 'line-opacity': 0.55 } });

      map.addLayer({
        id: 'godseye-columns', type: 'fill-extrusion', source: 'godseye-columns', minzoom: 8,
        paint: {
          'fill-extrusion-color': ['match', ['get','health'], 'critical', '#EF4444', 'warning', '#F59E0B', '#10B981'],
          'fill-extrusion-height': ['get','height'],
          'fill-extrusion-base': 0,
          'fill-extrusion-opacity': 0.58,
          'fill-extrusion-vertical-gradient': true
        }
      });

      map.addLayer({
        id: 'godseye-clusters', type: 'circle', source: 'godseye-schools', filter: ['has','point_count'],
        paint: {
          'circle-color': '#3B82F6', 'circle-radius': ['step',['get','point_count'],18,50,24,200,30],
          'circle-opacity': 0.78, 'circle-stroke-color': '#BFDBFE', 'circle-stroke-width': 1.5
        }
      });
      map.addLayer({
        id: 'godseye-cluster-count', type: 'symbol', source: 'godseye-schools', filter: ['has','point_count'],
        layout: { 'text-field': ['get','point_count_abbreviated'], 'text-size': 11 },
        paint: { 'text-color': '#fff' }
      });
      map.addLayer({
        id: 'godseye-schools', type: 'circle', source: 'godseye-schools', filter: ['!', ['has','point_count']],
        paint: {
          'circle-color': ['match', ['get','health'], 'critical', '#EF4444', 'warning', '#F59E0B', '#10B981'],
          'circle-radius': ['interpolate',['linear'],['zoom'],7,3.5,11,5.5,15,8],
          'circle-stroke-color': ['case',['boolean',['feature-state','highlighted'],false],'#FFFFFF','#0F172A'],
          'circle-stroke-width': ['case',['boolean',['feature-state','highlighted'],false],3,1.2],
          'circle-opacity': 0.95
        }
      });

      map.addLayer({
        id: 'godseye-labels', type: 'symbol', source: 'godseye-schools', filter: ['!', ['has','point_count']], minzoom: 12,
        layout: { 'text-field': ['get','name'], 'text-size': 10, 'text-offset': [0, 1.2], 'text-anchor': 'top', 'text-max-width': 12 },
        paint: { 'text-color': '#E2E8F0', 'text-halo-color': '#080C14', 'text-halo-width': 1.2 }
      });

      map.on('click', 'godseye-clusters', e => {
        const features = map.queryRenderedFeatures(e.point, { layers: ['godseye-clusters'] });
        const clusterId = features[0]?.properties?.cluster_id;
        if (clusterId == null) return;
        map.getSource('godseye-schools').getClusterExpansionZoom(clusterId, (err, zoom) => {
          if (err) return;
          map.easeTo({ center: features[0].geometry.coordinates, zoom: Math.min(zoom, 16), duration: 900, pitch: Math.min(map.getPitch() + 8, 70) });
        });
      });

      const selectSchool = feature => {
        if (!feature) return;
        const id = String(feature.properties.id);
        const school = schools.find(s => String(s.id) === id);
        if (!school) return;
        setSelected(school);
        onSelectSchool?.(school);
        map.flyTo({ center: [Number(school.lng), Number(school.lat)], zoom: 16, pitch: 62, duration: 1100, essential: true });
        map.setFeatureState({ source: 'godseye-schools', id }, { highlighted: true });
      };

      map.on('click', 'godseye-schools', e => selectSchool(e.features?.[0]));
      map.on('click', 'godseye-constituency-fill', e => {
        const p = e.features?.[0]?.properties;
        if (p) map.flyTo({ center: e.lngLat.toArray(), zoom: 11.5, pitch: 58, duration: 1000 });
      });
      ['godseye-schools','godseye-clusters','godseye-constituency-fill'].forEach(layer => map.on('mouseenter', layer, () => map.getCanvas().style.cursor = 'pointer'));
      ['godseye-schools','godseye-clusters','godseye-constituency-fill'].forEach(layer => map.on('mouseleave', layer, () => map.getCanvas().style.cursor = ''));

      setReady(true);
      setTimeout(() => map.resize(), 100);
    };
    map.on('load', onLoad);
    return () => {
      delete window.godseyeMapController;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const update = () => {
      const src = map.getSource('godseye-schools');
      if (src) src.setData(schoolGeoJSON);
      const col = map.getSource('godseye-columns');
      if (col) col.setData(columnGeoJSON);
      const con = map.getSource('godseye-constituencies');
      if (con) con.setData(constituencyGeoJSON);
    };
    update();
  }, [schoolGeoJSON, columnGeoJSON, constituencyGeoJSON, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (map.getLayer('godseye-columns')) map.setLayoutProperty('godseye-columns', 'visibility', mode === 'off' ? 'none' : 'visible');
    if (map.getLayer('godseye-columns')) map.setPaintProperty('godseye-columns', 'fill-extrusion-opacity', mode === 'off' ? 0 : 0.58);
  }, [mode, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (typeof map.setTerrain === 'function') {
      try { map.setTerrain(terrain ? { source: 'terrain' } : null); } catch (_) { /* style may already own terrain */ }
    }
    map.easeTo({ pitch, duration: 500 });
  }, [terrain, pitch, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const controller = {
      flyTo: ({ lat, lng, zoom = 13, pitch: p = 58, bearing = -12 }) => map.flyTo({ center: [Number(lng), Number(lat)], zoom, pitch: p, bearing, duration: 1400, essential: true }),
      focusConstituency: id => {
        const c = constituencies.find(x => String(x.id).toLowerCase() === String(id).toLowerCase() || String(x.name).toLowerCase() === String(id).toLowerCase());
        if (!c?.bounds) return { ok:false, reason:'Constituency not found' };
        const [[swLat, swLng], [neLat, neLng]] = c.bounds;
        map.fitBounds([[swLng, swLat],[neLng, neLat]], { padding: 80, maxZoom: 12, pitch: 58, duration: 1300 });
        return { ok:true, constituency:c.name };
      },
      zoom: delta => { map.zoomTo(Math.max(2, Math.min(20, map.getZoom() + Number(delta || 0))), { duration: 650 }); return { ok:true }; },
      setPitch: value => { map.easeTo({ pitch: Math.max(0, Math.min(80, Number(value))), duration: 700 }); return { ok:true }; },
      rotate: degrees => { map.rotateTo(map.getBearing() + Number(degrees || 0), { duration: 900 }); return { ok:true }; },
      setMode: next => { setMode(['health','risk','capacity','off'].includes(next) ? next : 'health'); return { ok:true, mode:next }; },
      setHealthFilter: status => {
        const s = String(status || '').toLowerCase();
        if (!['good','warning','critical','all'].includes(s)) return { ok:false };
        if (s === 'all') map.setFilter('godseye-schools', ['!', ['has','point_count']]);
        else map.setFilter('godseye-schools', ['all', ['!', ['has','point_count']], ['==', ['get','health'], s]]);
        return { ok:true, filter:s };
      },
      highlightSchools: ids => {
        const wanted = new Set((ids || []).map(String));
        validSchools.forEach(s => map.setFeatureState({ source:'godseye-schools', id:String(s.id) }, { highlighted:wanted.has(String(s.id)) }));
        return { ok:true, count:wanted.size };
      },
      selectSchool: id => {
        const school = schools.find(s => String(s.id) === String(id));
        if (!school) return { ok:false, reason:'School not found' };
        setSelected(school); onSelectSchool?.(school);
        map.flyTo({ center:[Number(school.lng),Number(school.lat)], zoom:16, pitch:62, duration:1100, essential:true });
        map.setFeatureState({ source:'godseye-schools', id:String(school.id) }, { highlighted:true });
        return { ok:true, school:school.name };
      },
      reset: () => { map.flyTo({ center:[35.28,-0.37], zoom:8.8, pitch:58, bearing:-12, duration:1200 }); return {ok:true}; },
      getState: () => ({ center:map.getCenter().toArray(), zoom:Number(map.getZoom().toFixed(2)), pitch:Number(map.getPitch().toFixed(1)), bearing:Number(map.getBearing().toFixed(1)), mode })
    };
    window.godseyeMapController = controller;
    return () => { if (window.godseyeMapController === controller) delete window.godseyeMapController; };
  }, [ready, schools, constituencies, validSchools, mode, onSelectSchool]);

  return (
    <div className="relative flex-1 min-h-0 rounded-xl overflow-hidden bg-[#07101c]">
      <div ref={mapEl} className="absolute inset-0" />
      {!ready && <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#07101c]/90 backdrop-blur-sm"><div className="text-xs text-slate-400">Initializing 3D spatial intelligence…</div></div>}
      <div className="absolute top-3 left-3 z-10 flex flex-wrap gap-2 max-w-[calc(100%-1.5rem)]">
        <div className="bg-slate-950/80 backdrop-blur-xl border border-white/10 rounded-xl px-3 py-2 shadow-xl">
          <div className="text-[9px] uppercase tracking-[0.18em] text-slate-500">Godseye Spatial</div>
          <div className="text-xs text-slate-200 font-semibold">3D intelligence terrain</div>
        </div>
        <div className="bg-slate-950/80 backdrop-blur-xl border border-white/10 rounded-xl p-1 flex gap-1">
          {['health','risk','capacity','off'].map(m => <button key={m} onClick={() => setMode(m)} className={`px-2 py-1.5 rounded-lg text-[10px] font-semibold capitalize ${mode===m ? 'bg-blue-500 text-white' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}>{m}</button>)}
        </div>
      </div>
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-2">
        <button onClick={() => setTerrain(v => !v)} className={`bg-slate-950/80 backdrop-blur-xl border rounded-xl px-3 py-2 text-[10px] font-semibold ${terrain ? 'border-blue-400/40 text-blue-300' : 'border-white/10 text-slate-400'}`}>Terrain {terrain ? 'ON' : 'OFF'}</button>
        <div className="bg-slate-950/80 backdrop-blur-xl border border-white/10 rounded-xl p-1 flex flex-col">
          <button onClick={() => setPitch(p => Math.min(78,p+8))} className="w-8 h-8 text-slate-300 hover:text-white">+</button>
          <div className="text-[8px] text-slate-500 text-center">{Math.round(pitch)}°</div>
          <button onClick={() => setPitch(p => Math.max(0,p-8))} className="w-8 h-8 text-slate-300 hover:text-white">−</button>
        </div>
      </div>
      {selected && <div className="absolute bottom-3 left-3 z-10 bg-slate-950/90 backdrop-blur-xl border border-white/10 rounded-xl px-3 py-2 max-w-[280px] shadow-2xl"><div className="text-xs font-semibold text-white truncate">{g3dEscape(selected.name)}</div><div className="text-[10px] text-slate-400">{selected.constituency} · {selected.health} · {selected.score}%</div></div>}
      <div className="absolute bottom-3 right-3 z-10 bg-slate-950/75 backdrop-blur-xl border border-white/10 rounded-lg px-2.5 py-1.5 text-[9px] text-slate-500">OpenFreeMap · OpenStreetMap · MapLibre</div>
    </div>
  );
}
