/*
 * Automation Playground – home page: search, results list, technique dropdown
 * and the calculator modal.
 */
(function () {
  'use strict';
  var core = window.PlaygroundCore;
  var P = window.Playground;
  var M = core.MESSAGES;
  var $ = function (id) { return P.byTestId(id); };

  var el = {
    input: $('search-input'),
    clear: $('search-clear'),
    message: $('search-message'),
    dropdown: $('technique-dropdown'),
    spinner: $('search-spinner'),
    count: $('results-count'),
    list: $('results-list'),
    noResultsBox: $('no-results-container'),
    noResults: $('no-results'),
    showAll: $('show-all-link'),
    notFoundBox: $('not-found-container'),
    pageBanner: $('search-error-banner'),
    pageRetry: $('search-retry-btn'),
    overlay: $('modal-overlay'),
    modal: $('calc-modal'),
    mount: $('calc-mount')
  };

  var DEBOUNCE_MS = 300;
  var debounceTimer = null;
  var searchId = 0;
  var lastOrder = '';
  var retryAction = null;

  /* ---------- Small view helpers ---------- */

  function hideResults() {
    el.count.hidden = true;
    el.list.hidden = true;
    el.list.innerHTML = '';
    el.noResultsBox.hidden = true;
  }

  function showMessage(text) {
    el.message.textContent = text || '';
    el.message.hidden = !text;
  }

  function showPageError(action) {
    retryAction = action;
    el.pageBanner.hidden = false;
  }

  function hidePageError() {
    retryAction = null;
    el.pageBanner.hidden = true;
  }

  function updateClearButton() {
    el.clear.hidden = el.input.value === '';
  }

  /** Wrap every match of `query` in <strong> (case-insensitive). */
  function highlight(name, query) {
    var frag = document.createDocumentFragment();
    if (!query) {
      frag.appendChild(document.createTextNode(name));
      return frag;
    }
    var lower = name.toLowerCase();
    var needle = query.toLowerCase();
    var pos = 0;
    var i;
    while ((i = lower.indexOf(needle, pos)) !== -1) {
      if (i > pos) frag.appendChild(document.createTextNode(name.slice(pos, i)));
      var strong = document.createElement('strong');
      strong.className = 'match';
      strong.setAttribute('data-testid', 'result-highlight');
      strong.textContent = name.slice(i, i + needle.length);
      frag.appendChild(strong);
      pos = i + needle.length;
    }
    if (pos < name.length) frag.appendChild(document.createTextNode(name.slice(pos)));
    return frag;
  }

  function shuffled(results) {
    if (!P.has('shuffle') || results.length < 2) return results;
    var out = results;
    // "Result order changes on every search": avoid repeating the previous order.
    for (var tries = 0; tries < 10; tries++) {
      out = core.shuffle(results, P.rng);
      if (out.map(function (t) { return t.id; }).join() !== lastOrder) break;
    }
    return out;
  }

  function renderResults(results, query) {
    hideResults();
    if (results.length === 0) {
      el.noResults.textContent = 'No techniques found for ‘' + query + '’';
      el.noResultsBox.hidden = false;
      return;
    }
    results = shuffled(results);
    lastOrder = results.map(function (t) { return t.id; }).join();

    el.count.textContent = results.length + (results.length === 1 ? ' result' : ' results');
    el.count.hidden = false;

    results.forEach(function (t) {
      var li = document.createElement('li');
      li.className = 'result';
      var a = document.createElement('a');
      a.className = 'result-link';
      a.href = '/?technique=' + encodeURIComponent(t.id);
      a.id = 'result-' + t.id;
      a.setAttribute('data-testid', 'result-item-' + t.id);
      a.setAttribute('data-technique-id', t.id);
      a.appendChild(highlight(t.name, query));
      a.addEventListener('click', function (e) {
        e.preventDefault();
        openCalculator(t, a);
      });
      li.appendChild(a);
      el.list.appendChild(li);
    });
    P.applyDynamicIds(el.list);
    el.list.hidden = false;
  }

  /* ---------- Search ---------- */

  function runSearch(options) {
    options = options || {};
    clearTimeout(debounceTimer);
    var id = ++searchId;
    var query = options.all ? '' : core.normalizeQuery(el.input.value);

    el.notFoundBox.hidden = true;
    hidePageError();

    if (!options.all && query === '') {
      showMessage('');
      hideResults();
      el.spinner.hidden = true;
      return;
    }
    if (!options.all && query.length < 2) {
      showMessage(M.searchMin);
      hideResults();
      el.spinner.hidden = true;
      return;
    }

    showMessage('');
    hideResults();
    el.spinner.hidden = false;

    var response;
    P.api.searchTechniques(query)
      .then(function (res) { response = res; return P.challengeDelay(); })
      .then(function () {
        if (id !== searchId) return; // a newer search started
        el.spinner.hidden = true;
        if (response.status === 200) {
          renderResults(response.data.results, query);
        } else if (response.status === 400 && response.data && response.data.errors) {
          showMessage(response.data.errors[0].message);
        } else {
          showPageError(function () { runSearch(options); });
        }
      })
      .catch(function () {
        if (id !== searchId) return;
        el.spinner.hidden = true;
        showPageError(function () { runSearch(options); });
      });
  }

  el.input.addEventListener('input', function () {
    updateClearButton();
    P.setUrlParam('q', el.input.value.trim());
    // Old results never stay on screen for new text, so tests cannot read stale results.
    searchId++;
    hideResults();
    showMessage('');
    el.spinner.hidden = true;
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(runSearch, DEBOUNCE_MS);
  });

  el.input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      runSearch();
    }
  });

  el.clear.addEventListener('click', function () {
    clearTimeout(debounceTimer);
    searchId++;
    el.input.value = '';
    updateClearButton();
    P.setUrlParam('q', '');
    showMessage('');
    hideResults();
    el.spinner.hidden = true;
    el.input.focus();
  });

  el.showAll.addEventListener('click', function (e) {
    e.preventDefault();
    el.input.value = '';
    updateClearButton();
    P.setUrlParam('q', '');
    runSearch({ all: true });
  });

  el.pageRetry.addEventListener('click', function () {
    var action = retryAction;
    hidePageError();
    if (action) action();
  });

  /* ---------- Technique dropdown ---------- */

  function loadDropdown() {
    P.api.searchTechniques('')
      .then(function (res) {
        if (res.status !== 200) throw new Error('Failed');
        res.data.results.forEach(function (t) {
          var opt = document.createElement('option');
          opt.value = t.id;
          opt.textContent = t.name;
          opt.setAttribute('data-testid', 'technique-option-' + t.id);
          el.dropdown.appendChild(opt);
        });
      })
      .catch(function () { showPageError(loadDropdown); });
  }

  el.dropdown.addEventListener('change', function () {
    var id = el.dropdown.value;
    if (!id) return;
    var t = core.findTechnique(id);
    if (t) openCalculator(t, el.dropdown);
  });

  /* ---------- Calculator modal ---------- */

  var calc = null;
  var frame = null;
  var opener = null;

  function openCalculator(technique, from) {
    if (calc || frame) closeCalculator(false);
    opener = from || document.activeElement;
    el.mount.innerHTML = '';
    el.overlay.hidden = false;
    document.body.classList.add('modal-open');
    P.setUrlParam('technique', technique.id);

    if (P.has('iframe')) {
      frame = document.createElement('iframe');
      frame.className = 'calc-iframe';
      frame.id = 'calc-iframe';
      frame.name = 'calc-iframe';
      frame.title = 'Calories calculator';
      frame.setAttribute('data-testid', 'calc-iframe');
      frame.src = '/calculator.html?technique=' + encodeURIComponent(technique.id) + '&' + P.modeQuery();
      P.applyDynamicIds(wrap(frame));
      el.mount.appendChild(frame);
      frame.addEventListener('load', function () { try { frame.focus(); } catch (e) { /* ignore */ } });
    } else if (P.has('shadow-dom')) {
      calc = window.Calculator.createShadow({ container: el.mount, technique: technique, onClose: function () { closeCalculator(true); } });
      calc.focusFirst();
    } else {
      calc = new window.Calculator({ container: el.mount, technique: technique, onClose: function () { closeCalculator(true); } });
      calc.focusFirst();
    }
  }

  // applyDynamicIds works on a root element; give a lone element a temporary parent.
  function wrap(node) {
    var d = document.createElement('div');
    d.appendChild(node);
    return d;
  }

  function closeCalculator(restoreFocus) {
    if (calc) { calc.destroy(); calc = null; }
    frame = null;
    el.mount.innerHTML = '';
    el.overlay.hidden = true;
    document.body.classList.remove('modal-open');
    el.dropdown.value = '';
    P.setUrlParam('technique', '');
    if (restoreFocus && opener && opener.isConnected) opener.focus();
    opener = null;
  }

  function isOpen() { return !el.overlay.hidden; }

  el.overlay.addEventListener('mousedown', function (e) {
    if (e.target === el.overlay) closeCalculator(true);
  });

  document.addEventListener('keydown', function (e) {
    if (!isOpen()) return;
    if (e.key === 'Escape' && !e.defaultPrevented) {
      e.preventDefault();
      closeCalculator(true);
      return;
    }
    if (e.key === 'Tab' && calc) {
      // Keep keyboard focus inside the modal.
      var items = calc.getFocusable();
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      var active = calc.activeElement();
      if (e.shiftKey && (active === first || items.indexOf(active) === -1)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || items.indexOf(active) === -1)) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  // Messages from the calculator inside the iframe.
  window.addEventListener('message', function (e) {
    if (e.origin !== window.location.origin || !e.data) return;
    if (e.data.type === 'calculator:close') closeCalculator(true);
    if (e.data.type === 'calculator:height' && frame) frame.style.height = Math.ceil(e.data.height) + 'px';
  });

  /* ---------- Technique from the URL (?technique=SW-02) ---------- */

  function openFromUrl(id) {
    P.api.getTechnique(id)
      .then(function (res) {
        if (res.status === 200) {
          openCalculator(res.data, el.input);
        } else if (res.status === 404) {
          P.setUrlParam('technique', '');
          hideResults();
          el.notFoundBox.hidden = false;
        } else {
          showPageError(function () { openFromUrl(id); });
        }
      })
      .catch(function () { showPageError(function () { openFromUrl(id); }); });
  }

  /* ---------- Start ---------- */

  var params = new URLSearchParams(window.location.search);
  loadDropdown();
  var initialQuery = params.get('q');
  if (initialQuery) {
    el.input.value = initialQuery;
    updateClearButton();
    runSearch();
  }
  var initialTechnique = params.get('technique');
  if (initialTechnique) openFromUrl(initialTechnique);
})();
