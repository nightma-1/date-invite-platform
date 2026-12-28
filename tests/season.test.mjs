import test from 'node:test';
import assert from 'node:assert/strict';
import { currentSeason, timeLeft } from '../src/lib/season.js';

const at = (s) => Date.parse(`${s}+05:00`);
test('новогодний наряд надевается и снимается сам', () => {
  assert.equal(currentSeason(at('2026-12-28T22:00:00')), 'newyear');
  assert.equal(currentSeason(at('2027-01-07T23:59:59')), 'newyear');
  assert.equal(currentSeason(at('2027-01-08T00:00:01')), null);
});
test('отсчёт кончается ровно в полночь', () => {
  const ny = at('2027-01-01T00:00:00');
  assert.deepEqual(timeLeft(ny, at('2026-12-28T22:14:28')), { d: 3, clock: '01:45:32' });
  assert.equal(timeLeft(ny, ny - 400).clock, '00:00:01');
  assert.equal(timeLeft(ny, ny), null);
});
