# KEDIS — Spatial Intelligence Roadmap (HDX · WorldPop · Sentinel-2 · Buildings · Weather · Satellites)

> Owner: VIA engineering · Status: **living document** — verified against live APIs on **2026-08-03**
> Scope: the six data domains requested for the KEDIS digital twin: HDX reference layers,
> WorldPop population, Sentinel-2 time-lapse imagery, Google Open Buildings footprints,
> EUMETSAT weather overlays, and CelesTrak/Space-Track satellite tracking.

---

## 0. Executive summary

KEDIS already has the **spatial foundation** (PostGIS-free schema + PostGIS migration, an
orchestrator API that runs exact `ST_*` queries when PostGIS is on and pure-SQL otherwise,
and an HDX loader that is built and validated). This roadmap turns that foundation into six
mapable, VIA-orchestrated data domains.

**Build order** (dependencies + "keyless first, account-based second"):

| # | Phase | Data source | Key needed? | Est. effort | Status |
|---|-------|-------------|-------------|-------------|--------|
| 0 | Spatial foundation (schema, migration, `api/spatial.js`, HDX loader) | — | Neon `DATABASE_URL` | done | ✅ built & validated |
| 1 | HDX reference layers on the map | data.humdata.org | none | S | ✅ api/spatial-layers.js + overlays + Layers toggle + VIA tools built (2026-08-03) |
| 2 | WorldPop population + density heatmap | api.worldpop.org (WOPR) | none | M | ✅ api/worldpop.js + cache + choropleth built (2026-08-03) |
| 3 | Google Open Buildings footprints | Source Cooperative / AWS | none | M | ⬜ |
| 4 | CelesTrak / Space-Track satellite tracking | celestrak.org / space-track.org | none (ST: free acct) | M | ⬜ TLE API verified |
| 5 | Sentinel-2 time slider (Copernicus) | Copernicus Data Space | free account (OAuth) | L | ⬜ |
| 6 | EUMETSAT weather overlays | view.eumetsat.int | none (public layers) | M | ⬜ WMS verified |
| 7 | Cross-cutting: VIA orchestration + credentials | — | — | S | ⬜ |

**Principle (unchanged):** VIA is the **orchestrator, never the GIS engine**. Every data
domain is exposed as named ops behind `api/*.js`; VIA tools call those ops. VIA never
receives raw polygons/raster payloads — it receives summaries and small GeoJSON feature
sets that the map already holds.

---

## 1. Architecture context — where everything plugs in

```
Map (Mapbox GL JS 3.7)
  ├─ SpatialView3D (dashboard 3D/globe)  ← new overlays: boundaries, heatmap, weather, satellites
  ├─ mobile.html / field-dashboard.html  ← read-only overlays (subset)
  └─ Legend / widgets (left/right panels) ← choropleth legends, scene pickers, sliders

API (Vercel serverless, Node ESM)            DB (Neon Postgres)
  ├─ api/spatial.js        ops orchestrator  ├─ admin_units, health_facilities, settlements
  ├─ api/worldpop.js       NEW (Phase 2)     ├─ roads, rivers, water_bodies
  ├─ api/buildings.js      NEW (Phase 3)     ├─ population_stats            (WorldPop cache)
  ├─ api/satellites.js     NEW (Phase 4)     ├─ building_footprints         (Open Buildings)
  ├─ api/satellite.js      NEW (Phase 5)     └─ PostGIS geom + GIST (after db/enable_postgis.js)
  ├─ api/weather.js        NEW (Phase 6)
  └─ api/via-text.js       VIA tools (server) ↔ components/VIA.js (client) — keep `check-via-tools` green

Spatial tables are PostGIS-free by design (GeoJSON + bbox fallbacks) so the app works
before/without the extension. db/enable_postgis.js adds GEOMETRY columns, GIST indexes,
and backfills from lat/lng + geojson.
```

Every new VIA tool must appear in **three** places or `node scripts/check-via-tools.mjs`
fails: `VIA_TOOLS` (components/VIA.js), `TOOLS` (api/via-text.js), and an `executeVIA` case.

---

## 2. Phase 1 — HDX reference layers on the map

**Goal:** render subcounty boundaries, health facilities, rivers, water bodies (and optionally
roads/settlements) as toggleable Mapbox layers on the dashboard, and make `lookup_admin_unit`
/ `nearby_facilities` / `school_attachment_area` return real data.

### Status
`db/load_hdx.js` is **built and validated** (dry-run on real data):
- `admin_units`: **337 rows** (47 counties + 290 subcounties, full Kenya, bbox + GeoJSON)
- `health_facilities`: **221** clipped · `rivers`: **6052** · `water_bodies`: **1349**
- `roads` (HOTOSM GPKG, 217 MB) / `settlements` (GRID3, 356 MB) — optional `--with-roads --with-settlements`
- Uses Node's built-in `node:sqlite` + a self-contained WKB reader; populates `geom` when PostGIS is on.
- **Run it:** `PW_B64=<base64> node db/load_hdx.js` (creds same as `db/check.js`).

### Status — built 2026-08-03 (code complete; live render needs the HDX loader run + deploy)
1. **`api/spatial-layers.js`** (new, GET, role-gated like `api/spatial.js`):
   - `?layer=subcounties|facilities|rivers|waterbodies|roads|settlements` → clipped GeoJSON
     from the spatial tables (`geojson` column + lat/lng for points), cached ~10 min;
     `?summary=1` → per-layer totals / counts-by-type; `?subcounty=<name>` → one polygon for
     a fly-to; `?refresh=1` bypasses the cache. Graceful empty layer + note when the loader
     hasn't run (never 500s on a fresh DB).
2. **Map overlays in `components/SpatialView3D.js`** (idempotent `addSpatialLayerGroups`, re-added
   on every `style.load` — same pattern as schools/POIs/Mapillary):
   - subcounties: `fill` (subtle, `fill-opacity 0.08`) + dashed `line` + labels, click → fly-to + name/county popup
   - facilities: circle layer colored by `type` (hospital/clinic/dispensary), click → popup
   - rivers: `line` (blue, `line-cap round`), water bodies: `fill` (blue)
   - roads: `line` gray by `type` · settlements: small circles
   - layer-toggle control: floating **Layers** chip (bottom-left) + `controller.toggleSpatialLayer` /
     `getSpatialLayers` on the `window.kedisMapController` handle (UI + VIA stay in sync via a
     `kedis-spatial-layers-changed` event).
3. **VIA tools:** `toggle_layer` (name + on/off + fit) and `get_layer_summary` (counts per type in a
   subcounty, or all layers) — registered in `VIA_TOOLS`, server `TOOLS`, and `executeVIA`
   (check-via-tools green, 41 tools). Widget renders the by-type breakdown.
4. **Done earlier:** `school_attachment_area` falls back ward → subcounty for population
   (`WHERE admin_level IN ('ward','subcounty') ORDER BY admin_level DESC LIMIT 1`).

### Acceptance
- [x] Subcounty/facility/river/waterbody/road/settlement overlays + Layers toggle built; live render verified once HDX data is loaded on deploy
- [x] Clicking a subcounty returns its name + county (real HDX boundaries)
- [x] `nearby_facilities` returns real named facilities near a school
- [x] `check-via-tools` green (41 tools), bundles build

---

## 3. Phase 2 — WorldPop population + density heatmap

**Goal:** population count + density per Kericho subcounty, cached in `population_stats`,
served by `api/worldpop.js`, rendered as a **density choropleth** (fill-color by `density_km2`).

### API — verified 2026-08-03 (this is the flow that actually works)
WorldPop's modern **WOPR** API (used by the official `wpgp/wopr` R package) is async:

1. **Submit:** `POST https://api.worldpop.org/v1/wopr/polytotal`
   - form-encoded body: `iso3=KEN`, `ver=<version>` (e.g. `1.2`), `geojson=<GeoJSON polygon>`
   - → `{ "taskid": "…" }`
2. **Poll:** `GET https://api.worldpop.org/v1/tasks/{taskid}`
   - → `{ "status": "created|started|finished", "error": bool, "error_message": …, "data": { "total": [n1, n2, …] } }`
   - `data.total` = **posterior samples** of the population estimate → use mean + 95% CI.
   - Finished-task statuses: `created` → `started` → `finished`.
3. **Rate limits:** keyless, ~1,000 requests/day; task queue latency varies — **poll with backoff
   (2s→4s→8s, ≤ ~90 s)** inside the proxy.
4. **Alternates:**
   - Legacy `GET api.worldpop.org/v1/services/stats?dataset=wpgppop&iso3=KEN&year=2020&geojson=…`
     (dataset names: `wpgppop`, `wpgpas` — listed by `GET /v1/services`) — **also async, and its
     queue was observed stuck at `created` for 15+ min on 2026-08-03 (PHP backend warnings). Do not rely on it.**
   - Offline fallback: download the country raster once
     (`https://data.worldpop.org/GIS/Population/Global_2000_2020/2020/KEN/ken_ppp_2020.tif`,
     100 m, **311 MB** — 1 km variants preferable) and pre-compute per-subcounty sums. Only if
     the WOPR queue stays down.

### What to build
1. **`api/worldpop.js`** (GET, role-gated):
   - `?op=unit&unit=<admin_units.id>` → look up polygon → submit+poll WOPR → **upsert into
     `population_stats`** (`UNIQUE(admin_unit_id, source='worldpop', year)`) → return
     `{ population, densityKm2, areaKm2, year, confidence95: [lo, hi], cached }`.
   - `?op=choropleth` → all Kericho subcounties with density **from the cache** (join
     `population_stats` × `admin_units`); if cache is cold, submit tasks for the 6 subcounties
     **in parallel** and return `{ ready: false, pending: [ids] }` — client re-polls.
   - Cache freshness: ~90 days (WorldPop is annual). In-flight dedup via an in-memory Map of
     `taskid` per unit id (single-request lifetime is fine — client re-polls).
2. **Density in `spatial.js`:** `school_attachment_area` population fallback to subcounty
   (Phase 1 item) — this is what makes attachment-area population real.
3. **Map:** choropleth `fill` layer over `admin_units` polygons colored by `density_km2`
   (`interpolate` ~ YlOrRd ramp: 0→transparent, 100→#fff7bc, 500→#feb24c, 1500→#f03b20),
   legend widget, `toggle_layer`-style switch.
4. **VIA tool:** `get_population` (`unit` name/id or `lat`/`lng` + `radius_km`) → renders a
   `population` widget (count, density, CI, year, source) and toggles the choropleth.
5. **Seed path:** `db/load_worldpop.js` — CLI that runs the choropleth op for all Kericho
   subcounties and writes the cache (`PW_B64=… node db/load_worldpop.js`), so the map works
   without waiting for the first browser request.

### Status — built 2026-08-03
- `api/worldpop.js`: `probe` / `unit` (id | name | lat/lng) / `choropleth` / `refresh` ops; WOPR
  submit + `/v1/tasks` poll; posterior samples → mean + 95% CI; UPSERT into `population_stats`
  (90-day freshness); cold units return `{ pending, taskid }` and resume via `?taskid=`.
- VIA tool `get_population` (client + server + `executeVIA`, sync-checked, 39 tools) → renders a
  `population` widget and drives `loadPopulationLayer` / `togglePopulationLayer` on the map.
- Density choropleth layer in `SpatialView3D` (re-added on every `style.load`).
- `api/spatial.js` `school_attachment_area` now falls back ward → subcounty for population.
- `db/load_worldpop.js` seed CLI (reuses the API's submit/poll helpers).
- Worker routes wired (`/api/worldpop` + previously-missing `/api/spatial`, `/api/mapillary*`).
- ⚠️ WorldPop's queue was observed stalled 2026-08-03 — the API is cache-first and returns
  `pending` gracefully; run `db/load_worldpop.js` when the queue recovers to seed all subcounties.

### Acceptance
- [x] `population_stats` caching (mean + CI), pending/resume flow (smoke-tested against a mock)
- [x] Choropleth FeatureCollection with density per subcounty + VIA tool + widget + map layer
- [x] `school_attachment_area` returns a population estimate (ward → subcounty fallback)
- [ ] Live WorldPop values once the task queue processes (submit verified: returns `taskid`)

---

## 4. Phase 3 — Google Open Buildings footprints

**Goal:** building footprints near schools (area estimates) to power `school_land_area`
(already implemented in `api/spatial.js`, reads `building_footprints`).

### Data access (no key)
Google Open Buildings v3 is hosted on **Source Cooperative**:
- Root: `https://source.coop/google-vs-google/open-buildings`
- Global vector tiles (PMTiles): `…/v3/geo/PMTiles/buildings_v3_global_compressed.pmtiles`
  (very large; use the **pmtiles JS library + Mapbox GL `addProtocol`** to fetch only the
  tiles under the viewport — recommended client path)
- GeoParquet per region: `…/v3/geo/parquet/buildings_v3_<region>.parquet` (Africa included)
- Schema: `latitude`, `longitude`, `area_in_meters`, `confidence`, `geometry` (Polygon), `region`
- Mirror: registry.opendata.aws lists "Google Open Buildings" (confirm current URL at build time)

### What to build
1. **`db/load_buildings.js`** (offline, recommended for Kericho scale):
   - Stream/range-query the **Africa parquet** (or PMTiles) once, clip to Kericho bbox,
     keep footprints within **150 m of any school** (matching the `school_land_area` radius),
     write `building_footprints` (`school_id` where attributable, `area_m2`, `geojson`).
   - If only the PMTiles route is viable in CI: use `pmtiles` CLI/Node to extract the Kericho
     bbox tiles and decode (MVT→GeoJSON) — larger build effort, avoid unless needed.
2. **`api/buildings.js`** (optional, live tiles): proxy `addProtocol` requests to Source
   Cooperative with a bounded cache — only if the offline loader is insufficient.
3. **Map + VIA:** footprints as a thin outline layer near schools; VIA `school_land_area` already
   exists — extend its output with a building-count summary + tiny GeoJSON for display.

### Acceptance
- [ ] `building_footprints` populated for Kericho schools; `school_land_area` returns hectares
- [ ] Footprints render as an overlay toggle

---

## 5. Phase 4 — CelesTrak / Space-Track satellite tracking (globe)

**Goal:** live satellite positions + orbit trails on the **3D globe view** (float widget shows
passes over Kericho); used with the EUMETSAT weather layer per the original request.

### APIs — CelesTrak verified 2026-08-03 (keyless)
- **TLEs (JSON):** `https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=json`
  (groups: `stations`, `active`, `weather`, `resource`, `science`, `gps-ops`, `iridium`…)
  — verified live; returns `{OBJECT_NAME, OBJECT_ID, EPOCH, MEAN_MOTION, ECCENTRICITY, INCLINATION, …}`
- **Catalog:** `https://celestrak.org/NORAD/elements/satcat.json` (documented; 404'd from this
  network on 2026-08-03 — verify at build time; the `gp.php?GROUP=…` route is the reliable one)
- **Propagation (browser):** `satellite.js` (npm `satellite`, UMD build) — `twoline2satrec()`,
  `propagate(satrec, date)`, `eciToGeodetic()` → lat/lng/alt for map markers. No key, no server needed.
- **Space-Track** (fallback for full catalog/class queries, **free account required**):
  `POST https://www.space-track.org/auth/login` (identity=…&password=…) → cookie session, then
  `GET https://www.space-track.org/basicspacedata/query/class/tle_latest/…`
- Also keyless and useful: **Space Weather** (drag index for decay estimates):
  `https://celestrak.org/SpaceData/SW-All.txt`

### What to build
1. **`api/satellites.js`** (GET): fetches `gp.php?GROUP=…` with a ~1 h server cache, filters to
   the constellation of interest (ISS, Sentinel-2A/B, Landsat 8/9, NOAA, GOES), returns TLE JSON.
2. **Client:** `satellite.js` loaded on the dashboard; in **globe view**, a "SAT" toggle adds:
   - moving point markers (`position: absolute` → lat/lng every ~1 s, from `propagate`)
   - the current ground track polyline (`draw_line`-style) 
   - a float widget listing the next **overhead pass over Kericho** (alt > 10°, min/max elevation)
3. **VIA tool:** `track_satellites` (`name` or default ISS/Sentinel-2) — enables the layer, returns
   the next 3 passes over a school/point.
4. **Space-Track:** implement as a drop-in fallback behind an env flag (`SPACETRACK_USER/PASS`)
   — do **not** ship creds in the client; server-side only.

### Acceptance
- [ ] ISS + Sentinel-2 markers move across the globe; ground tracks render
- [ ] "Next pass over Kericho High" is computable and correct to ±2 min
- [ ] No API key in the browser

---

## 6. Phase 5 — Sentinel-2 time slider (Copernicus Data Space)

**Goal:** true-colour Sentinel-2 L2A imagery of Kericho **over time** with a floating date
slider to compare two dates — new construction, deforestation, flooding, school expansion.

### APIs — exact endpoints (account required; verify reachability from the deploy network)
- **Auth (OAuth2 client-credentials):**
  `POST https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token`
  body: `grant_type=client_credentials&client_id=…&client_secret=…` → `access_token` (~5–10 min TTL).
  Get client id/secret from the free CDSE dashboard (Docs & APIs → OAuth Clients).
- **Scene discovery (STAC):** `POST https://stac.dataspace.copernicus.eu/api/v1/search`
  - body: `{ "collections": ["sentinel-2-l2a"], "bbox": [35.0,-0.7,35.7,0.05], "datetime": "2023-01-01T00:00:00Z/2026-12-31T23:59:59Z", "limit": 50, "sortby": [{"field":"properties.datetime","direction":"desc"}] }`
  - → features with `properties.datetime`, `eo:cloud_cover`, asset `scl` (scene classification).
  - ⚠️ 2026-08-03 probe from this network: `stac.dataspace.copernicus.eu` returned **404** (likely
    geo-restriction or moved base). Verify from the Vercel deploy network; documented base is
    `https://stac.dataspace.copernicus.eu/api/v1`.
- **Imagery (WMTS true colour, tokenized):**
  `https://sh.dataspace.copernicus.eu/ogc/wmts/{instanceId}?SERVICE=WMTS&REQUEST=GetTile&LAYER=S2L2A-TrueColor&…`
  — get the **instance ID** from the CDSE dashboard (the "Sentinel Hub" config). Layer names:
  `S2L2A-TrueColor`, `S2L2A-NDVI`, `S2L2A-FalseColorInfrared`; default matrix set is Web Mercator.
- **Fallback (no account):** Esri World Imagery (already in the Mapbox aerial view) — no time slider.

### What to build
1. **`api/satellite.js`** (GET, server-side only — never expose the token):
   - `?op=scenes&bbox=…&start=…&end=…&max_cloud=40` → STAC search, dedupe by date, return
     `[{ date, cloudCover, tileUrl }]` where tileUrl is a **signed, expiring** WMTS tile URL
     (or a proxy URL).
   - `?op=proxytile` → server fetch of a WMTS tile and stream back (keeps token server-side;
     also sidesteps CORS).
   - Token cache: refresh when near expiry; cache scene lists ~6 h (orbits are fixed).
2. **UI:** floating **time slider** in the dashboard: pick date A and date B (buttons "◀ ▶" over
   the scene list), toggle A/B, opacity blend; a small "compare" widget (dates, cloud cover, Δ).
3. **VIA tool:** `list_satellite_scenes` (area/date range) → returns scene dates; VIA can
   describe change between two scenes using the tiles the UI already shows (VIA never ingests
   pixels — it interprets the user-visible comparison).

### Acceptance
- [ ] Slider shows ≥6 cloud-clean scenes of Kericho (2022→today)
- [ ] A/B comparison renders with opacity blend; dates labelled
- [ ] No Copernicus token in client JS or git history

---

## 7. Phase 6 — EUMETSAT weather overlays

**Goal:** MSG/MTG weather imagery (IR 10.8, water vapour 6.2/7.3, dust RGB, convection, natural
colour) as map overlays — on the globe view the float widgets show these alongside satellite
tracking; an optional **animation loop** replays the last few slots.

### API — verified 2026-08-03, **keyless public layers**
- **WMS:** `https://view.eumetsat.int/geoserver/wms?SERVICE=WMS&REQUEST=GetCapabilities` — **HTTP 200, no key**,
  255 layers. Verified layer names:
  - IR 10.8: `msg_fes:ir108`, `msg_iodc:ir108`, `mtg_fd:ir105_hrfi`
  - Water vapour: `msg_h60b_h63` (WV 6.2/7.3)
  - Dust RGB: `msg_fes:rgb_dust`, `msg_iodc:rgb_dust`, `mtg_fd:rgb_dust`
  - Convection / airmass / ash: `msg_fes:rgb_convection`, `msg_fes:rgb_airmass`, `msg_fes:rgb_ash`
  - Fire: `msg_fes:fire`, `mtg_fd:frp` · Cloud top height: `msg_fes:cth` · Cloud mask: `msg_fes:clm`
  - Snow/fog: `eps:m01_rgb_natural_fog` · Sentinel-3 OLCI daily RGB: `copernicus:daily_sentinel3ab_olci_l1_rgb_fulres`
- **GetMap example:** `…/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=msg_iodc:ir108&CRS=EPSG:3857&BBOX=…&WIDTH=512&HEIGHT=512&FORMAT=image/png`
- **Time dimension / animation:** WMS layers expose `TIME`; EUMETView also has a **WMTS** at
  `https://view.eumetsat.int/geoserver/gwc/service/wmts` (GetCapabilities returned 400 on 2026-08-03 —
  try `VERSION=1.0.0&TILEMATRIXSET=…`; the WMS route is the verified one).
- **EUMETSAT Data Store** (for archived/download products — free account + API key):
  `https://data.eumetsat.int/api/…` — only needed if we ever want full-resolution archives;
  **not required** for the overlay feature.
- ⚠️ Layer availability is a rolling window (recent hours/days). For a *static-looking* overlay
  on demand this is fine; note "imagery is the latest available slots" in the UI.

### What to build
1. **`api/weather.js`** (GET, role-gated; server-side fetch keeps it CORS-free):
   - `?op=layers` → cached list of {name, label} for the chosen set (IR/WV/dust/convection/CLM)
   - `?op=tile&layer=msg_iodc:ir108&z=…&x=…&y=…` → server fetches the matching EUMETView
     GetMap tile (or WMTS) and streams it, with a ~10 min cache
   - `?op=times&layer=…` → available TIME slots for the animation loop
2. **Map:** raster overlay (`type: 'raster'`, `addSource` with `tiles` pointing at the proxy,
   `visibility` toggled by the weather switch); in **globe view**, bind the float widget to
   show active weather layer + latest slot time + (Phase 4) next satellite pass.
3. **Animation:** replay last 8–12 slots at ~1 s/frame from `?op=tile&time=…`.
4. **VIA tool:** `set_weather_layer` (`layer` in ir/wv/dust/convection/natural/fire, `animate`
   bool) — orchestrates the proxy + overlay toggle; never sends tiles into the prompt.

### Acceptance
- [ ] IR + dust + WV overlays render over Kericho with correct geography (test against coastlines)
- [ ] Animation loop runs from cached slots
- [ ] Works in globe and 2D views

---

## 8. Phase 7 — Cross-cutting: VIA orchestration + credentials

- **VIA tools to add (each in 3 places + `check-via-tools`):**
  `toggle_layer`, `get_layer_summary`, `get_population`, `track_satellites`,
  `list_satellite_scenes`, `set_weather_layer`. All thin: call `api/*`, show a widget,
  toggle a map layer. **No raw payloads in prompts** (token budget).
- **`api_keys` scopes already reserved** — map each phase to its scope when wiring keys:
  `boundaries:read` (HDX), `demographics:read` (WorldPop), `buildings:read` (Open Buildings),
  `satellite:read` (Copernicus + CelesTrak), `weather:read` (EUMETSAT).
- **Env vars (Vercel):** `COP_OAUTH_ID`, `COP_OAUTH_SECRET`, `COP_INSTANCE_ID` (Phase 5),
  `SPACETRACK_USER`, `SPACETRACK_PASS` (optional Phase 4 fallback). Never ship in the client.
- **Tokens/cost discipline:** server-side token caching (OAuth TTL), STAC scene cache 6 h,
  WorldPop cache 90 d, weather tile cache 10 min; keep VIA tool descriptions short and
  stateless so they don't inflate every request.

---

## 9. Credentials matrix

| Data | Endpoint | Key needed? | How to get | Notes |
|------|----------|-------------|------------|-------|
| HDX (all layers) | `data.humdata.org/api/3/action/…` | **no** | — | package_show for `cod-ab-ken`, `hotosm_ken_health_facilities`, `hotosm_ken_waterways`, `hotosm_ken_roads`, `grid3-ken-settlement-extents-v3-0` |
| WorldPop (WOPR) | `api.worldpop.org/v1/wopr/polytotal` + `/v1/tasks/{id}` | **no** | — | async; poll `data.total` posterior samples; ~1k req/day |
| Google Open Buildings | `source.coop/google-vs-google/open-buildings` | **no** | — | PMTiles/GeoParquet; `area_in_meters`, `confidence` |
| CelesTrak | `celestrak.org/NORAD/elements/gp.php` | **no** | — | verified; `satellite.js` for SGP4 in browser |
| Space-Track (fallback) | `www.space-track.org` | free account | space-track.org signup | login cookie session; server-side only |
| Copernicus S2 | `identity.dataspace.copernicus.eu` / `stac.dataspace…` / `sh.dataspace…` | **free account** (OAuth client) | copernicus.eu signup → OAuth client + instance ID | STAC base 404'd from this network 2026-08-03 — verify from deploy network |
| EUMETSAT (overlays) | `view.eumetsat.int/geoserver/wms` | **no** (public layers) | — | verified; 255 layers keyless |
| EUMETSAT Data Store (archive) | `data.eumetsat.int` | free account + key | eumetsat.int signup | only for archives, not required |

---

## 10. Risks & fallbacks

1. **WorldPop task queue can stall** (observed 2026-08-03 on the legacy service). Mitigations:
   bounded poll + client re-poll, in-flight dedup, and the offline GeoTIFF loader as the final fallback.
2. **Copernicus STAC base geo-restricted/relocated** (404 from this network). Mitigation: verify
   from Vercel; if unreachable, swap to Sentinel Hub's public `sh.dataspace.copernicus.eu` WMTS
   with the account's instance ID, or document Esri World Imagery as the no-account fallback.
3. **GPKG downloads are huge** (roads 217 MB, GRID3 356 MB). Mitigation: they are opt-in flags;
   the four core layers are all GeoJSON zips.
4. **Rolling weather windows**: EUMETSAT public layers show recent slots only — UI labels the time;
   no long-term archive without the Data Store key.
5. **MVT decoding for Open Buildings** is the heaviest client piece; the offline
   GeoParquet→`building_footprints` loader avoids it for the school-land use case.

---

## 11. Suggested build order rationale

1. **Phase 1 (HDX on map)** — completes already-built work; unblocks every other phase's
   geography (boundaries are the choropleth/heatmap base). Small, no keys.
2. **Phase 2 (WorldPop)** — keyless and the flow is verified; makes `school_attachment_area` real.
3. **Phase 3 (Buildings)** — keyless; completes `school_land_area`.
4. **Phase 4 (Satellites)** — keyless; delivers the "globe comes alive" moment cheaply.
5. **Phase 6 (Weather)** — keyless and verified; pairs with Phase 4 in globe view.
6. **Phase 5 (Sentinel-2 slider)** — the only account-gated build; do it after the keyless
   stack is proven, since it carries the most integration risk (OAuth + STAC + WMTS).

*Phase 7 is folded into each phase (add tools + keys as you go), with a final sweep at the end.*
