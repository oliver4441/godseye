const { Client } = require('pg');
const pw = Buffer.from(process.env.PW_B64, 'base64').toString();
const client = new Client({
  host: 'ep-broad-dawn-ai5gthcw-pooler.c-4.us-east-1.aws.neon.tech',
  database: 'neondb',
  user: 'neondb_owner',
  password: pw,
  port: 5432,
  ssl: { rejectUnauthorized: false }
});
async function main() {
  await client.connect();
  const r = await client.query('SELECT id, name FROM schools ORDER BY id');
  console.log('Current schools:', JSON.stringify(r.rows));
  await client.end();
}
main().catch(e => { console.error(e.message); process.exit(1); });
