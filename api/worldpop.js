// KEDIS — WorldPop Population API (proxy + cache + choropleth)
// ---------------------------------------------------------------------------
// GET /api/worldpop?op=<op>&…        (query params)
// POST /api/worldpop                 (JSON body { op, … } — VIA-friendly)
//
// Ops:
//   probe        → WorldPop reachability + cache health
//   unit         → population estimate for one admin unit (id | name | lat/lng)
//   choropleth   → all Kericho subcounties with density + polygons (heatmap data)
//   refresh      → force a re-fetch (used by the seed script / after cache expiry)
//
// Data flow (verified against the live service 2026-08-03):
//   1. Submit a task   POST https://api.worldpop.org/v1/wopr/polytotal
//      form: iso3=KEN&ver=<version>&geojson=<polygon>   → { taskid }
//      (legacy alt:    GET https://api.worldpop.org/v1/services/stats?dataset=
//      wpgppop&iso3=KEN&year=2020&geojson=… — same /v1/tasks polling, used as a
//      fallback when the WOPR submit rejects the version.)
//   2. Poll a task     GET https://api.worldpop.org/v1/tasks/{taskid}
//      → { status: created|started|finished, error, error_message,
//          data: { total: [N1, N2, …] } }   — total = posterior samples.
//      Population = mean of samples; 95% CI = 2.5/97.5 percentiles.
//
// The WorldPop queue is asynchronous and was observed stalled on 2026-08-03.
// This API is therefore cache-first (population_stats, 90-day freshness) and
// never long-polls inside a request: a cold unit returns { pending:true,
// taskid } and the client re-polls with ?op=unit&taskid=… (or the seed script
// db/load_worldpop.js polls to completion). Results are UPSERTed into
// population_stats (UNIQUE(admin_unit_id, source, year)).
//
// Auth: any authenticated field-agent / management session (same gate as
// api/spatial.js). Source attribution: WorldPop (wpgp/wopr).
//
// Env (read lazily — Workers populate env per-request):
//   DATABASE_URL          required (Neon)
//   WORLDPOP_VER          WOPR version, default "1.2"
//   WORLDPOP_YEAR         stored census year, default 2020
//   WORLDPOP_ISO3         default "KEN"

import { neon } from '@neondatabase/serverless';
import { authenticate } from './auth-utils.js';

const WP_BASE = 'https://api.worldpop.org/v1';
const FRESH_MS = 90 * 24 * 60 * 60 * 1000; // 90 days
const POLL_ATTEMPTS = 3;                  // in-request poll budget (≤ ~6 s)
const POLL_DELAY_MS = 1800;

function num(v, fallback) {
  if (v === null || v === undefined || v === '') return fallback; // Number(null) is 0 — must not fake data
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}
function clean(v, max = 200) { return String(v == null ? '' : v).trim().slice(0, max); }
const env = () => ({
  ver: process.env.WORLDPOP_VER || '1.2',
  year: parseInt(process.env.WORLDPOP_YEAR || '2020', 10) || 2020,
  iso3: (process.env.WORLDPOP_ISO3 || 'KEN').toUpperCase().slice(0, 3),
});

/* ── WorldPop HTTP (exported for db/load_worldpop.js) ─────────────────────── */
export async function submitWorldpopTask(geojson, { ver = '1.2', iso3 = 'KEN' } = {}) {
  const body = new URLSearchParams();
  body.set('iso3', iso3);
  body.set('ver', ver);
  body.set('geojson', typeof geojson === 'string' ? geojson : JSON.stringify(geojson));
  const r = await fetch(`${WP_BASE}/wopr/polytotal`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    signal: AbortSignal.timeout(20000),
  });
  const j = await r.json().catch(() => ({}));
  if (!j.taskid) {
    // WOPR may reject an unknown version → fall back to the legacy stats
    // service (dataset=wpgppop, same /v1/tasks queue).
    const qs = new URLSearchParams({
      dataset: 'wpgppop', iso3, year: String(env().year), geojson: JSON.stringify(geojson), pixels: '1000',
    });
    const r2 = await fetch(`${WP_BASE}/services/stats?${qs.toString()}`, { signal: AbortSignal.timeout(20000) });
    const j2 = await r2.json().catch(() => ({}));
    if (!j2.taskid) throw new Error(`WorldPop submit failed: ${j.error_message || j2.error_message || 'no task id'}`);
    return { taskid: j2.taskid, engine: 'legacy-stats' };
  }
  return { taskid: j.taskid, engine: 'wopr' };
}

export async function pollWorldpopTask(taskid) {
  const r = await fetch(`${WP_BASE}/tasks/${encodeURIComponent(taskid)}`, { signal: AbortSignal.timeout(15000) });
  return r.json().catch(() => ({}));
}

/* Posterior samples → mean + 95% CI. */
export function summarizeSamples(samples) {
  const s = (samples || []).map(Number).filter(Number.isFinite);
  if (!s.length) return null;
  const sorted = [...s].sort((a, b) => a - b);
  const mean = s.reduce((a, b) => a + b, 0) / s.length;
  const pct = q => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(q * sorted.length)))];
  return { mean, lo: pct(0.025), hi: pct(0.975), samples: s.length };
}

/* Planar shoelace area (deg² → km², cos-scaled) — good to ±5% at county scale. */
export function geojsonAreaKm2(geom) {
  if (!geom || !geom.coordinates) return null;
  const rings = [];
  if (geom.type === 'Polygon') rings.push(...geom.coordinates);
  else if (geom.type === 'MultiPolygon') for (const p of geom.coordinates) rings.push(...p);
  else return null;
  let latSum = 0, n = 0;
  for (const ring of rings) for (const c of ring) { latSum += c[1]; n++; }
  const meanLat = latSum / Math.max(1, n);
  let totalDeg2 = 0;
  for (const ring of rings) {
    let a = 0;
    for (let i = 0; i < ring.length - 1; i++) {
      a += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
    }
    totalDeg2 += Math.abs(a) / 2;
  }
  const kmPerDeg = 111.32 * Math.cos((meanLat * Math.PI) / 180);
  return (totalDeg2 * kmPerDeg * kmPerDeg) || null;
}

/* ── DB helpers ──────────────────────────────────────────────────────────── */
async function upsertPopulation(sql, unitId, { population, densityKm2, year, source = 'worldpop' }) {
  await sql`
    INSERT INTO population_stats (admin_unit_id, source, year, population, density_km2)
    VALUES (${unitId}, ${source}, ${year}, ${population}, ${densityKm2})
    ON CONFLICT (admin_unit_id, source, year)
    DO UPDATE SET population = EXCLUDED.population, density_km2 = EXCLUDED.density_km2, fetched_at = now()
  `;
}

async function cachedPopulation(sql, unitId, { source = 'worldpop' } = {}) {
  const rows = await sql`
    SELECT population, density_km2, year, fetched_at
    FROM population_stats
    WHERE admin_unit_id = ${unitId} AND source = ${source}
    ORDER BY year DESC LIMIT 1
  `;
  const r = rows[0];
  if (!r) return null;
  const fresh = Date.now() - new Date(r.fetched_at).getTime() < FRESH_MS;
  return {
    population: num(r.population, null), densityKm2: num(r.density_km2, null),
    year: r.year, cached: true, fresh,
    fetchedAt: new Date(r.fetched_at).toISOString(),
  };
}

/* Submit + poll within a small budget (≤ ~6 s — Cloudflare Workers wall clock).
 * Returns { pending:true, taskid } when the queue is slow; the client re-polls
 * via ?taskid= (or db/load_worldpop.js seeds to completion). */
async function submitAndAwait(sql, unit) {
  const areaKm2 = geojsonAreaKm2(unit.geojson ? JSON.parse(unit.geojson) : null);
  const { ver, iso3 } = env();
  const { taskid, engine } = await submitWorldpopTask(unit.geojson, { ver, iso3 });

  for (let i = 0; i < POLL_ATTEMPTS; i++) {
    if (i > 0) await new Promise(r => setTimeout(r, POLL_DELAY_MS));
    const t = await pollWorldpopTask(taskid);
    if (t.status === 'finished') {
      const sum = summarizeSamples(t.data && t.data.total);
      if (sum && Number.isFinite(sum.mean)) {
        const densityKm2 = areaKm2 && areaKm2 > 0 ? sum.mean / areaKm2 : null;
        await upsertPopulation(sql, unit.id, { population: sum.mean, densityKm2, year: env().year, source: 'worldpop' });
        inflight.delete(unit.id); pendingByUnit.delete(unit.id);
        return {
          ready: true, taskid, engine,
          population: sum.mean, densityKm2, areaKm2, year: env().year,
          confidence95: [sum.lo, sum.hi], samples: sum.samples,
        };
      }
    }
    if (t.status === 'failed' || t.error) {
      throw new Error(`WorldPop task failed: ${t.error_message || 'unknown error'}`);
    }
  }
  return { pending: true, taskid, engine, areaKm2 };
}

function unitPolygon(unit) {
  try { return unit.geojson ? JSON.parse(unit.geojson) : null; } catch (_) { return null; }
}

/* ── Handler ─────────────────────────────────────────────────────────────── */
export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'GET or POST only' });
  }
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'DATABASE_URL not configured' });
  }
  const session = await authenticate(req);
  if (!session) return res.status(401).json({ error: 'Not authenticated' });
  if (session.role !== 'field-agent' && session.role !== 'management') {
    return res.status(403).json({ error: 'Insufficient role for population queries' });
  }

  const args = { ...req.query };
  if (req.method === 'POST' && req.body && typeof req.body === 'object') Object.assign(args, req.body);
  const op = clean(args.op, 60);
  const sql = neon(process.env.DATABASE_URL);

  try {
    switch (op) {
      case 'probe': {
        const units = await sql`SELECT COUNT(*)::int AS n FROM population_stats WHERE source = 'worldpop'`;
        return res.json({
          ok: true, op,
          cachedUnits: units[0]?.n || 0,
          source: 'WorldPop (WOPR polytotal / legacy stats)',
          note: 'The WorldPop task queue is asynchronous; first requests for a unit return pending and the client re-polls (or run db/load_worldpop.js to seed).',
        });
      }

      case 'unit': {
        let unit = null;
        const unitId = clean(args.unit, 120);
        const name = clean(args.name, 120);
        const lat = num(args.lat, NaN), lng = num(args.lng, NaN);

        if (unitId) {
          const rows = await sql`SELECT id, name, admin_level, county, geojson FROM admin_units WHERE id = ${unitId} LIMIT 1`;
          unit = rows[0] || null;
        }
        if (!unit && name) {
          const rows = await sql`SELECT id, name, admin_level, county, geojson FROM admin_units WHERE name ILIKE ${'%' + name + '%'} AND admin_level IN ('subcounty','ward','county') ORDER BY admin_level DESC LIMIT 1`;
          unit = rows[0] || null;
        }
        if (!unit && Number.isFinite(lat) && Number.isFinite(lng)) {
          // Point → containing admin unit (PostGIS exact when enabled, bbox otherwise)
          let rows = [];
          try {
            rows = await sql`SELECT id, name, admin_level, county, geojson FROM admin_units
              WHERE geom IS NOT NULL AND ST_Contains(geom, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326))
              ORDER BY admin_level DESC LIMIT 1`;
          } catch (_) { /* PostGIS unavailable */ }
          if (!rows.length) {
            rows = await sql`SELECT id, name, admin_level, county, geojson FROM admin_units
              WHERE bounds_sw_lat IS NOT NULL AND bounds_sw_lat <= ${lat} AND bounds_ne_lat >= ${lat}
                AND bounds_sw_lng <= ${lng} AND bounds_ne_lng >= ${lng}
              ORDER BY admin_level DESC LIMIT 1`;
          }
          unit = rows[0] || null;
        }
        if (!unit) return res.status(404).json({ ok: false, op, error: 'Admin unit not found — pass unit id, name, or lat/lng' });

        // Resume an in-flight task (client re-polls after a pending response).
        const taskid = clean(args.taskid, 120);
        if (taskid) {
          const t = await pollWorldpopTask(taskid);
          if (t.status === 'finished') {
            const sum = summarizeSamples(t.data && t.data.total);
            if (sum && Number.isFinite(sum.mean)) {
              const areaKm2 = geojsonAreaKm2(unitPolygon(unit));
              const densityKm2 = areaKm2 && areaKm2 > 0 ? sum.mean / areaKm2 : null;
              await upsertPopulation(sql, unit.id, { population: sum.mean, densityKm2, year: env().year });
              inflight.delete(unit.id); pendingByUnit.delete(unit.id);
              return res.json({
                ok: true, op, unit: { id: unit.id, name: unit.name, level: unit.admin_level, county: unit.county },
                polygon: unitPolygon(unit),
                population: sum.mean, densityKm2, areaKm2, year: env().year,
                confidence95: [sum.lo, sum.hi], source: 'WorldPop (WOPR)', cached: false,
              });
            }
          }
          if (t.error && t.status !== 'created' && t.status !== 'started') {
            return res.status(502).json({ ok: false, op, error: `WorldPop task failed: ${t.error_message || 'unknown'}` });
          }
          return res.json({ ok: true, op, pending: true, taskid, unit: { id: unit.id, name: unit.name, level: unit.admin_level }, note: 'WorldPop is still computing this area — poll again in a minute.' });
        }

        const cached = await cachedPopulation(sql, unit.id);
        if (cached && cached.fresh) {
          return res.json({ ok: true, op, cached: true, unit: { id: unit.id, name: unit.name, level: unit.admin_level, county: unit.county }, polygon: unitPolygon(unit), ...cached, source: 'WorldPop' });
        }

        const out = await submitAndAwait(sql, unit);
        if (out.ready) {
          return res.json({ ok: true, op, cached: false, unit: { id: unit.id, name: unit.name, level: unit.admin_level, county: unit.county }, polygon: unitPolygon(unit), ...out, source: 'WorldPop (WOPR)' });
        }
        return res.json({ ok: true, op, pending: true, unit: { id: unit.id, name: unit.name, level: unit.admin_level, county: unit.county }, ...out, note: 'WorldPop is computing — poll again in a minute or run db/load_worldpop.js to seed.' });
      }

      case 'choropleth': {
        const rows = await sql`
          SELECT au.id, au.name, au.county, au.geojson,
                 ps.population, ps.density_km2, ps.year
          FROM admin_units au
          LEFT JOIN population_stats ps ON ps.admin_unit_id = au.id AND ps.source = 'worldpop'
          WHERE au.admin_level = 'subcounty' AND au.county = 'Kericho'
          ORDER BY au.name
        `;
        const features = [], units = [], pending = [], submits = [];
        for (const r of rows) {
          const densityKm2 = num(r.density_km2, null);
          const population = num(r.population, null);
          units.push({ id: r.id, name: r.name, population, densityKm2, year: r.year, cached: population != null });
          if (r.geojson) {
            features.push({
              type: 'Feature',
              properties: { id: r.id, name: r.name, population, densityKm2, year: r.year },
              geometry: JSON.parse(r.geojson),
            });
          }
          // Cold + not already in flight + has a polygon → submit (awaited so the
          // response carries taskids; null-geojson units are skipped).
          if (population == null && !inflight.has(r.id) && r.geojson) {
            inflight.set(r.id, true);
            submits.push(submitWorldpopTask(r.geojson, env()).then(({ taskid }) => {
              if (taskid) pendingByUnit.set(r.id, taskid);
            }).catch(() => { inflight.delete(r.id); }));
          }
          if (population == null && pendingByUnit.has(r.id)) pending.push({ id: r.id, name: r.name, taskid: pendingByUnit.get(r.id) });
        }
        await Promise.allSettled(submits);
        // Refresh pending now that the submits resolved (taskids are available).
        for (const u of units) {
          if (u.population == null && pendingByUnit.has(u.id) && !pending.some(p => p.id === u.id)) {
            pending.push({ id: u.id, name: u.name, taskid: pendingByUnit.get(u.id) });
          }
        }
        const ready = rows.every(r => num(r.population, null) != null);
        return res.json({
          ok: true, op, ready, count: units.length,
          units, pending, geojson: { type: 'FeatureCollection', features },
          note: ready ? 'All Kericho subcounties cached.' : 'Some subcounties are still being computed by WorldPop — poll op=unit with their taskid (or seed via db/load_worldpop.js).',
        });
      }

      case 'refresh': {
        const unitId = clean(args.unit, 120);
        if (unitId) {
          const rows = await sql`SELECT id, name, admin_level, county, geojson FROM admin_units WHERE id = ${unitId} LIMIT 1`;
          if (!rows.length) return res.status(404).json({ ok: false, op, error: 'Admin unit not found' });
          const out = await submitAndAwait(sql, rows[0]);
          return res.json({ ok: true, op, unit: rows[0].id, ...out });
        }
        // Submit fresh tasks for every Kericho subcounty (non-blocking — the
        // seed CLI db/load_worldpop.js polls them to completion).
        const units = await sql`SELECT id, name, geojson FROM admin_units WHERE admin_level = 'subcounty' AND county = 'Kericho'`;
        const submitted = [];
        for (const u of units) {
          if (!u.geojson || inflight.has(u.id)) continue;
          inflight.set(u.id, true);
          try {
            const { taskid } = await submitWorldpopTask(u.geojson, env());
            if (taskid) pendingByUnit.set(u.id, taskid);
            submitted.push({ id: u.id, name: u.name, taskid });
          } catch (e) { inflight.delete(u.id); }
        }
        return res.json({ ok: true, op, submitted, note: 'Fresh WorldPop tasks submitted — poll op=unit with each taskid, or run db/load_worldpop.js to seed to completion.' });
      }

      default:
        return res.status(400).json({ ok: false, op, error: `Unknown op '${op}'`, ops: ['probe', 'unit', 'choropleth', 'refresh'] });
    }
  } catch (err) {
    console.error('[worldpop]', op, 'Error:', err.message);
    return res.status(500).json({ ok: false, op, error: err.message });
  }
}

/* In-flight task dedup (per-isolate — fine for the seed path + client re-poll). */
const inflight = new Map();
const pendingByUnit = new Map();
