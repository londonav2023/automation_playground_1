/* Automation Playground – Settings page (challenge modes and seed). */
(function () {
  'use strict';
  var core = window.PlaygroundCore;
  var P = window.Playground;
  var $ = function (id) { return P.byTestId(id); };

  var form = $('settings-form');
  var list = $('mode-list');
  var seedInput = $('seed-input');
  var status = $('settings-status');
  var statusTimer = null;

  core.MODES.forEach(function (m) {
    var row = document.createElement('div');
    row.className = 'mode-row';
    row.innerHTML =
      '<input type="checkbox" class="checkbox" name="modes" value="' + m.key + '" id="mode-' + m.key + '"' +
        ' aria-describedby="mode-' + m.key + '-desc" data-testid="mode-toggle-' + m.key + '">' +
      '<label for="mode-' + m.key + '">' +
        '<span class="mode-name">' + m.label + '</span>' +
        '<span class="mode-desc" id="mode-' + m.key + '-desc">' + escapeHtml(m.change) + ' · <em>Practise: ' + escapeHtml(m.skill) + '</em></span>' +
      '</label>' +
      '<code class="mode-key">?mode=' + m.key + '</code>';
    list.appendChild(row);
  });
  P.applyDynamicIds(list);

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }

  function boxes() {
    return Array.prototype.slice.call(list.querySelectorAll('input[name="modes"]'));
  }

  function render(settings) {
    boxes().forEach(function (b) { b.checked = settings.modes.indexOf(b.value) !== -1; });
    seedInput.value = settings.seed || '';
  }

  function say(text) {
    status.textContent = text;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(function () { status.textContent = ''; }, 4000);
  }

  render(P.loadSettings());

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var seed = seedInput.value.trim();
    if (seed !== '' && !/^\d+$/.test(seed)) {
      say('Seed must be a whole number (for example 42).');
      seedInput.setAttribute('aria-invalid', 'true');
      seedInput.focus();
      return;
    }
    seedInput.setAttribute('aria-invalid', 'false');
    P.saveSettings({
      modes: boxes().filter(function (b) { return b.checked; }).map(function (b) { return b.value; }),
      seed: seed
    });
    say('Settings saved.');
  });

  $('reset-settings-btn').addEventListener('click', function () {
    P.resetSettings();
    render({ modes: [], seed: '' });
    say('Settings reset. All challenge modes are off.');
  });
})();
