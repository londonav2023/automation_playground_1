/*
 * Automation Playground – the calculator ("How Many Calories Did I Burn?").
 *
 * The same component is rendered in three ways:
 *   - normal:      inside the modal in the page (light DOM)
 *   - shadow-dom:  inside <ap-calculator>, a web component with an open shadow root
 *   - iframe:      inside /calculator.html, loaded in an iframe in the modal
 */
(function () {
  'use strict';
  var core = window.PlaygroundCore;
  var P = window.Playground;
  var M = core.MESSAGES;
  var DASH = '—'; // —

  var UNIT_SUFFIX = { lb: 'lb', kg: 'kg' };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function unitLabel(value) {
    for (var i = 0; i < core.UNITS.length; i++) if (core.UNITS[i].value === value) return core.UNITS[i].label;
    return value;
  }

  function field(name, label, suffix, testid, inputmode) {
    return '' +
      '<div class="field" data-field="' + name + '">' +
        '<label class="field-label" for="' + name + '-input" data-testid="' + name + '-label">' + label + '</label>' +
        '<div class="input-wrap">' +
          '<input class="input" id="' + name + '-input" name="' + name + '" type="text" inputmode="' + inputmode + '" autocomplete="off"' +
            ' aria-describedby="error-' + name + '" aria-invalid="false" data-testid="' + testid + '">' +
          '<span class="input-suffix" aria-hidden="true" data-testid="' + name + '-unit-suffix">' + suffix + '</span>' +
        '</div>' +
        '<p class="field-error" id="error-' + name + '" data-testid="error-' + name + '" role="alert" hidden></p>' +
      '</div>';
  }

  function unitControl(native) {
    if (native) {
      return '' +
        '<div class="field" data-field="unit">' +
          '<label class="field-label" for="unit-select" data-testid="unit-label">Unit</label>' +
          '<select class="input native-select" id="unit-select" name="unit" data-testid="unit-select">' +
            core.UNITS.map(function (u) {
              return '<option value="' + u.value + '" data-testid="unit-option-' + u.value + '"' + (u.value === 'lb' ? ' selected' : '') + '>' + u.label + '</option>';
            }).join('') +
          '</select>' +
        '</div>';
    }
    return '' +
      '<div class="field" data-field="unit">' +
        '<label class="field-label" id="unit-label" for="unit-select" data-testid="unit-label">Unit</label>' +
        '<div class="custom-select" data-testid="unit-dropdown">' +
          '<button type="button" class="input custom-select-trigger" id="unit-select" role="combobox"' +
            ' aria-haspopup="listbox" aria-expanded="false" aria-controls="unit-listbox" aria-labelledby="unit-label unit-select"' +
            ' data-testid="unit-select" data-value="lb">' +
            '<span class="custom-select-value" data-testid="unit-selected">Pounds</span>' +
            '<svg class="chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 7l5 6 5-6" fill="none" stroke="currentColor" stroke-width="2"/></svg>' +
          '</button>' +
          '<ul class="custom-select-list" id="unit-listbox" role="listbox" tabindex="-1" aria-labelledby="unit-label" data-testid="unit-options" hidden>' +
            core.UNITS.map(function (u) {
              return '<li class="custom-select-option" role="option" id="unit-option-' + u.value + '" data-value="' + u.value + '"' +
                ' aria-selected="' + (u.value === 'lb') + '" data-testid="unit-option-' + u.value + '">' + u.label + '</li>';
            }).join('') +
          '</ul>' +
          '<input type="hidden" name="unit" value="lb" data-testid="unit-value">' +
        '</div>' +
      '</div>';
  }

  function template(technique, native) {
    return '' +
      '<div class="calc" data-testid="calc-panel" tabindex="-1">' +
        '<header class="calc-header">' +
          '<div>' +
            '<h2 class="calc-title" id="calc-title" data-testid="calc-title">How Many Calories Did I Burn?</h2>' +
            '<p class="calc-technique" id="calc-technique-name" data-testid="calc-technique-name" data-technique-id="' + esc(technique.id) + '">' + esc(technique.name) + '</p>' +
          '</div>' +
          '<button type="button" class="icon-btn calc-close" id="calc-close" aria-label="Close" data-testid="calc-close">' +
            '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>' +
          '</button>' +
        '</header>' +
        '<div class="banner banner-error" id="error-banner" role="alert" data-testid="error-banner" hidden>' +
          '<span data-testid="error-banner-message">' + esc(M.systemError) + '</span>' +
          '<button type="button" class="btn btn-small" id="retry-btn" data-testid="retry-btn">Retry</button>' +
        '</div>' +
        '<form class="calc-form" id="calc-form" name="calc-form" novalidate data-testid="calc-form">' +
          '<div class="calc-row">' +
            '<div class="weight-single" data-testid="weight-single">' +
              field('weight', 'Weight', 'lb', 'weight-input', 'decimal') +
            '</div>' +
            '<div class="weight-stone" data-testid="weight-stone" hidden>' +
              field('stone', 'Stone', 'st', 'stone-input', 'numeric') +
              field('pounds', 'Pounds', 'lb', 'pounds-input', 'decimal') +
            '</div>' +
            unitControl(native) +
          '</div>' +
          field('duration', 'Duration', 'min', 'duration-input', 'numeric') +
          '<div class="calc-actions">' +
            '<button type="submit" class="btn btn-primary" id="calculate-btn" data-testid="calculate-btn" disabled>Calculate</button>' +
            '<button type="button" class="btn btn-secondary" id="reset-btn" data-testid="reset-btn">Reset</button>' +
          '</div>' +
        '</form>' +
        '<section class="calc-result-box" aria-label="Result">' +
          '<div class="calc-result-row">' +
            '<output class="calc-result" id="calc-result" for="weight-input duration-input" aria-live="polite" data-testid="calc-result">' + DASH + '</output>' +
            '<span class="spinner spinner-small" role="status" data-testid="calc-spinner" hidden><span class="sr-only">Calculating…</span></span>' +
          '</div>' +
          '<p class="result-note" data-testid="result-note">' + esc(M.resultNote) + '</p>' +
          '<button type="button" class="link-btn" id="show-calculation" aria-expanded="false" aria-controls="calc-details" data-testid="show-calculation" hidden>Show calculation</button>' +
          '<div class="calc-details" id="calc-details" data-testid="calc-details" hidden></div>' +
        '</section>' +
      '</div>';
  }

  /**
   * @param {Object} opts
   * @param {Element} opts.container  element to render into
   * @param {Document|ShadowRoot} [opts.root] root used for activeElement (shadow root in Shadow DOM mode)
   * @param {{id:string,name:string,met:number}} opts.technique
   * @param {Function} opts.onClose
   */
  function Calculator(opts) {
    this.container = opts.container;
    this.root = opts.root || document;
    this.technique = opts.technique;
    this.onClose = opts.onClose || function () {};
    this.native = P.has('native-select');
    this.unit = 'lb';
    this.touched = {};
    this.generation = 0;
    this.listeners = [];

    this.container.innerHTML = template(this.technique, this.native);
    P.applyDynamicIds(this.container);

    var self = this;
    var $ = function (id) { return self.container.querySelector('[data-testid="' + id + '"]'); };
    this.$ = $;
    this.el = {
      panel: $('calc-panel'),
      form: $('calc-form'),
      close: $('calc-close'),
      banner: $('error-banner'),
      retry: $('retry-btn'),
      single: $('weight-single'),
      stoneGroup: $('weight-stone'),
      weightSuffix: $('weight-unit-suffix'),
      unit: $('unit-select'),
      unitValue: $('unit-value'),
      unitSelected: $('unit-selected'),
      unitList: $('unit-options'),
      calculate: $('calculate-btn'),
      reset: $('reset-btn'),
      result: $('calc-result'),
      spinner: $('calc-spinner'),
      showCalc: $('show-calculation'),
      details: $('calc-details')
    };
    this.inputs = {
      weight: $('weight-input'),
      stone: $('stone-input'),
      pounds: $('pounds-input'),
      duration: $('duration-input')
    };
    this.errors = {
      weight: $('error-weight'),
      stone: $('error-stone'),
      pounds: $('error-pounds'),
      duration: $('error-duration')
    };

    Object.keys(this.inputs).forEach(function (name) {
      var input = self.inputs[name];
      input.addEventListener('input', function () { self.onFieldInput(name); });
      input.addEventListener('blur', function () { self.onFieldBlur(name); });
    });

    this.el.form.addEventListener('submit', function (e) {
      e.preventDefault();
      self.calculate();
    });
    this.el.reset.addEventListener('click', function () { self.reset(); });
    this.el.close.addEventListener('click', function () { self.onClose(); });
    this.el.retry.addEventListener('click', function () { self.calculate(); });
    this.el.showCalc.addEventListener('click', function () { self.toggleDetails(); });

    if (this.native) {
      this.el.unit.addEventListener('change', function () { self.setUnit(self.el.unit.value); });
    } else {
      this.setupCustomSelect();
    }

    this.updateButton();
  }

  Calculator.prototype.on = function (target, type, fn, capture) {
    target.addEventListener(type, fn, capture);
    this.listeners.push([target, type, fn, capture]);
  };

  Calculator.prototype.destroy = function () {
    this.generation++;
    this.listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); });
    this.listeners = [];
    this.container.innerHTML = '';
  };

  Calculator.prototype.focusFirst = function () {
    this.el.panel.focus();
  };

  Calculator.prototype.activeElement = function () {
    return this.root.activeElement;
  };

  Calculator.prototype.getFocusable = function () {
    var nodes = this.container.querySelectorAll('button:not([disabled]), input:not([type="hidden"]), select, a[href], [tabindex]:not([tabindex="-1"])');
    return Array.prototype.filter.call(nodes, function (n) { return n.getClientRects().length > 0; });
  };

  /* ---------- Fields and validation ---------- */

  Calculator.prototype.activeFields = function () {
    return this.unit === 'st' ? ['stone', 'pounds', 'duration'] : ['weight', 'duration'];
  };

  Calculator.prototype.validate = function (name) {
    return core.validateField(name, this.inputs[name].value, this.unit);
  };

  Calculator.prototype.setError = function (name, message) {
    var err = this.errors[name];
    var input = this.inputs[name];
    err.textContent = message || '';
    err.hidden = !message;
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    input.classList.toggle('is-invalid', !!message);
  };

  Calculator.prototype.renderError = function (name) {
    if (this.activeFields().indexOf(name) === -1 || !this.touched[name]) {
      this.setError(name, '');
      return;
    }
    var r = this.validate(name);
    this.setError(name, r.ok ? '' : r.error);
  };

  Calculator.prototype.updateButton = function () {
    var self = this;
    var valid = this.activeFields().every(function (f) { return self.validate(f).ok; });
    var errorShown = this.activeFields().some(function (f) { return !self.errors[f].hidden; });
    this.el.calculate.disabled = !valid || errorShown;
  };

  Calculator.prototype.onFieldInput = function (name) {
    this.clearResult();
    if (this.touched[name]) this.renderError(name);
    this.updateButton();
  };

  Calculator.prototype.onFieldBlur = function (name) {
    // The calculator may already be closed (blur fires when the modal is removed).
    if (!this.container.isConnected) return;
    this.touched[name] = true;
    this.renderError(name);
    this.updateButton();
  };

  /* ---------- Unit ---------- */

  Calculator.prototype.setUnit = function (unit, skipConversion) {
    if (unit === this.unit) return;
    var from = this.unit;
    var values = {
      weight: this.inputs.weight.value,
      stone: this.inputs.stone.value,
      pounds: this.inputs.pounds.value
    };
    var next = skipConversion ? { weight: '', stone: '', pounds: '' } : core.convertWeightFields(from, unit, values);
    this.unit = unit;

    var self = this;
    ['weight', 'stone', 'pounds'].forEach(function (f) {
      self.inputs[f].value = next[f];
      self.touched[f] = !skipConversion && next[f] !== '';
    });

    var isStone = unit === 'st';
    this.el.single.hidden = isStone;
    this.el.stoneGroup.hidden = !isStone;
    if (!isStone) this.el.weightSuffix.textContent = UNIT_SUFFIX[unit];

    // Keep the unit control in sync (it may be changed by code, e.g. Reset).
    if (this.native) {
      this.el.unit.value = unit;
    } else {
      this.el.unit.setAttribute('data-value', unit);
      this.el.unitValue.value = unit;
      this.el.unitSelected.textContent = unitLabel(unit);
      Array.prototype.forEach.call(this.el.unitList.children, function (li) {
        li.setAttribute('aria-selected', String(li.getAttribute('data-value') === unit));
      });
    }

    ['weight', 'stone', 'pounds'].forEach(function (f) { self.renderError(f); });
    this.clearResult();
    this.updateButton();
  };

  Calculator.prototype.setupCustomSelect = function () {
    var self = this;
    var trigger = this.el.unit;
    var list = this.el.unitList;
    var options = Array.prototype.slice.call(list.children);
    var activeIndex = 0;

    function isOpen() { return !list.hidden; }

    function highlight(i) {
      activeIndex = (i + options.length) % options.length;
      options.forEach(function (o, n) { o.classList.toggle('is-active', n === activeIndex); });
      list.setAttribute('aria-activedescendant', options[activeIndex].id);
    }

    function open() {
      var current = 0;
      options.forEach(function (o, n) { if (o.getAttribute('data-value') === self.unit) current = n; });
      list.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      highlight(current);
      list.focus();
    }

    function close(focusTrigger) {
      if (!isOpen()) return;
      list.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      list.removeAttribute('aria-activedescendant');
      if (focusTrigger) trigger.focus();
    }

    function choose(i) {
      self.setUnit(options[i].getAttribute('data-value'));
      close(true);
    }

    trigger.addEventListener('click', function () {
      if (isOpen()) close(true); else open();
    });

    trigger.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open();
      }
    });

    list.addEventListener('keydown', function (e) {
      switch (e.key) {
        case 'ArrowDown': e.preventDefault(); highlight(activeIndex + 1); break;
        case 'ArrowUp': e.preventDefault(); highlight(activeIndex - 1); break;
        case 'Home': e.preventDefault(); highlight(0); break;
        case 'End': e.preventDefault(); highlight(options.length - 1); break;
        case 'Enter':
        case ' ': e.preventDefault(); choose(activeIndex); break;
        case 'Escape':
          // Close only the list, not the whole modal.
          e.preventDefault();
          e.stopPropagation();
          close(true);
          break;
        case 'Tab': close(false); break;
      }
    });

    options.forEach(function (o, i) {
      o.addEventListener('mousedown', function (e) { e.preventDefault(); });
      o.addEventListener('click', function () { choose(i); });
      o.addEventListener('mousemove', function () { if (activeIndex !== i) highlight(i); });
    });

    list.addEventListener('blur', function () { setTimeout(function () { close(false); }, 0); });

    var dropdown = this.$('unit-dropdown');
    this.on(document, 'mousedown', function (e) {
      var path = e.composedPath ? e.composedPath() : [e.target];
      if (path.indexOf(dropdown) === -1) close(false);
    });
  };

  /* ---------- Result ---------- */

  Calculator.prototype.clearResult = function () {
    this.generation++;
    this.el.result.textContent = DASH;
    this.el.result.removeAttribute('data-kcal');
    this.el.spinner.hidden = true;
    this.el.showCalc.hidden = true;
    this.el.showCalc.setAttribute('aria-expanded', 'false');
    this.el.showCalc.textContent = 'Show calculation';
    this.el.details.hidden = true;
    this.el.details.innerHTML = '';
  };

  Calculator.prototype.showBanner = function (show) {
    this.el.banner.hidden = !show;
  };

  Calculator.prototype.buildRequest = function () {
    var body = { techniqueId: this.technique.id, unit: this.unit };
    if (this.unit === 'st') {
      body.stone = Number(this.inputs.stone.value.trim());
      body.pounds = Number(this.inputs.pounds.value.trim());
    } else {
      body.weight = Number(this.inputs.weight.value.trim());
    }
    body.minutes = Number(this.inputs.duration.value.trim());
    return body;
  };

  Calculator.prototype.calculate = function () {
    var self = this;
    var fields = this.activeFields();
    fields.forEach(function (f) { self.touched[f] = true; self.renderError(f); });
    this.updateButton();
    if (this.el.calculate.disabled) return;

    this.clearResult();
    this.showBanner(false);
    var gen = this.generation;
    this.el.spinner.hidden = false;
    this.el.result.setAttribute('aria-busy', 'true');

    var response;
    P.api.calculate(this.buildRequest())
      .then(function (res) { response = res; return P.challengeDelay(); })
      .then(function () {
        if (gen !== self.generation) return;
        self.el.spinner.hidden = true;
        self.el.result.removeAttribute('aria-busy');
        if (response.status === 200 && response.data) {
          self.showResult(response.data);
        } else if (response.status === 400 && response.data && response.data.errors) {
          response.data.errors.forEach(function (e) {
            var name = e.field === 'minutes' ? 'duration' : e.field;
            if (self.errors[name]) self.setError(name, e.message);
          });
          self.updateButton();
        } else {
          self.showBanner(true);
        }
      })
      .catch(function () {
        if (gen !== self.generation) return;
        self.el.spinner.hidden = true;
        self.el.result.removeAttribute('aria-busy');
        self.showBanner(true);
      });
  };

  Calculator.prototype.showResult = function (data) {
    var r = this.el.result;
    r.textContent = '';
    r.appendChild(document.createTextNode('Calories burned: '));
    var value = document.createElement('span');
    value.setAttribute('data-testid', 'calc-result-value');
    value.textContent = String(data.kcal);
    r.appendChild(value);
    r.appendChild(document.createTextNode(' kcal'));
    r.setAttribute('data-kcal', String(data.kcal));

    var d = this.el.details;
    d.innerHTML =
      '<p class="formula">kcal = MET × weight (kg) × hours</p>' +
      '<p class="formula-numbers">' +
        '<span data-testid="calc-detail-met">' + esc(core.formatNumber(data.met, 1)) + '</span> MET × ' +
        '<span data-testid="calc-detail-weight-kg">' + esc(core.formatNumber(data.weightKg, 3)) + '</span> kg × ' +
        '<span data-testid="calc-detail-hours">' + esc(core.formatNumber(data.hours, 3)) + '</span> h = ' +
        '<span data-testid="calc-detail-kcal-exact">' + esc(core.formatNumber(data.kcalExact, 1)) + '</span> → ' +
        '<strong data-testid="calc-detail-kcal">' + esc(String(data.kcal)) + '</strong> kcal' +
      '</p>' +
      '<p class="formula-hint">Weight is converted to kg first (1 lb = 0.45359237 kg, 1 stone = 14 lb). Only the final value is rounded.</p>';
    this.el.showCalc.hidden = false;
  };

  Calculator.prototype.toggleDetails = function () {
    var open = this.el.details.hidden;
    this.el.details.hidden = !open;
    this.el.showCalc.setAttribute('aria-expanded', String(open));
    this.el.showCalc.textContent = open ? 'Hide calculation' : 'Show calculation';
  };

  /* ---------- Reset ---------- */

  Calculator.prototype.reset = function () {
    var self = this;
    if (this.unit !== 'lb') this.setUnit('lb', true);
    Object.keys(this.inputs).forEach(function (f) {
      self.inputs[f].value = '';
      self.touched[f] = false;
      self.setError(f, '');
    });
    this.showBanner(false);
    this.clearResult();
    this.updateButton();
  };

  /* ---------- Shadow DOM web component ---------- */

  if (window.customElements && !customElements.get('ap-calculator')) {
    customElements.define('ap-calculator', class extends HTMLElement {});
  }

  /** Create <ap-calculator> with an open shadow root and mount the calculator inside it. */
  Calculator.createShadow = function (opts) {
    var host = document.createElement('ap-calculator');
    host.setAttribute('data-testid', 'calc-host');
    var shadow = host.attachShadow({ mode: 'open' });
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = '/css/styles.css';
    shadow.appendChild(link);
    var mount = document.createElement('div');
    mount.className = 'shadow-mount';
    shadow.appendChild(mount);
    opts.container.appendChild(host);
    return new Calculator({ container: mount, root: shadow, technique: opts.technique, onClose: opts.onClose });
  };

  window.Calculator = Calculator;
})();
