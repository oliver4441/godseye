// KEDIS — Authentication Login
// POST /api/auth/login
// Body: { email, password }
// Returns user info + sets httpOnly JWT cookie

import { neon } from '@neondatabase/serverless';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

/* Lazy getter — see auth-utils.js note (Worker env is request-time only). */
const getJwtSecret = () => process.env.JWT_SECRET || 'kedis-dev-secret-change-in-production';
const COOKIE_NAME = 'kedis_token';
const SESSION_HOURS = 8;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'POST only' });
  }
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'DATABASE_URL not configured' });
  }

  try {
    const sql = neon(process.env.DATABASE_URL);
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    // Fetch user from DB
    const users = await sql`
      SELECT id, email, password_hash, role, display_name FROM users WHERE email = ${email.toLowerCase().trim()}
    `;

    if (users.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = users[0];

    // Verify password
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Update last_login
    await sql`UPDATE users SET last_login = NOW() WHERE id = ${user.id}`;

    // Audit login
    try {
      const actorIp = req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || '';
      await sql`INSERT INTO audit_logs (user_id, actor, action, details) VALUES (${user.id}, ${user.email}, 'login', jsonb_build_object('ip', ${actorIp}))`;
    } catch (e) { /* non-fatal */ }

    // Create JWT
    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        role: user.role,
        displayName: user.display_name,
      },
      getJwtSecret(),
      { expiresIn: `${SESSION_HOURS}h` }
    );

    // Set httpOnly cookie
    const cookie = [
      `${COOKIE_NAME}=${token}`,
      'HttpOnly',
      'SameSite=Lax',
      'Path=/',
      ...(process.env.VERCEL_ENV === 'production' ? ['Secure'] : []),
      `Max-Age=${SESSION_HOURS * 60 * 60}`,
    ].join('; ');

    res.setHeader('Set-Cookie', cookie);

     // Return user info + JWT token (frontend stores token for cross-origin API calls)
    res.json({
      status: 'ok',
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        displayName: user.display_name,
      },
    });
  } catch (err) {
    console.error('[auth/login] Error:', err);
    res.status(500).json({ error: 'Authentication service unavailable' });
  }
}
