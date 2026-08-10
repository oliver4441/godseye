# KEDIS — Agent Notes

## What this is

Kericho Education Data & Information System — a GIS-powered school monitoring
dashboard for Kericho County. React 18 (via prebuilt esbuild bundles) +
Tailwind CSS + Leaflet/Mapbox GL frontend, serverless API on Cloudflare
Workers (`worker.js` bundles `api/*.js`), Neon Postgres backend, static
frontend hosted on Vercel. No runtime Babel — everything is prebuilt to
`dist/`.

## Run / serve

- `npm install` then `npm run build` (Tailwind + esbuild bundles → `dist/`).
- `npm run dev` / `npm start` → `npx serve .` (static files only — `api/*.js`
  are NOT served locally by `serve`; the API runs on Cloudflare Workers in
  production. For local API testing use `npx wrangler dev`).
- `npm test` → `scripts/check-via-tools.mjs` (VIA tool-list sync check).
- Pages: `index.html` (landing), `login.html`, `dashboard.html`
  (`dist/kedis-dashboard.js`), `management-cyberpunk.html` (`dist/kedis-mgmt.js`),
  `school.html` (`dist/kedis-school.js`), `field-dashboard.html`, `mobile.html`.

## Build pipeline

- `npm run build:css` — Tailwind `src/input.css` → `dist/style.css`.
- `npm run build:js` — `scripts/build-js.mjs` bundles app + components with
  esbuild into `dist/kedis-{dashboard,school,mgmt}.js`.
- When adding/editing components, run `npm run build` and commit `dist/`
  changes; the HTML pages load the bundles, not the raw JSX.
- `sw.js` precaches the bundles; bump `CACHE_NAME` when they change.

## API & deployment

- API handlers are ESM modules in `api/` (`export default async function
  handler(req, res)` with Express-style `req.query`/`req.body`/`res.json`).
- `worker.js` maps routes → handlers and adapts `fetch` requests; it is
  deployed with `npx wrangler deploy` (see `wrangler.toml`, `deploy.sh`).
- `vercel.json` serves the static site; `.vercelignore` EXCLUDES `api/` from
  Vercel (the API lives on Workers). `GET /api/*` on Vercel falls through to
  the SPA catch-all — don't rely on it.
- CI (`.github/workflows/ci.yml`) runs build + JSX parse + `wrangler deploy
  --dry-run` (catches untracked api imports) + tests + secret scan + npm audit.
- CD (`.github/workflows/cd.yml`) is manual `workflow_dispatch`; keep it that
  way until the live Worker matches the repo (see the comment in that file).

## Auth model

- Login: `POST /api/auth/login` → httpOnly cookie `kedis_token` (JWT, 8h) +
  token in body. `GET /api/auth/me` checks the session.
- Programmatic access: API keys `kedai_…` (only sha256 hashes stored) via
  `Authorization: Bearer` or `X-API-Key`. Managed in `api/auth/keys.js`.
- Roles: `management` (full access) and `field-agent` (submissions, spatial).
- `assets/auth.js` handles client-side session state; `requireAuth()` gates
  protected pages. No credentials are hardcoded in it.
- Every API endpoint that reads/writes data must authenticate — see
  `authenticate()` / `verifySession()` in `api/auth-utils.js` before adding a
  new route. Destructive/sensitive endpoints are additionally gated
  (`/api/seed?reset=true` → management or `SEED_ADMIN_TOKEN`; `/api/auth/setup`
  → `SETUP_TOKEN`, management, or first-run).

## Environment variables

Required in production (set in Vercel + Worker secrets):

- `DATABASE_URL` (Neon), `JWT_SECRET` (fail-closed in production — no dev
  fallback), `KEDIS_ENV=production` (already in `wrangler.toml` `[vars]`).
- `DEFAULT_ADMIN_PASS`, `DEFAULT_AGENT_PASS` (first-run seeding via
  `GET /api/auth/setup`), `SETUP_TOKEN` (gate for setup), `SEED_ADMIN_TOKEN`
  (gate for `/api/seed?reset=true`).
- Provider keys: `PINATA_API_KEY`/`PINATA_API_SECRET` (uploads),
  `MAPILLARY_ACCESS_TOKEN` (imagery), `GEOAPIFY_API_KEY`/`LOCATIONIQ_API_KEY`
  (geocoding), `OPENROUTER_API_KEY`, `ZEN_API_KEY` (VIA model fallbacks).

## Database scripts (`db/`)

- `db/schema.sql` is the single source of truth for schema; keep the inline
  `CREATE TABLE IF NOT EXISTS` in `api/seed.js` and handlers in sync with it.
- Scripts (`check.js`, `seed_neon.js`, `load_hdx.js`, `load_worldpop.js`,
  `audit_coordinates.js`, `clean_locations.js`, `enable_postgis.js`,
  `export_data.js`) connect with `pg` using `PW_B64` (base64 password) and
  require an explicit `NEON_HOST` (no production-host default).
- `db/refresh_census.sh` regenerates the seed from public census sources
  (wired to the monthly `refresh-census.yml` workflow).

## Conventions

- No bundler magic in the frontend beyond the esbuild bundles; keep components
  small and well-scoped.
- Use parameterized queries (`sql`…`${}`) everywhere; never interpolate user
  input into SQL strings.
- Never commit: `.env*` files, secrets, API keys, scratch files (`desired/`,
  `_e2e.html`, `.tmp-*`), or tool output (`graphify-out/` is gitignored).
  `scripts/secret-scan.sh` enforces this in CI.
- When changing the VIA tool list (components/VIA.js + api/via-text.js), keep
  all three surfaces in sync or `npm test` fails.

## graphify

`graphify-out/` is a LOCAL knowledge-graph cache (gitignored) — regenerate
with `graphify update .` if the graph is missing or stale. For codebase
questions, `graphify query "<question>"` and `graphify path "<A>" "<B>"` can
return a scoped subgraph; otherwise grep/read the source directly. Do not
commit graph output.
