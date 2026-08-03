-- God's Eye - Neon Schema

CREATE TABLE IF NOT EXISTS constituencies (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  county      TEXT NOT NULL DEFAULT 'Kericho',
  center_lat  DOUBLE PRECISION NOT NULL,
  center_lng  DOUBLE PRECISION NOT NULL,
  bounds_sw_lat DOUBLE PRECISION NOT NULL,
  bounds_sw_lng DOUBLE PRECISION NOT NULL,
  bounds_ne_lat DOUBLE PRECISION NOT NULL,
  bounds_ne_lng DOUBLE PRECISION NOT NULL
);

CREATE TABLE IF NOT EXISTS schools (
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
);

CREATE TABLE IF NOT EXISTS facilities (
  id         SERIAL PRIMARY KEY,
  school_id  INTEGER NOT NULL REFERENCES schools(id),
  type       TEXT NOT NULL CHECK (type IN ('classrooms', 'washrooms', 'sportsFields')),
  rating     TEXT NOT NULL CHECK (rating IN ('good', 'warning', 'critical', 'fair')),
  notes      TEXT,
  count      INTEGER,
  capacity   INTEGER,
  water_source TEXT DEFAULT '',
  electricity TEXT DEFAULT ''
);

-- Field agent inspection log — captures the inspection lifecycle + agent
-- attribution (server-side from the JWT) + GPS evidence at the point of capture.
CREATE TABLE IF NOT EXISTS inspection_log (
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
);

CREATE TABLE IF NOT EXISTS capacity (
  id        SERIAL PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id),
  students  INTEGER NOT NULL DEFAULT 0,
  teachers  INTEGER NOT NULL DEFAULT 0
);

-- Unique constraints so re-seeding is idempotent (ON CONFLICT DO NOTHING works)
CREATE UNIQUE INDEX IF NOT EXISTS facilities_school_type_uniq ON facilities (school_id, type);
CREATE UNIQUE INDEX IF NOT EXISTS capacity_school_uniq ON capacity (school_id);

-- ponytail: materialized view for aggregated school data, add when >1000 schools
CREATE OR REPLACE VIEW school_overview AS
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
    'classrooms',  jsonb_build_object('rating', COALESCE(fcls.rating, 'unknown'), 'notes', COALESCE(fcls.notes, ''), 'count', COALESCE(fcls.count, 0), 'capacity', COALESCE(fcls.capacity, 0), 'water_source', COALESCE(fcls.water_source, ''), 'electricity', COALESCE(fcls.electricity, '')),
    'washrooms',   jsonb_build_object('rating', COALESCE(fwash.rating, 'unknown'), 'notes', COALESCE(fwash.notes, ''), 'count', COALESCE(fwash.count, 0)),
    'sportsFields', jsonb_build_object('rating', COALESCE(fsport.rating, 'unknown'), 'notes', COALESCE(fsport.notes, ''))
  ) AS facilities
FROM schools s
JOIN constituencies c ON c.id = s.constituency_id
LEFT JOIN capacity cap ON cap.school_id = s.id
LEFT JOIN facilities fcls ON fcls.school_id = s.id AND fcls.type = 'classrooms'
LEFT JOIN facilities fwash ON fwash.school_id = s.id AND fwash.type = 'washrooms'
LEFT JOIN facilities fsport ON fsport.school_id = s.id AND fsport.type = 'sportsFields';

-- Seed data — 6 real Kericho County constituencies
-- NOTE: full real school seed (1,594 schools with real GPS coords from the
-- Kenya MOE census) lives in db/seed_kericho_real.sql or GET /api/seed.
INSERT INTO constituencies (id, name, county, center_lat, center_lng, bounds_sw_lat, bounds_sw_lng, bounds_ne_lat, bounds_ne_lng) VALUES
  ('ainamoi', 'Ainamoi', 'Kericho', -0.37, 35.285, -0.42, 35.22, -0.32, 35.35),
  ('soin', 'Soin/Sigowet', 'Kericho', -0.47, 35.135, -0.52, 35.07, -0.42, 35.20),
  ('bureti', 'Bureti', 'Kericho', -0.52, 35.10, -0.57, 35.03, -0.47, 35.17),
  ('belgut', 'Belgut', 'Kericho', -0.30, 35.20, -0.35, 35.13, -0.25, 35.27),
  ('kipkelion_west', 'Kipkelion West', 'Kericho', -0.265, 35.345, -0.38, 35.24, -0.15, 35.45),
  ('kipkelion_east', 'Kipkelion East', 'Kericho', -0.15, 35.54, -0.30, 35.45, 0.00, 35.63)
ON CONFLICT (id) DO NOTHING;
