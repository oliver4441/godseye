// KEDIS — Cloudflare Worker entry point
// Bundles all API handlers into a single Worker with routing + Express-style req/res adapter.
// Uses nodejs_compat for Node.js APIs (process, console, Buffer, etc.)

import schoolsHandler from './api/schools.js';
import constituenciesHandler from './api/constituencies.js';
import healthHandler from './api/health.js';
import seedHandler from './api/seed.js';
import assessmentHandler from './api/assessment.js';
import inspectionsHandler from './api/inspections.js';
import uploadHandler from './api/upload.js';
import authAccountHandler from './api/auth/account.js';
import authLoginHandler from './api/auth/login.js';
import authLogoutHandler from './api/auth/logout.js';
import authMeHandler from './api/auth/me.js';
import authSetupHandler from './api/auth/setup.js';
import authUsersHandler from './api/auth/users.js';
import authKeysHandler from './api/auth/keys.js';
import authKeysListHandler from './api/auth/keys-list.js';
import authSetupValidateHandler from './api/auth/setup-validate.js';
import viaTextHandler from './api/via-text.js';
import schoolWebInfoHandler from './api/school-web-info.js';
import poisHandler from './api/pois.js';
import geocodeHandler from './api/geocode.js';
import spatialHandler from './api/spatial.js';
import spatialLayersHandler from './api/spatial-layers.js';
import worldpopHandler from './api/worldpop.js';
import mapillaryHandler from './api/mapillary.js';
import mapillaryUploadHandler from './api/mapillary-upload.js';
import coordinatesHandler from './api/coordinates.js';
import toursHandler from './api/tours.js';

const ROUTES = [
  { path: '/api/schools', handler: schoolsHandler },
  { path: '/api/constituencies', handler: constituenciesHandler },
  { path: '/api/constituencies/geo', handler: constituenciesHandler },
  { path: '/api/health', handler: healthHandler },
  { path: '/api/seed', handler: seedHandler },
  { path: '/api/assessment', handler: assessmentHandler },
  { path: '/api/inspections', handler: inspectionsHandler },
  { path: '/api/upload', handler: uploadHandler },
  { path: '/api/auth/account', handler: authAccountHandler },
  { path: '/api/auth/login', handler: authLoginHandler },
  { path: '/api/auth/logout', handler: authLogoutHandler },
  { path: '/api/auth/me', handler: authMeHandler },
  { path: '/api/auth/setup', handler: authSetupHandler },
  { path: '/api/auth/users', handler: authUsersHandler },
  { path: '/api/auth/keys', handler: authKeysHandler },
  { path: '/api/auth/keys/list', handler: authKeysListHandler },
  { path: '/api/auth/keys/revoke', handler: authKeysHandler },
  { path: '/api/auth/keys/toggle', handler: authKeysHandler },
  { path: '/api/auth/setup/validate', handler: authSetupValidateHandler },
  { path: '/api/via-text', handler: viaTextHandler },
  { path: '/api/school-web-info', handler: schoolWebInfoHandler },
  { path: '/api/pois', handler: poisHandler },
  { path: '/api/geocode', handler: geocodeHandler },
  { path: '/api/spatial', handler: spatialHandler },
  { path: '/api/spatial-layers', handler: spatialLayersHandler },
  { path: '/api/worldpop', handler: worldpopHandler },
  { path: '/api/mapillary', handler: mapillaryHandler },
  { path: '/api/mapillary-upload', handler: mapillaryUploadHandler },
  { path: '/api/coordinates/quality', handler: coordinatesHandler },
  { path: '/api/coordinates/batch', handler: coordinatesHandler },
  { path: '/api/coordinates/latest', handler: coordinatesHandler },
  { path: '/api/coordinates/changes', handler: coordinatesHandler },
  { path: '/api/coordinates/history', handler: coordinatesHandler },
  { path: '/api/coordinates/draft', handler: coordinatesHandler },
  { path: '/api/coordinates/transition', handler: coordinatesHandler },
  { path: '/api/coordinates/publish', handler: coordinatesHandler },
  { path: '/api/tours', handler: toursHandler },
  { path: '/api/tours/:id', handler: toursHandler },
];

function createReqAdapter(request, urlObj) {
  const headers = {};
  for (const [key, value] of request.headers.entries()) {
    headers[key] = value;
  }
  const query = {};
  for (const [key, value] of urlObj.searchParams.entries()) {
    query[key] = value;
  }
  const req = {
    method: request.method,
    headers,
    url: urlObj.pathname + urlObj.search,
    query,
    body: null,
  };
  return req;
}

function createResAdapter() {
  let statusCode = 200;
  const responseHeaders = {};
  let bodySent = false;
  let pendingBody = null;
  let streamController = null; // engaged once res.write() is called → streaming mode
  const encoder = new TextEncoder();

  const res = {
    status(code) {
      statusCode = code;
      return res;
    },
    setHeader(key, value) {
      responseHeaders[key] = value;
      return res;
    },
    writeHead(status, headers) {
      statusCode = status;
      if (headers) Object.assign(responseHeaders, headers);
      return res;
    },
    write(chunk) {
      if (!streamController) {
        const readable = new ReadableStream({ start(c) { streamController = c; } });
        res._stream = { readable, headers: responseHeaders, status: statusCode }; // live refs — later writeHead/setHeader calls still apply
        bodySent = true;
        res._bodySent = true;
      }
      streamController.enqueue(encoder.encode(String(chunk)));
      return true;
    },
    json(data) {
      if (bodySent) return;
      responseHeaders['Content-Type'] = responseHeaders['Content-Type'] || 'application/json';
      pendingBody = JSON.stringify(data);
      bodySent = true;
      res._bodySent = true;
    },
    send(data) {
      if (bodySent) return;
      if (typeof data === 'string') {
        pendingBody = data;
        responseHeaders['Content-Type'] = responseHeaders['Content-Type'] || 'text/html';
      } else if (data && typeof data === 'object') {
        pendingBody = JSON.stringify(data);
        responseHeaders['Content-Type'] = responseHeaders['Content-Type'] || 'application/json';
      } else {
        pendingBody = String(data);
        responseHeaders['Content-Type'] = responseHeaders['Content-Type'] || 'text/plain';
      }
      bodySent = true;
      res._bodySent = true;
    },
    end(data) {
      if (streamController) {
        if (data !== undefined) streamController.enqueue(encoder.encode(String(data)));
        streamController.close();
        return;
      }
      if (bodySent) return;
      if (data !== undefined) {
        pendingBody = data;
        responseHeaders['Content-Type'] = responseHeaders['Content-Type'] || 'text/plain';
      }
      bodySent = true;
      res._bodySent = true;
    },
    getHeader(key) {
      return responseHeaders[key.toLowerCase()] || responseHeaders[key];
    },
    get _response() {
      if (!bodySent) {
        pendingBody = '';
        responseHeaders['Content-Type'] = responseHeaders['Content-Type'] || 'text/plain';
      }
      return {
        status: statusCode,
        headers: responseHeaders,
        body: pendingBody,
      };
    },
  };
  return res;
}

async function parseBody(request) {
  const contentType = request.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      return await request.json();
    } catch {
      return {};
    }
  }
  if (contentType.includes('multipart/form-data') || contentType.includes('application/x-www-form-urlencoded')) {
    try {
      const formData = await request.formData();
      const obj = {};
      for (const [key, value] of formData.entries()) {
        if (value instanceof File) {
          obj[key] = {
            name: value.name,
            type: value.type,
            size: value.size,
            arrayBuffer: () => value.arrayBuffer(),
            text: () => value.text(),
          };
        } else {
          obj[key] = value;
        }
      }
      return obj;
    } catch {
      return {};
    }
  }
  return {};
}

export default {
  async fetch(request, env, ctx) {
    for (const key of Object.keys(env)) {
      const val = env[key];
      if (typeof val === 'string') {
        process.env[key] = val;
      }
    }

    const urlObj = new URL(request.url);

    const origin = request.headers.get('Origin');
    const corsHeaders = {
      'Access-Control-Allow-Origin': origin || '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, Cookie',
      'Access-Control-Allow-Credentials': 'true',
      'Vary': 'Origin',
    };

    // Hardening headers on every API response. X-Frame-Options/CSP
    // frame-ancestors are deliberately NOT set here — the dashboard is meant to
    // be embeddable (county intranet, previews); revisit if embedding is no
    // longer a requirement.
    const securityHeaders = {
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=(self)',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...corsHeaders, ...securityHeaders } });
    }

    const route = ROUTES.find(r => r.path === urlObj.pathname);

    if (!route) {
      return new Response(JSON.stringify({ error: 'Not Found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json', ...corsHeaders, ...securityHeaders },
      });
    }

    const req = createReqAdapter(request, urlObj);
    const res = createResAdapter();

    try {
      req.body = await parseBody(request);
    } catch {
      req.body = {};
    }

    let handlerError = null;
    try {
      const handlerPromise = route.handler(req, res);
      if (handlerPromise && typeof handlerPromise.catch === 'function') {
        await handlerPromise.catch(err => { handlerError = err; });
      }
    } catch (err) {
      handlerError = err;
    }

    if (handlerError || !res._bodySent) {
      const status = handlerError ? 500 : (res._response ? res._response.status : 200);
      const errorBody = handlerError
        ? { error: handlerError.message || String(handlerError) }
        : { error: 'No response body was sent' };
      if (handlerError) {
        console.error('[worker] Handler error:', handlerError);
      }
      return new Response(JSON.stringify(errorBody), {
        status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders, ...securityHeaders },
      });
    }

    // Streaming mode: handler called res.writeHead/res.write/res.end — return the
    // ReadableStream as the response body (used by VIA SSE streaming).
    if (res._stream) {
      const mergedHeaders = new Headers(res._stream.headers || {});
      for (const [k, v] of Object.entries(corsHeaders)) {
        mergedHeaders.set(k, v);
      }
      for (const [k, v] of Object.entries(securityHeaders)) {
        mergedHeaders.set(k, v);
      }
      return new Response(res._stream.readable, {
        status: res._stream.status || 200,
        headers: mergedHeaders,
      });
    }

    const cfResponse = res._response;
    const mergedHeaders = new Headers(cfResponse.headers);
    for (const [k, v] of Object.entries(corsHeaders)) {
      mergedHeaders.set(k, v);
    }
    for (const [k, v] of Object.entries(securityHeaders)) {
      mergedHeaders.set(k, v);
    }
    return new Response(cfResponse.body, {
      status: cfResponse.status,
      headers: mergedHeaders,
    });
  },
};
