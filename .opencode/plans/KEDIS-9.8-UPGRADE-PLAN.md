# KEDIS — 9.8 Upgrade Plan

> **Audience:** Solo dev, 3-month window, Vercel + Neon hosting.  
> **From:** 5.5/10 (prototype)  
> **Target:** 9.8/10 (production government system)  
> **Strategy:** Module-based, tiered by priority — each module has P0/P1/P2 tasks so you can cut scope without leaving gaps.

---

## Contents

1. [The Gap: Why 5.5 and Not 9.8](#the-gap-why-55-and-not-98)
2. [Module A — Security & Secrets (P0)](#module-a--security--secrets-p0)
3. [Module B — Authentication & Access Control (P0)](#module-b--authentication--access-control-p0)
4. [Module C — Backend & API (P0/P1)](#module-c--backend--api-p0p1)
5. [Module D — Database & Data Layer (P1)](#module-d--database--data-layer-p1)
6. [Module E — Architecture & Build System (P1)](#module-e--architecture--build-system-p1)
7. [Module F — Feature Completeness (P1/P2)](#module-f--feature-completeness-p1p2)
8. [Module G — Testing & CI (P1)](#module-g--testing--ci-p1)
9. [Module H — UX & Design Polish (P2)](#module-h--ux--design-polish-p2)
10. [Module I — PWA & Offline (P2)](#module-i--pwa--offline-p2)
11. [Module J — Enterprise & Scale (P2/Nice-to-have)](#module-j--enterprise--scale-p2nice-to-have)
12. [Timeline: Solo Dev, 3 Months](#timeline-solo-dev-3-months)
13. [9.8 Target Scores per Module](#98-target-scores-per-module)

---

## The Gap: Why 5.5 and Not 9.8

### Scoring weight analysis

The current average (5.5) is dragged down by three critical categories:

| Category | Score | Weight | Contribution |
|---|---|---|---|
| Security | 3/10 | Critical | −17% of perfect |
| Completeness | 5/10 | High | −12% |
| Code Quality & Maintainability | 5/10 | High | −12% |
| Authentication | 5/10 | High | −12% |
| Architecture | 6/10 | Medium | −8% |
| Backend/API | 6/10 | Medium | −8% |
| Performance | 6/10 | Medium | −8% |
| PWA & Offline | 6/10 | Medium | −8% |
| Deployment & DevOps | 5/10 | High | −12% |
| Database | 7/10 | Medium | −4% |
| Frontend Quality | 7/10 | Low | −2% |
| UX/UI Design | 8/10 | Low | — |

**To reach 9.8, every category must hit ≥9.5.** No weak links — a government system is only as strong as its weakest point.

### What 9.8 means concretely

- **Security:** Zero hardcoded secrets. Full auth on every endpoint. Rate-limited. Pen-test-ready. CSRF protected. All secrets in env vars, none in git history.
- **Completeness:** No "coming soon" anywhere. Every sidebar item is a real, working view. Data is dynamic, not hardcoded mock values.
- **Code Quality:** Full test suite (unit + integration + E2E). TypeScript across the entire codebase. ESLint with strict config. Zero warnings.
- **Architecture:** Proper module system (Vite or Next.js). Shared utility libraries. No global namespace pollution. Zero duplications.
- **Backend:** Migration system. Input validation. Pagination. Monitoring. Error reporting.
- **Authentication:** 2FA-ready. Account lockout. Password reset. Server-enforced RBAC on every endpoint.
- **Performance:** No Babel standalone. Bundled, minified, code-split. Lazy-loaded routes. Optimized images.
- **PWA:** Full offline support with background sync for field agents. Update notifications.
- **Database:** Indexes, proper types (PostGIS), timestamps, migration system.
- **UX:** Real photos, no placeholders. WCAG 2.1 AA compliance. i18n-ready.

### Solo-dev reality check

A solo dev in 1-3 months cannot reach 9.8 on every dimension. This plan is therefore **tiered**:

| Tier | Target score | Time estimate | Description |
|---|---|---|---|
| **P0** | 7.0-7.5 | ~3-4 weeks | Security baseline, auth, essential fixes — safe to deploy |
| **P1** | 8.0-8.5 | ~6-8 weeks | Build system, tests, feature completeness, backend hardening |
| **P2** | 9.0-9.5 | ~10-12 weeks | Full polish, offline, enterprise features, i18n |
| **Nice-to-have** | 9.8+ | 12+ weeks | PostGIS, 2FA, real-time, mobile app |

Each module below is tagged with P0/P1/P2 so you can decide your ambition level.

---

## Module A — Security & Secrets (P0)

**Current: 3/10 → Target: 10/10**  
**Effort: 4-5 days**

### A-P0: Critical (do before deploying anywhere)

| # | Task | File(s) | Why |
|---|---|---|---|
| A.1 | Rotate Pinata API key and secret | `api/upload.js` | Hardcoded in source — compromised. Generate new keys, move to `PINATA_API_KEY` / `PINATA_API_SECRET` env vars |
| A.2 | Rotate JWT secret | `api/auth/login.js`, `api/auth/me.js` | `kedis-dev-secret-change-in-production` is the default — change and set via `JWT_SECRET` env var |
| A.3 | Rotate Vercel OIDC token | `.env` | The committed OIDC token in `.env:21` grants broad access to the Vercel project. Revoke in Vercel dashboard immediately |
| A.4 | Remove `.env` from git history | Git | Use `git filter-branch` or `bfg` to purge `.env` from all commits. Add `.env` to `.gitignore` |
| A.5 | Move all hardcoded secrets to env vars | `api/auth/setup.js` | Dev credentials (`<rotated>!`, `<rotated>!`) should only exist as env-var overrides, not in source |
| A.6 | Add authentication check to `api/assessment.js` | `api/assessment.js` | Currently accepts submissions from anyone with the URL. Verify JWT token before processing |
| A.7 | Add authentication check to `api/schools.js` POST | `api/schools.js` | School creation must require a valid session |

### A-P1: High

| # | Task | File(s) | Why |
|---|---|---|---|
| A.8 | Add rate limiting to login endpoint | `api/auth/login.js` | Brute-force protection. Use `@upstash/ratelimit` or a simple in-memory counter (Vercel edge-compatible) |
| A.9 | Add request size limits | `api/upload.js` | Reject payloads > 10MB before processing |
| A.10 | Add CSRF token to mutating endpoints | All POST endpoints | SameSite=Lax is partial protection. Add a CSRF token for state-changing requests |
| A.11 | Validate MIME type from data URL | `api/upload.js` | Reject non-image MIME types (only allow `image/jpeg`, `image/png`, `image/webp`) |
| A.12 | Add `Secure` flag to cookie in production | `api/auth/login.js` | Currently only added when `VERCEL_ENV=production` — verify the logic is correct |

### A-P2: Long-term

| # | Task | File(s) | Why |
|---|---|---|---|
| A.13 | Security headers (CSP, HSTS, X-Frame-Options) | `vercel.json` | Government security compliance |
| A.14 | API key rotation automation | New: `scripts/` | Script to rotate Pinata keys and update Vercel env vars |
| A.15 | Penetration test readiness checklist | `docs/security/` | Document all security controls for audit |

---

## Module B — Authentication & Access Control (P0)

**Current: 5/10 → Target: 10/10**  
**Effort: 5-7 days**

### B-P0: Critical

| # | Task | File(s) | Why |
|---|---|---|---|
| B.1 | Server-side auth enforcement on ALL API endpoints | All `api/` files | Every endpoint must verify JWT before processing. Currently `assessment.js` and `schools.js` POST skip auth |
| B.2 | Add role check on assessment POST | `api/assessment.js` | Only `field-agent` role should submit assessments |
| B.3 | Add role check on school creation POST | `api/schools.js` | Only `management` role should create schools |
| B.4 | Fix `requireAuth()` race condition | `assets/auth.js` | Add `verifySession()` call before allowing render, not after. Use a Promise-based guard pattern |

### B-P1: High

| # | Task | File(s) | Why |
|---|---|---|---|
| B.5 | Add password strength validation | `api/auth/setup.js` | Enforce minimum length, complexity on seed/admin accounts |
| B.6 | Add account lockout after 5 failed attempts | `api/auth/login.js` | Store failed attempts in DB (new `login_attempts` table or `failed_attempts` counter on `users`) |
| B.7 | Add password reset flow | New: `api/auth/reset.js`, `reset.html` | Essential for real government users who can't call a dev to reset |
| B.8 | Replace hardcoded dev credentials with env-var overrides | `api/auth/setup.js` | Default credentials should be set via env, not source code. Remove `<rotated>!` and `<rotated>!` from source |
| B.9 | Add user management UI | New: `components/UserManagement.js` | Allow `management` role to create/edit/disable users |

### B-P2: Nice-to-have

| # | Task | File(s) | Why |
|---|---|---|---|
| B.10 | JWT refresh token mechanism | `api/auth/refresh.js` | Allow long-lived sessions without re-login |
| B.11 | 2FA via TOTP | New: `api/auth/2fa.js` | Government-grade security for admin accounts |
| B.12 | Session revocation (token blacklist) | New: `db/blacklist` | Allow admins to immediately revoke any session |

---

## Module C — Backend & API (P0/P1)

**Current: 6/10 → Target: 9.5/10**  
**Effort: 2 weeks**

### C-P0: Critical

| # | Task | File(s) | Why |
|---|---|---|---|
| C.1 | Replace `;`-splitting in seed script | `api/seed.js` | Fragile — breaks if any SQL string contains `;`. Use a proper SQL file read or parameterized multi-statement execution |
| C.2 | Remove inline DDL from assessment handler | `api/assessment.js` | `CREATE TABLE IF NOT EXISTS` in a request handler is a race condition and breaks single-source-of-truth |

### C-P1: High

| # | Task | File(s) | Why |
|---|---|---|---|
| C.3 | Add database migration system | New: `db/migrations/` | Use a simple file-based migration runner. Schema changes become tracked, versioned, repeatable |
| C.4 | Consolidate schema into one source of truth | `db/schema.sql` (canonical) | Currently duplicated across `db/schema.sql`, `api/seed.js`, `api/assessment.js`. Only `db/schema.sql` should define the schema |
| C.5 | Add input validation library | All POST endpoints | Replace manual `if (!x)` checks with a schema validator (e.g., `zod` or `yup`). Validate types, bounds, required fields |
| C.6 | Add error monitoring | All `api/*.js` | Send 500 errors to a service (Sentry or similar). Currently silent failures are easy to miss |
| C.7 | Add pagination to schools GET | `api/schools.js` | Add `?page=X&limit=Y` params. Return `total`, `page`, `pages` in response envelope |
| C.8 | Add request logging middleware | New: `api/_middleware.js` | Log method, path, status, duration for every request. Essential for debugging and audit |
| C.9 | Return consistent JSON envelope | All API files | Standard format: `{ status, data?, error?, meta? }` across all endpoints |

### C-P2: Polish

| # | Task | File(s) | Why |
|---|---|---|---|
| C.10 | Add `updated_at` auto-update on schools | DB migration | Track when school records were last modified |
| C.11 | Add `Content-Negotiation` support | All API files | Return JSON by default, support `?format=csv` for export |
| C.12 | Add WebSocket or SSE for real-time updates | New: `api/events.js` | Push inspection completions, alerts, and notifications to connected dashboards |
| C.13 | Add health check endpoint | New: `api/health.js` | Return DB connection status, response times, version. Essential for monitoring |

---

## Module D — Database & Data Layer (P1)

**Current: 7/10 → Target: 9.5/10**  
**Effort: 1 week**

### D-P1: High

| # | Task | File(s) | Why |
|---|---|---|---|
| D.1 | Add indexes on foreign key columns | DB migration | `facilities.school_id`, `capacity.school_id`, `inspection_log.school_id`, `users.email` — no indexes means full table scans |
| D.2 | Add `updated_at` timestamp to `schools` table | DB migration | Current audit trail is incomplete — no way to know when a school was last updated |
| D.3 | Replace comma-separated `photos` field | DB migration | Create a `school_photos` table: `(id, school_id, url, uploaded_by, uploaded_at, sort_order)` |
| D.4 | Remove `'fair'` from facilities rating CHECK constraint | DB migration | Dead value — frontend only uses `good`, `warning`, `critical`. Clean up the domain |
| D.5 | Add indexes on `school_overview` join columns | DB migration | `schools.constituency_id`, `constituencies.id` — improve view performance |
| D.6 | Materialize `school_overview` as a proper view or periodic refresh | DB migration | Currently 5 LEFT JOINs on every query. Fine at 28 schools, will hurt at 500+. |

### D-P2: Nice-to-have

| # | Task | File(s) | Why |
|---|---|---|---|
| D.7 | Migrate constituency bounds to PostGIS geometry | DB migration | Replace `center_lat`/`center_lng`/`bounds_*` with `geometry(Polygon, 4326)`. Enables real spatial queries |
| D.8 | Add `schools.geom` computed column | DB migration | PostGIS point geometry from `lat`/`lng` for spatial indexing |
| D.9 | Add full-text search on `schools.name` | DB migration | Enable `tsvector` column for fast text search without loading all rows |
| D.10 | Add database backup automation | New: `scripts/backup.sh` | Scheduled pg_dump to object storage. Government data must be recoverable |

---

## Module E — Architecture & Build System (P1)

**Current: 6/10 → Target: 9.5/10**  
**Effort: 2-3 weeks**

### E-P1: High

| # | Task | File(s) | Why |
|---|---|---|---|
| E.1 | Replace Babel standalone with Vite build | Entire frontend | Babel standalone is 700KB+ of runtime compilation. Vite gives you: ES modules, tree-shaking, fast dev server, production builds with code splitting |
| E.2 | Convert all components to ES modules | All `components/*.js` | Replace global functions with `export default function Component()`. Add `import`/`export` statements |
| E.3 | Create shared utility module | New: `src/utils/` | Extract health config, color maps, format helpers, `escHtml()` into one place. Eliminates all 6 duplications |
| E.4 | Create shared constants module | New: `src/constants.js` | RATING_OPTIONS, RATING_LABELS, RATING_COLORS, FACILITY_KEYS — single source of truth |
| E.5 | Add TypeScript | All JS files | Optional but strongly recommended. Start with JSDoc `// @ts-check`, migrate to `.ts` gradually |
| E.6 | Add ESLint with strict config | Root `.eslintrc` | Catch unused variables, unsafe patterns, accessibility issues before they reach production |
| E.7 | Restructure project folders | Root | Move source files to `src/` with clear separation: `src/components/`, `src/pages/`, `src/utils/`, `src/api/` |

### E-P2: Polish

| # | Task | File(s) | Why |
|---|---|---|---|
| E.8 | Add code splitting / lazy loading | `app.js` | Load Analytics, HR, CommandCenter views only when navigated to |
| E.9 | Add React Router (or simple hash-router) | `app.js` | Enable deep-linking: `/dashboard#map`, `/dashboard#analytics`. Back/forward browser buttons work |
| E.10 | Add Prettier config | Root `.prettierrc` | Consistent formatting across all files |

---

## Module F — Feature Completeness (P1/P2)

**Current: 5/10 → Target: 9.5/10**  
**Effort: 4-6 weeks**

### F-P1: Complete existing stubs

| # | Task | File(s) | What it replaces |
|---|---|---|---|
| F.1 | Build real Inspection Management view | New: `components/InspectionsView.js` | sidebar stub → full view showing `inspection_log` data with filters, dates, and drill-down |
| F.2 | Build HR module with real data | `components/HRView.js` | Replace placeholder cards with: teacher list per school, student-teacher ratio heatmap, staffing gap analysis |
| F.3 | Build CommandCenter with real KPIs | `components/CommandCenter.js` | Replace all hardcoded mock values (`inspected: 12`, `pending: 4`, `alerts: 3`, `projects: 8`, `funding: 64`) with real counts from the database |
| F.4 | Add school creation form | `field-dashboard.html` (exists) + `dashboard.html` | Field agent portal already has this; add a version to the management dashboard |
| F.5 | Add data export (CSV) | New: `api/export.js` + button in UI | Export school list, assessments, analytics as CSV. Essential for government reporting |

### F-P2: New features

| # | Task | File(s) | What it does |
|---|---|---|---|
| F.6 | Build Projects module | New: `components/ProjectsView.js` | Track infrastructure projects (budget, contractor, timeline, status) — new DB table `projects` |
| F.7 | Build Alerts & Notifications module | New: `components/AlertsView.js` | Show system alerts: overdue inspections, critical infrastructure, score drops. Poll `/api/alerts` |
| F.8 | Build Reports Center | New: `components/ReportsView.js` | Generate printable reports: school profile PDF, constituency summary, county-wide stats |
| F.9 | Build User Management UI | New: `components/UserManagement.js` | Create/edit/disable users, assign roles, reset passwords |
| F.10 | Add school photo gallery to school twin | `components/SchoolWalkthrough.js` | Replace picsum.photos with actual uploaded photos from `school_photos` table |
| F.11 | Make landing page stats dynamic | `index.html` | Replace hardcoded "28 schools, 4 constituencies, 6,130 students, 230 teachers" with API-fetched live data |
| F.12 | Add timeline from real inspection_log | `components/SchoolTimeline.js` | Replace fabricated static events with real data from `inspection_log` and other audit tables |

---

## Module G — Testing & CI (P1)

**Current: 5/10 → Target: 9/10**  
**Effort: 1 week**

### G-P1: High

| # | Task | File(s) | Why |
|---|---|---|---|
| G.1 | Add `npm test` script | `package.json` | Fix the broken CI pipeline. Even a smoke test is better than nothing |
| G.2 | Add API integration tests | New: `tests/api/` | Test all endpoints: schools GET/POST, assessment POST, auth login/me/logout. Use `vitest` or `node:test` |
| G.3 | Add DB schema tests | New: `tests/db/` | Verify all tables exist, constraints are correct, `school_overview` view compiles |
| G.4 | Fix GitHub Actions workflow | `.github/workflows/npm-publish.yml` | Replace `npm test` with actual test runner. Add lint step. Consider running on push, not just release |
| G.5 | Add security scan to CI | `.github/workflows/` | Run `npm audit` or `snyk` on every PR. Catch vulnerable dependencies automatically |

### G-P2: Nice-to-have

| # | Task | File(s) | Why |
|---|---|---|---|
| G.6 | Add E2E tests with Playwright | New: `tests/e2e/` | Test full user flows: login → dashboard → select school → submit assessment |
| G.7 | Add Lighthouse CI | `.github/workflows/` | Performance, accessibility, SEO budgets. Fail CI if scores drop below threshold |
| G.8 | Add visual regression tests | New: `tests/visual/` | Catch unintended UI changes with screenshot comparison |

---

## Module H — UX & Design Polish (P2)

**Current: 8/10 → Target: 10/10**  
**Effort: 2 weeks**

### H-P2: Polish

| # | Task | File(s) | What it does |
|---|---|---|---|
| H.1 | Replace picsum.photos with real photos | `components/SchoolHero.js`, `components/SchoolWalkthrough.js` | Use `school_photos` table; fall back to a branded gradient placeholder |
| H.2 | Add WCAG 2.1 AA compliance audit | All pages | Run axe DevTools; fix color contrast, focus order, screen reader labels, error announcements |
| H.3 | Add i18n infrastructure | New: `src/i18n/` | Create locale files for English + Swahili. Add language switcher. Wrap all user-facing strings |
| H.4 | Add loading skeleton animations | All list/chart components | Replace spinner text with pulsing skeleton UI matching final layout |
| H.5 | Add smooth page transitions | `app.js` | CSS transitions between views (fade + slide) for polished feel |
| H.6 | Add dark/light mode toggle | New: `components/ThemeToggle.js` | System preference detection + manual override. Saves choice to localStorage |
| H.7 | Add data export buttons | `components/AnalyticsView.js`, `components/CommandCenter.js` | CSV export for analytics data, school lists, inspection reports |
| H.8 | Add "Last updated" timestamps throughout | Dashboard, school twin | Show when data was last synced — critical for trust in a government system |
| H.9 | Add help/onboarding tooltips | Dashboard | First-visit tooltips explaining map, filters, analytics. Dismissible, stored in localStorage |

---

## Module I — PWA & Offline (P2)

**Current: 6/10 → Target: 9.5/10**  
**Effort: 1-2 weeks**

### I-P2: High for field agents

| # | Task | File(s) | What it does |
|---|---|---|---|
| I.1 | Add Background Sync for field submissions | `sw.js`, `field-dashboard.html` | Queue assessment submissions when offline, submit automatically when connectivity returns |
| I.2 | Add "Add to Home Screen" prompt | All pages | Intercept `beforeinstallprompt` event, show custom prompt UI |
| I.3 | Add service worker update notification | `sw.js`, all pages | Show "New version available — refresh?" banner when SW detects update |
| I.4 | Cache API data for offline viewing | `sw.js` | `GET /api/schools` response cached in IndexedDB via `workbox` or custom handler |
| I.5 | Add offline indicator | `assets/auth.js` or new utility | Show banner when `navigator.onLine` changes. Disable submit buttons with explanation |
| I.6 | Add IndexedDB offline storage | New: `assets/db.js` | Store schools, assessments, inspections locally. Sync on reconnect |

### I-P2: Nice-to-have

| # | Task | File(s) | What it does |
|---|---|---|---|
| I.7 | Cache CDN resources in SW | `sw.js` | Pre-cache React, Leaflet, Chart.js, Lucide so app works fully offline |
| I.8 | Add periodic background sync | `sw.js` | Check for new inspections/alerts periodically even when app is closed |

---

## Module J — Enterprise & Scale (P2/Nice-to-have)

**Current: N/A → Target: 9.8**  
**Effort: 2-3 weeks**

### J-P2: Nice-to-have

| # | Task | File(s) | What it does |
|---|---|---|---|
| J.1 | Add PostGIS geospatial queries | DB migration | Replace rectangle bounds with proper polygon geometry. Enable: "find schools within 5km of a location", "which constituency has the best spatial coverage" |
| J.2 | Add monitoring dashboard | New: `api/health.js`, Vercel Analytics | Track API response times, error rates, DB connection pool usage, 99th percentile latency |
| J.3 | Add structured logging | All API files | JSON-formatted logs with correlation IDs. Ship to log aggregation service |
| J.4 | Add database connection pooling config | `api/*.js` | Neon's serverless driver handles this, but verify pool configuration for concurrent requests |
| J.5 | Add rate limiting on all endpoints | New: `api/_middleware.js` | Apply per-IP, per-route rate limits. Protect against abuse and accidental DDoS |
| J.6 | Add audit log viewer | New: `components/AuditLogView.js` | Searchable, filterable view of `inspection_log`, login attempts, and system events |
| J.7 | Add data retention policy | New: `scripts/retention.js` | Archive or purge old inspection data per government data retention regulations |
| J.8 | Add backup & restore automation | New: `scripts/backup.sh` | Daily pg_dump to object storage. Document restore procedure |

---

## Timeline: Solo Dev, 3 Months

```
Month 1 (P0 = 7.0-7.5 target):
├── Week 1:  Module A — Security & Secrets (5 days)
├── Week 2:  Module B — Authentication & Access Control (5 days)
├── Week 3:  Module C — Backend & API — essentials (5 days)
└── Week 4:  Module G — Testing & CI (3 days) + Buffer (2 days)

Month 2 (P1 = 8.0-8.5 target):
├── Week 5:  Module E — Architecture & Build System (5 days)
├── Week 6:  Module D — Database & Data Layer (5 days)
├── Week 7:  Module F — Feature Completeness: inspections, HR, Command Center (5 days)
└── Week 8:  Module C — Backend & API — remaining (3 days) + Buffer (2 days)

Month 3 (P2 = 9.0-9.5 target):
├── Week 9:  Module F — Feature Completeness: remaining features (5 days)
├── Week 10: Module H — UX & Design Polish (5 days)
├── Week 11: Module I — PWA & Offline (5 days)
└── Week 12: Module J — Enterprise (3 days) + Final testing, deploy, docs (2 days)
```

### Cutting scope

If you have fewer than 3 months, drop modules in this order (cut from the bottom):

1. **Module J** — Enterprise features (PostGIS, monitoring, backup automation)
2. **Module I** — Advanced PWA (Background Sync, IndexedDB offline — keep basic SW)
3. **Module H** — UX polish (i18n, dark/light mode, animations)
4. **Module F-P2** — New features (Projects, Reports Center — complete the stubs first)
5. **Module G-P2** — E2E tests (keep integration tests)

**Minimum viable government system (6 weeks):** Modules A + B + C + D + G-P0/P1 → achieves ~7.5/10.

---

## 9.8 Target Scores per Module

| Module | Current | P0 (4wk) | P1 (8wk) | P2 (12wk) | Nice-to-have |
|---|---|---|---|---|---|
| A — Security | 3/10 | 8/10 | 9/10 | 9.5/10 | 10/10 |
| B — Authentication | 5/10 | 7/10 | 8.5/10 | 9.5/10 | 10/10 |
| C — Backend & API | 6/10 | 7/10 | 8.5/10 | 9.5/10 | 9.5/10 |
| D — Database | 7/10 | 7/10 | 8.5/10 | 9.5/10 | 9.5/10 |
| E — Architecture | 6/10 | 6/10 | 8/10 | 9.5/10 | 9.5/10 |
| F — Completeness | 5/10 | 5/10 | 7/10 | 9/10 | 9.5/10 |
| G — Testing & CI | 5/10 | 7/10 | 8.5/10 | 9/10 | 9.5/10 |
| H — UX/UI | 8/10 | 8/10 | 8.5/10 | 9.5/10 | 10/10 |
| I — PWA & Offline | 6/10 | 6/10 | 7/10 | 8.5/10 | 9.5/10 |
| J — Enterprise | — | — | — | — | 9.5/10 |
| **Overall** | **5.5/10** | **~7.0/10** | **~8.3/10** | **~9.3/10** | **~9.8/10** |

Scores are cumulative — each tier builds on the previous.

---

## Execution Principles

### 1. Module order within a tier matters

P0 order is strict: **Security first, always.** You cannot have P0 authentication without P0 secrets rotation.

P1 order is flexible: Build system (E) before features (F) — write code in the new system, don't write more global components.

### 2. Each PR/task must not regress security

No task should introduce a new security vulnerability. If you need to add a feature that requires an unprotected endpoint, add auth to that endpoint first.

### 3. The audit scores are your acceptance criteria

When you finish a module, re-score it against the target. If it is below target, the module is not done.

### 4. Document as you go

Every schema change, every new env var, every architectural decision goes into `docs/`. The `omix-designs/notes/README.md` rule exists for a reason — keep it updated.

---

## Quick-Start: P0 Sprint (Week 1-2)

The fastest path from 5.5 → 7.0:

```
Day 1-2:   A.1-A.5 (rotate secrets, purge .env from git, move secrets to env vars)
Day 3-4:   A.6-A.7 (add auth to unprotected endpoints)
Day 5:     B.1-B.3 (enforce auth + role checks on all endpoints)
Day 6:     B.4 (fix requireAuth race condition)
Day 7-8:   C.1-C.2 (fix seed script, remove inline DDL)
Day 9:     G.1-G.2 (add npm test, API smoke tests)
Day 10:    G.4 (fix CI pipeline)
```

After this sprint, you have a **safe-to-deploy** system. Everything after is quality and features.

---

*End of plan.*
