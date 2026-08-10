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
async function main() {
  await client.connect();
  const r = await client.query('SELECT id, name FROM schools ORDER BY id');
  console.log('Current schools:', JSON.stringify(r.rows));
  await client.end();
}
main().catch(e => { console.error(e.message); process.exit(1); });
