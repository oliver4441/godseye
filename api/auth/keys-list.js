// KEDIS API Keys List View
// GET /api/auth/keys/list - returns keys for UI display (excluded sensitive data)

import { neon } from '@neondatabase/serverless';
import { verifySession } from '../auth-utils.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'GET only' });
  }
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'DATABASE_URL not configured' });
  }

  const session = await verifySession(req);
  if (!session) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  if (session.role !== 'management') {
    return res.status(403).json({ error: 'Management access required' });
  }

  try {
    const sql = neon(process.env.DATABASE_URL);

    const rows = await sql`
      SELECT id, name, prefix, role, scopes, created_by, created_at, last_used_at, expires_at, enabled, revoked_at
      FROM api_keys 
      WHERE deleted_at IS NULL
      ORDER BY created_at DESC
    `;

    return res.json({
      status: 'ok',
      keys: rows.map(k => ({
        id: k.id,
        name: k.name,
        prefix: k.prefix,
        role: k.role,
        scopes: String(k.scopes || '*').split(',').map(s => s.trim()).filter(Boolean),
        createdBy: k.created_by,
        createdAt: k.created_at,
        lastUsedAt: k.last_used_at,
        expiresAt: k.expires_at,
        enabled: !!k.enabled,
        revoked: !!k.revoked_at,
      })),
    });
  } catch (err) {
    console.error('[auth/keys/list] Error:', err);
    return res.status(500).json({ error: 'Key listing failed' });
  }
}