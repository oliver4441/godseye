// KEDIS — Shared auth utilities for API handlers
// Supports both httpOnly cookies (same-origin/Vercel) and Bearer tokens (cross-origin/Workers)

import jwt from 'jsonwebtoken';

/* Lazy getter — Cloudflare Workers populate process.env only at request time,
   so a module-level read here would always see the dev fallback in the Worker.
   Use getJwtSecret() inside handlers/functions instead. */
const getJwtSecret = () => process.env.JWT_SECRET || 'kedis-dev-secret-change-in-production';
const COOKIE_NAME = 'kedis_token';

export function getTokenFromRequest(req) {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }

  const cookies = (req.headers.cookie || '').split(';').map(c => c.trim());
  const tokenCookie = cookies.find(c => c.startsWith(COOKIE_NAME + '='));
  if (tokenCookie) {
    return tokenCookie.split('=')[1];
  }

  return null;
}

export function verifySession(req) {
  try {
    const token = getTokenFromRequest(req);
    if (!token) return null;

    const decoded = jwt.verify(token, getJwtSecret());
    return decoded;
  } catch {
    return null;
  }
}
