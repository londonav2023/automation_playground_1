/*
 * Automation Playground – code shared by every page:
 * settings & challenge modes, seeded random, API client, dynamic IDs,
 * header/footer info and the cookie banner.
 */
(function () {
  'use strict';
  var core = window.PlaygroundCore;
  var SETTINGS_KEY = 'automation-playground.settings';
  var COOKIE_KEY = 'automation-playground.cookie-choice';
  var MODE_KEYS = core.MODES.map(function (m) { return m.key; });

  /* ---------- Settings (localStorage) ---------- */

  function loadSettings() {
    try {
      var s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      return {
        modes: Array.isArray(s.modes) ? s.modes.filter(function (m) { return MODE_KEYS.indexOf(m) !== -1; }) : [],
        seed: s.seed == null ? '' : String(s.seed)
      };
    } catch (e) {
      return { modes: [], seed: '' };
    }
  }

  function saveSettings(settings) {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ }
  }

  function resetSettings() {
    try { localStorage.removeItem(SETTINGS_KEY); } catch (e) { /* ignore */ }
    try { sessionStorage.removeItem(COOKIE_KEY); } catch (e) { /* ignore */ }
  }

  /* ---------- Active modes: Settings + URL (?mode=delay or ?mode=delay,shuffle) ---------- */

  var params = new URLSearchParams(window.location.search);

  function urlModes() {
    var list = [];
    params.getAll('mode').forEach(function (v) {
      v.split(',').forEach(function (m) {
        m = m.trim().toLowerCase();
        if (MODE_KEYS.indexOf(m) !== -1 && list.indexOf(m) === -1) list.push(m);
      });
    });
    return list;
  }

  var settings = loadSettings();
  var fromUrl = urlModes();
  var active = settings.modes.slice();
  fromUrl.forEach(function (m) { if (active.indexOf(m) === -1) active.push(m); });
  active = MODE_KEYS.filter(function (k) { return active.indexOf(k) !== -1; });

  function parseSeed(v) {
    if (v == null || String(v).trim() === '') return null;
    var n = Number(String(v).trim());
    return Number.isFinite(n) ? (Math.floor(Math.abs(n)) >>> 0) : null;
  }

  var seed = parseSeed(params.get('seed'));
  var seedFromUser = seed !== null;
  if (seed === null) { seed = parseSeed(settings.seed); seedFromUser = seed !== null; }
  if (seed === null) seed = Math.floor(Math.random() * 4294967296) >>> 0;

  var rng = core.createRng(seed);
  var apiCall = 0;

  function has(mode) { return active.indexOf(mode) !== -1; }

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /** Delay mode: wait a random 1–5 s (repeatable with ?seed=). Otherwise resolves at once. */
  function challengeDelay() {
    if (!has('delay')) return Promise.resolve();
    return sleep(1000 + Math.floor(rng() * 4000));
  }

  /* ---------- API client ---------- */

  // "server": real HTTP calls to /api (npm start).
  // "browser": static hosting such as GitHub Pages has no server, so the same
  // API code (js/api.js) runs inside the page. See js/config.js.
  var config = window.PLAYGROUND_CONFIG || {};
  var apiMode = config.api === 'server' ? 'server' : 'browser';

  function request(url, options) {
    options = options || {};
    if (apiMode === 'browser') {
      // Answer asynchronously, like a real network call would.
      return sleep(30).then(function () {
        var r = window.PlaygroundApi.handle(options.method || 'GET', url, options.body);
        return { status: r.status, ok: r.status >= 200 && r.status < 300, data: JSON.parse(JSON.stringify(r.body)) };
      });
    }
    return fetch(url, options).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) {
        return { status: res.status, ok: res.ok, data: data };
      });
    });
  }

  var api = {
    mode: apiMode,
    searchTechniques: function (q) {
      var url = 'api/techniques' + (q ? '?q=' + encodeURIComponent(q) : '');
      return request(url);
    },
    getTechnique: function (id) {
      return request('api/techniques/' + encodeURIComponent(id));
    },
    calculate: function (body) {
      var url = 'api/calculate';
      if (has('flaky-api')) {
        url += '?mode=flaky-api&seed=' + seed + '&call=' + (apiCall++);
      }
      return request(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
    }
  };

  /* ---------- Dynamic IDs mode ---------- */

  var ID_REF_ATTRS = ['for', 'aria-labelledby', 'aria-describedby', 'aria-controls', 'aria-activedescendant', 'aria-errormessage', 'list'];

  function randomToken() {
    return Math.random().toString(36).slice(2, 8);
  }

  /** In Dynamic IDs mode, give every id under `root` a new random suffix and fix the references. */
  function applyDynamicIds(root) {
    if (!has('dynamic-ids')) return;
    var map = {};
    var withId = root.querySelectorAll('[id]');
    Array.prototype.forEach.call(withId, function (el) {
      var next = el.id + '-' + randomToken();
      map[el.id] = next;
      el.id = next;
    });
    var all = root.querySelectorAll('*');
    Array.prototype.forEach.call(all, function (el) {
      ID_REF_ATTRS.forEach(function (attr) {
        if (!el.hasAttribute(attr)) return;
        var v = el.getAttribute(attr).split(/\s+/).map(function (x) { return map[x] || x; }).join(' ');
        el.setAttribute(attr, v);
      });
    });
  }

  /* ---------- URL helpers ---------- */

  function setUrlParam(name, value) {
    var url = new URL(window.location.href);
    if (value == null || value === '') url.searchParams.delete(name);
    else url.searchParams.set(name, value);
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
  }

  /** Query string that passes the current URL modes and seed on (used by the iframe). */
  function modeQuery() {
    var q = [];
    if (active.length) q.push('mode=' + encodeURIComponent(active.join(',')));
    q.push('seed=' + seed);
    return q.join('&');
  }

  /* ---------- Page chrome: footer, active modes, cookie banner ---------- */

  function byTestId(id, root) {
    return (root || document).querySelector('[data-testid="' + id + '"]');
  }

  function fillChrome() {
    var v = byTestId('app-version');
    if (v) v.textContent = 'v' + core.VERSION;
    var d = byTestId('build-date');
    if (d) { d.textContent = core.BUILD_DATE; d.setAttribute('datetime', core.BUILD_DATE); }

    var badge = byTestId('active-modes');
    if (badge) {
      if (active.length) {
        var labels = core.MODES.filter(function (m) { return has(m.key); }).map(function (m) { return m.label; });
        badge.textContent = 'Challenge modes on: ' + labels.join(', ') + (seedFromUser ? ' (seed ' + seed + ')' : '');
        badge.hidden = false;
      } else {
        badge.hidden = true;
      }
    }
  }

  function showCookieBanner() {
    if (!has('cookie-banner')) return;
    try { if (sessionStorage.getItem(COOKIE_KEY)) return; } catch (e) { /* show it */ }

    var overlay = document.createElement('div');
    overlay.className = 'cookie-overlay';
    overlay.setAttribute('data-testid', 'cookie-overlay');
    overlay.innerHTML =
      '<div class="cookie-banner" id="cookie-banner" role="dialog" aria-modal="true" aria-labelledby="cookie-title" data-testid="cookie-banner">' +
        '<h2 id="cookie-title" class="cookie-title">We value your privacy</h2>' +
        '<p class="cookie-text" data-testid="cookie-text">This practice site uses no tracking cookies. This banner only exists so you can practise closing overlays in your tests.</p>' +
        '<div class="cookie-actions">' +
          '<button type="button" class="btn btn-secondary" id="cookie-reject" data-testid="cookie-reject">Reject all</button>' +
          '<button type="button" class="btn btn-primary" id="cookie-accept" data-testid="cookie-accept">Accept all</button>' +
        '</div>' +
      '</div>';
    applyDynamicIds(overlay);
    document.body.appendChild(overlay);

    function close(choice) {
      try { sessionStorage.setItem(COOKIE_KEY, choice); } catch (e) { /* ignore */ }
      overlay.remove();
    }
    byTestId('cookie-accept', overlay).addEventListener('click', function () { close('accepted'); });
    byTestId('cookie-reject', overlay).addEventListener('click', function () { close('rejected'); });
    byTestId('cookie-accept', overlay).focus();
  }

  window.Playground = {
    settings: settings,
    loadSettings: loadSettings,
    saveSettings: saveSettings,
    resetSettings: resetSettings,
    modes: active,
    urlModes: fromUrl,
    has: has,
    seed: seed,
    rng: rng,
    sleep: sleep,
    challengeDelay: challengeDelay,
    api: api,
    applyDynamicIds: applyDynamicIds,
    setUrlParam: setUrlParam,
    modeQuery: modeQuery,
    byTestId: byTestId
  };

  fillChrome();
  if (document.body.getAttribute('data-page') !== 'calculator-frame') {
    applyDynamicIds(document.body);
    showCookieBanner();
  }
})();
