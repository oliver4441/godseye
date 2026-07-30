# Spatial View Upgrade — KEDIS Geospatial Intelligence Module

## Objective
Transform the current Leaflet map into a multi-layered geospatial intelligence dashboard that Kericho County education officers use for planning, resource allocation, and site assessment.

---

## 1. Architecture Overview

### 1.1 Layer Stack (bottom → top)
| Layer | Source | Purpose |
|-------|--------|---------|
| Basemap | CartoDB Dark (fallback: OSM) | Reference geography |
| Constituency Boundaries | `/api/constituencies` (GeoJSON) | Administrative units |
| School Markers | `/api/schools` | Individual school locations |
| Health Choropleth | Computed from school scores | Per-constituency health visualization |
| Heatmap | Student/teacher density overlay | Resource distribution heat |
| Labels | Dynamic divIcons | Constituency names + counts |
| Controls | React state layer | UI overlays (legend, toolbar, scale) |

### 1.2 State Machine
```
MAP_STATES: {
  LOADING:    'Initial tile + GeoJSON loading'
  READY:      'Full render complete'
  FILTERING:  'Constituency/health filter applied'
  DETAIL:     'School selected, drawer open'
  ERROR:      'Tile/API failure — fallback tiles'
}
```

---

## 2. Component Tree (proposed)

```
SpatialView
├── MapContainer          ← Holds L.Map instance, lifecycle
│   ├── TileLayer         ← Basemap (dark, satellite toggle)
│   ├── BoundaryLayer     ← Constituency GeoJSON polygons
│   ├── ChoroplethLayer   ← Color-coded constituency fill
│   ├── MarkerCluster     ← Clustered school markers
│   ├── HeatmapLayer      ← Student/teacher density
│   └── LabelLayer        ← Dynamic divIcons per constituency
├── MapToolbar            ← Absolute-positioned controls
│   ├── LayerSwitcher     ← Toggle: boundaries/heatmap/labels
│   ├── SearchBox         ← Autocomplete school search + fly-to
│   ├── MeasureTool       ← Distance measurement (click-to-measure)
│   ├── ExportBtn         ← Map as PNG with legend overlay
│   └── FullscreenBtn     ← Toggle fullscreen map
├── MapLegend             ← Health legend + interactive filter
├── MapFooter             ← Scale bar + coords + last-updated
└── ConstituencyDrawer    ← Click constituency → stats panel
```

---

## 3. Implementation Phases

### Phase 1: Data Infrastructure (files marked ✓ = done)
```
api/constituencies.js     │ NEW  ← Serve GeoJSON boundaries from DB
api/schools.geojson       │ NEW  ← GeoJSON endpoint for /api/schools?format=geojson
db/schema.sql             │ PATCH ← Add constituency boundary geometry, photos column
seed.js                  │ PATCH ← Add boundary polygon data for 4 constituencies
```

GeoJSON Schema for constituencies:
```json
{
  "type": "FeatureCollection",
  "features": [{
    "type": "Feature",
    "properties": {
      "id": "ainamoi",
      "name": "Ainamoi",
      "school_count": 8,
      "avg_score": 67.5,
      "good_count": 3,
      "critical_count": 2
    },
    "geometry": {
      "type": "Polygon",
      "coordinates": [[[35.1,-0.3], [35.4,-0.3], [35.4,-0.5], [35.1,-0.5], [35.1,-0.3]]]
    }
  }]
}
```

### Phase 2: SpatialView Component Shell
```
components/SpatialView.js     │ NEW  ← Encapsulates all map logic
components/MapToolbar.js      │ NEW  ← Toolbar sub-component
components/MapLegend.js       │ NEW  ← Interactive legend
components/MapFooter.js       │ NEW  ← Scale, coords, attribution
```

**SpatialView.js state shape:**
```js
{
  map: L.Map | null,
  layers: {
    boundaries: L.geoJSON | null,
    markers: L.markerClusterGroup | null,
    heatmap: L.heatLayer | null,
    labels: L.LayerGroup | null,
  },
  filters: {
    constituency: '',           // active constituency filter
    health: [] as string[],     // ['good', 'warning'] — toggleable
    layerVisibility: {
      boundaries: true,
      heatmap: false,
      labels: true,
    }
  },
  ui: {
    fullscreen: false,
    measuring: false,
    selectedSchool: null,
    selectedConstituency: null,
  }
}
```

### Phase 3: Enhanced Marker System
**Replace current `L.divIcon` markers with `L.markerClusterGroup`:**

- `leaflet.markercluster` CDN loaded in `<head>`
- Markers cluster at zoom < 12, show count badge
- At zoom ≥ 12, markers individual with health-colored circles
- Click cluster → zoom in to show constituent schools
- Marker size proportional to student count (8px–20px radius)

**Popup redesign:**
```
┌─────────────────────────────┐
│  [SCHOOL NAME]          [X] │
│  ● HEALTH — SCORE%          │
│  ─────────────────────────  │
│  🏫 Phase: Primary           │
│  👥 Students: 480            │
│  👨‍🏫 Teachers: 14             │
│  📊 Ratio: 34:1              │
│  📍 Constituency: Ainamoi    │
│  ─────────────────────────  │
│  [View Full Profile →]      │
└─────────────────────────────┘
```

### Phase 4: Constituency Intelligence
**On click → open ConstituencyDrawer (replaces current popup):**
- Constituency name + crest
- School count breakdown (good/fair/critical)
- Average health score
- Student/teacher totals and avg ratio
- List of schools in constituency (clickable → fly-to + select)
- Comparison bar: this constituency vs county average

**Choropleth rendering:**
```js
function getChoroplethColor(avgScore) {
  if (avgScore >= 75) return '#22C55E';      // Good
  if (avgScore >= 50) return '#F59E0B';      // Fair
  if (avgScore >= 25) return '#F97316';      // Poor
  return '#EF4444';                            // Critical
}
// Opacity: 0.15 (base), 0.35 (hover), 0.5 (selected)
```

### Phase 5: Advanced Controls

**✅ Layer Switcher:**
```
┌──────────────────────┐
│  Layer Visibility     │
│  ☑ Constituency Bounds│
│  ☐ Heatmap            │
│  ☑ School Labels      │
│  ☐ Satellite Basemap  │
└──────────────────────┘
```
- Each toggle → show/hide corresponding L.LayerGroup
- Satellite basemap: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}`
- Smooth opacity transition on toggle

**✅ Search with Autocomplete:**
```js
// Debounced 300ms. Search across:
// - school name (fuzzy match)
// - constituency name
// - school phase
// Results dropdown shows 5 max items
// Select → flyTo() at zoom 15, open popup, highlight marker
```

**✅ Measure Tool:**
- Click to start, click to add vertices, double-click to finish
- Polyline with distance label at each vertex
- Total distance in km shown in floating label
- Uses leaflet-geoman or manual L.polyline + L.tooltip

**✅ Export to PNG:**
```js
function exportMapPNG() {
  // 1. Capture map canvas via leaflet-image (or html2canvas)
  // 2. Overlay legend, scale, north arrow, KEDIS logo
  // 3. Add timestamp + "Kericho County — Ministry of Education"
  // 4. Return Blob → download as 'kedis-spatial-export-{date}.png'
}
```

### Phase 6: ConstituencyDrawer (right panel)
```
┌──────────────────────┐
│ Constituency: Ainamoi│
│ 8 schools · Score: 67│
│ ──────────────────── │
│ 🟢 Good:     3 (37%) │
│ 🟡 Fair:     3 (37%) │
│ 🔴 Critical: 2 (25%) │
│ ════════════════════ │
│ Students:   1,850    │
│ Teachers:   52       │
│ Ratio:      35.6:1   │
│ ════════════════════ │
│ Schools in this area: │
│ › Kericho High       │
│ › Kapletundo Primary │
│ ...                  │
│ [View All →]         │
└──────────────────────┘
```

---

## 4. Data Flow

```
┌──────────┐     GET /api/schools?format=geojson     ┌──────────────┐
│  Browser  │ ──────────────────────────────────────→ │  Vercel API  │
│  Spatial  │                                         │  /api/*.js   │
│  View     │ ←────────────────────────────────────── │              │
│           │     GeoJSON FeatureCollection           └──────┬───────┘
│           │                                                │
│  State:   │                                         ┌──────┴───────┐
│  filters  │                                         │  Neon/Postgres│
│  layervis │                                         │  schools tbl  │
│  selected │                                         │  constituency │
└──────────┘                                          └──────────────┘
```

**API additions needed:**
| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/constituencies` | GET | Returns GeoJSON of constituency boundaries |
| `/api/schools?format=geojson` | GET | Returns schools as GeoJSON FeatureCollection |
| `/api/schools/:id` | GET | Single school with full details |
| `/api/stats/constituency/:id` | GET | Aggregated stats per constituency |

---

## 5. Performance Budget

| Metric | Target | Current |
|--------|--------|---------|
| Initial load (tiles + data) | < 2s | ~1.5s |
| Marker render (28 schools) | < 200ms | ~100ms |
| Constituency hover highlight | < 50ms | ~20ms |
| Search response (debounced) | < 300ms | N/A |
| Export PNG generation | < 1s | N/A |
| Memory footprint | < 50MB | ~20MB |

---

## 6. Accessibility & Government Standards

- **Keyboard:** Tab through toolbar, Enter/Space to activate, arrow keys to navigate map
- **Screen reader:** `aria-label` on all controls, `role="application"` on map container
- **Color blindness:** Patterns (stripes/dots) alongside color for health status
- **Print:** Print button strips controls, shows legend + scale bar + data source
- **Reduced motion:** `prefers-reduced-motion` disables fly animations

---

## 7. Dependency Additions

```html
<!-- Current -->
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>

<!-- Additions (CDN, unordered) -->
<script src="https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js"></script>
<link rel="stylesheet" href="https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.css" />
<link rel="stylesheet" href="https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.Default.css" />

<!-- Optional: leaflet-image for export, leaflet-draw for measurements -->
```

---

## 8. Implementation Order

```
Week 1 (this session):
  Day 1:
    □ Create /api/constituencies.js — serve GeoJSON boundaries
    □ Patch seed.js — add actual boundary coordinates
    □ Create SpatialView.js — shell with layer stack
    □ Build ChoroplethLayer — color fill per constituency by avg score
  
  Day 2:
    □ Build MarkerCluster integration
    □ Build SearchBox with autocomplete + flyTo
    □ Build interactive Legend with health toggles
    □ Build MapToolbar (layer switcher, measure, export, fullscreen)
  
  Day 3:
    □ Build ConstituencyDrawer — click constituency → stats panel
    □ Build MapFooter — scale bar, coordinates, timestamp
    □ Wire up keyboard navigation + accessibility
    □ Performance profiling + edge case hardening
  
  Day 4:
    □ QA: filter combinations, edge cases (0 schools, missing coords)
    □ CSS polish + print styles
    □ Deploy to Vercel staging → production
```

---

## 9. Edge Cases & Error Handling

| Scenario | Handling |
|----------|----------|
| School with no lat/lng | Fallback to constituency centroid; show warning icon |
| GeoJSON load fails | Retry (3× backoff), show toast error, use fallback hardcoded bounds |
| 0 schools in constituency | Show "No schools registered" overlay on constituency hover |
| Tile server unreachable | Fallback to OSM tiles automatically |
| Browser Geolocation denied | Silently degrade — no "enable location" prompt |
| Very long school name | Truncate with ellipsis, show full in tooltip |
| Double-click on cluster | Intercept cluster click → zoom in instead of open popup |
| Window resize | L.map.invalidateSize() on resize with debounce |

---

## 10. Files to Create/Modify

| Action | File | Notes |
|--------|------|-------|
| CREATE | `components/SpatialView.js` | Main spatial view component |
| CREATE | `api/constituencies.js` | GeoJSON endpoint |
| PATCH | `seed.js` | Add boundary data |
| PATCH | `dashboard.html` | Add markercluster CSS/JS |
| CREATE | `components/ConstituencyDrawer.js` | Stats card component |
| PATCH | `app.js` | Wire ConstituencyDrawer |
| DELETE | `components/MapArea.js` | Replaced by SpatialView.js |
