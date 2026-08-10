#!/usr/bin/env node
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

/**
 * KEDIS — Clean up school locations
 * ---------------------------------
 * The census lists each compound's phases (ECDE/Primary/Secondary/…) at
 * IDENTICAL coordinates, stacking ~650 pins. This script fans exact-duplicate
 * coordinates out deterministically (ECDE keeps the compound center, the rest
 * ring outward ~40–160 m), so every school renders as its own pin.
 *
 * - Deterministic: same input → same output.
 * - Idempotent: only schools that share EXACT coordinates are moved, so a
 *   re-run (or API-level de-overlap in api/schools.js) is a no-op afterwards.
 * - Default is DRY-RUN: prints the UPDATE statements + a summary. Pass
 *   `--apply` to execute them inside a transaction.
 *
 * Usage:
 *   PW_B64=<base64> node db/clean_locations.js          # dry run
 *   PW_B64=<base64> node db/clean_locations.js --apply  # write to DB
 */
const { Client } = require('pg');

const pw_b64 = process.env.PW_B64;
if (!pw_b64) { console.error('PW_B64 environment variable is not set. Aborting.'); process.exit(1); }
const pw = Buffer.from(pw_b64, 'base64').toString();
const client = new Client({
  host: requireNeonHost(),
  database: process.env.NEON_DATABASE || 'neondb',
  user: process.env.NEON_USER || 'neondb_owner',
  password: pw,
  port: process.env.NEON_PORT ? parseInt(process.env.NEON_PORT, 10) : 5432,
  ssl: { rejectUnauthorized: false }
});

const APPLY = process.argv.includes('--apply');

/* Keep in sync with deoverlapSchools() in api/schools.js. */
const PHASE_ORDER = { ECDE: 0, Primary: 1, Secondary: 2, 'Adult Education': 3, College: 4, Polytechnic: 5, 'Non-Formal': 6 };
const RING = [[0,0],[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1],[2,0],[0,2],[-2,0],[0,-2]];
function deoverlap(rows) {
  const groups = new Map();
  rows.forEach(s => {
    const key = Number(s.lat).toFixed(6) + ',' + Number(s.lng).toFixed(6);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(s);
  });
  groups.forEach(group => {
    if (group.length < 2) return;
    group.sort((a, b) => (PHASE_ORDER[a.phase] ?? 9) - (PHASE_ORDER[b.phase] ?? 9) || a.id - b.id);
    const baseLat = Number(group[0].lat), baseLng = Number(group[0].lng);
    group.forEach((s, i) => {
      if (i === 0) return;
      const [dx, dy] = RING[i % RING.length];
      const ring = Math.floor(i / RING.length);
      const scale = 0.0004 * (ring + 1);
      s.lat = Number((baseLat + dy * scale).toFixed(6));
      s.lng = Number((baseLng + dx * scale).toFixed(6));
    });
  });
  return rows;
}

async function main() {
  await client.connect();
  const r = await client.query(
    "SELECT s.id, s.name, s.phase, s.lat, s.lng FROM schools s ORDER BY s.id"
  );
  const rows = r.rows;
  console.log(`Loaded ${rows.length} schools.`);

  const dupBefore = rows.filter(s => !s.lat || !s.lng || isNaN(Number(s.lat)) || isNaN(Number(s.lng)));
  if (dupBefore.length) {
    console.log(`  ⚠ ${dupBefore.length} schools have missing/NaN coordinates (not touched by this script).`);
  }

  deoverlap(rows);

  const changed = rows.filter(s => {
    const orig = r.rows.find(x => x.id === s.id);
    return Number(orig.lat).toFixed(6) !== Number(s.lat).toFixed(6) || Number(orig.lng).toFixed(6) !== Number(s.lng).toFixed(6);
  });
  const affectedClusters = new Set(changed.map(s => Number(s.lat).toFixed(6) + ',' + Number(s.lng).toFixed(6))).size;

  console.log(`  de-overlapped: ${changed.length} schools fanned out across ~${affectedClusters} clusters`);
  console.log(`  mode: ${APPLY ? 'APPLY (writing to DB)' : 'DRY RUN (--apply to write)'}`);
  console.log('');

  if (!changed.length) {
    console.log('No exact-duplicate coordinates found — database is already clean. ✓');
    await client.end();
    return;
  }

  if (!APPLY) {
    // Print a sample of the UPDATEs
    console.log('Sample UPDATEs (dry run):');
    changed.slice(0, 8).forEach(s => {
      console.log(`  UPDATE schools SET lat=${s.lat}, lng=${s.lng} WHERE id=${s.id};  -- ${s.name}`);
    });
    console.log(`  … and ${changed.length - 8} more.`);
  } else {
    try {
      await client.query('BEGIN');
      for (const s of changed) {
        await client.query('UPDATE schools SET lat=$1, lng=$2 WHERE id=$3', [s.lat, s.lng, s.id]);
      }
      await client.query('COMMIT');
      console.log(`Committed ${changed.length} coordinate updates. ✓`);
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    }
  }
  await client.end();
}
main().catch(e => { console.error(e.message); process.exit(1); });
