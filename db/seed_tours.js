// KEDIS — Tour System seed
// Seeds the 4 initial guided tours (authored by Kora) into Neon.
// Idempotent: skips a tour if a tour with the same title already exists.
//
// Usage:
//   DATABASE_URL="postgres://..." node db/seed_tours.js
//   (or PW_B64-based fallback like other seed scripts)
//
// IMPORTANT: verify prod marker first — SELECT count(*) FROM schools; must be
// 1608 (not the 28-school demo) before running against prod.

import { neon } from '@neondatabase/serverless';
import { createHash } from 'node:crypto';

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('FATAL: DATABASE_URL not set');
  process.exit(1);
}

const sql = neon(DATABASE_URL);

const TOURS = [
  {
    title: 'Management dashboard tour',
    description: 'Orientation for county officers using the intelligence dashboard: map, command line, VIA and health overview.',
    page_target: 'dashboard',
    steps: [
      { selector: '.topbar', title: 'Command bar', body: 'This is the KEDIS command bar — switch between MAP, CRM, INSP and COORD views here.', position: 'bottom', padding: 6 },
      { selector: '.viewtoggle', title: 'View switcher', body: 'MAP shows the live school map. CRM lists records, INSP handles inspections, COORD manages coordinates.', position: 'bottom', padding: 4 },
      { selector: '.topquery input', title: 'Quick search', body: 'Type here to search, or press / to open the command palette.', position: 'bottom', padding: 4 },
      { selector: '.workspace', title: 'School map', body: 'Every pin is a school in Kericho County. Click a pin to inspect its record.', position: 'top', padding: 8 },
      { selector: '[data-via-open]', title: 'VIA assistant', body: 'VIA is the built-in voice/AI analyst. Click the bubble to ask questions about schools in plain language.', position: 'left', padding: 8 },
      { selector: '.commandline-input', title: 'Command line', body: 'Type commands here: "show critical schools", "switch aerial", "focus Belgut", "investigate…".', position: 'top', padding: 4 },
      { selector: '.hud-top', title: 'Health status', body: 'Live health summary — good, warning and critical school counts across the county.', position: 'top', padding: 6 },
    ],
  },
  {
    title: 'Field dashboard tour',
    description: 'Quick start for field agents: map, school details, GPS capture and submitting updates.',
    page_target: 'field',
    steps: [
      { selector: '#fieldMap', title: 'Field map', body: 'Your live map of the county. Tap any school marker to open its record.', position: 'top', padding: 8 },
      { selector: '#detailPanel', title: 'School details', body: 'Selected school details appear here — location, phase, score and infrastructure.', position: 'left', padding: 6 },
      { selector: '#gpsCaptureBtn', title: 'GPS capture', body: 'Capture your current GPS position to verify or update a school location.', position: 'top', padding: 6 },
      { selector: '#addSchoolModal', title: 'Add school', body: 'Register a new school from the field with its location, name and details.', position: 'top', padding: 8 },
      { selector: '#constFilter', title: 'Constituency filter', body: 'Filter the map by constituency to focus on your area of operation.', position: 'top', padding: 4 },
    ],
  },
  {
    title: 'School profile tour',
    description: 'Navigating a single school record: profile, infrastructure, timeline and AI analysis.',
    page_target: 'school',
    steps: [
      { selector: '[data-name="SchoolTopbar"]', title: 'School header', body: 'Quick navigation back to the dashboard and the school identity summary.', position: 'bottom', padding: 6 },
      { selector: '[data-name="SchoolHero"]', title: 'School profile', body: 'Core facts: name, constituency, phase, health score and capacity.', position: 'bottom', padding: 8 },
      { selector: '[data-name="SchoolInfrastructure"]', title: 'Infrastructure', body: 'Facilities and infrastructure status for this school.', position: 'top', padding: 6 },
      { selector: '[data-name="SchoolTimeline"]', title: 'Timeline', body: 'Inspection and update history for this school.', position: 'top', padding: 6 },
      { selector: '[data-name="SchoolAIAnalysis"]', title: 'AI analysis', body: 'VIA-generated analysis and red-flag detection for this school.', position: 'top', padding: 6 },
    ],
  },
  {
    title: 'Inspections tour',
    description: 'Working the inspections queue: filter, review and approve submissions.',
    page_target: 'inspections',
    steps: [
      { selector: '#kpis', title: 'Inspection KPIs', body: 'Overall inspection volume and status summary.', position: 'bottom', padding: 6 },
      { selector: '#q', title: 'Search', body: 'Search inspections by school name or keyword.', position: 'bottom', padding: 4 },
      { selector: '#statusFilter', title: 'Status filter', body: 'Filter the queue by approval status.', position: 'bottom', padding: 4 },
      { selector: '#tbody', title: 'Inspection list', body: 'Each row is an inspection — review and approve from here.', position: 'top', padding: 8 },
    ],
  },
];

async function main() {
  // Safety marker check
  const cnt = await sql.query('SELECT count(*) AS cnt FROM schools');
  const schoolCount = Number(cnt[0]?.cnt || 0);
  console.log(`Schools in DB: ${schoolCount}`);
  if (schoolCount < 100) {
    console.error(`WARN: only ${schoolCount} schools — this looks like the 28-school DEMO DB, not prod (1608).`);
    console.error('Refusing to seed tours into the demo DB. Set DATABASE_URL to prod and re-run.');
    process.exit(1);
  }

  let created = 0, skipped = 0;
  for (const tour of TOURS) {
    const existing = await sql.query('SELECT id FROM tours WHERE title = $1', [tour.title]);
    if (existing.length > 0) {
      console.log(`SKIP  ${tour.title} (exists, id=${existing[0].id})`);
      skipped++;
      continue;
    }
    const inserted = await sql.query(
      'INSERT INTO tours (title, description, page_target, status, created_by) VALUES ($1,$2,$3,$4,$5) RETURNING id',
      [tour.title, tour.description, tour.page_target, 'published', 'kora-seed']
    );
    const tourId = inserted[0].id;
    for (let i = 0; i < tour.steps.length; i++) {
      const s = tour.steps[i];
      await sql.query(
        'INSERT INTO tour_steps (tour_id, step_order, selector, title, body, position, padding) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [tourId, i + 1, s.selector, s.title, s.body, s.position, s.padding]
      );
    }
    console.log(`SEED  ${tour.title} (id=${tourId}, ${tour.steps.length} steps)`);
    created++;
  }
  console.log(`\nDone: ${created} created, ${skipped} skipped.`);

  const totals = await sql.query('SELECT page_target, count(*) AS n FROM tours GROUP BY page_target ORDER BY page_target');
  console.log('Tours by page:', totals.map(r => `${r.page_target}=${r.n}`).join(', '));
  process.exit(0);
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
