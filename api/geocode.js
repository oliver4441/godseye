// KEDIS — Geocoding proxy
// GET /api/geocode
//   ?q=text          → forward geocode a Kenya place name → [{ name, address, lat, lng, type, provider }]
//   ?lat=&lng=       → reverse geocode coordinates → { name, address, lat, lng, type, provider }
// Geoapify is the primary provider; LocationIQ is the fallback. Keys stay
// server-side — the browser never sees them. ~10 min cache, management auth.
import { authenticate } from './auth-utils.js';

const CACHE = new Map();
const CACHE_TTL = 10 * 60 * 1000;

/* Lazy getters — Cloudflare Workers populate process.env only at request time. */
const getGeoapifyKey = () => process.env.GEOAPIFY_API_KEY || '';
const getLocationIqKey = () => process.env.LOCATIONIQ_API_KEY || '';

function cleanGeo(text, max = 160) {
  return String(text || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

async function geoFetch(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`Geo provider ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Forward geocode a place name → coordinates. Geoapify first, LocationIQ fallback. */
async function geocodePlace(query) {
  const q = cleanGeo(query, 120);
  if (!q) return { ok: false, error: 'No place query provided' };
  const errors = [];
  if (getGeoapifyKey()) {
    try {
      const params = new URLSearchParams({ text: q, limit: '6', lang: 'en', countrycodes: 'ke', apiKey: getGeoapifyKey() });
      const data = await geoFetch(`https://api.geoapify.com/v1/geocode/search?${params.toString()}`);
      const results = (data.features || []).map(f => ({
        name: cleanGeo(f.properties?.formatted || f.properties?.name, 120),
        address: cleanGeo(f.properties?.formatted, 160),
        lat: Number(f.properties?.lat),
        lng: Number(f.properties?.lon),
        type: cleanGeo(f.properties?.result_type || f.properties?.category, 60),
        provider: 'geoapify',
      })).filter(r => Number.isFinite(r.lat) && Number.isFinite(r.lng));
      if (results.length) return { ok: true, query: q, results };
      errors.push('geoapify: no results');
    } catch (err) { errors.push(`geoapify: ${err.message}`); }
  }
  if (getLocationIqKey()) {
    try {
      const li = new URLSearchParams({ key: getLocationIqKey(), q, format: 'json', limit: '6', 'accept-language': 'en', countrycodes: 'ke' });
      const data = await geoFetch(`https://us1.locationiq.com/v1/search?${li.toString()}`);
      const results = (Array.isArray(data) ? data : []).map(r => ({
        name: cleanGeo(r.display_name, 120),
        address: cleanGeo(r.display_name, 160),
        lat: Number(r.lat),
        lng: Number(r.lon),
        type: cleanGeo(r.type || r.class, 60),
        provider: 'locationiq',
      })).filter(r => Number.isFinite(r.lat) && Number.isFinite(r.lng));
      if (results.length) return { ok: true, query: q, results };
      errors.push('locationiq: no results');
    } catch (err) { errors.push(`locationiq: ${err.message}`); }
  }
  return { ok: false, error: errors.length ? errors.join(' | ') : 'No geocoding provider key configured' };
}

/** Reverse geocode lat/lng → place. Geoapify first, LocationIQ fallback. */
async function reverseGeocode(lat, lng) {
  if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) return { ok: false, error: 'Invalid coordinates' };
  const errors = [];
  if (getGeoapifyKey()) {
    try {
      const p = new URLSearchParams({ lat: String(lat), lon: String(lng), format: 'json', apiKey: getGeoapifyKey() });
      const data = await geoFetch(`https://api.geoapify.com/v1/geocode/reverse?${p.toString()}`);
      const f = data.features && data.features[0];
      if (f?.properties) {
        return {
          ok: true,
          name: cleanGeo(f.properties.formatted || f.properties.name, 120),
          address: cleanGeo(f.properties.formatted, 160),
          lat: Number(f.properties.lat), lng: Number(f.properties.lon),
          type: cleanGeo(f.properties.result_type || f.properties.category, 60) || 'place',
          provider: 'geoapify',
        };
      }
      errors.push('geoapify: no result');
    } catch (err) { errors.push(`geoapify: ${err.message}`); }
  }
  if (getLocationIqKey()) {
    try {
      const p = new URLSearchParams({ key: getLocationIqKey(), lat: String(lat), lon: String(lng), format: 'json', 'accept-language': 'en', zoom: '16' });
      const data = await geoFetch(`https://us1.locationiq.com/v1/reverse?${p.toString()}`);
      if (data?.display_name) {
        return {
          ok: true,
          name: cleanGeo(data.display_name, 120),
          address: cleanGeo(data.display_name, 160),
          lat: Number(data.lat), lng: Number(data.lon),
          type: cleanGeo(data.type || data.class, 60) || 'place',
          provider: 'locationiq',
        };
      }
      errors.push('locationiq: no result');
    } catch (err) { errors.push(`locationiq: ${err.message}`); }
  }
  return { ok: false, error: errors.length ? errors.join(' | ') : 'No geocoding provider key configured' };
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });
  const user = await authenticate(req);
  if (user?.role !== 'management') return res.status(401).json({ error: 'Authentication required' });

  const q = cleanGeo(req.query?.q, 120);
  const lat = Number(req.query?.lat);
  const lng = Number(req.query?.lng);
  const isReverse = Number.isFinite(lat) && Number.isFinite(lng);

  const key = `${isReverse ? `r:${lat},${lng}` : `f:${q}`}`.toLowerCase();
  const cached = CACHE.get(key);
  if (cached && cached.expires > Date.now()) return res.status(200).json({ ...cached.payload, cached: true });

  const result = isReverse ? await reverseGeocode(lat, lng) : await geocodePlace(q);
  if (!result.ok) return res.status(502).json({ status: 'error', error: result.error });

  const payload = isReverse
    ? { status: 'ok', type: 'reverse', result }
    : { status: 'ok', type: 'forward', query: result.query, results: result.results };
  CACHE.set(key, { expires: Date.now() + CACHE_TTL, payload });
  res.setHeader('Cache-Control', 'public, max-age=600');
  return res.status(200).json(payload);
}
