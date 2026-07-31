const { Client } = require('pg');
const pw_b64 = process.env.PW_B64;
if (!pw_b64) { console.error('PW_B64 environment variable is not set. Aborting.'); process.exit(1); }
const pw = Buffer.from(pw_b64, 'base64').toString();
const client = new Client({
  host: process.env.NEON_HOST || 'ep-broad-dawn-ai5gthcw-pooler.c-4.us-east-1.aws.neon.tech',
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
