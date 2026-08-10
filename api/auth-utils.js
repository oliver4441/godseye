// KEDIS — Shared auth utilities for API handlers
// Supports:
//   1. httpOnly cookies (same-origin/Vercel) + Bearer JWTs (cross-origin/Workers)
//   2. Programmatic API keys (`kedai_…`) via `Authorization: Bearer` or
//      `X-API-Key` — persisted by sha256 hash in the api_keys table. See
//      api/auth/keys.js for management and mcp/server.mjs for the MCP surface.

import jwt from 'jsonwebtoken';
import { createHash } from 'node:crypto';
import { neon } from '@neondatabase/serverless';

/* Lazy getter — Cloudflare Workers populate process.env only at request time,
   so a module-level read here would always see the dev fallback in the Worker.
   Use getJwtSecret() inside handlers/functions instead.

   FAILS CLOSED in production: if JWT_SECRET is missing or still the public dev
   default, we throw instead of signing/verifying with a secret everyone can
   read from source. Otherwise anyone could mint role=management tokens. */
const DEV_JWT_SECRET = 'kedis-dev-secret-change-in-production';
export function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (secret && secret !== DEV_JWT_SECRET) return secret;
  const isProduction =
    process.env.NODE_ENV === 'production' ||
    process.env.VERCEL_ENV === 'production' ||
    process.env.KEDIS_ENV === 'production';
  if (isProduction) {
    throw new Error('JWT_SECRET is not configured (or still the dev default) — refusing to operate in production');
  }
  return secret || DEV_JWT_SECRET;
}

const COOKIE_NAME = 'kedis_token';
const API_KEY_PREFIX = 'kedai_';

/* In-memory, per-instance sliding-window rate limit for API keys. Serverless and
   Workers are process-per-instance, so this is best-effort (NOT a hard regional
   limit) — it mainly reins in runaway loops. Configure per-minute via
   process.env.API_KEY_RATE_LIMIT (default 120). */
const RATE_WINDOW_MS = 60_000;
const KEY_HITS = new Map(); // keyHashPrefix -> number[] of hit timestamps

function rateLimited(keyHash, limit) {
  const now = Date.now();
  const arr = (KEY_HITS.get(keyHash) || []).filter(t => now - t < RATE_WINDOW_MS);
  if (arr.length >= limit) {
    KEY_HITS.set(keyHash, arr);
    return true;
  }
  arr.push(now);
  KEY_HITS.set(keyHash, arr);
  return false;
}

export function getTokenFromRequest(req) {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }

  const cookies = (req.headers.cookie || '').split(';').map(c => c.trim());
  const tokenCookie = cookies.find(c => c.startsWith(COOKIE_NAME + '='));
  if (tokenCookie) {
    return tokenCookie.split('=')[1];
  }

  return null;
}

/** Pull a raw `kedai_…` key from Authorization: Bearer or X-API-Key, or null. */
export function getApiKeyFromRequest(req) {
  const token = getTokenFromRequest(req);
  if (token && token.startsWith(API_KEY_PREFIX)) return token;
  const headerKey = req.headers['x-api-key'] || req.headers['X-API-KEY'] || req.headers['X-Api-Key'];
  if (headerKey && headerKey.startsWith(API_KEY_PREFIX)) return headerKey;
  return null;
}

export function sha256Hex(input) {
  return createHash('sha256').update(String(input), 'utf8').digest('hex');
}

/** JWT-only identity (sync). Returns decoded payload or null. */
export function verifySession(req) {
  try {
    const token = getTokenFromRequest(req);
    if (!token) return null;
    const decoded = jwt.verify(token, getJwtSecret());
    return decoded;
  } catch {
    return null;
  }
}

/**
 * Verify a programmatic API key against the api_keys table. Returns a principal
 * shaped like a JWT payload (role/displayName), or null.
 *
 * Also honours KEDAI_BOOTSTRAP_KEY: if that env var is set and the presented
 * key matches it, a management principal named 'bootstrap' is returned even
 * before any api_keys row exists — so the first key can be minted via
 * POST /api/auth/keys before management credentials are set up.
 */
export async function verifyApiKeyAsync(req, sql) {
  const raw = getApiKeyFromRequest(req);
  if (!raw) return null;

  // Bootstrap key path (not stored in DB).
  const bootstrap = process.env.KEDAI_BOOTSTRAP_KEY;
  if (bootstrap && bootstrap.length > 0) {
    const a = Buffer.from(String(raw), 'utf8');
    const b = Buffer.from(bootstrap, 'utf8');
    if (a.length === b.length && a.length !== 0 &&
        a.reduce((acc, byte, i) => acc | (byte ^ b[i]), 0) === 0) {
      return {
        userId: null, email: 'bootstrap@api.kedis', role: 'management',
        displayName: 'bootstrap', apiKeyId: 0, apiKeyName: 'bootstrap',
        scopes: ['*'],
      };
    }
  }

  if (!sql) {
    if (!process.env.DATABASE_URL) return null;
    sql = neon(process.env.DATABASE_URL);
  }

  try {
    const hash = sha256Hex(raw);
    const rows = await sql`SELECT id, name, role, scopes, enabled, created_at, expires_at, revoked_at FROM api_keys WHERE key_hash = ${hash} LIMIT 1`;
    const k = rows && rows[0];
    if (!k) return null;
    if (!k.enabled || k.revoked_at) return null;
    if (k.expires_at && new Date(k.expires_at).getTime() < Date.now()) return null;

    const limit = parseInt(process.env.API_KEY_RATE_LIMIT || '120', 10) || 120;
    if (rateLimited(k.id, limit)) return null;

    try {
      await sql`UPDATE api_keys SET last_used_at = now() WHERE id = ${k.id}`;
    } catch { /* non-fatal */ }

    return {
      userId: null,
      email: `${k.name}@api.kedis`,
      role: k.role || 'management',
      displayName: k.name || 'API Key',
      apiKeyId: k.id,
      apiKeyName: k.name,
      scopes: String(k.scopes || '*').split(',').map(s => s.trim()).filter(Boolean),
    };
  } catch (err) {
    // Table not provisioned yet — treat as "no key".
    if (/does not exist/i.test(String(err?.message))) return null;
    throw err;
  }
}

/**
 * Unified request identity: JWT first, else API key. Returns a principal with a
 * `role` (and optional `userId`) or null if unauthenticated.
 *
 *   const user = await authenticate(req);            // lazy DB connection for keys
 *   const user = await authenticate(req, sql);         // reuse an existing pool
 */
export async function authenticate(req, sql) {
  const user = verifySession(req);
  if (user) return user;
  return verifyApiKeyAsync(req, sql);
}