// KEDIS — User Management (management role only)
// GET  /api/auth/users — list all users with activity progress
// POST /api/auth/users — create a new field-agent (or management) account
// Requires management role (checked via httpOnly JWT cookie).

import { neon } from '@neondatabase/serverless';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'kedis-dev-secret-change-in-production';
const COOKIE_NAME = 'kedis_token';

function readToken(req) {
  const cookies = (req.headers.cookie || '').split(';').map(c => c.trim());
  const tokenCookie = cookies.find(c => c.startsWith(COOKIE_NAME + '='));
  if (!tokenCookie) return null;
  const token = tokenCookie.split('=')[1];
  if (!token) return null;
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'DATABASE_URL not configured' });
  }

  const decoded = readToken(req);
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
    await sql`
      CREATE TABLE IF NOT EXISTS inspection_log (
        id SERIAL PRIMARY KEY,
        school_id INTEGER NOT NULL REFERENCES schools(id),
        submitted_by TEXT NOT NULL DEFAULT 'Field Agent',
        submitted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        data JSONB NOT NULL DEFAULT '{}'
      )
    `;

    // ── GET: list users + progress ──────────────────────────────
    if (req.method === 'GET') {
      let users;
      try {
        users = await sql`
          SELECT u.id, u.email, u.role, u.display_name, u.created_at, u.last_login,
            COUNT(l.id)::int AS assessments
          FROM users u
          LEFT JOIN inspection_log l ON l.submitted_by = u.display_name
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

      if (!email || !password || !displayName) {
        return res.status(400).json({ error: 'Email, display name and password are required' });
      }
      const trimmedEmail = String(email).toLowerCase().trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        return res.status(400).json({ error: 'Invalid email address' });
      }
      if (String(password).length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters' });
      }

      const dup = await sql`SELECT id FROM users WHERE email = ${trimmedEmail}`;
      if (dup.length > 0) {
        return res.status(409).json({ error: 'An account with this email already exists' });
      }

      const hash = await bcrypt.hash(String(password), 10);
      const created = await sql`
        INSERT INTO users (email, password_hash, role, display_name)
        VALUES (${trimmedEmail}, ${hash}, ${newRole}, ${displayName})
        RETURNING id, email, role, display_name, created_at
      `;
      const u = created[0];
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
      });
    }

    return res.status(405).json({ error: 'GET or POST only' });
  } catch (err) {
    console.error('[auth/users] Error:', err);
    res.status(500).json({ error: 'User management service unavailable' });
  }
}
