// KEDIS — Get current user from JWT cookie or Bearer token
// GET /api/auth/me
// Returns user info or 401 if not authenticated

import { verifySession } from '../auth-utils.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'GET only' });
  }

  try {
    const decoded = verifySession(req);

    if (!decoded) {
      return res.status(401).json({ authenticated: false, error: 'No session' });
    }

    // Check expiry (jwt.verify already checks, but double-check)
    if (Date.now() >= decoded.exp * 1000) {
      return res.status(401).json({ authenticated: false, error: 'Session expired' });
    }

    res.json({
      authenticated: true,
      user: {
        id: decoded.userId,
        email: decoded.email,
        role: decoded.role,
        displayName: decoded.displayName,
      },
    });
  } catch (err) {
    console.error('[auth/me] Error:', err);
    res.status(500).json({ authenticated: false, error: 'Auth service unavailable' });
  }
}
