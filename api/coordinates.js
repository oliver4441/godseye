// KEDIS — Coordinate workspace API
// ---------------------------------------------------------------------------
// Routes (management role for transitions/publish; field-agents can view +
// submit drafts):
//   GET    /api/coordinates/quality                  -> coordinate health summary
//   GET    /api/coordinates/batch?type=all           -> batch validation findings
//   GET    /api/coordinates/latest                   -> latest published coord per school
//   GET    /api/coordinates/changes?schoolId=&status=&pending=1&limit=
//   GET    /api/coordinates/history?schoolId=&limit=
//   POST   /api/coordinates/draft      {schoolId,newLat,newLng,source,confidence,reason}
//   POST   /api/coordinates/transition {changeId,status,reason}
//   POST   /api/coordinates/publish    {changeId,reason}
//
// Every write goes through coordinate_changes + the transition/publish
// functions, so the immutable audit log is guaranteed complete.

import { neon } from '@neondatabase/serverless';
import { authenticate } from './auth-utils.js';

const KERICHO_BOX = { lat: [-0.70, -0.08], lng: [34.95, 35.70] };

function readBody(req) {
  return req.body || {};
}

export default async function handler(req, res) {
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'DATABASE_URL not configured' });
  }

  const url = String(req.url || '');
  const action = url.split('?')[0].split('/').filter(Boolean).pop() || '';

  try {
    const sql = neon(process.env.DATABASE_URL);
    const session = await authenticate(req, sql);
    if (!session) return res.status(401).json({ error: 'Not authenticated' });
    const role = session.role;

    switch (action) {
      case 'quality':     return qualityHandler(req, res, sql, role);
      case 'batch':       return batchHandler(req, res, sql, role);
      case 'latest':      return latestHandler(req, res, sql, role);
      case 'history':     return historyHandler(req, res, sql, role);
      case 'changes':     return changesHandler(req, res, sql, role);
      case 'draft':       return draftHandler(req, res, sql, session);
      case 'transition':  return transitionHandler(req, res, sql, role, session);
      case 'publish':     return publishHandler(req, res, sql, role, session);
      default:
        return res.status(404).json({ error: `Unknown coordinate action: '${action}'` });
    }
  } catch (err) {
    console.error('[coordinates] Error:', err);
    return res.status(500).json({ error: err.message });
  }
}

async function qualityHandler(req, res, sql, role) {
  if (role !== 'management' && role !== 'field-agent') {
    return res.status(403).json({ error: 'Insufficient role' });
  }
  const rows = await sql`
    SELECT
      CASE
        WHEN lat IS NULL OR lng IS NULL THEN 'missing'
        WHEN lat < ${KERICHO_BOX.lat[0]} OR lat > ${KERICHO_BOX.lat[1]}
          OR lng < ${KERICHO_BOX.lng[0]} OR lng > ${KERICHO_BOX.lng[1]} THEN 'out-of-range'
        ELSE 'ok'
      END AS verdict,
      count(*)::int AS n
    FROM schools
    GROUP BY verdict
  `;
  const total = rows.reduce((a, r) => a + Number(r.n), 0);
  const latestCount = await sql`
    SELECT count(*)::int AS n FROM coordinate_changes WHERE status='published'`;
  return res.json({ checked: total, distributions: rows, publishedChanges: latestCount[0]?.n || 0 });
}

async function batchHandler(req, res, sql, role) {
  if (role !== 'management') return res.status(403).json({ error: 'Management only' });
  const type = String(req.query.type || 'all').split(',');
  const out = {};

  if (type.includes('all') || type.includes('duplicates')) {
    out.duplicates = await sql`
      SELECT id AS school_id, name, lat, lng FROM schools s
      WHERE EXISTS (
        SELECT 1 FROM schools s2
        WHERE s2.id <> s.id AND abs(s2.lat - s.lat) < 0.00005 AND abs(s2.lng - s.lng) < 0.00005)
      LIMIT 200`;
  }
  if (type.includes('all') || type.includes('out-of-county')) {
    out.outOfCounty = await sql`
      SELECT id AS school_id, name, lat, lng FROM schools
      WHERE lat IS NULL OR lng IS NULL
         OR lat < ${KERICHO_BOX.lat[0]} OR lat > ${KERICHO_BOX.lat[1]}
         OR lng < ${KERICHO_BOX.lng[0]} OR lng > ${KERICHO_BOX.lng[1]}
      LIMIT 200`;
  }
  if (type.includes('all') || type.includes('low-confidence')) {
    out.lowConfidence = await sql`
      SELECT cc.school_id, s.name, cc.new_lat AS lat, cc.new_lng AS lng, cc.confidence
      FROM coordinate_changes cc JOIN schools s ON s.id = cc.school_id
      WHERE cc.status='published' AND cc.confidence IS NOT NULL AND cc.confidence < 0.5
      LIMIT 200`;
  }
  Object.keys(out).forEach(k => out[k].forEach(r => delete r.id));
  return res.json(out);
}

async function latestHandler(req, res, sql, role) {
  if (role !== 'management' && role !== 'field-agent') {
    return res.status(403).json({ error: 'Insufficient role' });
  }
  const rows = await sql`
    SELECT cc.school_id, s.name, cc.new_lat AS lat, cc.new_lng AS lng,
           cc.status, cc.updated_at, cc.source, cc.confidence
    FROM coordinate_changes cc JOIN schools s ON s.id = cc.school_id
    WHERE (cc.school_id, cc.seq) IN (
        SELECT school_id, max(seq) FROM coordinate_changes GROUP BY school_id)
      AND cc.status = 'published'`;
  return res.json({ schools: rows, count: rows.length });
}

async function historyHandler(req, res, sql, role) {
  if (role !== 'management' && role !== 'field-agent') {
    return res.status(403).json({ error: 'Insufficient role' });
  }
  const schoolId = parseInt(req.query.schoolId, 10);
  if (!schoolId) return res.status(400).json({ error: 'schoolId required' });
  const limit = Math.max(1, Math.min(500, parseInt(req.query.limit, 10) || 50));
  const rows = await sql`
    SELECT ca.id, ca.action, ca.prev_lat, ca.prev_lng, ca.new_lat, ca.new_lng,
           ca.distance_moved_m, ca.reason, ca.user_email, ca.created_at
    FROM coordinate_audit ca
    WHERE ca.school_id = ${schoolId}
    ORDER BY ca.created_at DESC
    LIMIT ${limit}`;
  return res.json({ schoolId, count: rows.length, events: rows });
}

async function changesHandler(req, res, sql, role) {
  const conds = [];
  if (req.query.status) {
    const s = String(req.query.status);
    if (!['draft', 'review', 'approved', 'rejected', 'withdrawn', 'published'].includes(s)) {
      return res.status(400).json({ error: 'Invalid status filter' });
    }
    conds.push(`cc.status = '${s}'`);
  }
  if (req.query.schoolId) {
    const sid = parseInt(req.query.schoolId, 10);
    if (!Number.isInteger(sid)) return res.status(400).json({ error: 'Invalid schoolId' });
    conds.push(`cc.school_id = ${sid}`);
  }
  if (req.query.pending === '1') {
    conds.push(`cc.status IN ('draft','review','approved')`);
  }
  const whereSql = conds.length ? ' WHERE ' + conds.join(' AND ') : '';
  const limit = Math.max(1, Math.min(500, parseInt(req.query.limit, 10) || 100));
  const rows = await sql`
    SELECT cc.id, cc.school_id, s.name AS school_name, cc.seq, cc.status,
           cc.prev_lat, cc.prev_lng, cc.new_lat, cc.new_lng, cc.distance_moved_m,
           cc.source, cc.confidence, cc.reason, cc.requested_by, cc.reviewed_by,
           cc.approved_by, cc.published_by, cc.created_at, cc.updated_at
    FROM coordinate_changes cc
    JOIN schools s ON s.id = cc.school_id
    ${sql.unsafe(whereSql)}
    ORDER BY cc.updated_at DESC
    LIMIT ${limit}`;
  return res.json({ changes: rows, count: rows.length });
}

async function draftHandler(req, res, sql, session) {
  const role = session.role;
  if (role !== 'management' && role !== 'field-agent') {
    return res.status(403).json({ error: 'Insufficient role' });
  }
  const b = readBody(req);
  const schoolId = parseInt(b.schoolId, 10);
  const newLat = Number(b.newLat);
  const newLng = Number(b.newLng);
  if (!schoolId || !Number.isFinite(newLat) || !Number.isFinite(newLng)) {
    return res.status(400).json({ error: 'schoolId, newLat and newLng are required' });
  }
  const userEmail = session.email || session.name || 'unknown';
  const reason = String(b.reason || '').slice(0, 500);
  const source = String(b.source || 'manual').slice(0, 20);
  const confidence = Number.isFinite(Number(b.confidence)) ? Number(b.confidence) : null;

  // current live coordinate (published change, else schools.lat/lng) = prev
  const cur = await sql`
    SELECT COALESCE(
      (SELECT new_lat FROM coordinate_changes WHERE school_id=${schoolId} AND status='published'
        ORDER BY seq DESC LIMIT 1), s.lat) AS lat,
           COALESCE(
      (SELECT new_lng FROM coordinate_changes WHERE school_id=${schoolId} AND status='published'
        ORDER BY seq DESC LIMIT 1), s.lng) AS lng
    FROM schools s WHERE s.id=${schoolId}`;
  const prevLat = cur.length ? Number(cur[0].lat) : null;
  const prevLng = cur.length ? Number(cur[0].lng) : null;

  const ins = await sql`
    INSERT INTO coordinate_changes
      (school_id, seq, status, prev_lat, prev_lng, new_lat, new_lng,
       distance_moved_m, source, confidence, reason, requested_by)
    VALUES (
      ${schoolId},
      (SELECT COALESCE(max(seq),0)+1 FROM coordinate_changes WHERE school_id=${schoolId}),
      'draft', ${prevLat}, ${prevLng}, ${newLat}, ${newLng},
      coord_distance_m(${prevLat},${prevLng},${newLat},${newLng}),
      ${source}, ${confidence}, ${reason}, ${userEmail})
    RETURNING *`;
  return res.status(201).json({ change: ins[0] });
}

async function transitionHandler(req, res, sql, role, session) {
  if (role !== 'management') return res.status(403).json({ error: 'Management only' });
  const b = readBody(req);
  const changeId = parseInt(b.changeId, 10);
  const status = String(b.status || '');
  if (!changeId || !['review', 'approved', 'rejected', 'withdrawn'].includes(status)) {
    return res.status(400).json({ error: 'changeId and a valid status (review|approved|rejected|withdrawn) required' });
  }
  const userEmail = session.email || session.name || 'unknown';
  const reason = String(b.reason || '').slice(0, 500);
  const rows = await sql`
    SELECT * FROM transition_coordinate_change(${changeId}, ${status}, ${userEmail}, ${reason || null})`;
  return res.json({ change: rows[0] });
}

async function publishHandler(req, res, sql, role, session) {
  if (role !== 'management') return res.status(403).json({ error: 'Management only' });
  const b = readBody(req);
  const changeId = parseInt(b.changeId, 10);
  if (!changeId) return res.status(400).json({ error: 'changeId required' });
  const userEmail = session.email || session.name || 'unknown';
  const reason = String(b.reason || '').slice(0, 500);
  const rows = await sql`
    SELECT * FROM publish_coordinate_change(${changeId}, ${userEmail}, ${reason || null})`;
  return res.json({ change: rows[0] });
}