// KEDIS — User Management (management role only)
// GET  /api/auth/users — list all users with activity progress
// POST /api/auth/users — create a new field-agent (or management) account
// Requires management role (checked via JWT cookie or Bearer token).

import { neon } from '@neondatabase/serverless';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { verifySession } from '../auth-utils.js';

export default async function handler(req, res) {
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'DATABASE_URL not configured' });
  }

  const decoded = verifySession(req);
  if (!decoded) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  if (decoded.role !== 'management') {
    return res.status(403).json({ error: 'Management access required' });
  }

  try {
    const sql = neon(process.env.DATABASE_URL);

    // inspection_log is created lazily by api/assessment.js on first submission,
    // but not in db/schema.sql — ensure it exists so the progress join never 500s.
    // Columns MUST stay in sync with db/schema.sql + api/seed.js (user_id is
    // required — the progress join below reads l.user_id).
    await sql`
      CREATE TABLE IF NOT EXISTS inspection_log (
        id               SERIAL PRIMARY KEY,
        school_id        INTEGER NOT NULL REFERENCES schools(id),
        user_id          INTEGER,
        submitted_by     TEXT NOT NULL DEFAULT 'Field Agent',
        submitted_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        status           TEXT NOT NULL DEFAULT 'completed',
        inspection_type  TEXT NOT NULL DEFAULT 'routine',
        result           TEXT,
        scheduled_at     TIMESTAMP WITH TIME ZONE,
        captured_at      TIMESTAMP WITH TIME ZONE,
        lat              DOUBLE PRECISION,
        lng              DOUBLE PRECISION,
        score            INTEGER,
        health           TEXT,
        data             JSONB NOT NULL DEFAULT '{}'
      )
    `;

    // ── GET: list users + progress ──────────────────────────────
    if (req.method === 'GET') {
      let users;
      try {
        users = await sql`
          SELECT u.id, u.email, u.role, u.display_name, u.created_at, u.last_login,
            (SELECT COUNT(*)::int FROM inspection_log l
              WHERE l.user_id = u.id OR (l.user_id IS NULL AND l.submitted_by = u.display_name)) AS assessments
          FROM users u
          GROUP BY u.id
          ORDER BY u.created_at DESC
        `;
      } catch (err) {
        // users table doesn't exist yet — provisioning step (GET /api/auth/setup) not run
        if (err.message?.includes('does not exist')) {
          return res.status(503).json({ error: 'Accounts are not set up yet. Run GET /api/auth/setup first.' });
        }
        throw err;
      }
      return res.json({
        status: 'ok',
        users: users.map(u => ({
          id: u.id,
          email: u.email,
          role: u.role,
          displayName: u.display_name,
          createdAt: u.created_at,
          lastLogin: u.last_login,
          assessments: u.assessments || 0,
        })),
      });
    }

    // ── POST: create user ───────────────────────────────────────
    if (req.method === 'POST') {
      const { email, displayName, password, role } = req.body || {};
      const newRole = role === 'management' ? 'management' : 'field-agent';

      if (!email || !displayName) {
        return res.status(400).json({ error: 'Email and display name are required' });
      }
      const trimmedEmail = String(email).toLowerCase().trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        return res.status(400).json({ error: 'Invalid email address' });
      }

      const dup = await sql`SELECT id FROM users WHERE email = ${trimmedEmail}`;
      if (dup.length > 0) {
        return res.status(409).json({ error: 'An account with this email already exists' });
      }

      // If no password provided, generate a secure one and return it once to
      // the management user so they can hand it to the field agent. Passwords
      // must be at least 6 chars for legacy compatibility.
      let rawPassword = password;
      if (!rawPassword) {
        rawPassword = randomBytes(9).toString('base64').replace(/\/+|=+|\+/g, '').slice(0, 10);
      }
      if (String(rawPassword).length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters' });
      }

      const hash = await bcrypt.hash(String(rawPassword), 10);
      const created = await sql`
        INSERT INTO users (email, password_hash, role, display_name)
        VALUES (${trimmedEmail}, ${hash}, ${newRole}, ${displayName})
        RETURNING id, email, role, display_name, created_at
      `;
      const u = created[0];

      // Audit log: record user creation
      try {
        await sql`
          INSERT INTO audit_logs (user_id, actor, action, details)
          VALUES (${u.id}, ${decoded.email}, 'user.create', jsonb_build_object('created_by', ${decoded.email}, 'role', ${newRole}))
        `;
      } catch (e) { /* non-fatal */ }

      return res.json({
        status: 'ok',
        message: `Account created for ${u.display_name}`,
        user: {
          id: u.id,
          email: u.email,
          role: u.role,
          displayName: u.display_name,
          createdAt: u.created_at,
          assessments: 0,
        },
        // Raw password returned once — the management user must convey it to
        // the field agent securely. It is not stored in plaintext.
        rawPassword
      });
    }

    return res.status(405).json({ error: 'GET or POST only' });
  } catch (err) {
    console.error('[auth/users] Error:', err);
    res.status(500).json({ error: 'User management service unavailable' });
  }
}
