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

  // Gather raw data
  const [cRows, sRows, fRows, capRows] = await Promise.all([
    client.query('SELECT * FROM constituencies ORDER BY name'),
    client.query('SELECT * FROM schools ORDER BY id'),
    client.query('SELECT * FROM facilities ORDER BY school_id, type'),
    client.query('SELECT * FROM capacity ORDER BY school_id'),
  ]);

  // Build lookup maps
  const facBySid = {};
  for (const f of fRows.rows) {
    if (!facBySid[f.school_id]) facBySid[f.school_id] = {};
    facBySid[f.school_id][f.type] = { rating: f.rating, notes: f.notes };
  }

  const capBySid = {};
  for (const c of capRows.rows) {
    const ratio = c.teachers > 0 ? Math.round(c.students / c.teachers) : 0;
    capBySid[c.school_id] = { students: c.students, teachers: c.teachers, ratio: ratio + ':1' };
  }

  // Build schools array
  const schools = sRows.rows.map(s => ({
    id: s.id,
    name: s.name,
    phase: s.phase,
    constituency: s.constituency_id,
    lat: parseFloat(s.lat),
    lng: parseFloat(s.lng),
    health: s.health,
    score: s.score,
    address: s.address,
    contact: s.contact,
    facilities: facBySid[s.id] || {},
    capacity: capBySid[s.id] || { students: 0, teachers: 0, ratio: '0:1' }
  }));

  // Build constituencies with school IDs
  const constituencies = cRows.rows.map(c => {
    const cSchools = schools.filter(s => s.constituency === c.id).map(s => s.id);
    return {
      id: c.id,
      name: c.name,
      county: c.county,
      center: [parseFloat(c.center_lat), parseFloat(c.center_lng)],
      bounds: [[parseFloat(c.bounds_sw_lat), parseFloat(c.bounds_sw_lng)], [parseFloat(c.bounds_ne_lat), parseFloat(c.bounds_ne_lng)]],
      schools: cSchools
    };
  });

  const payload = { constituencies, schools, nationalBenchmarkRatio: 25 };
  console.log(JSON.stringify(payload, null, 2));

  await client.end();
}

main().catch(e => { console.error(e.message); process.exit(1); });
