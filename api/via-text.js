/**
 * KEDIS — VIA text mode (REST)
 *
 * Server-side model proxy so Firefox users (and anyone without a working
 * Live-API WebSocket) can talk to VIA by typing. The model key never reaches
 * the browser.
 *
 * Provider fallback chain (added Aug 2026): Gemini generateContent is primary.
 * On quota/rate-limit (HTTP 429, RESOURCE_EXHAUSTED) or network failure, the
 * request automatically retries through an OpenAI-compatible fallback provider
 * (OpenRouter) so VIA keeps working when the Gemini quota is exhausted.
 * Responses from the fallback carry `provider: 'fallback'` + `model` so the UI
 * can show which model answered.
 *
 * Stateless by design: the browser owns the `contents` conversation history and
 * executes tools locally (map control must run client-side). When the model
 * returns functionCall parts, this endpoint returns them and the client loops
 * back with functionResponse parts after running the tools.
 */
import { verifySession } from './auth-utils.js';

const MODEL = process.env.GEMINI_TEXT_MODEL || 'gemini-2.5-flash';
const FALLBACK_MODEL = process.env.FALLBACK_TEXT_MODEL || 'nvidia/nemotron-3-ultra-550b-a55b:free';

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

function safeJsonParse(s) {
  try { return JSON.parse(s); } catch { return {}; }
}

/**
 * Convert Gemini `contents` (parts with text / functionCall / functionResponse)
 * into OpenAI chat messages. Tool-call ids are the tool names themselves, which
 * is safe here because the client always echoes functionResponse with the same
 * `name` it received in the functionCall.
 */
function geminiToOpenAIMessages(contents, systemText) {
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
      model: FALLBACK_MODEL,
      messages: geminiToOpenAIMessages(contents, systemText),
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
  return { text, functionCalls, model: data.model || FALLBACK_MODEL };
}

/** Shared responder for fallback-mode results. */
function respondFallback(res, fb) {
  res.setHeader('Cache-Control', 'no-store');
  if (fb.functionCalls.length) return res.status(200).json({ functionCalls: fb.functionCalls, provider: 'fallback', model: fb.model });
  return res.status(200).json({ text: fb.text, finishReason: 'STOP', provider: 'fallback', model: fb.model });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!isAuthorized(req)) return res.status(401).json({ error: 'Authentication required' });

  const hasGemini = !!process.env.GEMINI_API_KEY;
  const hasFallback = !!process.env.OPENROUTER_API_KEY;
  if (!hasGemini && !hasFallback) {
    return res.status(503).json({ error: 'No model provider key is configured' });
  }

  const body = req.body || {};
  const contents = Array.isArray(body.contents) ? body.contents.slice(-40) : [];
  if (!contents.length) return res.status(400).json({ error: 'contents is required' });

  const context = body.context || {};
  const systemText =
    SYSTEM_BASE +
    ` Current KEDIS view: ${context.currentView || 'spatial_view'}. Current dashboard snapshot: ${JSON.stringify(context.summary || {})}.` +
    ` You are chatting in text mode — the operator is typing, so reply in concise readable text.`;

  // Fallback-only mode (no Gemini key configured at all)
  if (!hasGemini) {
    try {
      return respondFallback(res, await callOpenRouter(systemText, contents));
    } catch (fbErr) {
      console.error('[via-text] fallback-only error', fbErr);
      return res.status(502).json({ error: fbErr.message || 'Fallback model request failed' });
    }
  }

  const geminiBody = {
    systemInstruction: { parts: [{ text: systemText }] },
    contents,
    tools: [{ functionDeclarations: TOOLS }],
    generationConfig: { temperature: 0.4, maxOutputTokens: 1024 },
  };

  let response;
  try {
    response = await fetch(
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
  } catch (fetchErr) {
    // Network-level failure — retry through fallback if available
    if (hasFallback) {
      try {
        console.error('[via-text] gemini network error, falling back', fetchErr);
        return respondFallback(res, await callOpenRouter(systemText, contents));
      } catch (fbErr) {
        console.error('[via-text] fallback error', fbErr);
        return res.status(502).json({ error: fbErr.message || 'Fallback model request failed' });
      }
    }
    console.error('[via-text] error', fetchErr);
    return res.status(500).json({ error: 'VIA text mode failed to initialize' });
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const isQuota =
      response.status === 429 ||
      data.error?.status === 'RESOURCE_EXHAUSTED' ||
      /quota|rate limit|resource exhausted/i.test(data.error?.message || '');
    if (isQuota && hasFallback) {
      try {
        console.error(`[via-text] gemini quota (${response.status}), falling back`);
        return respondFallback(res, await callOpenRouter(systemText, contents));
      } catch (fbErr) {
        console.error('[via-text] fallback error', fbErr);
        return res.status(502).json({ error: data.error?.message || `Gemini request failed (${response.status})` });
      }
    }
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
}
