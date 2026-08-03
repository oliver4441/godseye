-- KEDIS — PostGIS migration
-- ---------------------------------------------------------------------------
-- Run AFTER db/schema.sql (the base schema is PostGIS-free so the app works
-- either way). This migration:
--   1. Enables the PostGIS extension (Neon supports it; needs the DB owner role).
--   2. Adds GEOMETRY columns to the spatial tables.
--   3. Adds GIST spatial indexes.
--   4. Backfills geometry from the stored lat/lng (schools, health facilities,
--      settlements) so spatial queries work immediately.
--
-- Run via:  PW_B64=<base64> node db/enable_postgis.js
-- or manually in psql. Safe to re-run (IF NOT EXISTS everywhere).

CREATE EXTENSION IF NOT EXISTS postgis;

-- ── Geometry columns ────────────────────────────────────────────────────────
ALTER TABLE admin_units        ADD COLUMN IF NOT EXISTS geom GEOMETRY(MultiPolygon, 4326);
ALTER TABLE health_facilities  ADD COLUMN IF NOT EXISTS geom GEOMETRY(Point, 4326);
ALTER TABLE settlements        ADD COLUMN IF NOT EXISTS geom GEOMETRY(Point, 4326);
ALTER TABLE building_footprints ADD COLUMN IF NOT EXISTS geom GEOMETRY(Polygon, 4326);
ALTER TABLE schools            ADD COLUMN IF NOT EXISTS geom GEOMETRY(Point, 4326);

-- ── GIST spatial indexes ────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS admin_units_geom_idx         ON admin_units        USING GIST (geom);
CREATE INDEX IF NOT EXISTS health_facilities_geom_idx   ON health_facilities  USING GIST (geom);
CREATE INDEX IF NOT EXISTS settlements_geom_idx         ON settlements        USING GIST (geom);
CREATE INDEX IF NOT EXISTS building_footprints_geom_idx ON building_footprints USING GIST (geom);
CREATE INDEX IF NOT EXISTS schools_geom_idx             ON schools            USING GIST (geom);

-- ── Backfill geometry from lat/lng (idempotent) ─────────────────────────────
UPDATE schools
SET geom = ST_SetSRID(ST_MakePoint(lng, lat), 4326)
WHERE geom IS NULL AND lat IS NOT NULL AND lng IS NOT NULL;

UPDATE health_facilities
SET geom = ST_SetSRID(ST_MakePoint(lng, lat), 4326)
WHERE geom IS NULL AND lat IS NOT NULL AND lng IS NOT NULL;

UPDATE settlements
SET geom = ST_SetSRID(ST_MakePoint(lng, lat), 4326)
WHERE geom IS NULL AND lat IS NOT NULL AND lng IS NOT NULL;

-- Admin units: polygons come from the HDX GeoJSON stored by db/load_hdx.js.
-- ST_Multi() normalises Polygon -> MultiPolygon to match the column type.
UPDATE admin_units
SET geom = ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON(geojson), 4326))
WHERE geom IS NULL AND geojson IS NOT NULL;

-- ── Verify ──────────────────────────────────────────────────────────────────
SELECT PostGIS_full_version() AS postgis_version;
SELECT 'schools' AS table_name, COUNT(*) AS geoms FROM schools     WHERE geom IS NOT NULL
UNION ALL SELECT 'health_facilities', COUNT(*) FROM health_facilities WHERE geom IS NOT NULL
UNION ALL SELECT 'settlements',       COUNT(*) FROM settlements       WHERE geom IS NOT NULL;
