# God's Eye — KEDIS

**Kericho Education Data & Information System**

A GIS-powered school monitoring dashboard for Kericho County Government — Ministry of Education.

## Overview

Godseye is a lightweight, no-build dashboard built with React (Babel standalone), Tailwind CSS and Leaflet for mapping. Serverless API routes under `api/` provide aggregated school data from a Neon Postgres view (`db/school_overview`). The project runs as static files and is suitable for Vercel deployments.

## Quickstart

- Local dev: `npm run dev` (runs `npx serve .`) — opens static site and serves `api/*.js` as serverless functions.
- Pages: `index.html` (map dashboard), `school.html` (school twin), `login.html`.
- Components load via `<script type="text/babel" src="components/*.js">` and must be included in dependency order.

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

- No bundler: maintain script load order in HTML. Prefer small, well-scoped components.
- CI: `.github/workflows/npm-publish.yml` exists; review before enabling public releases.
- Security: do NOT commit credentials. Use environment variables for deployment.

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

## Mobile Field Command Center (Android / PWA)

`/mobile.html` is a dedicated Godseye Field interaction model for phones — not a compressed desktop HUD. Phone-sized coarse-pointer devices route here from the map, school, field, and inspection pages (use `?full=1` for an explicit desktop override). Tablets retain the adaptive desktop/field workspaces.

- Persistent thumb-friendly **Map, Tasks, VIA, Alerts, More** navigation with a map-first home view and mobile school bottom sheets.
- Role-aware management and field-agent access using the existing KEDIS session, APIs, authorization, school data, inspections, VIA, and audit trail.
- Field Mode orders real planned/in-progress inspections by priority, deadline, and GPS distance; the eight-step inspection wizard uses structured controls, GPS accuracy, camera-first evidence, and an explicit final submit.
- Offline-first data is stored in IndexedDB: cached school/assignment records, evidence blobs, assignment packs, a durable sync queue, retry state, and explicit server/local conflict handling. `sw.js` caches the mobile shell/map assets and wakes authenticated clients through Background Sync where supported.
- Map rendering adapts automatically to WebGL, memory, connection, data-saving and reduced-motion signals. Operators can select Auto, High, Balanced, or Battery Saver; a non-WebGL fallback never leaves a blank map.
- The PWA manifest starts directly in Godseye Field and supports Android install, safe areas, push-notification display when delivery is configured, and system share/export controls.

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
