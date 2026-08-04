/**
 * KEDIS — JS bundle builder (replaces runtime Babel)
 * ---------------------------------------------------
 * Bundles the JSX components + app entries into plain, minified JS with esbuild.
 * No Babel in the browser anymore: pages load one prebuilt <script> each.
 *
 * Each page gets a generated entry module that imports its files in order
 * (side-effect imports — the code registers itself on `window`). Every file is
 * its own module scope, so top-level declarations never collide.
 *
 * Usage: node scripts/build-js.mjs
 */
import { build } from 'esbuild';
import { mkdirSync, statSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const common = {
  bundle: true,
  format: 'iife',
  jsx: 'transform',
  jsxFactory: 'React.createElement',
  jsxFragment: 'React.Fragment',
  loader: { '.js': 'jsx' }, // every .js file may contain JSX (no extension change needed)
  minify: true,
  target: ['es2018'],
  logLevel: 'warning',
};

const pages = [
  {
    name: 'dashboard',
    outfile: 'dist/kedis-dashboard.js',
    files: [
      'components/sharedHooks.js',
      'components/ImmersiveHeader.js',
      'components/FloatingMetrics.js',
      'components/ActivityFeed.js',
      'components/TranscriptionPanel.js',
      'components/MapControls.js',
      'components/SchoolPopup.js',
      'components/MobileDrawer.js',
      'components/ConstituencyCompare.js',
      'components/SpatialView.js',
      'components/SpatialView3D.js',
      'components/VIAHands.js',
      'components/VIA.js',
      'components/WidgetContent.js',
      'components/VIAWidgetPanel.js',
      'components/intelligence-operations.js',
      'components/HudWindow.js',
      'components/IntelligenceWidgets.js',
      'components/CameraCluster.js',
      'components/TimelineBar.js',
      'components/CommandCenter.js',
      'app.js',
    ],
  },
  {
    name: 'school',
    outfile: 'dist/kedis-school.js',
    files: [
      'components/SchoolTopbar.js',
      'components/SchoolHero.js',
      'components/SchoolAIAnalysis.js',
      'components/SchoolWalkthrough.js',
      'components/SchoolInfrastructure.js',
      'components/SchoolTimeline.js',
      'school-app.js',
    ],
  },
  {
    name: 'management',
    outfile: 'dist/kedis-mgmt.js',
    files: [
      'components/VIAHands.js',
      'components/VIA.js',
      'components/ManagementCRM.js',
      'components/management-app.js',
    ],
  },
];

mkdirSync(join(root, 'dist'), { recursive: true });

for (const p of pages) {
  const started = Date.now();
  const entry = p.files.map(f => `import ${JSON.stringify('./' + f)};`).join('\n');
  await build({
    ...common,
    stdin: { contents: entry, resolveDir: root, sourcefile: `entry-${p.name}.js`, loader: 'jsx' },
    outfile: join(root, p.outfile),
  });
  const kb = Math.round(statSync(join(root, p.outfile)).size / 1024);
  console.log(`✔ ${p.name.padEnd(11)} ${p.outfile}  (${kb} KB, ${Date.now() - started}ms)`);
}

console.log('All bundles built. No runtime Babel needed anymore.');
