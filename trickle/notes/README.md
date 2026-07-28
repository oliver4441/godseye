# KEDIS — Kericho Education Data & Information System

A GIS-powered school monitoring dashboard for governors and education administrators.

## Pages

- **`index.html`** — Main map dashboard (open first)
  - Constituency boundaries on satellite map
  - Click constituency to zoom + reveal school list
  - Click school for Summary Preview Card
  - "View More" opens full report side panel
- **`school.html`** — School digital twin (deep-dive detail page)

## Map Dashboard Flow

1. Map loads with Kericho constituency boundaries
2. Click any constituency (Ainamoi, Soin/Sigowet, Bureti, Belgut) to zoom to its schools
3. School list slides open on the left showing all schools in that constituency
4. Click a school (pin or list item) to see the Summary Preview Card
5. Click "View More" on the card for the full report panel with:
   - Header: name, constituency tag, contact, health badge
   - Facility Condition Grid: Classrooms, Washrooms, Sports Fields
   - Capacity & Resource Metrics: Students, Teachers, S:T Ratio (color-coded)

## Status Colors

- Green: Good — operational
- Yellow/Amber: Fair — minor wear, scheduled maintenance
- Red: Critical — priority intervention required

## Data

Static mock data in `app.js` (`GOV_DATA`). Swap `GOV_DATA` with API calls for live deployment.

## Tech

React 18 (CDN) + Babel standalone + Tailwind CSS + Leaflet (GIS) + Lucide (icons) + Chart.js
