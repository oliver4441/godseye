/*
 * Coordinate Quality Audit Script for KEDIS
 * This script performs comprehensive coordinate quality analysis
 * across all spatial tables in the database.
 *
 * Usage: psql "$DATABASE_URL" -f coordinate_quality_audit.sql
 */

-- Create temporary table for coordinate audit results
CREATE TEMP TABLE coordinate_audit_results AS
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
    COUNT(CASE WHEN lat IS NULL OR lng IS NULL OR lat NOT BETWEEN -2.0 AND 2.0 OR lng NOT BETWEEN 30.0 AND 42.0 THEN 1 END) as outlier_count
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
    COUNT(CASE WHEN lat NOT BETWEEN -2.0 AND 2.0 OR lng NOT BETWEEN 30.0 AND 42.0 THEN 1 END) as outlier_count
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
    COUNT(CASE WHEN lat IS NULL OR lng IS NULL OR lat NOT BETWEEN -2.0 AND 2.0 OR lng NOT BETWEEN 30.0 AND 42.0 THEN 1 END) as outlier_count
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
  outlier_count,
  ROUND((valid_coordinates * 100.0) / NULLIF(total_records, 0), 2) as validity_percentage,
  ROUND((invalid_coordinates * 100.0) / NULLIF(total_records, 0), 2) as invalid_percentage,
  ROUND((outlier_count * 100.0) / NULLIF(total_records, 0), 2) as outlier_percentage,
  CASE
    WHEN avg_lat_precision >= 6 AND avg_lng_precision >= 6 THEN 'EXCELLENT'
    WHEN avg_lat_precision >= 5 AND avg_lng_precision >= 5 THEN 'GOOD'
    WHEN avg_lat_precision >= 4 AND avg_lng_precision >= 4 THEN 'FAIR'
    ELSE 'POOR'
  END as overall_quality
FROM coordinate_stats
ORDER BY outlier_count DESC;

-- Output formatted results
SELECT
  table_name || ' (' || total_records || ' records)' as "Table",
  'Valid: ' || valid_coordinates || ' (' || validity_percentage || '%)' as "Valid Coordinates",
  'Invalid: ' || invalid_coordinates || ' (' || invalid_percentage || '%)' as "Invalid Coordinates",
  'Outliers: ' || outlier_count || ' (' || outlier_percentage || '%)' as "Outlier Count",
  'Lat Range: ' || ROUND(latitude_range_min, 6) || ' to ' || ROUND(latitude_range_max, 6) as "Latitude Range",
  'Lng Range: ' || ROUND(longitude_range_min, 6) || ' to ' || ROUND(longitude_range_max, 6) as "Longitude Range",
  'Avg Lat Precision: ' || avg_lat_precision || ' decimals' as "Avg Lat Precision",
  'Avg Lng Precision: ' || avg_lng_precision || ' decimals' as "Avg Lng Precision",
  'Overall Quality: ' || overall_quality as "Data Quality"
FROM coordinate_stats
ORDER BY outlier_count DESC;

-- Write detailed audit to log file
DO $$
DECLARE
  log_file TEXT := '/tmp/coordinate_audit_' || TO_CHAR(NOW(), 'YYYYMMDD_HHISS') || '.log';
  output_lines TEXT[] := '{}';
  line TEXT;
BEGIN
  -- Append header
  output_lines := array_append(output_lines, 'KEDIS Coordinate Quality Audit');
  output_lines := array_append(output_lines, 'Generated: ' || TO_CHAR(NOW(), 'YYYY-MM-DD HH24:MI:SS'));
  output_lines := array_append(output_lines, 'Database: ' || CURRENT_DATABASE());
  output_lines := array_append(output_lines, '');
  
  -- Append detailed results
  FOR record IN SELECT * FROM coordinate_stats ORDER BY outlier_count DESC LOOP
    line := format(
      'Table: %s | Records: %s | Valid: %s (%s%%) | Invalid: %s (%s%%) | Outliers: %s (%s%%) | Lat: [%.6f, %.6f] | Lng: [%.6f, %.6f] | Lat Prec: %s | Lng Prec: %s | Quality: %s',
      record.table_name,
      record.total_records,
      record.valid_coordinates,
      ROUND((record.valid_coordinates * 100.0) / NULLIF(record.total_records, 0), 2),
      record.invalid_coordinates,
      ROUND((record.invalid_coordinates * 100.0) / NULLIF(record.total_records, 0), 2),
      record.outlier_count,
      ROUND((record.outlier_count * 100.0) / NULLIF(record.total_records, 0), 2),
      record.latitude_range_min,
      record.latitude_range_max,
      record.longitude_range_min,
      record.longitude_range_max,
      record.avg_lat_precision,
      record.avg_lng_precision,
      record.overall_quality
    );
    output_lines := array_append(output_lines, line);
  END LOOP;
  
  -- Write to file
  EXECUTE 'COPY (SELECT unnest(output_lines)) TO ' || quote_literal(log_file) || ' WITH (FORMAT text)';
  
  RAISE NOTICE 'Coordinate audit results written to: %', log_file;
END $$;