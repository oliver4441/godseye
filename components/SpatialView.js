/* Runtime loader for the heavier 3D spatial/voice modules.
 * dashboard.html already loads this file before app.js. Babel transforms the
 * fetched JSX modules here so the legacy no-bundler architecture can adopt
 * them without introducing a build step.
 */
(function () {
  if (window.godseyeComponentsReady) return;

  const useLoadedComponent = (getComponent, fallbackText) => {
    const [loaded, setLoaded] = React.useState(Boolean(getComponent()));
    React.useEffect(() => {
      window.godseyeComponentsReady?.then(() => setLoaded(true)).catch(() => {});
    }, []);
    const Component = getComponent();
    if (loaded && Component) return React.createElement(Component, arguments[0]);
    return React.createElement('div', { className: 'flex-1 min-h-0 flex items-center justify-center text-xs text-slate-500' }, fallbackText);
  };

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

  const loadBabelModule = async (path, exports) => {
    const response = await fetch(path, { credentials: 'same-origin', cache: 'no-cache' });
    if (!response.ok) throw new Error(`Failed to load ${path}: ${response.status}`);
    const source = await response.text();
    const transformed = Babel.transform(source, { presets: ['react'] }).code;
    const suffix = exports.map(name => `window.${name} = ${name};`).join('\n');
    new Function(`${transformed}\n${suffix}`)();
  };

  window.godseyeComponentsReady = Promise.all([
    loadBabelModule('/components/SpatialView3D.js', ['SpatialView3D']),
    loadBabelModule('/components/GodseyeVoice.js', ['GodseyeVoiceImpl'])
  ]).then(() => true).catch(error => {
    console.error('[Godseye modules] failed to initialize', error);
    window.godseyeComponentsError = error;
    throw error;
  });
})();
