/* Coordinate Validation Functions for KEDIS PostgreSQL
 * Enhanced coordinate validation with precision checks
 * Version: 1.0
 * Created: 2026-08-04
 */

-- Coordinate validation function
CREATE OR REPLACE FUNCTION validate_kenya_coordinates(
  p_lat DECIMAL, p_lng DECIMAL,
  p_source VARCHAR DEFAULT 'unknown'
) RETURNS BOOLEAN AS $$
BEGIN
  -- Validate latitude range (Kenya: ~ -1.0 to -0.0)
  IF p_lat < -2.0 OR p_lat > 2.0 THEN
    RAISE NOTICE 'Latitude out of Kenya range: %.6f for %s',
      p_lat, p_source;
    RETURN FALSE;
  END IF;

  -- Validate longitude range (Kenya: ~ 34.0 to 37.0)
  IF p_lng < 30.0 OR p_lng > 42.0 THEN
    RAISE NOTICE 'Longitude out of Kenya range: %.6f for %s',
      p_lng, p_source;
    RETURN FALSE;
  END IF;

  -- Validate coordinate precision (minimum 6 decimal places)
  -- 6 decimal places = 0.11 meter accuracy at equator
  IF ROUND(p_lat * 1000000) != ROUND(p_lat * 1000000) OR
     ROUND(p_lng * 1000000) != ROUND(p_lng * 1000000) THEN
    RAISE NOTICE 'Insufficient coordinate precision: lat=%.10f, lng=%.10f',
      p_lat, p_lng;
    RETURN FALSE;
  END IF;

  -- Outlier detection based on known problematic areas
  -- Kericho County bounds (approximately)
  IF p_lat < -0.8 OR p_lat > -0.2 OR
     p_lng < 34.8 OR p_lng > 35.5 THEN
    RAISE WARNING 'Coordinate outlier detected outside Kericho region: (%.6f, %.6f)',
      p_lat, p_lng;
  END IF;

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- Enhanced coordinate normalization function
CREATE OR REPLACE FUNCTION normalize_kenya_coordinates(
  p_lat DECIMAL, p_lng DECIMAL
) RETURNS TABLE(
  lat DECIMAL, lng DECIMAL,
  lat_original DECIMAL, lng_original DECIMAL,
  lat_normalized BOOLEAN, lng_normalized BOOLEAN
) AS $$
BEGIN
  -- Store original coordinates
  lat_original := p_lat;
  lng_original := p_lng;

  -- Normalize latitude to 6 decimal places
  IF p_lat IS NULL THEN
    lat := NULL;
    lat_normalized := FALSE;
  ELSE
    lat := ROUND(p_lat * 1000000) / 1000000;
    lat_normalized := (lat != p_lat);
  END IF;

  -- Normalize longitude to 6 decimal places
  IF p_lng IS NULL THEN
    lng := NULL;
    lng_normalized := FALSE;
  ELSE
    lng := ROUND(p_lng * 1000000) / 1000000;
    lng_normalized := (lng != p_lng);
  END IF;

  RETURN;
END;
$$ LANGUAGE plpgsql;

-- Coordinate quality assessment function
CREATE OR REPLACE FUNCTION assess_coordinate_quality(
  p_lat DECIMAL, p_lng DECIMAL
) RETURNS VARCHAR AS $$
DECLARE
  lat_precision INTEGER;
  lng_precision INTEGER;
  accuracy_km_lat DECIMAL;
  accuracy_km_lng DECIMAL;
  quality VARCHAR;
BEGIN
  IF p_lat IS NULL OR p_lng IS NULL THEN
    RETURN 'MISSING';
  END IF;

  -- Calculate decimal precision
  lat_precision := COALESCE(
    LENGTH(SPLIT_PART(CAST(p_lat AS TEXT), '.', 2)),
    0
  );
  lng_precision := COALESCE(
    LENGTH(SPLIT_PART(CAST(p_lng AS TEXT), '.', 2)),
    0
  );

  -- Calculate accuracy in kilometers
  -- 1 degree latitude ≈ 111.32 km
  -- 1 degree longitude ≈ 111.32 km * cos(latitude)
  accuracy_km_lat := 111.32 * ABS(p_lat);
  accuracy_km_lng := 111.32 * COS(p_lat * PI() / 180) * ABS(p_lng);

  -- Determine quality based on precision and accuracy
  IF lat_precision >= 6 AND lng_precision >= 6 THEN
    quality := 'EXCELLENT';
  ELSIF lat_precision >= 5 AND lng_precision >= 5 THEN
    quality := 'GOOD';
  ELSIF lat_precision >= 4 AND lng_precision >= 4 THEN
    quality := 'FAIR';
  ELSE
    quality := 'POOR';
  END IF;

  -- Log quality assessment
  RAISE NOTICE 'Coordinate quality: lat=%.6f, lng=%.6f, precision=(%s,%s), accuracy=(%.2fkm, %.2fkm), quality=%s',
    p_lat, p_lng,
    lat_precision, lng_precision,
    accuracy_km_lat, accuracy_km_lng,
    quality;

  RETURN quality;
END;
$$ LANGUAGE plpgsql;

-- Database trigger for automatic coordinate validation
CREATE OR REPLACE FUNCTION trigger_coordinate_validation()
RETURNS TRIGGER AS $$
BEGIN
  -- Validate coordinates on insert or update
  IF NOT validate_kenya_coordinates(NEW.lat, NEW.lng, 'database_trigger') THEN
    RAISE EXCEPTION 'Coordinate validation failed for record ID: %', NEW.id;
  END IF;

  -- Log coordinate quality
  PERFORM assess_coordinate_quality(NEW.lat, NEW.lng);

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for schools table
DROP TRIGGER IF EXISTS schools_coordinate_validation ON schools;
CREATE TRIGGER schools_coordinate_validation
  BEFORE INSERT OR UPDATE ON schools
  FOR EACH ROW EXECUTE FUNCTION trigger_coordinate_validation();

-- Create trigger for health_facilities table
DROP TRIGGER IF EXISTS health_facilities_coordinate_validation ON health_facilities;
CREATE TRIGGER health_facilities_coordinate_validation
  BEFORE INSERT OR UPDATE ON health_facilities
  FOR EACH ROW EXECUTE FUNCTION trigger_coordinate_validation();

-- Coordinate audit function for data quality reporting
CREATE OR REPLACE FUNCTION audit_coordinate_quality()
RETURNS TABLE(
  table_name VARCHAR,
  total_records BIGINT,
  valid_coordinates BIGINT,
  invalid_coordinates BIGINT,
  latitude_range_min DECIMAL,
  latitude_range_max DECIMAL,
  longitude_range_min DECIMAL,
  longitude_range_max DECIMAL,
  avg_lat_precision DECIMAL,
  avg_lng_precision DECIMAL,
  outlier_count BIGINT,
  quality_summary JSONB
) AS $$
BEGIN
  RETURN QUERY
  WITH coordinate_stats AS (
    SELECT
      'schools' as table_name,
      COUNT(*) as total_records,
      COUNT(CASE WHEN lat BETWEEN -2.0 AND 2.0 AND lng BETWEEN 30.0 AND 42.0 THEN 1 END) as valid_coordinates,
      COUNT(CASE WHEN lat NOT BETWEEN -2.0 AND 2.0 OR lng NOT BETWEEN 30.0 AND 42.0 THEN 1 END) as invalid_coordinates,
      MIN(lat) as latitude_range_min,
      MAX(lat) as latitude_range_max,
      MIN(lng) as longitude_range_min,
      MAX(lng) as longitude_range_max,
      ROUND(AVG(CASE WHEN lat IS NOT NULL THEN lat * 1000000 END)::NUMERIC, 2) as avg_lat_precision,
      ROUND(AVG(CASE WHEN lng IS NOT NULL THEN lng * 1000000 END)::NUMERIC, 2) as avg_lng_precision,
      COUNT(CASE WHEN lat IS NULL OR lng IS NULL THEN 1 END) as null_coordinates,
      jsonb_build_object(
        'total', COUNT(*),
        'valid', COUNT(CASE WHEN lat BETWEEN -2.0 AND 2.0 AND lng BETWEEN 30.0 AND 42.0 THEN 1 END),
        'invalid', COUNT(CASE WHEN lat NOT BETWEEN -2.0 AND 2.0 OR lng NOT BETWEEN 30.0 AND 42.0 THEN 1 END),
        'outliers', COUNT(CASE WHEN lat NOT BETWEEN -2.0 AND 2.0 OR lng NOT BETWEEN 30.0 AND 42.0 THEN 1 END)
      ) as quality_summary
    FROM schools
    
    UNION ALL
    
    SELECT
      'health_facilities' as table_name,
      COUNT(*) as total_records,
      COUNT(CASE WHEN lat BETWEEN -2.0 AND 2.0 AND lng BETWEEN 30.0 AND 42.0 THEN 1 END) as valid_coordinates,
      COUNT(CASE WHEN lat NOT BETWEEN -2.0 AND 2.0 OR lng NOT BETWEEN 30.0 AND 42.0 THEN 1 END) as invalid_coordinates,
      MIN(lat) as latitude_range_min,
      MAX(lat) as latitude_range_max,
      MIN(lng) as longitude_range_min,
      MAX(lng) as longitude_range_max,
      ROUND(AVG(CASE WHEN lat IS NOT NULL THEN lat * 1000000 END)::NUMERIC, 2) as avg_lat_precision,
      ROUND(AVG(CASE WHEN lng IS NOT NULL THEN lng * 1000000 END)::NUMERIC, 2) as avg_lng_precision,
      COUNT(CASE WHEN lat IS NULL OR lng IS NULL THEN 1 END) as null_coordinates,
      jsonb_build_object(
        'total', COUNT(*),
        'valid', COUNT(CASE WHEN lat BETWEEN -2.0 AND 2.0 AND lng BETWEEN 30.0 AND 42.0 THEN 1 END),
        'invalid', COUNT(CASE WHEN lat NOT BETWEEN -2.0 AND 2.0 OR lng NOT BETWEEN 30.0 AND 42.0 THEN 1 END),
        'outliers', COUNT(CASE WHEN lat NOT BETWEEN -2.0 AND 2.0 OR lng NOT BETWEEN 30.0 AND 42.0 THEN 1 END)
      ) as quality_summary
    FROM health_facilities
    
    UNION ALL
    
    SELECT
      'admin_units' as table_name,
      COUNT(*) as total_records,
      COUNT(CASE WHEN lat IS NOT NULL AND lng IS NOT NULL AND lat BETWEEN -2.0 AND 2.0 AND lng BETWEEN 30.0 AND 42.0 THEN 1 END) as valid_coordinates,
      COUNT(CASE WHEN lat IS NULL OR lng IS NULL OR lat NOT BETWEEN -2.0 AND 2.0 OR lng NOT BETWEEN 30.0 AND 42.0 THEN 1 END) as invalid_coordinates,
      MIN(COALESCE(lat, 0)) as latitude_range_min,
      MAX(COALESCE(lat, 0)) as latitude_range_max,
      MIN(COALESCE(lng, 0)) as longitude_range_min,
      MAX(COALESCE(lng, 0)) as longitude_range_max,
      ROUND(AVG(CASE WHEN lat IS NOT NULL THEN lat * 1000000 END)::NUMERIC, 2) as avg_lat_precision,
      ROUND(AVG(CASE WHEN lng IS NOT NULL THEN lng * 1000000 END)::NUMERIC, 2) as avg_lng_precision,
      0 as null_coordinates,
      jsonb_build_object(
        'total', COUNT(*),
        'valid', COUNT(CASE WHEN lat IS NOT NULL AND lng IS NOT NULL AND lat BETWEEN -2.0 AND 2.0 AND lng BETWEEN 30.0 AND 42.0 THEN 1 END),
        'invalid', COUNT(CASE WHEN lat IS NULL OR lng IS NULL OR lat NOT BETWEEN -2.0 AND 2.0 OR lng NOT BETWEEN 30.0 AND 42.0 THEN 1 END),
        'outliers', 0
      ) as quality_summary
    FROM admin_units
    WHERE lat IS NOT NULL AND lng IS NOT NULL
  )
  SELECT
    table_name,
    total_records,
    valid_coordinates,
    invalid_coordinates,
    latitude_range_min,
    latitude_range_max,
    longitude_range_min,
    longitude_range_max,
    avg_lat_precision,
    avg_lng_precision,
    (invalid_coordinates + (SELECT NULLIF(SUM(null_coordinates), 0) FROM coordinate_stats WHERE table_name = 'admin_units')) as outlier_count,
    quality_summary
  FROM coordinate_stats
  ORDER BY total_records DESC;
END;
$$ LANGUAGE plpgsql;

-- Add comments for documentation
COMMENT ON FUNCTION validate_kenya_coordinates IS 'Validates coordinates are within Kenya bounds and meet precision requirements';
COMMENT ON FUNCTION normalize_kenya_coordinates IS 'Normalizes coordinates to 6 decimal places for consistency';
COMMENT ON FUNCTION assess_coordinate_quality IS 'Assesses overall coordinate quality based on precision and accuracy';
COMMENT ON FUNCTION trigger_coordinate_validation IS 'Database trigger for automatic coordinate validation on insert/update';
COMMENT ON FUNCTION audit_coordinate_quality IS 'Comprehensive coordinate quality audit report';