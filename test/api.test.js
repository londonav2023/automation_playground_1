'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('../server.js');

let server;
let base;

test.before(async () => {
  server = createServer();
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => server.close());

async function call(path, options) {
  const res = await fetch(base + path, options);
  const text = await res.text();
  let body = null;
  try { body = JSON.parse(text); } catch (e) { body = text; }
  return { status: res.status, body, headers: res.headers };
}

function post(body, query = '') {
  return call('/api/calculate' + query, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body)
  });
}

test('GET /api/techniques?q=back', async () => {
  const r = await call('/api/techniques?q=back');
  assert.equal(r.status, 200);
  assert.equal(r.body.count, 1);
  assert.deepEqual(r.body.results[0], { id: 'SW-03', name: 'Swimming, backstroke, general', met: 4.8 });
});

test('GET /api/techniques without q returns all 10', async () => {
  const r = await call('/api/techniques');
  assert.equal(r.status, 200);
  assert.equal(r.body.count, 10);
});

test('GET /api/techniques?q=b → 400', async () => {
  const r = await call('/api/techniques?q=b');
  assert.equal(r.status, 400);
  assert.deepEqual(r.body.errors, [{ field: 'q', message: 'Type at least 2 characters' }]);
});

test('GET /api/techniques/{id} → 200 and 404', async () => {
  assert.equal((await call('/api/techniques/SW-05')).body.name, 'Swimming, butterfly, general');
  const missing = await call('/api/techniques/SW-99');
  assert.equal(missing.status, 404);
  assert.deepEqual(missing.body, { error: 'Technique not found' });
});

test('POST /api/calculate: 150 lb, 30 min freestyle → 197', async () => {
  const r = await post({ techniqueId: 'SW-02', weight: 150, unit: 'lb', minutes: 30 });
  assert.equal(r.status, 200);
  assert.equal(r.body.kcal, 197);
  assert.equal(r.body.met, 5.8);
  assert.equal(r.body.hours, 0.5);
  assert.ok(Math.abs(r.body.weightKg - 68.0388555) < 1e-9);
});

test('POST /api/calculate: butterfly 70 kg 60 min → 966', async () => {
  const r = await post({ techniqueId: 'SW-05', weight: '70', unit: 'kg', minutes: '60' });
  assert.equal(r.body.kcal, 966);
});

test('POST /api/calculate: stone/pounds', async () => {
  const r = await post({ techniqueId: 'SW-05', stone: 11, pounds: 0, unit: 'st', minutes: 60 });
  assert.equal(r.body.kcal, 964);
});

test('POST /api/calculate: field errors use UI messages', async () => {
  const r = await post({ techniqueId: 'SW-02', weight: 19.9, unit: 'kg', minutes: 601 });
  assert.equal(r.status, 400);
  assert.deepEqual(r.body.errors, [
    { field: 'weight', message: 'Weight must be between 20 and 300 kg' },
    { field: 'minutes', message: 'Duration must be between 1 and 600 minutes' }
  ]);
});

test('POST /api/calculate: missing fields, bad unit, bad JSON, unknown technique', async () => {
  const empty = await post({});
  assert.equal(empty.status, 400);
  assert.deepEqual(empty.body.errors.map((e) => e.field), ['techniqueId', 'unit', 'minutes']);

  const unit = await post({ techniqueId: 'SW-02', weight: 150, unit: 'pounds', minutes: 30 });
  assert.deepEqual(unit.body.errors, [{ field: 'unit', message: 'Unit must be one of: lb, kg, st' }]);

  const json = await post('{not json');
  assert.equal(json.status, 400);
  assert.equal(json.body.errors[0].field, 'body');

  const unknown = await post({ techniqueId: 'SW-99', weight: 150, unit: 'lb', minutes: 30 });
  assert.equal(unknown.status, 404);
});

test('wrong method → 405, unknown endpoint → 404', async () => {
  assert.equal((await call('/api/calculate')).status, 405);
  assert.equal((await call('/api/nothing')).status, 404);
});

test('flaky-api mode with seed is repeatable and fails about 1 in 5', async () => {
  const body = { techniqueId: 'SW-02', weight: 150, unit: 'lb', minutes: 30 };
  const statuses = [];
  for (let i = 0; i < 50; i++) statuses.push((await post(body, `?mode=flaky-api&seed=7&call=${i}`)).status);
  const again = [];
  for (let i = 0; i < 50; i++) again.push((await post(body, `?mode=flaky-api&seed=7&call=${i}`)).status);
  assert.deepEqual(statuses, again);
  const failures = statuses.filter((s) => s === 503).length;
  assert.ok(failures > 2 && failures < 20, `failures: ${failures}`);
});

test('pages are served', async () => {
  for (const p of ['/', '/docs', '/settings', '/calculator.html']) {
    assert.equal((await call(p)).status, 200, p);
  }
  assert.equal((await call('/nope')).status, 404);
});
