// KEDIS — Auth Setup (one-time)
// GET /api/auth/setup
// Creates users table + seeds admin accounts (if not exist)
//
// SECURITY: this endpoint used to be fully public and leaked the user list.
// It is now gated: callers must present SETUP_TOKEN (?token= or Bearer) or a
// management session. The only exception is true first-run provisioning — when
// the users table holds 0 rows (no credentials exist yet to authenticate with).
// The response no longer includes the user list, only counts.

import { neon } from '@neondatabase/serverless';
import bcrypt from 'bcryptjs';
import { authenticate } from '../auth-utils.js';

/* Constant-time compare for SETUP_TOKEN. */
function tokenMatches(presented, expected) {
  const a = Buffer.from(String(presented || ''), 'utf8');
  const b = Buffer.from(String(expected || ''), 'utf8');
  return a.length === b.length && a.length !== 0 &&
    a.reduce((acc, byte, i) => acc | (byte ^ b[i]), 0) === 0;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'GET only' });
  }

  try {
    const sql = neon(process.env.DATABASE_URL);

    // Create users table
    await sql`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'field-agent' CHECK (role IN ('management', 'field-agent')),
        display_name TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        last_login TIMESTAMP WITH TIME ZONE
      )
    `;
    console.log('[auth/setup] users table ready');

    // ── Authorization gate ─────────────────────────────────────
    const result = await sql`SELECT COUNT(*)::int AS total FROM users`;
    const total = result?.[0]?.total || 0;

    const principal = await authenticate(req, sql);
    const setupToken = process.env.SETUP_TOKEN;
    const presented = req.query?.token || (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const hasSetupToken = !!setupToken && tokenMatches(presented, setupToken);
    const isManagement = principal?.role === 'management';
    const firstRun = total === 0;

    if (!hasSetupToken && !isManagement && !firstRun) {
      return res.status(403).json({
        error: 'Setup requires SETUP_TOKEN or a management session (open only for first-run provisioning)',
      });
    }

    // Seed admin accounts only if DEFAULT_ADMIN_PASS and DEFAULT_AGENT_PASS are provided.
    // For security, do not keep default passwords in source. Set the following env vars in deployment:
    // DEFAULT_ADMIN_PASS and DEFAULT_AGENT_PASS
    const defaultAdminPass = process.env.DEFAULT_ADMIN_PASS;
    const defaultAgentPass = process.env.DEFAULT_AGENT_PASS;

    if (defaultAdminPass && defaultAgentPass) {
      const adminHash = await bcrypt.hash(defaultAdminPass, 10);
      const agentHash = await bcrypt.hash(defaultAgentPass, 10);

      await sql`
        INSERT INTO users (email, password_hash, role, display_name)
        VALUES ('admin@gov.ke', ${adminHash}, 'management', 'System Administrator')
        ON CONFLICT (email) DO NOTHING
      `;
      await sql`
        INSERT INTO users (email, password_hash, role, display_name)
        VALUES ('agent@gov.ke', ${agentHash}, 'field-agent', 'Field Agent')
        ON CONFLICT (email) DO NOTHING
      `;
      console.log('[auth/setup] admin accounts seeded via env vars');
    } else {
      console.warn('[auth/setup] DEFAULT_ADMIN_PASS or DEFAULT_AGENT_PASS not set — skipping default user seed');
    }

    // Verify (counts only — never leak the user list to unauthenticated callers)
    const after = await sql`SELECT COUNT(*)::int AS total FROM users`;
    const usersSeeded = after?.[0]?.total || 0;

    res.json({
      status: 'ok',
      tableCreated: true,
      usersSeeded,
      message: `Auth setup complete — ${usersSeeded} user(s) in the database.`,
    });
  } catch (err) {
    console.error('[auth/setup] Error:', err);
    res.status(500).json({ error: 'Auth setup service unavailable' });
  }
}
