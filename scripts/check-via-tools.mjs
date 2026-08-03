/**
 * KEDIS — VIA tool-list sync check
 * ----------------------------------
 * Asserts three tool surfaces agree on tool names:
 *
 *   1. `VIA_TOOLS` in components/VIA.js   — tools advertised client-side
 *   2. `TOOLS` in api/via-text.js         — tools advertised server-side to the model
 *   3. `executeVIA` switch in components/VIA.js — tools actually runnable client-side
 *
 * Why: the server only knows about tools it declares, and the client only
 * executes tools it has a `case` for. If any pair drifts, VIA either
 * advertises a tool it can't run (model makes a call → "unknown tool" error
 * loop) or hides a capability entirely.
 *
 * Extraction assumptions (keep in mind when editing the tool arrays):
 *   - Tool entries are `{ name: '...', ... }` with the name in single quotes.
 *   - The bracket-depth scan counts '[' / ']' inside string literals too, so
 *     tool descriptions must not contain unbalanced brackets.
 *   - Only `name: '...'` entries match — parameter keys like `name:` followed
 *     by `{` or `school_name:` are ignored, but a description containing the
 *     literal text `name: 'foo'` would be a false positive.
 *
 * Usage: node scripts/check-via-tools.mjs
 * Exits 0 when in sync, 1 when out of sync (CI-safe, zero external deps).
 */
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const FILES = [
  { path: 'components/VIA.js', arrayName: 'VIA_TOOLS', side: 'client' },
  { path: 'api/via-text.js', arrayName: 'TOOLS', side: 'server' },
];

/** Extract tool `name:` values from the array literal `const X = [ ... ];` */
function extractToolNames(src, arrayName) {
  const marker = `const ${arrayName} = [`;
  const start = src.indexOf(marker);
  if (start === -1) throw new Error(`Could not find '${marker}'`);

  const open = src.indexOf('[', start);
  let depth = 0;
  let end = -1;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '[') depth++;
    else if (src[i] === ']') {
      depth--;
      if (depth === 0) { end = i; break; }
    }
  }
  if (end === -1) throw new Error(`Unbalanced '[' in ${arrayName} array`);

  const body = src.slice(open + 1, end);
  const names = [...body.matchAll(/name:\s*'([^']+)'/g)].map(m => m[1]);
  if (!names.length) throw new Error(`No { name: '...' } entries found in ${arrayName}`);
  return names;
}

/** Every tool name must also have a runnable `case` in VIA's executeVIA switch. */
function extractExecutedToolNames(src) {
  const marker = 'async function executeVIA(';
  const start = src.indexOf(marker);
  if (start === -1) throw new Error("Could not find 'executeVIA' in components/VIA.js");
  return [...src.slice(start).matchAll(/case'([a-z_]+)':/g)].map(m => m[1]);
}

let failed = false;

const lists = {};
for (const f of FILES) {
  let src;
  try {
    src = readFileSync(join(root, f.path), 'utf8');
  } catch (e) {
    console.error(`✖ Cannot read ${f.path}: ${e.message}`);
    process.exit(1);
  }
  try {
    lists[f.side] = extractToolNames(src, f.arrayName);
  } catch (e) {
    console.error(`✖ Failed to parse ${f.path}: ${e.message}`);
    process.exit(1);
  }
}

const client = lists.client;
const server = lists.server;

// Duplicate names inside one side are always a bug.
for (const side of ['client', 'server']) {
  const seen = new Set();
  for (const name of lists[side]) {
    if (seen.has(name)) {
      console.error(`✖ Duplicate tool name '${name}' in ${side} list`);
      failed = true;
    }
    seen.add(name);
  }
}

// A tool declared but never runnable is a runtime "unknown tool" waiting to happen.
try {
  const executed = new Set(extractExecutedToolNames(readFileSync(join(root, 'components/VIA.js'), 'utf8')));
  for (const name of client) {
    if (!executed.has(name)) {
      console.error(`✖ Tool '${name}' is declared in VIA_TOOLS but has no 'case' in executeVIA — the client cannot run it`);
      failed = true;
    }
  }
} catch (e) {
  console.error(`✖ Failed to inspect executeVIA: ${e.message}`);
  process.exit(1);
}

const clientSet = new Set(client);
const serverSet = new Set(server);
const onlyClient = [...clientSet].filter(x => !serverSet.has(x));
const onlyServer = [...serverSet].filter(x => !clientSet.has(x));

if (onlyClient.length) {
  console.error(`✖ Tools in components/VIA.js but MISSING from api/via-text.js (server will not advertise them):`);
  for (const it of onlyClient) console.error(`    - ${it}`);
  failed = true;
}
if (onlyServer.length) {
  console.error(`✖ Tools in api/via-text.js but MISSING from components/VIA.js (client has no handler for them):`);
  for (const it of onlyServer) console.error(`    - ${it}`);
  failed = true;
}

if (failed) {
  console.error('\nVIA tool surfaces are OUT OF SYNC — reconcile the lists (keep tool names identical everywhere).');
  process.exit(1);
}

console.log(`✔ VIA tool sync OK — ${client.length} tool${client.length === 1 ? '' : 's'} match across VIA_TOOLS, TOOLS, and executeVIA`);
process.exit(0);
