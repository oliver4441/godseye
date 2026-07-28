// KEDIS — Logout
// POST /api/auth/logout
// Clears the auth cookie

const COOKIE_NAME = 'kedis_token';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'POST only' });
  }

  // Clear the cookie by setting Max-Age=0
  const cookie = [
    `${COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=0',
  ].join('; ');

  res.setHeader('Set-Cookie', cookie);
  res.json({ status: 'ok', message: 'Logged out' });
}
