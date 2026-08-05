# KEDIS Tour System — Design Spec

**Date:** 2026-08-05
**Status:** Approved (design review, 2026-08-05)
**Author:** Kora (Oliver's agent) + Oliver

## 1. Overview

A Flows-style product adoption system for KEDIS: spotlight-guided tours that onboard
users across every KEDIS page, plus an in-app visual builder (management-only) so
admins can create/edit tours without code. Initial tours are authored by Kora and
seeded centrally; the builder extends them later.

### Decisions locked in brainstorming

- **Style:** Spotlight tour — full-page dark backdrop + rounded highlight ring + tooltip bubble (Flows-style product tour)
- **Builder:** Full in-app visual editor, management-role only
- **Coverage:** Player on ALL pages — `dashboard.html`, `school.html`, `inspections.html`, `field-dashboard.html`
- **Authoring:** Kora seeds the initial guided tours; admins build/extend via the builder
- **Storage:** Neon Postgres + Cloudflare Worker API (single source of truth — admin edits reach every user without redeploy)

## 2. Architecture

### 2.1 Player — standalone vanilla-JS script (NOT a React component)

**File:** `assets/kedis-tour-player.js` (plain `<script src>`, same pattern as `assets/kedis-sound-runtime.js` — no `text/babel`, no JSX).

**Why vanilla, not `components/*.js`:** the live `dashboard.html` ships a **prebuilt
bundle** (`dist/kedis-dashboard.js`) with NO `text/babel` component script tags.
Editing `components/*.js` does not change the live dashboard. A plain script tag
works on every page — dashboard, school, inspections, field-dashboard — without
rebuilding the bundle or touching app entry points.

Player responsibilities (self-contained, zero framework deps):
- Fetch published tours for the current page from `/api/tours?page=<target>`
- Render spotlight overlay + tooltip (absolute-positioned DOM, high z-index)
- Step engine: next / back / skip / progress dots
- Target resolution: CSS selector → **wait-for-element loop** (MutationObserver +
  timeout) → scroll into view → spotlight
- Persist completion per user+browser: `localStorage['kedis.tour.<tourId>.done']`
- Trigger paths: auto-play on first login per role (if any published tour for that
  page is not done), help entry to replay, `kedis-tour-start` CustomEvent for
  CommandCenter/VIA integration

Init contract on each HTML page:

```html
<script src="assets/kedis-tour-player.js"></script>
<script>window.KEDIS_Tours && window.KEDIS_Tours.init({ page: 'dashboard' });</script>
```

### 2.2 Builder — new page `tours.html`

Because `dashboard.html` is a prebuilt bundle, the builder cannot be a dashboard
view. New management-guarded page following existing auth pattern
(`requireAuth()` + role check management-only, same guard as other protected pages).

Builder UI:
- **Tour list** — create, edit, duplicate, delete, publish/unpublish
- **Step editor** — per step: title, body text, target selector, tooltip position
  (top|bottom|left|right|center), highlight padding
- **Element picker** — click "Pick element" → click any element on the page →
  records a robust CSS selector + previews spotlight on the real element
- **Live preview** — play the tour in-place before publishing
- Draft tours are visible only in the builder; published tours serve to all users

### 2.3 Data layer — Neon + Worker API

**Tables** (migration script `db/tours_schema.sql` + seed):

`tours`
| column | type | notes |
|---|---|---|
| id | serial PK | |
| title | text | |
| description | text | |
| page_target | text | `dashboard` \| `school` \| `inspections` \| `field` |
| status | text | `draft` \| `published` |
| created_by | text | admin email |
| created_at / updated_at | timestamptz | |

`tour_steps`
| column | type | notes |
|---|---|---|
| id | serial PK | |
| tour_id | int FK → tours.id ON DELETE CASCADE | |
| step_order | int | |
| selector | text | CSS selector for target element |
| title | text | |
| body | text | |
| position | text | `top` \| `bottom` \| `left` \| `right` \| `center` |
| padding | int | px around target for the spotlight ring |

**API routes** (registered in `worker.js` ROUTES table — known 404 trap otherwise):

| route | method | role | behavior |
|---|---|---|---|
| `/api/tours?page=<target>` | GET | any authenticated | published tours + steps for page |
| `/api/tours/:id` | GET | any authenticated | single tour (full, incl. steps) |
| `/api/tours` | POST | management | create tour (draft) |
| `/api/tours/:id` | PUT | management | update tour + replace steps in one payload |
| `/api/tours/:id` | DELETE | management | delete tour (cascades steps) |

Writes verify JWT role server-side; reads require valid auth. Same
`kedisAuthHeaders()` Bearer pattern as the rest of the app.

### 2.4 Initial tours (seeded by Kora)

Seeded via migration script into Neon (published status):

1. **Management dashboard tour** (~7 steps): map view, school list, KPI widgets,
   filters, VIA assistant, reports view, user management
2. **Field dashboard tour** (~5 steps): map, submit data, GPS, sync/offline, alerts
3. **School page tour** (~4 steps): profile, tabs, actions, history
4. **Inspections tour** (~4 steps): list, create inspection, checklist, submission

Selectors must be stable across the live bundle — verified against the deployed
`dist/kedis-dashboard.js` / actual DOM during QA before seed ships.

## 3. Player Mechanics (Flows-style spotlight)

- **Spotlight:** full-page dark overlay + rounded highlight ring over target via
  CSS box-shadow technique (`box-shadow: 0 0 0 9999px rgba(...)` on a positioned
  element over the target — darkens everything except the ring)
- **Tooltip bubble:** title, body, progress dots (step n/m), Next / Back / Skip.
  Positioned per step config, with arrow pointing at the target. Bounded to
  viewport (flip side if out of space)
- **Wait-for-element:** MutationObserver on `document.body` + max timeout
  (e.g. 8s) — the React app renders async; if a selector never resolves, skip
  the step silently and continue
- **Scroll:** `scrollIntoView({behavior:'smooth', block:'center'})` before spotlight
- **Completion:** mark done in localStorage on tour finish or skip; auto-play
  checks the flag and only plays unfinished tours, once per page load

## 4. Error Handling

- API unreachable → player never shows (silent no-op, mirrors dashboard's graceful
  degraded state; zero JS errors)
- Selector not found after timeout → skip step, continue tour, never brick the page
- Builder save validation: selector must resolve on the current page before the
  step can be saved (warns but allows override with explicit confirm)
- All write routes verify management role server-side (never trust client UI)
- Tour payloads validated server-side (title/body lengths, page_target whitelist,
  position whitelist, step_order sequence)

## 5. Deploy & Testing

### Deploy sequence (kedis discipline — all three, in order)

1. **Worker:** `cd ~/godseye && wrangler deploy` (new `/api/tours/*` routes +
   ROUTES table entries; `.vercelignore` keeps api/ out of Vercel — do NOT remove)
2. **DB migration + seed:** run `tours_schema.sql` + seed against the **prod DB**
   (verify marker first: `SELECT count(*) FROM schools;` — prod = 1608 schools,
   NOT the 28-school demo)
3. **Static pages:** bump `sw.js` `CACHE_NAME` (line 9 + header comment) in the
   SAME commit as player/builder/HTML changes → `git add` ONLY my files (never
   Freebuff WIP: api/*.js, app.js, VIA.js, SpatialView3D.js, dashboard.html) →
   commit → push main → Vercel auto-deploy
4. **Verify deploy landed:** curl live assets for new symbols + `/api/tours?page=dashboard` returns seeded tours

### QA

- **Local:** `npm start` (`npx serve .`) — serves static AND api/*.js as serverless
  functions; full end-to-end tour run on localhost
- **Auth-guarded pages without real creds:** console-inject
  `sessionStorage.setItem('kedis_auth', ...)` then navigate (sessionStorage
  persists across same-origin navigation)
- **Live:** login → trigger auto-play tour on dashboard → verify spotlight
  position/size over real elements via screenshot (Playwright pixel check or
  browser_vision) → verify Next/Back/Skip → verify completion flag → builder:
  create/edit/publish a tour as management, verify it appears for a field-agent
  session
- **Zero console errors** on all pages after player init

## 6. Out of Scope (YAGNI)

- Tour analytics (who completed what) — localStorage flag only, no DB tracking
- Multi-language tours
- Tour branching/conditionals
- Scheduling tours by time
- Builder theming / custom CSS per tour

## 7. Files Touched (planned)

| file | action |
|---|---|
| `assets/kedis-tour-player.js` | NEW — player |
| `tours.html` | NEW — builder page |
| `components/TourBuilder.js` | NEW — builder component (Babel-JSX) |
| `api/tours.js` | NEW — Worker handler |
| `worker.js` | EDIT — import + ROUTES entries |
| `db/tours_schema.sql` | NEW — tables |
| `db/seed_tours.js` | NEW — seed initial tours |
| `dashboard.html`, `school.html`, `inspections.html`, `field-dashboard.html` | EDIT — player script tag + init |
| `sw.js` | EDIT — CACHE_NAME bump |

## 8. Risks & Mitigations

- **Selectors vs prebuilt bundle:** dashboard DOM is generated by
  `dist/kedis-dashboard.js` — selectors must target classes/ids that exist in the
  deployed bundle, verified live before seed ships
- **Player z-index fights:** existing floating widgets (VIA FAB z-[3001], CameraCluster
  z-[45], CommandCenter) — player overlay uses a high z-index (e.g. 9999) and must
  sit above all; verified in widget-layout QA
- **Freebuff concurrent edits:** never `git add -A`; stage only tour-system files
- **SW stale cache:** browsers may serve old player until CACHE_NAME bump lands in
  the same commit
