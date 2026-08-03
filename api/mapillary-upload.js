// KEDIS — Mapillary street-level imagery upload proxy (field agents)
// POST /api/mapillary-upload
//   body: { photo: "data:image/jpeg;base64,...", filename: "x.jpg", lat, lng,
//           compass_angle?, captured_at?, school_id?, organization_id? }
// Flow (Mapillary API v4):
//   1. POST raw image bytes → https://upload.mapillary.com/  (Authorization: Bearer)
//   2. Register the image + geometry on the graph API so it appears on the map.
// Auth: KEDIS session required (field-agent or management). The Mapillary token
// is the shared team token (env MAPILLARY_ACCESS_TOKEN, else the browser config
// value — the whole field team shares one token for uploads, per product decision).
// Every upload is logged to the mapillary_uploads table for the audit trail.

import { neon } from '@neondatabase/serverless';
import { verifySession } from './auth-utils.js';

const MLY_TOKEN = () =>
  process.env.MAPILLARY_ACCESS_TOKEN ||
  (process.env.NODE_ENV !== 'production' && process.env.KEDIS_MAPILLARY_TOKEN) ||
  '';

const MAX_BYTES = 12 * 1024 * 1024; // Mapillary is happiest with images < ~10-12 MB

function clean(v, max = 200) {
  return String(v == null ? '' : v).trim().slice(0, max);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'POST only' });
  }

  const session = verifySession(req);
  if (!session) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  if (session.role !== 'field-agent' && session.role !== 'management') {
    return res.status(403).json({ error: 'Insufficient role to upload imagery' });
  }

  // Token precedence: server env (recommended) → client-provided access_token
  // (the shared team token from assets/map-config.js — the whole field team
  // uploads with it per product decision). In production prefer the env var so
  // the browser copy can be rotated without breaking uploads.
  const token = MLY_TOKEN() || clean(req.body?.access_token, 300);
  if (!token) {
    return res.status(503).json({
      error: 'Mapillary token not configured. Set MAPILLARY_ACCESS_TOKEN in Vercel (the client fallback token is missing too).',
    });
  }

  try {
    const { photo, filename, lat, lng, compass_angle, captured_at, school_id, organization_id } = req.body || {};

    if (!photo) {
      return res.status(400).json({ error: 'Missing "photo" (data URL string)' });
    }
    const latN = Number(lat), lngN = Number(lng);
    if (!Number.isFinite(latN) || !Number.isFinite(lngN)) {
      return res.status(400).json({ error: 'Valid lat and lng are required to place the photo on the map' });
    }

    // Parse data URL → raw bytes
    const match = String(photo).match(/^data:(.+?);base64,(.+)$/);
    if (!match) {
      return res.status(400).json({ error: 'Invalid data URL format' });
    }
    const mimeType = match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > MAX_BYTES) {
      return res.status(413).json({ error: 'Photo too large — keep it under 12 MB' });
    }
    if (!/^image\//.test(mimeType)) {
      return res.status(400).json({ error: 'Only image uploads are supported' });
    }

    const fileName = String(filename || `kedis_${Date.now()}.jpg`).slice(0, 120);

    /* Step 1 — raw image upload */
    const uploadRes = await fetch('https://upload.mapillary.com/', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': mimeType || 'image/jpeg',
      },
      body: buffer,
    });
    if (!uploadRes.ok) {
      const errText = await uploadRes.text().catch(() => '');
      console.error('[mapillary-upload] raw upload failed:', uploadRes.status, errText.slice(0, 300));
      return res.status(502).json({ error: `Mapillary upload rejected (${uploadRes.status}): ${errText.slice(0, 160)}` });
    }
    const uploadData = await uploadRes.json().catch(() => ({}));
    const imageId = String(uploadData.image_id || uploadData.id || '');

    /* Step 2 — register geometry so the image is findable on the map */
    const graphBody = new URLSearchParams({
      id: imageId,
      lat: latN.toFixed(6),
      lng: lngN.toFixed(6),
      captured_at: String(captured_at || Date.now()),
      compass_angle: String(Number.isFinite(Number(compass_angle)) ? Number(compass_angle) : 0),
    });
    if (organization_id) graphBody.set('organization_id', String(organization_id));
    // NOTE: school_id is intentionally NOT sent to Mapillary (no documented
    // images field for it) — it is kept in the KEDIS audit row below.

    let geoTagged = false;
    let geoDetail = null;
    const graphRes = await fetch('https://graph.mapillary.com/images', {
      method: 'POST',
      headers: {
        'Authorization': `OAuth ${token}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: graphBody.toString(),
    });
    if (graphRes.ok) {
      geoTagged = true;
      geoDetail = await graphRes.json().catch(() => ({}));
    } else {
      const errText = await graphRes.text().catch(() => '');
      console.error('[mapillary-upload] geo-tag failed:', graphRes.status, errText.slice(0, 300));
      geoDetail = { status: graphRes.status, message: errText.slice(0, 160) };
    }

    /* Step 3 — audit trail (best-effort; table created lazily via schema.sql) */
    let audit = null;
    if (process.env.DATABASE_URL) {
      try {
        const sql = neon(process.env.DATABASE_URL);
        await sql`
          INSERT INTO mapillary_uploads (image_id, school_id, lat, lng, filename, uploaded_by, status, detail)
          VALUES (${imageId || null}, ${school_id ? String(school_id) : null}, ${latN.toFixed(6)}, ${lngN.toFixed(6)}, ${fileName}, ${String(session.displayName || session.userId || 'unknown')}, ${geoTagged ? 'geotagged' : 'uploaded_no_geo'}, ${geoDetail ? JSON.stringify(geoDetail).slice(0, 500) : null})
        `;
        audit = { logged: true };
      } catch (err) {
        if (!/does not exist/.test(String(err?.message))) {
          console.error('[mapillary-upload] audit insert failed:', err.message);
        }
        audit = { logged: false };
      }
    }

    res.json({
      ok: true,
      imageId,
      geoTagged,
      uploadedAt: new Date().toISOString(),
      viewerUrl: imageId ? `https://www.mapillary.com/app/?pkey=${imageId}` : null,
      note: geoTagged
        ? 'Photo uploaded and placed on the map. It appears in Mapillary street-level imagery.'
        : 'Photo uploaded, but Mapillary could not place it on the map yet — it will appear once processed. ' + (geoDetail?.message || ''),
      audit,
    });
  } catch (err) {
    console.error('[mapillary-upload] Error:', err);
    res.status(500).json({ error: err.message });
  }
}
