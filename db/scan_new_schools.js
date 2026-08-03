#!/usr/bin/env node
/**
 * KEDIS — New-school scanner (census refresh automation)
 * ------------------------------------------------------
 * Scans newer-source school files (CSV / GeoJSON / plain JSON array) for
 * schools inside Kericho County that are NOT already in the current seed
 * (api/seed-real-data.js). Dedup rules mirror db/generate_real_seed.js:
 *   - name-normalized (strip phase suffixes / punctuation)
 *   - ~500m coordinate proximity
 *
 * Usage:
 *   node db/scan_new_schools.js <source.(csv|geojson|json)> [more sources...]
 *   --out=db/new_school_candidates.json   write candidates (default: stdout)
 *
 * Exit code 0 always; prints a summary. If --out is given, candidates are
 * written as a JSON array ready for human review before merging into
 * db/kericho_new_schools.json.
 */
const fs = require('fs');
const path = require('path');

/* County extents (generous, matches db/audit_coordinates.js): south Bureti/Soin
 * reach ~-0.68 and north Kipkelion West ~-0.11; the old [-0.62, 0.05] box
 * wrongly excluded genuine Bureti schools. */
const KERICHO_BOX = { lat: [-0.70, -0.08], lng: [34.95, 35.70] };

// ── Name normalization (same as generate_real_seed.js) ─────────────────
function normName(n) {
  return String(n || '').toUpperCase()
    .replace(/\b(NUR|NURSERY|PRE[- ]?(PRIMARY)?|PREP|ECD|E\.?C\.?D(E)?|ECDE|PRIMARY|PRI|SCHOOL|SCH|SECONDARY|SEC|ACADEMY|ACA|ACAD|GIRLS|BOYS|MIXED|DAY|BOARDING|JUNIOR|HIGH)\b/g, ' ')
    .replace(/[^A-Z0-9]/g, '');
}

// ── Load current seed (dynamic import — no eval) ───────────────────────
async function loadSeed() {
  const { pathToFileURL } = await import('url');
  const mod = await import(pathToFileURL(path.join(__dirname, '..', 'api', 'seed-real-data.js')).href);
  return mod.SCHOOLS;
}

// ── Source parsing ─────────────────────────────────────────────────────
function parseFile(file) {
  const ext = path.extname(file).toLowerCase();
  const raw = fs.readFileSync(file, 'utf8').trim();

  if (ext === '.json' || ext === '.geojson') {
    const data = JSON.parse(raw);
    // GeoJSON FeatureCollection
    if (data.type === 'FeatureCollection' && Array.isArray(data.features)) {
      return data.features.map(f => {
        const c = f.geometry && f.geometry.coordinates;
        const p = f.properties || {};
        return { name: p.name || p.NAME || p.School || '', lat: c && c[1], lng: c && c[0], address: p.address || p.ADDRESS || '' };
      });
    }
    // Plain array of {name, lat, lng} or similar
    if (Array.isArray(data)) {
      return data.map(p => ({
        name: p.name || p.Name || p.SCHOOL || '',
        lat: p.lat, lng: p.lng,
        address: p.address || p.Address || '',
        phase: p.phase || p.Phase,
      }));
    }
    return [];
  }

  // CSV — assume a header row, try common column names
  const lines = raw.split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map(h => h.replace(/^"|"$/g, '').trim().toLowerCase());
  const idx = {
    name: headers.findIndex(h => /name|school/.test(h)),
    lat: headers.findIndex(h => /^lat/.test(h)),
    lng: headers.findIndex(h => /^(lng|lon|long)/.test(h)),
    address: headers.findIndex(h => /address|location/.test(h)),
  };
  if (idx.name < 0 || idx.lat < 0 || idx.lng < 0) return [];
  const out = [];
  for (let i = 1; i < lines.length; i++) {
    // Handle simple quoted CSV
    const cells = [];
    let cur = '', inQ = false;
    for (let j = 0; j < lines[i].length; j++) {
      const ch = lines[i][j];
      if (inQ) {
        if (ch === '"' && lines[i][j + 1] === '"') { cur += '"'; j++; }   // "" → literal quote
        else if (ch === '"') inQ = false;
        else cur += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === ',') { cells.push(cur); cur = ''; }
      else cur += ch;
    }
    cells.push(cur);
    const lat = parseFloat(cells[idx.lat]);
    const lng = parseFloat(cells[idx.lng]);
    out.push({ name: cells[idx.name] || '', lat, lng, address: idx.address >= 0 ? cells[idx.address] : '' });
  }
  return out;
}

// ── Main ───────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const outArg = args.find(a => a.startsWith('--out='));
const files = args.filter(a => !a.startsWith('--out='));

if (files.length === 0) {
  console.error('Usage: node db/scan_new_schools.js <source.(csv|geojson|json)> [more...] [--out=file.json]');
  process.exit(1);
}

const out = path.join(__dirname, '..', outArg ? outArg.split('=')[1] : 'db', 'new_school_candidates.json');

const main = async () => {
  const seed = await loadSeed();
  const seedNames = new Set(seed.map(s => normName(s.name)));

  const candidates = [];
  let scanned = 0;

  for (const file of files) {
  let schools;
  try { schools = parseFile(file); } catch (e) { console.warn(`  [skip] ${file}: ${e.message}`); continue; }
  scanned += schools.length;
  for (const s of schools) {
    const lat = Number(s.lat), lng = Number(s.lng);
    if (isNaN(lat) || isNaN(lng)) continue;
    if (lat < KERICHO_BOX.lat[0] || lat > KERICHO_BOX.lat[1] || lng < KERICHO_BOX.lng[0] || lng > KERICHO_BOX.lng[1]) continue;
    const nm = normName(s.name);
    if (!nm) continue;
    if (seedNames.has(nm)) continue;                                 // same name as a seeded school
    const near = seed.some(x => Math.abs(x.lat - lat) < 0.005 && Math.abs(x.lng - lng) < 0.005) ||
                 candidates.some(c => Math.abs(c.lat - lat) < 0.005 && Math.abs(c.lng - lng) < 0.005);
    if (near) continue;                                              // ≈500m of an existing/candidate school
    seedNames.add(nm);
    candidates.push({ name: s.name.trim().toUpperCase(), lat, lng, address: (s.address || '').trim(), phase: s.phase || '', source: path.basename(file) });
  }
}

  fs.writeFileSync(out, JSON.stringify(candidates, null, 2));
  console.log(`Scanned ${scanned} records from ${files.length} file(s).`);
  console.log(`Found ${candidates.length} genuinely-new candidate school(s) → ${out}`);
  candidates.slice(0, 25).forEach(c => console.log(`  ${c.name} @ ${c.lat}, ${c.lng}`));
  if (candidates.length > 25) console.log(`  … and ${candidates.length - 25} more`);
};

main().catch(e => { console.error(e); process.exit(1); });
