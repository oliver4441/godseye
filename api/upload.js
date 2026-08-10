// KEDIS — File upload to Pinata IPFS
// POST /api/upload with JSON body: { file: "data:image/jpeg;base64,...", filename: "photo.jpg" }
// Returns { url: "https://gateway.pinata.cloud/ipfs/<hash>" }
//
// SECURITY: requires an authenticated KEDIS session (field-agent or
// management), only allows image/* payloads ≤ 10 MB, and sanitizes filenames —
// this endpoint previously accepted anonymous, unbounded, arbitrary-content
// uploads into the shared Pinata account.

import { authenticate } from './auth-utils.js';

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB decoded payload
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

/* Lazy getters — Cloudflare Workers populate process.env only at request time,
   so module-level reads would always be undefined there. Read inside the handler. */
const getPinataKeys = () => ({ key: process.env.PINATA_API_KEY, secret: process.env.PINATA_API_SECRET });

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'POST only' });
  }

  const session = await authenticate(req);
  if (!session) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  if (session.role !== 'field-agent' && session.role !== 'management') {
    return res.status(403).json({ error: 'Insufficient role to upload files' });
  }

  const { key: PINATA_API_KEY, secret: PINATA_API_SECRET } = getPinataKeys();
  if (!PINATA_API_KEY || !PINATA_API_SECRET) {
    console.warn('[upload] PINATA_API_KEY or PINATA_API_SECRET not set — /api/upload will fail without configured credentials');
    return res.status(500).json({ error: 'Pinata API keys not configured on server. Set PINATA_API_KEY and PINATA_API_SECRET.' });
  }

  try {
    const { file, filename } = req.body || {};
    if (!file) {
      return res.status(400).json({ error: 'Missing "file" (data URL string)' });
    }

    // Parse data URL: "data:image/jpeg;base64,/9j/4AAQ..."
    const match = file.match(/^data:(.+?);base64,(.+)$/);
    if (!match) {
      return res.status(400).json({ error: 'Invalid data URL format' });
    }

    const mimeType = String(match[1]).toLowerCase();
    const base64Data = match[2];

    // MIME whitelist — reject anything that isn't a plain image.
    if (!ALLOWED_MIME.has(mimeType)) {
      return res.status(400).json({ error: 'Only JPEG, PNG and WebP images are allowed' });
    }

    // Size checks: cheap pre-check on the base64 length, authoritative check on
    // the decoded buffer.
    if (base64Data.length > Math.ceil(MAX_BYTES / 3) * 4 + 16) {
      return res.status(413).json({ error: `Image too large — maximum ${Math.floor(MAX_BYTES / 1048576)} MB` });
    }
    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length === 0) {
      return res.status(400).json({ error: 'Empty image payload' });
    }
    if (buffer.length > MAX_BYTES) {
      return res.status(413).json({ error: `Image too large — maximum ${Math.floor(MAX_BYTES / 1048576)} MB` });
    }

    // Sanitize the filename: strip anything that could break the multipart
    // header (CR/LF, quotes) and cap the length.
    const ext = mimeType === 'image/jpeg' ? 'jpg' : mimeType.split('/')[1];
    const rawName = filename ? String(filename).replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 100) : '';
    const fileName = rawName && rawName.trim() !== '' ? rawName : `upload_${Date.now()}.${ext}`;

    // Build multipart form for Pinata API
    const boundary = '---Boundary' + Math.random().toString(36).slice(2);
    const bodyParts = [
      `--${boundary}`,
      'Content-Disposition: form-data; name="file"; filename="' + fileName + '"',
      'Content-Type: ' + mimeType,
      '',
      buffer.toString('binary'),
      `--${boundary}--`,
    ];
    const formBody = Buffer.from(bodyParts.join('\r\n'), 'binary');

    const pinataRes = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
      method: 'POST',
      headers: {
        'pinata_api_key': PINATA_API_KEY,
        'pinata_secret_api_key': PINATA_API_SECRET,
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
      },
      body: formBody,
    });

    if (!pinataRes.ok) {
      const errText = await pinataRes.text().catch(() => 'Unknown error');
      console.error('[upload] Pinata error:', pinataRes.status, errText.slice(0, 300));
      return res.status(502).json({ error: 'IPFS upload failed: ' + pinataRes.status });
    }

    const data = await pinataRes.json();
    const ipfsHash = data.IpfsHash;

    res.json({
      url: `https://gateway.pinata.cloud/ipfs/${ipfsHash}`,
      ipfsHash,
    });
  } catch (err) {
    console.error('[upload] Error:', err);
    res.status(500).json({ error: 'Upload service unavailable' });
  }
}
