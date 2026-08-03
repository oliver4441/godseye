// Coordinate quality audit command for use in the development environment
#!/bin/bash
# Usage: ./coordinate_quality_audit.sh

echo "=== KEDIS Coordinate Quality Audit ==="
echo "Generated: $(date)"
echo ""

# Check if database is accessible
if ! command -v psql &> /dev/null; then
    echo "Error: PostgreSQL client not found. Please install postgresql-client."
    exit 1
fi

if [ -z "$DATABASE_URL" ]; then
    echo "Error: DATABASE_URL environment variable not set."
    echo "Please set DATABASE_URL before running this script."
    exit 1
fi

echo "Running coordinate quality audit..."
echo ""

# Create temporary database connection parameters
DB_URL="${DATABASE_URL}"

# Run the audit and capture output
psql "$DB_URL" << EOF
DO $$
DECLARE
    start_time TIMESTAMP := NOW();
    end_time TIMESTAMP;
    duration INTERVAL;
    output_lines TEXT[] := '{}';
    formatted_output TEXT;
BEGIN
    -- Set search path
    EXECUTE 'SET search_path TO public';
    
    -- Create temporary table for results
    CREATE TEMP TABLE coord_stats AS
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
    
    END;
    
    -- Execute and output results
    EXECUTE $$
    SELECT
        table_name || ' (' || total_records || ' records)' as "Table",
        'Valid: ' || valid_coordinates || ' (' || validity_percentage || '%)' as "Valid Coordinates",
        'Invalid: ' || invalid_coordinates || ' (' || invalid_percentage || '%)' as "Invalid Coordinates",
        'Outliers: ' || outlier_count || ' (' || outlier_percentage || '%)' as "Outlier Count",
        'Lat Range: ' || ROUND(latitude_range_min, 6) || ' to ' || ROUND(latitude_range_max, 6) as "Latitude Range",
        'Lng Range: ' || ROUND(longitude_range_min, 6) || ' to ' || ROUND(longitude_range_max, 6) as "Longitude Range",
        'Avg Lat Prec: ' || avg_lat_precision || ' decimals' as "Avg Lat Precision",
        'Avg Lng Prec: ' || avg_lng_precision || ' decimals' as "Avg Lng Precision",
        'Overall Quality: ' || overall_quality as "Data Quality"
    FROM coordinate_stats
    ORDER BY outlier_count DESC;
    $$;
    
    end_time := NOW();
    duration := end_time - start_time;
    
    RAISE NOTICE '=== Audit Complete ===';
    RAISE NOTICE 'Execution time: %s seconds',
        EXTRACT(EPOCH FROM duration);
END;
$$;
