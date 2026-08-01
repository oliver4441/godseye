# Graph Report - godseye  (2026-08-01)

## Corpus Check
- 92 files · ~221,541 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 494 nodes · 589 edges · 86 communities (60 shown, 26 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 18 edges (avg confidence: 0.77)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `183241d2`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- generate_real_seed.js
- worker.js
- package.json
- KEDIS 9.8 Upgrade Plan
- kedis-sounds.js
- intelligence-operations.js
- school-web-info.js
- seed.js
- auth.js
- Static Site (index.html)
- manifest.json
- generate_docs.py
- VIA.js
- scan_new_schools.js
- verify_seed.js
- install-banner.js
- AnalyticsView.js
- ErrorBoundary
- sw-register.js
- SchoolList.js
- vercel.json
- app.js
- CommandCenter.js
- RightDrawer.js
- Sidebar.js
- seed_neon.js
- Management Dashboard Enhancement Plan
- SpatialView.js — State Machine Component
- sw.js
- PWA App Icon 192px
- InspectionsView.js
- ReportsView.js
- Topbar.js
- check.js
- export_data.js
- sharedHooks.js
- KEDIS Spatial Dashboard
- refresh_census.sh
- Globe Intelligence View UI
- Build Job (npm ci + npm test)
- secret-scan.sh
- Agent Notes
- PWA App Icon 180px
- Auth Page Background Image
- Hero Section Background Image
- Apple Touch Icon 192px
- KEDIS Documentation
- Field Agent Portal
- Legend.js — Interactive Health Legend
- MapFooter.js — Cartographic Footer
- RoutePlanner.js — Field Agent Route Optimization
- KEDIS Landing Page
- Sign In — KEDIS
- God's Eye — KEDIS README
- School Digital Twin
- Rotation Checklist

## God Nodes (most connected - your core abstractions)
1. `verifySession()` - 14 edges
2. `tone()` - 14 edges
3. `KEDIS 9.8 Upgrade Plan` - 14 edges
4. `enrichPage()` - 9 edges
5. `getAuth()` - 8 edges
6. `searchWeb()` - 7 edges
7. `investigate()` - 7 edges
8. `render()` - 7 edges
9. `clean()` - 6 edges
10. `safeUrl()` - 6 edges

## Surprising Connections (you probably didn't know these)
- `KEDIS Spatial Dashboard` --semantically_similar_to--> `3D Education Intelligence Map UI`  [INFERRED] [semantically similar]
  dashboard.html → desired/photo_2026-08-01_11-04-43.jpg
- `KEDIS Spatial Dashboard` --semantically_similar_to--> `Spatial Dashboard Overview UI`  [INFERRED] [semantically similar]
  dashboard.html → desired/photo_2026-08-01_11-04-52.jpg
- `Intelligence Command Dashboard` --semantically_similar_to--> `Globe Intelligence View UI`  [INFERRED] [semantically similar]
  management-cyberpunk.html → desired/photo_2026-08-01_11-04-57.jpg
- `KEDIS 9.8 Upgrade Plan (Audit Copy)` --semantically_similar_to--> `KEDIS 9.8 Upgrade Plan`  [INFERRED] [semantically similar]
  docs/audit/next-phase.txt → .opencode/plans/KEDIS-9.8-UPGRADE-PLAN.md
- `handler()` --indirect_call--> `error()`  [INFERRED]
  api/gemini-token.js → assets/kedis-sounds.js

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **KEDIS No-Build Frontend Pattern** — index_html, dashboard_html, school_html, field_dashboard_html, login_html [EXTRACTED 1.00]
- **Spatial View Module Evolution** — hermes_plans_spatial_view_enterprise, hermes_plans_spatial_view_upgrade [INFERRED 0.85]
- **KEDIS 9.8 Upgrade Program (Plan + Audit Copy + P0 Modules)** — opencode_plans_kedis_9_8_upgrade_plan, docs_audit_next_phase, opencode_plans_kedis_9_8_upgrade_plan_module_a, opencode_plans_kedis_9_8_upgrade_plan_module_b, opencode_plans_kedis_9_8_upgrade_plan_module_g [INFERRED 0.85]
- **he_chunk02_architecture_docs** — docs_assets_architecture_svg_source, docs_assets_architecture_diagram_raster, docs_assets_flow_diagram [EXTRACTED 1.00]
- **he_chunk02_county_branding** — assets_kericho_coat_of_arms_wikipedia_emblem, assets_kericho_coat_of_arms_emblem, assets_kericho_coat_of_arms_branding [EXTRACTED 1.00]

## Communities (86 total, 26 thin omitted)

### Community 0 - "generate_real_seed.js"
Cohesion: 0.05
Nodes (35): args, byConst, byPhase, CONSTITUENCIES, cRows, DEFAULT_MERGE, FACILITY_TYPES, facRows (+27 more)

### Community 1 - "worker.js"
Cohesion: 0.09
Nodes (26): handler(), handler(), handler(), handler(), handler(), handler(), handler(), getTokenFromRequest() (+18 more)

### Community 2 - "package.json"
Cohesion: 0.08
Nodes (25): autoprefixer, bcryptjs, jsonwebtoken, @neondatabase/serverless, author, dependencies, bcryptjs, jsonwebtoken (+17 more)

### Community 3 - "KEDIS 9.8 Upgrade Plan"
Cohesion: 0.09
Nodes (23): KEDIS 9.8 Upgrade Plan (Audit Copy), Tiered P0/P1/P2 Strategy (Audit Copy), Node.js Package CI Workflow, Spatial View Enterprise Plan — Geospatial Intelligence Module, Constituency GeoJSON & Schools GeoJSON API, Spatial View Upgrade Plan — KEDIS Geospatial Module, Health Choropleth Layer, Proposed Spatial View Component Tree (+15 more)

### Community 4 - "kedis-sounds.js"
Cohesion: 0.19
Nodes (17): activate(), boot(), command(), critical(), dispatch(), error(), getContext(), listening() (+9 more)

### Community 5 - "intelligence-operations.js"
Cohesion: 0.24
Nodes (18): active(), addAction(), addEvidence(), closeOperation(), command(), createOperation(), detectSignals(), ensureStyles() (+10 more)

### Community 6 - "school-web-info.js"
Cohesion: 0.32
Nodes (16): CACHE, clean(), decodeHtml(), enrichPage(), extractEmails(), extractImages(), extractLinks(), extractPhones() (+8 more)

### Community 7 - "seed.js"
Cohesion: 0.23
Nodes (13): buildCapacity(), buildConstituencies(), buildFacilities(), buildSchools(), chunkRows(), DATA_SQL, esc(), handler() (+5 more)

### Community 8 - "auth.js"
Cohesion: 0.33
Nodes (14): attemptLoginAPI(), authHeaders(), clearAuth(), getAuth(), getUserDisplayName(), getUserEmail(), getUserRole(), isAuthenticated() (+6 more)

### Community 9 - "Static Site (index.html)"
Cohesion: 0.20
Nodes (14): Kericho County Government Branding, Kericho County Coat of Arms (application asset), Kericho County Coat of Arms (Wikipedia reference), components/*.js — UI and Map components, System Architecture Diagram (raster render), db/ — Neon Postgres (schema, views, seed scripts), api/ — Vercel Serverless Functions (ESM), index.html Static Entry (Babel + components) (+6 more)

### Community 10 - "manifest.json"
Cohesion: 0.14
Nodes (13): background_color, categories, description, display, icons, name, orientation, short_name (+5 more)

### Community 11 - "generate_docs.py"
Cohesion: 0.21
Nodes (7): add_header_row(), add_styled_table(), add_table_row(), info_box(), KEDIS — System Documentation Generator Generates a professionally formatted…, Adds a shaded info paragraph., set_cell_shading()

### Community 12 - "VIA.js"
Cohesion: 0.31
Nodes (4): viaConstituencyStats(), viaFindConstituency(), viaNum(), viaSummary()

### Community 13 - "scan_new_schools.js"
Cohesion: 0.21
Nodes (11): args, files, fs, KERICHO_BOX, loadSeed(), main(), normName(), out (+3 more)

### Community 14 - "verify_seed.js"
Cohesion: 0.20
Nodes (10): boundsHit(), CLAT, CLNG, __dirname, geomConst(), knownIds, merged, nearestConst() (+2 more)

### Community 16 - "install-banner.js"
Cohesion: 0.42
Nodes (8): createBanner(), isDismissed(), isIOS(), isStandalone(), markDismissed(), removeBanner(), showBanner(), showIOSInstructions()

### Community 17 - "AnalyticsView.js"
Cohesion: 0.43
Nodes (6): ConstituencyChart(), downloadChart(), HealthChart(), RadarChart(), ScoreChart(), TrendChart()

### Community 19 - "sw-register.js"
Cohesion: 0.52
Nodes (5): applyToastStyles(), register(), removeToast(), showUpdateApplied(), showUpdateAvailable()

### Community 20 - "SchoolList.js"
Cohesion: 0.33
Nodes (4): PAGE_SIZES, SOURCE_STYLES, STATUS_COLORS, STATUS_LABELS

### Community 22 - "vercel.json"
Cohesion: 0.33
Nodes (5): buildCommand, framework, headers, outputDirectory, routes

### Community 23 - "app.js"
Cohesion: 0.40
Nodes (3): ActivityFeedInline, FloatingMetricsInline, root

### Community 26 - "RightDrawer.js"
Cohesion: 0.40
Nodes (3): HEALTH_CONFIG, SOURCE_STYLES, TABS

### Community 27 - "Sidebar.js"
Cohesion: 0.50
Nodes (4): NAV, NAV_GROUPS, Sidebar(), VIEW_DESC

### Community 28 - "seed_neon.js"
Cohesion: 0.40
Nodes (3): { Client }, fs, pw

### Community 29 - "Management Dashboard Enhancement Plan"
Cohesion: 0.40
Nodes (5): Management Dashboard Enhancement Plan, AnalyticsView — Chart.js Dashboard, Lucide Icon Class Migration, Phase 0-5 Implementation Order, SchoolList Search & Filters

### Community 30 - "SpatialView.js — State Machine Component"
Cohesion: 0.40
Nodes (5): ConstituencyDrawer.js — Intelligence Panel, Six-Layer Map Stack Architecture, MapToolbar.js — Control Suite, SpatialView.js — State Machine Component, Spatial View State Machine

### Community 32 - "PWA App Icon 192px"
Cohesion: 0.67
Nodes (4): PWA App Icon 192px, PWA App Icon 512px, PWA App Icon 192px (icons dir), PWA App Icon 512px (icons dir)

### Community 33 - "InspectionsView.js"
Cohesion: 0.67
Nodes (3): generateMockInspections(), InspectionsView(), STATUS_CONFIG

### Community 35 - "ReportsView.js"
Cohesion: 0.83
Nodes (3): exportToCSV(), REPORT_TYPES, ReportsView()

### Community 41 - "KEDIS Spatial Dashboard"
Cohesion: 0.67
Nodes (3): KEDIS Spatial Dashboard, 3D Education Intelligence Map UI, Spatial Dashboard Overview UI

## Knowledge Gaps
- **151 isolated node(s):** `SCHEMA_SQL`, `DATA_SQL`, `TOOLS`, `FloatingMetricsInline`, `ActivityFeedInline` (+146 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **26 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `error()` connect `kedis-sounds.js` to `worker.js`?**
  _High betweenness centrality (0.009) - this node is a cross-community bridge._
- **Why does `handler()` connect `worker.js` to `kedis-sounds.js`?**
  _High betweenness centrality (0.009) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `KEDIS 9.8 Upgrade Plan` (e.g. with `KEDIS 9.8 Upgrade Plan (Audit Copy)` and `Spatial View Upgrade Plan — KEDIS Geospatial Module`) actually correct?**
  _`KEDIS 9.8 Upgrade Plan` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `SCHEMA_SQL`, `DATA_SQL`, `TOOLS` to the rest of the system?**
  _151 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `generate_real_seed.js` be split into smaller, more focused modules?**
  _Cohesion score 0.04878048780487805 - nodes in this community are weakly interconnected._
- **Should `worker.js` be split into smaller, more focused modules?**
  _Cohesion score 0.08859357696567 - nodes in this community are weakly interconnected._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.07692307692307693 - nodes in this community are weakly interconnected._