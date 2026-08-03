// KEDIS — API Key Management (management role only)
// GET  /api/auth/keys                    → list keys (hash never exposed)
// POST /api/auth/keys                    → create a key { name, role?, expiresAt? } → returns raw key ONCE
// POST /api/auth/keys/revoke             → revoke a key { id }
// POST /api/auth/keys/toggle             → enable/disable a key { id, enabled }
//
// Raw keys are `kedai_live_…`; only their sha256 hash is stored, so a key
// cannot be recovered after creation. Present keys as `Authorization: Bearer
// kedai_…` or `X-API-Key: kedai_…`.

import { neon } from '@neondatabase/serverless';
import { randomBytes } from 'node:crypto';
import { authenticate, sha256Hex } from '../auth-utils.js';

export default async function handler(req, res) {
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'DATABASE_URL not configured' });
  }

  const sql = neon(process.env.DATABASE_URL);
  const principal = await authenticate(req, sql);
  if (!principal) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  if (principal.role !== 'management') {
    return res.status(403).json({ error: 'Management access required' });
  }

  // Ensure the api_keys table exists (idempotent) so a fresh DB never 500s.
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS api_keys (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        key_hash TEXT NOT NULL UNIQUE,
        prefix TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL DEFAULT 'management',
        scopes TEXT NOT NULL DEFAULT '*',
        created_by TEXT DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        last_used_at TIMESTAMPTZ,
        expires_at TIMESTAMPTZ,
        enabled BOOLEAN NOT NULL DEFAULT TRUE,
        revoked_at TIMESTAMPTZ
      )
    `;
  } catch (err) {
    return res.status(500).json({ error: 'Could not provision api_keys table', detail: String(err?.message || err) });
  }

  // ── GET: list keys ─────────────────────────────────────────
  if (req.method === 'GET') {
    try {
      const rows = await sql`
        SELECT id, name, prefix, role, scopes, created_by, created_at, last_used_at, expires_at, enabled, revoked_at
        FROM api_keys ORDER BY created_at DESC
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
      console.error('[auth/keys GET] Error:', err);
      return res.status(500).json({ error: 'Key listing failed' });
    }
  }

  // ── POST /api/auth/keys: create ────────────────────────────
  // Match subpaths via pathname (not req.url) so query strings can't redirect
  // a revoke/toggle request into the create branch.
  const keyPath = req.url ? new URL(req.url, 'http://kedis.local').pathname : '';
  if (req.method === 'POST' && keyPath.endsWith('/revoke')) {
    const id = parseInt(req.body?.id, 10);
    if (!id) return res.status(400).json({ error: 'Key id required' });
    try {
      await sql`UPDATE api_keys SET revoked_at = now(), enabled = FALSE WHERE id = ${id}`;
      return res.json({ status: 'ok', message: `Key ${id} revoked` });
    } catch (err) {
      console.error('[auth/keys revoke] Error:', err);
      return res.status(500).json({ error: 'Revoke failed' });
    }
  }

  if (req.method === 'POST' && keyPath.endsWith('/toggle')) {
    const id = parseInt(req.body?.id, 10);
    if (!id) return res.status(400).json({ error: 'Key id required' });
    const enabled = !!req.body?.enabled;
    try {
      await sql`UPDATE api_keys SET enabled = ${enabled} WHERE id = ${id} AND revoked_at IS NULL`;
      return res.json({ status: 'ok', id, enabled, message: enabled ? 'Key enabled' : 'Key disabled' });
    } catch (err) {
      console.error('[auth/keys toggle] Error:', err);
      return res.status(500).json({ error: 'Toggle failed' });
    }
  }

  if (req.method === 'POST') {
    const { name, role, expiresAt, scopes } = req.body || {};
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'name is required' });
    }
    const newRole = role === 'field-agent' ? 'field-agent' : 'management';

    // Scopes: comma/array list of capability scopes, or '*' for full access.
    // Unknown scopes are dropped; an empty list becomes '*' (full) to keep the
    // simple default. See db/schema.sql for the canonical scope names.
    const rawScopes = Array.isArray(scopes)
      ? scopes.join(',')
      : String(scopes || '').trim();
    const scopesList = rawScopes
      ? rawScopes.split(',').map(s => s.trim()).filter(Boolean)
      : ['*'];

    let expires = null;
    if (expiresAt) {
      const t = new Date(expiresAt).getTime();
      if (Number.isNaN(t)) return res.status(400).json({ error: 'expiresAt must be an ISO date' });
      expires = new Date(t).toISOString();
    }

    const raw = `kedai_${randomBytes(24).toString('base64url')}`; // kedai_ + 32 chars
    const hash = sha256Hex(raw);
    const prefix = raw.slice(0, 12); // kedai_xxxx
    const createdBy = principal.displayName || principal.email || 'api';

    try {
      const created = await sql`
        INSERT INTO api_keys (name, key_hash, prefix, role, scopes, created_by, expires_at)
        VALUES (${String(name).trim()}, ${hash}, ${prefix}, ${newRole}, ${scopesList.join(',')}, ${createdBy}, ${expires})
        RETURNING id, name, role, scopes, prefix, created_at, expires_at
      `;
      const k = created[0];
      return res.status(201).json({
        status: 'ok',
        message: 'API key created — store it now, it will not be shown again',
        key: raw,
        keyId: k.id,
        name: k.name,
        role: k.role,
        scopes: String(k.scopes).split(',').filter(Boolean),
        prefix: k.prefix,
        createdAt: k.created_at,
        expiresAt: k.expires_at,
      });
    } catch (err) {
      console.error('[auth/keys create] Error:', err);
      return res.status(500).json({ error: 'Key creation failed' });
    }
  }

  return res.status(405).json({ error: 'Unsupported method' });
}