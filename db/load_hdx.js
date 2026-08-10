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

// KEDIS — HDX Kenya spatial data loader
// ---------------------------------------------------------------------------
// Downloads the following datasets from the Humanitarian Data Exchange (HDX,
// data.humdata.org) and loads them into the KEDIS spatial tables (see
// db/schema.sql), clipped to Kericho County + a buffer so tables stay small:
//
//   admin_units        cod-ab-ken  (Kenya admin boundaries, GeoJSON — counties
//                                   + subcounties loaded in full: only 337 rows)
//   health_facilities  HOTOSM Kenya health facilities (GeoJSON)
//   rivers             HOTOSM Kenya waterways (GeoJSON)  — line waterways
//   water_bodies       HOTOSM Kenya waterways (GeoJSON)  — polygon water features
//   roads              HOTOSM Kenya roads (GeoPackage)   — OPTIONAL (217 MB zip)
//   settlements        GRID3 Kenya settlement extents (GeoPackage) — OPTIONAL (356 MB)
//
// GeoPackage parsing is done with Node's built-in `node:sqlite` + a small
// self-contained WKB reader — no external GIS dependencies required.
// When PostGIS is enabled (db/enable_postgis.sql), the loader also populates
// the GEOMETRY columns so api/spatial.js uses its exact ST_* path.
//
// Usage (same credentials as db/check.js):
//   PW_B64=<base64> node db/load_hdx.js                # core datasets (admin, health, rivers, water)
//   PW_B64=<base64> node db/load_hdx.js --with-roads --with-settlements   # include the big GPKGs
//   PW_B64=<base64> node db/load_hdx.js --dry-run      # download + parse + clip, print counts, no DB
//   PW_B64=<base64> node db/load_hdx.js --cachedir /tmp/hdx-test --skip-download  # reuse local zips
//
// Env overrides: NEON_HOST, NEON_DATABASE, NEON_USER, NEON_PORT (as db/check.js).
// Without PostGIS it stores GeoJSON + bbox fallbacks and api/spatial.js falls
// back to pure-SQL.

import { Client } from 'pg';
import { execFileSync } from 'child_process';
import { mkdirSync, readdirSync, existsSync, writeFileSync, readFileSync, rmSync } from 'fs';
import { join, basename } from 'path';
import { tmpdir } from 'os';
import { DatabaseSync } from 'node:sqlite';

/* ── Config ───────────────────────────────────────────────────────────────── */
const KERICHO_BBOX = { minLat: -0.6615, minLng: 35.0045, maxLat: 0.0279, maxLng: 35.6750 };
const DEFAULT_BUFFER_DEG = 0.25; // ≈ 28 km at Kericho's latitude

const SOURCES = {
  admin: {
    name: 'cod-ab-ken (admin boundaries)',
    url: 'https://data.humdata.org/dataset/2c0b7571-4bef-4347-9b81-b2174c13f9ef/resource/27fbee5d-19a5-4bb4-8a52-83093271c5bb/download/ken_admin_boundaries.geojson.zip',
    zip: 'ken_admin_boundaries.geojson.zip',
    files: ['ken_admin1.geojson', 'ken_admin2.geojson'],
  },
  health: {
    name: 'HOTOSM Kenya health facilities',
    url: 'https://production-raw-data-api.s3.amazonaws.com/ISO3/KEN/health_facilities/hotosm_ken_health_facilities_osm_geojson.zip',
    zip: 'hotosm_ken_health_facilities_osm_geojson.zip',
    files: ['health_facilities.geojson'],
  },
  waterways: {
    name: 'HOTOSM Kenya waterways',
    url: 'https://production-raw-data-api.s3.amazonaws.com/ISO3/KEN/waterways/hotosm_ken_waterways_osm_geojson.zip',
    zip: 'hotosm_ken_waterways_osm_geojson.zip',
    files: ['waterways.geojson'],
  },
  roads: {
    name: 'HOTOSM Kenya roads (GeoPackage, 217 MB)',
    url: 'https://production-raw-data-api.s3.amazonaws.com/ISO3/KEN/roads/hotosm_ken_roads_osm_gpkg.zip',
    zip: 'hotosm_ken_roads_osm_gpkg.zip',
    gpkg: 'hotosm_ken_roads_osm.gpkg',
    table: 'roads',
  },
  settlements: {
    name: 'GRID3 Kenya settlement extents (GeoPackage, 356 MB)',
    url: 'https://data.humdata.org/dataset/f5714c49-51ce-40a8-9081-83e4d71eb787/resource/affb8c36-0db4-41f1-97b8-aab47027667e/download/grid3_ken_settlement_extents_v3_0.zip',
    zip: 'grid3_ken_settlement_extents_v3_0.zip',
    gpkg: 'GRID3_KEN_settlement_extents_v3_0.gpkg',
    table: 'settlements',
  },
};

const args = {
  withRoads: process.argv.includes('--with-roads'),
  withSettlements: process.argv.includes('--with-settlements'),
  dryRun: process.argv.includes('--dry-run'),
  skipDownload: process.argv.includes('--skip-download'),
  cachedir: (() => { const i = process.argv.indexOf('--cachedir'); return i > -1 ? process.argv[i + 1] : join(tmpdir(), 'kedis-hdx'); })(),
};

function clipBox() {
  const b = KERICHO_BBOX, buf = DEFAULT_BUFFER_DEG;
  return { minLat: b.minLat - buf, minLng: b.minLng - buf, maxLat: b.maxLat + buf, maxLng: b.maxLng + buf };
}
function inBox(lat, lng, box) {
  return lat >= box.minLat && lat <= box.maxLat && lng >= box.minLng && lng <= box.maxLng;
}
function boxIntersects(a, b) {
  return a.minLat <= b.maxLat && a.maxLat >= b.minLat && a.minLng <= b.maxLng && a.maxLng >= b.minLng;
}

/* ── Download / unzip helpers ─────────────────────────────────────────────── */
async function download(url, dest) {
  console.log(`  ↓ downloading ${basename(dest)} …`);
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`Download failed: ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(dest, buf);
  console.log(`  ✓ saved ${(buf.length / 1048576).toFixed(1)} MB`);
}

function unzip(zipPath, outDir) {
  try {
    execFileSync('unzip', ['-o', '-q', zipPath, '-d', outDir], { stdio: 'pipe' });
  } catch (_) {
    // Fallback: python3 zipfile (available on most systems)
    execFileSync('python3', ['-c', `import zipfile,sys; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])`, zipPath, outDir], { stdio: 'pipe' });
  }
}

function ensureSource(key) {
  const src = SOURCES[key];
  mkdirSync(args.cachedir, { recursive: true });
  const zipPath = join(args.cachedir, src.zip);
  if (!args.skipDownload && !existsSync(zipPath)) download(src.url, zipPath);
  const outDir = join(args.cachedir, key);
  if (!existsSync(join(outDir, 'ok'))) {
    rmSync(outDir, { recursive: true, force: true });
    mkdirSync(outDir, { recursive: true });
    unzip(zipPath, outDir);
    writeFileSync(join(outDir, 'ok'), '1');
  }
  return outDir;
}

function readGeoJSON(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

/* ── GeoPackage → GeoJSON (node:sqlite + WKB reader) ──────────────────────── */
// GPKG binary geometry = magic 'GP' (2) + version (1) + flags (1) + srs_id (4)
// + optional envelope (per flags bits 1–3) + WKB. WKB endianness per first byte.
function parseGpkgGeometry(buf) {
  if (!buf || buf.length < 8) return null;
  if (buf[0] !== 0x47 || buf[1] !== 0x50) return null; // 'GP'
  const flags = buf[3];
  const envType = (flags >> 1) & 0x07; // 0 none, 1 xy, 2 xyz, 3 xym, 4 xyzm
  let off = 8;
  const envDims = [0, 2, 3, 3, 4][envType] || 0;
  off += envDims * 8;
  return parseWkb(buf, off);
}

const WKB_TYPES = { 1: 'Point', 2: 'LineString', 3: 'Polygon', 4: 'MultiPoint', 5: 'MultiLineString', 6: 'MultiPolygon' };

function parseWkb(buf, start) {
  let off = start;
  const little = buf[off] === 1;
  off += 1;
  const readU32 = () => { const v = little ? buf.readUInt32LE(off) : buf.readUInt32BE(off); off += 4; return v; };
  const readF64 = () => { const v = little ? buf.readDoubleLE(off) : buf.readDoubleBE(off); off += 8; return v; };
  // Recursive reader — each geometry (incl. Multi* parts, which carry their own
  // byte order + type header) reads its own type so dims stay correct.
  const geom = () => {
    const t = readU32();
    const b = t % 1000; // strip Z/M dimension flags (GPKG is ISO WKB, no SRID flag)
    const d = t >= 3000 ? 4 : t >= 1000 ? 3 : 2;
    const coord = () => { const c = [readF64(), readF64()]; if (d > 2) readF64(); if (d > 3) readF64(); return c; };
    const name = WKB_TYPES[b];
    if (!name) return null;
    if (b === 1) return { type: 'Point', coordinates: coord() };
    if (b === 2) { const n = readU32(); return { type: 'LineString', coordinates: Array.from({ length: n }, coord) }; }
    if (b === 3) {
      const rings = readU32();
      return { type: 'Polygon', coordinates: Array.from({ length: rings }, () => { const n = readU32(); return Array.from({ length: n }, coord); }) };
    }
    // Multi*: base 4 (MultiPoint), 5 (MultiLineString), 6 (MultiPolygon)
    const n = readU32();
    const parts = [];
    for (let i = 0; i < n; i++) {
      off += 1; // each part carries its own byte-order byte (OGC WKB)
      const g = geom();
      if (g) parts.push(g.coordinates);
    }
    return { type: name, coordinates: parts };
  };
  return geom();
}

function readGpkgLayer(gpkgPath, wantedTable) {
  const db = new DatabaseSync(gpkgPath, { readOnly: true });
  try {
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'gpkg%' AND name NOT LIKE 'sqlite%' AND name NOT LIKE 'rtree%'").all().map(r => r.name);
    const table = wantedTable && tables.includes(wantedTable) ? wantedTable : tables[0];
    const geomCols = db.prepare('SELECT table_name, column_name FROM gpkg_geometry_columns').all();
    const geomCol = (geomCols.find(c => c.table_name === table) || {}).column_name || 'geom';
    const cols = db.prepare(`PRAGMA table_info(${table})`).all().map(c => c.name).filter(c => c !== geomCol);
    const rows = db.prepare(`SELECT ${cols.map(c => `"${c}"`).join(',')}, "${geomCol}" AS __g FROM "${table}"`).all();
    const features = [];
    for (const row of rows) {
      // node:sqlite returns BLOBs as Uint8Array — convert to Buffer for the WKB reader.
      const g = parseGpkgGeometry(row.__g instanceof Uint8Array ? Buffer.from(row.__g) : row.__g);
      if (!g) continue;
      const props = {};
      for (const c of cols) { const v = row[c]; if (v !== null && v !== undefined) props[c] = v; }
      features.push({ type: 'Feature', properties: props, geometry: g });
    }
    return features;
  } finally { db.close(); }
}

/* ── Geometry helpers ─────────────────────────────────────────────────────── */
function geomCenter(geom) {
  if (!geom || !geom.coordinates) return null;
  const c = geom.coordinates;
  if (geom.type === 'Point') return { lat: c[1], lng: c[0] };
  // Flatten rings/lines to average the first ring
  const ring = geom.type === 'Polygon' ? c[0] : geom.type === 'LineString' ? c : Array.isArray(c[0]) && Array.isArray(c[0][0]) ? c[0][0] : c[0];
  if (!Array.isArray(ring) || !ring.length) return null;
  let lat = 0, lng = 0;
  for (const p of ring.slice(0, 200)) { lat += p[1]; lng += p[0]; }
  const n = Math.min(ring.length, 200);
  return { lat: lat / n, lng: lng / n };
}

function geomBbox(geom) {
  if (!geom || !geom.coordinates) return null;
  let minLat = Infinity, minLng = Infinity, maxLat = -Infinity, maxLng = -Infinity;
  const walk = c => {
    if (typeof c[0] === 'number') { minLng = Math.min(minLng, c[0]); maxLng = Math.max(maxLng, c[0]); minLat = Math.min(minLat, c[1]); maxLat = Math.max(maxLat, c[1]); }
    else c.forEach(walk);
  };
  walk(geom.coordinates);
  return Number.isFinite(minLat) ? { minLat, minLng, maxLat, maxLng } : null;
}

/* ── Loaders ──────────────────────────────────────────────────────────────── */
async function loadAdmin(client, postgis) {
  const dir = ensureSource('admin');
  const rows = [];
  const a1 = readGeoJSON(join(dir, 'ken_admin1.geojson'));
  const a2 = readGeoJSON(join(dir, 'ken_admin2.geojson'));

  // Counties (Admin 1) — loaded in full (47 rows)
  for (const f of a1.features) {
    if (!f.geometry) continue;
    const p = f.properties || {};
    const id = String(p.adm1_pcode || '').toLowerCase() || `county-${p.adm1_name || 'unknown'}`.toLowerCase();
    const b = geomBbox(f.geometry);
    rows.push({
      id: id.replace(/\s+/g, '-'), name: p.adm1_name, parent_id: null, admin_level: 'county',
      county: p.adm1_name || 'Kenya', source: 'HDX cod-ab-ken',
      lat: Number(p.center_lat) || null, lng: Number(p.center_lon) || null,
      geojson: JSON.stringify(f.geometry),
      bounds_sw_lat: b ? b.minLat : null, bounds_sw_lng: b ? b.minLng : null,
      bounds_ne_lat: b ? b.maxLat : null, bounds_ne_lng: b ? b.maxLng : null,
    });
  }
  // Subcounties (Admin 2) — loaded in full (290 rows)
  for (const f of a2.features) {
    if (!f.geometry) continue;
    const p = f.properties || {};
    const parent = String(p.adm1_pcode || '').toLowerCase().replace(/\s+/g, '-');
    const id = String(p.adm2_pcode || '').toLowerCase().replace(/\s+/g, '-') || `subcounty-${p.adm2_name || 'unknown'}-${parent}`.toLowerCase().replace(/\s+/g, '-');
    const b = geomBbox(f.geometry);
    rows.push({
      id, name: p.adm2_name, parent_id: parent, admin_level: 'subcounty',
      county: p.adm1_name || 'Kenya', source: 'HDX cod-ab-ken',
      lat: Number(p.center_lat) || null, lng: Number(p.center_lon) || null,
      geojson: JSON.stringify(f.geometry),
      bounds_sw_lat: b ? b.minLat : null, bounds_sw_lng: b ? b.minLng : null,
      bounds_ne_lat: b ? b.maxLat : null, bounds_ne_lng: b ? b.maxLng : null,
    });
  }
  await upsertFeatures(client, 'admin_units', rows,
    ['id', 'name', 'parent_id', 'admin_level', 'county', 'source', 'lat', 'lng',
     'geojson', 'bounds_sw_lat', 'bounds_sw_lng', 'bounds_ne_lat', 'bounds_ne_lng'], postgis);
  return rows.length;
}

async function loadHealth(client, postgis, box) {
  const dir = ensureSource('health');
  const gj = readGeoJSON(join(dir, 'health_facilities.geojson'));
  const rows = [];
  for (const f of gj.features) {
    if (!f.geometry) continue;
    const p = f.properties || {};
    const c = geomCenter(f.geometry);
    if (!c || !inBox(c.lat, c.lng, box)) continue;
    const type = p.amenity || p.healthcare || 'health_facility';
    rows.push({
      name: p.name || `Unnamed ${type}`, type,
      owner: p.operator_type || p.operator || '',
      status: (p.healthcare && p.healthcare !== 'yes') ? p.healthcare : (p.amenity || ''),
      subcounty: p.adm2_name || p['adm2_name'] || '', ward: p.adm3_name || '',
      lat: c.lat, lng: c.lng,
    });
  }
  await upsertFeatures(client, 'health_facilities', rows, ['name', 'type', 'owner', 'status', 'subcounty', 'ward', 'lat', 'lng'], postgis);
  return rows.length;
}

async function loadWaterways(client, postgis, box) {
  const dir = ensureSource('waterways');
  const gj = readGeoJSON(join(dir, 'waterways.geojson'));
  const rivers = [], waterBodies = [];
  for (const f of gj.features) {
    if (!f.geometry) continue;
    const p = f.properties || {};
    const b = geomBbox(f.geometry);
    // Clip by bbox *intersection* — a river crossing the clip box is kept even
    // if its average centre falls outside.
    if (!b || !boxIntersects(b, box)) continue;
    const name = p.name || p['name:en'] || '';
    if (f.geometry.type === 'LineString' || f.geometry.type === 'MultiLineString') {
      rivers.push({ name, type: p.waterway || 'waterway', geojson: JSON.stringify(f.geometry), ...b });
    } else if (f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon') {
      waterBodies.push({ name, type: p.natural || p.waterway || 'water', geojson: JSON.stringify(f.geometry), area_m2: 0, ...b });
    }
  }
  await upsertFeatures(client, 'rivers', rivers, ['name', 'type', 'geojson', 'min_lat', 'min_lng', 'max_lat', 'max_lng'], postgis);
  await upsertFeatures(client, 'water_bodies', waterBodies, ['name', 'type', 'geojson', 'area_m2', 'min_lat', 'min_lng', 'max_lat', 'max_lng'], postgis);
  return { rivers: rivers.length, waterBodies: waterBodies.length };
}

async function loadRoads(client, postgis, box) {
  const src = SOURCES.roads;
  const zipPath = join(args.cachedir, src.zip);
  if (!args.skipDownload && !existsSync(zipPath)) download(src.url, zipPath);
  const outDir = join(args.cachedir, 'roads');
  if (!existsSync(join(outDir, 'ok'))) { rmSync(outDir, { recursive: true, force: true }); mkdirSync(outDir, { recursive: true }); unzip(zipPath, outDir); writeFileSync(join(outDir, 'ok'), '1'); }
  const gpkg = readdirSync(outDir).find(f => f.endsWith('.gpkg'));
  if (!gpkg) throw new Error('Roads GPKG not found after unzip');
  console.log('  reading roads GPKG (this is the slow step)…');
  const features = readGpkgLayer(join(outDir, gpkg), src.table);
  const rows = [];
  for (const f of features) {
    const b = geomBbox(f.geometry);
    if (!b || !boxIntersects(b, box)) continue;
    const p = f.properties || {};
    rows.push({ name: p.name || '', type: p.highway || p.road_class || 'road', geojson: JSON.stringify(f.geometry), ...b });
  }
  await upsertFeatures(client, 'roads', rows, ['name', 'type', 'geojson', 'min_lat', 'min_lng', 'max_lat', 'max_lng'], postgis);
  return rows.length;
}

async function loadSettlements(client, postgis, box) {
  const src = SOURCES.settlements;
  const zipPath = join(args.cachedir, src.zip);
  if (!args.skipDownload && !existsSync(zipPath)) download(src.url, zipPath);
  const outDir = join(args.cachedir, 'settlements');
  if (!existsSync(join(outDir, 'ok'))) { rmSync(outDir, { recursive: true, force: true }); mkdirSync(outDir, { recursive: true }); unzip(zipPath, outDir); writeFileSync(join(outDir, 'ok'), '1'); }
  const gpkg = readdirSync(outDir).find(f => f.endsWith('.gpkg'));
  if (!gpkg) throw new Error('Settlements GPKG not found after unzip');
  console.log('  reading settlements GPKG (this is the slow step)…');
  const features = readGpkgLayer(join(outDir, gpkg), src.table);
  const rows = [];
  for (const f of features) {
    const c = geomCenter(f.geometry);
    if (!c || !inBox(c.lat, c.lng, box)) continue;
    const p = f.properties || {};
    rows.push({ name: p.name || p.settlement || '', type: p.settlement_type || p['admin_level'] || 'settlement', lat: c.lat, lng: c.lng });
  }
  await upsertFeatures(client, 'settlements', rows, ['name', 'type', 'lat', 'lng'], postgis);
  return rows.length;
}

/* ── DB upsert ────────────────────────────────────────────────────────────── */
// When PostGIS is on and the target table has a geom column, the geom is
// computed in the same INSERT (ST_GeomFromGeoJSON for polygons/lines,
// ST_MakePoint for point tables) so spatial ops are exact immediately.
async function upsertFeatures(client, table, rows, cols, postgis) {
  if (!rows.length) { console.log(`  ✓ ${table}: 0 rows`); return; }
  let hasGeom = false;
  if (postgis && !args.dryRun) {
    const g = await client.query(`SELECT 1 FROM information_schema.columns WHERE table_name = $1 AND column_name = 'geom'`, [table]);
    hasGeom = g.rows.length > 0;
  }
  if (!args.dryRun) {
    await client.query('BEGIN');
    try {
      await client.query(`DELETE FROM ${table}`);
      for (let i = 0; i < rows.length; i += 500) {
        const chunk = rows.slice(i, i + 500);
        const params = [];
        const rowExprs = [];
        for (const row of chunk) {
          const exprs = cols.map(c => { params.push(row[c] === undefined ? null : row[c]); return `$${params.length}`; });
          if (hasGeom) {
            const gj = cols.includes('geojson') ? row.geojson : null;
            if (gj) { params.push(gj); exprs.push(`ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON($${params.length}), 4326))`); }
            else if (cols.includes('lat') && cols.includes('lng') && row.lng != null && row.lat != null) {
              params.push(row.lng, row.lat);
              exprs.push(`ST_SetSRID(ST_MakePoint($${params.length - 1}, $${params.length}), 4326)`);
            }
          }
          rowExprs.push(`(${exprs.join(',')})`);
        }
        const insertCols = hasGeom ? [...cols, 'geom'] : cols;
        await client.query(`INSERT INTO ${table} (${insertCols.join(',')}) VALUES ${rowExprs.join(',')}`, params);
      }
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    }
  }
  console.log(`  ✓ ${table}: ${rows.length} rows${args.dryRun ? ' (dry-run — not written)' : ''}${hasGeom ? ' + geom' : ''}`);
}

async function main() {
  const pw = Buffer.from(process.env.PW_B64 || '', 'base64').toString();
  if (!args.dryRun && !pw) { console.error('PW_B64 environment variable is not set. Aborting.'); process.exit(1); }

  const box = clipBox();
  console.log(`KEDIS HDX loader — clip bbox: SW (${box.minLat.toFixed(3)}, ${box.minLng.toFixed(3)}) NE (${box.maxLat.toFixed(3)}, ${box.maxLng.toFixed(3)})`);
  console.log(`cache dir: ${args.cachedir}${args.skipDownload ? ' (reusing local files)' : ''}${args.dryRun ? ' — DRY RUN (no DB writes)' : ''}\n`);

  let client = null, postgis = false;
  if (!args.dryRun) {
    client = new Client({
      host: requireNeonHost(),
      database: process.env.NEON_DATABASE || 'neondb',
      user: process.env.NEON_USER || 'neondb_owner',
      password: pw,
      port: process.env.NEON_PORT ? parseInt(process.env.NEON_PORT, 10) : 5432,
      ssl: { rejectUnauthorized: false },
    });
    await client.connect();
    try {
      await client.query('SELECT 1');
      const v = await client.query('SELECT PostGIS_full_version() AS v').catch(() => ({ rows: [{ v: null }] }));
      postgis = !!v.rows[0]?.v;
      console.log(`PostGIS: ${postgis ? 'ENABLED (geometry columns populated)' : 'not enabled — storing GeoJSON + bbox fallbacks (run db/enable_postgis.js to upgrade)'}\n`);
    } catch (e) {
      console.error('Connection failed:', e.message);
      process.exit(1);
    }
  }

  try {
    const adminCount = await loadAdmin(client, postgis);
    const healthCount = await loadHealth(client, postgis, box);
    const w = await loadWaterways(client, postgis, box);
    console.log('');

    if (args.withRoads) { const r = await loadRoads(client, postgis, box); console.log(`roads clipped: ${r}`); }
    else console.log('roads: SKIPPED (--with-roads to include the 217 MB GeoPackage)');

    if (args.withSettlements) { const s = await loadSettlements(client, postgis, box); console.log(`settlements clipped: ${s}`); }
    else console.log('settlements: SKIPPED (--with-settlements to include the 356 MB GeoPackage)');

    console.log(`\nDone. admin_units: ${adminCount} (full Kenya), health_facilities clipped: ${healthCount}, rivers clipped: ${w.rivers}, water bodies clipped: ${w.waterBodies}`);
  } finally {
    if (client) await client.end();
  }
}

main().catch(e => { console.error('Error:', e.message); process.exit(1); });
