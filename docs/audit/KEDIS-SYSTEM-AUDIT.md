# KEDIS — System Analysis & Audit

**System:** Kericho Education Data & Information System  
**Date:** July 2026  
**Auditor:** opencode  
**Version:** 1.0.0  

---

## Overall Rating: 5.5 / 10

| Category | Score |
|---|---|
| Architecture | 6/10 |
| Frontend Quality | 7/10 |
| Backend/API Quality | 6/10 |
| Database Design | 7/10 |
| Security | 3/10 ⚠️ |
| Authentication | 5/10 |
| Code Quality & Maintainability | 5/10 |
| Deployment & DevOps | 5/10 |
| Performance | 6/10 |
| UX/UI Design | 8/10 |
| Completeness | 5/10 |
| PWA & Offline | 6/10 |
| **Overall** | **5.5 / 10** |

**Executive Summary:** KEDIS is a visually impressive, well-structured early-stage prototype. The design system and UX are strong. The architecture is simple and deployable. However, it has **critical security issues** (hardcoded API keys, JWT secret, committed OIDC token), no tests, no linting, and several placeholder modules. It is not production-ready for a government system handling real student data.

---

## 1. Architecture: 6/10

### What works
- Clean separation: static frontend (React CDN + Babel standalone) + Vercel serverless API + Neon Postgres
- No build step for JS — works as a pure static site with Babel standalone runtime compilation
- SPA-style management dashboard, separate field-agent portal (vanilla JS), and a School Digital Twin page
- Vercel routes are well-configured (`vercel.json`) with proper asset routing and SPA fallback
- Service worker with network-first for APIs, cache-first for static assets

### Problems
- No module system — all React components are globals (window pollution, no tree-shaking, no dead-code elimination). Adding a component requires manually inserting a `<script>` tag in the correct dependency order in the HTML file.
- No bundler means no TypeScript, no static analysis, no ES module imports/exports — every `const` declaration is a potential global collision
- `app.js` (dashboard) and `field-dashboard.html` (field agent) duplicate facilities logic and health-config dictionaries
- Babel standalone is ~700KB+ loaded and compiled at runtime — terrible for mobile connections in rural Kenya
- No client-side router: view switching in `app.js` is manual state + conditional rendering; deep-linking and browser back/forward are broken
- The field-agent portal is vanilla JS while the dashboard is React — inconsistent stack across the two main user interfaces

---

## 2. Frontend Quality: 7/10

### What works
- Clean, consistent dark theme built with Tailwind CSS utility classes
- Components use functional React patterns (hooks, refs, effects) correctly
- Leaflet maps work well with constituency boundary rectangles and color-coded health markers
- Chart.js analytics with three views: health doughnut, constituency bar chart, score histogram
- Good responsive design: mobile sidebar overlay, bottom drawer pattern, filter drop-downs adapt to screen width
- Accessible: skip-to-content link, ARIA labels on interactive elements, visible focus styles, `prefers-reduced-motion` media query respected
- Thoughtful UX details: loading spinners, error states with retry buttons, empty states with helpful messages, toast notifications with success/error variants
- Consistent visual language: glass-panel, clay-card, icon-btn patterns

### Problems
- `SchoolWalkthrough.js:23` uses `Math.random()` on every render to pick inspector names from a list — non-deterministic, breaks React hydration
- Photo upload in field-dashboard transmits base64 data URLs over JSON — ~33% overhead vs binary upload
- Picsum.photos as placeholder imagery — works for development but looks unprofessional for a government system
- No client-side form validation beyond HTML5 `required` attributes
- No i18n — all text hardcoded in English, no number/date locale formatting
- `RightDrawer.js` links to `school.html` but hardcodes the link instead of reacting to `school.id` dynamically (it does work, but only because `school.id` is used in the template literal)

---

## 3. Backend/API Quality: 6/10

### What works
- Vercel serverless with Neon Postgres via `@neondatabase/serverless` — fast edge-compatible database access
- Schools GET endpoint returns a clean `constituencies` + `schools_overview` joined payload in a single query
- Assessment POST endpoint is a proper upsert: delete-then-insert for facilities and capacity rows
- Health scoring is calculated server-side from facility ratings using a score map (`good: 90, warning: 55, critical: 25`)
- Auth REST endpoints follow consistent patterns: `login`, `me`, `logout`, `setup`
- Proper HTTP status codes (`400`, `401`, `405`, `500`) with JSON error bodies
- `inspection_log` table captures every submission as JSONB — full audit trail

### Problems
- `api/seed.js` runs SQL by splitting on `;` — fragile, will break if any string literal contains a semicolon
- Schema DDL is duplicated across `db/schema.sql`, `api/seed.js` (inline), and `api/assessment.js` (inline `CREATE TABLE IF NOT EXISTS`) — violates single-source-of-truth
- No database migration system — schema drift between environments is inevitable without manual reconciliation
- No input sanitization beyond basic `parseInt`/`parseFloat` — SQL injection is prevented by Neon's tagged template literals, but the API has no rate limiting, no request size limits, no body validation library
- `api/upload.js` hardcodes Pinata API credentials in source code (see Security below)
- No `Content-Type` negotiation on GET endpoints (always JSON)
- All validation is manual `if` statements — no schema validation library
- `api/assessment.js` creates tables inline during request handling — this could silently fail (caught by the outer try/catch) or cause race conditions under concurrent requests

---

## 4. Database Design: 7/10

### What works
- Normalized but not over-engineered: `constituencies`, `schools`, `facilities`, `capacity`, `inspection_log`, `users`
- `school_overview` SQL view joins all data for the dashboard query — clean abstraction
- JSONB in `inspection_log` provides flexible, schema-less audit trail
- Foreign keys with `ON CONFLICT DO NOTHING` for idempotent seeding
- `student_teacher_ratio` is computed in the view as a derived column

### Problems
- `health` and `score` on `schools` table are denormalized — recalculated on every assessment submission (acceptable for 28 schools, breaks down at scale)
- `photos` on `schools` is a comma-separated TEXT field — should be a separate `photos` table or at least a JSONB array
- `capacity` table is one row per school with `(school_id, students, teachers)` — these could simply be columns on `schools`
- Constituencies use hardcoded lat/lng bounds as four separate columns — no PostGIS geometry type used (simple rectangle approximation)
- No indexes besides implicit primary key indexes — `school_overview` view performs 5 LEFT JOINs with no indexes on `school_id` or `type`
- No `updated_at` or `created_at` timestamps on `schools` table
- CHECK constraint on `facilities.rating` includes `'fair'` but the frontend only uses `good`, `warning`, `critical` — `'fair'` is a dead value
- Constituency bounds are stored as individual columns instead of a spatial type — prevents geospatial queries

---

## 5. Security: 3/10 ⚠️

### Critical issues
1. **Hardcoded Pinata API key in `api/upload.js:6-7`** — `e189d65c0d8a251358f1` / `90279f935b086b3fa8c999566e0cb557d79ed7b06aa85690798e770515d578f8` — any developer who clones the repo can upload arbitrary files to this Pinata account at the project's expense.
2. **Dev JWT secret in `api/auth/login.js:10`** — `kedis-dev-secret-change-in-production` — the comment says to change it, but the default falls through. If not overridden via `JWT_SECRET` env var, anyone can forge valid JWTs.
3. **Live Vercel OIDC token committed in `.env:21`** — A production OIDC token granting broad access to the Vercel team and project. This token should be considered compromised and rotated immediately.
4. **`.env` file is committed to git** — contains infrastructure secrets (OIDC token, Vercel environment metadata).

### High-severity issues
5. **No authentication on `api/assessment.js`** — any actor with the URL can submit assessment data (facilities, capacity, contact info, photos) without a valid session.
6. **No authentication on `api/schools.js` POST** — anyone can create new school records.
7. **No rate limiting on any endpoint** — the login endpoint is trivially brute-forceable.
8. **No request size limits** — `api/upload.js` could receive arbitrarily large payloads (though Pinata would eventually reject).
9. **`api/upload.js` accepts arbitrary MIME types** from the data URL — could upload non-image content.
10. **No CSRF protection** — `SameSite=Lax` on the auth cookie provides partial protection but is not comprehensive.
11. **No row-level security** — any authenticated user (management or field-agent) can access all data across the entire county.

---

## 6. Authentication: 5/10

### What works
- httpOnly JWT cookie — not accessible to JavaScript, prevents XSS-based token theft
- Hybrid approach: sessionStorage for synchronous permission checks + `GET /api/auth/me` for server verification on cold starts
- Passwords hashed with bcrypt at cost factor 10 (appropriate)
- 8-hour session expiry enforced both client-side and server-side
- Role-based access control: `management` vs `field-agent` roles with separate portals
- Logout clears both the httpOnly cookie (server-side) and sessionStorage (client-side)

### Problems
- `requireAuth()` is synchronous and only checks sessionStorage — a user with browser dev tools can trivially modify `sessionStorage` to bypass the guard. The `verifySession()` API call catches this but runs asynchronously after page render, creating a window where the dashboard content is briefly visible.
- Dev credentials hardcoded in `api/auth/setup.js:31-32`: `admin@gov.ke` / `GoDs3y3!` and `agent@gov.ke` / `F13ldW0rk!`
- No account lockout after repeated failed login attempts
- No multi-factor authentication
- No password reset flow — passwords are set at seed time and cannot be changed
- Server-side session revocation is impossible — there is no token blacklist or refresh token mechanism; you must wait for the 8-hour JWT expiry
- `api/assessment.js` and `api/schools.js` POST do not verify the JWT — any caller can submit data

---

## 7. Code Quality & Maintainability: 5/10

### What works
- Consistent naming conventions: camelCase in JavaScript, snake_case in SQL, PascalCase for React components
- Comments use a consistent style and mark future work with `// ponytail:` — a deliberate convention for stubs
- Components are small, focused, and single-purpose (average ~70 lines)
- Error handling in API endpoints follows a consistent try/catch pattern
- React components use early returns for error/loading states before the main render

### Problems
- No tests whatsoever — not even a test framework installed or configured. `npm test` is missing from `package.json`, causing the CI workflow to fail.
- No linting — every JS file is unchecked until runtime. No ESLint, no Prettier.
- No type checking — no TypeScript or JSDoc annotations.
- Health config objects (color maps, labels, status thresholds) are duplicated across `MapArea.js`, `RightDrawer.js`, `SchoolHero.js`, `SchoolInfrastructure.js`, `SchoolAIAnalysis.js`, and `KPIWidgets.js` — 6 copies of the same data.
- No shared utility module: `escHtml()` is defined inline in `field-dashboard.html` but not used elsewhere; `healthConfig()` is re-implemented in 3 places.
- Babel standalone eliminates the possibility of ES module imports — forcing the global component pattern.
- `trickle/notes/README.md` is explicitly noted as outdated in `AGENTS.md` but hasn't been updated.
- `.gitignore` does not include `.env` — the file is committed.
- Hardcoded absolute path in `db/seed_neon.js`: `/root/godseye/db/seed_demo.sql` — will not run from any other location or CI environment.

---

## 8. Deployment & DevOps: 5/10

### What works
- Vercel deployment configuration via `vercel.json` with proper route definitions
- Tailwind CSS build pipeline: `npm run build:css`
- Service worker caches static assets for offline-capable PWA
- Environment variables template in `.env` (though empty and committed)

### Problems
- CI workflow (`.github/workflows/npm-publish.yml`) runs `npm test` which does not exist — every release-triggered run will fail
- No staging or preview environment separation in the Vercel config
- No database migration strategy — the schema is created ad-hoc by hitting `GET /api/seed` after deployment
- `DATABASE_URL` is empty in `.env` — must be manually set in Vercel project dashboard (fragile, no documentation)
- `PW_B64` environment variable convention for local DB scripts is undocumented
- Service worker registers on every page but there is no update prompt for users when a new version is deployed
- No deployment checklist or documented release process

---

## 9. Performance: 6/10

### What works
- Cache-Control header on schools API: `public, max-age=60, s-maxage=60`
- Service worker provides cache-first strategy for static assets (HTML, CSS, auth.js)
- Leaflet uses CartoDB dark tiles — lightweight, pre-rendered raster tiles
- Schools data fetched once at app mount and passed via props (no redundant API calls)

### Problems
- Babel standalone (~700KB+) is loaded and parsed on every page load — enormous runtime compilation cost for rural network conditions
- All React components are individual script tags downloaded sequentially — no bundling, no HTTP/2 push, many round-trips
- Picsum.photos placeholder images are full-resolution — no responsive image sizing or `loading="lazy"`
- Photo upload flow encodes files as base64 data URLs (~33% size overhead) and transmits them over JSON rather than as binary `multipart/form-data`
- No lazy loading for off-screen content on the landing page or analytics section
- `school_overview` SQL view performs 5 LEFT JOINs for every school query — no materialization or caching
- Schools API returns all records with no pagination — acceptable at 28 schools, will become a bottleneck past ~500

---

## 10. UX/UI Design: 8/10

### What works
- Stunning dark theme with aurora gradient backgrounds, glassmorphism panels, and subtle grid overlays
- Consistent visual language across the landing page, management dashboard, field portal, and school twin
- Clear health status indicators: colored dot badges, map marker colors, progress bars, score percentages
- Good information hierarchy in the analytics view with KPI cards, tabbed charts, and tooltips
- Mobile-responsive layout with bottom drawer pattern on the dashboard and column stacking everywhere
- All states handled: loading (spinner + message), error (icon + message + retry), empty (icon + message + action)
- Keyboard accessible: skip-link, focus-visible outlines, ARIA labels, reduced-motion media query
- "Virtual Walkthrough" photo cards and "AI Intelligence Summary" section feel premium and engaging
- Privacy and Terms pages included — good for government compliance

### Problems
- Placeholder images from picsum.photos — unprofessional for a government production system; should use actual school photos or a branded fallback
- Landing page stat numbers (28 schools, 4 constituencies, 6,130 students) are hardcoded in HTML — should be dynamic from the API
- HR view is entirely a placeholder — all four modules show "coming soon" text
- Timeline events on school twin page are fabricated static data, not sourced from the `inspection_log` table
- Landing page is extremely long on mobile — the dashboard preview, capabilities grid, how-it-works, roles, and security sections create excessive scrolling
- No data export functionality visible anywhere (no CSV/PDF buttons)

---

## 11. Completeness: 5/10

### Implemented
- ✅ School directory with search, constituency filter, and health status filter
- ✅ Interactive Leaflet map with constituency boundary rectangles and color-coded school markers
- ✅ Field agent assessment submission form with facility ratings, capacity update, contact info
- ✅ Photo upload pipeline (file → base64 → IPFS via Pinata)
- ✅ Health scoring algorithm based on facility ratings
- ✅ Analytics dashboard with Chart.js (health distribution, by constituency, score histogram)
- ✅ Authentication flow (login/logout, role routing, JWT cookie, sessionStorage cache)
- ✅ School digital twin profile page (hero, AI summary, infrastructure, walkthrough, timeline)
- ✅ PWA support (service worker, manifest.json, app icons)
- ✅ Privacy policy and terms of use pages

### Missing / Stubs
- ❌ Human Resources module — only aggregate stats visible, all four sub-modules are "coming soon"
- ❌ Command Center (sidebar view) — most KPIs are hardcoded mock values (`inspected: 12`, `pending: 4`, `alerts: 3`, `projects: 8`, `funding: 64`)
- ❌ "AI Command Center" sidebar entry — not implemented, routes to `PlaceholderView`
- ❌ Inspection Management view — placeholder only
- ❌ Project Management view — placeholder only
- ❌ Notifications & Alerts view — placeholder only
- ❌ User Management view — placeholder only
- ❌ Reports Center view — placeholder only
- ❌ Teacher/student attendance tracking
- ❌ Infrastructure project tracking (budget, contractors, timelines)
- ❌ Real-time notifications (no WebSocket, no polling)
- ❌ Data export (no CSV, PDF, or Excel generation)

---

## 12. PWA & Offline: 6/10

### What works
- Service worker pre-caches 15 core static assets on install (HTML pages, CSS, auth.js, icons)
- Network-first strategy for API calls with cache fallback — survives intermittent connectivity
- Navigation requests fall back to cached `/` (index.html) when offline
- `manifest.json` includes name, short_name, icons, theme_color, and display mode

### Problems
- Offline experience is poor — cached API responses from a previous session will be stale, and the field agent assessment form will not submit without a connection
- Babel standalone and all CDN dependencies (React, ReactDOM, Leaflet, Chart.js) fail when offline — the app degrades to a white screen
- No background sync (Service Worker `SyncManager`) — pending field assessments are lost when the user navigates away
- No "Add to Home Screen" prompt — users must manually add via browser menu
- No update notification when a new service worker is detected — users may run a stale version indefinitely

---

## Priority Remediation Roadmap

### Immediate (before production launch)
1. **Rotate all compromised secrets** — Pinata API key, JWT secret, Vercel OIDC token. Remove `.env` from git history with `git filter-branch` or `bfg`.
2. **Move all secrets to environment variables** — no hardcoded credentials in source code.
3. **Add authentication checks to `api/assessment.js` and `api/schools.js` POST** — verify JWT token on all mutating endpoints.
4. **Add rate limiting** to the login endpoint (at minimum) to prevent brute-force attacks.

### High priority
5. **Set `JWT_SECRET`** in the Vercel production environment.
6. **Add a proper database migration system** — no more inline DDL in API handlers.
7. **Replace base64 photo upload with binary `multipart/form-data`** — reduce overhead and improve reliability.
8. **Add server-side request validation** — use a library or at minimum trim/escape all string inputs.
9. **Add `Secure` flag to the auth cookie** in production — currently only added when `VERCEL_ENV=production`.

### Medium priority
10. **Add a test suite** — at minimum API integration tests and a smoke test.
11. **Add ESLint and fix existing issues** across all JS files.
12. **Define a shared constants/utilities module** — eliminate duplicated health configs and helper functions.
13. **Add pagination to the schools API** — future-proof for 200+ schools.
14. **Replace picsum.photos with real school photos** or a proper fallback placeholder.

### Nice-to-have
15. **Replace Babel standalone with a proper build step** (Vite or similar) for production.
16. **Add i18n support** for Swahili and Kalenjin languages.
17. **Implement background sync** for offline field agent submissions.
18. **Add an upgrade prompt** when a new service worker is detected.
19. **Add PostGIS geometry types** to the constituencies table for proper spatial queries.
