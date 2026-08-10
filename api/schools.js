// KEDIS — Schools API
// GET  /api/schools  → full listing (dashboard payload)
// POST /api/schools  → create a new school

import { neon } from '@neondatabase/serverless';
import { authenticate } from './auth-utils.js';
import { META } from './seed-meta.js';
import { SOURCE_MAP } from './seed-sources.js';
import { deriveBoundsFromSchools } from './geo-bounds.js';

/* ── Deterministic de-overlap for colocated schools ──────────────────────
 * The census lists each compound's phases (ECDE / Primary / Secondary / …)
 * at identical coordinates, so ~650 schools stack on the same pin. This fans
 * exact-duplicate coordinates out into a small deterministic ring (~40–160 m)
 * so every school is individually selectable.
 *
 * - Deterministic: same input → same output (stable across requests/clients).
 * - Idempotent / self-healing: only schools that share EXACT coordinates are
 *   moved, so a database that is already cleaned (or re-seeded with the
 *   generator fix) is left untouched.
 * - Phase-aware: ECDE keeps the compound center, then Primary/Secondary/etc
 *   fan outward — mirrors the on-the-ground campus layout. */
const PHASE_ORDER = { ECDE: 0, Primary: 1, Secondary: 2, 'Adult Education': 3, College: 4, Polytechnic: 5, 'Non-Formal': 6 };
const RING = [[0,0],[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1],[2,0],[0,2],[-2,0],[0,-2]];
function deoverlapSchools(schools) {
  const groups = new Map();
  schools.forEach(s => {
    const key = Number(s.lat).toFixed(6) + ',' + Number(s.lng).toFixed(6);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(s);
  });
  groups.forEach(group => {
    if (group.length < 2) return;
    group.sort((a, b) => (PHASE_ORDER[a.phase] ?? 9) - (PHASE_ORDER[b.phase] ?? 9) || (Number(a.id) - Number(b.id)));
    const baseLat = Number(group[0].lat), baseLng = Number(group[0].lng);
    group.forEach((s, i) => {
      if (i === 0) return; // ECDE / first phase keeps the true compound center
      const [dx, dy] = RING[i % RING.length];
      const ring = Math.floor(i / RING.length);
      const scale = 0.0004 * (ring + 1); // ≈ 44 m per ring step at Kericho's latitude
      s.lat = Number((baseLat + dy * scale).toFixed(6));
      s.lng = Number((baseLng + dx * scale).toFixed(6));
    });
  });
  return schools;
}

export default async function handler(req, res) {
  const sql = neon(process.env.DATABASE_URL);

  // ── POST: Create a new school ─────────────────────────────
  if (req.method === 'POST') {
    try {
      const body = req.body || {};
      const { name, phase, constituencyId, lat, lng, address, contact, students, teachers } = body;

      // Verify principal — only management may create schools (JWT or API key)
      const principal = await authenticate(req, sql);
      if (!principal || principal.role !== 'management') {
        return res.status(403).json({ error: 'Only management users may create schools' });
      }

      if (!name || !constituencyId || lat === undefined || lng === undefined) {
        return res.status(400).json({
          error: 'Required: name, constituencyId, lat, lng (phase, address, contact optional)'
        });
      }

      // Field validation: coordinates must be finite and in range; names/ids
      // length-capped; enrollments sane non-negative integers.
      const latN = Number(lat), lngN = Number(lng);
      if (!Number.isFinite(latN) || latN < -90 || latN > 90 ||
          !Number.isFinite(lngN) || lngN < -180 || lngN > 180) {
        return res.status(400).json({ error: 'lat must be in [-90, 90] and lng in [-180, 180]' });
      }
      if (String(name).length > 200) {
        return res.status(400).json({ error: 'name too long (max 200 characters)' });
      }
      if (String(constituencyId).length > 50) {
        return res.status(400).json({ error: 'constituencyId too long (max 50 characters)' });
      }
      const studentsN = students === undefined ? undefined : parseInt(students, 10);
      const teachersN = teachers === undefined ? undefined : parseInt(teachers, 10);
      for (const [label, v] of [['students', studentsN], ['teachers', teachersN]]) {
        if (v !== undefined && (!Number.isInteger(v) || v < 0 || v > 1000000)) {
          return res.status(400).json({ error: `${label} must be a non-negative integer (max 1000000)` });
        }
      }

      // Validate constituency exists
      const constCheck = await sql`SELECT id FROM constituencies WHERE id = ${constituencyId}`;
      if (constCheck.length === 0) {
        return res.status(400).json({ error: `Constituency "${constituencyId}" not found` });
      }

      // Insert school
      const result = await sql`
        INSERT INTO schools (name, phase, constituency_id, lat, lng, health, score, address, contact)
        VALUES (${String(name).slice(0, 200)}, ${String(phase || 'ECDE').slice(0, 60)}, ${constituencyId}, ${latN}, ${lngN}, 'warning', 50, ${String(address || '').slice(0, 500)}, ${String(contact || '').slice(0, 200)})
        RETURNING id
      `;
      const schoolId = result[0].id;

      // Insert capacity if provided
      if (studentsN !== undefined || teachersN !== undefined) {
        await sql`
          INSERT INTO capacity (school_id, students, teachers)
          VALUES (${schoolId}, ${studentsN || 0}, ${teachersN || 0})
        `;
      }

      // Return the new school
      const newSchool = await sql`SELECT * FROM school_overview WHERE id = ${schoolId}`;
      const s = newSchool[0];

      res.status(201).json({
        status: 'ok',
        school: {
          id: s.id,
          name: s.name,
          phase: s.phase,
          constituency: s.constituency_id,
          lat: s.lat,
          lng: s.lng,
          health: s.health,
          score: s.score,
          address: s.address,
          contact: s.contact,
          facilities: s.facilities,
          capacity: {
            students: s.students,
            teachers: s.teachers,
            ratio: s.student_teacher_ratio + ':1'
          }
        }
      });
    } catch (err) {
      console.error('[schools POST] Error:', err);
      res.status(500).json({ error: err.message });
    }
    return;
  }

  // ── GET: Dashboard payload ────────────────────────────────
  // Query params:
  //   ?view=map   → lightweight payload (map-only fields; skips facilities/photos/contact)
  //   ?constituency=<id> → limit to one constituency
  //   ?health=good|warning|critical → limit to one health status
  //   ?bbox=swLat,swLng,neLat,neLng → spatial cull to a bounding box
  //   ?limit=N    → cap the number of schools returned
  if (req.method !== 'GET') return res.status(405).end();

  try {
    const view = String(req.query.view || '').toLowerCase();
    const mapView = view === 'map';
    const where = [];
    const params = [];
    if (req.query.constituency) {
      params.push(String(req.query.constituency));
      where.push(`constituency_id = $${params.length}`);
    }
    if (req.query.health && ['good','warning','critical'].includes(String(req.query.health).toLowerCase())) {
      params.push(String(req.query.health).toLowerCase());
      where.push(`health = $${params.length}`);
    }
    const bbox = String(req.query.bbox || '').split(',').map(Number);
    if (bbox.length === 4 && bbox.every(Number.isFinite)) {
      const [swLat, swLng, neLat, neLng] = bbox;
      params.push(swLat, swLng, neLat, neLng);
      where.push(`lat BETWEEN $${params.length - 3} AND $${params.length - 1} AND lng BETWEEN $${params.length - 2} AND $${params.length}`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const limit = Math.max(1, Math.min(5000, parseInt(req.query.limit, 10) || 5000));

    const [constituencies, schools] = await Promise.all([
      sql`SELECT * FROM constituencies ORDER BY name`,
      mapView
        ? sql.query(`
            SELECT s.id, s.name, s.phase, s.constituency_id, s.lat, s.lng, s.health, s.score,
                   COALESCE(cap.students, 0) AS students, COALESCE(cap.teachers, 0) AS teachers,
                   CASE WHEN cap.teachers > 0 THEN ROUND(cap.students::DECIMAL / cap.teachers) ELSE 0 END AS student_teacher_ratio
            FROM schools s
            LEFT JOIN capacity cap ON cap.school_id = s.id
            ${whereSql} ORDER BY s.name LIMIT ${limit}`, params)
        : sql.query(`
            SELECT * FROM school_overview
            ${whereSql} ORDER BY name LIMIT ${limit}`, params)
    ]);

    // Location cleanup: fan out same-compound phases so every pin is selectable.
    deoverlapSchools(schools);

    const constituencyName = new Map(constituencies.map(c => [c.id, c.name]));

    // Derive each constituency's bounds/center from its ACTUAL school coords so
    // every school renders inside its drawn polygon + fitBounds (stored DB boxes
    // are too tight; 60% of schools used to sit outside their own region).
    const constituencySchools = constituencies.map(c => ({
      ...c,
      _derivedFull: deriveBoundsFromSchools(schools.filter(s => s.constituency_id === c.id), [
        [c.bounds_sw_lat, c.bounds_sw_lng], [c.bounds_ne_lat, c.bounds_ne_lng],
      ]),
    }));

    const payload = {
      nationalBenchmarkRatio: 25,
      constituencies: constituencySchools.map(c => {
        const der = c._derivedFull;
        const derivedBounds = der.hasDerived ? [
          [Number(der.sw[0].toFixed(5)), Number(der.sw[1].toFixed(5))],
          [Number(der.ne[0].toFixed(5)), Number(der.ne[1].toFixed(5))],
        ] : der.bounds;
        const derivedCenter = der.hasDerived ? der.center : [c.center_lat, c.center_lng];
        return {
          id: c.id,
          name: c.name,
          county: c.county,
          center: derivedCenter,
          bounds: derivedBounds,
          labelLat: c.center_lat,
          labelLng: c.center_lng,
          schools: schools.filter(s => s.constituency_id === c.id).map(s => s.id),
        };
      }),
      schools: mapView
        ? schools.map(s => ({
            id: s.id,
            name: s.name,
            phase: s.phase,
            constituency: s.constituency_id,
            constituencyName: constituencyName.get(s.constituency_id) || s.constituency_id,
            lat: s.lat,
            lng: s.lng,
            health: s.health,
            score: s.score,
            capacity: {
              students: s.students,
              teachers: s.teachers,
              ratio: s.student_teacher_ratio + ':1'
            }
          }))
        : schools.map(s => ({
            id: s.id,
            name: s.name,
            phase: s.phase,
            constituency: s.constituency_id,
            lat: s.lat,
            lng: s.lng,
            health: s.health,
            score: s.score,
            address: s.address,
            contact: s.contact,
            photos: s.photos || '',
            source: SOURCE_MAP[String(s.id)] || (s.id > (META?.totalSchools || 1608) ? 'Newly Added' : 'Census 2010'),
            facilities: s.facilities,
            capacity: {
              students: s.students,
              teachers: s.teachers,
              ratio: s.student_teacher_ratio + ':1'
            }
          }))
    };

    const fetchedAt = new Date().toISOString();
    payload.fetchedAt = fetchedAt;
    // Data vintage — base census year, merged sources, last refresh (from seed-meta.js)
    payload.vintage = META || null;

    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60');
    res.setHeader('X-Fetched-At', fetchedAt);
    res.json(payload);
  } catch (err) {
    console.error('[schools GET] Error:', err);
    res.status(500).json({ error: err.message });
  }
}
