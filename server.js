/*
 * Automation Playground – web server and public API.
 * Zero dependencies: run with `node server.js` (Node.js 18+).
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const core = require('./public/js/core.js');

const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_BODY_BYTES = 10 * 1024;

const PAGES = {
  '/': 'index.html',
  '/docs': 'docs.html',
  '/settings': 'settings.html',
  '/calculator': 'calculator.html'
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

function sendJson(res, status, data, extraHeaders) {
  const body = JSON.stringify(data, null, 2);
  res.writeHead(status, Object.assign({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  }, CORS_HEADERS, extraHeaders || {}));
  res.end(body);
}

function techniqueDto(t) {
  return { id: t.id, name: t.name, met: t.met };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Body too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

/* ---------- API handlers ---------- */

function handleSearch(req, res, url) {
  const q = url.searchParams.get('q');
  const result = core.searchTechniques(q);
  if (result.error) {
    return sendJson(res, 400, { errors: [{ field: 'q', message: result.error }] });
  }
  return sendJson(res, 200, {
    query: result.query,
    count: result.results.length,
    results: result.results.map(techniqueDto)
  });
}

function handleGetOne(req, res, id) {
  const t = core.findTechnique(decodeURIComponent(id));
  if (!t) return sendJson(res, 404, { error: core.MESSAGES.techniqueNotFound });
  return sendJson(res, 200, techniqueDto(t));
}

function isFlakyFailure(url) {
  const modes = url.searchParams.getAll('mode').join(',').split(',').map((m) => m.trim());
  if (!modes.includes('flaky-api')) return false;
  const seed = url.searchParams.get('seed');
  const call = url.searchParams.get('call');
  // With seed + call the failure is repeatable; otherwise it is random.
  const r = seed !== null && call !== null ? core.randomAt(seed, call) : Math.random();
  return r < 0.2;
}

async function handleCalculate(req, res, url) {
  if (isFlakyFailure(url)) {
    return sendJson(res, 503, { error: core.MESSAGES.systemError });
  }

  let input;
  try {
    const raw = await readBody(req);
    input = raw.trim() === '' ? null : JSON.parse(raw);
  } catch (err) {
    if (err.status === 413) return sendJson(res, 413, { error: 'Request body is too large' });
    input = undefined;
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return sendJson(res, 400, { errors: [{ field: 'body', message: core.MESSAGES.invalidBody }] });
  }

  const { errors, values } = core.validateCalculation(input);
  if (errors.length) return sendJson(res, 400, { errors });

  const technique = core.findTechnique(values.techniqueId);
  if (!technique) return sendJson(res, 404, { error: core.MESSAGES.techniqueNotFound });

  const weightKg = core.toKg(values.unit, values);
  const result = core.calculate(technique.met, weightKg, values.minutes);

  return sendJson(res, 200, {
    techniqueId: technique.id,
    techniqueName: technique.name,
    met: technique.met,
    unit: values.unit,
    minutes: values.minutes,
    weightKg: result.weightKg,
    hours: result.hours,
    kcalExact: result.kcalExact,
    kcal: result.kcal
  });
}

async function handleApi(req, res, url) {
  const p = url.pathname.replace(/\/+$/, '');

  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS_HEADERS);
    return res.end();
  }

  const methodNotAllowed = (allow) => sendJson(res, 405, { error: 'Method not allowed' }, { Allow: allow });

  if (p === '/api/version') {
    if (req.method !== 'GET') return methodNotAllowed('GET');
    return sendJson(res, 200, { version: core.VERSION, buildDate: core.BUILD_DATE });
  }
  if (p === '/api/techniques') {
    if (req.method !== 'GET') return methodNotAllowed('GET');
    return handleSearch(req, res, url);
  }
  const one = p.match(/^\/api\/techniques\/([^/]+)$/);
  if (one) {
    if (req.method !== 'GET') return methodNotAllowed('GET');
    return handleGetOne(req, res, one[1]);
  }
  if (p === '/api/calculate') {
    if (req.method !== 'POST') return methodNotAllowed('POST');
    return handleCalculate(req, res, url);
  }
  return sendJson(res, 404, { error: 'Endpoint not found' });
}

/* ---------- Static files ---------- */

function serveFile(res, filePath, status) {
  fs.readFile(filePath, (err, data) => {
    if (err) return notFound(res);
    res.writeHead(status || 200, {
      'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(data);
  });
}

function notFound(res) {
  const file = path.join(PUBLIC_DIR, '404.html');
  fs.readFile(file, (err, data) => {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(err ? 'Not found' : data);
  });
}

function handleStatic(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    return res.end();
  }
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch (e) {
    return notFound(res);
  }
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (PAGES[clean]) return serveFile(res, path.join(PUBLIC_DIR, PAGES[clean]));

  const filePath = path.normalize(path.join(PUBLIC_DIR, pathname));
  if (!filePath.startsWith(PUBLIC_DIR + path.sep)) return notFound(res);
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) return notFound(res);
    serveFile(res, filePath);
  });
}

function createServer() {
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const done = url.pathname === '/api' || url.pathname.startsWith('/api/')
      ? handleApi(req, res, url)
      : handleStatic(req, res, url);
    Promise.resolve(done).catch((err) => {
      console.error(err);
      if (!res.headersSent) sendJson(res, 500, { error: core.MESSAGES.systemError });
    });
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  createServer().listen(port, () => {
    console.log(`Automation Playground v${core.VERSION} running at http://localhost:${port}`);
  });
}

module.exports = { createServer };
