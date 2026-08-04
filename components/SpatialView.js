/* Runtime loader for KEDIS spatial intelligence and VIA.
 * Components are PREBUILT into dist/kedis-*.js by scripts/build-js.mjs (esbuild).
 * This bridge only ensures Mapbox GL JS is loaded before the map mounts.
 */
(function () {
  if (window.kedisComponentsReady) return;

  window.SpatialView = function SpatialViewBridge(props) {
    const [loaded, setLoaded] = React.useState(Boolean(window.SpatialView3D && window.mapboxgl));
    React.useEffect(() => { window.kedisComponentsReady?.then(() => setLoaded(true)).catch(() => {}); }, []);
    return loaded && window.SpatialView3D
      ? React.createElement(window.SpatialView3D, props)
      : React.createElement('div', { className: 'flex-1 min-h-0 flex items-center justify-center text-xs text-slate-500 bg-slate-950/30 rounded-xl' }, 'Initializing 3D spatial intelligence…');
  };

  window.VIA = function VIABridge(props) {
    const [loaded, setLoaded] = React.useState(Boolean(window.VIAImpl));
    React.useEffect(() => { window.kedisComponentsReady?.then(() => setLoaded(true)).catch(() => {}); }, []);
    return loaded && window.VIAImpl ? React.createElement(window.VIAImpl, props) : null;
  };

  const loadScript = src => new Promise((resolve, reject) => {
    if (document.querySelector(`script[data-kedis-src="${src}"]`)) return resolve();
    const script = document.createElement('script');
    script.src = src; script.async = true; script.dataset.kedisSrc = src;
    const timer = setTimeout(() => { script.onload = script.onerror = null; reject(new Error(`Timeout loading ${src}`)); }, 20000);
    script.onload = () => { clearTimeout(timer); resolve(); };
    script.onerror = () => { clearTimeout(timer); reject(new Error(`Failed to load ${src}`)); };
    document.head.appendChild(script);
  });

  const loadMapbox = async () => {
    if (window.mapboxgl) { setMapboxToken(); return; }
    const css = document.querySelector('link[data-kedis-mapbox-css]');
    if (!css) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/mapbox-gl@3.7.0/dist/mapbox-gl.css';
      link.dataset.kedisMapboxCss = '1';
      document.head.appendChild(link);
    }
    const cdn = [
      'https://unpkg.com/mapbox-gl@3.7.0/dist/mapbox-gl.js',
      'https://cdn.jsdelivr.net/npm/mapbox-gl@3.7.0/dist/mapbox-gl.js',
    ];
    let lastErr = null;
    for (const src of cdn) {
      try { await loadScript(src); if (window.mapboxgl) { setMapboxToken(); return; } }
      catch (err) { lastErr = err; }
    }
    // Mapbox GL could not load from any CDN — fall back to MapLibre GL,
    // a free, API-compatible drop-in (Map, Popup, NavigationControl,
    // ScaleControl all exist). Alias it as mapboxgl so SpatialView3D is
    // unchanged. It also renders the token-free OSM fallback style.
    const mlCdn = [
      'https://unpkg.com/maplibre-gl@3.6.2/dist/maplibre-gl.js',
      'https://cdn.jsdelivr.net/npm/maplibre-gl@3.6.2/dist/maplibre-gl.js',
    ];
    for (const src of mlCdn) {
      try { await loadScript(src); if (window.maplibregl) { window.mapboxgl = window.maplibregl; setMapboxToken(); return; } }
      catch (err) { lastErr = err; }
    }
    throw lastErr || new Error('No WebGL map library could be loaded');
  };

  const setMapboxToken = () => {
    try {
      const cfg = window.KEDIS_MAP_CONFIG || {};
      if (cfg.mapboxToken) window.mapboxgl.accessToken = cfg.mapboxToken;
    } catch (_) {}
  };

  // Web Worker for heavy spatial calculations to prevent UI thread blocking
  let spatialWorker = null;
  const workerCache = new Map();

  function getSpatialWorker() {
    if (spatialWorker) return spatialWorker;
    
    try {
      spatialWorker = new Worker(new URL('./spatial-worker.js', import.meta.url));
      spatialWorker.onerror = (error) => {
        console.error('[SpatialWorker] error:', error);
      };
      return spatialWorker;
    } catch (e) {
      console.warn('[SpatialWorker] failed to create worker:', e);
      return null;
    }
  }

  function postToWorker(type, data, callback) {
    const worker = getSpatialWorker();
    if (!worker) {
      callback?.({ error: 'Worker not available' });
      return;
    }
    
    const id = Math.random().toString(36).substr(2, 9);
    const message = { id, type, data };
    
    const handleMessage = (event) => {
      const response = event.data;
      if (response.id === id) {
        callback?.(response);
        worker.removeEventListener('message', handleMessage);
      }
    };
    
    worker.addEventListener('message', handleMessage);
    worker.postMessage(message);
  }

  // No runtime Babel: SpatialView3D + VIAImpl are registered as globals by the
  // prebuilt bundle itself. We only wait for Mapbox GL JS, then let the UI mount.
  window.kedisComponentsReady = (async () => {
    await loadMapbox();
    if (!window.SpatialView3D) throw new Error('SpatialView3D bundle not loaded');
    if (!window.VIAImpl) throw new Error('VIA bundle not loaded');
    return true;
  })().catch(error => {
    console.error('[KEDIS modules] failed to initialize', error);
    window.kedisComponentsError = error;
    throw error;
  });
})();
