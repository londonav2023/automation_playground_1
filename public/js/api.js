/*
 * Automation Playground – the API logic (routes, status codes, response bodies).
 *
 * Used in two places, so both always behave the same:
 *   - server.js (Node.js) answers real HTTP requests to /api/... with it.
 *   - In the browser, when the site is hosted as static files (GitHub Pages),
 *     common.js calls it directly instead of sending an HTTP request.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./core.js'));
  } else {
    root.PlaygroundApi = factory(root.PlaygroundCore);
  }
})(typeof self !== 'undefined' ? self : this, function (core) {
  'use strict';

  function json(status, body, headers) {
    return { status: status, body: body, headers: headers || {} };
  }

  function techniqueDto(t) {
    return { id: t.id, name: t.name, met: t.met };
  }

  function search(url) {
    var result = core.searchTechniques(url.searchParams.get('q'));
    if (result.error) return json(400, { errors: [{ field: 'q', message: result.error }] });
    return json(200, {
      query: result.query,
      count: result.results.length,
      results: result.results.map(techniqueDto)
    });
  }

  function getOne(id) {
    var decoded;
    try { decoded = decodeURIComponent(id); } catch (e) { decoded = id; }
    var t = core.findTechnique(decoded);
    if (!t) return json(404, { error: core.MESSAGES.techniqueNotFound });
    return json(200, techniqueDto(t));
  }

  function isFlakyFailure(url) {
    var modes = url.searchParams.getAll('mode').join(',').split(',').map(function (m) { return m.trim(); });
    if (modes.indexOf('flaky-api') === -1) return false;
    var seed = url.searchParams.get('seed');
    var call = url.searchParams.get('call');
    // With seed + call the failure is repeatable; otherwise it is random.
    var r = seed !== null && call !== null ? core.randomAt(seed, call) : Math.random();
    return r < 0.2;
  }

  function calculate(url, rawBody) {
    if (isFlakyFailure(url)) return json(503, { error: core.MESSAGES.systemError });

    var input;
    try {
      input = rawBody == null || String(rawBody).trim() === '' ? null : JSON.parse(rawBody);
    } catch (e) {
      input = undefined;
    }
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return json(400, { errors: [{ field: 'body', message: core.MESSAGES.invalidBody }] });
    }

    var checked = core.validateCalculation(input);
    if (checked.errors.length) return json(400, { errors: checked.errors });
    var values = checked.values;

    var technique = core.findTechnique(values.techniqueId);
    if (!technique) return json(404, { error: core.MESSAGES.techniqueNotFound });

    var result = core.calculate(technique.met, core.toKg(values.unit, values), values.minutes);
    return json(200, {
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

  /**
   * Handle one API request.
   * @param {string} method  HTTP method
   * @param {string} target  path and query, e.g. "/api/techniques?q=back" (a relative "api/..." works too)
   * @param {string} [rawBody] request body text
   * @returns {{status:number, body:Object, headers:Object}}
   */
  function handle(method, target, rawBody) {
    var url = new URL(target, 'http://playground.local/');
    var p = url.pathname.replace(/\/+$/, '');
    method = String(method || 'GET').toUpperCase();

    function notAllowed(allow) {
      return json(405, { error: 'Method not allowed' }, { Allow: allow });
    }

    if (p === '/api/version') {
      if (method !== 'GET') return notAllowed('GET');
      return json(200, { version: core.VERSION, buildDate: core.BUILD_DATE });
    }
    if (p === '/api/techniques') {
      if (method !== 'GET') return notAllowed('GET');
      return search(url);
    }
    var one = p.match(/^\/api\/techniques\/([^/]+)$/);
    if (one) {
      if (method !== 'GET') return notAllowed('GET');
      return getOne(one[1]);
    }
    if (p === '/api/calculate') {
      if (method !== 'POST') return notAllowed('POST');
      return calculate(url, rawBody);
    }
    return json(404, { error: 'Endpoint not found' });
  }

  return { handle: handle };
});
