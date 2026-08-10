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

-- FK join-column indexes (dashboard + school_overview queries)
CREATE INDEX IF NOT EXISTS schools_constituency_idx ON schools (constituency_id);
CREATE INDEX IF NOT EXISTS facilities_school_idx ON facilities (school_id);
CREATE INDEX IF NOT EXISTS capacity_school_idx ON capacity (school_id);
CREATE INDEX IF NOT EXISTS inspection_log_school_idx ON inspection_log (school_id);
CREATE INDEX IF NOT EXISTS inspection_log_user_idx ON inspection_log (user_id);

-- Unique constraints so re-seeding is idempotent (ON CONFLICT DO NOTHING works)
CREATE UNIQUE INDEX IF NOT EXISTS facilities_school_type_uniq ON facilities (school_id, type);
CREATE UNIQUE INDEX IF NOT EXISTS capacity_school_uniq ON capacity (school_id);

-- Programmatic API keys for external AI / automation access (see api/auth/keys.js).
-- Only the sha256 hash of a key is ever stored — the raw `kedai_…` string is
-- returned once at creation and cannot be recovered later. Prefix is the first
-- ~12 chars of the raw key, kept only so operators can recognise a key in
-- listing screens without exposing it.
CREATE TABLE IF NOT EXISTS api_keys (
  id           SERIAL PRIMARY KEY,
  name         TEXT NOT NULL,
  key_hash     TEXT NOT NULL UNIQUE,
  prefix       TEXT NOT NULL DEFAULT '',
  role         TEXT NOT NULL DEFAULT 'management',
  scopes       TEXT NOT NULL DEFAULT '*',
  created_by   TEXT DEFAULT '',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at TIMESTAMPTZ,
  expires_at   TIMESTAMPTZ,
  enabled      BOOLEAN NOT NULL DEFAULT TRUE,
  revoked_at   TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS api_keys_hash_idx ON api_keys (key_hash);

-- Canonical MCP scopes: schools:read, schools:write, inspections:read,
-- pois:read, geocode:read, spatial:read, boundaries:read, demographics:read,
-- buildings:read, weather:read, satellite:read, imagery:read, health:read,
-- analytics:read, events:read, via:write. '*' grants everything.

-- Mapillary street-level imagery uploads (field agents) — audit trail written by
-- api/mapillary-upload.js. image_id is the Mapillary image entity id (string).
CREATE TABLE IF NOT EXISTS mapillary_uploads (
  id           BIGSERIAL PRIMARY KEY,
  image_id     TEXT,
  school_id    TEXT,
  lat          DOUBLE PRECISION NOT NULL,
  lng          DOUBLE PRECISION NOT NULL,
  filename     TEXT,
  uploaded_by  TEXT,
  status       TEXT DEFAULT 'uploaded',
  detail       TEXT,
  created_at   TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mapillary_uploads_school_idx ON mapillary_uploads (school_id);
CREATE INDEX IF NOT EXISTS mapillary_uploads_created_idx ON mapillary_uploads (created_at);

-- ── Spatial foundation (PostGIS-ready, works without the extension) ────────
-- Every spatial table stores plain lat/lng + bbox fallbacks so the app keeps
-- working before db/enable_postgis.sql is run. The migration adds real GEOMETRY
-- columns + GIST indexes; api/spatial.js probes PostGIS and falls back to pure
-- SQL (haversine) when the extension is unavailable.

-- Administrative units: counties → subcounties → wards (loaded from HDX Kenya
-- boundaries). parent_id links ward → subcounty → county.
CREATE TABLE IF NOT EXISTS admin_units (
  id             TEXT PRIMARY KEY,
  name           TEXT NOT NULL,
  parent_id      TEXT REFERENCES admin_units(id),
  admin_level    TEXT NOT NULL CHECK (admin_level IN ('county', 'subcounty', 'ward')),
  county         TEXT NOT NULL DEFAULT 'Kericho',
  source         TEXT NOT NULL DEFAULT 'HDX',
  -- fallback centre + bbox (pure-SQL lookups; geom column added by migration)
  lat            DOUBLE PRECISION,
  lng            DOUBLE PRECISION,
  bounds_sw_lat  DOUBLE PRECISION,
  bounds_sw_lng  DOUBLE PRECISION,
  bounds_ne_lat  DOUBLE PRECISION,
  bounds_ne_lng  DOUBLE PRECISION,
  -- raw polygon for the map client (geom column added by migration)
  geojson        TEXT
);
CREATE INDEX IF NOT EXISTS admin_units_level_idx ON admin_units (admin_level, parent_id);
CREATE INDEX IF NOT EXISTS admin_units_bbox_idx ON admin_units (bounds_sw_lat, bounds_ne_lat, bounds_sw_lng, bounds_ne_lng);

-- Health facilities (HDX Kenya Health Facilities: hospitals, clinics, dispensaries)
CREATE TABLE IF NOT EXISTS health_facilities (
  id        SERIAL PRIMARY KEY,
  name      TEXT NOT NULL,
  type      TEXT DEFAULT '',
  owner     TEXT DEFAULT '',
  status    TEXT DEFAULT '',
  subcounty TEXT DEFAULT '',
  ward      TEXT DEFAULT '',
  lat       DOUBLE PRECISION NOT NULL,
  lng       DOUBLE PRECISION NOT NULL
);
CREATE INDEX IF NOT EXISTS health_facilities_ll_idx ON health_facilities (lat, lng);

-- Settlements (GRID3 Kenya settlement extents)
CREATE TABLE IF NOT EXISTS settlements (
  id        SERIAL PRIMARY KEY,
  name      TEXT DEFAULT '',
  type      TEXT DEFAULT '',
  lat       DOUBLE PRECISION NOT NULL,
  lng       DOUBLE PRECISION NOT NULL
);
CREATE INDEX IF NOT EXISTS settlements_ll_idx ON settlements (lat, lng);

-- Roads / rivers / water bodies (HDX) — geometry stored as GeoJSON for the
-- map client; bbox enables pure-SQL spatial filtering.
CREATE TABLE IF NOT EXISTS roads (
  id       SERIAL PRIMARY KEY,
  name     TEXT DEFAULT '',
  type     TEXT DEFAULT '',
  geojson  TEXT,
  min_lat  DOUBLE PRECISION, min_lng DOUBLE PRECISION,
  max_lat  DOUBLE PRECISION, max_lng DOUBLE PRECISION
);
CREATE INDEX IF NOT EXISTS roads_bbox_idx ON roads (min_lat, max_lat, min_lng, max_lng);

CREATE TABLE IF NOT EXISTS rivers (
  id       SERIAL PRIMARY KEY,
  name     TEXT DEFAULT '',
  type     TEXT DEFAULT '',
  geojson  TEXT,
  min_lat  DOUBLE PRECISION, min_lng DOUBLE PRECISION,
  max_lat  DOUBLE PRECISION, max_lng DOUBLE PRECISION
);
CREATE INDEX IF NOT EXISTS rivers_bbox_idx ON rivers (min_lat, max_lat, min_lng, max_lng);

CREATE TABLE IF NOT EXISTS water_bodies (
  id       SERIAL PRIMARY KEY,
  name     TEXT DEFAULT '',
  type     TEXT DEFAULT '',
  geojson  TEXT,
  area_m2  DOUBLE PRECISION DEFAULT 0,
  min_lat  DOUBLE PRECISION, min_lng DOUBLE PRECISION,
  max_lat  DOUBLE PRECISION, max_lng DOUBLE PRECISION
);
CREATE INDEX IF NOT EXISTS water_bodies_bbox_idx ON water_bodies (min_lat, max_lat, min_lng, max_lng);

-- WorldPop population estimates cache (per admin unit, per year)
CREATE TABLE IF NOT EXISTS population_stats (
  id            SERIAL PRIMARY KEY,
  admin_unit_id TEXT REFERENCES admin_units(id),
  source        TEXT NOT NULL DEFAULT 'worldpop',
  year          INTEGER NOT NULL DEFAULT 2020,
  population    DOUBLE PRECISION,
  density_km2   DOUBLE PRECISION,
  fetched_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (admin_unit_id, source, year)
);

-- Google Open Buildings footprints near schools (building area estimates)
CREATE TABLE IF NOT EXISTS building_footprints (
  id        BIGSERIAL PRIMARY KEY,
  school_id INTEGER REFERENCES schools(id),
  area_m2   DOUBLE PRECISION,
  geojson   TEXT
);
CREATE INDEX IF NOT EXISTS building_footprints_school_idx ON building_footprints (school_id);

-- Schools gain subcounty/ward tags for ward-level filtering (not just constituency)
ALTER TABLE schools ADD COLUMN IF NOT EXISTS subcounty TEXT;
ALTER TABLE schools ADD COLUMN IF NOT EXISTS ward TEXT;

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

-- Simple accounts table for management and field agents. Passwords are stored as
-- bcrypt hashes. Accounts are created only via the management UI; public
-- registration is intentionally disabled.
CREATE TABLE IF NOT EXISTS users (
  id           SERIAL PRIMARY KEY,
  email        TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role         TEXT NOT NULL CHECK (role IN ('management', 'field-agent')) DEFAULT 'field-agent',
  display_name TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login   TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS users_email_idx ON users (email);

-- Audit log for administrative and sensitive actions (user creation, logins,
-- approvals, status changes, key creation, etc.). Keep details as JSONB.
CREATE TABLE IF NOT EXISTS audit_logs (
  id         BIGSERIAL PRIMARY KEY,
  user_id    INTEGER REFERENCES users(id),
  actor      TEXT,
  action     TEXT NOT NULL,
  details    JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_logs_user_idx ON audit_logs (user_id);
CREATE INDEX IF NOT EXISTS audit_logs_action_idx ON audit_logs (action);

