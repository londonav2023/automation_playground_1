/*
 * Automation Playground – web server and public API.
 * Zero dependencies: run with `node server.js` (Node.js 18+).
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const core = require('./public/js/core.js');
const api = require('./public/js/api.js');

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

/* ---------- API ---------- */

// The routes and responses live in public/js/api.js, shared with the
// browser-only version of the site (GitHub Pages).
async function handleApi(req, res, url) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS_HEADERS);
    return res.end();
  }
  let raw = '';
  if (req.method === 'POST') {
    try {
      raw = await readBody(req);
    } catch (err) {
      if (err.status === 413) return sendJson(res, 413, { error: 'Request body is too large' });
      throw err;
    }
  }
  const result = api.handle(req.method, url.pathname + url.search, raw);
  return sendJson(res, result.status, result.body, result.headers);
}

// On this server the API is real HTTP. The static copy of config.js (used on
// GitHub Pages) tells the page to run the API in the browser instead.
function serveConfig(res) {
  res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache' });
  res.end("window.PLAYGROUND_CONFIG = { api: 'server' };\n");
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
  if (clean === '/js/config.js') return serveConfig(res);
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
