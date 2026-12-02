/*
 * Automation Playground – shared core.
 *
 * This file is used by BOTH the browser (as window.PlaygroundCore) and the
 * Node.js API server (via require). Keeping the dataset, formula, validation
 * rules and messages in one place guarantees that the UI and the API always
 * give the same results and the same error messages.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PlaygroundCore = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = '1.1.0';
  var BUILD_DATE = '2026-12-02';

  var LB_TO_KG = 0.45359237;
  var LB_PER_STONE = 14;

  // Dataset v1 – frozen for the 1.x versions. Do not change within a major version.
  var TECHNIQUES = [
    { id: 'SW-01', name: 'Swimming laps, freestyle, fast, vigorous effort', met: 9.8 },
    { id: 'SW-02', name: 'Swimming laps, freestyle, light/moderate effort', met: 5.8 },
    { id: 'SW-03', name: 'Swimming, backstroke, general', met: 4.8 },
    { id: 'SW-04', name: 'Swimming, breaststroke, general', met: 5.3 },
    { id: 'SW-05', name: 'Swimming, butterfly, general', met: 13.8 },
    { id: 'SW-06', name: 'Swimming, leisurely, general', met: 6.0 },
    { id: 'SW-07', name: 'Swimming, sidestroke, general', met: 7.0 },
    { id: 'SW-08', name: 'Swimming, synchronized', met: 8.0 },
    { id: 'SW-09', name: 'Swimming, treading water, fast/vigorous', met: 9.8 },
    { id: 'SW-10', name: 'Swimming, treading water, moderate effort', met: 3.5 }
  ];

  var MESSAGES = {
    required: 'This field is required',
    notNumber: 'Enter a number',
    negative: 'Enter a positive number',
    searchMin: 'Type at least 2 characters',
    weightLb: 'Weight must be between 44 and 660 lb',
    weightKg: 'Weight must be between 20 and 300 kg',
    stone: 'Stone must be between 3 and 47',
    pounds: 'Pounds must be between 0 and 13.9',
    duration: 'Duration must be between 1 and 600 minutes',
    unit: 'Unit must be one of: lb, kg, st',
    techniqueNotFound: 'Technique not found',
    systemError: 'Something went wrong. Please try again.',
    invalidBody: 'Request body must be a JSON object',
    resultNote: 'Estimate based on MET values. Not medical advice.'
  };

  // Valid ranges. "decimals" is the maximum number of decimal places allowed.
  // A value with too many decimal places shows the field's range message.
  var RULES = {
    weightLb: { min: 44, max: 660, decimals: 1, message: MESSAGES.weightLb },
    weightKg: { min: 20, max: 300, decimals: 1, message: MESSAGES.weightKg },
    stone: { min: 3, max: 47, decimals: 0, message: MESSAGES.stone },
    pounds: { min: 0, max: 13.9, decimals: 1, message: MESSAGES.pounds },
    duration: { min: 1, max: 600, decimals: 0, message: MESSAGES.duration }
  };

  var UNITS = [
    { value: 'lb', label: 'Pounds' },
    { value: 'kg', label: 'Kilograms' },
    { value: 'st', label: 'Stone/Pounds' }
  ];

  var MODES = [
    { key: 'delay', label: 'Delay', change: 'Results and the result value appear after a random 1–5 s wait', skill: 'Explicit waits, no fixed sleeps' },
    { key: 'dynamic-ids', label: 'Dynamic IDs', change: 'id attributes change on every load (data-testid stays)', skill: 'Choosing robust locators' },
    { key: 'shuffle', label: 'Shuffled results', change: 'Result order changes on every search', skill: 'Finding items by text, not position' },
    { key: 'native-select', label: 'Native select', change: 'The unit dropdown is a native <select> instead of a custom list', skill: 'Both kinds of dropdown' },
    { key: 'iframe', label: 'Iframe', change: 'The calculator loads inside an iframe', skill: 'Switching frames' },
    { key: 'shadow-dom', label: 'Shadow DOM', change: 'The calculator is a web component with a shadow root', skill: 'Shadow DOM locators' },
    { key: 'flaky-api', label: 'Flaky API', change: '1 in 5 calls to /api/calculate fails', skill: 'Retry logic and error-state checks' },
    { key: 'cookie-banner', label: 'Cookie banner', change: 'A consent banner covers the page on first load', skill: 'Handling overlays' }
  ];

  var NUMBER_PATTERN = /^[+-]?(\d+(\.\d+)?|\.\d+)$/;

  /* ---------- Techniques and search ---------- */

  // A–Z sort: case-insensitive, by character code (so the order is the same in
  // every browser and in Node.js, independent of locale settings).
  function compareNames(a, b) {
    var x = a.toLowerCase();
    var y = b.toLowerCase();
    return x < y ? -1 : x > y ? 1 : 0;
  }

  function sortTechniques(list) {
    return list.slice().sort(function (a, b) { return compareNames(a.name, b.name); });
  }

  function normalizeQuery(q) {
    return String(q == null ? '' : q).trim().replace(/\s+/g, ' ');
  }

  /**
   * Search techniques by any part of the name (case-insensitive, extra spaces ignored).
   * An empty query returns all techniques. A 1-character query returns an error.
   */
  function searchTechniques(q) {
    var query = normalizeQuery(q);
    if (query.length === 1) {
      return { query: query, error: MESSAGES.searchMin, results: [] };
    }
    var needle = query.toLowerCase();
    var results = sortTechniques(TECHNIQUES).filter(function (t) {
      return t.name.toLowerCase().indexOf(needle) !== -1;
    });
    return { query: query, results: results };
  }

  function findTechnique(id) {
    if (id == null) return null;
    var wanted = String(id).trim().toUpperCase();
    for (var i = 0; i < TECHNIQUES.length; i++) {
      if (TECHNIQUES[i].id === wanted) return TECHNIQUES[i];
    }
    return null;
  }

  /* ---------- Validation ---------- */

  function decimalPlaces(s) {
    var dot = s.indexOf('.');
    return dot === -1 ? 0 : s.length - dot - 1;
  }

  /**
   * Validate one raw value against a rule.
   * Order of checks: required → number → positive → range/decimals.
   * Returns { ok: true, value } or { ok: false, error }.
   */
  function validateNumber(raw, rule) {
    var s = raw == null ? '' : String(raw).trim();
    if (s === '') return { ok: false, error: MESSAGES.required };
    if (!NUMBER_PATTERN.test(s)) return { ok: false, error: MESSAGES.notNumber };
    if (s.charAt(0) === '-') return { ok: false, error: MESSAGES.negative };
    var value = Number(s);
    if (decimalPlaces(s) > rule.decimals || value < rule.min || value > rule.max) {
      return { ok: false, error: rule.message };
    }
    return { ok: true, value: value };
  }

  function ruleFor(field, unit) {
    switch (field) {
      case 'weight': return unit === 'kg' ? RULES.weightKg : RULES.weightLb;
      case 'stone': return RULES.stone;
      case 'pounds': return RULES.pounds;
      case 'duration':
      case 'minutes': return RULES.duration;
      default: return null;
    }
  }

  function validateField(field, raw, unit) {
    return validateNumber(raw, ruleFor(field, unit));
  }

  function isUnit(unit) {
    return unit === 'lb' || unit === 'kg' || unit === 'st';
  }

  /**
   * Validate a full calculation request (same shape as POST /api/calculate).
   * Returns { errors: [{ field, message }], values }.
   */
  function validateCalculation(input) {
    input = input || {};
    var errors = [];
    var values = {};

    var techniqueId = input.techniqueId == null ? '' : String(input.techniqueId).trim();
    if (techniqueId === '') errors.push({ field: 'techniqueId', message: MESSAGES.required });
    values.techniqueId = techniqueId;

    var unit = input.unit == null ? '' : String(input.unit).trim();
    if (unit === '') {
      errors.push({ field: 'unit', message: MESSAGES.required });
    } else if (!isUnit(unit)) {
      errors.push({ field: 'unit', message: MESSAGES.unit });
    }
    values.unit = unit;

    if (unit === 'st') {
      ['stone', 'pounds'].forEach(function (f) {
        var r = validateField(f, input[f], unit);
        if (r.ok) values[f] = r.value; else errors.push({ field: f, message: r.error });
      });
    } else if (isUnit(unit)) {
      var w = validateField('weight', input.weight, unit);
      if (w.ok) values.weight = w.value; else errors.push({ field: 'weight', message: w.error });
    }

    var m = validateField('minutes', input.minutes, unit);
    if (m.ok) values.minutes = m.value; else errors.push({ field: 'minutes', message: m.error });

    return { errors: errors, values: values };
  }

  /* ---------- Calculation ---------- */

  // Round half up (0.5 → 1). The toFixed(9) step removes floating point noise
  // such as 196.49999999999997, which really means 196.5.
  function roundHalfUp(x, decimals) {
    var f = Math.pow(10, decimals || 0);
    return Math.floor(Number((x * f).toFixed(9)) + 0.5) / f;
  }

  function toKg(unit, values) {
    if (unit === 'kg') return values.weight;
    if (unit === 'lb') return values.weight * LB_TO_KG;
    return (values.stone * LB_PER_STONE + values.pounds) * LB_TO_KG;
  }

  /** kcal = MET × weight(kg) × minutes / 60. Full precision, only the final kcal is rounded. */
  function calculate(met, weightKg, minutes) {
    var hours = minutes / 60;
    var kcalExact = met * weightKg * hours;
    return { met: met, weightKg: weightKg, hours: hours, kcalExact: kcalExact, kcal: roundHalfUp(kcalExact, 0) };
  }

  /* ---------- Unit conversion (UI helper, FR-33) ---------- */

  function parsePositive(raw) {
    var s = raw == null ? '' : String(raw).trim();
    if (!NUMBER_PATTERN.test(s) || s.charAt(0) === '-') return null;
    return Number(s);
  }

  function fixed1(x) {
    return roundHalfUp(x, 1).toFixed(1);
  }

  /**
   * Convert the weight already typed when the unit changes.
   * fields: { weight, stone, pounds } as strings. Returns the new fields as strings.
   * Text that is not a number is carried over as-is (never cleared).
   */
  function convertWeightFields(from, to, fields) {
    fields = fields || {};
    var out = { weight: '', stone: '', pounds: '' };
    if (from === to) {
      out.weight = fields.weight || '';
      out.stone = fields.stone || '';
      out.pounds = fields.pounds || '';
      return out;
    }

    var lb = null;
    var raw = '';
    if (from === 'st') {
      var st = parsePositive(fields.stone);
      var p = parsePositive(fields.pounds);
      if (st !== null || p !== null) lb = (st || 0) * LB_PER_STONE + (p || 0);
      else raw = String(fields.stone || fields.pounds || '');
    } else {
      var w = parsePositive(fields.weight);
      if (w !== null) lb = from === 'kg' ? w / LB_TO_KG : w;
      else raw = String(fields.weight || '');
    }

    if (lb === null) {
      if (to === 'st') out.stone = raw; else out.weight = raw;
      return out;
    }

    if (to === 'lb') {
      out.weight = fixed1(lb);
    } else if (to === 'kg') {
      out.weight = fixed1(lb * LB_TO_KG);
    } else {
      var stone = Math.floor(lb / LB_PER_STONE);
      var pounds = roundHalfUp(lb - stone * LB_PER_STONE, 1);
      if (pounds >= LB_PER_STONE) { stone += 1; pounds = roundHalfUp(pounds - LB_PER_STONE, 1); }
      out.stone = String(stone);
      out.pounds = pounds.toFixed(1);
    }
    return out;
  }

  /* ---------- Formatting ---------- */

  // Up to `decimals` places, trailing zeros removed (0.500 → 0.5, 70.000 → 70).
  function formatNumber(x, decimals) {
    return String(Number(roundHalfUp(x, decimals).toFixed(decimals)));
  }

  /* ---------- Seeded random (for ?seed=) ---------- */

  // mulberry32: tiny, fast PRNG. Same seed → same sequence in every browser.
  function createRng(seed) {
    var a = (Number(seed) >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** One repeatable random number for a (seed, n) pair. Used by the Flaky API mode. */
  function randomAt(seed, n) {
    return createRng(((Number(seed) >>> 0) ^ Math.imul((Number(n) >>> 0) + 1, 0x9E3779B1)) >>> 0)();
  }

  function shuffle(list, rng) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  return {
    VERSION: VERSION,
    BUILD_DATE: BUILD_DATE,
    LB_TO_KG: LB_TO_KG,
    LB_PER_STONE: LB_PER_STONE,
    TECHNIQUES: TECHNIQUES,
    MESSAGES: MESSAGES,
    RULES: RULES,
    UNITS: UNITS,
    MODES: MODES,
    compareNames: compareNames,
    sortTechniques: sortTechniques,
    normalizeQuery: normalizeQuery,
    searchTechniques: searchTechniques,
    findTechnique: findTechnique,
    validateNumber: validateNumber,
    validateField: validateField,
    validateCalculation: validateCalculation,
    isUnit: isUnit,
    roundHalfUp: roundHalfUp,
    toKg: toKg,
    calculate: calculate,
    convertWeightFields: convertWeightFields,
    formatNumber: formatNumber,
    createRng: createRng,
    randomAt: randomAt,
    shuffle: shuffle
  };
});
