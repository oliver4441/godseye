#!/usr/bin/env node
/* Database host must be explicit — the production Neon pooler host used to be
   hardcoded here, which made dev/maintenance scripts write to production by
   default. Set NEON_HOST (your Neon pooler host) explicitly. */
function requireNeonHost() {
  const host = process.env.NEON_HOST;
  if (!host) {
    console.error('NEON_HOST is not set. Refusing to guess a database host (no more production-host default). Set NEON_HOST explicitly.');
    process.exit(1);
  }
  return host;
}

/**
 * KEDIS — School coordinate audit & OSM correction
 * -------------------------------------------------
 * Every school's lat/lng is checked against two sources of truth:
 *
 *  1. SANITY — are the coordinates even plausible?
 *       • missing / NaN
 *       • outside Kericho County bounds (KERICHO_BOX, same as scan_new_schools.js)
 *       • lat/lng swap (lng sitting in the lat range and vice versa)
 *
 *  2. OpenStreetMap — the HOTOSM Kenya school mapping carries hundreds of
 *     named amenity=school / kindergarten / college points in Kericho with
 *     real building coordinates. A school whose normalized name matches an
 *     OSM school is corrected to the OSM position (the actual compound),
 *     replacing the census's village-centre GPS that puts pins on fields.
 *
 * Confidence tiers (verdicts):
 *   corrected   — auto-applied: exact identity-key match (abbreviations
 *                 canonicalized, ACADEMY/GIRLS/PRIMARY etc. kept) AND plausibly
 *                 the same school — ≤ 3 km from the seed, or the seed
 *                 coordinate is broken (missing → any distance, out-of-bounds
 *                 → ≤ 15 km) and the match is county-plausible.
 *   review      — human eyes needed: exact match too far to trust (namesake),
 *                 or a fuzzy/typo-level match.
 *   ok          — in-bounds, no OSM match; left untouched.
 *   no-coords / out-of-bounds / swapped — flagged; never auto-fixed without a match.
 *
 * After corrections, exact-duplicate coordinates are fanned out deterministically
 * (ECDE keeps the compound centre, sibling phases ring outward ~40–160 m) using
 * the SAME logic as api/schools.js / db/clean_locations.js, so compounds whose
 * phases all snapped to one OSM point remain individually selectable.
 *
 * Usage:
 *   node db/audit_coordinates.js                 # audit → report (no DB needed)
 *   node db/audit_coordinates.js --apply         # write db/coordinate_corrections.sql
 *                                                # + (if PW_B64 set) Neon DB transaction
 *   node db/audit_coordinates.js --no-fetch      # reuse db/osm_schools_cache.json
 *   node db/audit_coordinates.js --force-fetch   # refresh the OSM cache
 *
 * Outputs:
 *   db/coordinate_audit_report.json   — per-school verdicts + summary
 *   db/coordinate_corrections.sql     — UPDATE statements (review / psql / Neon console)
 *   db/osm_schools_cache.json         — fetched OSM layer (reused on re-runs)
 */
const fs = require('fs');
const path = require('path');

const DB_DIR = __dirname;
const REPORT = path.join(DB_DIR, 'coordinate_audit_report.json');
const SQL_OUT = path.join(DB_DIR, 'coordinate_corrections.sql');
const OSM_CACHE = path.join(DB_DIR, 'osm_schools_cache.json');
const OSM_CACHE_TTL = 12 * 60 * 60 * 1000;

/* Kericho County extents (generous): south Bureti/Soin reach ~-0.68 and
 * north Kipkelion West ~-0.11. The scanner's tighter [-0.62, 0.05] box
 * wrongly flagged ~68 genuine Bureti schools (Tengecha, Kapsinendet…) as
 * out-of-bounds. This box exists to catch CLEARLY wrong coordinates, so it
 * should be generous. */
const KERICHO_BOX = { lat: [-0.70, -0.08], lng: [34.95, 35.70] };
const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.osm.jp/api/interpreter',
];
/* Overpass bbox order is (south, west, north, east) — NOT (west, south, east, north).
 * Getting this wrong silently queries a strip on the other side of the planet
 * (we once pulled Algerian schools). KERICHO_BOX.lat[0] is the south edge. */
const OVERPASS_QUERY = `[out:json][timeout:120];
nwr["amenity"~"^(school|kindergarten|college)$"](${KERICHO_BOX.lat[0]},${KERICHO_BOX.lng[0]},${KERICHO_BOX.lat[1]},${KERICHO_BOX.lng[1]});
out center 300;`;

const ARGS = new Set(process.argv.slice(2));
const APPLY = ARGS.has('--apply');
const NO_FETCH = ARGS.has('--no-fetch');
const FORCE_FETCH = ARGS.has('--force-fetch');

/* ── Name keys ────────────────────────────────────────────────────────────
 * Two levels, because stripping everything (phase + type words) merges
 * DISTINCT schools that share a root — e.g. "KERICHO ACADEMY" vs
 * "KERICHO BOYS BOARDING PRIMARY" both become "KERICHO" and the matcher
 * once snapped one school to a namesake 50 km away.
 *
 * identityKey — abbreviations canonicalized, only SCHOOL/SCH removed;
 * ACADEMY/GIRLS/BOYS/BOARDING/PRIMARY/SECONDARY are kept as identity, so
 * "KERICHO ACADEMY" and "KERICHO BOYS BOARDING PRIMARY" stay distinct.
 */
function identityKey(n) {
  return String(n || '').toUpperCase()
    .replace(/\bPRI\b/g, 'PRIMARY')
    .replace(/\bSEC\b/g, 'SECONDARY')
    .replace(/\b(ACA|ACAD)\b/g, 'ACADEMY')
    .replace(/\bNUR\b/g, 'NURSERY')
    .replace(/\bECD(E)?\b/g, 'ECDE')
    .replace(/\bPRE[- ]?(PRIMARY)?\b/g, 'ECDE')
    .replace(/\bPREP\b/g, 'ECDE')
    .replace(/\b(SCHOOL|SCH)\b/g, '')
    .replace(/[^A-Z0-9]/g, '');
}

/* ── Levenshtein distance (small strings only) ────────────────────────── */
function levenshtein(a, b) {
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 2) return 3; // early exit — we only care about ≤ 2
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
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

/* ── Deterministic de-overlap — keep in sync with api/schools.js ──────── */
const PHASE_ORDER = { ECDE: 0, Primary: 1, Secondary: 2, 'Adult Education': 3, College: 4, Polytechnic: 5, 'Non-Formal': 6 };
const RING = [[0,0],[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1],[2,0],[0,2],[-2,0],[0,-2]];
function deoverlap(rows) {
  const groups = new Map();
  rows.forEach(s => {
    const key = Number(s.lat).toFixed(6) + ',' + Number(s.lng).toFixed(6);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(s);
  });
  groups.forEach(group => {
    if (group.length < 2) return;
    group.sort((a, b) => (PHASE_ORDER[a.phase] ?? 9) - (PHASE_ORDER[b.phase] ?? 9) || Number(a.id) - Number(b.id));
    const baseLat = Number(group[0].lat), baseLng = Number(group[0].lng);
    group.forEach((s, i) => {
      if (i === 0) return;
      const [dx, dy] = RING[i % RING.length];
      const ring = Math.floor(i / RING.length);
      const scale = 0.0004 * (ring + 1);
      s.lat = Number((baseLat + dy * scale).toFixed(6));
      s.lng = Number((baseLng + dx * scale).toFixed(6));
    });
  });
  return rows;
}

/* ── Sanity checks ────────────────────────────────────────────────────── */
function sanityIssue(s) {
  const lat = Number(s.lat), lng = Number(s.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return 'no-coords';
  if (lat < KERICHO_BOX.lat[0] || lat > KERICHO_BOX.lat[1] || lng < KERICHO_BOX.lng[0] || lng > KERICHO_BOX.lng[1]) return 'out-of-bounds';
  // Swapped lat/lng? e.g. lng reads like a Kenyan latitude (-2..1) and lat reads like a Kenyan longitude (34..38)
  if (lng > -3 && lng < 1 && lat > 34 && lat < 38) return 'swapped';
  return null;
}

/* ── Load schools: live DB (PW_B64) or seed module ────────────────────── */
async function loadSchools() {
  const pw_b64 = process.env.PW_B64;
  if (pw_b64) {
    const { Client } = require('pg');
    const pw = Buffer.from(pw_b64, 'base64').toString();
    const client = new Client({
      host: requireNeonHost(),
      database: process.env.NEON_DATABASE || 'neondb',
      user: process.env.NEON_USER || 'neondb_owner',
      password: pw,
      port: process.env.NEON_PORT ? parseInt(process.env.NEON_PORT, 10) : 5432,
      ssl: { rejectUnauthorized: false }
    });
    await client.connect();
    const r = await client.query(
      "SELECT id, name, phase, lat, lng, address, constituency_id AS constituency FROM schools ORDER BY id"
    );
    await client.end();
    return { schools: r.rows, source: 'db' };
  }
  const { pathToFileURL } = await import('url');
  const mod = await import(pathToFileURL(path.join(DB_DIR, '..', 'api', 'seed-real-data.js')).href);
  return {
    schools: mod.SCHOOLS.map(s => ({
      id: s.id, name: s.name, phase: s.phase, lat: s.lat, lng: s.lng,
      address: s.address || '', constituency: s.constituency || ''
    })),
    source: 'seed'
  };
}

/* ── Fetch OSM schools (multi-mirror, cached) ─────────────────────────── */
function overpassFetch(endpoint, query, timeoutMs) {
  return new Promise((resolve, reject) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'KEDIS/1.0 (Kericho County school monitoring; kedis@gov.ke)',
      },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    })
      .then(async res => {
        if (!res.ok) throw new Error(`Overpass ${res.status}`);
        const data = await res.json();
        if (!Array.isArray(data.elements)) throw new Error('Unexpected Overpass payload');
        resolve(data.elements);
      })
      .catch(err => { clearTimeout(timer); reject(err); })
      .finally(() => clearTimeout(timer));
  });
}

async function fetchOsmSchools() {
  if (fs.existsSync(OSM_CACHE) && !FORCE_FETCH) {
    const cached = JSON.parse(fs.readFileSync(OSM_CACHE, 'utf8'));
    // Schema guard: caches written before the `key` rename (old `norm` field)
    // would silently match nothing — treat them as stale and refetch.
    const cachedSchools = Array.isArray(cached.schools) ? cached.schools : [];
    const schemaOk = cachedSchools.length && cachedSchools.every(s => typeof s.key === 'string' && typeof s.name === 'string');
    if (schemaOk && Date.now() - (cached.fetchedAt || 0) < OSM_CACHE_TTL) {
      console.log(`  using cached OSM layer (${cachedSchools.length} schools, fetched ${new Date(cached.fetchedAt).toISOString()})`);
      return cachedSchools;
    }
  }
  if (NO_FETCH) {
    if (fs.existsSync(OSM_CACHE)) return JSON.parse(fs.readFileSync(OSM_CACHE, 'utf8')).schools || [];
    throw new Error('--no-fetch set but no OSM cache found');
  }

  let lastErr = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    // Public Overpass mirrors are flaky and rate-limit aggressively — try each
    // twice with a short backoff before moving to the next mirror.
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        console.log(`  fetching OSM schools from ${endpoint} (attempt ${attempt}/2) …`);
        const elements = await overpassFetch(endpoint, OVERPASS_QUERY, 100_000);
      const schools = elements
        .map(el => {
          const lat = el.type === 'node' ? el.lat : (el.center && el.center.lat);
          const lng = el.type === 'node' ? el.lon : (el.center && el.center.lon);
          const name = (el.tags && el.tags.name) || '';
          if (!Number.isFinite(lat) || !Number.isFinite(lng) || !name) return null;
          return {
            id: `${el.type}/${el.id}`,
            name,
            key: identityKey(name),
            lat: Number(Number(lat).toFixed(6)),
            lng: Number(Number(lng).toFixed(6)),
          };
        })
        .filter(Boolean);
      // Dedupe (ways + nodes can both carry a school)
      const seen = new Set();
      const uniq = schools.filter(s => {
        const k = `${s.key}|${s.lat.toFixed(5)},${s.lng.toFixed(5)}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
        fs.writeFileSync(OSM_CACHE, JSON.stringify({ fetchedAt: Date.now(), schools: uniq }, null, 2));
        console.log(`  → ${uniq.length} named OSM schools cached`);
        return uniq;
      } catch (err) {
        lastErr = err;
        console.warn(`    attempt ${attempt} failed: ${err.message}`);
        await new Promise(r => setTimeout(r, 5000)); // backoff before retry/next mirror
      }
    }
  }
  throw lastErr || new Error('All Overpass mirrors failed');
}

/* ── Matching ─────────────────────────────────────────────────────────── */
function matchOsm(school, osmSchools) {
  const key = identityKey(school.name);
  if (!key) return null;

  const exact = osmSchools.filter(o => o.key === key);
  let fuzzy = [];
  if (!exact.length) {
    fuzzy = osmSchools.filter(o => {
      if (!o.key) return false;
      if (levenshtein(key, o.key) <= 2) return true;                 // typo-level
      if (key.length >= 6 && o.key.length >= 6 && (key.includes(o.key) || o.key.includes(key))) return true;
      return false;
    });
  }

  const pool = exact.length ? exact : fuzzy;
  if (!pool.length) return null;

  // nearest candidate
  let best = null;
  for (const o of pool) {
    const d = haversineKm(school.lat, school.lng, o.lat, o.lng);
    if (!best || d < best.distanceKm) best = { ...o, distanceKm: d };
  }

  const issue = sanityIssue(school);
  const isExact = exact.length > 0;

  /* No seed coordinates at all → distance is meaningless (NaN); any exact
   * identity match IS the school. */
  if (issue === 'no-coords') {
    if (isExact) return { verdict: 'corrected', reason: `exact OSM name match (${best.name}) — seed had no coordinates`, osm: best, issue };
    return null;
  }

  const broken = issue === 'out-of-bounds';

  /* Auto-apply (corrected) rules — an exact identity-key match is only
   * trusted when it is plausibly the SAME school:
   *   • within 3 km of the seed   (census GPS is village-level: same school)
   *   • seed coordinate broken AND within 15 km (a county-plausible fix)
   * Anything further is a namesake → human review. */
  if (isExact && (best.distanceKm <= 3 || (broken && best.distanceKm <= 15))) {
    return { verdict: 'corrected', reason: `exact OSM name match (${best.name}), ${best.distanceKm.toFixed(2)} km`, osm: best, issue };
  }
  if (isExact) {
    return { verdict: 'review', reason: `exact OSM name match ${best.distanceKm.toFixed(2)} km away — possible namesake`, osm: best, issue };
  }
  if (best.distanceKm <= 10) {
    return { verdict: 'review', reason: `fuzzy OSM match (${best.name}), ${best.distanceKm.toFixed(2)} km — verify before applying`, osm: best, issue };
  }
  return null; // far fuzzy match — noise, ignore
}

/* ── Main ─────────────────────────────────────────────────────────────── */
(async () => {
  console.log(`KEDIS coordinate audit — mode: ${APPLY ? 'APPLY' : 'DRY RUN'} (--apply to write)`);

  const { schools, source } = await loadSchools();
  console.log(`Loaded ${schools.length} schools (source: ${source}).`);

  // 1. Sanity pass
  const issues = new Map();
  schools.forEach(s => {
    const issue = sanityIssue(s);
    if (issue) issues.set(String(s.id), issue);
  });
  const issueCounts = {};
  issues.forEach(v => { issueCounts[v] = (issueCounts[v] || 0) + 1; });
  console.log('Sanity:', Object.keys(issueCounts).length ? JSON.stringify(issueCounts) : 'all coordinates plausible ✓');

  // 2. OSM layer
  let osmSchools = [];
  try {
    osmSchools = await fetchOsmSchools();
  } catch (err) {
    console.warn(`\n⚠ OSM fetch failed (${err.message}) — report will contain sanity findings only.`);
    console.warn(`  Re-run later, or pass --no-fetch once a cache exists.`);
  }

  // 3. Match + correct
  const rows = schools.map(s => ({ ...s }));
  const verdicts = {};
  const details = new Map();
  if (osmSchools.length) {
    for (const s of rows) {
      const m = matchOsm(s, osmSchools);
      const issue = sanityIssue(s);
      if (m && m.verdict === 'corrected') {
        const oldLat = s.lat, oldLng = s.lng;
        s.lat = m.osm.lat; s.lng = m.osm.lng;
        s._osm = m.osm;
        s._oldLat = oldLat; s._oldLng = oldLng;
        s._moveKm = m.osm.distanceKm;
        details.set(String(s.id), m);
        verdicts.corrected = (verdicts.corrected || 0) + 1;
      } else if (m && m.verdict === 'review') {
        details.set(String(s.id), m);
        verdicts.review = (verdicts.review || 0) + 1;
      } else if (issue) {
        // flagged, no fix available
        details.set(String(s.id), { verdict: issue, reason: issue, osm: null });
        verdicts[issue] = (verdicts[issue] || 0) + 1;
      } else {
        verdicts.ok = (verdicts.ok || 0) + 1;
      }
    }
  } else {
    // No OSM data — report sanity issues only
    for (const s of rows) {
      const issue = sanityIssue(s);
      if (issue) {
        details.set(String(s.id), { verdict: issue, reason: issue, osm: null });
        verdicts[issue] = (verdicts[issue] || 0) + 1;
      } else verdicts.ok = (verdicts.ok || 0) + 1;
    }
  }

  // 4. De-overlap compounds that collapsed onto one OSM point
  deoverlap(rows);

  // 5. Compute final change set (OSM corrections + de-overlap moves)
  const changed = [];
  rows.forEach((s, i) => {
    const orig = schools[i];
    if (Number(orig.lat).toFixed(6) !== Number(s.lat).toFixed(6) || Number(orig.lng).toFixed(6) !== Number(s.lng).toFixed(6)) {
      changed.push(s);
    }
  });
  const osmCorrections = changed.filter(s => s._osm).length;
  const deoverlapMoves = changed.length - osmCorrections;

  console.log(`\nSummary: ${JSON.stringify(verdicts)}`);
  if (changed.length) {
    console.log(`Changes: ${changed.length} school(s) will move — ${osmCorrections} OSM corrections, ${deoverlapMoves} de-overlap moves (idempotent with api/schools.js)`);
  } else {
    console.log('No coordinate changes needed. ✓');
  }

  // 6. Report (per-school verdicts, only non-ok rows + corrected list)
  const reportRows = [];
  rows.forEach((s, i) => {
    const d = details.get(String(s.id));
    const orig = schools[i];
    const moved = Number(orig.lat).toFixed(6) !== Number(s.lat).toFixed(6) || Number(orig.lng).toFixed(6) !== Number(s.lng).toFixed(6);
    reportRows.push({
      id: s.id,
      name: s.name,
      phase: s.phase || '',
      constituency: s.constituency || '',
      verdict: d ? d.verdict : (moved ? 'deoverlapped' : 'ok'),
      reason: d ? d.reason : (moved ? 'de-overlap move' : ''),
      oldLat: orig.lat, oldLng: orig.lng,
      newLat: s.lat, newLng: s.lng,
      moveKm: d && d.osm ? d.osm.distanceKm : null,
      osmName: d && d.osm ? d.osm.name : null,
      osmId: d && d.osm ? d.osm.id : null,
    });
  });

  const report = {
    generatedAt: new Date().toISOString(),
    source,
    osmSchoolCount: osmSchools.length,
    summary: verdicts,
    osmCorrections,
    deoverlapMoves,
    changeCount: changed.length,
    schools: reportRows.filter(r => r.verdict !== 'ok'),
  };
  fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));
  console.log(`Report → ${REPORT}`);

  // 7. SQL output
  if (changed.length) {
    const lines = [
      `-- KEDIS school coordinate corrections (generated ${new Date().toISOString()})`,
      `-- Source: ${source} · ${osmCorrections} OSM corrections · ${deoverlapMoves} de-overlap moves`,
      `-- Review then run via psql or the Neon SQL console.`,
      ``,
    ];
    changed.forEach(s => {
      lines.push(`UPDATE schools SET lat = ${s.lat}, lng = ${s.lng} WHERE id = ${s.id}; -- ${String(s.name).replace(/;/g, ',')}${s._osm ? ` (OSM: ${s._osm.name})` : ' (de-overlap)'}`);
    });
    fs.writeFileSync(SQL_OUT, lines.join('\n') + '\n');
    console.log(`SQL   → ${SQL_OUT} (${changed.length} UPDATE statements)`);
  }

  // 8. Sample of corrections
  const sample = changed.filter(s => s._osm).slice(0, 10);
  if (sample.length) {
    console.log('\nSample OSM corrections:');
    sample.forEach(s => {
      console.log(`  #${s.id} ${s.name}  ${s._oldLat},${s._oldLng} → ${s.lat},${s.lng}  (${s._moveKm.toFixed(2)} km → ${s._osm.name})`);
    });
  }

  // 9. Apply
  if (APPLY && changed.length) {
    const pw_b64 = process.env.PW_B64;
    if (!pw_b64) {
      console.log('\n[apply] PW_B64 not set — corrections written to coordinate_corrections.sql only.');
      console.log('        Run it in Neon (psql/console), then re-run this script to confirm 0 changes.');
      process.exit(0);
    }
    const { Client } = require('pg');
    const pw = Buffer.from(pw_b64, 'base64').toString();
    const client = new Client({
      host: requireNeonHost(),
      database: process.env.NEON_DATABASE || 'neondb',
      user: process.env.NEON_USER || 'neondb_owner',
      password: pw,
      port: process.env.NEON_PORT ? parseInt(process.env.NEON_PORT, 10) : 5432,
      ssl: { rejectUnauthorized: false }
    });
    await client.connect();
    try {
      await client.query('BEGIN');
      for (const s of changed) {
        await client.query('UPDATE schools SET lat=$1, lng=$2 WHERE id=$3', [s.lat, s.lng, s.id]);
      }
      await client.query('COMMIT');
      console.log(`\n[apply] Committed ${changed.length} coordinate updates to Neon. ✓`);
    } catch (e) {
      await client.query('ROLLBACK');
      console.error(`\n[apply] FAILED — rolled back: ${e.message}`);
      process.exit(1);
    } finally {
      await client.end();
    }
  } else if (APPLY) {
    console.log('\n[apply] Nothing to apply — all coordinates already correct. ✓');
  }
})().catch(e => { console.error(e); process.exit(1); });
