# Graph Report - godseye  (2026-08-03)

## Corpus Check
- 125 files · ~311,737 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 854 nodes · 1178 edges · 108 communities (81 shown, 27 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 19 edges (avg confidence: 0.73)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `1667415c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- generate_real_seed.js
- worker.js
- scripts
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
- 🎯 KEDIS App - Production Test Report
- install-banner.js
- AnalyticsView.js
- ErrorBoundary
- sw-register.js
- SchoolList.js
- SpatialView3D.js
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
- pois.js
- 1. Why the app is heavy (CPU crash sources)
- management-app.js
- test-server.mjs
- build-js.mjs
- ManagementCRM.js
- WidgetContent.js
- .esb-helper.js
- via-text.js
- check-via-tools.mjs
- KEDIS — AI + Map Feature Coverage Audit
- clean_locations.js
- audit_coordinates.js
- KEDIS — Spatial Intelligence Roadmap (HDX · WorldPop · Sentinel-2 · Buildings · Weather · Satellites)
- load_hdx.js
- worldpop.js
- spatial-layers.js
- enable_postgis.js
- live-proxy.mjs
- mapillary.js

## God Nodes (most connected - your core abstractions)
1. `authenticate()` - 21 edges
2. `executeVIA()` - 16 edges
3. `verifySession()` - 14 edges
4. `handler()` - 14 edges
5. `tone()` - 14 edges
6. `KEDIS 9.8 Upgrade Plan` - 14 edges
7. `KEDIS — Spatial Intelligence Roadmap (HDX · WorldPop · Sentinel-2 · Buildings · Weather · Satellites)` - 13 edges
8. `handler()` - 10 edges
9. `handler()` - 10 edges
10. `🎯 KEDIS App - Production Test Report` - 10 edges

## Surprising Connections (you probably didn't know these)
- `KEDIS Spatial Dashboard` --semantically_similar_to--> `3D Education Intelligence Map UI`  [INFERRED] [semantically similar]
  dashboard.html → desired/photo_2026-08-01_11-04-43.jpg
- `KEDIS Spatial Dashboard` --semantically_similar_to--> `Spatial Dashboard Overview UI`  [INFERRED] [semantically similar]
  dashboard.html → desired/photo_2026-08-01_11-04-52.jpg
- `Intelligence Command Dashboard` --semantically_similar_to--> `Globe Intelligence View UI`  [INFERRED] [semantically similar]
  management-cyberpunk.html → desired/photo_2026-08-01_11-04-57.jpg
- `KEDIS 9.8 Upgrade Plan (Audit Copy)` --semantically_similar_to--> `KEDIS 9.8 Upgrade Plan`  [INFERRED] [semantically similar]
  docs/audit/next-phase.txt → .opencode/plans/KEDIS-9.8-UPGRADE-PLAN.md
- `KEDIS 9.8 Upgrade Plan` --conceptually_related_to--> `Spatial View Upgrade Plan — KEDIS Geospatial Module`  [INFERRED]
  .opencode/plans/KEDIS-9.8-UPGRADE-PLAN.md → .hermes/plans/spatial-view-upgrade.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **KEDIS No-Build Frontend Pattern** — index_html, dashboard_html, school_html, field_dashboard_html, login_html [EXTRACTED 1.00]
- **Spatial View Module Evolution** — hermes_plans_spatial_view_enterprise, hermes_plans_spatial_view_upgrade [INFERRED 0.85]
- **KEDIS 9.8 Upgrade Program (Plan + Audit Copy + P0 Modules)** — opencode_plans_kedis_9_8_upgrade_plan, docs_audit_next_phase, opencode_plans_kedis_9_8_upgrade_plan_module_a, opencode_plans_kedis_9_8_upgrade_plan_module_b, opencode_plans_kedis_9_8_upgrade_plan_module_g [INFERRED 0.85]
- **he_chunk02_architecture_docs** — docs_assets_architecture_svg_source, docs_assets_architecture_diagram_raster, docs_assets_flow_diagram [EXTRACTED 1.00]
- **he_chunk02_county_branding** — assets_kericho_coat_of_arms_wikipedia_emblem, assets_kericho_coat_of_arms_emblem, assets_kericho_coat_of_arms_branding [EXTRACTED 1.00]

## Communities (108 total, 27 thin omitted)

### Community 0 - "generate_real_seed.js"
Cohesion: 0.05
Nodes (37): args, byConst, byPhase, CONSTITUENCIES, cRows, DEFAULT_MERGE, FACILITY_TYPES, facRows (+29 more)

### Community 1 - "worker.js"
Cohesion: 0.05
Nodes (59): ensureSchema(), handler(), pick(), getJwtSecret(), handler(), handler(), getJwtSecret(), handler() (+51 more)

### Community 2 - "scripts"
Cohesion: 0.06
Nodes (32): autoprefixer, bcryptjs, esbuild, jsonwebtoken, @neondatabase/serverless, author, dependencies, bcryptjs (+24 more)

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
Cohesion: 0.15
Nodes (25): executeVIA(), VIA_SUGGESTED_PROMPTS, VIA_TOOLS, viaConstituencyStats(), viaCornerPos(), viaFetchGeocode(), viaFetchMapillary(), viaFetchPlaceWebInfo() (+17 more)

### Community 13 - "scan_new_schools.js"
Cohesion: 0.21
Nodes (11): args, files, fs, KERICHO_BOX, loadSeed(), main(), normName(), out (+3 more)

### Community 14 - "verify_seed.js"
Cohesion: 0.20
Nodes (10): boundsHit(), CLAT, CLNG, __dirname, geomConst(), knownIds, merged, nearestConst() (+2 more)

### Community 15 - "🎯 KEDIS App - Production Test Report"
Cohesion: 0.08
Nodes (23): 1️⃣ Frontend Status, 2️⃣ Backend API Status, 3️⃣ Data Validation, 4️⃣ CORS & Security, 5️⃣ Performance Analysis, 6️⃣ Error Handling, Dashboard Features (Not Visible Without Auth), ✅ Deployment Checklist (+15 more)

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

### Community 21 - "SpatialView3D.js"
Cohesion: 0.26
Nodes (12): addSpatialLayerGroups(), boundsPolygon(), cameraAltitudeMeters(), G3D_HEALTH, g3dEscape(), hashRead(), hashWrite(), haversineKm() (+4 more)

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

### Community 86 - "pois.js"
Cohesion: 0.18
Nodes (18): buildQuery(), CACHE, classify(), clean(), escapeRegex(), handler(), haversineKm(), KERICHO_BBOX (+10 more)

### Community 87 - "1. Why the app is heavy (CPU crash sources)"
Cohesion: 0.10
Nodes (19): 1.1 In-browser Babel transform on every load — the #1 CPU killer, 1.2 Two map libraries loaded, 1.3 Full dataset pushed on every request, 1.4 3D rendering is on by default, 1.5 81 coordinate clusters with 3–5 schools stacked on the exact same point, 1. Why the app is heavy (CPU crash sources), 2.1 Constituency bounds are wrong — 60% of schools fall outside their own constituency, 2.2 The Kericho county box is too small — 68 schools flagged outside it (+11 more)

### Community 88 - "management-app.js"
Cohesion: 0.26
Nodes (10): addLayers(), App(), features(), MapCanvas(), mb(), mgmtAltKm(), num(), Selected() (+2 more)

### Community 89 - "test-server.mjs"
Cohesion: 0.40
Nodes (4): mapSchools, MIME, root, server

### Community 90 - "build-js.mjs"
Cohesion: 0.50
Nodes (3): common, pages, root

### Community 92 - "WidgetContent.js"
Cohesion: 0.22
Nodes (6): viaWidgetHealth(), viaWidgetMap(), WidgetLocation(), WidgetMapillary(), WidgetPois(), WidgetSchool()

### Community 93 - ".esb-helper.js"
Cohesion: 0.50
Nodes (3): code, esbuild, fs

### Community 95 - "via-text.js"
Cohesion: 0.21
Nodes (17): callOpenRouter(), callZen(), contentsToOpenAIMessages(), getNemotronModel(), getZenModels(), handler(), isAuthorized(), respondFallback() (+9 more)

### Community 96 - "check-via-tools.mjs"
Cohesion: 0.20
Nodes (7): clientSet, FILES, lists, onlyClient, onlyServer, root, serverSet

### Community 97 - "KEDIS — AI + Map Feature Coverage Audit"
Cohesion: 0.40
Nodes (4): 🧠 AI Features, KEDIS — AI + Map Feature Coverage Audit, 🗺️ Map Features, Summary

### Community 98 - "clean_locations.js"
Cohesion: 0.29
Nodes (7): APPLY, { Client }, deoverlap(), main(), PHASE_ORDER, pw, RING

### Community 99 - "audit_coordinates.js"
Cohesion: 0.11
Nodes (20): APPLY, ARGS, fetchOsmSchools(), FORCE_FETCH, fs, haversineKm(), identityKey(), KERICHO_BOX (+12 more)

### Community 100 - "KEDIS — Spatial Intelligence Roadmap (HDX · WorldPop · Sentinel-2 · Buildings · Weather · Satellites)"
Cohesion: 0.06
Nodes (32): 0. Executive summary, 10. Risks & fallbacks, 11. Suggested build order rationale, 1. Architecture context — where everything plugs in, 2. Phase 1 — HDX reference layers on the map, 3. Phase 2 — WorldPop population + density heatmap, 4. Phase 3 — Google Open Buildings footprints, 5. Phase 4 — CelesTrak / Space-Track satellite tracking (globe) (+24 more)

### Community 101 - "load_hdx.js"
Cohesion: 0.21
Nodes (23): args, boxIntersects(), clipBox(), download(), ensureSource(), geomBbox(), geomCenter(), inBox() (+15 more)

### Community 102 - "worldpop.js"
Cohesion: 0.24
Nodes (19): cachedPopulation(), clean(), env(), geojsonAreaKm2(), handler(), inflight, num(), pendingByUnit (+11 more)

### Community 103 - "spatial-layers.js"
Cohesion: 0.19
Nodes (18): CACHE, CAP, clean(), fc(), handler(), LAYER_LABELS, LAYERS, layerTotals() (+10 more)

### Community 104 - "enable_postgis.js"
Cohesion: 0.33
Nodes (4): { Client }, fs, path, pw

### Community 105 - "live-proxy.mjs"
Cohesion: 0.33
Nodes (4): MIME, port, root, server

### Community 107 - "mapillary.js"
Cohesion: 0.70
Nodes (4): clean(), handler(), MLY_TOKEN(), num()

## Knowledge Gaps
- **291 isolated node(s):** `esbuild`, `fs`, `code`, `token`, `CACHE` (+286 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **27 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `authenticate()` connect `worker.js` to `worldpop.js`, `pois.js`, `spatial-layers.js`?**
  _High betweenness centrality (0.005) - this node is a cross-community bridge._
- **Why does `handler()` connect `via-text.js` to `worker.js`?**
  _High betweenness centrality (0.003) - this node is a cross-community bridge._
- **Why does `handler()` connect `worldpop.js` to `worker.js`?**
  _High betweenness centrality (0.003) - this node is a cross-community bridge._
- **What connects `esbuild`, `fs`, `code` to the rest of the system?**
  _291 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `generate_real_seed.js` be split into smaller, more focused modules?**
  _Cohesion score 0.046511627906976744 - nodes in this community are weakly interconnected._
- **Should `worker.js` be split into smaller, more focused modules?**
  _Cohesion score 0.05443037974683544 - nodes in this community are weakly interconnected._
- **Should `scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.06060606060606061 - nodes in this community are weakly interconnected._