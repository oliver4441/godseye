#!/usr/bin/env bash
set -euo pipefail

echo "=== KEDIS Deployment Script ==="
echo ""

# ── 1. Deploy frontend to Vercel ──
echo ">>> Deploying frontend to Vercel..."
vercel --prod --yes 2>&1
echo "✓ Frontend deployed to Vercel"
echo ""

# ── 2. Deploy API to Cloudflare Workers ──
echo ">>> Deploying API to Cloudflare Workers..."
npx wrangler deploy --env production 2>&1
echo "✓ API deployed to Cloudflare Workers"
echo ""

# ── 3. Apply SQL to Neon ──
echo ">>> Applying SQL to Neon database..."
if [ -z "${NEON_DATABASE_URL:-}" ]; then
  echo "⚠ NEON_DATABASE_URL not set. Skipping SQL deployment."
  echo "  Apply db/enable_postgis.sql and db/coordinate_corrections.sql manually via Neon dashboard or:"
  echo "    psql \$NEON_DATABASE_URL -f db/enable_postgis.sql"
  echo "    psql \$NEON_DATABASE_URL -f db/coordinate_corrections.sql"
else
  psql "$NEON_DATABASE_URL" -f db/enable_postgis.sql
  psql "$NEON_DATABASE_URL" -f db/coordinate_corrections.sql
  echo "✓ SQL applied to Neon"
fi
echo ""

echo "=== Deployment complete ==="