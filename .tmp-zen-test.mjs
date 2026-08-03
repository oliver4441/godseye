import jwt from 'jsonwebtoken';
import handler from './api/via-text.js';

let pass = 0, fail = 0;
const ok = (cond, name) => { if (cond) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name); } };

process.env.JWT_SECRET = ''; // fall back to dev secret used to sign below
process.env.OPENROUTER_API_KEY = 'sk-or';
process.env.ENABLE_GEMINI = '1';
process.env.GEMINI_API_KEY = 'gkey';
process.env.ZEN_API_KEY = 'sk-zen';

const token = jwt.sign({ userId: 1, email: 'admin@gov.ke', role: 'management' }, 'kedis-dev-secret-change-in-production');
const makeReq = () => ({
  method: 'POST',
  headers: { authorization: `Bearer ${token}` },
  body: { contents: [{ role: 'user', parts: [{ text: 'hi' }] }], context: { currentView: 'spatial_view', summary: {} } },
});
const makeRes = () => ({ setHeader: () => {}, status: c => ({ json: b => ({ __status: c, __body: b }) }) });

const jsonResp = obj => new Response(JSON.stringify(obj), { status: 200, headers: { 'Content-Type': 'application/json' } });

async function run(scenario) {
  const calls = [];
  globalThis.fetch = async (url, opts) => {
    const u = String(url);
    const model = opts?.body ? (JSON.parse(opts.body).model || null) : null;
    calls.push({ u, model });
    if (u.includes('openrouter.ai')) {
      if (scenario.nemotron === 'fail') return new Response(JSON.stringify({ error: { message: 'nemotron quota' } }), { status: 429 });
      return jsonResp({ choices: [{ message: { content: 'NEMOTRON OK' } }], model: 'nemotron' });
    }
    if (u.includes('generativelanguage')) {
      if (scenario.gemini === 'fail') return new Response(JSON.stringify({ error: { message: 'gemini fail' } }), { status: 400 });
      return jsonResp({ candidates: [{ content: { parts: [{ text: 'GEMINI OK' }] } }] });
    }
    if (u.includes('opencode.ai')) {
      if (model === 'mimo-v2.5-free' && scenario.zenFirstFails) {
        return new Response(JSON.stringify({ type: 'error', error: { type: 'FreeUsageLimitError', message: 'Rate limit exceeded' } }), { status: 429 });
      }
      if (scenario.zen === 'fail') return new Response(JSON.stringify({ error: { message: 'zen fail' } }), { status: 500 });
      return jsonResp({ choices: [{ message: { content: 'ZEN OK via ' + model } }], model });
    }
    throw new Error('unexpected URL ' + u);
  };
  const out = await handler(makeReq(), makeRes());
  return { out, calls };
}

// 1. nemotron succeeds → wins immediately
{
  const { out, calls } = await run({});
  ok(out.__status === 200 && out.__body.text === 'NEMOTRON OK', 'nemotron wins first');
  ok(calls.length === 1 && calls[0].u.includes('openrouter'), 'only nemotron called');
}

// 2. nemotron fails → gemini succeeds
{
  const { out, calls } = await run({ nemotron: 'fail' });
  ok(out.__status === 200 && out.__body.text === 'GEMINI OK', 'gemini fallback wins');
  ok(calls.length === 2 && calls[1].u.includes('generativelanguage'), 'chain order nemotron→gemini');
}

// 3. nemotron + gemini fail → zen (opencode) answers, default model first
{
  const { out, calls } = await run({ nemotron: 'fail', gemini: 'fail' });
  ok(out.__status === 200 && out.__body.text === 'ZEN OK via mimo-v2.5-free', 'zen fallback wins with mimo-v2.5-free');
  ok(calls.length === 3 && calls[2].u.includes('opencode.ai'), 'chain reaches zen third');
  ok(calls[2].model === 'mimo-v2.5-free', 'zen default model is mimo-v2.5-free');
}

// 4. zen model-list fallback: mimo quota'd → deepseek answers
{
  const { out, calls } = await run({ nemotron: 'fail', gemini: 'fail', zenFirstFails: true });
  const zenCalls = calls.filter(c => c.u.includes('opencode.ai'));
  ok(out.__status === 200 && out.__body.text === 'ZEN OK via deepseek-v4-flash-free', 'zen falls to deepseek-v4-flash-free');
  ok(zenCalls.length === 2 && zenCalls[0].model === 'mimo-v2.5-free' && zenCalls[1].model === 'deepseek-v4-flash-free', 'zen tries models in order');
}

// 5. all three providers fail → 502 with all errors listed
{
  const { out, calls } = await run({ nemotron: 'fail', gemini: 'fail', zen: 'fail' });
  ok(out.__status === 502 && out.__body.error.includes('All model providers failed'), '502 with aggregate error');
  ok(out.__body.error.includes('nemotron (OpenRouter)') && out.__body.error.includes('gemini') && out.__body.error.includes('opencode zen'), 'error names all providers');
}

// 6. no zen key → zen not attempted
{
  const saved = process.env.ZEN_API_KEY;
  delete process.env.ZEN_API_KEY;
  const { out, calls } = await run({ nemotron: 'fail', gemini: 'fail' });
  process.env.ZEN_API_KEY = saved;
  ok(out.__status === 502 && !out.__body.error.includes('opencode zen'), 'zen skipped when no key');
  ok(!calls.some(c => c.u.includes('opencode.ai')), 'no zen calls without key');
}

// 7. function-call response passes through (zen tool_calls)
{
  const calls = [];
  globalThis.fetch = async (url, opts) => {
    calls.push(String(url));
    if (String(url).includes('openrouter.ai')) return new Response(JSON.stringify({ error: { message: 'x' } }), { status: 429 });
    if (String(url).includes('generativelanguage')) return new Response(JSON.stringify({ error: { message: 'x' } }), { status: 400 });
    return jsonResp({ choices: [{ message: { content: null, tool_calls: [{ id: 'call-1', type: 'function', function: { name: 'get_school_record', arguments: '{"school_id":"1"}' } }] } }], model: 'mimo-v2.5-free' });
  };
  const out = await handler(makeReq(), makeRes());
  ok(out.__status === 200 && Array.isArray(out.__body.functionCalls) && out.__body.functionCalls[0].name === 'get_school_record', 'zen tool_calls forwarded');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
