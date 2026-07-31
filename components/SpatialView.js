/* Runtime loader for the heavier 3D spatial/voice modules.
 * dashboard.html already loads this file before app.js. Babel transforms the
 * fetched JSX modules here so the legacy no-bundler architecture can adopt
 * them without introducing a build step.
 */
(function () {
  if (window.godseyeComponentsReady) return;

  window.SpatialView = function SpatialViewBridge(props) {
    const [loaded, setLoaded] = React.useState(Boolean(window.SpatialView3D));
    React.useEffect(() => {
      window.godseyeComponentsReady?.then(() => setLoaded(true)).catch(() => {});
    }, []);
    return loaded && window.SpatialView3D
      ? React.createElement(window.SpatialView3D, props)
      : React.createElement('div', { className: 'flex-1 min-h-0 flex items-center justify-center text-xs text-slate-500 bg-slate-950/30 rounded-xl' }, 'Initializing 3D spatial intelligence…');
  };

  window.GodseyeVoice = function GodseyeVoiceBridge(props) {
    const [loaded, setLoaded] = React.useState(Boolean(window.GodseyeVoiceImpl));
    React.useEffect(() => {
      window.godseyeComponentsReady?.then(() => setLoaded(true)).catch(() => {});
    }, []);
    return loaded && window.GodseyeVoiceImpl ? React.createElement(window.GodseyeVoiceImpl, props) : null;
  };

  const loadScript = src => new Promise((resolve, reject) => {
    if (document.querySelector(`script[data-godseye-src="${src}"]`)) return resolve();
    const script = document.createElement('script');
    script.src = src; script.async = true; script.dataset.godseyeSrc = src;
    script.onload = resolve; script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(script);
  });

  const loadMapLibre = async () => {
    if (!document.querySelector('link[data-godseye-maplibre-css]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/maplibre-gl@5.6.0/dist/maplibre-gl.css';
      link.dataset.godseyeMaplibreCss = '1';
      document.head.appendChild(link);
    }
    if (window.maplibregl) return;
    await loadScript('https://unpkg.com/maplibre-gl@5.6.0/dist/maplibre-gl.js');
  };

  const loadBabelModule = async (path, exports) => {
    const response = await fetch(path, { credentials: 'same-origin', cache: 'no-cache' });
    if (!response.ok) throw new Error(`Failed to load ${path}: ${response.status}`);
    const source = await response.text();
    const transformed = Babel.transform(source, { presets: ['react'] }).code;
    const suffix = exports.map(name => `window.${name} = ${name};`).join('\n');
    new Function(`${transformed}\n${suffix}`)();
  };

  window.godseyeComponentsReady = (async () => {
    await loadMapLibre();
    await loadBabelModule('/components/SpatialView3D.js', ['SpatialView3D']);
    await loadBabelModule('/components/GodseyeVoice.js', ['GodseyeVoiceImpl']);
    return true;
  })().catch(error => {
    console.error('[Godseye modules] failed to initialize', error);
    window.godseyeComponentsError = error;
    throw error;
  });
})();
