# Graph Report - godseye  (2026-08-01)

## Corpus Check
- 80 files · ~190,557 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 474 nodes · 625 edges · 63 communities (48 shown, 15 thin omitted)
- Extraction: 96% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 21 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `0451d228`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- KEDIS 9.8 Upgrade Plan
- generate_real_seed.js
- intelligence-operations.js
- package.json
- auth.js
- seed.js
- Static Site (index.html)
- generate_docs.py
- manifest.json
- AnalyticsView.js
- ErrorBoundary
- sw-register.js
- vercel.json
- CommandCenter.js
- SchoolList.js
- seed_neon.js
- sw.js
- app.js
- PWA App Icon 192px
- InspectionsView.js
- ReportsView.js
- RightDrawer.js
- check.js
- export_data.js
- worker.js
- school-web-info.js
- VIA.js
- Sidebar.js
- Topbar.js
- scan_new_schools.js
- verify_seed.js
- GodseyeVoice.js
- install-banner.js
- SpatialView3D.js
- gemini-token.js
- refresh_census.sh
- secret-scan.sh
- PWA App Icon 180px
- Auth Page Background Image
- Hero Section Background Image
- Design Token System
- Apple Touch Icon 192px
- MapFooter.js — Cartographic Footer
- RoutePlanner.js — Field Agent Route Optimization

## God Nodes (most connected - your core abstractions)
1. `KEDIS 9.8 Upgrade Plan` - 20 edges
2. `Management Dashboard (dashboard.html)` - 15 edges
3. `verifySession()` - 10 edges
4. `KEDIS Documentation README` - 10 edges
5. `enrichPage()` - 9 edges
6. `KEDIS Agent Notes` - 9 edges
7. `getAuth()` - 8 edges
8. `searchWeb()` - 7 edges
9. `verifySession()` - 7 edges
10. `executeVIA()` - 7 edges

## Surprising Connections (you probably didn't know these)
- `KEDIS 9.8 Upgrade Plan (Audit Copy)` --semantically_similar_to--> `KEDIS 9.8 Upgrade Plan`  [INFERRED] [semantically similar]
  docs/audit/next-phase.txt → .opencode/plans/KEDIS-9.8-UPGRADE-PLAN.md
- `Management Dashboard (dashboard.html)` --conceptually_related_to--> `ConstituencyDrawer.js — Intelligence Panel`  [AMBIGUOUS]
  dashboard.html → .hermes/plans/spatial-view-enterprise.md
- `handler()` --calls--> `verifySession()`  [INFERRED]
  api/schools.js → assets/auth.js
- `SpatialView — MapArea Replacement` --conceptually_related_to--> `Spatial View Enterprise Plan — Geospatial Intelligence Module`  [INFERRED]
  README.md → .hermes/plans/spatial-view-enterprise.md
- `SpatialView — MapArea Replacement` --conceptually_related_to--> `Spatial View Upgrade Plan — KEDIS Geospatial Module`  [INFERRED]
  README.md → .hermes/plans/spatial-view-upgrade.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Spatial View Module Evolution** — hermes_plans_spatial_view_enterprise, hermes_plans_spatial_view_upgrade, dashboard, readme_spatialview [INFERRED 0.85]
- **requireAuth-Gated Pages and Auth Module** — login, dashboard, field_dashboard, school, agents_auth, agents_requireauth [EXTRACTED 1.00]
- **KEDIS 9.8 Upgrade Program (Plan + Audit Copy + P0 Modules)** — opencode_plans_kedis_9_8_upgrade_plan, docs_audit_next_phase, opencode_plans_kedis_9_8_upgrade_plan_module_a, opencode_plans_kedis_9_8_upgrade_plan_module_b, opencode_plans_kedis_9_8_upgrade_plan_module_g [INFERRED 0.85]
- **he_chunk02_architecture_docs** — docs_assets_architecture_svg_source, docs_assets_architecture_diagram_raster, docs_assets_flow_diagram [EXTRACTED 1.00]
- **he_chunk02_county_branding** — assets_kericho_coat_of_arms_wikipedia_emblem, assets_kericho_coat_of_arms_emblem, assets_kericho_coat_of_arms_branding [EXTRACTED 1.00]

## Communities (63 total, 15 thin omitted)

### Community 0 - "KEDIS 9.8 Upgrade Plan"
Cohesion: 0.05
Nodes (59): KEDIS Agent Notes, api/schools.js — Vercel Serverless Function, assets/auth.js — Global Auth Module, No-Build Static Architecture, requireAuth() Role Gate, db/school_overview — Postgres View, Management Dashboard (dashboard.html), requireAuth(['management']) Guard (+51 more)

### Community 1 - "generate_real_seed.js"
Cohesion: 0.05
Nodes (35): args, byConst, byPhase, CONSTITUENCIES, cRows, DEFAULT_MERGE, FACILITY_TYPES, facRows (+27 more)

### Community 2 - "intelligence-operations.js"
Cohesion: 0.24
Nodes (18): active(), addAction(), addEvidence(), closeOperation(), command(), createOperation(), detectSignals(), ensureStyles() (+10 more)

### Community 3 - "package.json"
Cohesion: 0.08
Nodes (25): autoprefixer, bcryptjs, jsonwebtoken, @neondatabase/serverless, author, dependencies, bcryptjs, jsonwebtoken (+17 more)

### Community 4 - "auth.js"
Cohesion: 0.28
Nodes (15): attemptLoginAPI(), authHeaders(), clearAuth(), getAuth(), getUserDisplayName(), getUserEmail(), getUserRole(), isAuthenticated() (+7 more)

### Community 5 - "seed.js"
Cohesion: 0.23
Nodes (13): buildCapacity(), buildConstituencies(), buildFacilities(), buildSchools(), chunkRows(), DATA_SQL, esc(), handler() (+5 more)

### Community 6 - "Static Site (index.html)"
Cohesion: 0.20
Nodes (14): Kericho County Government Branding, Kericho County Coat of Arms (application asset), Kericho County Coat of Arms (Wikipedia reference), components/*.js — UI and Map components, System Architecture Diagram (raster render), db/ — Neon Postgres (schema, views, seed scripts), api/ — Vercel Serverless Functions (ESM), index.html Static Entry (Babel + components) (+6 more)

### Community 7 - "generate_docs.py"
Cohesion: 0.21
Nodes (7): add_header_row(), add_styled_table(), add_table_row(), info_box(), KEDIS — System Documentation Generator Generates a professionally formatted…, Adds a shaded info paragraph., set_cell_shading()

### Community 9 - "manifest.json"
Cohesion: 0.14
Nodes (13): background_color, categories, description, display, icons, name, orientation, short_name (+5 more)

### Community 10 - "AnalyticsView.js"
Cohesion: 0.43
Nodes (6): ConstituencyChart(), downloadChart(), HealthChart(), RadarChart(), ScoreChart(), TrendChart()

### Community 12 - "sw-register.js"
Cohesion: 0.52
Nodes (5): applyToastStyles(), register(), removeToast(), showUpdateApplied(), showUpdateAvailable()

### Community 13 - "vercel.json"
Cohesion: 0.33
Nodes (5): buildCommand, framework, headers, outputDirectory, routes

### Community 14 - "CommandCenter.js"
Cohesion: 0.50
Nodes (3): CommandCenter(), computePriorityScore(), kpiDefs

### Community 16 - "SchoolList.js"
Cohesion: 0.33
Nodes (4): PAGE_SIZES, SOURCE_STYLES, STATUS_COLORS, STATUS_LABELS

### Community 17 - "seed_neon.js"
Cohesion: 0.40
Nodes (3): { Client }, fs, pw

### Community 20 - "PWA App Icon 192px"
Cohesion: 0.67
Nodes (4): PWA App Icon 192px, PWA App Icon 512px, PWA App Icon 192px (icons dir), PWA App Icon 512px (icons dir)

### Community 21 - "InspectionsView.js"
Cohesion: 0.67
Nodes (3): generateMockInspections(), InspectionsView(), STATUS_CONFIG

### Community 23 - "ReportsView.js"
Cohesion: 0.83
Nodes (3): exportToCSV(), REPORT_TYPES, ReportsView()

### Community 24 - "RightDrawer.js"
Cohesion: 0.40
Nodes (3): HEALTH_CONFIG, SOURCE_STYLES, TABS

### Community 27 - "worker.js"
Cohesion: 0.10
Nodes (21): handler(), handler(), handler(), handler(), handler(), handler(), handler(), getTokenFromRequest() (+13 more)

### Community 28 - "school-web-info.js"
Cohesion: 0.32
Nodes (16): CACHE, clean(), decodeHtml(), enrichPage(), extractEmails(), extractImages(), extractLinks(), extractPhones() (+8 more)

### Community 29 - "VIA.js"
Cohesion: 0.36
Nodes (11): executeVIA(), VIA(), VIA_TOOLS, viaB64(), viaConstituencyStats(), viaFetchWebInfo(), viaFindConstituency(), viaFromB64() (+3 more)

### Community 30 - "Sidebar.js"
Cohesion: 0.50
Nodes (4): NAV, NAV_GROUPS, Sidebar(), VIEW_DESC

### Community 32 - "scan_new_schools.js"
Cohesion: 0.21
Nodes (11): args, files, fs, KERICHO_BOX, loadSeed(), main(), normName(), out (+3 more)

### Community 33 - "verify_seed.js"
Cohesion: 0.20
Nodes (10): boundsHit(), CLAT, CLNG, __dirname, geomConst(), knownIds, merged, nearestConst() (+2 more)

### Community 34 - "GodseyeVoice.js"
Cohesion: 0.42
Nodes (9): AI_TOOLS, b64(), constituencyStats(), dashboardSummary(), executeGodseyeTool(), fromB64(), GodseyeVoice(), num() (+1 more)

### Community 35 - "install-banner.js"
Cohesion: 0.42
Nodes (8): createBanner(), isDismissed(), isIOS(), isStandalone(), markDismissed(), removeBanner(), showBanner(), showIOSInstructions()

### Community 36 - "SpatialView3D.js"
Cohesion: 0.53
Nodes (5): boundsPolygon(), G3D_HEALTH, g3dEscape(), schoolSquare(), SpatialView3D()

### Community 37 - "gemini-token.js"
Cohesion: 0.83
Nodes (3): getTokenFromCookies(), handler(), isAuthorized()

## Ambiguous Edges - Review These
- `ConstituencyDrawer.js — Intelligence Panel` → `Management Dashboard (dashboard.html)`  [AMBIGUOUS]
  dashboard.html · relation: conceptually_related_to

## Knowledge Gaps
- **140 isolated node(s):** `SCHEMA_SQL`, `DATA_SQL`, `VIEW_LABELS`, `root`, `kpiDefs` (+135 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **What is the exact relationship between `ConstituencyDrawer.js — Intelligence Panel` and `Management Dashboard (dashboard.html)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **Why does `handler()` connect `worker.js` to `auth.js`?**
  _High betweenness centrality (0.008) - this node is a cross-community bridge._
- **Why does `verifySession()` connect `auth.js` to `worker.js`?**
  _High betweenness centrality (0.007) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `KEDIS 9.8 Upgrade Plan` (e.g. with `KEDIS 9.8 Upgrade Plan (Audit Copy)` and `Spatial View Upgrade Plan — KEDIS Geospatial Module`) actually correct?**
  _`KEDIS 9.8 Upgrade Plan` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `SCHEMA_SQL`, `DATA_SQL`, `VIEW_LABELS` to the rest of the system?**
  _140 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `KEDIS 9.8 Upgrade Plan` be split into smaller, more focused modules?**
  _Cohesion score 0.05376972530683811 - nodes in this community are weakly interconnected._
- **Should `generate_real_seed.js` be split into smaller, more focused modules?**
  _Cohesion score 0.04878048780487805 - nodes in this community are weakly interconnected._