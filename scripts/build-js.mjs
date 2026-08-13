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
      'components/map-tiles.js',
      'components/sharedHooks.js',
      'components/predictive-engine.js',
      'components/SpatialHUDShell.js',
      'components/FloatingWidget.js',
      'components/CommandStrip.js',
      'components/LayersPanel.js',
      'components/MapToolsHUD.js',
      'components/ModeDetailsDrawer.js',
      'components/ConstituencyCompare.js',
      'components/GlobalSearchHUD.js',
      'components/TopRightHUD.js',
      'components/AIInsightsWidget.js',
      'components/LiveEventsWidget.js',
      'components/WeatherWidget.js',
      'components/PerformanceWidget.js',
      'components/InfrastructureWidget.js',
      'components/SchoolInfoCard.js',
      'components/TimelineBar.js',
      'components/CameraCluster.js',
      'components/MapControls.js',
      'components/SpatialView3D.js',
      'components/VIAHands.js',
      'components/VIA.js',
      'components/CommandCenter.js',
      'components/DecisionIntelligence.js',
      'components/DataQualityCenter.js',
      'components/RegionalDrillDown.js',
      'components/FieldOpsCenter.js',
      'components/EarlyWarningPanel.js',
      'components/PredictionTimeline.js',
      'components/ScenarioSimulator.js',
      'components/ResourceAllocationPanel.js',
      'components/ExecutiveReportPanel.js',
      'components/AuditLogPanel.js',
      'components/ManagementCRM.js',
      'components/ManagementCommandCenter.js',
      'components/intelligence-operations.js',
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
      'components/map-tiles.js',
      'components/VIAHands.js',
      'components/predictive-engine.js',
      'components/VIA.js',
      'components/DecisionIntelligence.js',
      'components/DataQualityCenter.js',
      'components/RegionalDrillDown.js',
      'components/FieldOpsCenter.js',
      'components/EarlyWarningPanel.js',
      'components/PredictionTimeline.js',
      'components/ScenarioSimulator.js',
      'components/ResourceAllocationPanel.js',
      'components/ExecutiveReportPanel.js',
      'components/AuditLogPanel.js',
      'components/ConstituencyCompare.js',
      'components/ManagementCRM.js',
      'components/ManagementCommandCenter.js',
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