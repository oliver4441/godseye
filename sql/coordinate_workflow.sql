-- KEDIS — Coordinate change workflow schema
-- ---------------------------------------------------------------------------
-- Supports the multi-level approval workflow for coordinate edits:
--   draft → review → approved → published   (or rejected/withdrawn)
-- Every state transition is appended to coordinate_audit (immutable trail).
--
-- Tables:
--   coordinate_changes — one proposed coordinate change per row (versioned by
--                        school_id + seq); the "live" row is status='published'.
--   coordinate_audit   — append-only log of every transition + manual edit.
--
-- Usage:  bash deploy-sql.sh   (or psql < this file)

-- ── coordinate_changes ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS coordinate_changes (
  id              BIGSERIAL PRIMARY KEY,
  school_id       BIGINT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  seq             INTEGER NOT NULL DEFAULT 1,          -- per-school version number
  status          TEXT NOT NULL DEFAULT 'draft'
                  CHECK (status IN ('draft','review','approved','published','rejected','withdrawn')),
  prev_lat        DOUBLE PRECISION,                    -- NULL for initial record
  prev_lng        DOUBLE PRECISION,
  new_lat         DOUBLE PRECISION NOT NULL,
  new_lng         DOUBLE PRECISION NOT NULL,
  distance_moved_m DOUBLE PRECISION,                   -- haversine prev→new (computed)
  source          TEXT NOT NULL DEFAULT 'manual',      -- manual | osm | geocode | ai | batch
  confidence      DOUBLE PRECISION,                    -- 0..1 (AI/geocode suggestions)
  reason          TEXT,                                -- why the change is proposed
  requested_by    TEXT,                                -- user email/name
  reviewed_by     TEXT,
  approved_by     TEXT,
  published_by    TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (school_id, seq)
);

CREATE INDEX IF NOT EXISTS idx_coordinate_changes_school ON coordinate_changes(school_id, seq DESC);
CREATE INDEX IF NOT EXISTS idx_coordinate_changes_status ON coordinate_changes(status);
CREATE INDEX IF NOT EXISTS idx_coordinate_changes_created ON coordinate_changes(created_at DESC);

-- ── coordinate_audit (immutable trail) ────────────────────────────────────
CREATE TABLE IF NOT EXISTS coordinate_audit (
  id              BIGSERIAL PRIMARY KEY,
  school_id       BIGINT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  change_id       BIGINT REFERENCES coordinate_changes(id) ON DELETE SET NULL,
  action          TEXT NOT NULL,                       -- draft|submit|approve|reject|publish|withdraw|manual_edit
  prev_lat        DOUBLE PRECISION,
  prev_lng        DOUBLE PRECISION,
  new_lat         DOUBLE PRECISION,
  new_lng         DOUBLE PRECISION,
  distance_moved_m DOUBLE PRECISION,
  reason          TEXT,
  user_email      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_coordinate_audit_school ON coordinate_audit(school_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_coordinate_audit_created ON coordinate_audit(created_at DESC);

-- ── helpers ───────────────────────────────────────────────────────────────
-- Haversine distance (metres) — same formula used by db/audit_coordinates.js
CREATE OR REPLACE FUNCTION coord_distance_m(lat1 double precision, lng1 double precision,
                                            lat2 double precision, lng2 double precision)
RETURNS double precision AS $$
  SELECT CASE WHEN lat1 IS NULL OR lat2 IS NULL THEN NULL
              ELSE 6371000 * 2 * asin(sqrt(
                power(sin(radians(lat2 - lat1) / 2), 2) +
                cos(radians(lat1)) * cos(radians(lat2)) *
                power(sin(radians(lng2 - lng1) / 2), 2)))
         END;
$$ LANGUAGE sql IMMUTABLE;

-- Advance a change's status with a full audit row. Called from the API so the
-- audit trail can never be bypassed by a raw UPDATE.
CREATE OR REPLACE FUNCTION transition_coordinate_change(
  p_change_id   bigint,
  p_new_status  text,
  p_user_email  text,
  p_reason      text DEFAULT NULL
) RETURNS coordinate_changes AS $$
DECLARE
  c coordinate_changes;
BEGIN
  UPDATE coordinate_changes
     SET status = p_new_status,
         reviewed_by  = CASE WHEN p_new_status = 'review'  THEN COALESCE(reviewed_by,  p_user_email) ELSE reviewed_by END,
         approved_by  = CASE WHEN p_new_status = 'approved' THEN p_user_email ELSE approved_by END,
         published_by = CASE WHEN p_new_status = 'published' THEN p_user_email ELSE published_by END,
         updated_at   = now()
   WHERE id = p_change_id
     AND status IN ('draft','review','approved')
     AND p_new_status IN ('review','approved','rejected','withdrawn','published')
  RETURNING * INTO c;

  IF c.id IS NULL THEN
    RAISE EXCEPTION 'invalid transition on change % (status %)', p_change_id, p_new_status;
  END IF;

  INSERT INTO coordinate_audit
    (school_id, change_id, action, prev_lat, prev_lng, new_lat, new_lng,
     distance_moved_m, reason, user_email)
  VALUES
    (c.school_id, c.id, p_new_status, c.prev_lat, c.prev_lng, c.new_lat, c.new_lng,
     c.distance_moved_m, p_reason, p_user_email);

  RETURN c;
END;
$$ LANGUAGE plpgsql;

-- Publish a change: apply the coordinates to schools, mark it published, and
-- record an audit row. Atomic — the school row and the change row move together.
CREATE OR REPLACE FUNCTION publish_coordinate_change(
  p_change_id   bigint,
  p_user_email  text,
  p_reason      text DEFAULT NULL
) RETURNS coordinate_changes AS $$
DECLARE
  c coordinate_changes;
BEGIN
  SELECT * INTO c FROM coordinate_changes WHERE id = p_change_id AND status = 'approved';
  IF c.id IS NULL THEN
    RAISE EXCEPTION 'change % not found or not approved', p_change_id;
  END IF;

  UPDATE schools SET lat = c.new_lat, lng = c.new_lng, updated_at = now() WHERE id = c.school_id;

  UPDATE coordinate_changes
     SET status = 'published', published_by = p_user_email, updated_at = now()
   WHERE id = p_change_id
  RETURNING * INTO c;

  INSERT INTO coordinate_audit
    (school_id, change_id, action, prev_lat, prev_lng, new_lat, new_lng,
     distance_moved_m, reason, user_email)
  VALUES
    (c.school_id, c.id, 'publish', c.prev_lat, c.prev_lng, c.new_lat, c.new_lng,
     c.distance_moved_m, p_reason, p_user_email);

  RETURN c;
END;
$$ LANGUAGE plpgsql;
