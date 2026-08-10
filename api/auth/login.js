// KEDIS — Authentication Login
// POST /api/auth/login
// Body: { email, password }
// Returns user info + sets httpOnly JWT cookie

import { neon } from '@neondatabase/serverless';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../auth-utils.js';

const COOKIE_NAME = 'kedis_token';
const SESSION_HOURS = 8;

/* Best-effort brute-force protection. In-memory per-instance counters
   (serverless/Workers spawn many instances, so this raises the bar but is NOT
   a hard global lockout — pair with a DB-backed lockout for stronger
   guarantees). Locks an IP or email after 5 failures for 15 minutes. */
const LOCK_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;
const FAILURES = new Map(); // key -> number[] of failure timestamps

function pruneFailures(key) {
  const now = Date.now();
  const arr = (FAILURES.get(key) || []).filter(t => now - t < LOCK_WINDOW_MS);
  FAILURES.set(key, arr);
  return arr;
}

function isLocked(key) {
  return pruneFailures(key).length >= MAX_FAILURES;
}

function recordFailure(key) {
  pruneFailures(key).push(Date.now());
}

function clearFailures(key) {
  FAILURES.delete(key);
}

function clientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.headers['x-real-ip'] || 'unknown';
}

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

    const emailKey = `email:${String(email).toLowerCase().trim()}`;
    const ipKey = `ip:${clientIp(req)}`;

    if (isLocked(ipKey) || isLocked(emailKey)) {
      return res.status(429).json({ error: 'Too many failed attempts — try again in 15 minutes' });
    }

    // Fetch user from DB
    const users = await sql`
      SELECT id, email, password_hash, role, display_name FROM users WHERE email = ${email.toLowerCase().trim()}
    `;

    if (users.length === 0) {
      recordFailure(ipKey); recordFailure(emailKey);
      await auditLogin(req, sql, null, email, 'failed', 'no such user');
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = users[0];

    // Verify password
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      recordFailure(ipKey); recordFailure(emailKey);
      await auditLogin(req, sql, user.id, user.email, 'failed', 'bad password');
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    clearFailures(ipKey); clearFailures(emailKey);

    // Update last_login
    await sql`UPDATE users SET last_login = NOW() WHERE id = ${user.id}`;

    // Audit login
    await auditLogin(req, sql, user.id, user.email, 'login', 'success');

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

    // Set httpOnly cookie. Secure on ANY production host (Vercel, Workers, …) —
    // not just VERCEL_ENV, which is undefined on Cloudflare.
    const isProduction =
      process.env.NODE_ENV === 'production' ||
      process.env.VERCEL_ENV === 'production' ||
      process.env.KEDIS_ENV === 'production';
    const cookie = [
      `${COOKIE_NAME}=${token}`,
      'HttpOnly',
      'SameSite=Lax',
      'Path=/',
      ...(isProduction ? ['Secure'] : []),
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

async function auditLogin(req, sql, userId, email, action, detail) {
  try {
    const actorIp = req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || '';
    await sql`INSERT INTO audit_logs (user_id, actor, action, details)
              VALUES (${userId}, ${email}, ${action}, jsonb_build_object('ip', ${actorIp}, 'result', ${detail}))`;
  } catch (e) { /* audit table may not exist yet — non-fatal */ }
}
