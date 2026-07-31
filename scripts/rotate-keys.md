Rotation checklist — immediate actions

1) Pinata (image uploads)
- In Pinata dashboard:
  - Revoke the exposed API key & secret immediately.
  - Create a new API key/secret pair.
- In deployment (Vercel / Netlify / other):
  - Update env vars: PINATA_API_KEY and PINATA_API_SECRET with new values.
  - Redeploy the site.
- Update any local .env or secrets vault used by maintainers.

2) Neon Postgres (if credentials exposed)
- Change the database user password in Neon console.
- Update the PW_B64 (base64 of new password) and NEON_HOST/NEON_DATABASE/NEON_USER/NEON_PORT env vars in deployment.
- Restart or redeploy services that use DB credentials.

3) JWT secret
- Rotate JWT_SECRET in your deployment environment.
- If old tokens may be compromised, increment a token version (e.g., add JWT_ISSUE_KEY_VERSION claim) or invalidate sessions by clearing server session store / revoking cookies.

4) Other API keys / tokens found in report
- For each key discovered, follow the provider's recommended rotation and revocation process.

5) Post-rotation verification
- Run the scripts/secret-scan.sh again to confirm no remaining occurrences in working tree.
- Run at least one quick upload flow and an authenticated POST to ensure new secrets work.

6) Optional: Purge history
- If retaining absolute secrecy of previous values is required, coordinate with all collaborators and run a history scrub (git filter-repo or BFG). Example using git filter-repo:
  - Install: pip3 install git-filter-repo
  - Backup: git clone --mirror <repo> repo-mirror.git
  - Run: cd repo-mirror.git
    git filter-repo --replace-text ../secrets-to-remove.txt
  - Push: git push --force --all && git push --force --tags
- Note: rewriting history changes commit SHAs and forces all forks/PRs to be reconciled. Use only after rotation.

7) Update repo and docs
- Remove plaintext examples from README and docs (done).
- Add a short SECURITY.md describing where secrets live and how to request rotation.

8) Coordination
- Notify team and stakeholders of rotation, new env var names/values, and required client updates (if any).

If desired, a scripted helper can be provided to update Vercel env via the Vercel CLI or GitHub Actions. Provide access to which platform (Vercel, Netlify, Heroku, GitHub Actions) to make a ready-to-run script.