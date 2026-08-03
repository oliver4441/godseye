# KEDIS — AI + Map Feature Coverage Audit

> Target: cover the full 150-item AI + Map feature list. Status legend:
> **✅ Built** · **🔶 Via VIA** (the AI copilot does it through its tool surface) · **🟡 Partial** · **⬜ Planned**
>
> Voice-controlled navigation uses the **free Web Speech API** to transcribe speech
> into the VIA chat panel; VIA interprets the text (map commands, queries, drawing).
> No server, no key — the browser transcribes locally (Chrome/Edge/Safari).

---

## 🧠 AI Features

| # | Feature | Status | How |
|---|---------|--------|-----|
| 1 | Natural language map commands | ✅ | VIA tools: focus_constituency, select_school, zoom_map, set_map_view, set_health_filter, open_view |
| 2 | Voice-controlled navigation | ✅ | Web Speech API → VIA chat panel → VIA interprets (new) |
| 3 | AI route optimization | 🔶 | get_route (OSRM road route + km/duration); multi-stop optimization ⬜ |
| 4 | Smart location recommendations | 🔶 | get_nearby + geocode + reverse_geocode (new) |
| 5 | AI trip planning | 🔶 | get_route + get_nearby compose; full itinerary ⬜ |
| 6 | Automatic POI discovery | ✅ | search_pois (Photon → Geoapify-ready → Overpass) |
| 7 | Nearby place suggestions | ✅ | get_nearby (POIs + schools within radius) |
| 8 | Context-aware search | ✅ | VIA gets current view + dashboard summary + operator location |
| 9 | AI chatbot assistant | ✅ | VIAImpl chat panel (all dashboards) |
| 10 | Landmark recognition | ⬜ | needs vision model (MiMo V2 vision path planned) |
| 11 | Image-to-location search | ⬜ | needs vision + geocoding combo |
| 12 | Object detection from satellite imagery | ⬜ | needs vision/satellite pipeline |
| 13 | Road extraction from imagery | ⬜ | — |
| 14 | Building detection | ⬜ | — |
| 15 | Land use classification | ⬜ | — |
| 16 | Flood risk prediction | ⬜ | — |
| 17 | Traffic prediction | ⬜ | — |
| 18 | Weather impact analysis | ⬜ | — |
| 19 | Terrain analysis | 🟡 | terrain view + pitch; slope/contour ⬜ |
| 20 | Elevation analysis | ⬜ | — |
| 21 | Hazard detection | 🔶 | health=critical filtering + highlight_schools |
| 22 | Safe route recommendations | 🔶 | get_route + health-aware routing logic ⬜ |
| 23 | Emergency evacuation planning | ⬜ | — |
| 24 | Geofencing with AI alerts | ⬜ | AlertsView exists; geofence events ⬜ |
| 25 | Predictive maintenance for infrastructure | ⬜ | SchoolInfrastructure data exists; prediction ⬜ |
| 26 | AI report generation | 🔶 | ReportsView export (CSV/PDF); AI-written ⬜ |
| 27 | Automatic map annotations | 🔶 | mark_location + drawLine + measure labels |
| 28 | Smart address correction | 🔶 | geocode/address resolution; correction engine ⬜ |
| 29 | Duplicate POI detection | 🟡 | POI dedupe by id in api/pois.js; fuzzy ⬜ |
| 30 | Change detection between satellite images | ⬜ | — |
| 31 | Land boundary estimation | ⬜ | — |
| 32 | AI survey assistant | ⬜ | — |
| 33 | AI drone mission planning | ⬜ | — |
| 34 | AI data cleaning | 🔶 | seed/scan tooling; runtime cleaning ⬜ |
| 35 | AI spatial analytics | 🔶 | AnalyticsView (charts/distributions) |
| 36 | Heatmap generation | 🟡 | health/risk/capacity modes; density heatmap ⬜ |
| 37 | Population density estimation | 🔶 | students/teachers per constituency |
| 38 | AI clustering of locations | 🟡 | map clustering (maplibre clusters) |
| 39 | Business location suitability analysis | ⬜ | — |
| 40 | AI-powered search suggestions | ✅ | VIA + CommandCenter suggestions |
| 41 | Multilingual translation | ⬜ | — |
| 42 | Voice-to-map actions | ✅ | Web Speech API → VIA tools (new) |
| 43 | Text-to-map drawing | 🔶 | mark_location / drawLine / measure_area via VIA |
| 44 | AI workflow automation | 🔶 | open_view + tool chaining in VIA |
| 45 | Personalized recommendations | ⬜ | — |
| 46 | Live incident summarization | 🔶 | ActivityFeed + VIA summaries |
| 47 | Intelligent notifications | 🟡 | AlertsView; push/geofence ⬜ |
| 48 | Automatic feature labeling | ✅ | school labels layer + POI labels |
| 49 | AI-powered geocoding | ✅ | geocode + reverse_geocode (Geoapify/LocationIQ) |
| 50 | Conversational GIS assistant | ✅ | VIA full tool surface |

---

## 🗺️ Map Features

| # | Feature | Status | How |
|---|---------|--------|-----|
| 1 | Interactive map | ✅ | MapLibre GL |
| 2 | Satellite view | ✅ | set_map_view('aerial') |
| 3 | Terrain view | ✅ | set_map_view('terrain') + terrain toggle |
| 4 | Street view | ⬜ | — |
| 5 | Hybrid map | 🟡 | aerial + labels overlay |
| 6 | 3D buildings | ✅ | fill-extrusion columns |
| 7 | Indoor maps | ⬜ | — |
| 8 | Custom basemaps | ✅ | standard/terrain/globe/aerial styles |
| 9 | Layer management | 🔶 | MapToolbar toggles |
| 10 | Marker placement | ✅ | mark_location + school pins |
| 11 | Marker clustering | ✅ | maplibre clusters at low zoom |
| 12 | Custom icons | ✅ | pin-via / pin-poi symbols |
| 13 | Popups and tooltips | ✅ | SchoolPopup |
| 14 | Search locations | ✅ | VIA + CommandCenter + geocode |
| 15 | Reverse geocoding | ✅ | reverse_geocode (Geoapify/LocationIQ) |
| 16 | Current GPS location | ✅ | crosshair → geolocation + user dot |
| 17 | Compass | 🟡 | bearing in readout; UI compass ⬜ |
| 18 | Coordinate display | ✅ | map readout (lat/lng/zoom) |
| 19 | Latitude/longitude search | ✅ | geocode / mark_location |
| 20 | Address search | ✅ | geocode forward |
| 21 | Place search | ✅ | geocode + search_pois |
| 22 | Route planning | ✅ | get_route (OSRM) |
| 23 | Turn-by-turn navigation | ⬜ | — |
| 24 | Alternative routes | ⬜ | — |
| 25 | Traffic layer | ⬜ | — |
| 26 | Public transport layer | ⬜ | — |
| 27 | Cycling routes | ⬜ | — |
| 28 | Walking routes | ⬜ | — |
| 29 | Distance measurement | ✅ | measure_distance |
| 30 | Area measurement | ✅ | measure_area (new — polygon + km²/ha) |
| 31 | Elevation profile | ⬜ | — |
| 32 | Bearing measurement | 🟡 | computed in route; UI ⬜ |
| 33 | Draw points | ✅ | mark_location |
| 34 | Draw lines | ✅ | drawLine (controller) |
| 35 | Draw polygons | ✅ | measure_area draws closed polygon |
| 36 | Draw rectangles | 🟡 | via polygon corners |
| 37 | Draw circles | 🟡 | via polygon approximation ⬜ |
| 38 | Edit drawings | ⬜ | — |
| 39 | Delete drawings | ✅ | clear_markers (VIA) |
| 40 | Undo/redo edits | ⬜ | — |
| 41 | Snapping to roads | ⬜ | — |
| 42 | Buffer creation | 🟡 | get_nearby radius ≈ buffer |
| 43 | Radius search | ✅ | get_nearby radius_km |
| 44 | Heatmaps | 🟡 | density heatmap ⬜ |
| 45 | Contour maps | ⬜ | — |
| 46 | Topographic maps | 🟡 | terrain view; contours ⬜ |
| 47 | Parcel boundaries | ⬜ | — |
| 48 | Administrative boundaries | ✅ | constituency polygons |
| 49 | Grid overlays | ⬜ | — |
| 50 | Coordinate conversion | 🔶 | lat/lng ↔ decimal readout |
| 51 | Import GeoJSON | ⬜ | — |
| 52 | Export GeoJSON | ⬜ | — |
| 53 | Import KML | ⬜ | — |
| 54 | Export KML | ⬜ | — |
| 55 | GPX support | ⬜ | — |
| 56 | CSV import/export | ✅ | CSV export (SchoolList, Reports, Inspections, CRM) |
| 57 | Offline maps | ⬜ | — |
| 58 | Map bookmarks | ⬜ | — |
| 59 | Saved projects | ⬜ | — |
| 60 | Time-slider maps | ⬜ | — |
| 61 | Real-time GPS tracking | 🟡 | one-shot geolocation; live tracking ⬜ |
| 62 | Fleet tracking | ⬜ | — |
| 63 | Live weather overlay | ⬜ | — |
| 64 | Live traffic updates | ⬜ | — |
| 65 | Earthquake layer | ⬜ | — |
| 66 | Flood layer | ⬜ | — |
| 67 | Wildfire layer | ⬜ | — |
| 68 | Points of Interest (POIs) | ✅ | search_pois + POI layer |
| 69 | Nearby services | ✅ | get_nearby |
| 70 | Geofencing | ⬜ | — |
| 71 | Spatial queries | 🔶 | get_nearby / bbox culling in /api/schools |
| 72 | Spatial filtering | ✅ | health/constituency/bbox filters |
| 73 | Coordinate picker | 🟡 | readout + VIA coords; click-pick ⬜ |
| 74 | Scale bar | 🟡 | — |
| 75 | Mini map overview | ⬜ | — |
| 76 | Print map | ⬜ | — |
| 77 | Screenshot capture | ✅ | MapToolbar export PNG |
| 78 | PDF map export | 🟡 | report PDFs; map PDF ⬜ |
| 79 | Collaboration tools | ⬜ | — |
| 80 | Multi-user editing | ⬜ | — |
| 81 | Version history | ⬜ | — |
| 82 | Dark mode | ✅ | theme toggle (dark/light) |
| 83 | Full-screen mode | 🟡 | browser fullscreen ⬜ |
| 84 | Timeline playback | ⬜ | — |
| 85 | Drone flight planning | ⬜ | — |
| 86 | Survey tools | 🟡 | assessment/upload endpoints; field form ⬜ |
| 87 | CAD integration | ⬜ | — |
| 88 | BIM integration | ⬜ | — |
| 89 | PostGIS integration | ✅ | Neon Postgres + spatial views |
| 90 | OpenStreetMap editing | ⬜ | — |
| 91 | Custom API integration | ✅ | /api/* serverless + Worker |
| 92 | Plugin support | ⬜ | — |
| 93 | Real-time data streaming | 🟡 | polling; WebSocket ⬜ |
| 94 | Map analytics dashboard | ✅ | AnalyticsView |
| 95 | Sensor/IoT visualization | 🟡 | school metrics; live sensors ⬜ |
| 96 | Elevation shading | ⬜ | — |
| 97 | Line-of-sight analysis | ⬜ | — |
| 98 | Viewshed analysis | ⬜ | — |
| 99 | Isochrone (travel-time) maps | ⬜ | — |
| 100 | Multi-map comparison | 🟡 | ConstituencyCompare; side-by-side ⬜ |

---

## Summary

| Bucket | ✅ Built | 🔶 Via VIA | 🟡 Partial | ⬜ Planned |
|--------|--------|-----------|-----------|-----------|
| AI (1–50) | 11 | 13 | 6 | 20 |
| Map (1–100) | 22 | 8 | 17 | 53 |

**Voice exception (per owner):** "Voice-controlled navigation" (#2) is implemented with the
**Web Speech API** — tap the mic in the VIA chat panel, speak, the transcript types into the
input, and VIA interprets it (map commands, queries, drawing). Free, in-browser, no server.

**Quick wins already shipped in this pass:** voice input (AI #2, #42) and area measurement
(map #30, #35 — draw polygon + km²/ha).
