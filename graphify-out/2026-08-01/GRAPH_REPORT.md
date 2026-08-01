# Graph Report - .  (2026-07-31)

## Corpus Check
- 85 files · ~178,790 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 339 nodes · 349 edges · 61 communities (41 shown, 20 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 16 edges (avg confidence: 0.79)
- Token cost: 61,000 input · 9,000 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Core Architecture & Auth Docs|Core Architecture & Auth Docs]]
- [[_COMMUNITY_Seed Data Generator|Seed Data Generator]]
- [[_COMMUNITY_Management Dashboard & Spatial View|Management Dashboard & Spatial View]]
- [[_COMMUNITY_Node Dependencies|Node Dependencies]]
- [[_COMMUNITY_Client Auth Module|Client Auth Module]]
- [[_COMMUNITY_API Seed Handlers|API Seed Handlers]]
- [[_COMMUNITY_System Diagrams & County Branding|System Diagrams & County Branding]]
- [[_COMMUNITY_Documentation Generator|Documentation Generator]]
- [[_COMMUNITY_Spatial View Map Engine|Spatial View Map Engine]]
- [[_COMMUNITY_PWA Manifest|PWA Manifest]]
- [[_COMMUNITY_School App Shell|School App Shell]]
- [[_COMMUNITY_Service Worker Registration|Service Worker Registration]]
- [[_COMMUNITY_Vercel Config|Vercel Config]]
- [[_COMMUNITY_Command Center KPIs|Command Center KPIs]]
- [[_COMMUNITY_School List & Filters|School List & Filters]]
- [[_COMMUNITY_Neon Seed Script|Neon Seed Script]]
- [[_COMMUNITY_Service Worker Caching|Service Worker Caching]]
- [[_COMMUNITY_App Entry Point|App Entry Point]]
- [[_COMMUNITY_PWA Icon Set|PWA Icon Set]]
- [[_COMMUNITY_Inspections View|Inspections View]]
- [[_COMMUNITY_Reports & CSV Export|Reports & CSV Export]]
- [[_COMMUNITY_Right Drawer Panels|Right Drawer Panels]]
- [[_COMMUNITY_DB Check Script|DB Check Script]]
- [[_COMMUNITY_DB Export Script|DB Export Script]]
- [[_COMMUNITY_Account API|Account API]]
- [[_COMMUNITY_Users API|Users API]]
- [[_COMMUNITY_Sidebar Navigation|Sidebar Navigation]]
- [[_COMMUNITY_Topbar|Topbar]]
- [[_COMMUNITY_OpenCode Plugin Deps|OpenCode Plugin Deps]]
- [[_COMMUNITY_PWA Icon 180px|PWA Icon 180px]]
- [[_COMMUNITY_Auth Background|Auth Background]]
- [[_COMMUNITY_Hero Background|Hero Background]]
- [[_COMMUNITY_Design Token System|Design Token System]]
- [[_COMMUNITY_Apple Touch Icon|Apple Touch Icon]]
- [[_COMMUNITY_Map Footer|Map Footer]]
- [[_COMMUNITY_Route Planner|Route Planner]]

## God Nodes (most connected - your core abstractions)
1. `KEDIS 9.8 Upgrade Plan` - 20 edges
2. `Management Dashboard (dashboard.html)` - 15 edges
3. `KEDIS Documentation README` - 10 edges
4. `KEDIS Agent Notes` - 9 edges
5. `getAuth()` - 7 edges
6. `Spatial View Upgrade Plan — KEDIS Geospatial Module` - 7 edges
7. `assets/auth.js — Global Auth Module` - 7 edges
8. `Sign In Page (login.html)` - 7 edges
9. `God's Eye — KEDIS README` - 6 edges
10. `Management Dashboard Enhancement Plan` - 6 edges

## Surprising Connections (you probably didn't know these)
- `KEDIS 9.8 Upgrade Plan (Audit Copy)` --semantically_similar_to--> `KEDIS 9.8 Upgrade Plan`  [INFERRED] [semantically similar]
  docs/audit/next-phase.txt → .opencode/plans/KEDIS-9.8-UPGRADE-PLAN.md
- `Management Dashboard (dashboard.html)` --conceptually_related_to--> `ConstituencyDrawer.js — Intelligence Panel`  [AMBIGUOUS]
  dashboard.html → .hermes/plans/spatial-view-enterprise.md
- `handler()` --calls--> `verifySession()`  [INFERRED]
  api/schools.js → assets/auth.js
- `SpatialView — MapArea Replacement` --conceptually_related_to--> `Spatial View Enterprise Plan — Geospatial Intelligence Module`  [INFERRED]
  README.md → .hermes/plans/spatial-view-enterprise.md
- `KEDIS 9.8 Upgrade Plan` --conceptually_related_to--> `Spatial View Upgrade Plan — KEDIS Geospatial Module`  [INFERRED]
  .opencode/plans/KEDIS-9.8-UPGRADE-PLAN.md → .hermes/plans/spatial-view-upgrade.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Spatial View Module Evolution** — plans_spatial_view_enterprise, plans_spatial_view_upgrade, dashboard, readme_spatialview [INFERRED 0.85]
- **requireAuth-Gated Pages and Auth Module** — login, dashboard, field_dashboard, school, agents_auth, agents_requireauth [EXTRACTED 1.00]
- **KEDIS 9.8 Upgrade Program (Plan + Audit Copy + P0 Modules)** — plans_kedis_9_8_upgrade_plan, audit_next_phase, plans_kedis_9_8_upgrade_plan_module_a, plans_kedis_9_8_upgrade_plan_module_b, plans_kedis_9_8_upgrade_plan_module_g [INFERRED 0.85]
- **he_chunk02_architecture_docs** — assets_architecture_svg_source, assets_architecture_diagram_raster, assets_flow_diagram [EXTRACTED 1.00]
- **he_chunk02_county_branding** — assets_kericho_coat_of_arms_wikipedia_emblem, assets_kericho_coat_of_arms_emblem, assets_kericho_coat_of_arms_branding [EXTRACTED 1.00]

## Communities (61 total, 20 thin omitted)

### Community 0 - "Core Architecture & Auth Docs"
Cohesion: 0.08
Nodes (38): KEDIS Agent Notes, api/schools.js — Vercel Serverless Function, assets/auth.js — Global Auth Module, No-Build Static Architecture, requireAuth() Role Gate, db/school_overview — Postgres View, KEDIS 9.8 Upgrade Plan (Audit Copy), Tiered P0/P1/P2 Strategy (Audit Copy) (+30 more)

### Community 1 - "Seed Data Generator"
Cohesion: 0.07
Nodes (24): byConst, byPhase, CONSTITUENCIES, cRows, FACILITY_TYPES, facRows, fs, header (+16 more)

### Community 2 - "Management Dashboard & Spatial View"
Cohesion: 0.13
Nodes (21): Management Dashboard (dashboard.html), Dashboard Component Manifest, Lucide Icon Class Shim, Management Dashboard Enhancement Plan, AnalyticsView — Chart.js Dashboard, Lucide Icon Class Migration, Phase 0-5 Implementation Order, SchoolList Search & Filters (+13 more)

### Community 3 - "Node Dependencies"
Cohesion: 0.11
Nodes (18): author, dependencies, bcryptjs, jsonwebtoken, @neondatabase/serverless, pg, devDependencies, autoprefixer (+10 more)

### Community 4 - "Client Auth Module"
Cohesion: 0.22
Nodes (14): handler(), attemptLoginAPI(), clearAuth(), getAuth(), getUserDisplayName(), getUserEmail(), getUserRole(), isAuthenticated() (+6 more)

### Community 5 - "API Seed Handlers"
Cohesion: 0.19
Nodes (6): DATA_SQL, CAPACITY, CONSTITUENCIES, FACILITIES, SCHOOLS, SCHEMA_SQL

### Community 6 - "System Diagrams & County Branding"
Cohesion: 0.20
Nodes (14): components/*.js — UI and Map components, System Architecture Diagram (raster render), db/ — Neon Postgres (schema, views, seed scripts), api/ — Vercel Serverless Functions (ESM), index.html Static Entry (Babel + components), System Architecture Diagram (vector source), Request/Response Flow Diagram, Neon Postgres (+6 more)

### Community 7 - "Documentation Generator"
Cohesion: 0.21
Nodes (7): add_header_row(), add_styled_table(), add_table_row(), info_box(), KEDIS — System Documentation Generator Generates a professionally formatted .doc, Adds a shaded info paragraph., set_cell_shading()

### Community 8 - "Spatial View Map Engine"
Cohesion: 0.20
Nodes (5): BASEMAPS, CONSTITUENCY_STYLES, escapeHtml(), HEALTH_COLORS, SpatialView()

### Community 9 - "PWA Manifest"
Cohesion: 0.18
Nodes (10): background_color, categories, description, display, icons, name, orientation, short_name (+2 more)

### Community 12 - "Service Worker Registration"
Cohesion: 0.48
Nodes (4): applyToastStyles(), removeToast(), showUpdateApplied(), showUpdateAvailable()

### Community 13 - "Vercel Config"
Cohesion: 0.33
Nodes (5): buildCommand, framework, headers, outputDirectory, routes

### Community 16 - "School List & Filters"
Cohesion: 0.40
Nodes (3): PAGE_SIZES, STATUS_COLORS, STATUS_LABELS

### Community 17 - "Neon Seed Script"
Cohesion: 0.40
Nodes (3): { Client }, fs, pw

### Community 20 - "PWA Icon Set"
Cohesion: 0.67
Nodes (4): PWA App Icon 192px, PWA App Icon 512px, PWA App Icon 192px (icons dir), PWA App Icon 512px (icons dir)

### Community 21 - "Inspections View"
Cohesion: 0.67
Nodes (3): generateMockInspections(), InspectionsView(), STATUS_CONFIG

## Ambiguous Edges - Review These
- `ConstituencyDrawer.js — Intelligence Panel` → `Management Dashboard (dashboard.html)`  [AMBIGUOUS]
  dashboard.html · relation: conceptually_related_to

## Knowledge Gaps
- **108 isolated node(s):** `@opencode-ai/plugin`, `SCHEMA_SQL`, `DATA_SQL`, `VIEW_LABELS`, `root` (+103 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **20 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **What is the exact relationship between `ConstituencyDrawer.js — Intelligence Panel` and `Management Dashboard (dashboard.html)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **Why does `KEDIS 9.8 Upgrade Plan` connect `Core Architecture & Auth Docs` to `Management Dashboard & Spatial View`?**
  _High betweenness centrality (0.014) - this node is a cross-community bridge._
- **Why does `Management Dashboard (dashboard.html)` connect `Management Dashboard & Spatial View` to `Core Architecture & Auth Docs`?**
  _High betweenness centrality (0.012) - this node is a cross-community bridge._
- **Why does `KEDIS Documentation README` connect `Core Architecture & Auth Docs` to `Management Dashboard & Spatial View`?**
  _High betweenness centrality (0.005) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `KEDIS 9.8 Upgrade Plan` (e.g. with `KEDIS 9.8 Upgrade Plan (Audit Copy)` and `Spatial View Upgrade Plan — KEDIS Geospatial Module`) actually correct?**
  _`KEDIS 9.8 Upgrade Plan` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `@opencode-ai/plugin`, `SCHEMA_SQL`, `DATA_SQL` to the rest of the system?**
  _115 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Core Architecture & Auth Docs` be split into smaller, more focused modules?**
  _Cohesion score 0.08250355618776671 - nodes in this community are weakly interconnected._