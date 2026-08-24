/* KEDIS — Map provider config (Mapbox GL JS + Mapillary)
 * ------------------------------------------------------------------
 * Loaded BEFORE the map engine on every page that renders a map.
 *
 * SECURITY NOTES
 *  • mapboxToken is a Mapbox PUBLIC (pk.) token — by design it is safe to
 *    ship in the browser. It only gates tile/style downloads, never account
 *    actions.
 *  • mapillaryToken is a Mapillary USER token. The whole field team shares
 *    it for uploads (per product decision, Aug 2026), so it must be treated
 *    like a shared credential:
 *      - Server-side calls (search proxy + upload proxy in api/) prefer
 *        process.env.MAPILLARY_ACCESS_TOKEN — set that in Vercel so the
 *        value here can be rotated out.
 *      - The browser only needs it for the on-map coverage layer (vector
 *        tiles require ?access_token=). Keep it here ONLY while that layer
 *        is enabled.
 *    If the token leaks or the team changes, rotate it in Mapillary →
 *    dashboard → developers, update this file AND the Vercel env var.
 *  • mapillaryClientSecret was NEVER placed in this file — it is the OAuth
 *    app secret and must only ever live server-side (Vercel env) if the
 *    per-agent "connect your Mapillary account" flow is added later.
 */
window.KEDIS_MAP_CONFIG = {
  mapboxToken: 'pk.eyJ1IjoiMjU0bWFydmVsIiwiYSI6ImNtc2N5OGw2NjA5ZW8yeXBvbWJzNDNka2gifQ.7TZDfqg6ZLlmsku5BQq1sQ',
  // SECURITY: Mapillary USER token removed from source (leaked in git history — rotate it).
  // Server-side code reads process.env.MAPILLARY_ACCESS_TOKEN; set it in Vercel/Cloudflare env.
  mapillaryToken: '',
  mapillaryClientId: 27786939507622438,
};
