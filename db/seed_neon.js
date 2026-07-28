const { Client } = require('pg');
const fs = require('fs');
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
  console.log('Connected.');

  // Check current state
  let r = await client.query('SELECT COUNT(*) as cnt FROM schools');
  console.log('Current schools:', r.rows[0].cnt);
  r = await client.query('SELECT COUNT(*) as cnt FROM facilities');
  console.log('Current facilities:', r.rows[0].cnt);
  r = await client.query('SELECT COUNT(*) as cnt FROM capacity');
  console.log('Current capacity:', r.rows[0].cnt);

  // Delete demo schools (IDs > 6) and reseed
  await client.query('DELETE FROM facilities WHERE school_id > 6');
  await client.query('DELETE FROM capacity WHERE school_id > 6');
  await client.query('DELETE FROM schools WHERE id > 6');
  console.log('Cleared old demo data.');

  // Read seed SQL
  const sql = fs.readFileSync('/root/godseye/db/seed_demo.sql', 'utf8');
  
  // Run it - but it starts with school id 7
  await client.query(sql);
  console.log('Seed applied!');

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
