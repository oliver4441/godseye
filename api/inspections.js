// KEDIS — Inspections API
// GET /api/inspections?schoolId=&status=&all=1&limit=
// Returns real inspection records from inspection_log (joined with school data)
// plus derived KPIs (total/completed/pending/overdue/pass-rate).
// Accessible to field-agent (own + all planned) and management (all).

import { neon } from '@neondatabase/serverless';
import { authenticate } from './auth-utils.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'GET only' });
  }
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'DATABASE_URL not configured' });
  }

  try {
    const sql = neon(process.env.DATABASE_URL);
    const session = await authenticate(req, sql);
    if (!session) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    if (session.role !== 'field-agent' && session.role !== 'management') {
      return res.status(403).json({ error: 'Insufficient role to view inspections' });
    }

    const loginUserId = session.userId != null ? Number(session.userId) : null;
    const role = session.role;

    // inspection_log is created lazily by assessment.js; vanish gracefully if the
    // database is fresh (no inspections yet) rather than 500ing.
    try {
      await sql`SELECT 1 FROM inspection_log LIMIT 0`;
    } catch (err) {
      if (/does not exist/.test(String(err?.message))) {
        return res.json({ inspections: [], stats: emptyStats() });
      }
      throw err;
    }

    const wheres = [];
    const params = [];
    if (req.query.schoolId) {
      params.push(parseInt(req.query.schoolId));
      wheres.push(`l.school_id = $${params.length}`);
    }
    if (req.query.status) {
      params.push(String(req.query.status).toLowerCase());
      wheres.push(`l.status = $${params.length}`);
    }
    // Field agents see inspections they planned/attached to, plus all planned work.
    // Management optionally requests all (`all=1`) — default is also all for them.
    const userScope =
      role === 'management' || req.query.all === '1'
        ? ''
        : ` AND (l.user_id = $${params.length + 1} OR l.user_id IS NULL)`;
    params.push(loginUserId);
    const whereSql = (wheres.length ? ' WHERE ' + wheres.join(' AND ') : ' WHERE 1=1') + userScope;

    const limit = Math.max(1, Math.min(2000, parseInt(req.query.limit, 10) || 500));

    const rows = await sql`
      SELECT
        l.id, l.school_id, l.user_id, l.submitted_by, l.status, l.inspection_type,
        l.result, l.submitted_at, l.scheduled_at, l.captured_at, l.lat, l.lng,
        l.score, l.health,
        s.name AS school_name, s.constituency_id,
        c.name AS constituency_name
      FROM inspection_log l
      JOIN schools s ON s.id = l.school_id
      LEFT JOIN constituencies c ON c.id = s.constituency_id
      ${sql.unsafe(whereSql)}
      ORDER BY COALESCE(l.scheduled_at, l.submitted_at) DESC
      LIMIT ${limit}
    `;

    const inspections = rows.map(r => ({
      id: r.id,
      schoolId: r.school_id,
      schoolName: r.school_name,
      constituencyId: r.constituency_id,
      constituency: r.constituency_name,
      inspector: r.submitted_by,
      userId: r.user_id,
      date: (r.captured_at || r.submitted_at || r.scheduled_at || '').toString().slice(0, 10),
      submittedAt: r.submitted_at,
      scheduledAt: r.scheduled_at,
      status: r.status,
      type: r.inspection_type,
      result: r.result,
      score: r.score,
      health: r.health,
      gps: { lat: r.lat, lng: r.lng },
    }));

    // Overdue = planned/in-progress whose scheduled date has passed (not captured).
    const nowMs = Date.now();
    const stats = { total: inspections.length, completed: 0, pending: 0, scheduled: 0, overdue: 0, passRate: 0 };
    let passed = 0, performed = 0;
    inspections.forEach(i => {
      if (i.status === 'completed') {
        stats.completed++;
        performed++;
        if (i.result === 'pass') passed++;
      } else if (i.status === 'planned' || i.status === 'in_progress') {
        stats.pending++;
        const due = i.scheduledAt ? new Date(i.scheduledAt).getTime() : NaN;
        if (Number.isFinite(due) && due < nowMs) stats.overdue++;
      } else if (i.status === 'rescheduled') {
        stats.scheduled++;
      }
    });
    if (performed > 0) stats.passRate = Math.round((passed / performed) * 100);

    res.json({ inspections, stats });
  } catch (err) {
    console.error('[inspections] Error:', err);
    res.status(500).json({ error: err.message });
  }
}

function emptyStats() {
  return { total: 0, completed: 0, pending: 0, scheduled: 0, overdue: 0, passRate: 0 };
}