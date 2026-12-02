'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../public/js/core.js');

test('dataset has 10 techniques with unique ids', () => {
  assert.equal(core.TECHNIQUES.length, 10);
  assert.equal(new Set(core.TECHNIQUES.map((t) => t.id)).size, 10);
});

test('search: "stroke" finds backstroke, breaststroke, sidestroke A–Z', () => {
  const r = core.searchTechniques('stroke');
  assert.deepEqual(r.results.map((t) => t.id), ['SW-03', 'SW-04', 'SW-07']);
});

test('search ignores case and extra spaces', () => {
  assert.deepEqual(core.searchTechniques('BACK').results.map((t) => t.id), ['SW-03']);
  assert.deepEqual(core.searchTechniques('  back  ').results.map((t) => t.id), ['SW-03']);
  assert.deepEqual(core.searchTechniques('treading   water').results.map((t) => t.id), ['SW-09', 'SW-10']);
});

test('search: 1 character is an error, empty returns all, no match is empty', () => {
  assert.equal(core.searchTechniques('b').error, 'Type at least 2 characters');
  assert.equal(core.searchTechniques('').results.length, 10);
  assert.equal(core.searchTechniques('xyz').results.length, 0);
});

test('A–Z order puts "Swimming laps" before "Swimming,"', () => {
  const ids = core.searchTechniques('').results.map((t) => t.id);
  assert.deepEqual(ids, ['SW-01', 'SW-02', 'SW-03', 'SW-04', 'SW-05', 'SW-06', 'SW-07', 'SW-08', 'SW-09', 'SW-10']);
});

test('calculation: worked examples from the spec', () => {
  const kg150 = core.toKg('lb', { weight: 150 });
  assert.equal(core.calculate(5.8, kg150, 30).kcal, 197);
  assert.equal(core.calculate(13.8, 70, 60).kcal, 966);
});

test('rounding: 0.5 rounds up', () => {
  assert.equal(core.roundHalfUp(196.5), 197);
  assert.equal(core.roundHalfUp(196.49999999999997), 197);
  assert.equal(core.roundHalfUp(196.49), 196);
});

test('stone conversion: 11 st 0 lb = 154 lb', () => {
  assert.equal(core.toKg('st', { stone: 11, pounds: 0 }), 154 * core.LB_TO_KG);
});

const M = core.MESSAGES;
const cases = [
  ['weight', 'lb', '44', null], ['weight', 'lb', '43.9', M.weightLb], ['weight', 'lb', '660', null], ['weight', 'lb', '660.1', M.weightLb],
  ['weight', 'lb', '150.25', M.weightLb],
  ['weight', 'kg', '20', null], ['weight', 'kg', '19.9', M.weightKg], ['weight', 'kg', '300', null], ['weight', 'kg', '300.1', M.weightKg],
  ['stone', 'st', '3', null], ['stone', 'st', '2', M.stone], ['stone', 'st', '47', null], ['stone', 'st', '48', M.stone], ['stone', 'st', '10.5', M.stone],
  ['pounds', 'st', '0', null], ['pounds', 'st', '13.9', null], ['pounds', 'st', '14', M.pounds],
  ['duration', 'lb', '1', null], ['duration', 'lb', '0', M.duration], ['duration', 'lb', '600', null], ['duration', 'lb', '601', M.duration], ['duration', 'lb', '30.5', M.duration],
  ['weight', 'lb', '', M.required], ['weight', 'lb', '   ', M.required],
  ['weight', 'lb', 'abc', M.notNumber], ['weight', 'kg', '68,5', M.notNumber], ['duration', 'lb', '1e2', M.notNumber],
  ['weight', 'lb', '-150', M.negative], ['duration', 'lb', '-5', M.negative],
  ['weight', 'lb', '  150  ', null]
];
for (const [field, unit, value, expected] of cases) {
  test(`validate ${field} (${unit}) "${value}" → ${expected || 'valid'}`, () => {
    const r = core.validateField(field, value, unit);
    if (expected === null) assert.equal(r.ok, true, r.error);
    else assert.equal(r.error, expected);
  });
}

test('unit conversion keeps the typed weight', () => {
  assert.equal(core.convertWeightFields('lb', 'kg', { weight: '150' }).weight, '68.0');
  assert.equal(core.convertWeightFields('kg', 'lb', { weight: '68.0' }).weight, '149.9');
  assert.deepEqual(core.convertWeightFields('lb', 'st', { weight: '150' }), { weight: '', stone: '10', pounds: '10.0' });
  assert.equal(core.convertWeightFields('st', 'lb', { stone: '10', pounds: '10' }).weight, '150.0');
  assert.equal(core.convertWeightFields('lb', 'kg', { weight: 'abc' }).weight, 'abc');
  assert.equal(core.convertWeightFields('lb', 'kg', { weight: '' }).weight, '');
});

test('seeded random repeats', () => {
  const a = core.createRng(42);
  const b = core.createRng(42);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
  assert.equal(core.randomAt(42, 3), core.randomAt(42, 3));
});
