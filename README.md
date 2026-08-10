# God's Eye — KEDIS

**Kericho Education Data & Information System**

A GIS-powered school monitoring dashboard for Kericho County Government — Ministry of Education.

## Overview

Godseye is a lightweight dashboard built with React 18, Tailwind CSS and Leaflet/Mapbox GL for mapping, prebundled with esbuild (no runtime Babel). Serverless API routes under `api/` provide aggregated school data from a Neon Postgres view (`db/school_overview`) and run on Cloudflare Workers (`worker.js`). The static frontend is hosted on Vercel.

## Quickstart

- Build once: `npm install && npm run build` (Tailwind + esbuild bundles into `dist/`).
- Local dev: `npm run dev` (runs `npx serve .`) — serves the static site. The API is not served locally by `serve`; use `npx wrangler dev` for API work.
- Pages: `index.html` (landing), `dashboard.html` (management dashboard), `school.html` (school twin), `login.html`, `field-dashboard.html`, `mobile.html`.
- Frontend bundles: `dist/kedis-dashboard.js`, `dist/kedis-school.js`, `dist/kedis-mgmt.js` (built from `app.js`/`components/*.js` via `scripts/build-js.mjs`).

## Architecture (illustration)

![Architecture](./docs/assets/architecture.png)

  [index.html] -> components/*.js (Babel) -> app.js (mounts <App/>)
                  |
                  +-> school.html -> school-app.js (mounts <SchoolApp/>)

  api/ (serverless) --> db view `db/school_overview` -> Neon Postgres


## Visual flow

![Flow diagram](./docs/assets/flow.svg)

Simple request/response flow: UI → API → DB → UI

## Deployment

- Deploy to Vercel, set `DATABASE_URL` and `PW_B64` (base64-encoded password) in project settings.
- Keep secrets out of source. The `db/seed_neon.js` and other scripts expect specific env variables.

## Project notes & best practices

- Bundled frontend: edit `components/*.js` then run `npm run build` and commit `dist/` changes. Prefer small, well-scoped components.
- CI: `.github/workflows/ci.yml` (build, JSX parse, wrangler dry-run, tests, secret scan, npm audit), `cd.yml` (manual Worker deploy), `refresh-census.yml` (monthly census PR).
- Security: do NOT commit credentials or `.env*` files (CI fails on them via `scripts/secret-scan.sh`). Use environment variables for deployment — see AGENTS.md for the full env list.
- The `GET /api/seed?reset=true` endpoint (DB wipe + re-seed) requires a management session or `SEED_ADMIN_TOKEN`.

## Changes in this PR

- Add a top-level README with architecture & quickstart.
- Set repository author metadata to the project owner.
- Remove legacy `trickle/` directory (deprecated docs) per project cleanup.

- Management dashboard overhaul: analytics, search/filter, map legend, mobile drawer, HR view.
- New views: SpatialView (replaces MapArea); CRM-style view in sidebar/topbar; ReportsView with CSV export, filtering, and data table.
- Routing: `/api/constituencies` now replaces `/api/constituencies/geo`.
- Security: escape HTML in Leaflet popups to neutralize stored XSS.
- Serve fixes: root-level and `/components/*.js` are correctly served; improved Babel fallback.
- Docs: comprehensive project documentation added; references to `trickle/` renamed to `omix-designs/`.

## Recent additions (Aug 2026)

- KEDIS interface sound layer: a lightweight runtime for UI sounds (clicks, alerts, map event cues) with integration into the map controller and dashboard lifecycle.
- VIA Intelligence Operations engine: visual/voice assistant (VIA) integrated into the management runtime for on-screen guidance and intelligence commands (replaces previous voice UI).
- KEDIS Command Center / Intelligence tools: public web intelligence fetcher and VIA-connected command controls for map-first operations and intelligence overlays.
- Cloudflare Workers deployment support and runtime safety: Cloudflare Workers deployment scaffolding added; Worker runtime now forwards environment variables to process.env (fix applied).
- Mobile & performance optimizations: 3D map performance improvements and mobile low-power UX tweaks.

(See recent commits for details and individual implementation notes.)

## Author

Author: oliver4441 (GitHub)

## License

MIT

## Contact

For questions, open an issue or PR at https://github.com/oliver4441/godseye
