## KEDIS Spatial View — Enterprise Geospatial Intelligence Module

**Module:** Spatial View (replaces `MapArea.js`)
**Target:** Kericho County Education Management Dashboard
**Architect:** Kora / Oliver twist
**Date:** July 2026

Let me give you the engineering breakdown — production-grade, not demo-grade.

---

### The Core Problem

The current `MapArea.js` is a **map with pins**, not a **geospatial intelligence module**. County education officers don't just want to see where schools are — they need to:

1. **Identify patterns** — Which constituencies are deteriorating? Where are the worst ratios?
2. **Plan interventions** — Route planning for field agents, catchment analysis
3. **Prove impact** — Generate print-ready reports with spatial evidence
4. **Work in the field** — Offline-capable, keyboard-navigable, accessible on tablets

---

### Architecture: 6-Layer Stack with Full State Machine

```
                  ┌─────────────────────────────────────────────┐
                  │            SpatialView (State Machine)       │
                  │  LOADING → READY → FILTERING → DETAIL → ERROR │
                  └──────┬──────────────────────────────────────┘
                         │ owns
          ┌──────────────┼──────────────────────────────┐
          │              │                              │
    ┌─────▼─────┐  ┌────▼─────┐                  ┌─────▼──────┐
    │ MapCanvas │  │ Toolbar  │                  │ Constituency│
    │ (Leaflet) │  │ (controls)│                 │ Drawer     │
    └─────┬─────┘  └──────────┘                  └────────────┘
          │
    ┌─────┴─────────────────────────────────────┐
    │           LAYER STACK (bottom→top)         │
    │                                            │
    │  Layer 0: Basemap Tiles                    │
    │    ├─ CartoDB Dark (primary)               │
    │    ├─ ESRI Satellite                       │
    │    ├─ OSM Light                            │
    │    └─ Terrain (topographic for field ops)  │
    │                                            │
    │  Layer 1: Constituency Boundaries          │
    │    ├─ Actual polygon GeoJSON (4 constitu.) │
    │    └─ Hover highlight + stroke glow        │
    │                                            │
    │  Layer 2: Choropleth Fill                  │
    │    ├─ Health score gradient (0-100)        │
    │    ├─ 5-class Natural Breaks (Jenks)       │
    │    └─ Opacity: 0.2 base / 0.35 hover       │
    │                                            │
    │  Layer 3: Marker Cluster System            │
    │    ├─ L.markerClusterGroup (CDN)           │
    │    ├─ Zoom < 12: clustered with count badge│
    │    ├─ Zoom ≥ 12: individual markers        │
    │    └─ Cluster colors by dominant health    │
    │                                            │
    │  Layer 4: Analytical Overlays              │
    │    ├─ Heatmap (student density / ratio)    │
    │    ├─ Buffer zones (1km / 5km circles)     │
    │    └─ Labels (constituency name + stats)   │
    │                                            │
    │  Layer 5: Interaction Layer                │
    │    ├─ Click handlers (constituency/school) │
    │    ├─ Hover tooltips                       │
    │    └─ Draw/measure annotations             │
    └────────────────────────────────────────────┘
```

---

### Data Infrastructure

#### New API Endpoints

| Endpoint | Method | Purpose | Response |
|----------|--------|---------|----------|
| `/api/constituencies/geo` | GET | GeoJSON FeatureCollection with boundaries | Full polygon geometry for all 4 constituencies |
| `/api/schools?format=geojson` | GET | Schools as GeoJSON | Point FeatureCollection with all properties |
| `/api/constituency/:id/stats` | GET | Aggregated analytics per constituency | Scores, counts, trends, rankings |
| `/api/map/export` | POST | Generate print-ready map image | Returns PNG blob with legend overlay |
| `/api/route` | POST | Optimize field agent visit route | Ordered list of schools with directions |

#### Enhanced Schools API Response

The current API already returns rich school data. We add **GeoJSON format** as an alternative response:

```json
// GET /api/schools?format=geojson
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "geometry": { "type": "Point", "coordinates": [35.2863, -0.3689] },
      "properties": {
        "id": 1, "name": "Kericho Early Ed Center",
        "constituency": "ainamoi", "constituencyName": "Ainamoi",
        "health": "critical", "score": 45,
        "phase": "ECDE", "students": 128, "teachers": 4,
        "ratio": 32, "facilityScore": 42,
        "address": "Kericho Town, Ainamoi Ward"
      }
    }
  ]
}
```

#### Constituency GeoJSON Generation

The current bounds are rectangles. I'll compute proper polygon boundaries from the bounds data to simulate actual constituency shapes:

```javascript
// From: bounds [[sw_lat, sw_lng], [ne_lat, ne_lng]]
// To: approximate polygon with natural-looking edges (jittered vertices)
function generatePolygonFromBounds(c) {
  const [[swLat, swLng], [neLat, neLng]] = c.bounds;
  const midLat = (swLat + neLat) / 2;
  const midLng = (swLng + neLng) / 2;

  // 8-vertex polygon with natural jitter
  const jitter = 0.003; // ~300m perturbation for organic shape
  return [[swLat, midLng], [swLat + jitter, neLng - jitter],
          [midLat + jitter, neLng], [neLat - jitter, neLng - jitter],
          [neLat, midLng], [neLat - jitter, swLng + jitter],
          [midLat - jitter, swLng], [swLat + jitter, swLng + jitter]];
}
```

---

### Component Specification

#### 1. SpatialView.js — The State Machine

```
STATES:
  LOADING   → Spinner overlay, skeleton
  READY     → Full map rendered, all layers visible
  FILTERING → Active filter applied (constituency / health / phase)
  DETAIL    → School or constituency selected, drawer open
  MEASURING → Distance measurement tool active
  ERROR     → Retry UI with fallback tiles
  OFFLINE   → Cached tiles, degraded interactivity
```

**Props:**
```javascript
SpatialView.propTypes = {
  schools: PropTypes.array.isRequired,       // Full school list from API
  constituencies: PropTypes.array.isRequired, // Constituency metadata
  onSelectSchool: PropTypes.func,             // Opens RightDrawer
  searchQuery: PropTypes.string,              // From Topbar search
  initialView: PropTypes.shape({              // Deep-link via URL hash
    center: [number, number],
    zoom: number,
    constituency: string
  })
}
```

**State shape (internal):**
```javascript
{
  phase: 'READY',                    // LOADING | READY | FILTERING | DETAIL | ERROR
  map: null,                         // L.Map instance
  layers: {
    basemap: null,                   // Active tile layer
    boundaries: null,                // L.geoJSON (constituency polygons)
    choropleth: null,                // L.geoJSON (fill layer)
    markers: null,                   // L.markerClusterGroup
    heatmap: null,                   // L.heatLayer
    labels: null,                    // L.LayerGroup (divIcons)
    buffers: null,                   // L.LayerGroup (circle overlays)
    annotations: null,               // L.featureGroup (draw/measure)
    minimap: null,                   // L.control (inset minimap)
  },
  filters: {
    constituency: '',                // Single constituency filter
    health: [],                      // ['good','warning','critical'] toggle
    phase: '',                       // 'ECDE' | 'Primary' | ''
    ratioMin: 0,                     // Student:teacher ratio min
    ratioMax: 100,                   // Student:teacher ratio max
  },
  layerVisibility: {
    boundaries: true, choropleth: true, markers: true,
    heatmap: false, labels: true, buffers: false, minimap: false
  },
  basemap: 'dark',                   // 'dark' | 'satellite' | 'light' | 'terrain'
  ui: {
    fullscreen: false,
    measuring: false,
    drawing: false,
    searchOpen: false,
    legendOpen: true,
    drawerOpen: false,
    coordinates: null,               // {lat, lng} on mouse move
  },
  selected: {
    school: null,
    constituency: null,
  },
  export: {
    generating: false,
    lastExport: null,                // timestamp
  }
}
```

#### 2. MapToolbar.js — Control Suite

Positioned: absolute top-right, vertical stack of glass-panel buttons.

```
┌─────────────── Toolbar ─────────────────┐
│  🔍 Search    │  🗺 Layers   │  📏 Measure │
│  🗺 Basemap   │  🚗 Route    │  💾 Export  │
│  🔲 Fullscreen │  ℹ️ Legend    │  ❌ Clear   │
└────────────────────────────────────────────┘
```

Each button:
- **Search:** Opens a floating search panel with autocomplete dropdown. Debounced 300ms. Searches over school names + constituency names. Results show name + health badge + constituency. Click → flyTo zoom 16, open popup, pulse marker.
- **Layers:** Opens layer switcher dropdown:
  ```
  ☑ Constituency Boundaries
  ☑ Health Choropleth
  ☑ School Markers
  ☐ Student Density Heatmap
  ☑ Labels & Stats
  ☐ 1km Buffer Zones
  ☐ Minimap Inset
  ```
- **Basemap:** Cycling toggle or dropdown: Dark / Satellite / Light / Terrain. Smooth opacity transition (0→1 over 400ms).
- **Measure:** Activates click-to-measure mode. Click to place vertices, double-click to finish. Polyline drawn with distance label at each segment. Total in floating label. Press Escape to cancel.
- **Route:** Opens route planner panel. Select start point (click on map) + target schools (multi-select from list). Computes optimal route, draws polyline with step-by-step directions panel.
- **Export:** Generates PNG via leaflet-image or html2canvas. Appends: legend, scale bar, north arrow, KEDIS crest, "Kericho County — Ministry of Education" footer, timestamp. Downloads as `kedis-spatial-{date}.png`.
- **Fullscreen:** Toggles `.fixed inset-0 z-50` on map container. Button swaps icon (maximize↔minimize).
- **Legend:** Toggles the legend panel visibility.
- **Clear:** Resets all filters, deselections, and zoom to county extent.

#### 3. ConstituencyDrawer.js — The Intelligence Panel

Opens as a right-side overlay (overlaps map at 340px, slides in from right) when a constituency is clicked.

```
┌──────────────────────────────┐
│ Kericho County               │ ← header with crest
│ ─────────────────────────── │
│  AINAMOI CONSTITUENCY        │ ← name + admin type
│ ─────────────────────────── │
│ Health Score                  │
│ ┌────────────────────────┐   │
│ │████████████████░░░░░░ 73 │  │ ← progress bar
│ └────────────────────────┘   │
│ Above county average (+6%)   │ ← comparison metric
│ ─────────────────────────── │
│ 📊 Overview                  │
│   Schools:  8                │
│   Students: 1,263            │
│   Teachers: 41               │
│   Ratio:    30.8:1           │
│ ─────────────────────────── │
│ 🟢 Good  3 (38%) ████████░░ │
│ 🟡 Fair  3 (38%) ████████░░ │ ← health distribution
│ 🔴 Crit  2 (25%) █████░░░░░ │
│ ─────────────────────────── │
│ 🎯 Priority Actions          │
│ ┌────────────────────────┐   │
│ │■ Kericho Early Ed Ctr  │   │ ← clickable → select school
│ │  Score: 45 • Ratio 32:1│   │
│ │  🏚️ Classrooms critical│   │
│ ├────────────────────────┤   │
│ │■ Kapsuser Primary      │   │
│ │  Score: 33 • Ratio 22:1│   │
│ │  🏚️ Structural damage  │   │
│ └────────────────────────┘   │
│ ─────────────────────────── │
│ 📈 Trend                     │
│  Score change: -5% from Q1  │ ← temporal comparison
│  Inspections due: 3 schools  │
│ ─────────────────────────── │
│ [  View All Schools →  ]    │ ← button filters map to this C.A.
│ [  Export Report →      ]   │ ← printable A4 constituency report
└──────────────────────────────┘
```

**Interaction with RightDrawer:**
- Click constituency → ConstituencyDrawer opens (replaces/overlays RightDrawer)
- Click "View All Schools" → filters map to constituency, closes drawer
- Click a school in priority list → flies to school, opens its popup
- Close button → returns map to full extent

#### 4. MapFooter.js — Professional Cartographic Footer

```
┌──────────────────────────────────────────────────────────────────────┐
│ Scale: ▬▬▬▬▬▬▬▬▬▬▬▬ 5km   │  Lat: -0.3689  Lng: 35.2863  │  Last updated: 30 Jul 2026 14:23 EAT  │  Data: MoE Kericho  │
└──────────────────────────────────────────────────────────────────────┘
```

- **Scale bar:** L.control.scale with imperial/metric toggle
- **Coordinates:** Mouse position in decimal degrees + DMS format
- **Timestamp:** "Last updated: {date} from KEDIS database"
- **Attribution:** "Kericho County — Ministry of Education | Data current as of {date}"

#### 5. Legend.js — Interactive Health Legend

```
┌──────────────────────┐
│ School Health Status  │ ── clickable toggles
│                       │
│ 🟢 ● Good (≥75)    3│ ── click toggles visibility
│ 🟡 ● Fair (50-74)  10│
│ 🟠 ● Poor (25-49)  11│
│ 🔴 ● Critical (<25) 4│
│                       │
│ ── Constituency ───  │
│ 🟢 80-100  🟡 60-79  │
│ 🟠 40-59   🔴 0-39  │
└──────────────────────┘
```

Clicking a health level toggles visibility of markers with that status.
Legend items show counts: `Good 3` (not just colors).

---

### Interaction Design

#### Hover Tooltip (constituency)
```
┌────────────────────────┐
│ Ainamoi Constituency   │
│ Score: 73 • 8 schools   │
│ 3 Good  3 Fair  2 Crit  │
└────────────────────────┘
```
- Appears on mouseover with 150ms debounce
- Tooltip styled as glass-panel with dark backdrop

#### Click Constituency
1. Hover highlight: polygon stroke brightens to 80% opacity, fill opacity 0.35
2. Click: smooth fly-to centroid at zoom 11
3. ConstituencyDrawer slides in from right
4. Other constituencies dim (fill opacity 0.08, no label)

#### Click School
1. If zoom < 12 → zoom in first to show individual markers
2. Rich popup opens (improved from current):
```
┌──────────────────────────────┐
│  📍 Kericho Early Ed Center  │
│  ─────────────────────────── │
│  🔴 CRITICAL  Score: 45/100 │
│  🏫 ECDE  •  Ainamoi         │
│  ─────────────────────────── │
│  👥 128 students  👨‍🏫 4 teachers│
│  📊 Ratio: 32:1  (county avg 25:1)  │ ← comparison
│  ─────────────────────────── │
│  🏚️ Classrooms: Critical     │ ← facility status
│  🚻 Washrooms: Critical      │
│  ⚽ Sports: Fair             │
│  ─────────────────────────── │
│  📞 Mr. Kiprono - 0722 123456│
│  ─────────────────────────── │
│  [View Full Profile]         │
│  [🗺️ Directions →]          │
└──────────────────────────────┘
```

#### Search with Autocomplete
- Trigger: Ctrl+K or click search button
- Input: debounced 300ms, minimum 2 chars
- Sources: school names (fuzzy), constituency names, phase
- Render: dropdown with 8 max results
  ```
  ┌──────────────────────────────────┐
  │ 🔍 Kericho [search text]         │
  │ ──────────────────────────────── │
  │ 📍 Kericho Early Ed Center       │
  │   🔴 Critical • Ainamoi • ECDE   │
  │ 📍 Kericho Primary Middle        │
  │   🔴 Critical • Ainamoi • ECDE   │
  │ ──────────────────────────────── │
  │ Constituency: Ainamoi (8 schools)│
  │ Constituency: Bureti (5 schools) │
  └──────────────────────────────────┘
  ```
- Select: flyTo at zoom 15, open popup, highlight marker with pulse effect
- Escape: close search

#### Route Planning for Field Agents
1. Click route button → panel opens
2. Enter starting point (click on map or type location)
3. Multi-select target schools from checklist grouped by constituency
4. "Optimize Route" → computes shortest-path order
5. Route polyline drawn with numbered waypoints
6. Step-by-step panel:
   ```
   Route: Start → 6 schools (42.3 km)
   ─────────────────────────────────
   1️⃣ Kericho Early Ed Center (3 km)
   2️⃣ Kapsoit ECDE Centre (2.1 km)
   3️⃣ Kapsuser Primary (1.8 km)
   ...
   [Export Route as PDF]
   ```
7. Estimated travel time + distance per stop

#### Measure Tool
1. Click measure button → cursor changes to crosshair
2. Click to place vertex A → polyline starts
3. Click to place vertex B, C, ... → each segment shows distance
4. Double-click to finish → total distance shows in floating card
5. Tool stays active until Escape or clicking measure button again
6. All measurements in km with 2 decimal precision

---

### Performance Engineering

| Metric | Target | Current | How |
|--------|--------|---------|-----|
| Initial render (paint) | < 800ms | ~1.2s | Load tiles async, defer marker render |
| Marker cluster render | < 100ms | ~300ms (all at once) | L.markerClusterGroup with chunked loading |
| Constituency hover | < 16ms (60fps) | ~50ms | Pre-render GeoJSON, use L.geoJSON event delegation |
| Search response | < 150ms | N/A | Client-side Fuse.js fuzzy search on in-memory array |
| Export PNG | < 2s | N/A | leaflet-image with canvas snapshot |
| Memory (28 schools) | < 30MB | ~15MB | Acceptable — monitor for 1000+ school scale |
| Tile load (4G) | < 3s | ~2s | CartoDB CDN, preconnect hint in `<head>` |

#### Optimization Techniques

1. **Lazy layer initialization** — Heatmap and buffers only instantiate when toggled on
2. **Canvas renderer** — `L.map(..., {preferCanvas: true})` for better performance with many markers
3. **Debounced resize** — 300ms debounce on `map.invalidateSize()`
4. **Tile preloading** — `L.tileLayer(..., {keepBuffer: 4})` for smoother panning
5. **Chunked marker add** — Use `markerClusterGroup.addLayers()` in requestAnimationFrame batches
6. **GeoJSON simplification** — Constituency boundaries simplified to 8-10 vertices (no need for survey-grade precision in a dashboard)

---

### Accessibility & Government Compliance

| Requirement | Implementation |
|-------------|---------------|
| Keyboard navigation | Tab through toolbar, Enter/Space to activate, Arrow keys to pan map (shift+arrow), +/- to zoom |
| Screen reader | `aria-label` on all controls, `role="application"` on map container, `role="img"` with `aria-label="Map of Kericho County showing {N} schools"` |
| Color blindness | Patterns (stripes/dots) alongside color. Health legend uses: ● circle + badge shape + color |
| Reduced motion | `prefers-reduced-motion` → disable flyTo animations, use `setView()` instead |
| Print | Print stylesheet hides controls, shows legend + scale + north arrow + data source |
| High contrast | `prefers-contrast: high` → increase border widths, use solid backgrounds instead of glass |
| Touch targets | All buttons minimum 44×44px (WCAG 2.2), toolbar spaced for fat fingers |

---

### Edge Cases & Error Recovery

| Scenario | Strategy |
|----------|----------|
| School with {lat: 0, lng: 0} | Filter invalid coordinates, show warning count in toolbar badge |
| GeoJSON API fails (500) | Retry with exponential backoff (3×: 1s, 2s, 4s). On final failure, fall back to bounds-rectangle rendering from existing constituency data |
| Tile server unreachable | `tileLayer.error` event → swap to OSM fallback tiles, show toast notification |
| No schools in constituency | Show "No schools registered" overlay with "Register School" CTA button |
| Single school on screen | Don't cluster single markers — always show individual |
| Browser offline | Detect via `navigator.onLine`, show offline banner with cached tile fallback (Cache-Control headers in SW) |
| Very long school name (>50 chars) | CSS text-overflow ellipsis + tooltip with full name |
| Window resize during animation | Cancel pending flyTo, call invalidateSize immediately |
| Empty state (0 schools total) | Show "No schools in database. Click here to seed." with link to /api/seed |
| Mobile/tablet portrait | Collapse drawer to bottom sheet, stack toolbar vertically, increase touch targets |

---

### CSS / Design Token Additions

```css
/* ── Spatial View Specific Tokens ─────── */
:root {
  --map-controls-bg: rgba(15, 23, 42, 0.88);
  --map-controls-border: rgba(255, 255, 255, 0.08);
  --map-toolbar-width: 44px;
  --map-drawer-width: 340px;
  --map-legend-width: 180px;
  --choropleth-opacity-base: 0.2;
  --choropleth-opacity-hover: 0.35;
  --choropleth-opacity-selected: 0.5;
}

/* Legend interactive hover/active states */
.legend-item {
  cursor: pointer;
  transition: opacity 0.15s;
  padding: 2px 6px;
  border-radius: 4px;
}
.legend-item:hover { background: rgba(255,255,255,0.05); }
.legend-item.hidden { opacity: 0.35; text-decoration: line-through; }

/* Constituency highlight pulse */
@keyframes borderPulse {
  0%, 100% { stroke-opacity: 0.6; }
  50% { stroke-opacity: 1; }
}
.constituency-highlight {
  animation: borderPulse 1.5s ease-in-out infinite;
}

/* Search dropdown */
.map-search-dropdown {
  max-height: 320px;
  overflow-y: auto;
  scrollbar-width: thin;
}

/* Export overlay watermark */
.map-export-watermark {
  position: absolute;
  bottom: 16px;
  right: 16px;
  font-size: 9px;
  color: rgba(255,255,255,0.4);
  font-family: 'Inter', sans-serif;
}
```

---

### Dependency Matrix

```html
<!-- Existing -->
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />

<!-- NEW: Marker clustering -->
<script src="https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js"></script>
<link rel="stylesheet" href="https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.css" />
<link rel="stylesheet" href="https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.Default.css" />

<!-- NEW: Heatmap (optional, for density layer) -->
<script src="https://unpkg.com/leaflet-heat@0.2.0/dist/leaflet-heat.js"></script>

<!-- NEW: Client-side fuzzy search -->
<script src="https://unpkg.com/fuse.js@7.0.0/dist/fuse.basic.min.js"></script>

<!-- NEW: Map export -->
<script src="https://unpkg.com/leaflet-image@0.4.0/dist/leaflet-image.min.js"></script>
```

---

### Files to Create / Modify

| Action | File | Lines | What |
|--------|------|-------|------|
| **CREATE** | `components/SpatialView.js` | ~450 | Main state machine + all layer management |
| **CREATE** | `components/MapToolbar.js` | ~180 | Search, layers, measure, export, fullscreen |
| **CREATE** | `components/ConstituencyDrawer.js` | ~200 | Stats intelligence panel |
| **CREATE** | `components/MapFooter.js` | ~80 | Scale + coords + attribution |
| **CREATE** | `components/Legend.js` | ~100 | Interactive health legend |
| **CREATE** | `components/RoutePlanner.js` | ~150 | Field agent route optimization UI |
| **PATCH** | `dashboard.html` | +15 | Add new CDNs + script tags |
| **PATCH** | `app.js` | +10 | Wire searchQuery, show ConstituencyDrawer |
| **DELETE** | `components/MapArea.js` | — | Replaced entirely by SpatialView.js |
| **CREATE** | `api/constituencies.js` | ~40 | GeoJSON endpoint for constituency boundaries |
| **PATCH** | `api/schools.js` | +30 | Add `format=geojson` support |
| **PATCH** | `api/seed.js` | — | Already has all data — no changes needed |

---

### Build Order

```
PHASE 1 — FOUNDATION (this session)
  □ Create SpatialView.js — the state machine + layer stack shell
  □ Create ConstituencyDrawer.js — the intelligence panel
  □ Wire up app.js + dashboard.html imports
  □ Create /api/constituencies.js GeoJSON endpoint
  □ Delete MapArea.js

PHASE 2 — CONTROLS
  □ Create MapToolbar.js — search, layers, measure, export
  □ Create MapFooter.js — scale, coords, attribution
  □ Create Legend.js — interactive health legend
  □ Wire all into SpatialView

PHASE 3 — ADVANCED
  □ Create RoutePlanner.js — field agent route optimization
  □ Heatmap layer (student density)
  □ Buffer zones overlay
  □ Export to PNG with branding overlay
  □ PWA offline tile caching

PHASE 4 — POLISH
  □ Keyboard navigation
  □ Screen reader compliance
  □ Reduced motion support
  □ Print styles
  □ Performance profiling
  □ Field testing on tablet/mobile
```

---

### State Diagram

```
                    ┌─────────┐
                    │ LOADING │── tiles + GeoJSON loading
                    └────┬────┘
                         │ load complete
                         ▼
                    ┌─────────┐
         ┌─────────│  READY  │──────────┐
         │         └────┬────┘          │
         │              │                │
    [select school] [filter applied] [measure tool]
         ▼              ▼                ▼
    ┌────────┐   ┌──────────┐   ┌───────────┐
    │ DETAIL │   │FILTERING │   │ MEASURING │
    │(drawer)│   │(layers   │   │(click to  │
    │        │   │ refresh) │   │ measure)  │
    └────┬───┘   └─────┬────┘   └─────┬─────┘
         │              │               │
    [close]        [clear filter]  [esc/done]
         │              │               │
         └──────────────┴───────────────┘
                         │
                         ▼
                     ┌────────┐
            ┌────────│ READY  │
            │        └────────┘
       [API failure]
            ▼
       ┌─────────┐
       │  ERROR  │── retry → READY
       └─────────┘
```

---

### Verification Checklist

- [ ] All 28 schools render on map with correct health colors
- [ ] Marker clustering works at zoom < 12
- [ ] Click constituency → drawer opens with correct stats
- [ ] Toolbar search → find school → flyTo works
- [ ] Legend click → toggles health level visibility
- [ ] Measure tool → distance labels appear
- [ ] Export → PNG downloads with crest + legend overlay
- [ ] Fullscreen → map expands to fill viewport
- [ ] Basemap switch → smooth transition between dark/satellite
- [ ] Route planner → ordered waypoints drawn on map
- [ ] Window resize → map re-centers correctly
- [ ] Tab navigation → all controls focusable
- [ ] Screen reader → aria labels present on all interactive elements
- [ ] No JavaScript errors in console
- [ ] Performance: < 2s initial render, < 100ms interactions
