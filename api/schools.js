// KEDIS — Schools API
// GET  /api/schools  → full listing (dashboard payload)
// POST /api/schools  → create a new school

import { neon } from '@neondatabase/serverless';
import jwt from 'jsonwebtoken';
import { META } from './seed-meta.js';
import { SOURCE_MAP } from './seed-sources.js';

const JWT_SECRET = process.env.JWT_SECRET || 'kedis-dev-secret-change-in-production';
const COOKIE_NAME = 'kedis_token';

export default async function handler(req, res) {
  const sql = neon(process.env.DATABASE_URL);

  function getTokenFromCookies(req) {
    const cookies = (req.headers.cookie || '').split(';').map(c => c.trim());
    const tokenCookie = cookies.find(c => c.startsWith(COOKIE_NAME + '='));
    if (!tokenCookie) return null;
    return tokenCookie.split('=')[1];
  }

  function verifySession(req) {
    try {
      const token = getTokenFromCookies(req);
      if (!token) return null;
      const decoded = jwt.verify(token, JWT_SECRET);
      return decoded;
    } catch (e) {
      return null;
    }
  }

  // ── POST: Create a new school ─────────────────────────────
  if (req.method === 'POST') {
    try {
      const body = req.body || {};
      const { name, phase, constituencyId, lat, lng, address, contact, students, teachers } = body;

      // Verify user role — only management may create schools
      const decoded = verifySession(req);
      if (!decoded || decoded.role !== 'management') {
        return res.status(403).json({ error: 'Only management users may create schools' });
      }

      if (!name || !constituencyId || lat === undefined || lng === undefined) {
        return res.status(400).json({
          error: 'Required: name, constituencyId, lat, lng (phase, address, contact optional)'
        });
      }

      // Validate constituency exists
      const constCheck = await sql`SELECT id FROM constituencies WHERE id = ${constituencyId}`;
      if (constCheck.length === 0) {
        return res.status(400).json({ error: `Constituency "${constituencyId}" not found` });
      }

      // Insert school
      const result = await sql`
        INSERT INTO schools (name, phase, constituency_id, lat, lng, health, score, address, contact)
        VALUES (${name}, ${phase || 'ECDE'}, ${constituencyId}, ${parseFloat(lat)}, ${parseFloat(lng)}, 'warning', 50, ${address || ''}, ${contact || ''})
        RETURNING id
      `;
      const schoolId = result[0].id;

      // Insert capacity if provided
      if (students !== undefined || teachers !== undefined) {
        await sql`
          INSERT INTO capacity (school_id, students, teachers)
          VALUES (${schoolId}, ${parseInt(students) || 0}, ${parseInt(teachers) || 0})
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

  // ── GET: Full listing (unchanged) ─────────────────────────
  if (req.method !== 'GET') return res.status(405).end();

  try {
    const [constituencies, schools] = await Promise.all([
      sql`SELECT * FROM constituencies ORDER BY name`,
      sql`SELECT * FROM school_overview ORDER BY name`
    ]);

    const payload = {
      nationalBenchmarkRatio: 25,
      constituencies: constituencies.map(c => ({
        id: c.id,
        name: c.name,
        county: c.county,
        center: [c.center_lat, c.center_lng],
        bounds: [[c.bounds_sw_lat, c.bounds_sw_lng], [c.bounds_ne_lat, c.bounds_ne_lng]],
        schools: schools.filter(s => s.constituency_id === c.id).map(s => s.id)
      })),
      schools: schools.map(s => ({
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
