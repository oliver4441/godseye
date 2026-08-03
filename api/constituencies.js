// KEDIS — Constituencies GeoJSON API
// GET /api/constituencies/geo → GeoJSON FeatureCollection with constituency boundaries
// GET /api/constituencies      → Same as existing but with polygon data

import { neon } from '@neondatabase/serverless';
import { deriveBoundsFromSchools } from './geo-bounds.js';

/* ── Generate approximate polygon from bounds ──────────────────────────── */
function generatePolygonFromBounds(bounds) {
  const [[swLat, swLng], [neLat, neLng]] = bounds;
  const midLat = (swLat + neLat) / 2;
  const midLng = (swLng + neLng) / 2;
  const j = 0.003; // ~300m perturbation for organic shape
  return [
    [swLat, midLng],
    [swLat + j, neLng - j],
    [midLat + j, neLng],
    [neLat - j, neLng - j],
    [neLat, midLng],
    [neLat - j, swLng + j],
    [midLat - j, swLng],
    [swLat + j, swLng + j],
  ];
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'GET only' });
  }

  try {
    const sql = neon(process.env.DATABASE_URL);

    const [constituencies, schools] = await Promise.all([
      sql`SELECT * FROM constituencies ORDER BY name`,
      sql`SELECT * FROM school_overview ORDER BY name`
    ]);

    const features = constituencies.map(c => {
      const cSchools = schools.filter(s => s.constituency_id === c.id);
      const storedBounds = [[c.bounds_sw_lat, c.bounds_sw_lng], [c.bounds_ne_lat, c.bounds_ne_lng]];
      const derived = deriveBoundsFromSchools(cSchools, storedBounds);
      const bounds = derived.sw ? [
        [Number(derived.sw[0].toFixed(5)), Number(derived.sw[1].toFixed(5))],
        [Number(derived.ne[0].toFixed(5)), Number(derived.ne[1].toFixed(5))],
      ] : derived.bounds;
      const center = derived.sw ? derived.center : [c.center_lat, c.center_lng];
      const polygon = generatePolygonFromBounds(bounds);

      // Compute stats
      const total = cSchools.length;
      const good = cSchools.filter(s => s.health === 'good').length;
      const warn = cSchools.filter(s => s.health === 'warning').length;
      const crit = cSchools.filter(s => s.health === 'critical').length;
      const avgScore = total > 0 ? Math.round(cSchools.reduce((a, s) => a + (s.score || 0), 0) / total) : 0;
      const students = cSchools.reduce((a, s) => a + (s.students || 0), 0);
      const teachers = cSchools.reduce((a, s) => a + (s.teachers || 0), 0);
      const ratio = teachers > 0 ? Math.round(students / teachers) : 0;

      return {
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [[...polygon, polygon[0]]], // Close the ring
        },
        properties: {
          id: c.id,
          name: c.name,
          county: c.county,
          center,
          bounds,
          labelLat: c.center_lat,
          labelLng: c.center_lng,
          schools: cSchools.map(s => s.id),
          stats: { total, good, warn, crit, avgScore, students, teachers, ratio },
        },
      };
    });

    const geojson = {
      type: 'FeatureCollection',
      features,
      metadata: {
        generated: new Date().toISOString(),
        source: 'KEDIS — Kericho County Ministry of Education',
        totalSchools: schools.length,
        totalConstituencies: constituencies.length,
      },
    };

    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
    res.setHeader('Content-Type', 'application/geo+json');
    res.json(geojson);
  } catch (err) {
    console.error('[constituencies/geo] Error:', err);
    res.status(500).json({ error: err.message });
  }
}
