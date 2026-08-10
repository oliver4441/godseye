# KEDIS — Kericho Education Data & Information System

> **Codename: God's Eye**

A GIS-powered school monitoring and education intelligence platform for Kericho County Government — Ministry of Education. Provides a single authoritative view of every school in the county with real-time field reporting, infrastructure tracking, performance analytics, and constituency-level decision support.

**Live URL:** `https://godseye.vercel.app`  
**Repository:** `github.com/oliver4441/godseye` (private)  
**Stack:** React 18 + Leaflet + Tailwind CSS + Vercel Serverless + Neon Postgres  
**Status:** Active Development (v1.0.0)

---

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Page Structure](#page-structure)
- [Database Schema](#database-schema)
- [API Reference](#api-reference)
- [Authentication](#authentication)
- [Component Guide](#component-guide)
- [Deployment](#deployment)
- [Environment Variables](#environment-variables)
- [Development Notes](#development-notes)
- [Security Reminders](#security-reminders)

---

## Overview

KEDIS centralizes school performance data, field intelligence, infrastructure data, inspections, and education analytics — giving Kericho County Government a single, authoritative view of every school in the county.

### Core Capabilities

- **School Management** — Complete profiles, enrollment data, contact records for all 1,608 schools
- **GIS & Mapping** — Interactive Leaflet map with constituency boundaries and color-coded health markers
- **Performance Analytics** — Academic performance trends, KPI dashboards, health score distribution
- **Field Inspections** — Mobile-ready assessment forms for field officers to evaluate school conditions
- **Infrastructure Monitoring** — Track classrooms, washrooms, sports facilities with alert-driven dashboards
- **Reports & Data** — Centralized repository with exportable reports and historical analytics
- **Constituency Management** — Filter and compare data across Ainamoi, Belgut, Bureti, Soin/Sigowet, and Kipkelion East/West

### Key Numbers

| Metric | Value |
|---------|-------|
| Schools Tracked | 1,608 |
| Constituencies | 6 |
| Students | ~304,080 |
| Teachers | ~11,090 |
| Avg Student–Teacher Ratio | 27:1 |

---

## Architecture

```
User Browser
     │
     ├── Landing Page (index.html) — Static HTML/CSS, no React
     ├── Management Dashboard (dashboard.html) — React 18 SPA
     ├── Field Agent Portal (field-dashboard.html) — Vanilla JS
     ├── School Digital Twin (school.html) — React 18
     └── Login (login.html) — Vanilla JS
              │
              ▼
     Vercel Edge Network
              │
     ┌────────┴────────┐
     ▼                 ▼
  Static Assets    API (Cloudflare Worker
  (CDN-cached)     bundles api/* → /api/*)
                       │
                       ▼
                  Neon Postgres
```

**Key design decisions:**
- **Prebundled frontend** — React app compiled by esbuild into `dist/*.js` (no runtime Babel; see `scripts/build-js.mjs`)
- **Build step for JS** — `npm run build` (Tailwind + esbuild) before deploy; CI enforces it
- **Static frontend on Vercel, API on Cloudflare Workers** — `api/*.js` is bundled into `worker.js`; `.vercelignore` excludes `api/` from Vercel
- **PWA-ready** — Service worker with cache-first for static assets, network-first for API

---

## Tech Stack

### Frontend

| Technology | Version | Usage |
|------------|---------|-------|
| React | 18 (CDN) | Management Dashboard & School Twin |
| Babel Standalone | 7 (CDN) | Runtime JSX compilation |
| Tailwind CSS | 3.4 | Utility-first styling |
| Leaflet | 1.9 (CDN) | GIS map with constituency boundaries |
| Chart.js | 4.4 (CDN) | Analytics charts |
| Lucide | 0.516 (CDN) | Icon set |

### Backend (Vercel Serverless)

| Technology | Usage |
|------------|-------|
| Node.js (Vercel Runtime) | API handler runtime |
| `@neondatabase/serverless` | Edge-compatible Postgres client |
| `bcryptjs` | Password hashing |
| `jsonwebtoken` | JWT session tokens |

### Infrastructure

| Service | Usage |
|---------|-------|
| Vercel | Hosting + serverless functions |
| Neon (Postgres) | Database |
| Pinata (IPFS) | Photo upload storage |
| Formspree | Contact form handling |

---

## Getting Started

### Prerequisites

- Node.js 18+
- A Vercel account with the project linked
- A Neon Postgres database with `DATABASE_URL`

### Local Setup

```bash
# Clone the repository
git clone https://github.com/oliver4441/godseye.git
cd godseye

# Install serverless dependencies
npm install

# Build Tailwind CSS
npm run build:css

# Start local server
npm run dev
# Serves on http://localhost:3000 (uses npx serve)
```

### Database Setup

After deploying to Vercel, hit the seed endpoint once to populate the database:

```
GET https://godseye.vercel.app/api/seed
```

This creates all tables (`constituencies`, `schools`, `facilities`, `capacity`, `inspection_log`, `users`) and seeds 1,608 real Kericho County schools (names + GPS coords: base = Kenya MOE census 2010, plus genuinely-new schools merged from newer sources — MOE 2016 and OpenStreetMap 2026) with synthetic facility assessments and capacity data.

### Auth Setup

After seeding, set up user accounts:

```
GET https://godseye.vercel.app/api/auth/setup
```

Creates the `users` table and seeds default accounts:
- **Admin:** `admin@gov.ke` — default password provided via DEFAULT_ADMIN_PASS environment variable (do not store plaintext passwords in repo)
- **Agent:** `agent@gov.ke` — default password provided via DEFAULT_AGENT_PASS environment variable (do not store plaintext passwords in repo)

---

## Page Structure

### 1. Landing Page (`/` or `index.html`)

Public-facing homepage with:
- Hero section with video background and gradient heading
- Live system stats (schools, constituencies, students, teachers)
- Interactive dashboard preview mockup (map + analytics)
- Core capabilities grid (8 feature cards)
- How it works pipeline (6-step flow)
- User role portal cards (Management + Field Agent)
- Security & trust section
- Enterprise footer

### 2. Login (`/login.html`)

Role-based authentication page:
- Role toggle: Administrator / Field Officer
- Email + password form
- Error states and loading spinner
- Session expiry detection
- Redirect support via `?redirect=` query param

### 3. Management Dashboard (`/dashboard.html`)

React 18 SPA with:
- **Sidebar** — Navigation: Map, Schools, Analytics, HR, Command Center, Alerts, Users, Reports, AI
- **Topbar** — System search, notifications, user menu, clock
- **Map View** — Leaflet map with constituency boundaries, color-coded health markers, school labels
- **School List** — Filterable/searchable grid with health badges
- **Right Drawer** — School detail panel with facility ratings, capacity metrics, contact info
- **Analytics View** — Chart.js dashboards (health distribution doughnut, constituency bar, score histogram)
- **HR View** — Staff statistics and module placeholders
- **KPI Footer** — Bottom bar with aggregate metrics

### 4. Field Agent Portal (`/field-dashboard.html`)

Vanilla JS portal for field operatives:
- School search and selection
- Assessment submission form (facility ratings, capacity, contact, photos)
- Integrated Leaflet map
- Inspection history
- Photo upload via Pinata IPFS

### 5. School Digital Twin (`/school.html`)

React deep-dive page for individual schools:
- School hero with health badge and score
- AI intelligence summary (generated from facility data)
- Infrastructure condition cards
- Photo walkthrough gallery
- Inspection timeline

### 6. Supporting Pages

| Route | File | Purpose |
|-------|------|---------|
| `/privacy.html` | `privacy.html` | Privacy & Data Protection policy |
| `/terms.html` | `terms.html` | Terms of Use |
| `/school.html` | `school.html` | School detail (digital twin) |

---

## Database Schema

### Tables

#### `constituencies`
| Column | Type | Description |
|--------|------|-------------|
| `id` | `TEXT PK` | Slug identifier (`ainamoi`, `soin`, `bureti`, `belgut`, `kipkelion_west`, `kipkelion_east`) |
| `name` | `TEXT NOT NULL` | Display name |
| `county` | `TEXT DEFAULT 'Kericho'` | County jurisdiction |
| `center_lat` | `DOUBLE PRECISION` | Map center latitude |
| `center_lng` | `DOUBLE PRECISION` | Map center longitude |
| `bounds_sw_lat/lng` | `DOUBLE PRECISION` | Southwest boundary corner |
| `bounds_ne_lat/lng` | `DOUBLE PRECISION` | Northeast boundary corner |

#### `schools`
| Column | Type | Description |
|--------|------|-------------|
| `id` | `SERIAL PK` | Auto-incrementing ID |
| `name` | `TEXT NOT NULL` | School name |
| `phase` | `TEXT DEFAULT 'ECDE'` | Education phase (`ECDE`, `Primary`) |
| `constituency_id` | `TEXT FK` | References `constituencies(id)` |
| `lat` / `lng` | `DOUBLE PRECISION` | GPS coordinates |
| `health` | `TEXT DEFAULT 'warning'` | `good`, `warning`, or `critical` |
| `score` | `INTEGER DEFAULT 50` | Health score (0-100) |
| `address` | `TEXT` | Physical address |
| `contact` | `TEXT` | Contact person and phone |
| `photos` | `TEXT DEFAULT ''` | Comma-separated photo URLs |

#### `facilities`
| Column | Type | Description |
|--------|------|-------------|
| `id` | `SERIAL PK` | Auto-incrementing |
| `school_id` | `INTEGER FK` | References `schools(id)` |
| `type` | `TEXT` | `classrooms`, `washrooms`, or `sportsFields` |
| `rating` | `TEXT` | `good`, `warning`, `critical`, or `fair` |
| `notes` | `TEXT` | Inspector's notes |

#### `capacity`
| Column | Type | Description |
|--------|------|-------------|
| `id` | `SERIAL PK` | Auto-incrementing |
| `school_id` | `INTEGER FK` | References `schools(id)` |
| `students` | `INTEGER DEFAULT 0` | Current enrollment |
| `teachers` | `INTEGER DEFAULT 0` | Teaching staff count |

#### `inspection_log`
| Column | Type | Description |
|--------|------|-------------|
| `id` | `SERIAL PK` | Auto-incrementing |
| `school_id` | `INTEGER FK` | References `schools(id)` |
| `submitted_by` | `TEXT` | Inspector name |
| `submitted_at` | `TIMESTAMPTZ` | Submission timestamp |
| `data` | `JSONB` | Full assessment payload |

#### `users`
| Column | Type | Description |
|--------|------|-------------|
| `id` | `SERIAL PK` | Auto-incrementing |
| `email` | `TEXT UNIQUE NOT NULL` | Login email |
| `password_hash` | `TEXT NOT NULL` | bcrypt hash |
| `role` | `TEXT` | `management` or `field-agent` |
| `display_name` | `TEXT` | Human-readable name |
| `created_at` | `TIMESTAMPTZ` | Account creation timestamp |
| `last_login` | `TIMESTAMPTZ` | Last successful login |

### Views

#### `school_overview`
Materialized view joining `schools` + `constituencies` + `capacity` + `facilities` into a single queryable payload with computed `student_teacher_ratio` and aggregated `facilities` JSON blob.

---

## API Reference

Base URL: `https://godseye.vercel.app/api`

### `GET /api/schools`

Returns full school listing with constituency data.

**Response:**
```json
{
  "nationalBenchmarkRatio": 25,
  "constituencies": [
    {
      "id": "ainamoi",
      "name": "Ainamoi",
      "center": [-0.3689, 35.2863],
      "bounds": [[-0.42, 35.22], [-0.32, 35.35]],
      "schools": [1, 2, 7, 8, 9, 10, 11, 12]
    }
  ],
  "schools": [
    {
      "id": 1,
      "name": "Kericho Early Ed Center",
      "phase": "ECDE",
      "constituency": "ainamoi",
      "lat": -0.3689,
      "lng": 35.2863,
      "health": "critical",
      "score": 45,
      "address": "Kericho Town, Ainamoi Ward",
      "contact": "Mr. Kiprono - 0722 123 456",
      "facilities": {
        "classrooms": {"rating": "critical", "notes": "..."},
        "washrooms": {"rating": "critical", "notes": "..."},
        "sportsFields": {"rating": "fair", "notes": "..."}
      },
      "capacity": {"students": 128, "teachers": 4, "ratio": "32:1"}
    }
  ]
}
```

### `POST /api/schools`

Create a new school record.

**Body:**
```json
{
  "name": "School Name",
  "phase": "ECDE",
  "constituencyId": "ainamoi",
  "lat": -0.3689,
  "lng": 35.2863,
  "address": "Physical address",
  "contact": "Contact person",
  "students": 100,
  "teachers": 5
}
```

**Response:** `201 Created` with full school object

### `POST /api/auth/login`

Authenticate user and set httpOnly JWT cookie.

**Body:**
```json
{
  "email": "admin@gov.ke",
  "password": "<your-password>"
}
```

**Response:**
```json
{
  "status": "ok",
  "user": {
    "id": 1,
    "email": "admin@gov.ke",
    "role": "management",
    "displayName": "System Administrator"
  }
}
```

Sets httpOnly cookie `kedis_token` valid for 8 hours.

### `GET /api/auth/me`

Verify current session from JWT cookie.

**Response (authenticated):**
```json
{
  "authenticated": true,
  "user": { "id": 1, "email": "admin@gov.ke", "role": "management", "displayName": "System Administrator" }
}
```

**Response (unauthenticated):** `401` with `{"authenticated": false, "error": "No session"}`

### `POST /api/auth/logout`

Clears the auth cookie.

### `GET /api/auth/setup`

One-time setup: creates `users` table and seeds default admin/agent accounts. Idempotent.

### `POST /api/assessment`

Submit a field agent assessment for a school.

**Body:**
```json
{
  "schoolId": 1,
  "facilities": {
    "classrooms": { "rating": "good", "notes": "Renovated" },
    "washrooms": { "rating": "warning", "notes": "Needs repair" },
    "sportsFields": { "rating": "fair", "notes": "Uneven terrain" }
  },
  "capacity": { "students": 130, "teachers": 5 },
  "contact": "Mr. Kiprono - 0722 123 456",
  "address": "Kericho Town",
  "photos": ["data:image/jpeg;base64,..."]
}
```

**Response:** Updated school object with recalculated health score and status message.

### `POST /api/upload`

Upload an image to Pinata IPFS.

**Body:**
```json
{
  "file": "data:image/jpeg;base64,/9j/4AAQ...",
  "filename": "classroom-1.jpg"
}
```

**Response:**
```json
{
  "url": "https://gateway.pinata.cloud/ipfs/QmHash...",
  "ipfsHash": "QmHash..."
}
```

### `GET /api/seed`

One-time database seeder. Creates all tables and seeds 1,608 real Kericho schools (base = Kenya MOE census 2010 + merged newer-source schools; with facilities and capacity data). Idempotent.

---

## Authentication

### Flow

1. User enters email/password on `/login.html`
2. Form submits to `POST /api/auth/login`
3. Server validates credentials against `users` table (bcrypt compare)
4. On success, server sets an **httpOnly JWT cookie** (`kedis_token`) and returns user info
5. Frontend stores user info in **sessionStorage** for synchronous permission checks
6. Protected pages call `requireAuth(['management'])` synchronously to check sessionStorage
7. Server-side verification via `GET /api/auth/me` for cold starts

### Session Management

| Property | Value |
|----------|-------|
| Session Duration | 8 hours |
| Token Type | JWT (signed with `JWT_SECRET`) |
| Cookie Flags | HttpOnly, SameSite=Lax, Path=/ |
| Secure Flag | Only in production (`VERCEL_ENV=production`) |
| Logout | Clears cookie + sessionStorage |

### Role-Based Access

| Role | Access |
|------|--------|
| `management` | `/dashboard.html` — Full management dashboard |
| `field-agent` | `/field-dashboard.html` — Assessment submission portal |

### Dev Credentials

| Email | Password | Role |
|-------|----------|------|
| `admin@gov.ke` | (password via DEFAULT_ADMIN_PASS env var) | Management |
| `agent@gov.ke` | (password via DEFAULT_AGENT_PASS env var) | Field Agent |

> ⚠️ **Change these immediately for production.**

---

## Component Guide

### Management Dashboard Components

| Component | File | Purpose |
|-----------|------|---------|
| `Sidebar` | `components/Sidebar.js` | Navigation sidebar with icon buttons |
| `Topbar` | `components/Topbar.js` | Top bar with clock, notifications, user menu |
| `MapArea` | `components/MapArea.js` | Leaflet map with constituency boundaries + school markers |
| `SchoolList` | `components/SchoolList.js` | Searchable/filterable school directory |
| `RightDrawer` | `components/RightDrawer.js` | Slide-in school detail panel |
| `KPIWidgets` | `components/KPIWidgets.js` | Bottom KPI bar (schools, students, teachers, ratios) |
| `AnalyticsView` | `components/AnalyticsView.js` | Chart.js analytics dashboard |
| `HRView` | `components/HRView.js` | Staff management overview |
| `CommandCenter` | `components/CommandCenter.js` | KPI command center with priority scoring |

### School Twin Components

| Component | File | Purpose |
|-----------|------|---------|
| `SchoolHero` | `components/SchoolHero.js` | School header with health badge, score, phase |
| `SchoolAIAnalysis` | `components/SchoolAIAnalysis.js` | AI-generated diagnosis from facility data |
| `SchoolInfrastructure` | `components/SchoolInfrastructure.js` | Facility condition cards |
| `SchoolWalkthrough` | `components/SchoolWalkthrough.js` | Photo gallery with virtual walkthrough |
| `SchoolTimeline` | `components/SchoolTimeline.js` | Inspection timeline |
| `SchoolTopbar` | `components/SchoolTopbar.js` | Top navigation for school twin |

### Detailed Component States

Every component should handle these states:

```jsx
// Loading
<LoadingSpinner />

// Error
<ErrorState message="Could not load schools" onRetry={refetch} />

// Empty
<EmptyState message="No schools match your search" action="Clear filters" />

// Success
<DataComponent data={schools} />
```

**Currently implemented:** Loader and error states in `app.js`, empty states in `SchoolList` and `AnalyticsView`.

---

## Deployment

### Vercel Deploy

The project is linked to Vercel under the `oliver4441s-projects` team.

**Production URL:** `https://godseye.vercel.app`

```bash
# Deploy via Vercel CLI
vercel --prod

# Or via git push (main branch auto-deploys)
git push origin main
```

### Build Command

```bash
npm run build:css
# Runs: tailwindcss -i ./src/input.css -o ./dist/style.css --minify
```

### Vercel Configuration (`vercel.json`)

See [`vercel.json`](../vercel.json) for route definitions, headers, and build configuration.

Key points:
- `framework: null` — Vite/Next are not used; serves static files directly
- API routes under `/api/*` are mapped to Vercel serverless functions
- All HTML files are served directly
- SPA fallback routes unknown paths to `index.html`
- Service worker has proper cache-control headers

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | ✅ Yes | Neon Postgres connection string |
| `JWT_SECRET` | ⚠️ Recommended | JWT signing secret (defaults to dev secret in code) |

### Local Development

| Variable | Description |
|----------|-------------|
| `PW_B64` | Base64-encoded Neon password (for Node scripts) |

### Vercel Environment

Variables must be set in the Vercel project dashboard:
1. Go to `https://vercel.com/oliver4441s-projects/godseye/settings/environment-variables`
2. Add `DATABASE_URL` and `JWT_SECRET`

---

## Development Notes

### Conventions

- **Components are globals** — no imports/exports. Register in HTML in dependency order.
- **Comment marker `// ponytail:`** — indicates future work / stubs / known limitations
- **README lives at `omix-designs/notes/README.md`** — update it when architecture changes
- **No test, lint, or build scripts exist** — CI workflow is release-gated only

### Adding a New Component

1. Create the file in `components/ComponentName.js`
2. Register it in `dashboard.html` (for dashboard) or `school.html` (for school twin)
3. Ensure it loads before `app.js` or `school-app.js`

### Adding an API Route

1. Create the file in `api/my-endpoint.js`
2. Use ESM (`import`/`export default`)
3. Connect to Neon via `@neondatabase/serverless`
4. Return JSON responses

### Scripts

| Script | Command | Purpose |
|--------|---------|---------|
| `build:css` | `npm run build:css` | Compile Tailwind CSS |
| `start` | `npm start` | Serve static files + API |
| `dev` | `npm run dev` | Same as start |
| `seed:db` | `node db/seed_neon.js` | Seed from local script (requires `PW_B64`) |
| `seed:gen` | `node db/generate_real_seed.js <census.csv> [--merge=<new-schools.json>]` | Regenerate seed SQL/ESM from census (+ optional newer-source merge) |

### Running Locally

```bash
npm run build:css  # One-time: generate Tailwind styles
npm run dev        # Serves on :3000
```

The API routes run as serverless functions — Vercel's `serve` CLI handles this automatically.

---

## Security Reminders

### Critical — Rotate Before Production

1. **Pinata API keys** in `api/upload.js` — hardcoded as source code. Move to environment variables.
2. **JWT secret** — `api/auth/login.js` defaults to `kedis-dev-secret-change-in-production`. Set `JWT_SECRET` env var in production.
3. **Vercel OIDC token** in `.env` — committed to git. Rotate in Vercel dashboard.
4. **`.env` is committed to git** — should be in `.gitignore`.
5. **Auth-gate assessment/schools POST** — these endpoints need JWT verification.

### Checklist

- [ ] Set `DATABASE_URL` in Vercel production environment
- [ ] Set `JWT_SECRET` to a random 64-char string
- [ ] Move Pinata keys to environment variables
- [ ] Rotate Vercel OIDC token
- [ ] Add `.env` to `.gitignore` and scrub from git history
- [ ] Change default passwords for `admin@gov.ke` and `agent@gov.ke`
- [ ] Enable rate limiting on login endpoint
- [ ] Add `Secure` flag to auth cookie (auto in Vercel production)

---

## Troubleshooting

### "Could not reach the API" on dashboard

1. Check `DATABASE_URL` is set in Vercel environment
2. Visit `/api/auth/setup` to ensure tables exist
3. Visit `/api/seed` to populate data
4. Check Vercel function logs

### Authentication not working

1. Run `GET /api/auth/setup` to seed users
2. Clear browser cookies and sessionStorage
3. Try default credentials

### Map not loading

- Leaflet CSS and JS are loaded from CDN — ensure internet connectivity
- Check browser console for CORS errors
- Verify school data has valid lat/lng coordinates

### Tailwind styles not applied

```bash
npm run build:css
```

---

## Recent additions (Aug 2026)

- KEDIS interface sound layer: UI sounds and map event cues were added and are wired into the map controller and dashboard lifecycle.
- VIA Intelligence Operations engine: VIA (visual + voice assistant) integrated into the management runtime for guided intelligence tasks and command-style interactions.
- KEDIS Command Center: new map-first command intelligence features, public web intelligence fetcher, and secure fetcher tooling for monitored sources.
- Cloudflare Workers support: deployment scaffolding and a production safety guard; runtime fix to forward environment variables in Worker environments.
- Performance & mobile UX: map optimizations for low-power devices and mobile performance improvements.

## License & Ownership

Operated by and for **Kericho County Government — Ministry of Education**.  
Data sovereignty and institutional control maintained by the county.

&copy; 2026 Kericho County Government. All rights reserved.
