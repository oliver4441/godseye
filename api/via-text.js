/**
 * KEDIS — VIA text mode (REST)
 *
 * Server-side Gemini generateContent proxy so Firefox users (and anyone without
 * a working Live-API WebSocket) can talk to VIA by typing. The Gemini API key
 * never reaches the browser.
 *
 * Stateless by design: the browser owns the `contents` conversation history and
 * executes tools locally (map control must run client-side). When the model
 * returns functionCall parts, this endpoint returns them and the client loops
 * back with functionResponse parts after running the tools.
 */
import { verifySession } from './auth-utils.js';

const MODEL = process.env.GEMINI_TEXT_MODEL || 'gemini-2.5-flash';

const SYSTEM_BASE = `You are VIA, the Visual Intelligence Assistant embedded in KEDIS (Kericho County Education Data & Information System). You are an operational intelligence copilot, not a generic chatbot. Use KEDIS tools for current figures and never invent statistics. You can switch between standard, terrain, globe and aerial map views when useful, and proactively manipulate the map when that improves understanding. You can fetch public web evidence about a known school when useful, including images, contacts and source pages. Treat web evidence as unverified external information unless the source itself clearly establishes it; never present a web result as an official KEDIS statistic. If evidence is missing, say so. Give concise answers. Separate observed data from recommendations. Do not claim causation unless the data supports it.`;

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
  { name: 'fetch_school_web_info', description: 'Fetch public web evidence for a known school: public images, phone numbers, emails and source pages. This is external evidence and must be clearly distinguished from KEDIS data. Never invent missing information.', parameters: { type: 'OBJECT', properties: { school_id: { type: 'STRING' }, school_name: { type: 'STRING' } }, required: ['school_id', 'school_name'] } },
  { name: 'open_view', description: 'Navigate to a KEDIS dashboard view.', parameters: { type: 'OBJECT', properties: { view: { type: 'STRING' } }, required: ['view'] } },
];

function isAuthorized(req) {
  const user = verifySession(req);
  return user?.role === 'management';
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!isAuthorized(req)) return res.status(401).json({ error: 'Authentication required' });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: 'GEMINI_API_KEY is not configured' });

  const body = req.body || {};
  const contents = Array.isArray(body.contents) ? body.contents.slice(-40) : [];
  if (!contents.length) return res.status(400).json({ error: 'contents is required' });

  const context = body.context || {};
  const systemText =
    SYSTEM_BASE +
    ` Current KEDIS view: ${context.currentView || 'spatial_view'}. Current dashboard snapshot: ${JSON.stringify(context.summary || {})}.` +
    ` You are chatting in text mode — the operator is typing, so reply in concise readable text.`;

  const geminiBody = {
    systemInstruction: { parts: [{ text: systemText }] },
    contents,
    tools: [{ functionDeclarations: TOOLS }],
    generationConfig: { temperature: 0.4, maxOutputTokens: 1024 },
  };

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: 'POST',
        headers: {
          'x-goog-api-key': process.env.GEMINI_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(geminiBody),
      }
    );

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error('[via-text] gemini error', response.status, data.error?.message);
      return res.status(502).json({ error: data.error?.message || `Gemini request failed (${response.status})` });
    }

    const candidate = data.candidates && data.candidates[0];
    const parts = (candidate && candidate.content && candidate.content.parts) || [];
    const text = parts
      .filter(p => p.text)
      .map(p => p.text)
      .join('')
      .trim();
    const functionCalls = parts.filter(p => p.functionCall).map(p => p.functionCall);

    res.setHeader('Cache-Control', 'no-store');
    if (functionCalls.length) return res.status(200).json({ functionCalls });
    return res.status(200).json({ text, finishReason: candidate ? candidate.finishReason : 'UNKNOWN' });
  } catch (error) {
    console.error('[via-text] error', error);
    return res.status(500).json({ error: 'VIA text mode failed to initialize' });
  }
}
