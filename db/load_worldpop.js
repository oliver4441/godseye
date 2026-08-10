/* Database host must be explicit — the production Neon pooler host used to be
   hardcoded here, which made dev/maintenance scripts write to production by
   default. Set NEON_HOST (your Neon pooler host) explicitly. */
function requireNeonHost() {
  const host = process.env.NEON_HOST;
  if (!host) {
    console.error('NEON_HOST is not set. Refusing to guess a database host (no more production-host default). Set NEON_HOST explicitly.');
    process.exit(1);
  }
  return host;
}

// KEDIS — WorldPop seed loader
// ---------------------------------------------------------------------------
// Fills population_stats with WorldPop population + density for every Kericho
// subcounty, so the density choropleth + school_attachment_area work without
// waiting for the first interactive request. Reuses the submit/poll helpers
// exported from api/worldpop.js (same code path as the live API).
//
// WorldPop's queue is asynchronous: each unit submits a task that is polled
// until status='finished' (posterior samples → mean + 95% CI). If the queue is
// stalled (observed 2026-08-03), units stay 'pending' and are reported as such;
// re-run later to backfill.
//
// Usage (same credentials as db/check.js):
//   PW_B64=<base64> node db/load_worldpop.js              # all Kericho subcounties
//   PW_B64=<base64> node db/load_worldpop.js --unit ke035001   # one unit by id
//   PW_B64=<base64> node db/load_worldpop.js --dry-run    # print plan, no DB writes
//   PW_B64=<base64> node db/load_worldpop.js --county KERICHO --max-minutes 8
//
// Env overrides: NEON_HOST, NEON_DATABASE, NEON_USER, NEON_PORT (as db/check.js),
// plus WORLDPOP_VER / WORLDPOP_YEAR / WORLDPOP_ISO3.

import { Client } from 'pg';
import { submitWorldpopTask, pollWorldpopTask, summarizeSamples, geojsonAreaKm2 } from '../api/worldpop.js';

const args = {
  unit: (() => { const i = process.argv.indexOf('--unit'); return i > -1 ? process.argv[i + 1] : null; })(),
  county: (() => { const i = process.argv.indexOf('--county'); return i > -1 ? process.argv[i + 1] : 'Kericho'; })(),
  dryRun: process.argv.includes('--dry-run'),
  maxMinutes: (() => { const i = process.argv.indexOf('--max-minutes'); return i > -1 ? parseFloat(process.argv[i + 1]) : 10; })(),
};

const YEAR = parseInt(process.env.WORLDPOP_YEAR || '2020', 10) || 2020;
const POLL_MS = 4000;
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function upsert(client, unitId, { population, densityKm2 }) {
  await client.query(
    `INSERT INTO population_stats (admin_unit_id, source, year, population, density_km2)
     VALUES ($1, 'worldpop', $2, $3, $4)
     ON CONFLICT (admin_unit_id, source, year)
     DO UPDATE SET population = EXCLUDED.population, density_km2 = EXCLUDED.density_km2, fetched_at = now()`,
    [unitId, YEAR, population, densityKm2]
  );
}

/* Submit + poll one unit until finished or the deadline passes. */
async function runUnit(client, unit) {
  const areaKm2 = geojsonAreaKm2(unit.geojson ? JSON.parse(unit.geojson) : null);
  console.log(`  ↻ ${unit.name} (${unit.id}) — submitting WorldPop task…`);
  const { taskid, engine } = await submitWorldpopTask(unit.geojson);
  const deadline = Date.now() + args.maxMinutes * 60000;
  while (Date.now() < deadline) {
    await sleep(POLL_MS);
    const t = await pollWorldpopTask(taskid);
    if (t.status === 'finished') {
      const sum = summarizeSamples(t.data && t.data.total);
      if (sum && Number.isFinite(sum.mean)) {
        const densityKm2 = areaKm2 && areaKm2 > 0 ? sum.mean / areaKm2 : null;
        if (!args.dryRun) await upsert(client, unit.id, { population: sum.mean, densityKm2 });
        console.log(`  ✓ ${unit.name}: ${Math.round(sum.mean).toLocaleString()} people · ${densityKm2 ? Math.round(densityKm2) : '?'}/km² · 95% CI [${Math.round(sum.lo).toLocaleString()} – ${Math.round(sum.hi).toLocaleString()}]${args.dryRun ? ' (dry-run)' : ''}`);
        return { id: unit.id, name: unit.name, ok: true, population: sum.mean };
      }
    }
    if (t.error && t.status !== 'created' && t.status !== 'started') {
      console.log(`  ✗ ${unit.name}: WorldPop error — ${t.error_message || t.error}`);
      return { id: unit.id, name: unit.name, ok: false, error: t.error_message || t.error };
    }
  }
  console.log(`  ⏳ ${unit.name}: still pending after ${args.maxMinutes} min (task ${taskid}) — queue may be stalled; re-run later.`);
  return { id: unit.id, name: unit.name, ok: false, pending: true, taskid };
}

async function main() {
  const pw = Buffer.from(process.env.PW_B64 || '', 'base64').toString();
  if (!args.dryRun && !pw) { console.error('PW_B64 environment variable is not set. Aborting.'); process.exit(1); }

  const client = new Client({
    host: requireNeonHost(),
    database: process.env.NEON_DATABASE || 'neondb',
    user: process.env.NEON_USER || 'neondb_owner',
    password: pw,
    port: process.env.NEON_PORT ? parseInt(process.env.NEON_PORT, 10) : 5432,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();
  try {
    if (args.unit) {
      const rows = await client.query(`SELECT id, name, geojson FROM admin_units WHERE id = $1 LIMIT 1`, [args.unit]);
      if (!rows.rows.length) { console.error(`Admin unit '${args.unit}' not found`); process.exit(1); }
      await runUnit(client, rows.rows[0]);
    } else {
      const rows = await client.query(
        `SELECT id, name, geojson FROM admin_units WHERE admin_level = 'subcounty' AND county = $1 ORDER BY name`,
        [args.county]
      );
      console.log(`KEDIS WorldPop seed — ${rows.rows.length} subcounties of ${args.county}${args.dryRun ? ' (DRY RUN)' : ''}\n`);
      if (!rows.rows.length) { console.error('No subcounties found — run db/load_hdx.js first.'); process.exit(1); }
      const results = [];
      for (const u of rows.rows) {
        try { results.push(await runUnit(client, u)); }
        catch (e) { console.log(`  ✗ ${u.name}: ${e.message}`); results.push({ id: u.id, name: u.name, ok: false, error: e.message }); }
      }
      const ok = results.filter(r => r.ok).length;
      console.log(`\nDone. ${ok}/${results.length} subcounties cached.${results.some(r => r.pending) ? ' Some are still pending on the WorldPop queue — re-run later to backfill.' : ''}`);
    }
  } finally {
    await client.end();
  }
}

main().catch(e => { console.error('Error:', e.message); process.exit(1); });
