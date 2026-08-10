# KEDIS Code Review — 2026-08-10

> Scope: full repository (`main` @ `ba6fa10`), focused on security, auth, API hardening,
> data integrity, DevOps, docs accuracy, and repo hygiene.
> Methodology: static review of tracked files + `npm test` / `npm run build` runs.
> Companion doc: `docs/audit/next-phase.txt` (9.8 upgrade plan — status of its items at the end).

---

## Executive summary

The project has improved **a lot** since the 9.8-upgrade plan was written: auth is now enforced on
most endpoints, secrets moved from source to env vars, CI is real, and a proper build replaced
runtime Babel. `npm test` and `npm run build` both pass.

But a fresh pass found **6 critical issues**, several of which are **new** (not in the old plan):

| # | Severity | Finding | Location |
|---|----------|---------|----------|
| C1 | 🔴 Critical | Committed `.env.production` containing a live Vercel OIDC token (expired 2026-07-29, still must be purged + rotated) | `.env.production` (tracked) |
| C2 | 🔴 Critical | `GET /api/seed?reset=true` — **unauthenticated full DB wipe** (inspection_log, capacity, facilities, schools, constituencies) | `api/seed.js:140-153` |
| C3 | 🔴 Critical | JWT signed with a **hardcoded fallback secret** if `JWT_SECRET` is unset → forgeable admin tokens | `api/auth-utils.js:15`, `api/auth/login.js:11`, `api/auth/account.js:13` |
| C4 | 🔴 Critical | Shared **Mapillary user token shipped in client JS** + unauthenticated `/api/mapillary` proxy | `assets/map-config.js:33`, `api/mapillary.js` |
| C5 | 🔴 Critical | `/api/upload` — **no auth**, no size limit, no MIME whitelist → anyone can fill the shared Pinata account with arbitrary content | `api/upload.js` |
| C6 | 🟠 High | `GET /api/auth/setup` — unauthenticated, **leaks the full user list** (emails, roles, display names) | `api/auth/setup.js:74-84` |

Plus: no login rate limiting, schema drift that can 500 a fresh DB, missing security headers,
docs that actively contradict the repo, and ~6 MB of tool output/scratch files committed.

**Bottom line:** the codebase is at "demo-safe but not government-prod-safe". Fixing C1–C6 is
roughly a 1–2 day effort and should block any public launch.

---

## 🔴 Critical findings

### C1 — Committed Vercel OIDC token

`.env.production` is **tracked in git** (`git ls-files .env.production` → yes), despite `.gitignore`
listing `.env.*` (gitignore doesn't apply to already-tracked files). It contains
`VERCEL_OIDC_TOKEN` — a JWT scoped to the `godseye` Vercel project with `owner` level access.
Decoded claims: issued 2026-07-28, **expired 2026-07-29 08:20 UTC**, so it's currently dead — but:

1. It's still a live-looking credential in source control; anyone who clones can read it.
2. OIDC tokens can be re-issued with the same workflow; the pattern (committing env files) must stop.
3. The `exp` claim may be refreshed/rotated in Vercel — treat the credential class as compromised.

**Fix:** `git rm --cached .env.production` (keep the file locally via `.gitignore`), rotate/revoke
the token in Vercel dashboard, and add a secret-scan step to CI (a `scripts/secret-scan.sh`
already exists — wire it into `.github/workflows/ci.yml`).

### C2 — `/api/seed?reset=true` wipes the production DB with no auth

`api/seed.js` has **no auth gate at all** (no `authenticate`/`verifySession` import — verified).
`GET /api/seed?reset=true` (or `?clear=true`) executes:

```sql
DELETE FROM inspection_log; DELETE FROM capacity; DELETE FROM facilities;
DELETE FROM schools; DELETE FROM constituencies;
```

then re-seeds. Anyone who discovers the URL can destroy all inspection history and school data.
The README even documents the reset flag, so it's a known admin surface.

**Fix (minimal):** require a management principal OR a server-only secret (`SEED_ADMIN_TOKEN`
env var) for `reset`/`clear`. **Better:** split seeding into a deploy-time script (`db/`) and
remove the endpoint from `worker.js` routes + `vercel.json` routing entirely.

### C3 — Hardcoded JWT fallback secret (forgeable admin tokens)

Three files fall back to `'kedis-dev-secret-change-in-production'` when `JWT_SECRET` is unset:

- `api/auth-utils.js:15`
- `api/auth/login.js:11`
- `api/auth/account.js:13`

This secret is in the repo (and in this review), so if `JWT_SECRET` is ever missing from the
production environment, **anyone can mint a `role: 'management'` JWT** and hit every admin endpoint.

**Fix:** fail closed in production:

```js
const getJwtSecret = () => {
  const s = process.env.JWT_SECRET;
  if (!s || s === 'kedis-dev-secret-change-in-production') {
    if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET not configured');
    return s || 'kedis-dev-secret-change-in-production'; // dev only
  }
  return s;
};
```

Then verify `JWT_SECRET` is actually set in Vercel + Cloudflare Workers (both deploy targets).

### C4 — Mapillary shared user token in the client + open proxy

`assets/map-config.js:33` ships a **Mapillary user token** (`MLY|…`) to every browser visitor.
The file's own comment admits it's "a shared credential … treat it like a shared credential",
and it's used for uploads on behalf of the whole team. It is also the fallback token for
`api/mapillary.js`, which is **completely unauthenticated** (no auth import — verified) and
accepts a client-supplied `?access_token=` override.

Anyone can:
- burn the team's Mapillary API quota via the proxy (search/bbox abuse),
- use the endpoint as a free Mapillary API relay with their own token,
- exfiltrate/abuse the shared upload token.

**Fix:** rotate the token; stop falling back to the browser token server-side (env
`MAPILLARY_ACCESS_TOKEN` only); add the same auth gate as `api/spatial.js` (any authenticated
session) to `api/mapillary.js` + `api/mapillary-upload.js` (upload is gated already); remove the
client-side token once the mapillary coverage layer gets a server-token URL or is disabled.

### C5 — `/api/upload` is an open, unlimited write to the shared Pinata account

`api/upload.js`: no auth, no request-size cap, no MIME allowlist (the `mimeType` comes straight
from the client data URL and is forwarded to Pinata), and `filename` is interpolated into a
multipart header unescaped (header-injection surface, low impact but sloppy).

Impact: anyone can upload arbitrarily large/arbitrary-content files to the team's Pinata
account (cost abuse, storage abuse, phishing-host potential via gateway URLs).

**Fix:** require an authenticated session (`authenticate(req, sql)` — matches every other write
endpoint); reject payloads > ~10 MB; allowlist `image/jpeg|png|webp`; sanitize `filename`
(no CR/LF/`"`, generate server-side names); consider a per-user daily upload quota.

### C6 — `/api/auth/setup` leaks the user list unauthenticated

`api/auth/setup.js` is a GET endpoint with **no auth**, is idempotent, and returns the full
`users` table (email, role, display name) every time it's called. This is both an account
enumeration vector and a schema-provisioning endpoint exposed publicly. `setup-validate.js`
(schema booleans only) is harmless by comparison.

**Fix:** gate setup behind a one-time setup token (env `SETUP_TOKEN`) or management auth;
return only counts, not the user list; or move provisioning into `db/` scripts entirely.

---

## 🟠 High findings

### H1 — No brute-force protection on login
`api/auth/login.js` has no rate limit or lockout (the in-memory limiter in `auth-utils.js` only
covers API keys). Admin passwords are 8h-session JWTs — one strong password away from takeover.
Add per-IP + per-email throttling (DB-backed `failed_attempts` counter or an edge store), and
log failures to `audit_logs` (login is already audited; add failures).

### H2 — Schema drift: 4 copies of the schema, one of them wrong
`CREATE TABLE IF NOT EXISTS inspection_log` exists in **three** places with **different
columns**:

| Source | Columns |
|---|---|
| `db/schema.sql:43` | `… user_id, submitted_by, submitted_at, status, …` |
| `api/assessment.js:200` | `… user_id, submitted_by, status, inspection_type, result, scheduled_at, captured_at, …` |
| `api/auth/users.js:16` | `… submitted_by, submitted_at, data` — **no `user_id`** |

`api/auth/users.js` then queries `l.user_id` in its join. On a fresh DB where the table was
first created by `auth/users.js`, `GET /api/auth/users` → `column l.user_id does not exist` →
500. Same pattern across `users`, `api_keys`, `audit_logs` (inline DDL in `setup.js`, `keys.js`,
`assessment.js`, `users.js`). This is the old plan's C.2/C.4, still open, now with a concrete bug.

**Fix:** single source of truth (`db/schema.sql`), applied via a tiny migration runner
(`db/migrations/0001_*.sql` + ordered apply), and delete inline `CREATE TABLE`s from handlers.

### H3 — Cookie `Secure` flag only on Vercel
`api/auth/login.js` sets `Secure` only when `process.env.VERCEL_ENV === 'production'`. The API
also runs on **Cloudflare Workers** (`worker.js`, `deploy.sh`, CD workflow) where that env var
doesn't exist → auth cookie sent over plain HTTP on any non-Vercel production host. Make it
environment-agnostic (e.g. `NODE_ENV === 'production'` or always `Secure` behind HTTPS), and
consider `__Host-` prefix + `SameSite=Strict` for the cookie.

### H4 — No security headers anywhere
No CSP, HSTS, `X-Frame-Options`, `X-Content-Type-Options`, or `Referrer-Policy` on the static
hosting (Vercel: add a `headers` block in `vercel.json`; Workers: add to `worker.js` responses).
The app loads React/Babel/Leaflet from unpkg/jsdelivr — a strict CSP would also mitigate the
supply-chain surface. Old plan A.13, still open.

### H5 — Weak input validation on school creation
`api/schools.js` POST: `parseFloat(lat)`/`parseFloat(lng)` without range checks (NaN, lat>90,
lng>180 all pass through to the DB or produce 500s); `name`/`constituencyId` unchecked length;
`students`/`teachers` parsed with `|| 0` (negative/absurd values accepted). Old plan C.5, still
open. Add bounds validation (`-90..90`, `-180..180`, `Number.isFinite`).

### H6 — `/api/health` leaks internals
`api/health.js` returns `String(err)` on DB check failure — full driver error text to
anonymous callers. Trim to `{ ok: false, reason: 'db_error' }`.

### H7 — Missing indexes on hot FK columns
Indexes exist for `api_keys`, `mapillary_uploads`, spatial tables — but **not** for
`facilities.school_id`, `capacity.school_id`, `inspection_log.school_id`,
`inspection_log.user_id`, or `schools.constituency_id` (all FK-join targets of the dashboard
queries and `school_overview` view). Old plan D.1, partially done. At 1,608 schools × N rows
per school this is already paying a full-scan tax on every dashboard load.

---

## 🟡 Medium / hygiene findings

### M1 — `AGENTS.md` actively contradicts the repo
Still claims: "No npm test / lint / build exist", CI is `npm-publish.yml` (deleted in `ba6fa10`),
README lives at `omix-designs/notes/README.md` (dir doesn't exist), dev credentials
`GoDs3y3!`/`F13ldW0rk!` are hardcoded in `assets/auth.js` (they're not — verified), and
`db/seed_neon.js` reads an absolute path `/root/godseye/db/seed_demo.sql`. Anyone (or any AI
agent) following it will be misled. Rewrite it against current reality, or delete it.

### M2 — Repo clutter (~6 MB of non-source)
- `graphify-out/` — 2.5 MB+ of tool output + AST caches **committed** (only `cost.json` is ignored).
- `desired/*.jpg` — 3 scratch photos at repo root.
- `_e2e.html` — dev artifact at root; `.tmp-zen-test.mjs` — stray test not referenced by any script.
- `KEDIS_System_Documentation_v1.0.docx` at root; PDFs in `docs/` (fine, but consider `docs/` only).
- `assets/hero-bg.mp4` is tracked despite `*.mp4` in `.gitignore` (same ignore-ineffectiveness as C1).

**Fix:** `git rm -r --cached graphify-out desired _e2e.html .tmp-zen-test.mjs` + extend
`.gitignore` (`graphify-out/`, `desired/`, `*.docx`, `_e2e.html`). Keep the generated
`GRAPH_REPORT.md` as a committed snapshot if you want a graph entry point, but not the caches.

### M3 — Hardcoded Neon host in 5 db scripts
`ep-broad-dawn-ai5gthcw-pooler.c-4.us-east-1.aws.neon.tech` hardcoded as fallback in
`db/audit_coordinates.js`, `db/check.js`, `db/clean_locations.js`, etc. (AGENTS.md also
documents it). Not a credential, but it pins scripts to the prod DB (dangerous: a dev running
`--apply` scripts writes to production), and it's infrastructure disclosure in a public repo.
Require `NEON_HOST`/`DATABASE_URL` explicitly; never default to prod.

### M4 — Confusing dual-deploy architecture
- `vercel.json` routes `/api/*` → `api/*`, but `.vercelignore` **excludes `api/`** — on Vercel
  every API route falls through to the SPA catch-all.
- README/AGENTS.md describe a "Vercel serverless API"; actual API lives on Cloudflare Workers
  (`deploy.sh` deploys frontend to Vercel + API to Workers).
- `deploy.sh` references `sql/coordinate_validation.sql` / `sql/coordinate_quality_audit.sql`
  which **don't exist** in the repo (there is `db/coordinate_corrections.sql` instead).

Pick one canonical deployment story, document it in README + AGENTS.md, fix `deploy.sh` paths.

### M5 — CD workflow is manual-only because prod has uncommitted code
`cd.yml`'s own comment admits the **live Worker contains routes that aren't in the repo**
(inspection/annotations handlers). That means the deployed API and the repo have diverged —
a deploy from a clean checkout would silently drop live routes. This is a process risk that
should be resolved (commit those routes) before anything else is deployed.

### M6 — Hardcoded landing-page stats
`index.html` bakes in "1,608 real Kericho schools", "23 schools good / 3 critical / 2 warning"
etc. These are static and already inconsistent with each other ("six constituencies" in one
place, 4 in another). Old plan F.11, still open. The landing page is the county government's
front door — wire it to `/api/schools` (or a small `/api/summary`).

### M7 — No linting/formatting, mega-files
No ESLint/Prettier config despite dozens of components; `SpatialView3D.js` (92 KB),
`VIA.js` (77 KB), `intelligence-operations.js`, `management-app.js` are 1,500–2,500-line
globals-namespace files. Old plan E.2/E.6, still open. Cheapest win: `eslint --init` with
`eslint-plugin-react` + a `lint` script wired into CI.

### M8 — Test coverage is a single smoke check
`npm test` = VIA tool-sync check only (passes). The `.tmp-zen-test.mjs` scratch file hints API
tests were being sketched but never wired in. Add `node:test` integration tests for the API
handlers (login → me → assessment flow) and a schema-consistency test that fails if
`inspection_log` columns diverge between `db/schema.sql` and handlers (would have caught H2).

### M9 — CI lacks dependency/secret scanning
CI runs build + JSX parse + wrangler dry-run + tests, but no `npm audit` and no secret scan —
yet `scripts/secret-scan.sh` exists and is unused. Adding both is ~10 lines of YAML and would
have caught C1.

### M10 — `schools` GET has no real pagination
`?limit=` exists but no `page`/`offset`, no `total` envelope. At 1,608 schools the full payload
is large; the map view param helps, but the CRM/table views fetch everything. Old plan C.7,
still open (P2, acceptable for now).

---

## ✅ What's working well

- **Auth coverage is now broad**: `assessment`, `inspections`, `coordinates` (with per-action
  management gates), `spatial`, `spatial-layers`, `worldpop`, `tours`, `pois`, `geocode`,
  `mapillary-upload`, `auth/users`, `auth/keys` all enforce JWT or API-key auth with role checks.
- **API keys done right**: `kedai_…` keys stored as sha256 hashes, single-show raw key, scopes,
  expiry, revocation, best-effort rate limit, `KEDAI_BOOTSTRAP_KEY` bootstrap path.
- **SQL injection discipline**: parameterized queries (`sql`…`${}`) everywhere user input flows;
  `seed.js` string-building is confined to static data with an `esc()` helper.
- **SSRF guards** in `school-web-info.js`: private-host block, redirect re-validation,
  content-type check, size/timeout caps. Good work.
- **XSS posture**: school data renders through React JSX (auto-escaped); `innerHTML` is confined
  to two tool-driven files; popup escaping fix from the README history is real.
- **Build is real**: esbuild bundles (`dist/kedis-dashboard.js`, `kedis-mgmt.js`,
  `kedis-school.js`) replaced runtime Babel on the main surfaces; Tailwind build works;
  `npm run build` + `npm test` pass on a clean `npm ci`.
- **CI/CD improved**: push/PR CI with wrangler dry-run (catches the untracked-import trap),
  monthly census refresh with auto-PR, secret scan + rotation scripts exist.
- **Prior audit items actually done**: Pinata keys → env vars; dev credentials removed from
  source; auth added to `assessment`/`schools` POST with role checks; user-management UI;
  inspections/reports views; health endpoint; audit logging on login.
- **Good documentation culture** otherwise: README, docs/, plans, `rotate-keys.md`,
  `secret-scan.sh`, detailed inline comments.

---

## Status of prior audit (`docs/audit/next-phase.txt`)

| Item | Status 2026-08-10 |
|---|---|
| A.1 Pinata keys → env | ✅ done |
| A.2 Rotate JWT secret / no fallback | ❌ **open** (C3) |
| A.3/A.4 Remove `.env`/OIDC token from git | ❌ **open** — re-committed as `.env.production` (C1) |
| A.5/B.8 Remove dev creds from source | ✅ done |
| A.6/A.7 Auth on assessment/schools POST | ✅ done |
| A.8 Login rate limiting | ❌ open (H1) |
| A.9/A.11 Upload size/MIME limits | ❌ open (C5) |
| A.10 CSRF tokens | ⚠️ partial — SameSite=Lax only |
| A.12 Cookie Secure flag | ⚠️ partial — Vercel-only (H3) |
| A.13 Security headers | ❌ open (H4) |
| B.1 Auth on all endpoints | ⚠️ **open** — seed/upload/mapillary/setup still public (C2, C5, C4, C6) |
| B.6 Account lockout | ❌ open |
| B.9 User management UI | ✅ done |
| C.1 Seed `;`-splitting | ✅ done (per-statement array) |
| C.2/C.4 Inline DDL / schema single-source | ❌ open — now causing real drift bug (H2) |
| C.3 Migration system | ❌ open |
| C.5 Input validation | ⚠️ partial (H5) |
| C.7 Pagination | ⚠️ partial — `?limit` only (M10) |
| C.13 Health endpoint | ✅ done |
| D.1 FK indexes | ⚠️ partial (H7) |
| E.1 Babel standalone → build | ✅ done — esbuild bundles everywhere; zero `babel` refs in any HTML page |
| E.6 ESLint | ❌ open (M7) |
| F.1/F.8 Inspections + Reports views | ✅ done |
| F.11 Landing page live stats | ❌ open (M6) |
| G.1/G.4 Test script + CI | ✅ done (G.5 npm audit ❌ — M9) |
| I.2 Install prompt | ✅ done (`install-banner.js`) |

---

## Suggested fix order (P0 → P2)

**Day 1–2 (Critical):**
1. C1 — purge `.env.production`, rotate the token, wire `secret-scan.sh` + `npm audit` into CI.
2. C2 — gate `/api/seed` reset behind management auth or a server secret; remove from routes.
3. C3 — fail-closed JWT secret; confirm `JWT_SECRET` set on both deploy targets.
4. C6 — gate `/api/auth/setup` behind a setup token; stop returning the user list.
5. C5 — auth + size/MIME limits on `/api/upload`.
6. C4 — rotate Mapillary token; auth-gate `/api/mapillary`; drop client-token fallback.

**Week 1–2 (High):**
7. H1 login throttling/lockout · 8. H2 migrate schema to `db/schema.sql` + migration runner,
   fix `auth/users.js` inline DDL · 9. H3 cookie Secure everywhere · 10. H4 security headers ·
   11. H5 school POST validation · 12. H7 FK indexes · 13. M5 commit the missing Worker routes
   so prod == repo.

**Ongoing (Medium):**
14. M1 rewrite AGENTS.md · 15. M2 repo cleanup + gitignore fixes · 16. M3 env-only DB host ·
17. M4 document single deploy story, fix `deploy.sh` · 18. M6 live landing stats ·
19. M7 ESLint/Prettier + CI lint · 20. M8 API integration tests + schema-consistency test.

---

## Fix log — implemented 2026-08-10 (branch `arena/019fed77-godseye`)

All critical and most high-severity findings were fixed in this pass. Verification:
`npm test` ✅ · `npm run build` ✅ · `npx wrangler deploy --dry-run` ✅ ·
`bash scripts/secret-scan.sh` ✅ · esbuild syntax check on all touched API files ✅.

| Finding | Fix |
|---|---|
| C1 — committed `.env.production` (OIDC token) | Untracked + deleted from working tree; `.gitignore` already covers `.env.*`; `secret-scan.sh` now FAILS on any tracked env file and `VERCEL_OIDC_TOKEN` pattern; wired into CI. **Action still required:** revoke/rotate the token in Vercel. |
| C2 — unauthenticated `/api/seed?reset=true` DB wipe | Reset now requires `role=management` session or `SEED_ADMIN_TOKEN` env (constant-time compare). Non-reset seeding stays open for first-run provisioning. |
| C3 — hardcoded JWT fallback secret | `getJwtSecret()` exported from `auth-utils.js`, **fails closed when `NODE_ENV`/`VERCEL_ENV`/`KEDIS_ENV` = production**; `login.js` + `account.js` use it. `wrangler.toml` sets `KEDIS_ENV=production` so the Worker fails closed too. |
| C4 — Mapillary token relay / open proxy | `/api/mapillary` now requires an authenticated session (field-agent/management); client-supplied `?access_token=` removed; `mapillary-upload.js` no longer accepts `req.body.access_token` and accepts API keys via `authenticate()`. Client token in `map-config.js` remains ONLY for the on-map coverage layer (documented + rotation-ready; scan warns, doesn't fail). **Action still required:** rotate the shared Mapillary token. |
| C5 — open `/api/upload` | Requires authenticated session; 10 MB cap (pre + post decode); MIME whitelist (jpeg/png/webp); filename sanitized (CR/LF/quotes stripped, capped); generic 500 message. |
| C6 — `/api/auth/setup` leaks user list | Gated: `SETUP_TOKEN` (env, constant-time) or management session, with first-run exception (0 users). Response now returns counts only — no user list. |
| H1 — no login brute-force protection | Per-IP + per-email in-memory lockout: 5 failures → 429 for 15 min; failed attempts audited to `audit_logs` (best-effort per-instance — documented). |
| H2 — schema drift (`inspection_log` DDL) | All three inline DDLs (`seed.js`, `auth/users.js`, `assessment.js`) + `db/schema.sql` now share the same superset definition incl. `user_id` (the missing column that broke the `auth/users` join). |
| H3 — cookie `Secure` only on Vercel | `Secure` now set when `NODE_ENV`/`VERCEL_ENV`/`KEDIS_ENV` = production (covers Workers). |
| H4 — no security headers | `worker.js` + `vercel.json`: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`. Frame-blocking headers intentionally omitted (dashboard must stay embeddable). |
| H5 — weak school POST validation | lat/lng range checks, name/id length caps, non-negative integer enrollment caps, sliced inserts. |
| H6 — health endpoint leaks errors | Returns `{ ok: false, reason: 'db_error' }` — no raw driver strings. |
| H7 — missing FK indexes | `schools(constituency_id)`, `facilities(school_id)`, `capacity(school_id)`, `inspection_log(school_id)`, `inspection_log(user_id)` added to `db/schema.sql` AND `api/seed.js` schema statements. |
| M1 — AGENTS.md contradicts repo | Fully rewritten against current reality (build, bundles, Workers API, auth model, env vars, db scripts, graphify-local). |
| M3 — hardcoded Neon host in db scripts | 8 scripts now call `requireNeonHost()` — refuses to run without explicit `NEON_HOST` (no production-host default). |
| M4 — deploy.sh dead SQL paths | Points at real files (`db/enable_postgis.sql`, `db/coordinate_corrections.sql`). |
| M9 — CI lacks secret/dependency scanning | `ci.yml` runs `scripts/secret-scan.sh` + `npm audit` (non-blocking). |
| M2 — repo clutter | Untracked `graphify-out/` (caches+output), `desired/`, `_e2e.html`, `.tmp-zen-test.mjs`; `.gitignore` extended (`graphify-out/`, `desired/`, `_e2e.html`, `.tmp-*`, `*.docx`, `*.pdf`). |
| Docs | README + docs/README.md stale claims fixed (no runtime Babel, Workers API, gated seed endpoint); census workflow PR body updated. |

**Still requires human action (cannot be done from code):**
1. Rotate the Vercel OIDC token (and confirm no other env files were ever committed — history is shallow, single commit `ba6fa10`).
2. Rotate the shared Mapillary token and set `MAPILLARY_ACCESS_TOKEN` in Vercel + Worker secrets.
3. Set `JWT_SECRET`, `SETUP_TOKEN`, `SEED_ADMIN_TOKEN`, `DEFAULT_ADMIN_PASS`, `DEFAULT_AGENT_PASS` in both deploy targets.
4. Commit the missing live Worker routes (see `cd.yml` comment) so deployed API == repo.
5. Confirm `NEON_HOST`/`PW_B64` for db scripts (or `DATABASE_URL`).

*Report generated 2026-08-10 from `main` @ `ba6fa10`; fixes on `arena/019fed77-godseye`.*
