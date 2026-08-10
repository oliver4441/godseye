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

const { Client } = require('pg');
const fs = require('fs');
const pw = Buffer.from(process.env.PW_B64 || '', 'base64').toString();
const seedPath = process.env.SEED_SQL_PATH || require('path').join(__dirname, 'seed_kericho_real.sql');

const client = new Client({
  host: requireNeonHost(),
  database: process.env.NEON_DATABASE || 'neondb',
  user: process.env.NEON_USER || 'neondb_owner',
  password: pw,
  port: process.env.NEON_PORT ? parseInt(process.env.NEON_PORT, 10) : 5432,
  ssl: { rejectUnauthorized: false }
});

async function main() {
  await client.connect();
  console.log('Connected.');

  // Check current state
  let r = await client.query('SELECT COUNT(*) as cnt FROM schools');
  console.log('Current schools:', r.rows[0].cnt);

  // Clear all data tables before reseeding with real Kericho schools
  await client.query('DELETE FROM inspection_log');
  await client.query('DELETE FROM capacity');
  await client.query('DELETE FROM facilities');
  await client.query('DELETE FROM schools');
  await client.query('DELETE FROM constituencies');
  console.log('Cleared all data tables.');

  // Read real seed SQL (generated from Kenya MOE census — real names + real GPS coords)
  const sql = fs.readFileSync(seedPath, 'utf8');
  await client.query(sql);
  console.log('Real Kericho seed applied!');

  r = await client.query('SELECT COUNT(*) as cnt FROM schools');
  console.log('Schools now:', r.rows[0].cnt);
  r = await client.query('SELECT COUNT(*) as cnt FROM facilities');
  console.log('Facilities now:', r.rows[0].cnt);
  r = await client.query('SELECT COUNT(*) as cnt FROM capacity');
  console.log('Capacity now:', r.rows[0].cnt);

  // Show breakdown by constituency
  r = await client.query(`
    SELECT c.name, COUNT(s.id) as schools
    FROM constituencies c LEFT JOIN schools s ON s.constituency_id = c.id
    GROUP BY c.name ORDER BY c.name
  `);
  for (const row of r.rows) {
    console.log(`  ${row.name}: ${row.schools} schools`);
  }

  await client.end();
}
main().catch(e => { console.error('Error:', e.message); process.exit(1); });
