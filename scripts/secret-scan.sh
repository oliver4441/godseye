#!/usr/bin/env bash
# Quick secret scan for repository current files and git history.
# Usage: ./scripts/secret-scan.sh > secrets-report.txt
set -euo pipefail

echo "Secret scan report for $(git rev-parse --abbrev-ref HEAD) @ $(git rev-parse --short HEAD)"

echo "\n-- Current file scan (ripgrep) --\n"
rg --hidden --no-ignore -n --pretty \
  --glob '!graphify-out/**' \
  --glob '!node_modules/**' \
  -e "PINATA" -e "PINATA_API_KEY" -e "PINATA_API_SECRET" -e "PW_B64" -e "DEFAULT_ADMIN_PASS" -e "DEFAULT_AGENT_PASS" -e "JWT_SECRET" -e "aws_access_key_id" -e "AWS_SECRET_ACCESS_KEY" -e "BEGIN RSA PRIVATE KEY" -e "PRIVATE KEY" -e "api_key" || true

echo "\n-- Git history scan for long hex-like strings (diff grep) --\n"
# scan commit diffs for long hex-like strings (>=30 hex chars)
git log -p --all | rg -n --no-line-number --no-ignore-case "[A-Fa-f0-9]{30,}" || true

echo "\n-- Git history search for common keywords --\n"
for k in PINATA <rotated> <rotated> PW_B64 JWT_SECRET api_key secret; do
  echo "\nSearching history for: $k"
  git log -S"$k" --pretty=format:"%h %ad %an %s" --date=short -n 50 || true
done

echo "\nScan complete. Save this output and rotate any exposed keys immediately." 
