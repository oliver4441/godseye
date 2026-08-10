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

// KEDIS — PostGIS migration runner
// ---------------------------------------------------------------------------
// Enables the PostGIS extension on the Neon database and adds the spatial
// geometry columns + GIST indexes defined in db/enable_postgis.sql.
//
// Usage (same credential pattern as db/check.js):
//   PW_B64=<base64 password> node db/enable_postgis.js
//   # optional: NEON_HOST, NEON_DATABASE, NEON_USER, NEON_PORT
//
// Idempotent — safe to re-run. Requires the DB owner role (Neon's
// neondb_owner can CREATE EXTENSION postgis).

const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

const pw = Buffer.from(process.env.PW_B64 || '', 'base64').toString();
if (!pw) {
  console.error('PW_B64 environment variable is not set. Aborting.');
  process.exit(1);
}

const client = new Client({
  host: requireNeonHost(),
  database: process.env.NEON_DATABASE || 'neondb',
  user: process.env.NEON_USER || 'neondb_owner',
  password: pw,
  port: process.env.NEON_PORT ? parseInt(process.env.NEON_PORT, 10) : 5432,
  ssl: { rejectUnauthorized: false },
});

async function main() {
  await client.connect();
  console.log('Connected.');

  // Confirm the base schema exists before applying the migration.
  const hasSchools = await client
    .query("SELECT to_regclass('public.schools') AS t")
    .then(r => !!r.rows[0].t)
    .catch(() => false);
  if (!hasSchools) {
    console.error('public.schools not found — run db/schema.sql first (seed script) before enabling PostGIS.');
    process.exit(1);
  }

  const sqlPath = process.env.POSTGIS_SQL_PATH || path.join(__dirname, 'enable_postgis.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');
  console.log('Applying', sqlPath, '…');
  await client.query(sql);

  // Report what the migration set up.
  const ver = await client.query('SELECT PostGIS_full_version() AS v');
  console.log('\n✔ PostGIS enabled:');
  console.log('  ' + (ver.rows[0]?.v || 'unknown version'));

  const counts = await client.query(`
    SELECT 'schools' AS tbl, COUNT(*) FILTER (WHERE geom IS NOT NULL) AS geoms, COUNT(*) AS total FROM schools
    UNION ALL SELECT 'health_facilities', COUNT(*) FILTER (WHERE geom IS NOT NULL), COUNT(*) FROM health_facilities
    UNION ALL SELECT 'settlements', COUNT(*) FILTER (WHERE geom IS NOT NULL), COUNT(*) FROM settlements
    UNION ALL SELECT 'building_footprints', COUNT(*) FILTER (WHERE geom IS NOT NULL), COUNT(*) FROM building_footprints
    UNION ALL SELECT 'admin_units', COUNT(*) FILTER (WHERE geom IS NOT NULL), COUNT(*) FROM admin_units
  `);
  console.log('\nGeometry backfill:');
  for (const row of counts.rows) {
    console.log(`  ${row.tbl.padEnd(20)} ${String(row.geoms).padStart(6)} / ${row.total} have geometry`);
  }

  await client.end();
  console.log('\nDone. api/spatial.js will now use PostGIS for spatial queries.');
}

main().catch(e => {
  console.error('Error:', e.message);
  process.exit(1);
});
