/* KEDIS 3D spatial intelligence surface.
 * MapLibre GL JS + OpenFreeMap. Optimized for mobile/low-power devices while
 * retaining the AI map controller used by VIA.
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
  const [ready, setReady] = useState(false);
  const [mapError, setMapError] = useState(null);
  const [retryKey, setRetryKey] = useState(0);
  const [internalMode, setInternalMode] = useState('health');
  const [internalTerrain, setInternalTerrain] = useState(true);
  const [internalPitch, setInternalPitch] = useState(58);
  const [selected, setSelected] = useState(null);

  // Use external props when provided, fall back to internal state
  const hasExternalControls = externalMode !== undefined || externalTerrain !== undefined || externalPitch !== undefined;
  const mode = externalMode ?? internalMode;
  const terrain = externalTerrain ?? internalTerrain;
  const pitch = externalPitch ?? internalPitch;

  const setMode = useCallback((m) => {
    if (onModeChange) onModeChange(m);
    else setInternalMode(m);
  }, [onModeChange]);

  const setTerrainFn = useCallback((v) => {
    if (onTerrainToggle) onTerrainToggle();
    else setInternalTerrain(prev => !prev);
  }, [onTerrainToggle]);

  const setPitch = useCallback((fn) => {
    const newVal = typeof fn === 'function' ? fn(internalPitch) : fn;
    if (onPitchChange) onPitchChange(newVal);
    else setInternalPitch(newVal);
  }, [onPitchChange, internalPitch]);

  const deviceProfile = useMemo(() => {
    const mobile = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches;
    const cores = typeof navigator !== 'undefined' ? Number(navigator.hardwareConcurrency || 8) : 8;
    const reducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    return {
      mobile,
      lowPower: mobile || cores <= 4 || reducedMotion,
      duration: reducedMotion ? 1 : (mobile ? 600 : 1100),
      maxZoom: mobile ? 18 : 20,
    };
  }, []);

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

    // maplibre is injected asynchronously by the SpatialView runtime loader
    // (SpatialView.js). If it hasn't arrived yet, wait for it instead of
    // bailing out forever — the effect re-runs via retryKey once it lands.
    if (typeof maplibregl === 'undefined' || typeof window.maplibregl === 'undefined') {
      const wait = setInterval(() => {
        if (typeof window.maplibregl !== 'undefined') {
          clearInterval(wait);
          setRetryKey(k => k + 1);
        }
      }, 200);
      const bail = setTimeout(() => {
        clearInterval(wait);
        if (!mapRef.current) setMapError('The 3D map library could not be loaded. Check your connection and try again.');
      }, 25000);
      return () => { clearInterval(wait); clearTimeout(bail); };
    }

    const styleUrl = 'https://tiles.openfreemap.org/styles/dark';
    const transformStyle = next => ({
      ...next,
      layers: (next.layers || []).map(layer => {
        const icon = layer.layout && layer.layout['icon-image'];
        const usesCircle11 = Array.isArray(icon)
          ? JSON.stringify(icon).includes('circle-11')
          : String(icon || '').includes('circle-11');
        return usesCircle11
          ? { ...layer, layout: { ...layer.layout, 'icon-image': '' } }
          : layer;
      }),
    });

    let active = true;
    // If the map hasn't loaded within 15s, surface an error state instead of an infinite skeleton
    const loadTimer = setTimeout(() => {
      if (active && !mapRef.current?.loaded()) setMapError('The map is taking too long to load. Check your connection and try again.');
    }, 15000);
    const initMap = style => {
      if (!active || mapRef.current) return;
      const map = new maplibregl.Map({
        container: mapEl.current,
        style,
        center: [35.28, -0.37],
        zoom: 8.8,
        pitch: deviceProfile.mobile ? 48 : pitch,
        bearing: -12,
        maxPitch: deviceProfile.mobile ? 72 : 85,
        maxZoom: deviceProfile.maxZoom,
        attributionControl: true,
        antialias: false,
        cooperativeGestures: false,
        fadeDuration: deviceProfile.lowPower ? 0 : 300,
      });
      map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
      map.addControl(new maplibregl.ScaleControl({ maxWidth: 120, unit: 'metric' }), 'bottom-left');

      // Suppress known harmless vector tile decoder warnings from OpenFreeMap tiles
      map.on('error', e => {
        const msg = e?.error?.message || e?.message || '';
        if (msg.includes('Unimplemented type') || msg.includes('Aborted')) return;
        console.warn('[maplibre]', msg);
      });

      mapRef.current = map;

      const onLoad = () => {
        // Default to mercator — the OpenFreeMap style is mercator-designed and renders
        // reliably; globe/terrain/aerial are opt-in via setView('globe'|'terrain'|'aerial').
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

        map.addSource('kedis-schools', { type: 'geojson', data: schoolGeoJSON, cluster: true, clusterMaxZoom: deviceProfile.mobile ? 12 : 13, clusterRadius: deviceProfile.mobile ? 56 : 48, promoteId: 'id' });
        map.addSource('kedis-columns', { type: 'geojson', data: columnGeoJSON, promoteId: 'id' });
        map.addSource('kedis-constituencies', { type: 'geojson', data: constituencyGeoJSON });

        map.addLayer({ id: 'kedis-constituency-fill', type: 'fill', source: 'kedis-constituencies', paint: { 'fill-color': ['step', ['get','avgScore'], '#EF4444', 50, '#F59E0B', 75, '#10B981'], 'fill-opacity': 0.10 } });
        map.addLayer({ id: 'kedis-constituency-line', type: 'line', source: 'kedis-constituencies', paint: { 'line-color': '#60A5FA', 'line-width': 1.2, 'line-opacity': 0.55 } });

        map.addLayer({
          id: 'kedis-columns', type: 'fill-extrusion', source: 'kedis-columns', minzoom: deviceProfile.mobile ? 11.5 : 11,
          paint: {
            'fill-extrusion-color': ['match', ['get','health'], 'critical', '#EF4444', 'warning', '#F59E0B', '#10B981'],
            'fill-extrusion-height': ['get','height'], 'fill-extrusion-base': 0,
            'fill-extrusion-opacity': deviceProfile.lowPower ? 0.48 : 0.58,
            'fill-extrusion-vertical-gradient': !deviceProfile.lowPower
          }
        });

        map.addLayer({ id: 'kedis-clusters', type: 'circle', source: 'kedis-schools', filter: ['has','point_count'], paint: { 'circle-color': '#3B82F6', 'circle-radius': ['step',['get','point_count'],18,50,24,200,30], 'circle-opacity': 0.78, 'circle-stroke-color': '#BFDBFE', 'circle-stroke-width': 1.5 } });
        map.addLayer({ id: 'kedis-cluster-count', type: 'symbol', source: 'kedis-schools', filter: ['has','point_count'], layout: { 'text-field': ['get','point_count_abbreviated'], 'text-size': deviceProfile.mobile ? 10 : 11 }, paint: { 'text-color': '#fff' } });
        // Critical school glow halo — pulsing red ring behind critical markers
        map.addLayer({
          id: 'kedis-critical-glow', type: 'circle', source: 'kedis-schools',
          filter: ['all', ['!', ['has','point_count']], ['==', ['get','health'], 'critical']],
          paint: {
            'circle-radius': ['interpolate',['linear'],['zoom'],7,6,11,10,15,deviceProfile.mobile ? 12 : 14],
            'circle-color': 'rgba(239,68,68,0.25)',
            'circle-blur': 1.5,
            'circle-opacity': 0.7,
          }
        });
        map.addLayer({
          id: 'kedis-schools', type: 'circle', source: 'kedis-schools', filter: ['!', ['has','point_count']],
          paint: {
            'circle-color': ['match', ['get','health'], 'critical', '#EF4444', 'warning', '#F59E0B', '#10B981'],
            'circle-radius': ['interpolate',['linear'],['zoom'],7,3.5,11,5.5,15,deviceProfile.mobile ? 7 : 8],
            'circle-stroke-color': ['case',['boolean',['feature-state','highlighted'],false],'#FFFFFF',['match',['get','health'],'critical','#FCA5A5','#0F172A']],
            'circle-stroke-width': ['case',['boolean',['feature-state','highlighted'],false],3,['match',['get','health'],'critical',2,1.2]],
            'circle-opacity': 0.95
          }
        });
        map.addLayer({ id: 'kedis-labels', type: 'symbol', source: 'kedis-schools', filter: ['!', ['has','point_count']], minzoom: deviceProfile.mobile ? 12 : 11, layout: { 'text-field': ['get','name'], 'text-size': 10, 'text-offset': [0, 1.2], 'text-anchor': 'top', 'text-max-width': 12 }, paint: { 'text-color': '#E2E8F0', 'text-halo-color': '#080C14', 'text-halo-width': 1.2 } });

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
          const school = schools.find(s => String(s.id) === id);
          if (!school) return;
          setSelected(school);
          onSelectSchool?.(school);
          map.flyTo({ center: [Number(school.lng), Number(school.lat)], zoom: deviceProfile.mobile ? 15 : 16, pitch: deviceProfile.mobile ? 52 : 62, duration: deviceProfile.duration, essential: true });
          map.setFeatureState({ source: 'kedis-schools', id }, { highlighted: true });
        };

        map.on('click', 'kedis-schools', e => selectSchool(e.features?.[0]));
        map.on('click', 'kedis-constituency-fill', e => { if (e.features?.[0]) map.flyTo({ center: e.lngLat.toArray(), zoom: 11.5, pitch: deviceProfile.mobile ? 48 : 58, duration: deviceProfile.duration }); });
        ['kedis-schools','kedis-clusters','kedis-constituency-fill'].forEach(layer => map.on('mouseenter', layer, () => map.getCanvas().style.cursor = 'pointer'));
        ['kedis-schools','kedis-clusters','kedis-constituency-fill'].forEach(layer => map.on('mouseleave', layer, () => map.getCanvas().style.cursor = ''));

        setReady(true);
        requestAnimationFrame(() => map.resize());
      };
      map.on('load', onLoad);
    };

    fetch(styleUrl, { cache: 'force-cache' })
      .then(r => { if (!r.ok) throw new Error('style ' + r.status); return r.json(); })
      .then(transformStyle)
      .then(initMap)
      .catch(() => initMap(styleUrl));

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

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (map.getLayer('kedis-columns')) {
      map.setLayoutProperty('kedis-columns', 'visibility', mode === 'off' ? 'none' : 'visible');
      map.setPaintProperty('kedis-columns', 'fill-extrusion-opacity', mode === 'off' ? 0 : (deviceProfile.lowPower ? 0.48 : 0.58));
    }
  }, [mode, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    try {
      if (terrain) {
        if (!map.getSource('terrain-dem')) {
          map.addSource('terrain-dem', {
            type: 'raster-dem',
            tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
            encoding: 'terrarium',
            tileSize: 256,
            maxzoom: 15
          });
        }
        map.setTerrain({ source: 'terrain-dem', exaggeration: 1.2 });
      } else {
        map.setTerrain(null);
      }
    } catch (_) {}
    map.easeTo({ pitch: Math.min(pitch, deviceProfile.mobile ? 72 : 80), duration: deviceProfile.duration });
  }, [terrain, pitch, ready]);

  // Pulse animation for critical school glow — 60fps sine wave, ~1.3s full cycle
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    let frame;
    let tick = 0;
    const pulse = () => {
      if (!map.getLayer('kedis-critical-glow')) { cancelAnimationFrame(frame); return; }
      // Smooth sine wave between 0.3 and 0.8 opacity
      const opacity = 0.55 + 0.25 * Math.sin(tick * 0.08);
      map.setPaintProperty('kedis-critical-glow', 'circle-opacity', opacity);
      // Also pulse the blur for a breathing effect
      const blur = 1.5 + 0.5 * Math.sin(tick * 0.08);
      map.setPaintProperty('kedis-critical-glow', 'circle-blur', blur);
      tick++;
      frame = requestAnimationFrame(pulse);
    };
    // Start after a short delay so the initial render is immediate
    const startTimer = setTimeout(() => { frame = requestAnimationFrame(pulse); }, 800);
    return () => { clearTimeout(startTimer); if (frame) cancelAnimationFrame(frame); };
  }, [ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const controller = {
      flyTo: ({ lat, lng, zoom = 13, pitch: p = 58, bearing = -12 }) => { map.flyTo({ center: [Number(lng), Number(lat)], zoom: Math.min(Number(zoom), deviceProfile.maxZoom), pitch: Math.min(Number(p), deviceProfile.mobile ? 72 : 80), bearing, duration: deviceProfile.duration, essential: true }); return { ok:true }; },
      setView: name => {
        const v = String(name || '').toLowerCase();
        const aerialId = 'kedis-aerial-imagery';
        try {
          /* Aerial: Esri World Imagery raster below the KEDIS overlay stack */
          if (v === 'aerial') {
            if (!map.getSource('kedis-aerial')) {
              map.addSource('kedis-aerial', {
                type: 'raster',
                tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
                tileSize: 256,
                maxzoom: 19,
                attribution: 'Esri World Imagery'
              });
            }
            const before = map.getLayer('kedis-constituency-fill') ? 'kedis-constituency-fill' : undefined;
            if (!map.getLayer(aerialId)) {
              map.addLayer({ id: aerialId, type: 'raster', source: 'kedis-aerial', paint: { 'raster-opacity': 0.92 } }, before);
            } else {
              map.setLayoutProperty(aerialId, 'visibility', 'visible');
            }
            try { map.setProjection({ type: 'mercator' }); } catch (_) {}
            try { map.setTerrain(null); } catch (_) {}
            return { ok: true, view: 'aerial' };
          }
          /* All non-aerial views hide the imagery layer */
          if (map.getLayer(aerialId)) map.setLayoutProperty(aerialId, 'visibility', 'none');
          if (v === 'globe') {
            if (deviceProfile.mobile) return { ok: true, view: 'globe', note: 'mercator on mobile' };
            try { map.setProjection({ type: 'globe' }); } catch (_) {}
            try { map.setTerrain(null); } catch (_) {}
            return { ok: true, view: 'globe' };
          }
          if (v === 'standard') {
            try { map.setProjection({ type: 'mercator' }); } catch (_) {}
            try { map.setTerrain(null); } catch (_) {}
            return { ok: true, view: 'standard' };
          }
          if (v === 'terrain') {
            try { map.setProjection({ type: 'mercator' }); } catch (_) {}
            if (!map.getSource('terrain-dem')) {
              map.addSource('terrain-dem', {
                type: 'raster-dem',
                tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
                encoding: 'terrarium',
                tileSize: 256,
                maxzoom: 15
              });
            }
            map.setTerrain({ source: 'terrain-dem', exaggeration: 1.2 });
            return { ok: true, view: 'terrain' };
          }
          return { ok: false, reason: `Unknown view: ${name}` };
        } catch (e) {
          return { ok: false, reason: e.message || 'View switch failed' };
        }
      },
      focusConstituency: id => {
        const c = constituencies.find(x => String(x.id).toLowerCase() === String(id).toLowerCase() || String(x.name).toLowerCase() === String(id).toLowerCase());
        if (!c?.bounds) return { ok:false, reason:'Constituency not found' };
        const [[swLat, swLng], [neLat, neLng]] = c.bounds;
        map.fitBounds([[swLng, swLat],[neLng, neLat]], { padding: deviceProfile.mobile ? 42 : 80, maxZoom: 12, pitch: deviceProfile.mobile ? 48 : 58, duration: deviceProfile.duration });
        return { ok:true, constituency:c.name };
      },
      zoom: delta => { map.zoomTo(Math.max(2, Math.min(deviceProfile.maxZoom, map.getZoom() + Number(delta || 0))), { duration: deviceProfile.duration }); return { ok:true }; },
      setPitch: value => { map.easeTo({ pitch: Math.max(0, Math.min(deviceProfile.mobile ? 72 : 80, Number(value))), duration: deviceProfile.duration }); return { ok:true }; },
      rotate: degrees => { map.rotateTo(map.getBearing() + Number(degrees || 0), { duration: deviceProfile.duration }); return { ok:true }; },
      setMode: next => { setMode(['health','risk','capacity','off'].includes(next) ? next : 'health'); return { ok:true, mode:next }; },
      setHealthFilter: status => {
        const s = String(status || '').toLowerCase();
        if (!['good','warning','critical','all'].includes(s)) return { ok:false, reason:'Invalid health filter' };
        if (s === 'all') map.setFilter('kedis-schools', ['!', ['has','point_count']]);
        else map.setFilter('kedis-schools', ['all', ['!', ['has','point_count']], ['==', ['get','health'], s]]);
        return { ok:true, filter:s };
      },
      highlightSchools: ids => {
        const wanted = new Set((ids || []).map(String));
        validSchools.forEach(s => map.setFeatureState({ source:'kedis-schools', id:String(s.id) }, { highlighted:wanted.has(String(s.id)) }));
        return { ok:true, count:wanted.size };
      },
      selectSchool: id => {
        const school = schools.find(s => String(s.id) === String(id));
        if (!school) return { ok:false, reason:'School not found' };
        setSelected(school); onSelectSchool?.(school);
        map.flyTo({ center:[Number(school.lng),Number(school.lat)], zoom:deviceProfile.mobile ? 15 : 16, pitch:deviceProfile.mobile ? 52 : 62, duration:deviceProfile.duration, essential:true });
        map.setFeatureState({ source:'kedis-schools', id:String(school.id) }, { highlighted:true });
        return { ok:true, school:school.name };
      },
      reset: () => { map.flyTo({ center:[35.28,-0.37], zoom:8.8, pitch:deviceProfile.mobile ? 48 : 58, bearing:-12, duration:deviceProfile.duration }); return {ok:true}; },
      getState: () => ({ center:map.getCenter().toArray(), zoom:Number(map.getZoom().toFixed(2)), pitch:Number(map.getPitch().toFixed(1)), bearing:Number(map.getBearing().toFixed(1)), mode, deviceProfile:deviceProfile.mobile?'mobile':'desktop' })
    };
    window.kedisMapController = controller;
    window.godseyeMapController = controller;
    return () => { if (window.kedisMapController === controller) delete window.kedisMapController; if (window.godseyeMapController === controller) delete window.godseyeMapController; };
  }, [ready, schools, constituencies, validSchools, mode, onSelectSchool, setMode]);

  return <div className="relative w-full h-full overflow-hidden bg-surface-deepest">
    <div ref={mapEl} className="absolute inset-0" />
    {!ready && (
      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-surface-deepest">
        {mapError ? (
          <div className="flex flex-col items-center max-w-[280px] text-center px-6">
            <div className="w-12 h-12 rounded-full border border-red-500/30 bg-red-500/10 flex items-center justify-center mb-4">
              <i className="icon-triangle-alert text-red-400"></i>
            </div>
            <div className="text-sm font-semibold text-text-primary mb-1.5">Map failed to load</div>
            <div className="text-[11px] text-text-tertiary leading-relaxed mb-5">{mapError}</div>
            <button
              onClick={() => { setMapError(null); setRetryKey(k => k + 1); }}
              className="touch-target px-4 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs font-semibold transition-colors">
              Retry
            </button>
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
        <div className="text-sm font-semibold text-slate-200 mb-1.5">Initializing Spatial Intelligence</div>
        <div className="text-[10px] text-slate-500 font-mono tracking-wider">KEDIS · Kericho County</div>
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
        <div className="bg-slate-950/80 backdrop-blur-xl border border-white/10 rounded-xl px-3 py-2 shadow-xl max-w-[230px]">
          <div className="text-[9px] uppercase tracking-[0.18em] text-slate-500">KEDIS Spatial</div>
          <div className="text-xs text-slate-200 font-semibold">3D intelligence terrain</div>
        </div>
        <div className="bg-slate-950/80 backdrop-blur-xl border border-white/10 rounded-xl p-1 flex gap-1 overflow-x-auto max-w-full">
          {['health','risk','capacity','off'].map(m => <button key={m} onClick={() => setMode(m)} className={`touch-target px-2 py-1.5 rounded-lg text-[10px] font-semibold capitalize ${mode===m ? 'bg-blue-500 text-white' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}>{m}</button>)}
        </div>
      </div>
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-2">
        <button onClick={() => setTerrainFn()} className={`touch-target bg-slate-950/80 backdrop-blur-xl border rounded-xl px-3 py-2 text-[10px] font-semibold ${terrain ? 'border-blue-400/40 text-blue-300' : 'border-white/10 text-slate-400'}`}>Terrain {terrain ? 'ON' : 'OFF'}</button>
        <div className="bg-slate-950/80 backdrop-blur-xl border border-white/10 rounded-xl p-1 flex flex-col">
          <button onClick={() => setPitch(p => Math.min(78,p+8))} className="touch-target w-10 h-10 text-slate-300 hover:text-white">+</button>
          <div className="text-[8px] text-slate-500 text-center">{Math.round(pitch)}°</div>
          <button onClick={() => setPitch(p => Math.max(0,p-8))} className="touch-target w-10 h-10 text-slate-300 hover:text-white">−</button>
        </div>
      </div>
    </>}
    {/* Attribution — subtle, bottom-right */}
    <div className="absolute bottom-3 right-3 z-10 bg-slate-950/75 backdrop-blur-xl border border-white/10 rounded-lg px-2.5 py-1.5 text-[9px] text-slate-500 hidden sm:block pointer-events-auto">OpenFreeMap · OpenStreetMap · MapLibre</div>
  </div>;
}

window.SpatialView3D = SpatialView3D;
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
        <div className="bg-slate-950/80 backdrop-blur-xl border border-white/10 rounded-xl px-3 py-2 shadow-xl max-w-[230px]">
          <div className="text-[9px] uppercase tracking-[0.18em] text-slate-500">KEDIS Spatial</div>
          <div className="text-xs text-slate-200 font-semibold">3D intelligence terrain</div>
        </div>
        <div className="bg-slate-950/80 backdrop-blur-xl border border-white/10 rounded-xl p-1 flex gap-1 overflow-x-auto max-w-full">
          {['health','risk','capacity','off'].map(m => <button key={m} onClick={() => setMode(m)} className={`touch-target px-2 py-1.5 rounded-lg text-[10px] font-semibold capitalize ${mode===m ? 'bg-blue-500 text-white' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}>{m}</button>)}
        </div>
      </div>
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-2">
        <button onClick={() => setTerrainFn()} className={`touch-target bg-slate-950/80 backdrop-blur-xl border rounded-xl px-3 py-2 text-[10px] font-semibold ${terrain ? 'border-blue-400/40 text-blue-300' : 'border-white/10 text-slate-400'}`}>Terrain {terrain ? 'ON' : 'OFF'}</button>
        <div className="bg-slate-950/80 backdrop-blur-xl border border-white/10 rounded-xl p-1 flex flex-col">
          <button onClick={() => setPitch(p => Math.min(78,p+8))} className="touch-target w-10 h-10 text-slate-300 hover:text-white">+</button>
          <div className="text-[8px] text-slate-500 text-center">{Math.round(pitch)}°</div>
          <button onClick={() => setPitch(p => Math.max(0,p-8))} className="touch-target w-10 h-10 text-slate-300 hover:text-white">−</button>
        </div>
      </div>
    </>}
    {/* Attribution — subtle, bottom-right */}
    <div className="absolute bottom-3 right-3 z-10 bg-slate-950/75 backdrop-blur-xl border border-white/10 rounded-lg px-2.5 py-1.5 text-[9px] text-slate-500 hidden sm:block pointer-events-auto">OpenFreeMap · OpenStreetMap · MapLibre</div>
  </div>;
}

window.SpatialView3D = SpatialView3D;
