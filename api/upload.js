// KEDIS — File upload to Pinata IPFS
// POST /api/upload with JSON body: { file: "data:image/jpeg;base64,...", filename: "photo.jpg" }
// Returns { url: "https://gateway.pinata.cloud/ipfs/<hash>" }

/* Lazy getters — Cloudflare Workers populate process.env only at request time,
   so module-level reads would always be undefined there. Read inside the handler. */
const getPinataKeys = () => ({ key: process.env.PINATA_API_KEY, secret: process.env.PINATA_API_SECRET });

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'POST only' });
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

    const mimeType = match[1];
    const base64Data = match[2];
    const buffer = Buffer.from(base64Data, 'base64');

    const ext = mimeType.split('/')[1] || 'jpg';
    const fileName = filename || `upload_${Date.now()}.${ext}`;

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
    res.status(500).json({ error: err.message });
  }
}
