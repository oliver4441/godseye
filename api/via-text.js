/**
 * KEDIS — VIA text mode (REST)
 *
 * Server-side model proxy so Firefox users (and anyone without a working
 * Live-API WebSocket) can talk to VIA by typing. The model key never reaches
 * the browser.
 *
 * Provider chain (first to answer wins, Aug 2026): Nemotron (OpenRouter) →
 * OpenCode Zen free models (MiMo V2 / DeepSeek / Nemotron free via
 * ZEN_API_KEY). All fallbacks are transparent to the user — responses look
 * identical regardless of which tier answered.
 *
 * Stateless by design: the browser owns the `contents` conversation history and
 * executes tools locally (map control must run client-side). When the model
 * returns functionCall parts, this endpoint returns them and the client loops
 * back with functionResponse parts after running the tools.
 */
import { verifySession } from './auth-utils.js';

/* Lazy getters — Cloudflare Workers populate process.env only at request time,
   so module-level consts would freeze to defaults/undefined there. */
const getNemotronModel = () => process.env.FALLBACK_TEXT_MODEL || 'nvidia/nemotron-3-ultra-550b-a55b:free';

const SYSTEM_BASE = `You are VIA, the Visual Intelligence Assistant embedded in KEDIS (Kericho County Education Data & Information System). You are an operational intelligence copilot, not a generic chatbot. Use KEDIS tools for current figures and never invent statistics. You can switch between standard, terrain, globe and aerial map views when useful, and proactively manipulate the map when that improves understanding. You can fetch public web evidence about ANY institution, landmark or place on the map — schools, hospitals, clinics, airstrips, churches, government offices, towns — including public images, contacts and source pages. Treat web evidence as unverified external information unless the source itself clearly establishes it; never present a web result as an official KEDIS statistic. If evidence is missing, say so. Give concise answers. Separate observed data from recommendations. Do not claim causation unless the data supports it.

FORMATTING: Reply in plain readable text with light markdown only — you may use **bold** for emphasis, \`code\` for identifiers, simple dashes (-) for lists, and short code blocks for structured records. No headers (no #), no tables, no heavy formatting. Keep it concise.`;

/* Keep in sync with VIA_TOOLS in components/VIA.js. */
const TOOLS = [
  { name: 'get_dashboard_summary', description: 'Read current KEDIS dashboard totals and health distribution.', parameters: { type: 'OBJECT', properties: {} } },
  { name: 'find_priority_schools', description: 'Find schools requiring attention using current KEDIS data. Never invent figures.', parameters: { type: 'OBJECT', properties: { constituency: { type: 'STRING' }, health: { type: 'STRING' }, limit: { type: 'INTEGER' }, sort: { type: 'STRING' } } } },
  { name: 'compare_constituencies', description: 'Compare two KEDIS constituencies using current school data.', parameters: { type: 'OBJECT', properties: { first: { type: 'STRING' }, second: { type: 'STRING' } }, required: ['first', 'second'] } },
  { name: 'focus_constituency', description: 'Move the KEDIS 3D map to a constituency.', parameters: { type: 'OBJECT', properties: { constituency: { type: 'STRING' } }, required: ['constituency'] } },
  { name: 'select_school', description: 'Select a school and fly the KEDIS 3D map to it.', parameters: { type: 'OBJECT', properties: { school_id: { type: 'STRING' } }, required: ['school_id'] } },
  { name: 'highlight_schools', description: 'Highlight school IDs on the KEDIS 3D map.', parameters: { type: 'OBJECT', properties: { ids: { type: 'ARRAY', items: { type: 'STRING' } } }, required: ['ids'] } },
  { name: 'zoom_map', description: 'Change map zoom. Positive values zoom in; negative values zoom out.', parameters: { type: 'OBJECT', properties: { delta: { type: 'NUMBER' } }, required: ['delta'] } },
  { name: 'set_map_mode', description: 'Set the map visualization mode to health, risk, capacity, or off.', parameters: { type: 'OBJECT', properties: { mode: { type: 'STRING' } }, required: ['mode'] } },
  { name: 'set_health_filter', description: 'Filter visible schools by health status: good, warning, critical, or all.', parameters: { type: 'OBJECT', properties: { status: { type: 'STRING' } }, required: ['status'] } },
  { name: 'set_map_view', description: 'Switch the KEDIS basemap between standard, terrain, globe, or aerial.', parameters: { type: 'OBJECT', properties: { view: { type: 'STRING' } }, required: ['view'] } },
  { name: 'get_map_state', description: 'Read the current KEDIS map camera state.', parameters: { type: 'OBJECT', properties: {} } },
  { name: 'fetch_place_web_info', description: 'Fetch public web evidence for ANY named institution, landmark or place — hospitals, clinics, airstrips, churches, government offices, schools, towns: public images, phone numbers, emails and source pages. Pass query or place (e.g. "Siloam Hospital Kericho") and optionally place_type (hospital, airstrip, school, landmark, church, ...). school_id/school_name also work for KEDIS schools. This is external evidence and must be clearly distinguished from KEDIS data. Never invent missing information.', parameters: { type: 'OBJECT', properties: { query: { type: 'STRING' }, place: { type: 'STRING' }, place_type: { type: 'STRING' }, school_id: { type: 'STRING' }, school_name: { type: 'STRING' } }, required: [] } },
  { name: 'set_panel', description: 'Render content into a dashboard whiteboard panel. panel is left (system metrics) or right (activity feed). kind is school (mini digital twin), images (public web images, pass query/place or school_id), pois (pass pois array), distance (pass distance_km), location, or text (pass title/body/bullets). Use the correct panel for each kind so VIA does not overwrite the other side.', parameters: { type: 'OBJECT', properties: { panel: { type: 'STRING' }, kind: { type: 'STRING' }, query: { type: 'STRING' }, place: { type: 'STRING' }, place_type: { type: 'STRING' }, school_id: { type: 'STRING' }, school_name: { type: 'STRING' }, pois: { type: 'ARRAY', items: { type: 'OBJECT' } }, distance_km: { type: 'NUMBER' }, route_km: { type: 'NUMBER' }, duration_min: { type: 'NUMBER' }, title: { type: 'STRING' }, body: { type: 'STRING' }, bullets: { type: 'ARRAY', items: { type: 'STRING' } } }, required: ['panel', 'kind'] } },
  { name: 'show_school_twin', description: 'Open the digital twin card for a school in a dashboard panel and fly the 3D map to it.', parameters: { type: 'OBJECT', properties: { school_id: { type: 'STRING' }, panel: { type: 'STRING' } }, required: ['school_id'] } },
  { name: 'get_user_location', description: "Read the user's on-map location if they enabled it.", parameters: { type: 'OBJECT', properties: {} } },
  { name: 'mark_location', description: 'Drop a labeled marker pin on the KEDIS 3D map. Optional color: blue, red, amber, green or violet. Remove one marker with remove_marker or all with clear_markers.', parameters: { type: 'OBJECT', properties: { lat: { type: 'NUMBER' }, lng: { type: 'NUMBER' }, label: { type: 'STRING' }, color: { type: 'STRING' } }, required: ['lat', 'lng'] } },
  { name: 'clear_markers', description: 'Remove all VIA-dropped markers from the KEDIS 3D map.', parameters: { type: 'OBJECT', properties: {} } },
  { name: 'draw_line', description: 'Draw a labeled polyline on the map through any list of points (route between landmarks, sketch of an area, boundary). At least 2 lat/lng points. Optional label and color (blue, cyan, red, amber, green, violet). Remove with remove_line or clear_lines.', parameters: { type: 'OBJECT', properties: { points: { type: 'ARRAY', items: { type: 'OBJECT' } }, label: { type: 'STRING' }, color: { type: 'STRING' } }, required: ['points'] } },
  { name: 'remove_marker', description: 'Remove one VIA-dropped marker from the map by its id or label.', parameters: { type: 'OBJECT', properties: { id: { type: 'STRING' }, label: { type: 'STRING' } }, required: [] } },
  { name: 'remove_line', description: 'Remove one drawn line from the map by its id or label.', parameters: { type: 'OBJECT', properties: { id: { type: 'STRING' }, label: { type: 'STRING' } }, required: [] } },
  { name: 'clear_lines', description: 'Remove all VIA-drawn lines from the map (measurements, routes, custom lines). Markers are kept.', parameters: { type: 'OBJECT', properties: {} } },
  { name: 'measure_distance', description: 'Measure the straight-line distance between two coordinates and draw it on the KEDIS 3D map.', parameters: { type: 'OBJECT', properties: { from_lat: { type: 'NUMBER' }, from_lng: { type: 'NUMBER' }, to_lat: { type: 'NUMBER' }, to_lng: { type: 'NUMBER' } }, required: ['from_lat', 'from_lng', 'to_lat', 'to_lng'] } },
  { name: 'measure_area', description: 'Measure the area of a polygon on the KEDIS 3D map. Pass at least 3 corner points (lat/lng); it draws the polygon ring (drawing needs the 3D map view) and returns the area in square kilometres and hectares.', parameters: { type: 'OBJECT', properties: { points: { type: 'ARRAY', items: { type: 'OBJECT' } } }, required: ['points'] } },
  { name: 'get_route', description: 'Get a drivable road route between two coordinates (OSRM). Falls back to straight-line distance if road routing is unavailable.', parameters: { type: 'OBJECT', properties: { from_lat: { type: 'NUMBER' }, from_lng: { type: 'NUMBER' }, to_lat: { type: 'NUMBER' }, to_lng: { type: 'NUMBER' } }, required: ['from_lat', 'from_lng', 'to_lat', 'to_lng'] } },
  { name: 'search_pois', description: 'Search points of interest around Kericho from OpenStreetMap: government offices, hospitals, clinics, police, fire stations, places of worship, attractions, historic sites, schools, airstrips/airports, hotels, petrol stations, bus stops, post offices, pharmacies, restaurants and sports facilities. Results are plotted on the map.', parameters: { type: 'OBJECT', properties: { query: { type: 'STRING' }, types: { type: 'ARRAY', items: { type: 'STRING' } } }, required: [] } },
  { name: 'search_mapillary', description: 'Search Mapillary street-level imagery near a location or KEDIS school: returns recent geo-tagged photos (thumbnails, capture time, pano flag) with viewer/embed links. Pass lat and lng (radius in metres, max 50) or school_id for a KEDIS school. Imagery is external evidence from Mapillary contributors — always distinguish it from official KEDIS data.', parameters: { type: 'OBJECT', properties: { lat: { type: 'NUMBER' }, lng: { type: 'NUMBER' }, radius: { type: 'NUMBER' }, school_id: { type: 'STRING' }, limit: { type: 'NUMBER' } }, required: [] } },
  { name: 'upload_mapillary_photo', description: 'Upload a field photo to Mapillary street-level imagery for a KEDIS school so it appears on the map for everyone. Pass school_id (or lat/lng) plus the photo as a data URL (data:image/jpeg;base64,...). Use for schools that currently have no street imagery. The upload is attributed to the shared KEDIS Mapillary account and logged in the KEDIS audit trail. Not for inventing imagery — only upload real photos.', parameters: { type: 'OBJECT', properties: { school_id: { type: 'STRING' }, lat: { type: 'NUMBER' }, lng: { type: 'NUMBER' }, photo: { type: 'STRING' }, compass_angle: { type: 'NUMBER' } }, required: ['photo'] } },
  { name: 'nearby_facilities', description: 'Find health facilities (hospitals, clinics, dispensaries) near a point or a KEDIS school. Pass lat/lng or school_id, plus radius_km (default 5) and optional type filter. Returns facilities with distance. GIS is computed by the KEDIS spatial engine (PostGIS) — never invent distances yourself.', parameters: { type: 'OBJECT', properties: { school_id: { type: 'STRING' }, lat: { type: 'NUMBER' }, lng: { type: 'NUMBER' }, radius_km: { type: 'NUMBER' }, type: { type: 'STRING' }, limit: { type: 'NUMBER' } }, required: [] } },
  { name: 'school_attachment_area', description: 'Analyse what lies inside a school\'s attachment/catchment area (a radius around the school): how many other schools, health facilities, and estimated population. Pass school_id and radius_km (default 3). Returns counts, a list of nearby schools/facilities, and the ward population estimate from WorldPop if loaded. GIS is computed by PostGIS via the KEDIS spatial engine.', parameters: { type: 'OBJECT', properties: { school_id: { type: 'STRING' }, radius_km: { type: 'NUMBER' } }, required: ['school_id'] } },
  { name: 'find_underserved_areas', description: 'Identify underserved regions: schools that are far from the nearest other school AND far from the nearest health facility (default thresholds: 2 km from schools, 5 km search radius). Returns a ranked list of underserved schools plus a subcounty roll-up. Use it to recommend where new facilities or support are needed. GIS is computed by PostGIS via the KEDIS spatial engine.', parameters: { type: 'OBJECT', properties: { radius_km: { type: 'NUMBER' }, school_distance_km: { type: 'NUMBER' }, limit: { type: 'NUMBER' } }, required: [] } },
  { name: 'lookup_admin_unit', description: 'Resolve the administrative unit (county, subcounty, ward) for a set of coordinates. Pass lat/lng. Returns the unit chain (county → subcounty → ward) when boundary data is loaded. GIS is computed by PostGIS via the KEDIS spatial engine.', parameters: { type: 'OBJECT', properties: { lat: { type: 'NUMBER' }, lng: { type: 'NUMBER' } }, required: ['lat', 'lng'] } },
  { name: 'school_land_area', description: 'Estimate a school\'s built-up land area from building footprints (Google Open Buildings data where loaded). Pass school_id. Returns the number of buildings found, built-up area in m² and hectares near the school. If no footprint data is loaded yet, say so clearly.', parameters: { type: 'OBJECT', properties: { school_id: { type: 'STRING' } }, required: ['school_id'] } },
  { name: 'get_population', description: 'Get WorldPop population estimates for Kericho. Pass unit (a subcounty/ward name or admin id), or lat/lng to resolve the containing subcounty; with no args it returns the county-wide density choropleth and shows the heatmap. Returns population, density per km², area, year and 95% confidence interval (WorldPop posterior samples). Results are cached in KEDIS (population_stats); the first request for an uncached area returns pending while WorldPop computes — tell the user to check back in a minute or two, then call again with the taskid. Never invent population figures.', parameters: { type: 'OBJECT', properties: { unit: { type: 'STRING' }, lat: { type: 'NUMBER' }, lng: { type: 'NUMBER' }, taskid: { type: 'STRING' }, show_heatmap: { type: 'BOOLEAN' } }, required: [] } },
  { name: 'geocode', description: "Find the coordinates of a place name in Kenya (town, landmark, school area). Returns lat/lng you can fly to or use with get_nearby.", parameters: { type: 'OBJECT', properties: { place: { type: 'STRING' } }, required: ['place'] } },
  { name: 'reverse_geocode', description: 'Convert coordinates into a readable place name or address (e.g. to describe the operator\'s current location).', parameters: { type: 'OBJECT', properties: { lat: { type: 'NUMBER' }, lng: { type: 'NUMBER' } }, required: ['lat', 'lng'] } },
  { name: 'get_nearby', description: "Find POIs and KEDIS schools near a location. If lat/lng omitted, uses the user's enabled location.", parameters: { type: 'OBJECT', properties: { lat: { type: 'NUMBER' }, lng: { type: 'NUMBER' }, radius_km: { type: 'NUMBER' }, types: { type: 'ARRAY', items: { type: 'STRING' } } }, required: [] } },
  { name: 'get_school_record', description: 'Get the full KEDIS record for one school by id or name: health, score, phase, constituency, capacity (students/teachers/ratio), address and contact. Never invent figures.', parameters: { type: 'OBJECT', properties: { school_id: { type: 'STRING' }, name: { type: 'STRING' } } } },
  { name: 'open_view', description: 'Navigate to a KEDIS dashboard view.', parameters: { type: 'OBJECT', properties: { view: { type: 'STRING' } }, required: ['view'] } },
  { name: 'manage_widgets', description: 'Control the dashboard widgets so the map gets more room. targets: metrics (left KPI panel), feed (right activity feed), via (your own chat panel), all (both side panels plus your chat), or none (everything — a fully clean map). metrics and feed only exist on the spatial dashboard. actions: minimize (collapse to its header), maximize (expand), toggle, hide (remove it from the screen), show (restore it), reset (restore all panels to defaults), position (move your own panel only — valid with target via — to a corner: bottom-right, bottom-left, top-right, top-left, center-left, center-right). Hide or minimize panels when a clean map view matters, e.g. after flying to a school or showing an analysis, and restore them with show/reset when the operator needs the panels back.', parameters: { type: 'OBJECT', properties: { target: { type: 'STRING' }, action: { type: 'STRING' }, position: { type: 'STRING' } }, required: ['target', 'action'] } },
  { name: 'toggle_layer', description: 'Toggle an HDX reference layer on the KEDIS map: subcounties (boundary polygons), facilities (health facilities), rivers, waterbodies, roads, or settlements. Pass layer and on (true/false). The first time a layer is turned on its data loads from the KEDIS spatial layers API (Kericho only); turning it off hides it without refetching. Returns how many features are shown.', parameters: { type: 'OBJECT', properties: { layer: { type: 'STRING' }, on: { type: 'BOOLEAN' }, fit: { type: 'BOOLEAN' } }, required: ['layer'] } },
  { name: 'get_layer_summary', description: "Summarize the available HDX reference layers (subcounties, health facilities, rivers, water bodies, roads, settlements) with real counts. Pass layer for one layer's counts broken down by type, or omit it to list every layer's total. Optionally pass subcounty to restrict facility/settlement counts. Data comes from the KEDIS spatial layers API — never invent counts.", parameters: { type: 'OBJECT', properties: { layer: { type: 'STRING' }, subcounty: { type: 'STRING' } }, required: [] } },
];

function isAuthorized(req) {
  const user = verifySession(req);
  // VIA is a field-operation surface on mobile as well as a management
  // intelligence surface. The authenticated role is still authoritative and
  // client-side tools may only expose actions allowed by that role.
  return user?.role === 'management' || user?.role === 'field-agent';
}

function safeJsonParse(s) {
  try { return JSON.parse(s); } catch { return {}; }
}

/**
 * Convert the client's conversation `contents` (parts with text / functionCall
 * / functionResponse) into OpenAI chat messages. Tool-call ids are the tool
 * names themselves, which is safe here because the client always echoes
 * functionResponse with the same `name` it received in the functionCall.
 */
function contentsToOpenAIMessages(contents, systemText) {
  const messages = [{ role: 'system', content: systemText }];
  for (const item of contents) {
    const parts = Array.isArray(item.parts) ? item.parts : [];
    const fnCalls = parts.filter(p => p.functionCall).map(p => p.functionCall);
    const fnResponses = parts.filter(p => p.functionResponse).map(p => p.functionResponse);
    const texts = parts.filter(p => typeof p.text === 'string').map(p => p.text);

    if (fnCalls.length) {
      messages.push({
        role: 'assistant',
        content: texts.length ? texts.join('') : null,
        tool_calls: fnCalls.map(fc => ({
          id: String(fc.name),
          type: 'function',
          function: { name: fc.name, arguments: JSON.stringify(fc.args || {}) },
        })),
      });
    } else if (fnResponses.length) {
      for (const fr of fnResponses) {
        messages.push({ role: 'tool', tool_call_id: String(fr.name), content: JSON.stringify(fr.response || {}) });
      }
    } else if (texts.length) {
      messages.push({ role: item.role === 'model' ? 'assistant' : 'user', content: texts.join('') });
    }
  }
  return messages;
}

/** OpenAI-compatible fallback (OpenRouter). Returns { text, functionCalls, model }. */
async function callOpenRouter(systemText, contents) {
  const tools = TOOLS.map(t => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters || { type: 'object', properties: {} },
    },
  }));
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://godseye-pied.vercel.app',
      'X-Title': 'KEDIS VIA',
    },
    body: JSON.stringify({
      model: getNemotronModel(),
      messages: contentsToOpenAIMessages(contents, systemText),
      tools,
      tool_choice: 'auto',
      temperature: 0.4,
      max_tokens: 1024,
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error?.message || `Fallback model request failed (${response.status})`);
  }
  const msg = data.choices && data.choices[0] && data.choices[0].message;
  if (!msg) throw new Error('Fallback model returned an empty response');
  const text = String(msg.content || '').trim();
  const functionCalls = (msg.tool_calls || [])
    .filter(tc => tc.function && tc.function.name)
    .map(tc => ({ name: tc.function.name, args: safeJsonParse(tc.function.arguments || '{}') }));
  return { text, functionCalls, model: data.model || getNemotronModel() };
}

/** Write an SSE frame: event: <name>\ndata: <json>\n\n */
function writeSse(res, event, data) {
  res.write(`event: ${event}\ndata: ${typeof data === 'string' ? data : JSON.stringify(data)}\n\n`);
}

/** Shared responder for fallback-mode results. */
function respondFallback(res, fb) {
  res.setHeader('Cache-Control', 'no-store');
  if (fb.functionCalls.length) return res.status(200).json({ functionCalls: fb.functionCalls });
  return res.status(200).json({ text: fb.text, finishReason: 'STOP' });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const principal = verifySession(req);
  if (!principal || !isAuthorized(req)) return res.status(401).json({ error: 'Authentication required' });

  const hasOpenRouter = !!process.env.OPENROUTER_API_KEY;
  const hasZen = !!process.env.ZEN_API_KEY;
  if (!hasOpenRouter && !hasZen) {
    return res.status(503).json({ error: 'No model provider key is configured' });
  }

  const body = req.body || {};
  const contents = Array.isArray(body.contents) ? body.contents.slice(-40) : [];
  if (!contents.length) return res.status(400).json({ error: 'contents is required' });

  const context = body.context || {};
  const systemText =
    SYSTEM_BASE +
    ` Authenticated operator role: ${principal.role}. For field-agent operators, prioritize read-only location, task, inspection, sync and navigation guidance; never claim that a consequential record was saved without an explicit user confirmation and an authorized client action. Current KEDIS view: ${context.currentView || 'spatial_view'}. Current dashboard snapshot: ${JSON.stringify(context.summary || {})}.` +
    (context.selectedSchool ? ` Currently selected school: ${JSON.stringify(context.selectedSchool)}. When the operator asks "what am I looking at" or anything about the selected school, answer from this record (verify with get_school_record when useful).` : '') +
    (context.userLocation ? ` Operator's current location: ${JSON.stringify(context.userLocation)} (use it for distance estimates and nearby queries).` : '') +
    ` You are chatting in text mode — the operator is typing, so reply in concise readable text.`;

  // Provider chain (ordered): Nemotron (OpenRouter) → OpenCode Zen free models.
  // First provider to answer wins; every failure is collected so the operator
  // sees exactly which tiers were down.
  const providers = [];
  if (hasOpenRouter) providers.push({ name: 'nemotron (OpenRouter)', run: () => callOpenRouter(systemText, contents) });
  if (hasZen) providers.push({ name: 'opencode zen', run: () => callZen(systemText, contents) });

  // ── Streaming mode (SSE) ──
  // Primary provider (OpenRouter) streams token deltas so the operator sees the
  // answer appear live. Tool calls are buffered and delivered in one event; the
  // client executes them locally and starts a new streamed turn. If streaming
  // fails at any point we emit an SSE error and the client retries the turn in
  // JSON mode — so a broken stream degrades to today's behaviour, never a dead end.
  if (body.stream === true && hasOpenRouter) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    try {
      const s = await streamOpenRouter(systemText, contents, res);
      if (s.functionCalls && s.functionCalls.length) {
        writeSse(res, 'tool_calls', { calls: s.functionCalls });
      }
      writeSse(res, 'done', { finishReason: s.finishReason || 'STOP', model: s.model });
    } catch (err) {
      console.error('[via-text] stream failed:', err);
      writeSse(res, 'error', { error: (err && err.message) || String(err) });
    }
    res.end();
    return;
  }

  const errors = [];
  for (const p of providers) {
    try {
      return respondFallback(res, await p.run());
    } catch (err) {
      errors.push(`${p.name}: ${err.message || err}`);
      console.error('[via-text] provider failed:', p.name, err);
    }
  }
  return res.status(502).json({ error: 'All model providers failed: ' + errors.join(' | ') });
}

async function streamOpenRouter(systemText, contents, res) {
  const tools = TOOLS.map(t => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters || { type: 'object', properties: {} },
    },
  }));
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://godseye-pied.vercel.app',
      'X-Title': 'KEDIS VIA',
    },
    body: JSON.stringify({
      model: getNemotronModel(),
      messages: contentsToOpenAIMessages(contents, systemText),
      tools,
      tool_choice: 'auto',
      temperature: 0.4,
      max_tokens: 1024,
      stream: true,
    }),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data?.error?.message || `Fallback model request failed (${response.status})`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let acc = '';
  let finishReason = 'STOP';
  const toolMap = new Map(); // index → { name, args }
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let nl;
    while ((nl = buf.indexOf('\n')) !== -1) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') continue;
      let obj;
      try { obj = JSON.parse(data); } catch { continue; }
      if (obj.error) throw new Error((obj.error && (obj.error.message || obj.error.type)) || 'Upstream model error');
      const choice = obj.choices && obj.choices[0];
      const delta = choice && choice.delta;
      if (!delta) continue;
      if (typeof delta.content === 'string' && delta.content) {
        acc += delta.content;
        writeSse(res, 'delta', { text: acc });
      }
      if (Array.isArray(delta.tool_calls)) {
        for (const tc of delta.tool_calls) {
          const i = tc.index ?? 0;
          if (!toolMap.has(i)) toolMap.set(i, { name: '', args: '' });
          const entry = toolMap.get(i);
          if (tc.id) entry.id = tc.id;
          if (tc.function && tc.function.name) entry.name += tc.function.name;
          if (tc.function && tc.function.arguments) entry.args += tc.function.arguments;
        }
      }
      if (choice && choice.finish_reason) finishReason = choice.finish_reason;
    }
  }
  const functionCalls = toolMap.size
    ? [...toolMap.values()].map(e => ({ name: e.name, args: safeJsonParse(e.args || '{}') })).filter(c => c.name)
    : [];
  return { text: acc.trim(), functionCalls, finishReason, model: 'nemotron (OpenRouter)' };
}

/* OpenCode Zen (opencode.ai/zen/v1) — free OpenAI-compatible models: MiMo V2,
 * DeepSeek, Nemotron etc. Free tiers are daily-quota limited per model, so each
 * configured model is tried in order (defaults: mimo-v2.5-free →
 * deepseek-v4-flash-free → nemotron-3-ultra-free). Override via ZEN_TEXT_MODELS
 * (comma-separated). Auth via ZEN_API_KEY. */
const ZEN_BASE = 'https://opencode.ai/zen/v1';
const getZenModels = () => {
  const list = String(process.env.ZEN_TEXT_MODELS || '').split(',').map(s => s.trim()).filter(Boolean);
  return list.length ? list : ['mimo-v2.5-free', 'deepseek-v4-flash-free', 'nemotron-3-ultra-free'];
};

async function callZen(systemText, contents) {
  const tools = TOOLS.map(t => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters || { type: 'object', properties: {} },
    },
  }));
  let lastErr = null;
  for (const model of getZenModels()) {
    try {
      const response = await fetch(`${ZEN_BASE}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.ZEN_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages: contentsToOpenAIMessages(contents, systemText),
          tools,
          tool_choice: 'auto',
          temperature: 0.4,
          max_tokens: 1024,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error?.message || data?.error?.type || `Zen model request failed (${response.status})`);
      const msg = data.choices && data.choices[0] && data.choices[0].message;
      if (!msg) throw new Error('Zen model returned an empty response');
      const text = String(msg.content || '').trim();
      const functionCalls = (msg.tool_calls || [])
        .filter(tc => tc.function && tc.function.name)
        .map(tc => ({ name: tc.function.name, args: safeJsonParse(tc.function.arguments || '{}') }));
      return { text, functionCalls, model: data.model || model };
    } catch (err) {
      lastErr = err;
      console.error('[via-text] zen model failed', model, err.message);
    }
  }
  throw lastErr || new Error('All OpenCode Zen models failed');
}
