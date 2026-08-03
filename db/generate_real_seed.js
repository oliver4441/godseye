#!/usr/bin/env node
/**
 * KEDIS — Real Kericho school seed generator
 * ------------------------------------------
 * Reads the Kenya Ministry of Education school census (2010) CSV
 * (source: HDX "Kenya Schools" dataset, https://data.humdata.org/dataset/kenya-schools)
 * and produces:
 *   1. db/seed_kericho_real.sql          — full SQL seed (constituencies + schools + facilities + capacity)
 *   2. api/seed-real-data.js             — ESM module of the same data (used by api/seed.js on Vercel)
 *
 * Mapping notes:
 *   - Census districts KERICHO + BURETI; excludes KONOIN + SOTIK (now Bomet County).
 *   - Census constituency AINAMOI → ainamoi, BELGUT → belgut.
 *   - BURETI census → soin (within Soin/Sigowet bounds) else bureti.
 *   - KIPKELION census → kipkelion_east (Londiani division) else kipkelion_west.
 *   - Health score / facilities / capacity are synthetic (seeded PRNG) — real names + real GPS coords.
 *
 * Usage: node db/generate_real_seed.js [path-to-census.csv] [--merge=path|none]
 *
 * --merge defaults to db/kericho_new_schools.json so a bare run reproduces the
 *          committed 1,608-school seed (census 2010 + genuinely-new schools from
 *          newer sources — MOE 2016 / OSM 2026, deduped by name + coords).
 *          Pass --merge=<file> to use a different list, or --merge=none to produce
 *          the pure 2010-census set (1,594). Existing census schools keep their
 *          stable IDs; merged schools get new IDs.
 */
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const mergeArg = args.find(a => a.startsWith('--merge='));
const CSV_PATH = (mergeArg ? args.filter(a => a !== mergeArg)[0] : args[0]) || path.join(__dirname, '..', '.firecrawl', 'kenya-schools.csv');
// Default to the repo's curated newer-source merge list so a bare regeneration
// stays consistent with the committed seed (1,608 schools). Pass --merge= to
// override, or --merge=none to produce the pure 2010-census set (1,594).
const DEFAULT_MERGE = path.join(__dirname, 'kericho_new_schools.json');
const MERGE_PATH = mergeArg
  ? (mergeArg.split('=')[1] === 'none' ? null : mergeArg.split('=')[1])
  : DEFAULT_MERGE;
const OUT_SQL = path.join(__dirname, 'seed_kericho_real.sql');
const OUT_JS = path.join(__dirname, '..', 'api', 'seed-real-data.js');

/* ── Constituency definitions (6 real Kericho County constituencies) ── */
const CONSTITUENCIES = [
  { id: 'ainamoi',       name: 'Ainamoi',       bounds: [[-0.42, 35.22], [-0.32, 35.35]] },
  { id: 'soin',          name: 'Soin/Sigowet',  bounds: [[-0.52, 35.07], [-0.42, 35.20]] },
  { id: 'bureti',        name: 'Bureti',        bounds: [[-0.57, 35.03], [-0.47, 35.17]] },
  { id: 'belgut',        name: 'Belgut',        bounds: [[-0.35, 35.13], [-0.25, 35.27]] },
  { id: 'kipkelion_west', name: 'Kipkelion West', bounds: [[-0.38, 35.24], [-0.15, 35.45]] },
  { id: 'kipkelion_east', name: 'Kipkelion East', bounds: [[-0.30, 35.45], [ 0.00, 35.63]] },
];

const PHASE_MAP = {
  'ECD/PRE-PRIMARY SCHOOL': 'ECDE',
  'PRIMARY SCHOOL': 'Primary',
  'SECONDARY SCHOOL': 'Secondary',
  'ADULT EDUCATION CENTRE': 'Adult Education',
  'YOUTH POLYTECHNIC': 'Polytechnic',
  'TEACHER TRAINING COLLEGE': 'College',
  'NON FORMAL SCHOOL/NON FORMAL EDUCATION CENTRE': 'Non-Formal',
};

/* ── Tiny CSV parser (handles quoted fields + doubled quotes) ── */
function parseCsvLine(line) {
  const out = [];
  let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else inQ = false;
      } else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ',') { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

/* ── Seeded PRNG (mulberry32) for reproducible synthetic metrics ── */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ── Synthetic health/facilities/capacity generation ── */
const FACILITY_TYPES = ['classrooms', 'washrooms', 'sportsFields'];
const NOTES = {
  good: {
    classrooms: ['Well-maintained. Repainted this term.', 'All classrooms in excellent condition.', 'Recently renovated, good condition.'],
    washrooms: ['Flush toilets, running water available.', 'Separate boys/girls toilets, clean.', 'Modern toilets, adequate ratio.'],
    sportsFields: ['Level playing field, basic play equipment present.', 'Level field with sports equipment.', 'Adequate playground with equipment.'],
  },
  warning: {
    classrooms: ['Adequate but windows need repairs, some desks broken.', 'Minor cracks in walls, functional.', 'Roof patches needed on 2 classrooms.'],
    washrooms: ['Only 2 latrines for 200 pupils. Overloaded.', 'Pit latrines functional but aging.', 'Limited toilets, some need repair.'],
    sportsFields: ['Small play area, no fencing from road.', 'Uneven terrain, limited space.', 'Field needs levelling, drainage issues.'],
  },
  critical: {
    classrooms: ['Cracked walls, leaking roof. 3 of 6 rooms unusable.', 'Severe structural damage.', 'Mud walls, dirt floors. Unfit.'],
    washrooms: ['No functional latrine. Children use bush.', 'Pit latrine collapsing. Unhygienic.', 'No sanitation facility at all.'],
    sportsFields: ['No play area available.', 'Land set aside but undeveloped.', 'Small cramped space near road.'],
  },
};

function genFacilities(rand, health) {
  // Correlate facility ratings with school health (occasionally better/worse)
  const roll = (better) => {
    const r = rand();
    if (better) return r < 0.55 ? 'good' : (r < 0.85 ? 'warning' : 'critical');
    if (health === 'good') return r < 0.75 ? 'good' : (r < 0.93 ? 'warning' : 'critical');
    if (health === 'warning') return r < 0.35 ? 'good' : (r < 0.75 ? 'warning' : 'critical');
    return r < 0.12 ? 'good' : (r < 0.42 ? 'warning' : 'critical');
  };
  return FACILITY_TYPES.map((t, i) => {
    const rating = roll(i === 0); // classrooms slightly better
    const pool = NOTES[rating][t];
    return { type: t, rating, notes: pool[Math.floor(rand() * pool.length)] };
  });
}

function genCapacity(rand, phase) {
  let students;
  if (phase === 'ECDE') students = 20 + Math.floor(rand() * 130);
  else if (phase === 'Secondary') students = 150 + Math.floor(rand() * 500);
  else students = 40 + Math.floor(rand() * 460);
  const ratio = 20 + Math.floor(rand() * 18); // 20:1 .. 37:1
  const teachers = Math.max(1, Math.round(students / ratio));
  return { students, teachers, ratio: `${Math.round(students / teachers)}:1` };
}

/* ── Main ── */
const raw = fs.readFileSync(CSV_PATH, 'utf8');
const lines = raw.split(/\r?\n/).filter(Boolean);
const header = parseCsvLine(lines[0]);
// Index of columns: Name(0) PROVINCE(1) DISTRICT(2) COSTITUENCY(3) DIVISION(4) LOCATION(5) SUBLOCATIO(6) Level(7) Status(8) Sponsor(9) Longitude(10) Latitude(11) #Classrooms(12)
const rows = lines.slice(1).map(parseCsvLine);

const schools = [];
const seen = new Set();
for (const f of rows) {
  const district = (f[2] || '').trim().toUpperCase();
  const constituency = (f[3] || '').trim().toUpperCase();
  if (district !== 'KERICHO' && district !== 'BURETI') continue;
  if (constituency === 'KONOIN' || constituency === 'SOTIK') continue; // now Bomet County

  const lng = parseFloat(f[10]);
  const lat = parseFloat(f[11]);
  if (isNaN(lat) || isNaN(lng)) continue;
  if (lat < -1 || lat > 0.5 || lng < 34 || lng > 36) continue;

  const phase = PHASE_MAP[(f[7] || '').trim()];
  if (!phase) continue;

  let constId;
  if (constituency === 'AINAMOI') constId = 'ainamoi';
  else if (constituency === 'BELGUT') constId = 'belgut';
  else if (constituency === 'BURETI') {
    constId = (lat >= -0.52 && lat <= -0.42 && lng >= 35.07 && lng <= 35.20) ? 'soin' : 'bureti';
  } else if (constituency === 'KIPKELION') {
    const div = (f[4] || '').trim().toUpperCase();
    constId = (div === 'LONDIANI' || div === 'LONDIAN') ? 'kipkelion_east' : 'kipkelion_west';
  } else continue;

  // Dedupe exact (name + level + coords)
  const name = (f[0] || '').trim().replace(/\s+/g, ' ');
  const key = `${name}|${phase}|${lat.toFixed(5)}|${lng.toFixed(5)}`;
  if (seen.has(key)) continue;
  seen.add(key);

  // Real address from census fields (Location, Sub-Location)
  const location = (f[5] || '').trim();
  const subloc = (f[6] || '').trim();
  const address = [location, subloc].filter(Boolean).join(', ');
  const status = (f[8] || '').trim(); // PUBLIC / PRIVATE

  schools.push({ name, phase, constId, lat, lng, address, status, source: 'Census 2010' });
}

// Sort base census schools for stable output (existing IDs remain stable)
schools.sort((a, b) => a.constId.localeCompare(b.constId) || a.name.localeCompare(b.name));

// Count of pure census schools (before merge) — used for vintage metadata.
const baseCount = schools.length;
// Sources actually used for merged schools (populated during the merge loop).
const mergedSourceSet = new Set();

/* ── Merge genuinely-new schools from newer sources (e.g. MOE 2016 / OSM 2026) ── */
if (MERGE_PATH && fs.existsSync(MERGE_PATH)) {
  // Normalize names for dedup: uppercase, strip punctuation AND phase suffixes
  // (NUR/NURSERY/ECD/PRIMARY/PRI/SCHOOL/SECONDARY/SEC/ACADEMY etc.) so
  // "KAPNDEGE" and "KAPNDEGE PRIMARY SCHOOL" are treated as the same school.
  const normName = (n) => String(n || '').toUpperCase()
    .replace(/\b(NUR|NURSERY|PRE[- ]?(PRIMARY)?|PREP|ECD|E\.?C\.?D(E)?|ECDE|PRIMARY|PRI|SCHOOL|SCH|SECONDARY|SEC|ACADEMY|ACA|ACAD|GIRLS|BOYS|MIXED|DAY|BOARDING|JUNIOR|HIGH)\b/g, ' ')
    .replace(/[^A-Z0-9]/g, '');
  // Pick the constituency whose bounds contain the point; fall back to nearest center.
  const constForCoords = (lat, lng) => {
    const inBounds = (c) => {
      const [sw, ne] = c.bounds;
      return lat >= sw[0] && lat <= ne[0] && lng >= sw[1] && lng <= ne[1];
    };
    const hit = CONSTITUENCIES.find(inBounds);
    if (hit) return hit.id;
    let best = 'ainamoi', bd = Infinity;
    for (const c of CONSTITUENCIES) {
      const [sw, ne] = c.bounds;
      const d = (lat - (sw[0] + ne[0]) / 2) ** 2 + (lng - (sw[1] + ne[1]) / 2) ** 2;
      if (d < bd) { bd = d; best = c.id; }
    }
    return best;
  };
  const baseNames = new Set(schools.map(s => normName(s.name)));
  const mergeData = JSON.parse(fs.readFileSync(MERGE_PATH, 'utf8'));
  let merged = 0, skipped = 0;
  for (const m of mergeData) {
    const lat = Number(m.lat), lng = Number(m.lng);
    if (isNaN(lat) || isNaN(lng)) { skipped++; continue; }
    if (lat < -1 || lat > 0.5 || lng < 34 || lng > 36) { skipped++; continue; }
    const nm = normName(m.name);
    if (!nm) { skipped++; continue; }
    if (baseNames.has(nm)) { skipped++; continue; }                 // same name as a census school
    const near = schools.some(s => s.lat && s.lng &&
      Math.abs(s.lat - lat) < 0.005 && Math.abs(s.lng - lng) < 0.005); // ≈500m
    if (near) { skipped++; continue; }
    baseNames.add(nm);
    const claimed = String(m.constituency || '');
    const constId = CONSTITUENCIES.some(c => c.id === claimed) && constForCoords(lat, lng) === claimed
      ? claimed               // source assignment matches geometry
      : constForCoords(lat, lng); // override with bounds-based assignment
    schools.push({
      name: String(m.name || '').trim().toUpperCase(),
      phase: m.phase || 'Primary',
      constId,
      lat, lng,
      address: String(m.address || m.source || '').trim(),
      status: 'MERGE',
      source: m.source || 'Newer source',
    });
    mergedSourceSet.add(m.source || 'Newer source');
    merged++;
  }
  console.log(`Merged ${merged} new schools from ${MERGE_PATH} (skipped ${skipped} dup/out-of-range).`);
} else if (MERGE_PATH) {
  console.warn(`[warn] --merge path not found: ${MERGE_PATH}`);
}

// Data vintage metadata — stamped at generation time so the UI/API can display it.
// lastRefresh derives from the newest input file mtime (census CSV / merge list)
// so a bare regeneration with unchanged sources stays diff-clean and reproducible.
const refreshSources = [CSV_PATH, MERGE_PATH].filter(p => p && fs.existsSync(p));
const lastRefresh = refreshSources.length
  ? new Date(Math.max(...refreshSources.map(p => fs.statSync(p).mtimeMs))).toISOString().slice(0, 10)
  : new Date().toISOString().slice(0, 10);
const META = {
  county: 'Kericho',
  baseCensusYear: 2010,
  baseSource: 'Kenya MOE census 2010 — HDX "Kenya Schools"',
  mergedSources: [...mergedSourceSet],
  baseSchools: baseCount,
  mergedSchools: schools.length - baseCount,
  totalSchools: schools.length,
  lastRefresh,
};

// Generate synthetic metrics (deterministic per school)
const seeded = schools.map((s, idx) => {
  const rand = mulberry32(1000 + idx * 7919);
  const hr = rand();
  let health, score;
  if (hr < 0.34) { health = 'good';    score = 75 + Math.floor(rand() * 21); }
  else if (hr < 0.72) { health = 'warning'; score = 50 + Math.floor(rand() * 25); }
  else { health = 'critical'; score = 20 + Math.floor(rand() * 30); }
  const facilities = genFacilities(rand, health);
  const capacity = genCapacity(rand, s.phase);
  return { ...s, id: idx + 1, health, score, facilities, capacity };
});

/* ── De-overlap colocated schools (same compound, multiple phases) ──────
 * Census phases share identical coordinates, stacking pins. Fan exact
 * duplicates out deterministically (ECDE keeps the center, others ring out)
 * so every school renders as its own selectable pin. Idempotent: only exact
 * duplicates are moved. Mirrors deoverlapSchools() in api/schools.js. */
const PHASE_ORDER = { ECDE: 0, Primary: 1, Secondary: 2, 'Adult Education': 3, College: 4, Polytechnic: 5, 'Non-Formal': 6 };
const RING = [[0,0],[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1],[2,0],[0,2],[-2,0],[0,-2]];
(function deoverlapSeeded() {
  const groups = new Map();
  seeded.forEach(s => {
    const key = s.lat.toFixed(6) + ',' + s.lng.toFixed(6);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(s);
  });
  groups.forEach(group => {
    if (group.length < 2) return;
    group.sort((a, b) => (PHASE_ORDER[a.phase] ?? 9) - (PHASE_ORDER[b.phase] ?? 9) || a.id - b.id);
    const baseLat = group[0].lat, baseLng = group[0].lng;
    group.forEach((s, i) => {
      if (i === 0) return;
      const [dx, dy] = RING[i % RING.length];
      const ring = Math.floor(i / RING.length);
      const scale = 0.0004 * (ring + 1);
      s.lat = +(baseLat + dy * scale).toFixed(6);
      s.lng = +(baseLng + dx * scale).toFixed(6);
    });
  });
})();

/* ── Build SQL ── */
const esc = (v) => String(v).replace(/'/g, "''");
const linesOut = [];
linesOut.push('-- KEDIS — Real Kericho County schools seed');
linesOut.push('-- Base: Kenya Ministry of Education school census (2010) — HDX "Kenya Schools"');
linesOut.push('-- Plus merged new schools from newer sources (MOE 2016 / OSM 2026) when --merge used');
linesOut.push('-- Real school names + real GPS coordinates. Health/facilities/capacity are synthetic placeholders.');
linesOut.push('');

linesOut.push('INSERT INTO constituencies (id, name, county, center_lat, center_lng, bounds_sw_lat, bounds_sw_lng, bounds_ne_lat, bounds_ne_lng) VALUES');
const cRows = CONSTITUENCIES.map((c, i) => {
  const [sw, ne] = c.bounds;
  const center = [(sw[0] + ne[0]) / 2, (sw[1] + ne[1]) / 2];
  return `  ('${c.id}', '${c.name}', 'Kericho', ${center[0].toFixed(4)}, ${center[1].toFixed(4)}, ${sw[0]}, ${sw[1]}, ${ne[0]}, ${ne[1]})${i < CONSTITUENCIES.length - 1 ? ',' : ''}`;
});
linesOut.push(cRows.join('\n'));
linesOut.push('ON CONFLICT (id) DO NOTHING;');
linesOut.push('');

linesOut.push('INSERT INTO schools (id, name, phase, constituency_id, lat, lng, health, score, address, contact) VALUES');
for (let i = 0; i < seeded.length; i++) {
  const s = seeded[i];
  linesOut.push(`  (${s.id}, '${esc(s.name)}', '${esc(s.phase)}', '${s.constId}', ${s.lat.toFixed(5)}, ${s.lng.toFixed(5)}, '${s.health}', ${s.score}, ${s.address ? `'${esc(s.address)}'` : 'NULL'}, '')${i < seeded.length - 1 ? ',' : ''}`);
}
linesOut.push('ON CONFLICT (id) DO NOTHING;');
linesOut.push('');

linesOut.push('INSERT INTO facilities (school_id, type, rating, notes) VALUES');
const facRows = [];
seeded.forEach((s) => {
  s.facilities.forEach((f) => {
    facRows.push(`  (${s.id}, '${f.type}', '${f.rating}', '${esc(f.notes)}')`);
  });
});
linesOut.push(facRows.join(',\n'));
linesOut.push('ON CONFLICT DO NOTHING;');
linesOut.push('');

linesOut.push('INSERT INTO capacity (school_id, students, teachers) VALUES');
linesOut.push(seeded.map(s => `  (${s.id}, ${s.capacity.students}, ${s.capacity.teachers})`).join(',\n'));
linesOut.push('ON CONFLICT DO NOTHING;');
linesOut.push('');

linesOut.push(`SELECT setval('schools_id_seq', (SELECT COALESCE(MAX(id), ${seeded.length}) FROM schools));`);
fs.writeFileSync(OUT_SQL, linesOut.join('\n') + '\n');

/* ── Build ESM data module (for api/seed.js) ── */
const jsLines = [];
jsLines.push('// GENERATED by db/generate_real_seed.js — do not edit by hand.');
jsLines.push('// Real Kericho County schools (base: Kenya MOE census 2010; merged: newer sources).');
jsLines.push('// Real names + real GPS coordinates. Health/score/facilities/capacity are synthetic placeholders.');
jsLines.push('');
jsLines.push('export const CONSTITUENCIES = ' + JSON.stringify(CONSTITUENCIES.map(c => ({ id: c.id, name: c.name, county: 'Kericho', bounds: c.bounds }))) + ';');
jsLines.push('');
jsLines.push('export const SCHOOLS = ' + JSON.stringify(seeded.map(s => ({
  id: s.id, name: s.name, phase: s.phase, constituency: s.constId,
  lat: +s.lat.toFixed(5), lng: +s.lng.toFixed(5), health: s.health, score: s.score,
  address: s.address || '', contact: '',
}))) + ';');
jsLines.push('');
jsLines.push('export const FACILITIES = ' + JSON.stringify(seeded.flatMap(s => s.facilities.map(f => ({ school_id: s.id, type: f.type, rating: f.rating, notes: f.notes })))) + ';');
jsLines.push('');
jsLines.push('export const CAPACITY = ' + JSON.stringify(seeded.map(s => ({ school_id: s.id, students: s.capacity.students, teachers: s.capacity.teachers }))) + ';');
fs.writeFileSync(OUT_JS, jsLines.join('\n') + '\n');

/* ── Build tiny vintage-metadata module (cheap for api/*.js to import) ── */
const OUT_META = path.join(__dirname, '..', 'api', 'seed-meta.js');
const metaLines = [
  '// GENERATED by db/generate_real_seed.js — do not edit by hand.',
  '// Data vintage metadata (base census year, merged sources, last refresh date).',
  '',
  'export const META = ' + JSON.stringify(META) + ';',
  '',
];
fs.writeFileSync(OUT_META, metaLines.join('\n'));

/* ── Build per-school source map (base census vs newer merged sources) ── */
// id → source for every school that did NOT come from the base census.
// Everything else is implied "Census 2010", so the map stays tiny.
const sourceMap = {};
seeded.forEach(s => { if (s.source && s.source !== 'Census 2010') sourceMap[s.id] = s.source; });
const OUT_SOURCES = path.join(__dirname, '..', 'api', 'seed-sources.js');
const srcLines = [
  '// GENERATED by db/generate_real_seed.js — do not edit by hand.',
  '// Per-school data source: id → source for schools not from the base census.',
  '// Schools absent from this map are from the base Kenya MOE census (2010).',
  '',
  'export const SOURCE_MAP = ' + JSON.stringify(sourceMap) + ';',
  '',
];
fs.writeFileSync(OUT_SOURCES, srcLines.join('\n'));

/* ── Summary ── */
const byConst = {};
seeded.forEach(s => { byConst[s.constId] = (byConst[s.constId] || 0) + 1; });
const byPhase = {};
seeded.forEach(s => { byPhase[s.phase] = (byPhase[s.phase] || 0) + 1; });
const totalStudents = seeded.reduce((a, s) => a + s.capacity.students, 0);
const totalTeachers = seeded.reduce((a, s) => a + s.capacity.teachers, 0);
const ratio = (totalStudents / totalTeachers).toFixed(1);

console.log('Schools seeded:', seeded.length);
console.log('\nBy constituency:');
Object.entries(byConst).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(`  ${k}: ${v}`));
console.log('\nBy phase:');
Object.entries(byPhase).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(`  ${k}: ${v}`));
console.log('\nTotals:', totalStudents.toLocaleString(), 'students,', totalTeachers.toLocaleString(), 'teachers, ratio 1:' + ratio);
console.log('\nVintage:', 'census ' + META.baseCensusYear, '· merged', META.mergedSchools, '· refreshed', META.lastRefresh);
console.log('Sources:', Object.keys(sourceMap).length, 'non-census school(s)', Object.keys(sourceMap).length ? '(' + [...new Set(Object.values(sourceMap))].join(', ') + ')' : '');
console.log('\nWrote:', OUT_SQL, '(', (fs.statSync(OUT_SQL).size / 1024).toFixed(0), 'KB )');
console.log('Wrote:', OUT_JS, '(', (fs.statSync(OUT_JS).size / 1024).toFixed(0), 'KB )');
console.log('Wrote:', OUT_META, '(', (fs.statSync(OUT_META).size / 1024).toFixed(0), 'KB )');
console.log('Wrote:', OUT_SOURCES, '(', (fs.statSync(OUT_SOURCES).size / 1024).toFixed(0), 'KB )');
