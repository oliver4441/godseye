// KEDIS — Spatial Orchestration API (PostGIS-first, pure-SQL fallback)
// ---------------------------------------------------------------------------
// VIA does NOT do GIS math itself. This endpoint is the orchestrator: VIA asks
// for a named spatial operation, and the API runs it against PostGIS when the
// extension is enabled, or a pure-SQL (haversine / bbox) equivalent when not.
//
// GET /api/spatial?op=<op>&…       (query params, like the other APIs)
// POST /api/spatial                (JSON body { op, … } — VIA-friendly)
//
// Ops:
//   probe                          → { postgis: bool, version, engines }
//   nearby_facilities              → health facilities within radius of a point or school
//   school_attachment_area         → schools/facilities/population inside a school's radius
//   find_underserved_areas         → schools far from the nearest school AND facility
//   lookup_admin_unit              → county / subcounty / ward for a lat/lng
//   list_admin_units               → subcounties (+ward counts) for filters
//   schools_by_admin_unit          → schools in a subcounty or ward (subcounty-level filtering)
//   school_land_area               → building footprint area near a school (Google Open Buildings)
//
// Auth: any authenticated session (field-agent / management). Spatial data is
// read-only reference data; the api_keys scopes list already reserves
// spatial:read, boundaries:read, demographics:read, buildings:read.

import { neon } from '@neondatabase/serverless';
import { authenticate } from './auth-utils.js';

const EARTH_R = 6371008.8; // metres, mean Earth radius

function num(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}
function clean(v, max = 200) {
  return String(v == null ? '' : v).trim().slice(0, max);
}

/* ── Pure-SQL spatial math (used when PostGIS is unavailable) ─────────────── */
function haversineM(lat1, lng1, lat2, lng2) {
  const dLat = (Number(lat2) - Number(lat1)) * Math.PI / 180;
  const dLng = (Number(lng2) - Number(lng1)) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(Number(lat1) * Math.PI / 180) * Math.cos(Number(lat2) * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_R * Math.asin(Math.sqrt(a));
}

function withinRadius(row, lat, lng, radiusM) {
  return haversineM(row.lat, row.lng, lat, lng) <= radiusM;
}

/* ── PostGIS availability probe (lazy — env is request-time on Workers) ──── */
const postgisCache = { checked: false, ok: false, version: null, lastCheck: 0 };
const POSTGIS_CHECK_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
async function postgisAvailable(sql) {
  const now = Date.now();
  if (postgisCache.checked && now - postgisCache.lastCheck < POSTGIS_CHECK_INTERVAL_MS) {
    return postgisCache;
  }
  
  try {
    const r = await sql`SELECT PostGIS_full_version() AS v`;
    postgisCache.ok = true;
    postgisCache.version = r[0]?.v || null;
    postgisCache.lastCheck = now;
  } catch (_) {
    postgisCache.ok = false;
    postgisCache.lastCheck = now;
  }
  postgisCache.checked = true;
  return postgisCache;
}

export default async function handler(req, res) {
  // Performance monitoring - track request start time
  const startTime = Date.now();
  
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'GET or POST only' });
  }
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'DATABASE_URL not configured' });
  }

  const session = await authenticate(req);
  if (!session) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  if (session.role !== 'field-agent' && session.role !== 'management') {
    return res.status(403).json({ error: 'Insufficient role for spatial queries' });
  }

  // Merge query params + JSON body into one arg bag (POST wins on conflicts).
  const args = { ...req.query };
  if (req.method === 'POST' && req.body && typeof req.body === 'object') {
    Object.assign(args, req.body);
  }
  const op = clean(args.op, 60);

  try {
    const sql = neon(process.env.DATABASE_URL);
    const pg = await postgisAvailable(sql);
    const engine = pg.ok ? 'postgis' : 'pure-sql';

    switch (op) {
      case 'probe':
        return res.json({ ok: true, postgis: pg.ok, version: pg.version, engine });

      case 'nearby_facilities': {
        let { lat, lng, school_id } = args;
        const radiusKm = Math.min(50, Math.max(0.1, num(args.radius_km, 5)));
        const type = clean(args.type, 60);
        const limit = Math.min(100, Math.max(1, num(args.limit, 25)));

        if (!Number.isFinite(Number(lat)) && school_id) {
          const s = await sql`SELECT lat, lng FROM schools WHERE id = ${parseInt(school_id)} LIMIT 1`;
          if (!s.length) return res.status(404).json({ error: 'School not found' });
          lat = s[0].lat; lng = s[0].lng;
        }
        lat = num(lat, NaN); lng = num(lng, NaN);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
          return res.status(400).json({ error: 'Provide lat/lng (or school_id) and radius_km' });
        }
        const radiusM = radiusKm * 1000;

        let rows;
        if (pg.ok) {
          rows = await sql`
            SELECT name, type, owner, status, subcounty, ward,
                   ST_Y(geom) AS lat, ST_X(geom) AS lng,
                   (ST_Distance(geom::geography, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography)) AS dist_m
            FROM health_facilities
            WHERE geom IS NOT NULL
              AND ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography, ${radiusM})
              ${type ? sql`AND (type ILIKE ${'%' + type + '%'} OR name ILIKE ${'%' + type + '%'})` : sql``}
            ORDER BY dist_m ASC
            LIMIT ${limit}
          `;
        } else {
          const all = await sql`SELECT name, type, owner, status, subcounty, ward, lat, lng FROM health_facilities`;
          rows = all
            .filter(f => withinRadius(f, lat, lng, radiusM))
            .filter(f => !type || (String(f.type || '').toLowerCase().includes(type.toLowerCase()) || String(f.name || '').toLowerCase().includes(type.toLowerCase())))
            .map(f => ({ ...f, dist_m: haversineM(f.lat, f.lng, lat, lng) }))
            .sort((a, b) => a.dist_m - b.dist_m)
            .slice(0, limit);
        }

        const facilities = rows.map(r => ({
          name: r.name, type: r.type || null, owner: r.owner || null, status: r.status || null,
          subcounty: r.subcounty || null, ward: r.ward || null,
          lat: num(r.lat, null), lng: num(r.lng, null),
          distanceKm: Number((num(r.dist_m, NaN) / 1000).toFixed(2)),
        }));
        return res.json({ ok: true, op, engine, lat, lng, radiusKm, count: facilities.length, facilities });
      }

      case 'school_attachment_area': {
        const schoolId = parseInt(args.school_id);
        if (!schoolId) return res.status(400).json({ error: 'Provide school_id' });
        const radiusKm = Math.min(50, Math.max(0.1, num(args.radius_km, 3)));
        const s = await sql`SELECT id, name, lat, lng, constituency_id FROM schools WHERE id = ${schoolId} LIMIT 1`;
        if (!s.length) return res.status(404).json({ error: 'School not found' });
        const school = s[0];
        const radiusM = radiusKm * 1000;

        let schoolsIn, facilitiesIn;
        if (pg.ok) {
          schoolsIn = await sql`
            SELECT s.id, s.name, s.phase, s.health, s.subcounty, s.ward,
                   (ST_Distance(s.geom::geography, ST_SetSRID(ST_MakePoint(${school.lng}, ${school.lat}), 4326)::geography)) AS dist_m
            FROM schools s
            WHERE s.geom IS NOT NULL AND s.id <> ${schoolId}
              AND ST_DWithin(s.geom::geography, ST_SetSRID(ST_MakePoint(${school.lng}, ${school.lat}), 4326)::geography, ${radiusM})
            ORDER BY dist_m ASC LIMIT 200
          `;
          facilitiesIn = await sql`
            SELECT name, type, owner, status,
                   (ST_Distance(geom::geography, ST_SetSRID(ST_MakePoint(${school.lng}, ${school.lat}), 4326)::geography)) AS dist_m
            FROM health_facilities
            WHERE geom IS NOT NULL
              AND ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint(${school.lng}, ${school.lat}), 4326)::geography, ${radiusM})
            ORDER BY dist_m ASC LIMIT 50
          `;
        } else {
          const allSchools = await sql`SELECT id, name, phase, health, subcounty, ward, lat, lng FROM schools`;
          const allFacs = await sql`SELECT name, type, owner, status, lat, lng FROM health_facilities`;
          schoolsIn = allSchools
            .filter(x => x.id !== schoolId && withinRadius(x, school.lat, school.lng, radiusM))
            .map(x => ({ ...x, dist_m: haversineM(x.lat, x.lng, school.lat, school.lng) }))
            .sort((a, b) => a.dist_m - b.dist_m).slice(0, 200);
          facilitiesIn = allFacs
            .filter(f => withinRadius(f, school.lat, school.lng, radiusM))
            .map(f => ({ ...f, dist_m: haversineM(f.lat, f.lng, school.lat, school.lng) }))
            .sort((a, b) => a.dist_m - b.dist_m).slice(0, 50);
        }

        // Population estimate for the attachment area (WorldPop cache). Wards are
        // rarely loaded, so fall back to the containing subcounty — most specific
        // unit wins ('ward' > 'subcounty' alphabetically → ORDER BY DESC).
        let population = null;
        try {
          const unit = await sql`
            SELECT id, admin_level FROM admin_units
            WHERE admin_level IN ('ward', 'subcounty')
              AND (${pg.ok ? sql`geom IS NOT NULL AND ST_Contains(geom, ST_SetSRID(ST_MakePoint(${school.lng}, ${school.lat}), 4326))` : sql`bounds_sw_lat IS NOT NULL AND bounds_sw_lat <= ${school.lat} AND bounds_ne_lat >= ${school.lat} AND bounds_sw_lng <= ${school.lng} AND bounds_ne_lng >= ${school.lng}`})
            ORDER BY admin_level DESC LIMIT 1
          `;
          if (unit.length) {
            const pop = await sql`
              SELECT population, density_km2, year FROM population_stats
              WHERE admin_unit_id = ${unit[0].id} ORDER BY year DESC LIMIT 1
            `;
            if (pop.length) population = { ward: unit[0].id, unit: unit[0].id, level: unit[0].admin_level, population: num(pop[0].population, null), densityKm2: num(pop[0].density_km2, null), year: pop[0].year }; // ward kept for backward compat
          }
        } catch (_) { /* population lookup is best-effort */ }

        const areaKm2 = Math.PI * radiusKm * radiusKm;
        return res.json({
          ok: true, op, engine,
          school: { id: school.id, name: school.name, lat: school.lat, lng: school.lng },
          radiusKm,
          areaKm2: Number(areaKm2.toFixed(2)),
          schoolsInside: schoolsIn.length,
          facilitiesInside: facilitiesIn.length,
          population,
          schools: schoolsIn.slice(0, 25).map(x => ({ id: x.id, name: x.name, phase: x.phase, health: x.health, subcounty: x.subcounty || null, ward: x.ward || null, distanceKm: Number((x.dist_m / 1000).toFixed(2)) })),
          facilities: facilitiesIn.slice(0, 20).map(f => ({ name: f.name, type: f.type || null, owner: f.owner || null, status: f.status || null, distanceKm: Number((f.dist_m / 1000).toFixed(2)) })),
        });
      }

      case 'find_underserved_areas': {
        const radiusKm = Math.min(20, Math.max(1, num(args.radius_km, 5)));
        const minSchoolDistKm = Math.min(20, Math.max(0.5, num(args.school_distance_km, 2)));
        const radiusM = radiusKm * 1000;

        let rows;
        if (pg.ok) {
          rows = await sql`
            SELECT s.id, s.name, s.phase, s.subcounty, s.ward, s.health, s.score,
                   ST_Y(s.geom) AS lat, ST_X(s.geom) AS lng,
                   (SELECT MIN(ST_Distance(s2.geom::geography, s.geom::geography))
                    FROM schools s2 WHERE s2.id <> s.id AND s2.geom IS NOT NULL
                      AND ST_DWithin(s2.geom::geography, s.geom::geography, ${radiusM})) AS nearest_school_m,
                   (SELECT MIN(ST_Distance(h.geom::geography, s.geom::geography))
                    FROM health_facilities h WHERE h.geom IS NOT NULL
                      AND ST_DWithin(h.geom::geography, s.geom::geography, ${radiusM})) AS nearest_facility_m
            FROM schools s
            WHERE s.geom IS NOT NULL
          `;
        } else {
          const allSchools = await sql`SELECT id, name, phase, subcounty, ward, health, score, lat, lng FROM schools`;
          const allFacs = await sql`SELECT lat, lng FROM health_facilities`;
          rows = allSchools.map(s => {
            let nearestSchoolM = Infinity;
            for (const o of allSchools) {
              if (o.id === s.id) continue;
              const d = haversineM(s.lat, s.lng, o.lat, o.lng);
              if (d < nearestSchoolM) nearestSchoolM = d;
            }
            let nearestFacilityM = Infinity;
            for (const f of allFacs) {
              const d = haversineM(s.lat, s.lng, f.lat, f.lng);
              if (d < nearestFacilityM) nearestFacilityM = d;
            }
            return { ...s, nearest_school_m: nearestSchoolM === Infinity ? null : nearestSchoolM, nearest_facility_m: nearestFacilityM === Infinity ? null : nearestFacilityM };
          });
        }

        // Underserved = far from the nearest school AND far from the nearest facility.
        const underserved = rows
          .map(r => ({
            id: r.id, name: r.name, phase: r.phase, subcounty: r.subcounty || null, ward: r.ward || null,
            health: r.health, score: num(r.score, null),
            lat: num(r.lat, null), lng: num(r.lng, null),
            nearestSchoolKm: r.nearest_school_m != null ? Number((r.nearest_school_m / 1000).toFixed(2)) : null,
            nearestFacilityKm: r.nearest_facility_m != null ? Number((r.nearest_facility_m / 1000).toFixed(2)) : null,
          }))
          .filter(r => (r.nearestSchoolKm == null || r.nearestSchoolKm >= minSchoolDistKm) && (r.nearestFacilityKm == null || r.nearestFacilityKm >= minSchoolDistKm))
          // NULL = no facility found within the search radius = the MOST underserved;
          // rank it above any measured distance (?? Infinity, not || 0).
          .sort((a, b) => (b.nearestFacilityKm ?? Infinity) - (a.nearestFacilityKm ?? Infinity))
          .slice(0, 50);

        // Subcounty roll-up for the map/filters
        const bySubcounty = {};
        for (const r of underserved) {
          const k = r.subcounty || 'Unknown';
          bySubcounty[k] = (bySubcounty[k] || 0) + 1;
        }
        return res.json({
          ok: true, op, engine,
          criteria: { minSchoolDistanceKm: minSchoolDistKm, searchRadiusKm: radiusKm },
          count: underserved.length,
          bySubcounty,
          schools: underserved,
        });
      }

      case 'lookup_admin_unit': {
        const lat = num(args.lat, NaN), lng = num(args.lng, NaN);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return res.status(400).json({ error: 'Provide lat and lng' });
        let rows;
        if (pg.ok) {
          rows = await sql`
            SELECT id, name, admin_level, parent_id, county
            FROM admin_units
            WHERE geom IS NOT NULL AND ST_Contains(geom, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326))
            ORDER BY admin_level DESC
          `;
        } else {
          rows = await sql`
            SELECT id, name, admin_level, parent_id, county
            FROM admin_units
            WHERE bounds_sw_lat IS NOT NULL
              AND bounds_sw_lat <= ${lat} AND bounds_ne_lat >= ${lat}
              AND bounds_sw_lng <= ${lng} AND bounds_ne_lng >= ${lng}
            ORDER BY admin_level DESC
          `;
        }
        const unit = rows[0] || null;
        const chain = [];
        if (unit) {
          const byId = new Map(rows.map(r => [r.id, r]));
          let cur = unit;
          while (cur) { chain.push({ id: cur.id, name: cur.name, level: cur.admin_level }); cur = byId.get(cur.parent_id); }
        }
        return res.json({ ok: true, op, engine, lat, lng, unit: unit ? { id: unit.id, name: unit.name, level: unit.admin_level, county: unit.county } : null, chain: chain.reverse() });
      }

      case 'list_admin_units': {
        const level = ['county', 'subcounty', 'ward'].includes(args.level) ? args.level : 'subcounty';
        const rows = await sql`
          SELECT au.id, au.name, au.admin_level, au.county,
                 (SELECT COUNT(*) FROM schools s WHERE ${level === 'ward' ? sql`s.ward = au.name` : sql`s.subcounty = au.name`}) AS schools
          FROM admin_units au
          WHERE au.admin_level = ${level}
          ORDER BY au.name
        `;
        return res.json({ ok: true, op, engine, level, units: rows.map(r => ({ id: r.id, name: r.name, county: r.county, schools: num(r.schools, 0) })) });
      }

      case 'schools_by_admin_unit': {
        const unit = clean(args.unit, 120);
        const level = args.level === 'ward' ? 'ward' : 'subcounty';
        if (!unit) return res.status(400).json({ error: 'Provide unit name' });
        const col = level === 'ward' ? sql`ward` : sql`subcounty`;
        const rows = await sql`
          SELECT id, name, phase, health, score, lat, lng, subcounty, ward, constituency_id
          FROM schools WHERE ${col} ILIKE ${unit}
          ORDER BY name LIMIT 1000
        `;
        return res.json({ ok: true, op, engine, level, unit, count: rows.length, schools: rows });
      }

      case 'school_land_area': {
        const schoolId = parseInt(args.school_id);
        if (!schoolId) return res.status(400).json({ error: 'Provide school_id' });
        const s = await sql`SELECT id, name, lat, lng FROM schools WHERE id = ${schoolId} LIMIT 1`;
        if (!s.length) return res.status(404).json({ error: 'School not found' });
        const school = s[0];

        let footprints = [];
        if (pg.ok) {
          // Own footprints (by school_id) plus any others within 150 m — but
          // never double-count other schools' land in this school's estimate.
          footprints = await sql`
            SELECT area_m2, ST_AsGeoJSON(geom) AS geojson
            FROM building_footprints
            WHERE school_id = ${schoolId}
               OR (geom IS NOT NULL AND school_id <> ${schoolId}
                   AND ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint(${school.lng}, ${school.lat}), 4326)::geography, 150))
            LIMIT 500
          `;
        } else {
          footprints = await sql`
            SELECT area_m2 FROM building_footprints
            WHERE school_id = ${schoolId}
            LIMIT 500
          `;
        }
        const totalM2 = footprints.reduce((a, f) => a + num(f.area_m2, 0), 0);
        return res.json({
          ok: true, op, engine,
          school: { id: school.id, name: school.name },
          buildings: footprints.length,
          builtUpM2: Number(totalM2.toFixed(0)),
          builtUpHectares: Number((totalM2 / 10000).toFixed(2)),
          note: footprints.length === 0 ? 'No building footprint data loaded yet — run the Google Open Buildings loader for this area.' : null,
        });
      }

      default:
        return res.status(400).json({ ok: false, error: `Unknown spatial op '${op}'`, ops: ['probe', 'nearby_facilities', 'school_attachment_area', 'find_underserved_areas', 'lookup_admin_unit', 'list_admin_units', 'schools_by_admin_unit', 'school_land_area'] });
    }
  } catch (err) {
    console.error('[spatial]', op, 'Error:', err.message);
    res.status(500).json({ error: err.message });
  } finally {
    // Performance monitoring - track request end time
    const duration = Date.now() - startTime;
    if (duration > 1000) {
      console.warn('[spatial]', op, 'Slow request detected:', duration, 'ms');
    }
    if (duration > 5000) {
      console.error('[spatial]', op, 'CRITICAL slow request:', duration, 'ms');
    }
  }
}
