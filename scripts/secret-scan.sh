#!/usr/bin/env bash
# KEDIS secret scanner — CI-safe.
# Fails (exit 1) when it finds:
#   1. any tracked dot-env file (.env, .env.*) — env files must never be committed
#   2. known live-secret patterns in tracked files (Vercel OIDC tokens, Pinata
#      key assignments, private keys)
# Prints a warning (does not fail) for shared client tokens that are tracked on
# purpose with rotation docs (assets/map-config.js mapillary token).
#
# Usage: ./scripts/secret-scan.sh
set -uo pipefail

fail=0
warn=0

echo "== 1. Tracked dot-env files =="
tracked_env=$(git ls-files | grep -E '(^|/)\.env([^/]*)?$' || true)
if [ -n "$tracked_env" ]; then
  echo "FOUND tracked env file(s):"
  echo "$tracked_env"
  echo "→ Remove with: git rm --cached <file>, add to .gitignore, then rotate any secret they contained."
  fail=1
else
  echo "OK — no tracked env files."
fi

echo ""
echo "== 2. Known live-secret patterns (tracked files) =="
if ! command -v rg >/dev/null 2>&1; then
  echo "SKIP — ripgrep not installed (install ripgrep to enable pattern scanning)."
else
  hits=$(rg --hidden --no-ignore -l \
    --glob '!node_modules/**' \
    --glob '!scripts/secret-scan.sh' \
    -e 'VERCEL_OIDC_TOKEN\s*=' \
    -e 'PINATA_API_(KEY|SECRET)\s*[:=]\s*[^$]' \
    -e 'BEGIN (RSA |EC |OPENSSH |ENCRYPTED )?PRIVATE KEY' \
    . 2>/dev/null || true)
  if [ -n "$hits" ]; then
    echo "FOUND potential secrets in:"
    echo "$hits"
    echo "→ Rotate the exposed secret now, then remove it from the file/history."
    fail=1
  else
    echo "OK — no known live-secret patterns."
  fi

  echo ""
  echo "== 3. Shared client tokens (warning only) =="
  client_tokens=$(rg --hidden --no-ignore -l \
    --glob '!node_modules/**' \
    -e 'mapillaryToken:\s*.[A-Za-z0-9|]+' \
    . 2>/dev/null || true)
  if [ -n "$client_tokens" ]; then
    echo "WARNING — client-side shared tokens in: $client_tokens"
    echo "→ Acceptable ONLY if documented + rotation-ready; prefer server-side env tokens."
    warn=1
  else
    echo "OK — no client-side shared tokens."
  fi
fi

echo ""
if [ "$fail" -ne 0 ]; then
  echo "❌ Secret scan FAILED — see above. Do not deploy until resolved."
  exit 1
fi
echo "✅ Secret scan passed${warn:+ (with warnings)}."
exit 0
