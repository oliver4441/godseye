// Simple health check endpoint for KEDIS
// GET /api/health

import { neon } from '@neondatabase/serverless';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });

  const started = Date.now();
  const payload = { status: 'ok', timestamp: new Date().toISOString() };

  // Try a lightweight DB check if DATABASE_URL is configured
  try {
    if (process.env.DATABASE_URL) {
      const sql = neon(process.env.DATABASE_URL);
      // Run an inexpensive query
      await sql`SELECT 1`;
      payload.db = { ok: true };
    } else {
      payload.db = { ok: false, reason: 'no DATABASE_URL' };
    }
  } catch (err) {
    payload.db = { ok: false, reason: 'db_error' };
  }

  payload.uptimeMs = Date.now() - started;
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.json(payload);
}
