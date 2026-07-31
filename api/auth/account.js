// KEDIS — Account management (change email / password)
// POST /api/auth/account
// Requires httpOnly JWT cookie.
// Body: { currentPassword, email?, newPassword? }
// Verifies current password, then updates email and/or password hash.

import { neon } from '@neondatabase/serverless';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'kedis-dev-secret-change-in-production';
const COOKIE_NAME = 'kedis_token';
const SESSION_HOURS = 8;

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
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'POST only' });
  }
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'DATABASE_URL not configured' });
  }

  const decoded = readToken(req);
  if (!decoded) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  try {
    const sql = neon(process.env.DATABASE_URL);
    const { currentPassword, email, newPassword } = req.body || {};

    if (!currentPassword) {
      return res.status(400).json({ error: 'Current password is required' });
    }

    // Fetch fresh user from DB
    const users = await sql`
      SELECT id, email, password_hash, role, display_name FROM users WHERE id = ${decoded.userId}
    `;
    if (users.length === 0) {
      return res.status(404).json({ error: 'Account not found' });
    }
    const user = users[0];

    // Verify current password
    const valid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    // Validate EVERYTHING before applying any update, so a rejected change
    // never leaves a half-applied state (e.g. password written but email refused).
    let newEmail = user.email;
    if (email !== undefined && email !== null) {
      const trimmed = String(email).toLowerCase().trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
        return res.status(400).json({ error: 'Invalid email address' });
      }
      // Prevent duplicate emails
      const dup = await sql`SELECT id FROM users WHERE email = ${trimmed} AND id != ${user.id}`;
      if (dup.length > 0) {
        return res.status(409).json({ error: 'Email is already in use by another account' });
      }
      newEmail = trimmed;
    }

    let newHash = null;
    if (newPassword !== undefined && newPassword !== null && newPassword !== '') {
      if (String(newPassword).length < 6) {
        return res.status(400).json({ error: 'New password must be at least 6 characters' });
      }
      newHash = await bcrypt.hash(String(newPassword), 10);
    }

    // Apply updates only after all validation passes
    if (newHash) {
      await sql`UPDATE users SET password_hash = ${newHash} WHERE id = ${user.id}`;
    }
    if (newEmail !== user.email) {
      await sql`UPDATE users SET email = ${newEmail} WHERE id = ${user.id}`;
    }

    // Re-issue JWT (email may have changed) + refresh cookie
    const token = jwt.sign(
      {
        userId: user.id,
        email: newEmail,
        role: user.role,
        displayName: user.display_name,
      },
      JWT_SECRET,
      { expiresIn: `${SESSION_HOURS}h` }
    );
    const cookie = [
      `${COOKIE_NAME}=${token}`,
      'HttpOnly',
      'SameSite=Lax',
      'Path=/',
      ...(process.env.VERCEL_ENV === 'production' ? ['Secure'] : []),
      `Max-Age=${SESSION_HOURS * 60 * 60}`,
    ].join('; ');
    res.setHeader('Set-Cookie', cookie);

    res.json({
      status: 'ok',
      message: 'Account updated',
      user: {
        id: user.id,
        email: newEmail,
        role: user.role,
        displayName: user.display_name,
      },
    });
  } catch (err) {
    console.error('[auth/account] Error:', err);
    res.status(500).json({ error: 'Account service unavailable' });
  }
}
