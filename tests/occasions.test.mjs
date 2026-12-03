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

test('сервер чистит черновик повода: белый список полей и длины', async () => {
  const { cleanOccasion } = await import('../api/click/create.js');
  const o = cleanOccasion({
    scn: 'bday', lang: 'uz', rel: 'mom', to: '  Dilnoza  ', from: 'Aziz', age: '999', gift: 'x'.repeat(80),
    wish: 'Onajon!', openAt: '2026-12-25', evil: '<script>', photos: [
      { url: 'https://cdn.example/a.jpg', type: 'image/jpeg' },
      { url: 'javascript:alert(1)' }, { url: 'blob:https://senti.uz/1' },
    ],
  });
  assert.equal(o.to, 'Dilnoza');
  assert.equal(o.lang, 'uz');
  assert.equal(o.rel, 'mom');
  assert.equal(o.age, '');
  assert.equal(o.gift.length, 50);
  assert.equal(o.evil, undefined);
  assert.deepEqual(o.photos, [{ url: 'https://cdn.example/a.jpg', type: 'image/jpeg' }]);
  assert.equal(o.photo, 'https://cdn.example/a.jpg');
  assert.equal(cleanOccasion({ scn: 'bday', to: '', from: 'A' }), null);
  assert.equal(cleanOccasion({ scn: 'hack', to: 'A', from: 'B' }), null);
});

test('голосовое: пропускаем только https-аудио и только у дня рождения', async () => {
  const { cleanOccasion } = await import('../api/click/create.js');
  const ok = cleanOccasion({ scn: 'bday', to: 'A', from: 'B', voice: { url: 'https://cdn.example/v.webm', type: 'audio/webm', dur: 12.4 } });
  assert.deepEqual(ok.voice, { url: 'https://cdn.example/v.webm', type: 'audio/webm', dur: 12 });
  assert.equal(cleanOccasion({ scn: 'bday', to: 'A', from: 'B', voice: { url: 'https://x/v.png', type: 'image/png' } }).voice, undefined);
  assert.equal(cleanOccasion({ scn: 'bday', to: 'A', from: 'B', voice: { url: 'http://x/v.webm', type: 'audio/webm' } }).voice, undefined);
  assert.equal(cleanOccasion({ scn: 'women', to: 'A', from: 'B', voice: { url: 'https://x/v.webm', type: 'audio/webm' } }).voice, undefined);
});

test('фоновая музыка: только https-аудио у дня рождения', async () => {
  const { cleanOccasion } = await import('../api/click/create.js');
  const ok = cleanOccasion({ scn: 'bday', to: 'A', from: 'B', song: { url: 'https://cdn.example/s.mp3', type: 'audio/mpeg', name: 'Трек' } });
  assert.deepEqual(ok.song, { url: 'https://cdn.example/s.mp3', type: 'audio/mpeg', name: 'Трек' });
  assert.equal(cleanOccasion({ scn: 'bday', to: 'A', from: 'B', song: { url: 'https://x/s.mp4', type: 'video/mp4' } }).song, undefined);
  assert.equal(cleanOccasion({ scn: 'sorry', to: 'A', from: 'B', song: { url: 'https://x/s.mp3', type: 'audio/mpeg' } }).song, undefined);
});
