// KEDIS — Get current user from JWT cookie
// GET /api/auth/me
// Returns user info or 401 if not authenticated

import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'kedis-dev-secret-change-in-production';
const COOKIE_NAME = 'kedis_token';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'GET only' });
  }

  try {
    // Read token from cookie header
    const cookies = (req.headers.cookie || '').split(';').map(c => c.trim());
    const tokenCookie = cookies.find(c => c.startsWith(COOKIE_NAME + '='));
    
    if (!tokenCookie) {
      return res.status(401).json({ authenticated: false, error: 'No session' });
    }

    const token = tokenCookie.split('=')[1];
    if (!token) {
      return res.status(401).json({ authenticated: false, error: 'Empty token' });
    }

    // Verify JWT
    const decoded = jwt.verify(token, JWT_SECRET);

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
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return res.status(401).json({ authenticated: false, error: 'Invalid or expired session' });
    }
    console.error('[auth/me] Error:', err);
    res.status(500).json({ authenticated: false, error: 'Auth service unavailable' });
  }
}
