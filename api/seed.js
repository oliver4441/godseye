// KEDIS — One-time DB seeder for Neon.
// Hit GET /api/seed     to populate the database
// Hit GET /api/seed?reset=true to clear and re-populate
// SECURITY: reset/clear wipes tables, so it requires a management session or
// the SEED_ADMIN_TOKEN env var. Plain (non-reset) seeding stays open — it only
// inserts idempotently (ON CONFLICT DO NOTHING) and is needed for first-run
// provisioning before any credentials exist.
import { neon } from '@neondatabase/serverless';
import { authenticate } from './auth-utils.js';
import { CONSTITUENCIES, SCHOOLS, FACILITIES, CAPACITY } from './seed-real-data.js';

/* Constant-time string compare for the SEED_ADMIN_TOKEN path. */
function tokenMatches(presented, expected) {
  const a = Buffer.from(String(presented || ''), 'utf8');
  const b = Buffer.from(String(expected || ''), 'utf8');
  return a.length === b.length && a.length !== 0 &&
    a.reduce((acc, byte, i) => acc | (byte ^ b[i]), 0) === 0;
}

// ── Helpers ─────────────────────────────────────────────
const esc = (v) => String(v ?? '').replace(/'/g, "''");

const CHUNK = 250; // rows per INSERT — keeps statements well under Neon/Vercel payload limits

function chunkRows(values) {
  const chunks = [];
  for (let i = 0; i < values.length; i += CHUNK) {
    chunks.push(values.slice(i, i + CHUNK));
  }
  return chunks;
}

function buildConstituencies() {
  const rows = CONSTITUENCIES.map((c) => {
    const [sw, ne] = c.bounds;
    const center = [(sw[0] + ne[0]) / 2, (sw[1] + ne[1]) / 2];
    return `  ('${c.id}', '${esc(c.name)}', '${esc(c.county)}', ${center[0].toFixed(4)}, ${center[1].toFixed(4)}, ${sw[0]}, ${sw[1]}, ${ne[0]}, ${ne[1]})`;
  });
  return `INSERT INTO constituencies (id, name, county, center_lat, center_lng, bounds_sw_lat, bounds_sw_lng, bounds_ne_lat, bounds_ne_lng) VALUES\n${rows.join(',\n')}\nON CONFLICT (id) DO NOTHING`.trim();
}

function buildSchools() {
  return chunkRows(SCHOOLS).map(chunk =>
    `INSERT INTO schools (id, name, phase, constituency_id, lat, lng, health, score, address, contact) VALUES\n${chunk.map(s =>
      `  (${s.id}, '${esc(s.name)}', '${esc(s.phase)}', '${esc(s.constituency)}', ${Number(s.lat)}, ${Number(s.lng)}, '${esc(s.health)}', ${s.score}, ${s.address ? `'${esc(s.address)}'` : 'NULL'}, '${esc(s.contact || '')}')`
    ).join(',\n')}\nON CONFLICT (id) DO NOTHING`.trim()
  );
}

function buildFacilities() {
  return chunkRows(FACILITIES).map(chunk =>
    `INSERT INTO facilities (school_id, type, rating, notes) VALUES\n${chunk.map(f =>
      `  (${f.school_id}, '${esc(f.type)}', '${esc(f.rating)}', '${esc(f.notes)}')`
    ).join(',\n')}\nON CONFLICT DO NOTHING`.trim()
  );
}

function buildCapacity() {
  return chunkRows(CAPACITY).map(chunk =>
    `INSERT INTO capacity (school_id, students, teachers) VALUES\n${chunk.map(c =>
      `  (${c.school_id}, ${c.students}, ${c.teachers})`
    ).join(',\n')}\nON CONFLICT DO NOTHING`.trim()
  );
}

const SCHEMA_SQL = [
  `CREATE TABLE IF NOT EXISTS constituencies (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    county      TEXT NOT NULL DEFAULT 'Kericho',
    center_lat  DOUBLE PRECISION NOT NULL,
    center_lng  DOUBLE PRECISION NOT NULL,
    bounds_sw_lat DOUBLE PRECISION NOT NULL,
    bounds_sw_lng DOUBLE PRECISION NOT NULL,
    bounds_ne_lat DOUBLE PRECISION NOT NULL,
    bounds_ne_lng DOUBLE PRECISION NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS schools (
    id              SERIAL PRIMARY KEY,
    name            TEXT NOT NULL,
    phase           TEXT NOT NULL DEFAULT 'ECDE',
    constituency_id TEXT NOT NULL REFERENCES constituencies(id),
    lat             DOUBLE PRECISION NOT NULL,
    lng             DOUBLE PRECISION NOT NULL,
    health          TEXT NOT NULL DEFAULT 'warning',
    score           INTEGER NOT NULL DEFAULT 50,
    address         TEXT,
    contact         TEXT,
    photos          TEXT DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS facilities (
    id         SERIAL PRIMARY KEY,
    school_id  INTEGER NOT NULL REFERENCES schools(id),
    type       TEXT NOT NULL CHECK (type IN ('classrooms', 'washrooms', 'sportsFields')),
    rating     TEXT NOT NULL CHECK (rating IN ('good', 'warning', 'critical', 'fair')),
    notes      TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS capacity (
    id        SERIAL PRIMARY KEY,
    school_id INTEGER NOT NULL REFERENCES schools(id),
    students  INTEGER NOT NULL DEFAULT 0,
    teachers  INTEGER NOT NULL DEFAULT 0
  )`,
  // Unique constraints so re-seeding is idempotent (ON CONFLICT DO NOTHING works)
  `CREATE UNIQUE INDEX IF NOT EXISTS facilities_school_type_uniq ON facilities (school_id, type)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS capacity_school_uniq ON capacity (school_id)`,
  `CREATE TABLE IF NOT EXISTS inspection_log (
    id               SERIAL PRIMARY KEY,
    school_id        INTEGER NOT NULL REFERENCES schools(id),
    user_id          INTEGER,
    submitted_by     TEXT NOT NULL DEFAULT 'Field Agent',
    submitted_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    status           TEXT NOT NULL DEFAULT 'completed',
    inspection_type  TEXT NOT NULL DEFAULT 'routine',
    result           TEXT,
    scheduled_at     TIMESTAMP WITH TIME ZONE,
    captured_at      TIMESTAMP WITH TIME ZONE,
    lat              DOUBLE PRECISION,
    lng              DOUBLE PRECISION,
    score            INTEGER,
    health           TEXT,
    data             JSONB NOT NULL DEFAULT '{}'
  )`,
  // FK join-column indexes (dashboard + school_overview queries)
  `CREATE INDEX IF NOT EXISTS schools_constituency_idx ON schools (constituency_id)`,
  `CREATE INDEX IF NOT EXISTS facilities_school_idx ON facilities (school_id)`,
  `CREATE INDEX IF NOT EXISTS capacity_school_idx ON capacity (school_id)`,
  `CREATE INDEX IF NOT EXISTS inspection_log_school_idx ON inspection_log (school_id)`,
  `CREATE INDEX IF NOT EXISTS inspection_log_user_idx ON inspection_log (user_id)`,
  `CREATE OR REPLACE VIEW school_overview AS
  SELECT
    s.id, s.name, s.phase, s.constituency_id, s.lat, s.lng,
    s.health, s.score, s.address, s.contact, s.photos,
    c.name AS constituency_name,
    c.name || ' Constituency' AS constituency_display,
    c.center_lat, c.center_lng,
    c.bounds_sw_lat, c.bounds_sw_lng, c.bounds_ne_lat, c.bounds_ne_lng,
    COALESCE(cap.students, 0) AS students,
    COALESCE(cap.teachers, 0) AS teachers,
    CASE WHEN cap.teachers > 0 THEN ROUND(cap.students::DECIMAL / cap.teachers) ELSE 0 END AS student_teacher_ratio,
    jsonb_build_object(
      'classrooms',  jsonb_build_object('rating', COALESCE(fcls.rating, 'unknown'), 'notes', COALESCE(fcls.notes, '')),
      'washrooms',   jsonb_build_object('rating', COALESCE(fwash.rating, 'unknown'), 'notes', COALESCE(fwash.notes, '')),
      'sportsFields', jsonb_build_object('rating', COALESCE(fsport.rating, 'unknown'), 'notes', COALESCE(fsport.notes, ''))
    ) AS facilities
  FROM schools s
  JOIN constituencies c ON c.id = s.constituency_id
  LEFT JOIN capacity cap ON cap.school_id = s.id
  LEFT JOIN facilities fcls ON fcls.school_id = s.id AND fcls.type = 'classrooms'
  LEFT JOIN facilities fwash ON fwash.school_id = s.id AND fwash.type = 'washrooms'
  LEFT JOIN facilities fsport ON fsport.school_id = s.id AND fsport.type = 'sportsFields'`
];

const DATA_SQL = [
  buildConstituencies(),
  ...buildSchools(),
  ...buildFacilities(),
  ...buildCapacity()
];

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'GET or POST only' });
  }
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'DATABASE_URL not configured' });
  }

  const reset = req.query?.reset === 'true' || req.query?.clear === 'true';

  try {
    const { neon } = await import('@neondatabase/serverless');
    const sql = neon(process.env.DATABASE_URL);

    // Optional reset: wipe all data tables. Destructive — requires a management
    // session or the SEED_ADMIN_TOKEN env var.
    if (reset) {
      const principal = await authenticate(req, sql);
      const seedToken = process.env.SEED_ADMIN_TOKEN;
      const presented = req.query?.token || (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      const hasSeedToken = !!seedToken && tokenMatches(presented, seedToken);
      if (principal?.role !== 'management' && !hasSeedToken) {
        return res.status(403).json({
          error: 'Reset requires a management session or SEED_ADMIN_TOKEN',
        });
      }
      await sql.query(`DELETE FROM inspection_log`);
      await sql.query(`DELETE FROM capacity`);
      await sql.query(`DELETE FROM facilities`);
      await sql.query(`DELETE FROM schools`);
      await sql.query(`DELETE FROM constituencies`);
    }

    // Run schema statements (idempotent — uses IF NOT EXISTS / OR REPLACE)
    let count = 0;
    for (const stmt of SCHEMA_SQL) {
      try {
        await sql.query(stmt);
        count++;
      } catch (e) {
        if (!e.message?.includes('already exists')) {
          console.warn(`[seed] schema statement ${count + 1} failed:`, e.message?.slice(0, 120));
        }
      }
    }

    // Run data inserts (real Kericho County schools, chunked to stay safe)
    for (const stmt of DATA_SQL) {
      try {
        await sql.query(stmt);
        count++;
      } catch (e) {
        if (!e.message?.includes('already exists') && !e.message?.includes('duplicate key')) {
          console.warn(`[seed] data statement ${count + 1} failed:`, e.message?.slice(0, 200));
        }
      }
    }

    // Reset sequence
    try {
      await sql.query(`SELECT setval('schools_id_seq', (SELECT COALESCE(MAX(id), ${SCHOOLS.length}) FROM schools))`);
      count++;
    } catch (e) {
      // sequence might not exist in all setups
    }

    // Verify
    const result = await sql.query(`SELECT COUNT(*)::int AS total FROM schools`);
    const total = result?.[0]?.total || 0;

    res.json({
      status: 'ok',
      tables: ['constituencies', 'schools', 'facilities', 'capacity', 'view:school_overview'],
      schoolsSeeded: total,
      statementsExecuted: count,
      message: total >= SCHOOLS.length
        ? `Full seed complete — ${total} real Kericho schools in database.`
        : `Partial seed — ${total} schools. Expected ${SCHOOLS.length}.`
    });
  } catch (err) {
    console.error('[seed] fatal:', err);
    res.status(500).json({ error: err.message, stack: err.stack?.slice(0, 500) });
  }
}
