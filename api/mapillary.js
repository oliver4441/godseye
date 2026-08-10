// KEDIS — Mapillary street-level imagery search proxy
// GET /api/mapillary
//   ?lat=&lng=&radius=50&limit=12     → radius search (radius in metres, max 50, limit max 100)
//   ?bbox=minLng,minLat,maxLng,maxLat → bbox search (area must be < 0.01°² — school-scale only)
//   ?schoolId=123                     → radius search around a KEDIS school's coordinates
//   &fields=...                       → optional field override (defaults: id,geometry,compass_angle,
//                                       captured_at,is_pano,thumb_1024_url,sequence,creator,quality_score)
// Returns images with geometry + thumbnail URLs, ready for the 'mapillary' widget.
//
// Token resolution: server env only. (A client-supplied ?access_token= used to
// be accepted — that turned this endpoint into an open authenticated relay for
// anyone's Mapillary credentials and exposed the shared team token; removed.)
import { neon } from '@neondatabase/serverless';
import { authenticate } from './auth-utils.js';

const MLY_TOKEN = () =>
  process.env.MAPILLARY_ACCESS_TOKEN ||
  (process.env.NODE_ENV !== 'production' && process.env.KEDIS_MAPILLARY_TOKEN) ||
  '';

const DEFAULT_FIELDS = 'id,geometry,compass_angle,captured_at,is_pano,thumb_1024_url,sequence,creator,quality_score';

function clean(v, max = 200) {
  return String(v == null ? '' : v).trim().slice(0, max);
}

function num(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'GET only' });
  }

  // Auth: any authenticated session (field-agent / management) — same gate as
  // api/spatial.js. Prevents anonymous quota burn and relay abuse.
  const session = await authenticate(req);
  if (!session) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  if (session.role !== 'field-agent' && session.role !== 'management') {
    return res.status(403).json({ error: 'Insufficient role for imagery queries' });
  }

  const token = MLY_TOKEN();
  if (!token) {
    return res.status(503).json({
      error: 'Mapillary token not configured. Set MAPILLARY_ACCESS_TOKEN on the server.',
    });
  }

  try {
    let lat = num(req.query.lat, NaN);
    let lng = num(req.query.lng, NaN);
    const radius = Math.min(50, Math.max(1, num(req.query.radius, 50)));
    const limit = Math.min(100, Math.max(1, num(req.query.limit, 12)));
    const fields = clean(req.query.fields, 300) || DEFAULT_FIELDS;

    // schoolId convenience → resolve coordinates from KEDIS schools table.
    if (!Number.isFinite(lat) && req.query.schoolId) {
      if (!process.env.DATABASE_URL) {
        return res.status(503).json({ error: 'DATABASE_URL not configured — pass lat/lng directly instead of schoolId' });
      }
      try {
        const sql = neon(process.env.DATABASE_URL);
        const rows = await sql`SELECT lat, lng FROM schools WHERE id = ${parseInt(req.query.schoolId)} LIMIT 1`;
        if (rows.length) {
          lat = num(rows[0].lat, NaN);
          lng = num(rows[0].lng, NaN);
        }
      } catch (err) {
        if (/does not exist/.test(String(err?.message))) {
          return res.status(503).json({ error: 'Schools table not available — pass lat/lng directly instead of schoolId' });
        }
        throw err;
      }
    }

    let url;
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      // Radius search (v4, added 2026): "best" image = proximity + recency + 360°.
      const params = new URLSearchParams({
        access_token: token,
        fields,
        lat: lat.toFixed(6),
        lng: lng.toFixed(6),
        radius: String(radius),
        limit: String(limit),
      });
      url = `https://graph.mapillary.com/images?${params}`;
    } else if (req.query.bbox) {
      // bbox = minLng,minLat,maxLng,maxLat — keep to school scale (< 0.01°²).
      const parts = String(req.query.bbox).split(',').map(x => num(x, NaN));
      if (parts.length === 4 && parts.every(Number.isFinite)) {
        const [minLng, minLat, maxLng, maxLat] = parts;
        const spanLng = Math.abs(maxLng - minLng);
        const spanLat = Math.abs(maxLat - minLat);
        if (spanLng * spanLat > 0.01) {
          return res.status(400).json({ error: 'bbox too large — Mapillary limits entity bbox queries to 0.01 square degrees. Use radius search instead.' });
        }
        const params = new URLSearchParams({
          access_token: token,
          fields,
          bbox: `${minLng},${minLat},${maxLng},${maxLat}`,
          limit: String(limit),
        });
        url = `https://graph.mapillary.com/images?${params}`;
      } else {
        return res.status(400).json({ error: 'Invalid bbox. Expected minLng,minLat,maxLng,maxLat' });
      }
    } else {
      return res.status(400).json({ error: 'Provide lat & lng (+radius), bbox, or schoolId' });
    }

    const mlyRes = await fetch(url, { headers: { Authorization: `OAuth ${token}` } });
    if (!mlyRes.ok) {
      const errText = await mlyRes.text().catch(() => '');
      console.error('[mapillary] search failed:', mlyRes.status, errText.slice(0, 300));
      return res.status(mlyRes.status >= 500 ? 502 : mlyRes.status).json({
        error: `Mapillary search failed (${mlyRes.status})`,
        detail: errText.slice(0, 200),
      });
    }

    const data = await mlyRes.json();
    const images = (data.data || []).map(img => {
      const g = img.geometry || {};
      const c = g.coordinates || [];
      return {
        id: String(img.id || ''),
        lat: num(c[1], NaN),
        lng: num(c[0], NaN),
        compassAngle: num(img.compass_angle, null),
        capturedAt: img.captured_at || null,
        isPano: Boolean(img.is_pano),
        thumb: img.thumb_1024_url || img.thumb_512_url || img.thumb_256_url || null,
        sequenceId: img.sequence || null,
        creator: (img.creator && (img.creator.username || img.creator.id)) || null,
        qualityScore: img.quality_score != null ? num(img.quality_score, null) : null,
        embedUrl: img.id ? `https://www.mapillary.com/embed?image_key=${img.id}&style=photo` : null,
        viewerUrl: img.id ? `https://www.mapillary.com/app/?pkey=${img.id}` : null,
      };
    });

    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json({
      ok: true,
      mode: Number.isFinite(lat) ? 'radius' : 'bbox',
      images,
      count: images.length,
      query: Number.isFinite(lat) ? { lat: lat.toFixed(6), lng: lng.toFixed(6), radius, limit } : null,
    });
  } catch (err) {
    console.error('[mapillary] Error:', err);
    res.status(500).json({ error: err.message });
  }
}
