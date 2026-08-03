// KEDIS — Points of Interest (live OSM)
// GET /api/pois
//   q=text            name keyword filter (case-insensitive)
//   types=gov,hospital,clinic,police,fire,worship,attraction,historic,market,bank,school,airport,hotel,fuel,bus,post,pharmacy,restaurant,sports
//   lat & lng & radius_km   spatial filter (else Kericho county bbox)
// Primary source is Photon (Komoot) — fast, keyless OSM POI search. If Photon
// fails or returns nothing, falls back to Overpass mirrors. ~10 min cache.
import { authenticate } from './auth-utils.js';

const CACHE = new Map();
const CACHE_TTL = 10 * 60 * 1000;
const PHOTON_ENDPOINT = 'https://photon.komoot.io/api/';
const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.osm.jp/api/interpreter',
];

const KERICHO_BBOX = [34.9, -0.9, 35.75, -0.1]; // [west, south, east, north]

const TYPE_FILTERS = {
  government: ['["office"="government"]', '["amenity"="townhall"]', '["amenity"="courthouse"]'],
  hospital: ['["amenity"="hospital"]'],
  clinic: ['["amenity"="clinic"]', '["amenity"="doctors"]'],
  police: ['["amenity"="police"]'],
  fire: ['["amenity"="fire_station"]'],
  worship: ['["amenity"="place_of_worship"]'],
  attraction: ['["tourism"="attraction"]', '["tourism"="museum"]'],
  historic: ['["historic"]'],
  market: ['["amenity"="marketplace"]', '["shop"="mall"]'],
  bank: ['["amenity"="bank"]'],
  school: ['["amenity"="school"]', '["amenity"="college"]', '["amenity"="university"]', '["amenity"="kindergarten"]'],
  airport: ['["aeroway"="aerodrome"]'],
  hotel: ['["tourism"="hotel"]', '["tourism"="guest_house"]', '["tourism"="hostel"]'],
  fuel: ['["amenity"="fuel"]'],
  bus: ['["amenity"="bus_station"]', '["highway"="bus_stop"]'],
  post: ['["amenity"="post_office"]'],
  pharmacy: ['["amenity"="pharmacy"]'],
  restaurant: ['["amenity"="restaurant"]', '["amenity"="cafe"]'],
  sports: ['["leisure"="sports_centre"]', '["leisure"="stadium"]'],
};

/* Search word Photon understands for each type (used for type-only queries). */
const TYPE_Q = {
  government: 'government office',
  hospital: 'hospital',
  clinic: 'clinic',
  police: 'police station',
  fire: 'fire station',
  worship: 'church mosque temple',
  attraction: 'museum attraction',
  historic: 'historic monument',
  market: 'market',
  bank: 'bank',
  school: 'school college',
  airport: 'airstrip airport',
  hotel: 'hotel guest house',
  fuel: 'petrol station',
  bus: 'bus station',
  post: 'post office',
  pharmacy: 'pharmacy',
  restaurant: 'restaurant cafe',
  sports: 'stadium sports centre',
};

const TYPE_LABELS = {
  government: 'government',
  townhall: 'government',
  courthouse: 'government',
  hospital: 'hospital',
  clinic: 'clinic',
  doctors: 'clinic',
  police: 'police',
  fire_station: 'fire',
  place_of_worship: 'worship',
  attraction: 'attraction',
  museum: 'attraction',
  historic: 'historic',
  marketplace: 'market',
  mall: 'market',
  bank: 'bank',
  school: 'school',
  college: 'school',
  university: 'school',
  kindergarten: 'school',
  aerodrome: 'airport',
  airstrip: 'airport',
  hotel: 'hotel',
  guest_house: 'hotel',
  hostel: 'hotel',
  fuel: 'fuel',
  bus_station: 'bus',
  bus_stop: 'bus',
  post_office: 'post',
  pharmacy: 'pharmacy',
  restaurant: 'restaurant',
  cafe: 'restaurant',
  sports_centre: 'sports',
  stadium: 'sports',
};

function clean(value, max = 200) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (Number(lat2) - Number(lat1)) * Math.PI / 180;
  const dLng = (Number(lng2) - Number(lng1)) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(Number(lat1) * Math.PI / 180) * Math.cos(Number(lat2) * Math.PI / 180) *
    Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildQuery({ q, types, lat, lng, radiusKm }) {
  const selected = (types && types.length) ? types.filter(t => TYPE_FILTERS[t]) : Object.keys(TYPE_FILTERS);
  if (!selected.length) return null;
  const nameFilter = q ? `["name"~"${escapeRegex(q)}",i]` : '["name"]';
  const hasCenter = Number.isFinite(lat) && Number.isFinite(lng) && Number.isFinite(radiusKm) && radiusKm > 0;
  const spatial = hasCenter
    ? `(around:${Math.max(250, Math.round(radiusKm * 1000))},${Number(lat).toFixed(5)},${Number(lng).toFixed(5)})`
    // Overpass bbox order is (south, west, north, east); KERICHO_BBOX is [west, south, east, north]
    : `(${KERICHO_BBOX[1]},${KERICHO_BBOX[0]},${KERICHO_BBOX[3]},${KERICHO_BBOX[2]})`;
  const members = selected.flatMap(t => TYPE_FILTERS[t].map(f => `  nwr${f}${nameFilter}${spatial};`)).join('\n');
  return `[out:json][timeout:25];\n(\n${members}\n);\nout center 120;`;
}

function classify(tags) {
  const t = tags || {};
  const key = t.amenity || t.office || t.tourism || t.historic || t.aeroway || t.leisure || t.highway;
  return TYPE_LABELS[key] || 'other';
}

/* ── Photon (primary) ─────────────────────────────────────────────────── */

function overpassTagToPhoton(filter) {
  const m = filter.match(/\["([^"]+)"="([^"]+)"\]/);
  if (m) return `${m[1]}:${m[2]}`;
  const k = filter.match(/\["([^"]+)"\]/); // key-only, e.g. ["historic"]
  return k ? k[1] : null;
}

async function photonFetch(params) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const res = await fetch(`${PHOTON_ENDPOINT}?${params.toString()}`, {
      headers: { 'User-Agent': 'KEDIS/1.0 (Kericho County school monitoring; kedis@gov.ke)' },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Photon ${res.status}`);
    const data = await res.json();
    return Array.isArray(data.features) ? data.features : [];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Query Photon with locality. Photon needs a `q` to filter by osm_tag, so:
 *  - explicit q  → single call: q + osm_tag filters + lat/lon/bias
 *  - types only  → one call per type (q = type word, osm_tag = its first tag)
 */
async function queryPhoton({ q, selected, typesExplicit, lat, lng, hasCenter }) {
  const bias = hasCenter ? 0.3 : 0.4;
  const limit = 25;

  if (String(q || '').trim()) {
    const params = new URLSearchParams({
      q: String(q).trim(),
      limit: String(limit),
      location_bias_scale: String(bias),
      countrycode: 'KE',
    });
    if (hasCenter) { params.set('lat', String(lat)); params.set('lon', String(lng)); }
    // Only constrain by osm_tag when the caller explicitly asked for types;
    // otherwise q is a free-text search and tag filters would hide results.
    if (typesExplicit) {
      const tags = selected.flatMap(t => TYPE_FILTERS[t].map(overpassTagToPhoton)).filter(Boolean).slice(0, 6);
      for (const tag of tags) params.append('osm_tag', tag);
    }
    return photonFetch(params);
  }

  // Types only — one call per type (q = type word, osm_tag = its first tag),
  // all in parallel. Individual failures don't sink the batch.
  const settled = await Promise.allSettled(selected.map(t => {
    const params = new URLSearchParams({
      q: TYPE_Q[t] || t,
      limit: '10',
      location_bias_scale: String(bias),
      countrycode: 'KE',
    });
    if (hasCenter) { params.set('lat', String(lat)); params.set('lon', String(lng)); }
    const tag = overpassTagToPhoton(TYPE_FILTERS[t][0]);
    if (tag) params.append('osm_tag', tag);
    return photonFetch(params);
  }));
  const all = [];
  settled.forEach((s, i) => {
    if (s.status === 'fulfilled') all.push(...s.value);
    else console.error('[pois] photon type query failed', selected[i], s.reason?.message);
  });
  return all;
}

function photonToPoi(f) {
  const p = (f && f.properties) || {};
  const coords = (f && f.geometry && f.geometry.coordinates) || [];
  const lat = coords[1];
  const lng = coords[0];
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return {
    id: `${p.osm_type || '?'}/${p.osm_id || '?'}`,
    name: clean(p.name, 120) || 'Unnamed',
    lat: Number(Number(lat).toFixed(6)),
    lng: Number(Number(lng).toFixed(6)),
    type: TYPE_LABELS[p.osm_value] || (p.osm_key === 'historic' ? 'historic' : 'other'),
    category: clean(p.osm_value || p.osm_key, 60),
  };
}

/* ── Overpass (fallback) ──────────────────────────────────────────────── */

async function queryOverpass(query) {
  let lastErr = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12_000);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'KEDIS/1.0 (Kericho County school monitoring; kedis@gov.ke)',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`Overpass ${res.status}`);
      const data = await res.json();
      if (!Array.isArray(data.elements)) throw new Error('Unexpected Overpass payload');
      return data.elements;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Overpass unavailable');
}

function overpassToPoi(el) {
  const lat = el.type === 'node' ? el.lat : (el.center && el.center.lat);
  const lng = el.type === 'node' ? el.lon : (el.center && el.center.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return {
    id: `${el.type}/${el.id}`,
    name: clean(el.tags?.name, 120) || 'Unnamed',
    lat: Number(Number(lat).toFixed(6)),
    lng: Number(Number(lng).toFixed(6)),
    type: classify(el.tags),
    category: clean(el.tags?.amenity || el.tags?.office || el.tags?.tourism || el.tags?.historic || el.tags?.aeroway || el.tags?.leisure || el.tags?.highway, 60),
  };
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });
  const user = await authenticate(req);
  if (user?.role !== 'management') return res.status(401).json({ error: 'Authentication required' });

  const q = clean(req.query?.q);
  const types = String(req.query?.types || '').split(',').map(s => s.trim()).filter(Boolean);
  const lat = Number(req.query?.lat);
  const lng = Number(req.query?.lng);
  const radiusKm = Number(req.query?.radius_km);

  const hasCenter = Number.isFinite(lat) && Number.isFinite(lng) && Number.isFinite(radiusKm) && radiusKm > 0;
  const key = `${q}|${types.join(',')}|${hasCenter ? `${lat},${lng},${radiusKm}` : 'bbox'}`.toLowerCase();
  const cached = CACHE.get(key);
  if (cached && cached.expires > Date.now()) return res.status(200).json({ ...cached.payload, cached: true });

  const selected = types.length ? types.filter(t => TYPE_FILTERS[t]) : Object.keys(TYPE_FILTERS);
  if (!selected.length) return res.status(400).json({ error: 'No valid POI types requested' });

  const finalize = rows => {
    const seen = new Set();
    const uniq = rows.filter(p => { const k = p.id; if (seen.has(k)) return false; seen.add(k); return true; });
    if (hasCenter) {
      return uniq
        .map(p => ({ ...p, distanceKm: Number(haversineKm(lat, lng, p.lat, p.lng).toFixed(2)) }))
        .filter(p => p.distanceKm <= radiusKm)
        .sort((a, b) => a.distanceKm - b.distanceKm);
    }
    return uniq.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  };

  const overpassQuery = buildQuery({ q, types, lat, lng, radiusKm });

  let pois = [];
  try {
    const photonFeatures = await queryPhoton({ q, selected, typesExplicit: types.length > 0, lat, lng, hasCenter });
    pois = finalize(photonFeatures.map(photonToPoi).filter(Boolean));
  } catch (err) {
    console.error('[pois] photon failed, falling back to overpass', err.message);
  }

  // Overpass fallback: Photon errored, came back empty, or its results were all
  // outside the requested radius (Photon location bias isn't radius-bounded).
  if (!pois.length) {
    try {
      pois = finalize((await queryOverpass(overpassQuery)).map(overpassToPoi).filter(Boolean));
    } catch (err2) {
      if (!pois.length) return res.status(502).json({ error: 'POI lookup failed', detail: clean(err2.message, 180) });
    }
  }

  const payload = { status: 'ok', count: pois.length, pois: pois.slice(0, 120), cached: false, source: 'openstreetmap' };
  CACHE.set(key, { expires: Date.now() + CACHE_TTL, payload });
  res.setHeader('Cache-Control', 'public, max-age=600');
  return res.status(200).json(payload);
}
