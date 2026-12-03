// Поводы: клиентам открыт только день рождения, цена 25 000 сум
import test from 'node:test';
import assert from 'node:assert/strict';
import { occasionPrice, isPublicOccasion, BIRTHDAY_PRICE } from '../src/lib/occasions.js';

test('день рождения стоит 25 000 и открыт всем', () => {
  assert.equal(BIRTHDAY_PRICE, 25000);
  assert.equal(occasionPrice('bday'), 25000);
  assert.equal(isPublicOccasion('bday'), true);
});

test('остальные поводы клиентам не продаются', () => {
  for (const scn of ['sorry', 'women', 'anniv', 'proud', 'newyear', undefined, '']) {
    assert.equal(occasionPrice(scn), null);
    assert.equal(isPublicOccasion(scn), false);
  }
});
