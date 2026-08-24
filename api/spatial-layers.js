// KEDIS — Spatial Reference Layers API (Phase 1: HDX layers on the map)
// ---------------------------------------------------------------------------
// GET /api/spatial-layers
//   ?layer=subcounties|facilities|rivers|waterbodies|roads|settlements
//       → Kericho FeatureCollection (GeoJSON) ready for the Mapbox map
//   &subcounty=<name>   → single subcounty Feature (fly-to target for VIA/UI)
//   &summary=1          → { total, byType } for a layer (or all layers if no
//                         layer given) instead of GeoJSON — cheap widget data
//   &refresh=1          → bypass the 10-minute cache
//
// Data comes from the spatial tables loaded by db/load_hdx.js (Kericho-clipped).
// admin_units holds FULL Kenya (counties + subcounties), so subcounties are
// filtered to county='Kericho'. Every layer degrades gracefully to an empty
// FeatureCollection with a note when the loader hasn't run yet — the client
// renders nothing and shows the note instead of erroring.
//
// Auth: any authenticated session (field-agent / management) — same gate as
// api/spatial.js. api_keys scopes already reserve boundaries:read / spatial:read.

import { neon } from '@neondatabase/serverless';
import { authenticate } from './auth-utils.js';

const CACHE_TTL = 10 * 60 * 1000; // 10 min — HDX layers are static reference data
const CACHE = new Map();          // cacheKey -> { expires, payload }

const LAYERS = ['subcounties', 'facilities', 'rivers', 'waterbodies', 'roads', 'settlements'];
const LAYER_LABELS = {
  subcounties: 'Subcounty boundaries',
  facilities: 'Health facilities',
  rivers: 'Rivers',
  waterbodies: 'Water bodies',
  roads: 'Roads',
  settlements: 'Settlements',
};
// Payload safety caps — enforced in SQL (roads/settlements are optional loader
// flags and can be tens of thousands of features; the map renders a bounded set).
const CAP = { roads: 3000, settlements: 2000 };

function clean(v, max = 120) {
  return String(v == null ? '' : v).trim().slice(0, max);
}

function parseGeom(raw) {
  if (!raw) return null;
  try {
    const g = JSON.parse(raw);
    return g && g.type && g.coordinates ? g : null;
  } catch { return null; }
}

function wrapFeature(id, geometry, props) {
  return { type: 'Feature', id: String(id), properties: props, geometry };
}

function pointFeature(id, lat, lng, props) {
  if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) return null;
  return {
    type: 'Feature', id: String(id), properties: props,
    geometry: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
  };
}

function fc(features) {
  return { type: 'FeatureCollection', features: features.filter(Boolean) };
}

/* ── Layer loaders (each returns { features, note? }) ─────────────────────── */
async function loadSubcounties(sql) {
  const rows = await sql`
    SELECT id, name, admin_level, county, geojson
    FROM admin_units
    WHERE admin_level = 'subcounty' AND county = 'Kericho'
    ORDER BY name
  `;
  const features = rows.map(r => wrapFeature(r.id, parseGeom(r.geojson), {
    id: r.id, name: r.name, level: r.admin_level, county: r.county, type: 'subcounty',
  })).filter(f => f.geometry);
  return { features };
}

async function loadSubcounty(sql, name) {
  const rows = await sql`
    SELECT id, name, admin_level, county, geojson
    FROM admin_units
    WHERE admin_level = 'subcounty' AND county = 'Kericho' AND name ILIKE ${'%' + name + '%'}
    ORDER BY name LIMIT 1
  `;
  if (!rows.length) return { feature: null };
  const r = rows[0];
  return {
    feature: wrapFeature(r.id, parseGeom(r.geojson), {
      id: r.id, name: r.name, level: r.admin_level, county: r.county, type: 'subcounty',
    }),
  };
}

async function loadFacilities(sql) {
  const rows = await sql`
    SELECT id, name, type, owner, status, subcounty, ward, lat, lng
    FROM health_facilities ORDER BY name
  `;
  const features = rows.map(r => pointFeature(r.id, r.lat, r.lng, {
    name: r.name, type: r.type || 'facility', owner: r.owner || '',
    status: r.status || '', subcounty: r.subcounty || '', ward: r.ward || '',
  }));
  return { features };
}

async function loadGeojsonTable(sql, table, limit) {
  // `table` is one of the hardcoded LOADERS keys below (never user input) —
  // identifiers can't be tagged-template parameters, so use sql.unsafe with a
  // whitelisted name (sql.unsafe is part of the @neondatabase/serverless API).
  // `limit` is a hardcoded numeric cap — safe to inline. All three tables
  // share id/name/type/geojson columns.
  const rows = await sql.unsafe(
    `SELECT id, name, type, geojson FROM ${table} ORDER BY name` + (limit ? ` LIMIT ${limit}` : '')
  );
  const features = rows.map(r => wrapFeature(r.id, parseGeom(r.geojson), {
    name: r.name || '', type: r.type || (table === 'rivers' ? 'waterway' : 'water'),
  })).filter(f => f.geometry);
  return { features };
}

async function loadSettlements(sql, limit) {
  const rows = limit
    ? await sql`SELECT id, name, type, lat, lng FROM settlements ORDER BY name LIMIT ${limit}`
    : await sql`SELECT id, name, type, lat, lng FROM settlements ORDER BY name`;
  const features = rows.map(r => pointFeature(r.id, r.lat, r.lng, {
    name: r.name || '', type: r.type || 'settlement',
  }));
  return { features };
}

const LOADERS = {
  subcounties: sql => loadSubcounties(sql),
  facilities: sql => loadFacilities(sql),
  rivers: sql => loadGeojsonTable(sql, 'rivers'),
  waterbodies: sql => loadGeojsonTable(sql, 'water_bodies'),
  roads: sql => loadGeojsonTable(sql, 'roads', CAP.roads),
  settlements: sql => loadSettlements(sql, CAP.settlements),
};

/* ── Cheap SQL summary counts (no GeoJSON parse — summary mode never loads
 * feature geometries, so it stays fast even for the capped heavy layers). ── */
async function summaryLayer(sql, layer, subcounty) {
  if (layer === 'subcounties') {
    const rows = await sql`SELECT COUNT(*)::int AS n FROM admin_units WHERE admin_level = 'subcounty' AND county = 'Kericho'`;
    return { total: rows[0]?.n || 0, byType: {} };
  }
  const table = layer === 'rivers' ? 'rivers' : layer === 'waterbodies' ? 'water_bodies' : layer === 'roads' ? 'roads' : null;
  if (table) {
    const rows = await sql.unsafe(`SELECT type, COUNT(*)::int AS n FROM ${table} GROUP BY type ORDER BY n DESC`);
    const byType = {};
    for (const r of rows) byType[r.type || 'other'] = r.n;
    return { total: rows.reduce((a, r) => a + r.n, 0), byType };
  }
  if (layer === 'facilities') {
    const rows = subcounty
      ? await sql`SELECT type, COUNT(*)::int AS n FROM health_facilities WHERE subcounty ILIKE ${'%' + subcounty + '%'} GROUP BY type ORDER BY n DESC`
      : await sql`SELECT type, COUNT(*)::int AS n FROM health_facilities GROUP BY type ORDER BY n DESC`;
    const byType = {};
    for (const r of rows) byType[r.type || 'other'] = r.n;
    return { total: rows.reduce((a, r) => a + r.n, 0), byType };
  }
  // settlements
  const rows = await sql`SELECT type, COUNT(*)::int AS n FROM settlements GROUP BY type ORDER BY n DESC`;
  const byType = {};
  for (const r of rows) byType[r.type || 'other'] = r.n;
  return { total: rows.reduce((a, r) => a + r.n, 0), byType };
}

async function layerTotals(sql) {
  const totals = {};
  for (const l of LAYERS) {
    totals[l] = (await summaryLayer(sql, l)).total;
  }
  return totals;
}

/* ── Handler ─────────────────────────────────────────────────────────────── */
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'GET only' });
  }
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'DATABASE_URL not configured' });
  }

  const session = await authenticate(req);
  if (!session) return res.status(401).json({ error: 'Not authenticated' });
  if (session.role !== 'field-agent' && session.role !== 'management') {
    return res.status(403).json({ error: 'Insufficient role for spatial layers' });
  }

  const layer = clean(req.query.layer, 40);
  const subcounty = clean(req.query.subcounty, 120);
  const summary = req.query.summary === '1' || req.query.summary === 'true';
  const refresh = req.query.refresh === '1' || req.query.refresh === 'true';

  if (layer && !LAYERS.includes(layer)) {
    return res.status(400).json({ ok: false, error: `Unknown layer '${layer}'`, layers: LAYERS });
  }

  const cacheKey = `${summary ? 's:' : ''}${layer || '*'}:${subcounty}`;
  if (!refresh && CACHE.has(cacheKey)) {
    const hit = CACHE.get(cacheKey);
    if (hit.expires > Date.now()) {
      return res.status(200).json({ ...hit.payload, cached: true });
    }
  }

  const sql = neon(process.env.DATABASE_URL);

  try {
    // ── Summary mode: per-layer totals (optionally one layer, by type) ─────
    if (summary) {
      let payload;
      if (layer) {
        const { total, byType } = await summaryLayer(sql, layer, subcounty);
        payload = {
          ok: true, summary: true, layer,
          label: LAYER_LABELS[layer],
          total,
          byType,
          subcounty: subcounty || null,
          note: total === 0 ? 'HDX layer not loaded yet — run db/load_hdx.js to populate this layer.' : null,
        };
      } else {
        const layers = {};
        const totals = await layerTotals(sql);
        for (const l of LAYERS) layers[l] = { label: LAYER_LABELS[l], total: totals[l] };
        payload = { ok: true, summary: true, layers };
      }
      CACHE.set(cacheKey, { expires: Date.now() + CACHE_TTL, payload });
      return res.status(200).json(payload);
    }

    // ── Single subcounty (fly-to) ──────────────────────────────────────────
    if (layer === 'subcounties' && subcounty) {
      const { feature } = await loadSubcounty(sql, subcounty);
      const payload = { ok: true, layer, subcounty, feature: feature || null };
      CACHE.set(cacheKey, { expires: Date.now() + CACHE_TTL, payload });
      return res.status(200).json(payload);
    }

    // ── Full layer GeoJSON ─────────────────────────────────────────────────
    // Guard the dispatch: a bare GET /api/spatial-layers (no ?layer=) leaves
    // `layer` as '' and the whitelist check above only rejects NON-empty
    // unknowns, so LOADERS[''] is undefined — calling it threw the live 500
    // "LOADERS[layer] is not a function". Answer with the documented 400.
    const loader = LOADERS[layer];
    if (typeof loader !== 'function') {
      return res.status(400).json({
        ok: false,
        error: layer ? `Unknown layer '${layer}'` : 'Missing layer parameter — pass ?layer=<name>',
        layers: LAYERS,
      });
    }
    const limit = CAP[layer] || null;
    const { features, note } = await loader(sql);
    const payload = {
      ok: true, layer,
      label: LAYER_LABELS[layer],
      count: features.length,
      total: features.length,
      truncated: !!limit && features.length >= limit,
      geojson: fc(features),
      note: features.length === 0
        ? 'HDX layer not loaded yet — run db/load_hdx.js to populate this layer.'
        : (note || null),
    };
    CACHE.set(cacheKey, { expires: Date.now() + CACHE_TTL, payload });
    res.setHeader('Cache-Control', 'public, max-age=600');
    return res.status(200).json(payload);
  } catch (err) {
    // Fresh DB without the spatial tables → empty layer, not a 500.
    if (/does not exist/i.test(String(err?.message))) {
      const payload = {
        ok: true, layer, label: LAYER_LABELS[layer] || layer,
        count: 0, total: 0, geojson: fc([]),
        note: 'Spatial tables not loaded — run db/load_hdx.js to populate reference layers.',
      };
      return res.status(200).json(payload);
    }
    console.error('[spatial-layers]', layer, 'Error:', err.message);
    return res.status(500).json({ ok: false, error: err.message });
  }
}
