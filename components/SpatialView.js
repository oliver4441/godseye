/* Runtime loader for KEDIS spatial intelligence and VIA.
 * The legacy no-bundler architecture uses Babel to load JSX modules dynamically.
 */
(function () {
  if (window.kedisComponentsReady) return;

  window.SpatialView = function SpatialViewBridge(props) {
    const [loaded, setLoaded] = React.useState(Boolean(window.SpatialView3D));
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

  const loadMapLibre = async () => {
    if (!document.querySelector('link[data-kedis-maplibre-css]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/maplibre-gl@5.6.0/dist/maplibre-gl.css';
      link.dataset.kedisMaplibreCss = '1';
      document.head.appendChild(link);
    }
    if (window.maplibregl) return;
    try {
      await loadScript('https://unpkg.com/maplibre-gl@5.6.0/dist/maplibre-gl.js');
    } catch (err) {
      // Fall back to jsDelivr if unpkg is slow or blocked (ISP throttling etc.)
      await loadScript('https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.0/dist/maplibre-gl.js');
    }
  };

  const loadBabelModule = async (path, exports) => {
    const response = await fetch(path, { credentials: 'same-origin', cache: 'no-cache' });
    if (!response.ok) throw new Error(`Failed to load ${path}: ${response.status}`);
    const source = await response.text();
    const transformed = Babel.transform(source, { presets: ['react'] }).code;
    const suffix = exports.map(name => `window.${name} = ${name};`).join('\n');
    new Function(`${transformed}\n${suffix}`)();
  };

  window.kedisComponentsReady = (async () => {
    await loadMapLibre();
    await loadBabelModule('/components/SpatialView3D.js', ['SpatialView3D']);
    await loadBabelModule('/components/VIA.js', ['VIAImpl']);
    return true;
  })().catch(error => {
    console.error('[KEDIS modules] failed to initialize', error);
    window.kedisComponentsError = error;
    throw error;
  });
})();
