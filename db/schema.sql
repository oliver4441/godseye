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
  notes      TEXT
);

CREATE TABLE IF NOT EXISTS capacity (
  id        SERIAL PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id),
  students  INTEGER NOT NULL DEFAULT 0,
  teachers  INTEGER NOT NULL DEFAULT 0
);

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
    'classrooms',  jsonb_build_object('rating', COALESCE(fcls.rating, 'unknown'), 'notes', COALESCE(fcls.notes, '')),
    'washrooms',   jsonb_build_object('rating', COALESCE(fwash.rating, 'unknown'), 'notes', COALESCE(fwash.notes, '')),
    'sportsFields', jsonb_build_object('rating', COALESCE(fsport.rating, 'unknown'), 'notes', COALESCE(fsport.notes, ''))
  ) AS facilities
FROM schools s
JOIN constituencies c ON c.id = s.constituency_id
LEFT JOIN capacity cap ON cap.school_id = s.id
LEFT JOIN facilities fcls ON fcls.school_id = s.id AND fcls.type = 'classrooms'
LEFT JOIN facilities fwash ON fwash.school_id = s.id AND fwash.type = 'washrooms'
LEFT JOIN facilities fsport ON fsport.school_id = s.id AND fsport.type = 'sportsFields';

-- Seed data
INSERT INTO constituencies (id, name, county, center_lat, center_lng, bounds_sw_lat, bounds_sw_lng, bounds_ne_lat, bounds_ne_lng) VALUES
  ('ainamoi', 'Ainamoi', 'Kericho', -0.3689, 35.2863, -0.42, 35.22, -0.32, 35.35),
  ('soin', 'Soin/Sigowet', 'Kericho', -0.4667, 35.1333, -0.52, 35.07, -0.42, 35.20),
  ('bureti', 'Bureti', 'Kericho', -0.5200, 35.1000, -0.57, 35.03, -0.47, 35.17),
  ('belgut', 'Belgut', 'Kericho', -0.3000, 35.2000, -0.35, 35.13, -0.25, 35.27)
ON CONFLICT (id) DO NOTHING;

INSERT INTO schools (id, name, phase, constituency_id, lat, lng, health, score, address, contact) VALUES
  (1, 'Kericho Early Ed Center', 'ECDE', 'ainamoi', -0.3689, 35.2863, 'critical', 45, 'Kericho Town, Ainamoi Ward', 'Mr. Kiprono - 0722 123 456'),
  (2, 'Kapsoit ECDE Centre', 'ECDE', 'ainamoi', -0.3889, 35.3263, 'good', 88, 'Kapsoit, Ainamoi Ward', 'Ms. Chelangat - 0723 987 654'),
  (3, 'Soin Bridge Academy', 'Primary', 'soin', -0.4667, 35.1333, 'warning', 62, 'Soin Centre, Sigowet Ward', 'Mr. Langat - 0720 555 789'),
  (4, 'Cheborge ECDE', 'ECDE', 'bureti', -0.5200, 35.1000, 'warning', 55, 'Cheborge, Bureti Ward', 'Mrs. Biwott - 0721 333 444'),
  (5, 'Bureti Central Primary', 'Primary', 'bureti', -0.5300, 35.0800, 'good', 82, 'Bureti Market, Bureti Ward', 'Mr. Towett - 0724 666 777'),
  (6, 'Belgut Sunrise School', 'Primary', 'belgut', -0.3000, 35.2000, 'critical', 38, 'Belgut, Chemamul Ward', 'Mr. Koech - 0725 888 999')
ON CONFLICT (id) DO NOTHING;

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
  (6, 'sportsFields', 'good', 'Adequate open ground for outdoor activities.');

INSERT INTO capacity (school_id, students, teachers) VALUES
  (1, 128, 4),
  (2, 64, 3),
  (3, 210, 6),
  (4, 42, 1),
  (5, 340, 10),
  (6, 156, 3)
ON CONFLICT DO NOTHING;

SELECT setval('schools_id_seq', (SELECT MAX(id) FROM schools));
