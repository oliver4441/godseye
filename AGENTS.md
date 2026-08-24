# KEDIS — Agent Notes

## What this is
Static React 18 (CDN + Babel standalone) + Tailwind + Leaflet dashboard for Kericho County school monitoring, with a Vercel serverless API backed by Neon Postgres. No build step, no bundler, no lint/typecheck/test scripts.

## Run / serve
- `npm run dev` or `npm start` → `npx serve .` (serves static files **and** `api/*.js` as serverless functions).
- Open `index.html` (map dashboard), `school.html` (school twin), or `login.html`.
- No `npm test`, `npm run lint`, or `npm run build` exist. The CI workflow (`.github/workflows/npm-publish.yml`) calls `npm test` on release, but there is no test script — it will fail. CI is release-gated only.

## Entry points & wiring
- `index.html` → loads components via `<script type="text/babel" src="components/*.js">` in dependency order, then `app.js` (mounts `<App/>` to `#root`).
- `school.html` → loads its own component subset, then `school-app.js` (mounts `<SchoolApp/>`).
- `assets/auth.js` → global auth module loaded before app scripts. Dev credentials are **no longer hardcoded** in the file; login is API-backed (`/api/auth/login`). Default account passwords are `<rotated — see password manager>` and are provisioned via `DEFAULT_ADMIN_PASS` / `DEFAULT_AGENT_PASS` env vars. `requireAuth()` gates protected pages; session is 8h, sessionStorage-based.
- Components are **globals** (no import/export). When adding a component, register it in the relevant HTML `<script>` block **in dependency order** — `app.js`/`school-app.js` must load last.

## API
- `api/schools.js` — Vercel serverless function (Node ESM, `import`). Requires `DATABASE_URL` env var (set in Vercel). Returns `constituencies` + `school_overview` joined payload. 60s cache header.
- When adding API routes, keep them ESM (`import`) and return JSON from `db/school_overview` view.

## Database
- `db/schema.sql` — schema. `db/seed_demo.sql` — demo seed. `db/seed_neon.js`, `db/check.js`, `db/export_data.js` — Node scripts using `pg`.
- Spatial layer: `db/schema.sql` also defines `admin_units`, `health_facilities`, `settlements`, `roads`, `rivers`, `water_bodies`, `population_stats`, `building_footprints` (PostGIS-free — bbox + GeoJSON fallbacks). `db/load_hdx.js` downloads these from HDX (data.humdata.org) clipped to Kericho + buffer (`PW_B64=<base64> node db/load_hdx.js [--dry-run] [--with-roads --with-settlements]`). `db/enable_postgis.sql` / `db/enable_postgis.js` add GEOMETRY columns + GIST indexes + backfill, after which `api/spatial.js` uses exact ST_* queries.
- Scripts connect to a **hardcoded** Neon pooler host (`ep-broad-dawn-ai5gthcw-pooler...`) and read password from `PW_B64` (base64-encoded). Set `PW_B64` before running.
- `seed_neon.js` reads seed SQL from the **absolute** path `/root/godseye/db/seed_demo.sql` — will not run from another location.

## Conventions
- Main README lives at `omix-designs/notes/README.md` (not repo root). Update it when architecture/features change (per `omix-designs/rules/readme_rule.md`).
- `.vercel/` is the local Vercel project link and is gitignored (`.gitignore` lists `node_modules/` and `.vercel`).
- No package manager lockfile scripts beyond `npx serve`.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, invoke the `skill` tool with `skill: "graphify"` before doing anything else.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- The graph also lives in the Obsidian vault at `~/Documents/ObsidianVault/wiki/graphs/KEDIS/` (401 notes: node notes + community hubs + home). After `graphify update .`, re-export it: `python3 ~/.hermes/skills/graphify/scripts/obsidian_export.py --graph graphify-out/graph.json --out ~/Documents/ObsidianVault/wiki/graphs/KEDIS --project KEDIS --labels graphify-out/.graphify_labels.json --html $PWD/graphify-out/graph.html --date $(date +%F)` — then update wiki/index.md and append to wiki/log.md. Open the vault in Obsidian and enable Graph View for the visual map.
