#!/usr/bin/env bash
#
# KEDIS — Automated census refresh pipeline
# -----------------------------------------
# Refreshes the school census from public sources and regenerates the seed:
#
#   1. (optional) Download newer source files (OSM 2026 / HDX / MOE lists)
#      into .firecrawl/ — pass --fetch to enable (needs network).
#   2. Scan downloaded sources for genuinely-new schools not in the seed.
#   3. Regenerate the seed (base census 2010 + merged newer-source schools).
#   4. Verify the regenerated seed (db/verify_seed.js — counts, coords,
#      nearest-constituency assignment, merged schools inside Kericho).
#
# Usage:
#   db/refresh_census.sh [--fetch] [--scan] [--merge=path|none]
#
#   --fetch     download sources into .firecrawl/ (curl; requires network)
#   --scan      run db/scan_new_schools.js over downloaded sources
#   --merge=    pass through to generate_real_seed.js (defaults to repo list)
#
# Exit code 0 on success; non-zero if verification fails (nothing is
# committed automatically — review the diff, then commit).
set -euo pipefail
cd "$(dirname "$0")/.."

FETCH=0
SCAN=0
MERGE_ARG=""
for arg in "$@"; do
  case "$arg" in
    --fetch) FETCH=1 ;;
    --scan)  SCAN=1 ;;
    --merge=*) MERGE_ARG="$arg" ;;
    *) echo "Unknown arg: $arg (allowed: --fetch --scan --merge=path|none)"; exit 1 ;;
  esac
done

mkdir -p .firecrawl

# ── 1. Optional: download sources ──────────────────────────────────────
if [ "$FETCH" = "1" ]; then
  echo "==> Fetching sources…"
  # Source URLs — override with env vars. Verify them before relying on --fetch
  # (HDX resource IDs change; the values below may need updating).
  OSM_URL="${KEDIS_OSM_URL:-https://overpass-api.de/api/interpreter?data=%5Bout%3Ajson%5D%5Btimeout%3A60%5D%3Barea%5B%22name%22%3D%22Kericho%20County%22%5D%5B%22boundary%22%3D%22administrative%22%5D-%3E.a%3B%28node%5B%22amenity%22%3D%22school%22%5D%28area.a%29%3B%29%3Bout%20body%3B}"
  CENSUS_URL="${KEDIS_CENSUS_URL:-https://data.humdata.org/dataset/af1982d5-b672-4c29-94bd-0f01ce58a072/resource/4f2b4b3f-1f9d-4c0b-8c7c-9c2b5c0d6a1e/download/kenya-schools.csv}"
  # OSM 2026 (HOT) — schools in Kericho County
  curl -fsSL --max-time 60 "$OSM_URL" \
    -o .firecrawl/osm_schools_kericho.json 2>/dev/null && echo "  OSM 2026 → .firecrawl/osm_schools_kericho.json" || echo "  [skip] OSM fetch failed (offline?) — set KEDIS_OSM_URL"
  # HDX Kenya Schools census CSV (2010 base)
  curl -fsSL --max-time 120 "$CENSUS_URL" \
    -o .firecrawl/kenya-schools.csv 2>/dev/null && echo "  HDX census → .firecrawl/kenya-schools.csv" || echo "  [skip] HDX fetch failed (offline?) — set KEDIS_CENSUS_URL"
fi

# ── 2. Optional: scan for new schools ──────────────────────────────────
if [ "$SCAN" = "1" ]; then
  echo "==> Scanning for genuinely-new schools…"
  shopt -s nullglob
  FILES=(.firecrawl/osm_schools_kericho.json .firecrawl/new_sources/*.json .firecrawl/new_sources/*.geojson .firecrawl/new_sources/*.csv)
  shopt -u nullglob
  if [ "${#FILES[@]}" -eq 0 ]; then
    echo "  No source files found. Place newer-source files in .firecrawl/new_sources/ (or run with --fetch)."
  else
    node db/scan_new_schools.js "${FILES[@]}" --out=db/new_school_candidates.json
    echo "  Review db/new_school_candidates.json; merge approved entries into db/kericho_new_schools.json."
  fi
fi

# ── 3. Regenerate seed ─────────────────────────────────────────────────
# The generator needs the base census CSV (default .firecrawl/kenya-schools.csv).
# Fail loudly here (not with a cryptic ENOENT) when the fetch didn't produce it.
if [ ! -f .firecrawl/kenya-schools.csv ]; then
  echo "::error::Base census CSV missing (.firecrawl/kenya-schools.csv). Run with --fetch, or set KEDIS_CENSUS_URL. Aborting so the seed is never regenerated from an empty source." >&2
  exit 1
fi
echo "==> Regenerating seed…"
node db/generate_real_seed.js "${MERGE_ARG}"

# ── 4. Verify ──────────────────────────────────────────────────────────
echo "==> Verifying seed…"
node db/verify_seed.js

echo ""
echo "Refresh complete. Review the diff, then commit:"
echo "  git add db/ api/ && git commit -m 'chore(seed): refresh school census'"
