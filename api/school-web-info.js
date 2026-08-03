// KEDIS — Public Place Web Intelligence
// GET /api/school-web-info?query=Siloam+Hospital+Kericho   (any institution/landmark/place)
//     ?schoolId=123&schoolName=Kericho+High               (legacy school lookup)
//     &place_type=hospital|airstrip|school|landmark|...    (optional search hint)
// Searches public web pages, extracts public contact/image/source evidence.
// This endpoint is deliberately read-only and uses strict URL validation.

const CACHE = new Map();
const CACHE_TTL = 10 * 60 * 1000;
const MAX_HTML = 900_000;
const REQUEST_TIMEOUT = 8_000;

function clean(value, max = 500) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function isPrivateHost(hostname) {
  const h = String(hostname || '').toLowerCase();
  if (!h || h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local')) return true;
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h)) return true;
  const m = h.match(/^172\.(\d{1,3})\./);
  if (m && Number(m[1]) >= 16 && Number(m[1]) <= 31) return true;
  if (h === '0.0.0.0' || h === '::1' || h === '[::1]') return true;
  return false;
}

function safeUrl(raw, base) {
  try {
    const u = new URL(raw, base);
    if (!['http:', 'https:'].includes(u.protocol) || isPrivateHost(u.hostname)) return null;
    return u;
  } catch { return null; }
}

async function fetchText(url, accept = 'text/html') {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'KEDIS-Public-Intelligence/1.0',
        'Accept': accept
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const finalUrl = safeUrl(res.url, url);
    if (!finalUrl) throw new Error('Unsafe redirect target');
    const type = (res.headers.get('content-type') || '').toLowerCase();
    if (!type.includes('text/html') && !type.includes('text/plain')) throw new Error('Unsupported content type');
    const text = await res.text();
    return { text: text.slice(0, MAX_HTML), url: finalUrl.toString(), contentType: type };
  } finally { clearTimeout(timer); }
}

function decodeHtml(s) {
  return String(s || '')
    .replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;/gi, "'")
    .replace(/&nbsp;/gi, ' ').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>');
}

function stripHtml(html) {
  return decodeHtml(String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function firstMatch(html, re) {
  const m = String(html || '').match(re);
  return m ? clean(decodeHtml(m[1])) : '';
}

function extractEmails(text) {
  return [...new Set((text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []).map(x => x.toLowerCase()))].slice(0, 5);
}

function extractPhones(text) {
  const matches = text.match(/(?:\+?254|0)\s?(?:7|1)\d{2}[\s-]?\d{3}[\s-]?\d{3}/g) || [];
  return [...new Set(matches.map(x => x.replace(/[\s-]/g, '')))].slice(0, 5);
}

function extractImages(html, baseUrl) {
  const out = [];
  const add = raw => { const u = safeUrl(decodeHtml(raw), baseUrl); if (u && !out.includes(u.toString())) out.push(u.toString()); };
  for (const m of String(html || '').matchAll(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)["'][^>]*>/gi)) add(m[1]);
  for (const m of String(html || '').matchAll(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi)) add(m[1]);
  return out.filter(u => !/\.svg(?:\?|$)/i.test(u)).slice(0, 8);
}

function extractLinks(html, baseUrl) {
  const links = [];
  for (const m of String(html || '').matchAll(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const url = safeUrl(m[1], baseUrl); if (!url) continue;
    const label = clean(stripHtml(m[2]), 180);
    if (label) links.push({ url: url.toString(), label });
  }
  return links.slice(0, 100);
}

async function searchWeb(query) {
  const q = encodeURIComponent(clean(query, 160));
  const url = `https://html.duckduckgo.com/html/?q=${q}`;
  const result = await fetchText(url);
  const links = [];
  for (const m of result.text.matchAll(/<a[^>]+class=["'][^"']*result__a[^"']*["'][^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let raw = decodeHtml(m[1]);
    // DDG can return a redirect URL containing uddg=...
    try { const u = new URL(raw, result.url); raw = u.searchParams.get('uddg') || raw; } catch {}
    const urlObj = safeUrl(raw, result.url); if (!urlObj) continue;
    links.push({ url: urlObj.toString(), title: clean(stripHtml(m[2]), 180) });
  }
  return links.slice(0, 8);
}

function scoreResult(item, subject) {
  const hay = `${item.title} ${item.url}`.toLowerCase();
  const terms = clean(subject).toLowerCase().split(/\s+/).filter(x => x.length > 2);
  return terms.reduce((score, t) => score + (hay.includes(t) ? 2 : 0), 0) + (/\.ke(?:\/|$)/i.test(item.url) ? 2 : 0);
}

async function enrichPage(page, subject) {
  try {
    const r = await fetchText(page.url);
    const text = stripHtml(r.text).slice(0, 35_000);
    const emails = extractEmails(`${text} ${r.text}`);
    const phones = extractPhones(`${text} ${r.text}`);
    const images = extractImages(r.text, r.url);
    const links = extractLinks(r.text, r.url);
    const official = links.find(x => /contact|about|school|admission|location|hospital|office/i.test(x.label));
    return {
      url: r.url,
      title: firstMatch(r.text, /<title[^>]*>([\s\S]*?)<\/title>/i) || page.title || subject,
      description: firstMatch(r.text, /<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([^"']*)["']/i),
      emails, phones, images,
      relevantLinks: [official, ...links.filter(x => /facebook|instagram|twitter|x\.com|contact|about/i.test(x.url)).slice(0, 4)].filter(Boolean),
      snippet: text.slice(0, 480)
    };
  } catch { return null; }
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });
  const query = clean(req.query?.query, 220) || clean(req.query?.place, 220);
  const placeType = clean(req.query?.place_type, 60);
  const schoolId = clean(req.query?.schoolId, 80);
  const schoolName = clean(req.query?.schoolName, 180);
  if (!query && !schoolId && !schoolName) return res.status(400).json({ error: 'query, place, schoolId or schoolName is required' });

  const key = `${query}|${placeType}|${schoolId}:${schoolName}`.toLowerCase();
  const cached = CACHE.get(key);
  if (cached && cached.expires > Date.now()) return res.status(200).json({ ...cached.payload, cached: true });

  try {
    // Search terms: explicit query wins; else school name (legacy), else id.
    // A place_type hint keeps the query focused (e.g. airstrip, hospital).
    // Free-text queries get a Kenya qualifier when they carry no location hint,
    // so global lookalikes don't crowd out local results.
    const KENYA_HINTS = /kenya|kericho|bomet|nandi|kisumu|nakuru|nyamira|baringo|narok|elgeyo|kipkelion|ainamoi|bureti|soin|belgut|nyando|sigowet|chepalungu|sotik|konoin|longisa|kapkatet|tengecha/i;
    const subject = query || schoolName || `School ${schoolId}`;
    let search;
    if (query) {
      search = KENYA_HINTS.test(query) ? query : `${query} Kenya`;
    } else if (schoolName) {
      search = `${schoolName} Kenya ${placeType || 'school'} contact`;
    } else {
      search = `school ${schoolId} Kenya contact`;
    }
    const results = await searchWeb(search);
    results.sort((a, b) => scoreResult(b, subject) - scoreResult(a, subject));
    const pages = [];
    for (const result of results.slice(0, 4)) {
      const page = await enrichPage(result, subject);
      if (page) pages.push(page);
    }
    const merged = {
      query: query || null,
      place: query || schoolName || null,
      placeType: placeType || null,
      schoolId: schoolId || null,
      schoolName: schoolName || null,
      fetchedAt: new Date().toISOString(),
      sources: pages.map(p => ({ url: p.url, title: p.title })),
      contacts: [...new Set(pages.flatMap(p => p.phones))].slice(0, 6),
      emails: [...new Set(pages.flatMap(p => p.emails))].slice(0, 6),
      images: [...new Map(pages.flatMap(p => p.images.map(url => [url, { url, source: p.url, title: p.title }]))).values()].slice(0, 10),
      pages: pages.map(p => ({ url: p.url, title: p.title, description: p.description, snippet: p.snippet, relevantLinks: p.relevantLinks }))
    };
    const payload = { status: 'ok', data: merged, cached: false };
    CACHE.set(key, { expires: Date.now() + CACHE_TTL, payload });
    res.setHeader('Cache-Control', 'private, max-age=300');
    return res.status(200).json(payload);
  } catch (err) {
    console.error('[school-web-info]', err);
    return res.status(502).json({ error: 'Public web lookup failed', detail: clean(err.message, 180) });
  }
}
