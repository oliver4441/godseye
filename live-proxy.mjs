// KEDIS live-proxy dev server — static files + /api/* → real Cloudflare Worker.
// Lets the browser reach the dashboard (Vercel is throttled from this ISP)
// while using the REAL live API + real auth. NOT for production.
// Run: node live-proxy.mjs [port]
import http from 'http';
import https from 'https';
import { readFile } from 'fs/promises';
import { extname, join, normalize } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const root = dirname(fileURLToPath(import.meta.url));
const port = Number(process.argv[2] || 4173);
const API_ORIGIN = 'https://kedis-api.kipkiruigideon890.workers.dev';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webp': 'image/webp',
  '.mp4': 'video/mp4', '.woff2': 'font/woff2',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.webmanifest': 'application/manifest+json',
};

function proxy(req, res, pathname) {
  const target = new URL(API_ORIGIN + pathname + (req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : ''));
  const preq = https.request(target, {
    method: req.method,
    headers: {
      ...req.headers,
      host: target.host,
      origin: `http://localhost:${port}`,
    },
  }, pres => {
    res.writeHead(pres.statusCode, pres.headers);
    pres.pipe(res);
  });
  preq.on('error', e => { res.writeHead(502); res.end('proxy error: ' + e.message); });
  req.pipe(preq);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  const p = url.pathname;

  if (p.startsWith('/api/')) return proxy(req, res, p);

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

server.listen(port, () => console.log(`KEDIS live proxy → http://localhost:${port}  (api → ${API_ORIGIN})`));
