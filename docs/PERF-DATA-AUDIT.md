# KEDIS — Performance, Data Accuracy & Visualization Audit

**Date:** 2026-08-02 · **Auditor:** Emma (KEDIS codebase review)
**Scope:** index.html / dashboard.html / app.js / components/SpatialView*.js / db/generate_real_seed.js / api/seed-real-data.js / api/schools.js / sw.js

---

## 1. Why the app is heavy (CPU crash sources)

### 1.1 In-browser Babel transform on every load — the #1 CPU killer
- `index.html` / `dashboard.html` load **`@babel/standalone@7` (~2.1 MB)** from unpkg.
- All React components (`SpatialView3D.js` 561 lines, `VIA.js`, `app.js`) are served as raw JSX text and **transformed + `new Function()`-eval'd in the browser at runtime** (`components/SpatialView.js` → `Babel.transform(...).code`).
- That means: every page load = download 2 MB Babel + parse/transform ~1,500 lines of JSX on the main thread. On a low-end phone this is seconds of 100% CPU — exactly the "crash while displaying/running" symptom.
- **Fix:** pre-build the front-end once with esbuild/vite (no runtime Babel). Output plain JS. This alone removes most of the load-time CPU spike.

### 1.2 Two map libraries loaded
- Main app uses **MapLibre GL 5.6** (loaded at runtime from unpkg, 20 s timeout, jsDelivr fallback).
- Service worker also **precaches Leaflet + Leaflet.markercluster** (`sw.js` lines 15–21) which the main app never uses (leftover from an earlier version). Dead weight in cache install + extra network.
- **Fix:** drop Leaflet from SW precache; keep MapLibre but bundle it instead of CDN-at-runtime.

### 1.3 Full dataset pushed on every request
- `/api/schools` returns **853 KB JSON**: 1,608 schools + 4,824 facilities + 1,608 capacity rows.
- The map only needs `id, name, lat, lng, health, score, constituency, phase` (~180–200 KB).
- VIA re-fetches `/api/schools` on every command that searches schools (components/VIA.js).
- **Fix:** add a light `/api/schools/map` endpoint (or `?fields=map` / `?view=map`); keep the full payload only where the full record is actually opened.

### 1.4 3D rendering is on by default
- `kedis-columns` = **fill-extrusion 3D columns for all 1,608 schools** at minzoom 11 (mobile 11.5).
- **Terrain DEM is ON by default** (`internalTerrain = true`), pitch 58° — raster-dem terrarium tiles + terrain shader run constantly.
- Globe / aerial modes exist and are cheap to *offer*, but the default state should be the lightest one.
- A low-power profile exists (mobile / ≤4 cores / reduced-motion → lower opacity, no fade), but terrain + 3D columns are still on.
- **Fix:** default to 2D pins + clusters; make 3D columns and terrain **opt-in**; on low-power devices disable terrain entirely and raise the 3D minzoom or skip columns.

### 1.5 81 coordinate clusters with 3–5 schools stacked on the exact same point
- e.g. `-0.4920, 35.1620` has **5 schools**, `-0.6333, 35.1368` has 4 (CHEPLANGET cluster).
- These are geocoder centroids, not real positions. Overlapping pins also cost fill-rate when unclustered.
- **Fix:** re-geocode or offset these; at minimum de-dup visually.

---

## 2. Why schools look misplaced (data accuracy)

### 2.1 Constituency bounds are wrong — 60% of schools fall outside their own constituency
- Measured: **962 / 1,608 (60%)** of schools sit outside their assigned constituency's drawn `bounds` box.
- The bounds in `db/generate_real_seed.js` are rough hand-drawn rectangles, e.g.:
  - `belgut` box is `[-0.35…-0.25, 35.13…35.27]`, but real Belgut schools (KABIANGA HIGH at `-0.4395, 35.133`) are *assigned* `belgut` by the census yet render **outside** the polygon.
- So the choropleth + boundary lines on the map are drawn in the wrong places relative to the schools → "schools aren't where they're supposed to be."
- **Fix:** replace hand-drawn boxes with **real constituency polygons** (IEBC / OSM boundaries, or a proper GeoJSON). Assign schools by point-in-polygon against the real polygons.

### 2.2 The Kericho county box is too small — 68 schools flagged outside it
- Broad box is `lat [-0.62…0.05], lng [34.95…35.68]`, but legitimate southern Bureti schools (BUTIIK `-0.653, 35.101`) fall outside.
- **Fix:** widen the county polygon to the real Kericho boundary (Bureti extends past -0.65).

### 2.3 All metrics are synthetic
- `health`, `score`, `facilities`, `capacity` are generated with a **seeded PRNG** (`mulberry32`) — deterministic placeholders, not real data.
- The UI presents them as if real. **Fix (honesty + accuracy):**
  - Label them "estimated / placeholder" in the UI, or
  - Wire real data (enrolment, KCSE results, inspection records) where available, and only then color-code by real health.
- The generator itself is well-built (source map, vintage metadata, dedupe) — the *inputs* are the problem, not the pipeline.

### 2.4 Census data is from 2010
- Base is the Kenya MOE 2010 census (HDX) — 16 years old. Merged newer sources exist (MOE 2016 / OSM 2026, 14 merged schools).
- **Fix:** refresh from newer sources via `db/refresh_census.sh` and verify with `db/verify_seed.js` (already exists — run it and fix the failures).

### 2.5 Normalization may over-merge distinct schools
- `normName` strips GIRLS/BOYS/DAY/BOARDING/SEC/ACADEMY etc. — "KABIANGA HIGH" vs "KABIANGA PRI" survive (different base names), but e.g. "LITEIN BOYS HIGH" vs "LITEIN GIRLS HIGH" would collide if both existed.
- **Fix:** keep gender/boarding tokens in the dedupe key; only strip phase suffixes.

---

## 3. Look & visualization gaps

- **Constituency choropleth is broken by 2.1** — it's colored by avg score but drawn on wrong boxes. Fix the polygons first; the choropleth becomes meaningful.
- Clusters exist but have **no popup/hover** showing the count breakdown (cluster → zoom works; cluster content doesn't).
- No hover tooltip on pins (click → fly-to works; hover shows nothing).
- No **phase filter** (Primary/Secondary/ECDE) or **enrolment-based sizing** — all pins are the same size; only health color differs.
- Labels only appear at z13.5+ (fine, but a "show labels" toggle would help).
- No county outline layer — the map just floats; adding the real Kericho boundary + neighbouring-county context would make it look intentional.
- The dark glass theme itself is good — keep it, polish the map chrome.
- Default camera (z8.8, whole county) is fine; consider fitting to the real county polygon once it exists.

---

## 4. Recommended plan (in order)

### Phase 0 — Quick wins (low risk, big impact)
1. **Remove runtime Babel** → prebuild with esbuild (or Vite). Biggest CPU fix.
2. **Remove Leaflet + markercluster** from SW precache.
3. **Default terrain OFF** on low-power devices; keep 3D columns but raise minzoom / make opt-in.
4. **Trim `/api/schools`** map payload (drop facilities/capacity from the list response; add `?view=map`).
5. **Widen Kericho box** + fix the 68 false "outside county" flags.

### Phase 1 — Data accuracy
6. **Real constituency polygons** (GeoJSON, point-in-polygon assignment) → fixes the 60% misplaced look.
7. **Re-geocode / offset the 81 stacked coordinate clusters.**
8. **Run `db/verify_seed.js` + `db/refresh_census.sh`**, fix failures, commit.
9. **Label synthetic metrics as estimates** in UI; hook real data sources when available.

### Phase 2 — Visualization polish
10. Cluster popups + hover tooltips + phase filter + county outline + fit-to-county default camera.

---

## 5. Numbers at a glance

| Metric | Value |
|---|---|
| Schools in seed | 1,608 (1,594 census 2010 + 14 merged) |
| Full API payload | 853 KB |
| Map-only payload (target) | ~200 KB |
| Schools outside own constituency bounds | 962 (60%) |
| Schools outside Kericho broad box | 68 |
| Stacked-school coordinate clusters (≥3 schools) | 81 |
| Runtime Babel transform | ~2 MB lib + per-load JSX compile |
| Map libs loaded | MapLibre GL 5.6 + Leaflet (unused) |
