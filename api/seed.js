// KEDIS — One-time DB seeder for Neon.
// Hit GET /api/seed     to populate the database
// Hit GET /api/seed?reset=true to clear and re-populate
import { neon } from '@neondatabase/serverless';

// ── Helpers ─────────────────────────────────────────────
const CONSTITUENCIES = `
INSERT INTO constituencies (id, name, county, center_lat, center_lng, bounds_sw_lat, bounds_sw_lng, bounds_ne_lat, bounds_ne_lng)
VALUES
  ('ainamoi', 'Ainamoi', 'Kericho', -0.3689, 35.2863, -0.42, 35.22, -0.32, 35.35),
  ('soin', 'Soin/Sigowet', 'Kericho', -0.4667, 35.1333, -0.52, 35.07, -0.42, 35.20),
  ('bureti', 'Bureti', 'Kericho', -0.5200, 35.1000, -0.57, 35.03, -0.47, 35.17),
  ('belgut', 'Belgut', 'Kericho', -0.3000, 35.2000, -0.35, 35.13, -0.25, 35.27)
ON CONFLICT (id) DO NOTHING
`.trim();

const SCHOOLS_CORE = `
INSERT INTO schools (id, name, phase, constituency_id, lat, lng, health, score, address, contact) VALUES
  (1, 'Kericho Early Ed Center', 'ECDE', 'ainamoi', -0.3689, 35.2863, 'critical', 45, 'Kericho Town, Ainamoi Ward', 'Mr. Kiprono - 0722 123 456'),
  (2, 'Kapsoit ECDE Centre', 'ECDE', 'ainamoi', -0.3889, 35.3263, 'good', 88, 'Kapsoit, Ainamoi Ward', 'Ms. Chelangat - 0723 987 654'),
  (3, 'Soin Bridge Academy', 'Primary', 'soin', -0.4667, 35.1333, 'warning', 62, 'Soin Centre, Sigowet Ward', 'Mr. Langat - 0720 555 789'),
  (4, 'Cheborge ECDE', 'ECDE', 'bureti', -0.5200, 35.1000, 'warning', 55, 'Cheborge, Bureti Ward', 'Mrs. Biwott - 0721 333 444'),
  (5, 'Bureti Central Primary', 'Primary', 'bureti', -0.5300, 35.0800, 'good', 82, 'Bureti Market, Bureti Ward', 'Mr. Towett - 0724 666 777'),
  (6, 'Belgut Sunrise School', 'Primary', 'belgut', -0.3000, 35.2000, 'critical', 38, 'Belgut, Chemamul Ward', 'Mr. Koech - 0725 888 999')
ON CONFLICT (id) DO NOTHING
`.trim();

const SCHOOLS_DEMO = `
INSERT INTO schools (id, name, phase, constituency_id, lat, lng, health, score, address, contact) VALUES
  (7, 'Kericho Primary Middle', 'ECDE', 'ainamoi', -0.3914, 35.2439, 'critical', 33, 'Kericho Primary Middle, Kapsoit Ward', 'Mr./Ms. Chepkwony - 0712 189 704'),
  (8, 'Kapsuser Primary School', 'Primary', 'ainamoi', -0.3531, 35.2758, 'critical', 45, 'Kapsuser Primary School, Kipchimchim Ward', 'Mr./Ms. Kirui - 0724 928 990'),
  (9, 'Kapkatet Mixed School', 'ECDE', 'ainamoi', -0.3801, 35.2689, 'good', 77, 'Kapkatet Mixed School, Chepseon Ward', 'Mr./Ms. Kipngetich - 0724 926 144'),
  (10, 'Kapkatet Mixed School', 'ECDE', 'ainamoi', -0.3635, 35.3083, 'warning', 61, 'Kapkatet Mixed School, Kapsoit Ward', 'Mr./Ms. Chepkwony - 0723 891 396'),
  (11, 'Ainamoi ECDE Academy', 'ECDE', 'ainamoi', -0.3557, 35.308, 'good', 81, 'Ainamoi ECDE Academy, Kapkatet Ward', 'Mr./Ms. Kiplagat - 0721 723 750'),
  (12, 'Chepseon School', 'ECDE', 'ainamoi', -0.3545, 35.3241, 'warning', 57, 'Chepseon School, Kapsoit Ward', 'Mr./Ms. Chepkorir - 0720 924 423'),
  (13, 'Litain Academy', 'Primary', 'soin', -0.5003, 35.1629, 'good', 83, 'Litain Academy, Chepnyalil Ward', 'Mr./Ms. Kosgei - 0713 538 697'),
  (14, 'Soin Bridge Primary', 'Primary', 'soin', -0.4455, 35.1261, 'critical', 30, 'Soin Bridge Primary, Sigowet Ward', 'Mr./Ms. Kenei - 0710 710 579'),
  (15, 'Litain Academy', 'ECDE', 'soin', -0.4755, 35.1297, 'good', 84, 'Litain Academy, Kaptebengwet Ward', 'Mr./Ms. Kipyegon - 0722 619 208'),
  (16, 'Chepnyalil Primary', 'ECDE', 'soin', -0.5026, 35.1194, 'warning', 50, 'Chepnyalil Primary, Kaptebengwet Ward', 'Mr./Ms. Chepkorir - 0720 346 999'),
  (17, 'Chepnyalil Primary', 'Primary', 'soin', -0.4387, 35.1262, 'good', 91, 'Chepnyalil Primary, Soin Ward', 'Mr./Ms. Bett - 0723 830 419'),
  (18, 'Bureti Central Primary', 'Primary', 'bureti', -0.5126, 35.0389, 'warning', 57, 'Bureti Central Primary, Kisiara Ward', 'Mr./Ms. Chepkorir - 0721 132 980'),
  (19, 'Koiwa Primary', 'Primary', 'bureti', -0.5416, 35.0966, 'warning', 65, 'Koiwa Primary, Kabianga Ward', 'Mr./Ms. Kiprop - 0721 199 774'),
  (20, 'Bureti Central Primary', 'Primary', 'bureti', -0.4948, 35.0515, 'critical', 35, 'Bureti Central Primary, Tebesonik Ward', 'Mr./Ms. Kiprop - 0712 559 243'),
  (21, 'Bureti Central Primary', 'ECDE', 'bureti', -0.4806, 35.1529, 'warning', 50, 'Bureti Central Primary, Tebesonik Ward', 'Mr./Ms. Koech - 0710 597 592'),
  (22, 'Chepkit School', 'Primary', 'bureti', -0.5265, 35.1567, 'warning', 59, 'Chepkit School, Koiwa Ward', 'Mr./Ms. Chepkwony - 0711 258 294'),
  (23, 'Mogoget School', 'Primary', 'belgut', -0.3372, 35.201, 'warning', 55, 'Mogoget School, Kapsorok Ward', 'Mr./Ms. Langat - 0713 169 791'),
  (24, 'Mogoget School', 'ECDE', 'belgut', -0.2981, 35.2539, 'warning', 68, 'Mogoget School, Kapsorok Ward', 'Mr./Ms. Chepkwony - 0725 344 371'),
  (25, 'Mogoget School', 'Primary', 'belgut', -0.3358, 35.1644, 'warning', 53, 'Mogoget School, Kaptum Ward', 'Mr./Ms. Towett - 0725 170 350'),
  (26, 'Mugango Academy', 'Primary', 'belgut', -0.2637, 35.1508, 'warning', 59, 'Mugango Academy, Kapsorok Ward', 'Mr./Ms. Kosgei - 0721 209 860'),
  (27, 'Chemamul Primary', 'ECDE', 'belgut', -0.2995, 35.1691, 'critical', 33, 'Chemamul Primary, Chemamul Ward', 'Mr./Ms. Langat - 0714 533 949'),
  (28, 'Cheptalal School', 'ECDE', 'belgut', -0.3412, 35.1473, 'warning', 67, 'Cheptalal School, Kapsorok Ward', 'Mr./Ms. Bett - 0720 954 478')
ON CONFLICT (id) DO NOTHING
`.trim();

const FACILITIES = `
INSERT INTO facilities (school_id, type, rating, notes) VALUES
  (1, 'classrooms', 'critical', 'Cracked walls, leaking roof. 3 of 6 rooms unusable.'),
  (1, 'washrooms', 'critical', 'Pit latrine collapsing. No handwashing station.'),
  (1, 'sportsFields', 'fair', 'Open area available but uneven terrain, no equipment.'),
  (2, 'classrooms', 'good', 'Well-maintained. Repainted this term.'),
  (2, 'washrooms', 'good', 'Flush toilets, running water available.'),
  (2, 'sportsFields', 'good', 'Level playing field, basic play equipment present.'),
  (3, 'classrooms', 'warning', 'Adequate but windows need repairs, some desks broken.'),
  (3, 'washrooms', 'critical', 'Only 2 latrines for 200 pupils. Overloaded.'),
  (3, 'sportsFields', 'good', 'Large field used for football and athletics.'),
  (4, 'classrooms', 'warning', 'Single classroom in fair condition, needs roof patch.'),
  (4, 'washrooms', 'critical', 'No functional latrine. Children use bush.'),
  (4, 'sportsFields', 'fair', 'Small play area, no fencing from road.'),
  (5, 'classrooms', 'good', '8 classrooms in good condition. Recent renovation.'),
  (5, 'washrooms', 'good', 'Separate boys/girls toilets, water tanks installed.'),
  (5, 'sportsFields', 'warning', 'Field needs levelling, drainage issues in rainy season.'),
  (6, 'classrooms', 'critical', 'Mud walls, dirt floor. 2 classrooms condemned.'),
  (6, 'washrooms', 'critical', 'No sanitation facility at all.'),
  (6, 'sportsFields', 'good', 'Adequate open ground for outdoor activities.'),
  (7, 'classrooms', 'critical', 'Cracked walls and leaking roof. Urgent repairs.'),
  (7, 'washrooms', 'critical', 'Pit latrine collapsing. Unhygienic.'),
  (7, 'sportsFields', 'critical', 'No play area available.'),
  (8, 'classrooms', 'critical', 'Severe structural damage.'),
  (8, 'washrooms', 'warning', 'Handwashing stations needed.'),
  (8, 'sportsFields', 'critical', 'Field overgrown, unusable.'),
  (9, 'classrooms', 'warning', 'Windows need repair, desks adequate.'),
  (9, 'washrooms', 'good', 'Flush toilets with running water.'),
  (9, 'sportsFields', 'warning', 'Uneven terrain, limited space.'),
  (10, 'classrooms', 'warning', 'Minor cracks in walls, functional.'),
  (10, 'washrooms', 'critical', 'No sanitation facility at all.'),
  (10, 'sportsFields', 'good', 'Adequate playground with equipment.'),
  (11, 'classrooms', 'warning', 'Roof patches needed on 2 classrooms.'),
  (11, 'washrooms', 'good', 'Modern toilets, adequate ratio.'),
  (11, 'sportsFields', 'good', 'Adequate playground with equipment.'),
  (12, 'classrooms', 'warning', 'Roof patches needed on 2 classrooms.'),
  (12, 'washrooms', 'good', 'Sanitation block with handwashing.'),
  (12, 'sportsFields', 'warning', 'Fencing needed for safety.'),
  (13, 'classrooms', 'good', 'Recently renovated, good condition.'),
  (13, 'washrooms', 'warning', 'Latrines need desludging.'),
  (13, 'sportsFields', 'good', 'Level field with sports equipment.'),
  (14, 'classrooms', 'critical', 'Cracked walls and leaking roof. Urgent repairs.'),
  (14, 'washrooms', 'critical', 'No functional latrine. Bush use.'),
  (14, 'sportsFields', 'critical', 'Small cramped space near road.'),
  (15, 'classrooms', 'warning', 'Roof patches needed on 2 classrooms.'),
  (15, 'washrooms', 'good', 'Sanitation block with handwashing.'),
  (15, 'sportsFields', 'good', 'Level field with sports equipment.'),
  (16, 'classrooms', 'warning', 'Minor cracks in walls, functional.'),
  (16, 'washrooms', 'warning', 'Limited toilets, some need repair.'),
  (16, 'sportsFields', 'warning', 'Fencing needed for safety.'),
  (17, 'classrooms', 'good', 'All classrooms in excellent condition.'),
  (17, 'washrooms', 'good', 'Separate boys/girls toilets, clean.'),
  (17, 'sportsFields', 'good', 'Level field with sports equipment.'),
  (18, 'classrooms', 'good', 'Recently renovated, good condition.'),
  (18, 'washrooms', 'critical', 'No sanitation facility at all.'),
  (18, 'sportsFields', 'warning', 'Play area but no equipment.'),
  (19, 'classrooms', 'critical', 'Severe structural damage.'),
  (19, 'washrooms', 'critical', 'No functional latrine. Bush use.'),
  (19, 'sportsFields', 'good', 'Level field with sports equipment.'),
  (20, 'classrooms', 'warning', 'Minor cracks in walls, functional.'),
  (20, 'washrooms', 'critical', 'No functional latrine. Bush use.'),
  (20, 'sportsFields', 'warning', 'Field needs levelling, drainage issues.'),
  (21, 'classrooms', 'warning', 'Roof patches needed on 2 classrooms.'),
  (21, 'washrooms', 'critical', 'No functional latrine. Bush use.'),
  (21, 'sportsFields', 'critical', 'Small cramped space near road.'),
  (22, 'classrooms', 'warning', 'Windows need repair, desks adequate.'),
  (22, 'washrooms', 'good', 'Sanitation block with handwashing.'),
  (22, 'sportsFields', 'warning', 'Field needs levelling, drainage issues.'),
  (23, 'classrooms', 'warning', 'Roof patches needed on 2 classrooms.'),
  (23, 'washrooms', 'good', 'Flush toilets with running water.'),
  (23, 'sportsFields', 'good', 'Level field with sports equipment.'),
  (24, 'classrooms', 'good', 'Spacious rooms, adequate for enrollment.'),
  (24, 'washrooms', 'critical', 'Only 1 latrine for overloaded school.'),
  (24, 'sportsFields', 'warning', 'Field needs levelling, drainage issues.'),
  (25, 'classrooms', 'warning', 'Minor cracks in walls, functional.'),
  (25, 'washrooms', 'good', 'Sanitation block with handwashing.'),
  (25, 'sportsFields', 'good', 'Level field with sports equipment.'),
  (26, 'classrooms', 'critical', 'Mud walls, dirt floors. Unfit.'),
  (26, 'washrooms', 'good', 'Separate boys/girls toilets, clean.'),
  (26, 'sportsFields', 'good', 'Adequate playground with equipment.'),
  (27, 'classrooms', 'critical', 'Mud walls, dirt floors. Unfit.'),
  (27, 'washrooms', 'critical', 'Only 1 latrine for overloaded school.'),
  (27, 'sportsFields', 'critical', 'Land set aside but undeveloped.'),
  (28, 'classrooms', 'warning', 'Minor cracks in walls, functional.'),
  (28, 'washrooms', 'warning', 'Pit latrines functional but aging.'),
  (28, 'sportsFields', 'critical', 'Small cramped space near road.')
ON CONFLICT DO NOTHING
`.trim();

const CAPACITY = `
INSERT INTO capacity (school_id, students, teachers) VALUES
  (1, 128, 4), (2, 64, 3), (3, 210, 6), (4, 42, 1), (5, 340, 10), (6, 156, 3),
  (7, 256, 13), (8, 43, 2), (9, 413, 13), (10, 80, 3), (11, 127, 4), (12, 245, 9),
  (13, 244, 8), (14, 310, 12), (15, 360, 13), (16, 330, 16), (17, 244, 8),
  (18, 209, 10), (19, 260, 9), (20, 256, 11), (21, 149, 5), (22, 191, 8),
  (23, 160, 5), (24, 242, 11), (25, 229, 8), (26, 323, 15), (27, 181, 10), (28, 338, 10)
ON CONFLICT DO NOTHING
`.trim();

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
  `CREATE TABLE IF NOT EXISTS inspection_log (
    id          SERIAL PRIMARY KEY,
    school_id   INTEGER NOT NULL REFERENCES schools(id),
    submitted_by TEXT NOT NULL DEFAULT 'Field Agent',
    submitted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    data        JSONB NOT NULL DEFAULT '{}'
  )`,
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
  CONSTITUENCIES,
  SCHOOLS_CORE,
  SCHOOLS_DEMO,
  FACILITIES,
  CAPACITY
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

    // Optional reset: wipe all data tables
    if (reset) {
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

    // Run data inserts
    for (const stmt of DATA_SQL) {
      try {
        await sql.query(stmt);
        count++;
      } catch (e) {
        if (!e.message?.includes('already exists') && !e.message?.includes('duplicate key')) {
          console.warn(`[seed] data statement ${count + 1} failed:`, e.message?.slice(0, 120));
        }
      }
    }

    // Reset sequence
    try {
      await sql.query(`SELECT setval('schools_id_seq', (SELECT COALESCE(MAX(id), 28) FROM schools))`);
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
      message: total >= 28
        ? `Full seed complete — ${total} schools in database.`
        : `Partial seed — ${total} schools. Expected 28.`
    });
  } catch (err) {
    console.error('[seed] fatal:', err);
    res.status(500).json({ error: err.message, stack: err.stack?.slice(0, 500) });
  }
}
