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
    a.href = '/?mode=' + m.key;
    a.innerHTML = '<code>?mode=' + m.key + '</code>';
    url.appendChild(a);
    tr.appendChild(url);
    tr.appendChild(cell('td', m.change));
    tr.appendChild(cell('td', m.skill));
    modes.appendChild(tr);
  });
})();
