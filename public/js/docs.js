/* Automation Playground – Docs page: render the dataset and modes tables from the shared core. */
(function () {
  'use strict';
  var core = window.PlaygroundCore;

  function cell(tag, text, testid) {
    var c = document.createElement(tag);
    c.textContent = text;
    if (testid) c.setAttribute('data-testid', testid);
    return c;
  }

  var dataset = document.querySelector('[data-testid="dataset-table"] tbody');
  core.sortTechniques(core.TECHNIQUES).forEach(function (t) {
    var tr = document.createElement('tr');
    tr.setAttribute('data-testid', 'dataset-row-' + t.id);
    tr.appendChild(cell('td', t.id));
    tr.appendChild(cell('td', t.name));
    tr.appendChild(cell('td', t.met.toFixed(1)));
    dataset.appendChild(tr);
  });

  var modes = document.querySelector('[data-testid="modes-table"] tbody');
  core.MODES.forEach(function (m) {
    var tr = document.createElement('tr');
    tr.appendChild(cell('td', m.label));
    var url = document.createElement('td');
    var a = document.createElement('a');
    a.href = './?mode=' + m.key;
    a.innerHTML = '<code>?mode=' + m.key + '</code>';
    url.appendChild(a);
    tr.appendChild(url);
    tr.appendChild(cell('td', m.change));
    tr.appendChild(cell('td', m.skill));
    modes.appendChild(tr);
  });
})();

/* Where the API runs on this copy of the site. */
(function () {
  'use strict';
  var box = document.querySelector('[data-testid="api-mode"]');
  var text = document.querySelector('[data-testid="api-mode-text"]');
  var mode = window.Playground.api.mode;
  box.setAttribute('data-api-mode', mode);
  text.textContent = mode === 'server'
    ? 'This copy of the site runs on the Node.js server, so the API below answers real HTTP requests at ' + window.location.origin + '/api/… — use it from Postman, REST Assured or curl.'
    : 'This copy of the site is static (for example GitHub Pages), so the API runs inside the page and there are no HTTP calls to /api. The UI behaves exactly the same. To call the API from Postman, REST Assured or curl, run the site locally with "npm start" (see the README).';
})();
