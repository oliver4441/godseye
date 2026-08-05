// KEDIS — Tour System API
// ---------------------------------------------------------------------------
// Routes:
//   GET    /api/tours?page=<dashboard|school|inspections|field>  -> published tours + steps for a page
//   GET    /api/tours/:id                                        -> single tour (full, incl. steps)
//   POST   /api/tours               {title, description, page_target, steps[]}   (management)
//   PUT    /api/tours/:id           {title, description, page_target, status, steps[]} (management)
//   DELETE /api/tours/:id                                        (management)
//
// Writes require role=management; reads require any authenticated session.
// Steps are replaced wholesale on PUT (one payload, no orphan step rows).

import { neon } from '@neondatabase/serverless';
import { authenticate } from './auth-utils.js';

const PAGE_TARGETS = ['dashboard', 'school', 'inspections', 'field'];
const POSITIONS = ['top', 'bottom', 'left', 'right', 'center'];

function readBody(req) {
  return req.body || {};
}

function validateTour(payload) {
  const errors = [];
  const title = String(payload.title || '').trim();
  const description = String(payload.description || '').trim();
  const pageTarget = String(payload.page_target || '').trim();
  const steps = Array.isArray(payload.steps) ? payload.steps : [];

  if (!title || title.length > 200) errors.push('title: required, max 200 chars');
  if (description.length > 500) errors.push('description: max 500 chars');
  if (!PAGE_TARGETS.includes(pageTarget)) errors.push(`page_target: must be one of ${PAGE_TARGETS.join(', ')}`);
  if (steps.length === 0) errors.push('steps: at least one step required');
  if (steps.length > 30) errors.push('steps: max 30 steps');

  steps.forEach((s, i) => {
    const selector = String(s.selector || '').trim();
    const body = String(s.body || '').trim();
    const position = String(s.position || 'bottom').trim();
    const padding = Number(s.padding ?? 8);
    if (!selector || selector.length > 300) errors.push(`steps[${i}].selector: required, max 300 chars`);
    if (body.length > 500) errors.push(`steps[${i}].body: max 500 chars`);
    if (!POSITIONS.includes(position)) errors.push(`steps[${i}].position: must be one of ${POSITIONS.join(', ')}`);
    if (!Number.isFinite(padding) || padding < 0 || padding > 100) errors.push(`steps[${i}].padding: 0-100`);
  });

  return errors;
}

export default async function handler(req, res) {
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'DATABASE_URL not configured' });
  }

  const url = String(req.url || '');
  const pathname = url.split('?')[0];
  const method = (req.method || 'GET').toUpperCase();
  // /api/tours/:id — id is the last non-empty segment
  const segments = pathname.split('/').filter(Boolean);
  const id = segments.length >= 3 ? Number(segments[segments.length - 1]) : null;

  try {
    const sql = neon(process.env.DATABASE_URL);
    const session = await authenticate(req, sql);
    if (!session) return res.status(401).json({ error: 'Not authenticated' });
    const role = session.role;

    if (method === 'GET') {
      if (id) return getTour(req, res, sql, id);
      return listTours(req, res, sql);
    }
    if (method === 'POST') {
      if (role !== 'management') return res.status(403).json({ error: 'Management only' });
      return createTour(req, res, sql, session);
    }
    if (method === 'PUT') {
      if (role !== 'management') return res.status(403).json({ error: 'Management only' });
      if (!id) return res.status(400).json({ error: 'Missing tour id' });
      return updateTour(req, res, sql, id, session);
    }
    if (method === 'DELETE') {
      if (role !== 'management') return res.status(403).json({ error: 'Management only' });
      if (!id) return res.status(400).json({ error: 'Missing tour id' });
      return deleteTour(req, res, sql, id);
    }
    return res.status(405).json({ error: `Method ${method} not allowed` });
  } catch (err) {
    console.error('[tours] Error:', err);
    return res.status(500).json({ error: err.message });
  }
}

async function listTours(req, res, sql) {
  const page = String(req.query?.page || '').trim();
  const url = String(req.url || '');
  const qs = new URLSearchParams(url.split('?')[1] || '');
  const requestedPage = qs.get('page') || page;

  if (requestedPage && !PAGE_TARGETS.includes(requestedPage)) {
    return res.status(400).json({ error: `page must be one of ${PAGE_TARGETS.join(', ')}` });
  }

  // Player only ever needs published tours; builder lists everything via ?page=all
  if (requestedPage === 'all') {
    const rows = await sql.query(`
      SELECT t.id, t.title, t.description, t.page_target, t.status, t.created_by,
             t.created_at, t.updated_at,
             COALESCE(json_agg(
               json_build_object('id', s.id, 'step_order', s.step_order, 'selector', s.selector,
                                 'title', s.title, 'body', s.body, 'position', s.position, 'padding', s.padding)
               ORDER BY s.step_order
             ) FILTER (WHERE s.id IS NOT NULL), '[]') AS steps
      FROM tours t
      LEFT JOIN tour_steps s ON s.tour_id = t.id
      GROUP BY t.id
      ORDER BY t.updated_at DESC
    `);
    return res.status(200).json({ tours: rows });
  }

  const where = requestedPage ? 'WHERE t.status = $1 AND t.page_target = $2' : 'WHERE t.status = $1';
  const params = requestedPage ? ['published', requestedPage] : ['published'];
  const rows = await sql.query(`
    SELECT t.id, t.title, t.description, t.page_target, t.status, t.created_by,
           t.created_at, t.updated_at,
           COALESCE(json_agg(
             json_build_object('id', s.id, 'step_order', s.step_order, 'selector', s.selector,
                               'title', s.title, 'body', s.body, 'position', s.position, 'padding', s.padding)
             ORDER BY s.step_order
           ) FILTER (WHERE s.id IS NOT NULL), '[]') AS steps
    FROM tours t
    LEFT JOIN tour_steps s ON s.tour_id = t.id
    ${where}
    GROUP BY t.id
    ORDER BY t.created_at ASC
  `, params);

  return res.status(200).json({ tours: rows });
}

async function getTour(req, res, sql, id) {
  if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid tour id' });
  const rows = await sql.query(`
    SELECT t.id, t.title, t.description, t.page_target, t.status, t.created_by,
           t.created_at, t.updated_at,
           COALESCE(json_agg(
             json_build_object('id', s.id, 'step_order', s.step_order, 'selector', s.selector,
                               'title', s.title, 'body', s.body, 'position', s.position, 'padding', s.padding)
             ORDER BY s.step_order
           ) FILTER (WHERE s.id IS NOT NULL), '[]') AS steps
    FROM tours t
    LEFT JOIN tour_steps s ON s.tour_id = t.id
    WHERE t.id = $1
    GROUP BY t.id
  `, [id]);
  if (rows.length === 0) return res.status(404).json({ error: 'Tour not found' });
  return res.status(200).json({ tour: rows[0] });
}

async function createTour(req, res, sql, session) {
  const payload = readBody(req);
  const errors = validateTour(payload);
  if (errors.length) return res.status(400).json({ error: errors.join('; ') });

  const title = String(payload.title).trim();
  const description = String(payload.description || '').trim();
  const pageTarget = String(payload.page_target).trim();
  const status = payload.status === 'published' ? 'published' : 'draft';
  const steps = payload.steps;

  const created = await sql.query(
    'INSERT INTO tours (title, description, page_target, status, created_by) VALUES ($1,$2,$3,$4,$5) RETURNING id',
    [title, description, pageTarget, status, session.email || session.userId || 'admin']
  );
  const tourId = created[0].id;

  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    await sql.query(
      'INSERT INTO tour_steps (tour_id, step_order, selector, title, body, position, padding) VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [tourId, i + 1, String(s.selector).trim(), String(s.title || '').trim(), String(s.body || '').trim(),
       String(s.position || 'bottom').trim(), Number(s.padding ?? 8)]
    );
  }

  return res.status(201).json({ id: tourId, ok: true });
}

async function updateTour(req, res, sql, id, session) {
  if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid tour id' });
  const payload = readBody(req);
  const errors = validateTour(payload);
  if (errors.length) return res.status(400).json({ error: errors.join('; ') });

  const exists = await sql.query('SELECT id FROM tours WHERE id = $1', [id]);
  if (exists.length === 0) return res.status(404).json({ error: 'Tour not found' });

  const title = String(payload.title).trim();
  const description = String(payload.description || '').trim();
  const pageTarget = String(payload.page_target).trim();
  const status = payload.status === 'published' ? 'published' : 'draft';
  const steps = payload.steps;

  await sql.query(
    'UPDATE tours SET title=$1, description=$2, page_target=$3, status=$4, updated_at=now() WHERE id=$5',
    [title, description, pageTarget, status, id]
  );

  // Replace steps wholesale
  await sql.query('DELETE FROM tour_steps WHERE tour_id = $1', [id]);
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    await sql.query(
      'INSERT INTO tour_steps (tour_id, step_order, selector, title, body, position, padding) VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [id, i + 1, String(s.selector).trim(), String(s.title || '').trim(), String(s.body || '').trim(),
       String(s.position || 'bottom').trim(), Number(s.padding ?? 8)]
    );
  }

  return res.status(200).json({ id, ok: true });
}

async function deleteTour(req, res, sql, id) {
  if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid tour id' });
  const deleted = await sql.query('DELETE FROM tours WHERE id = $1 RETURNING id', [id]);
  if (deleted.length === 0) return res.status(404).json({ error: 'Tour not found' });
  return res.status(200).json({ ok: true, id });
}
