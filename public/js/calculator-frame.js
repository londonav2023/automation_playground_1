/*
 * Automation Playground – calculator page used inside the iframe (Iframe mode).
 * Talks to the parent page with postMessage (close, height).
 */
(function () {
  'use strict';
  var core = window.PlaygroundCore;
  var P = window.Playground;
  var inFrame = window.parent !== window;
  var mount = document.getElementById('frame-mount');

  function post(msg) {
    if (inFrame) window.parent.postMessage(msg, window.location.origin);
  }

  function close() {
    if (inFrame) post({ type: 'calculator:close' });
    else window.location.href = './';
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !e.defaultPrevented) close();
  });

  if (window.ResizeObserver) {
    new ResizeObserver(function () {
      post({ type: 'calculator:height', height: document.documentElement.scrollHeight });
    }).observe(document.body);
  }

  var id = new URLSearchParams(window.location.search).get('technique');
  var technique = core.findTechnique(id);
  if (!technique) {
    P.byTestId('not-found-container').hidden = false;
    return;
  }

  var calc = P.has('shadow-dom')
    ? window.Calculator.createShadow({ container: mount, technique: technique, onClose: close })
    : new window.Calculator({ container: mount, technique: technique, onClose: close });
  calc.focusFirst();
})();
