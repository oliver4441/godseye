// KEDIS local test server — static files + stubbed API for browser verification.
// NOT for production. Run: node test-server.mjs (port 4173)
import http from 'http';
import { readFile } from 'fs/promises';
import { extname, join, normalize } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const root = dirname(fileURLToPath(import.meta.url));
const port = 4173;

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webp': 'image/webp',
  '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const seed = await import('./api/seed-real-data.js');
const mapSchools = seed.SCHOOLS.map(s => ({
  id: s.id, name: s.name, phase: s.phase, constituency: s.constituency,
  lat: s.lat, lng: s.lng, health: s.health, score: s.score, address: s.address,
  capacity: (seed.CAPACITY.find(c => c.school_id === s.id) || {}),
}));

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  const p = url.pathname;

  // ── API stubs ──
  if (p === '/api/auth/me' || p === '/api/auth/session') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ user: { role: 'management', name: 'Test Admin', email: 'test@kedis.local' }, authenticated: true }));
  }
  if (p === '/api/schools') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ schools: mapSchools, constituencies: seed.CONSTITUENCIES, meta: { totalSchools: mapSchools.length } }));
  }
  if (p === '/api/constituencies' || p === '/api/constituencies/geo') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(seed.CONSTITUENCIES));
  }
  if (p.startsWith('/api/')) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true }));
  }

  // ── Static files ──
  let pathname = p === '/' ? '/index.html' : p;
  let filePath = normalize(join(root, pathname));
  if (!filePath.startsWith(root)) { res.writeHead(403); return res.end('Forbidden'); }
  try {
    const data = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('404 Not Found: ' + pathname);
  }
});

server.listen(port, () => console.log(`KEDIS test server → http://localhost:${port}`));
