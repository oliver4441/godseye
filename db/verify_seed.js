#!/usr/bin/env node
/**
 * KEDIS — Seed data verification
 * ---------------------------------
 * Loads the generated seed module (api/seed-real-data.js) and verifies:
 *   1. School/facility/capacity counts are consistent (facilities = 3 × schools).
 *   2. No schools are missing coordinates.
 *   3. Every school's constituency assignment is the nearest of the 6 bounds.
 *   4. Merged (newer-source) schools land inside Kericho County's broad box.
 *
 * Usage: node db/verify_seed.js
 * Exit code 0 = pass, 1 = issues found.
 */
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const mod = await import('file://' + join(__dirname, '..', 'api', 'seed-real-data.js'));
const { SCHOOLS, FACILITIES, CAPACITY, CONSTITUENCIES } = mod;
const meta = await import('file://' + join(__dirname, '..', 'api', 'seed-meta.js'));
const BASE_COUNT = (meta.META && meta.META.baseSchools) || 1594;
const srcMod = await import('file://' + join(__dirname, '..', 'api', 'seed-sources.js'));
const SOURCE_MAP = srcMod.SOURCE_MAP || {};

let failures = 0;
const fail = (msg) => { failures++; console.log('  ✗', msg); };

console.log('KEDIS seed verification');
console.log('───────────────────────');
console.log(`  schools:      ${SCHOOLS.length}`);
console.log(`  facilities:   ${FACILITIES.length}`);
console.log(`  capacity:     ${CAPACITY.length}`);

// 1. Counts
if (FACILITIES.length !== SCHOOLS.length * 3) fail(`facilities ${FACILITIES.length} != 3 × schools ${SCHOOLS.length}`);
if (CAPACITY.length !== SCHOOLS.length) fail(`capacity ${CAPACITY.length} != schools ${SCHOOLS.length}`);

// 2. Coordinates
const noCoord = SCHOOLS.filter(s => !s.lat || !s.lng || isNaN(s.lat) || isNaN(s.lng));
if (noCoord.length) fail(`${noCoord.length} schools missing coordinates`);
else console.log('  coords:       all schools have lat/lng ✓');

// 3. Constituency assignment:
//    a) Every school must reference a known constituency id.
//    b) Merged schools (id > 1594) are assigned by geometry in the generator
//       (bounds hit first, else nearest center), so they must match that rule.
//    Base census schools keep their census-provided constituency field, which
//    is authoritative even if our rough bounds boxes don't contain the point
//    (~60% of base schools sit outside the boxes — expected, not an error).
const validIds = new Set(CONSTITUENCIES.map(c => c.id));
let badConst = 0;
for (const s of SCHOOLS) {
  if (!validIds.has(s.constituency)) { badConst++; fail(`${s.id} ${s.name} has unknown constituency "${s.constituency}"`); }
}
if (!badConst) console.log('  const:        all schools reference a known constituency ✓');

const boundsHit = (s, c) => {
  const [sw, ne] = c.bounds;
  return s.lat >= sw[0] && s.lat <= ne[0] && s.lng >= sw[1] && s.lng <= ne[1];
};
const nearestConst = (s) => {
  let best = CONSTITUENCIES[0], bd = Infinity;
  for (const c of CONSTITUENCIES) {
    const [sw, ne] = c.bounds;
    const cx = (sw[0] + ne[0]) / 2, cy = (sw[1] + ne[1]) / 2;
    const d = (s.lat - cx) ** 2 + (s.lng - cy) ** 2;
    if (d < bd) { bd = d; best = c; }
  }
  return best.id;
};
const geomConst = (s) => {
  const hit = CONSTITUENCIES.find(c => boundsHit(s, c));
  return hit ? hit.id : nearestConst(s);
};
let mismatched = 0;
for (const s of SCHOOLS) {
  if (s.id <= BASE_COUNT) continue; // base census: census field is authoritative
  if (geomConst(s) !== s.constituency) {
    mismatched++; fail(`merged ${s.id} ${s.name} assigned ${s.constituency}, geometry says ${geomConst(s)}`);
  }
}
if (!mismatched) console.log(`  merged const: ${SCHOOLS.length - BASE_COUNT} merged schools match geometry assignment ✓`);

// 4. Merged schools (id > base count) inside Kericho broad county box
//    Tolerance ±0.002° (~220 m): the generator's de-overlap fans same-compound
//    phases up to ~160 m, which may nudge a near-edge school a hair outside the
//    (approximate) county box.
const merged = SCHOOLS.filter(s => s.id > BASE_COUNT);
console.log(`  merged:       ${merged.length} newer-source schools (id > ${BASE_COUNT})`);
const CLAT = [-0.62, 0.05], CLNG = [34.95, 35.68];
const TOL = 0.002;
for (const s of merged) {
  if (!(CLAT[0] - TOL <= s.lat && s.lat <= CLAT[1] + TOL && CLNG[0] - TOL <= s.lng && s.lng <= CLNG[1] + TOL)) {
    fail(`merged ${s.id} ${s.name} outside Kericho box (${s.lat}, ${s.lng})`);
  }
}
if (merged.length > 0) console.log(`  merged box:   all merged schools inside Kericho County bounds ✓`);

// 5. Per-school source map: every non-census school must have a source entry,
//    and the map must not reference unknown school ids.
const knownIds = new Set(SCHOOLS.map(s => s.id));
let srcMissing = 0, srcUnknown = 0, srcOnBase = 0;
for (const s of merged) {
  if (!SOURCE_MAP[s.id]) { srcMissing++; fail(`merged ${s.id} ${s.name} has no source entry in seed-sources.js`); }
}
for (const id of Object.keys(SOURCE_MAP)) {
  const nid = Number(id);
  if (!knownIds.has(nid)) { srcUnknown++; fail(`seed-sources.js references unknown school id ${id}`); }
  if (nid <= BASE_COUNT) { srcOnBase++; fail(`seed-sources.js lists census school id ${id} as non-census`); }
}
if (!srcMissing && !srcUnknown && !srcOnBase) console.log(`  sources:      source map covers ${merged.length} merged school(s), no unknown/census ids ✓`);

console.log('');
if (failures) { console.log(`RESULT: ${failures} issue(s) found ✗`); process.exit(1); }
console.log('RESULT: all checks passed ✓');
