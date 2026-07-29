# KEDIS Management Dashboard — Enhancement Plan

> **For Hermes:** Use subagent-driven-development to implement this plan phase-by-phase.

**Goal:** Turn the KEDIS dashboard from a basic map+list view into a fully functional management control centre with analytics, search, and polished UX.

**Architecture:** All components are vanilla React 18 globals (no imports/exports) via UMD CDN + Babel standalone. No bundler. Components register as global functions and are loaded in dependency order in `dashboard.html`. No tests or type checking exist — this is a static + serverless app.

**Tech Stack:** React 18 (CDN/UMD), Tailwind CSS (CDN + CLI build), Leaflet (map), Chart.js 4 (analytics), Lucide (icons)

---

## Phase 0: Fix Broken Navigation & Icon Classes

### Task 0.1: Verify Lucide icon class names

**Objective:** Confirm the Lucide CSS stylesheet icon class names work in the dashboard context.

The dashboard loads `https://unpkg.com/lucide-static@0.516.0/font/lucide.css` which uses class names like `lucide lucide-globe`, NOT `icon-globe` or `icon-building-2`. Current sidebar uses bare class names like `icon-globe` which won't render.

**Files:**
- Modify: `components/Sidebar.js`

**Changes needed:**
- Replace custom `icon-*` classes with proper Lucide classes: `lucide lucide-globe`, `lucide lucide-building-2`, `lucide lucide-bar-chart-3`, `lucide lucide-users`
- Replace `icon-user` with `lucide lucide-user`
- Replace `icon-menu` in Topbar.js with `lucide lucide-menu`
- Replace `icon-x` in RightDrawer.js with `lucide lucide-x`
- Replace `icon-eye` in RightDrawer.js with `lucide lucide-eye`
- Replace `icon-triangle-alert` in app.js with `lucide lucide-triangle-alert`

### Task 0.2: Add placeholder views for Analytics & HR

**Objective:** Prevent blank page when switching to Analytics or HR tabs.

**Files:**
- Create: `components/AnalyticsView.js`
- Create: `components/HRView.js`
- Modify: `dashboard.html` (add script tags for new components)
- Modify: `app.js` (render AnalyticsView/HRView based on view state)

**AnalyticsView.js** — renders a placeholder card with "Analytics dashboard coming soon. Charts and data visualizations will appear here." and a Chart.js-ready section.

**HRView.js** — renders a placeholder card with "Human Resources module coming soon. Staff management, attendance tracking, and deployment planning will appear here."

**app.js changes:**
```jsx
{view === 'map'
  ? <MapArea schools={schools} constituencies={constituencies} onSelectSchool={s => setSelected(s)} />
  : view === 'schools'
  ? <SchoolList schools={schools} onSelect={s => setSelected(s)} />
  : view === 'analytics'
  ? <AnalyticsView schools={schools} constituencies={constituencies} />
  : <HRView schools={schools} />
}
```

---

## Phase 1: School Directory Search & Filters

### Task 1.1: Add search input to SchoolList

**Objective:** Allow management users to quickly find schools by name.

**Files:**
- Modify: `components/SchoolList.js`

**Implementation:**
Add a `searchQuery` state. Filter `schools` by name (case-insensitive) before rendering. Add a search input at the top:

```jsx
const [searchQuery, setSearchQuery] = React.useState('');

const filtered = schools.filter(s =>
  s.name.toLowerCase().includes(searchQuery.toLowerCase())
);
```

Render an input field:
```jsx
<div className="relative mb-3">
  <div className="lucide lucide-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm"></div>
  <input
    type="text"
    placeholder="Search schools..."
    value={searchQuery}
    onChange={e => setSearchQuery(e.target.value)}
    className="w-full bg-gray-800/50 border border-gray-700/50 rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500/40"
  />
</div>
```

### Task 1.2: Add filter dropdowns (constituency + health)

**Objective:** Filter by constituency and health status.

**Files:**
- Modify: `components/SchoolList.js`

Add `filterConstituency` and `filterHealth` states. Add two select dropdowns next to/below the search input. Chain filters: search text AND constituency AND health.

Extract unique constituencies from schools data. Extract unique health statuses.

Show a "clear filters" button when any filter is active.

---

## Phase 2: Analytics Dashboard (Chart.js)

### Task 2.1: Build AnalyticsView component

**Objective:** Create a working analytics view with Chart.js visualizations.

**Files:**
- Modify: `components/AnalyticsView.js` (replace placeholder)

**Component structure:**
```
AnalyticsView
├── KPI Summary Row (4-5 stat cards)
│   ├── Total Schools
│   ├── Total Students
│   ├── Avg Student:Teacher Ratio
│   ├── National Benchmark Compliance %
│   └── Critical Schools Count
├── Row 1: Two charts side-by-side
│   ├── Health Distribution (Doughnut chart)
│   └── Schools per Constituency (Bar chart)
└── Row 2: Full width
    └── Score Distribution (Histogram/Bar)
```

**Implementation approach:**
Use `useEffect` + `useRef` for each Chart.js canvas. Initialize charts on mount, destroy on unmount. Use the global `ChartJS = window.Chart` alias already set up in dashboard.html.

Chart configurations:

1. **Health Distribution Doughnut:**
   - Labels: Good, Fair, Critical
   - Colors: #22C55E, #F59E0B, #EF4444
   - Data: count of schools per health status

2. **Schools per Constituency Bar:**
   - Labels: constituency names
   - Data: school count per constituency
   - Color: #3B82F6

3. **Score Distribution Bar:**
   - Buckets: 0-20, 21-40, 41-60, 61-80, 81-100
   - Color gradient based on bucket

### Task 2.2: Add Chart.js responsive sizing

**Objective:** Charts resize properly on window resize.

Use a `ResizeObserver` on chart container divs, or listen to `window.resize` and call `chart.resize()`. Add `{responsive: true, maintainAspectRatio: false}` to all chart configs.

### Task 2.3: Add chart loading states

**Objective:** Show skeleton placeholders while API data is loading (even though data is already loaded in App, treat it as a subtle transition).

Charts fade in with a brief skeleton placeholder on first render (before useEffect fires the chart creation which is near-instant since data exists).

---

## Phase 3: Enhanced Map Features

### Task 3.1: Add map legend

**Objective:** Show a legend explaining marker colours.

**Files:**
- Modify: `components/MapArea.js`

Add a positioned overlay div in the bottom-left of the map container showing:
- Green dot = Good
- Yellow dot = Fair
- Red dot = Critical

Style it as a mini glass-panel.

### Task 3.2: Add constituency filter on map

**Objective:** Allow filtering map markers by constituency.

**Files:**
- Modify: `components/MapArea.js`
- Modify: `app.js` (pass filter state down)

Add a constituency dropdown above or in the top-right of the map. When a constituency is selected, only show markers and boundary highlight for that constituency, grey out others.

### Task 3.3: Add school count badge per constituency boundary

**Objective:** Show the number of schools in each constituency on the map.

**Files:**
- Modify: `components/MapArea.js`

Add a `L.divIcon` label at the centre of each constituency rectangle showing the school count. Use constituency bounds centroid for positioning.

---

## Phase 4: Polish & Mobile UX

### Task 4.1: Add loading skeleton for school list

**Objective:** Replace the flat spinner with skeleton placeholder rows.

**Files:**
- Modify: `components/SchoolList.js`

When `schools.length === 0 && loading` (add a `loading` prop), show 5 animated skeleton rows (grey pulsing bars) instead of "no data".

### Task 4.2: Improve mobile right drawer

**Objective:** Better mobile drawer with drag indicator.

**Files:**
- Modify: `components/RightDrawer.js`

Add a drag handle bar at the top of the drawer on mobile. Use a 4-dot/3-line visual indicator. Make the drawer start at `max-h-[40vh]` with ability to expand to full height.
Add a smooth slide-up transition using CSS transitions.

### Task 4.3: Add empty state illustrations

**Objective:** Show helpful empty states instead of blank areas.

**Files:**
- Modify: `components/SchoolList.js`

When filtered results are empty (search returned nothing), show a "No schools match your search" message with a Lucide icon and a "Clear filters" button.

---

## Phase 5: Quality & DX

### Task 5.1: Rebuild Tailwind CSS

**Objective:** Ensure styles are up to date.

```bash
cd /home/oliver/godseye
npm run build:css
```

### Task 5.2: Verify all pages load without console errors

**Objective:** Catch any runtime JS errors.

Open `dashboard.html` in a browser, check browser console for errors. Fix any Lucide icon class mismatches, undefined variables, or React warnings.

---

## Implementation Order

```
Phase 0 (Navigation fixes) ───→ Phase 1 (Search & Filter) ───→ Phase 2 (Analytics)
                                                                    │
                                                                    ↓
Phase 5 (Quality) ←─── Phase 4 (Polish & Mobile) ←─── Phase 3 (Map enhancements)
```

## Summary of Files

| File | Action | Phase |
|------|--------|-------|
| `components/Sidebar.js` | Fix Lucide icon classes | 0 |
| `components/Topbar.js` | Fix Lucide icon classes | 0 |
| `components/RightDrawer.js` | Fix Lucide icon classes + mobile improvements | 0, 4 |
| `components/AnalyticsView.js` | Create (placeholder → full charts) | 0, 2 |
| `components/HRView.js` | Create (placeholder) | 0 |
| `app.js` | Add HR/analytics view rendering | 0 |
| `dashboard.html` | Add new component script tags | 0 |
| `components/SchoolList.js` | Add search + filters + skeletons | 1, 4 |
| `components/MapArea.js` | Add legend + filter + count badges | 3 |
