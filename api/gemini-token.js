import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'kedis-dev-secret-change-in-production';
const COOKIE_NAME = 'kedis_token';
const MODEL = 'gemini-3.1-flash-live-preview';

function getTokenFromCookies(req) {
  const cookies = (req.headers.cookie || '').split(';').map(c => c.trim());
  const cookie = cookies.find(c => c.startsWith(COOKIE_NAME + '='));
  return cookie ? cookie.slice(COOKIE_NAME.length + 1) : null;
}

function isAuthorized(req) {
  try {
    const token = getTokenFromCookies(req);
    if (!token) return false;
    const user = jwt.verify(token, JWT_SECRET);
    return user?.role === 'management';
  } catch (_) {
    return false;
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!isAuthorized(req)) return res.status(401).json({ error: 'Authentication required' });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: 'GEMINI_API_KEY is not configured' });

  try {
    const expireTime = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const newSessionExpireTime = new Date(Date.now() + 60 * 1000).toISOString();

    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/auth_tokens', {
      method: 'POST',
      headers: {
        'x-goog-api-key': process.env.GEMINI_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        uses: 1,
        expireTime,
        newSessionExpireTime,
        liveConnectConstraints: {
          model: `models/${MODEL}`,
          config: {
            responseModalities: ['AUDIO'],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
          },
        },
      }),
    });

    const body = await response.json();
    if (!response.ok) {
      console.error('[gemini-token] provisioning failed', body);
      return res.status(502).json({ error: 'Could not provision Gemini voice session' });
    }

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ token: body.name, model: MODEL, expiresAt: expireTime });
  } catch (error) {
    console.error('[gemini-token] error', error);
    return res.status(500).json({ error: 'Gemini voice session failed to initialize' });
  }
}
