/* Runtime loader for the heavier 3D spatial/voice modules.
 * dashboard.html already loads this file before app.js. Babel transforms the
 * fetched JSX modules here so the legacy no-bundler architecture can adopt
 * them without introducing a build step.
 */
(function () {
  if (window.godseyeComponentsReady) return;

  const loadBabelModule = async (path, exports) => {
    const response = await fetch(path, { credentials: 'same-origin', cache: 'no-cache' });
    if (!response.ok) throw new Error(`Failed to load ${path}: ${response.status}`);
    const source = await response.text();
    const transformed = Babel.transform(source, { presets: ['react'] }).code;
    const suffix = exports.map(name => `window.${name} = ${name};`).join('\n');
    const executable = `${transformed}\n${suffix}`;
    new Function(executable)();
  };

  window.godseyeComponentsReady = Promise.all([
    loadBabelModule('/components/SpatialView3D.js', ['SpatialView3D']),
    loadBabelModule('/components/GodseyeVoice.js', ['GodseyeVoice'])
  ]).then(() => {
    window.SpatialView = window.SpatialView3D;
    return true;
  }).catch(error => {
    console.error('[Godseye modules] failed to initialize', error);
    window.godseyeComponentsError = error;
    throw error;
  });
})();
