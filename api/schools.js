// ponytail: single endpoint returns everything the dashboard needs.
// Split into /constituencies, /schools/:id when >1k schools.
import { neon } from '@neondatabase/serverless';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'DATABASE_URL not configured', docs: 'set in Vercel env vars' });
  const sql = neon(process.env.DATABASE_URL);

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
      facilities: s.facilities,
      capacity: {
        students: s.students,
        teachers: s.teachers,
        ratio: s.student_teacher_ratio + ':1'
      }
    }))
  };

  res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60');
  res.json(payload);
}
